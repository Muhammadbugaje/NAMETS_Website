"""Phase 5: Supabase Auth JWT verification for the Django API.

The SPA signs users in with Supabase Auth (email/password or Continue with
Google); Django trusts the resulting access token by verifying it against the
project's JWKS and maps the `email` claim to a local `accounts_user`.

Rules (D7):
  * Open registration: a first-time verified email creates a `student` user.
  * Existing users are kept as-is (roles are never changed by login).
  * Only a user admin promotes to Exco.
  * An UNVERIFIED email never links to an existing privileged account.
"""
import json
import os
import time

import jwt
import requests
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from ninja.security import HttpBearer

JWKS_CACHE_KEY = 'supabase:jwks:v2'
JWKS_TTL = 3600
JWKS_TIMEOUT = 10
PRIVILEGED_KINDS = {'exco'}


def jwks_url():
    return getattr(settings, 'SUPABASE_JWKS_URL', '') or ''


def jwt_issuer():
    return getattr(settings, 'SUPABASE_JWT_ISSUER', '') or ''


def jwt_audience():
    return getattr(settings, 'SUPABASE_JWT_AUD', 'authenticated')


def jwks_file():
    """A small on-disk copy so a cold start can verify tokens even when the
    JWKS endpoint is slow or briefly unreachable. Keys rotate rarely."""
    override = getattr(settings, 'SUPABASE_JWKS_FILE', '') or ''
    if override:
        return override
    base = getattr(settings, 'BASE_DIR', None) or os.getcwd()
    return str(os.path.join(base, '.cache', 'supabase_jwks.json'))


def _read_file():
    try:
        with open(jwks_file(), 'r', encoding='utf-8') as fh:
            data = json.load(fh)
        return data if data.get('keys') else None
    except (OSError, ValueError):
        return None


def _write_file(data):
    try:
        path = jwks_file()
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as fh:
            json.dump(data, fh)
        os.replace(tmp, path)
    except OSError:
        pass


def _fetch(url):
    last_error = None
    for attempt in range(2):
        try:
            resp = requests.get(url, timeout=JWKS_TIMEOUT)
            resp.raise_for_status()
            return resp.json()
        except (requests.RequestException, ValueError) as exc:
            last_error = exc
            if attempt == 0:
                time.sleep(0.5)
    raise last_error


def get_jwks(force=False):
    """Fetch and cache the project's JWKS. Returns None when unconfigured.

    Order: in-process cache → disk copy → network. If the network fails we
    fall back to the disk copy, so a slow Supabase endpoint never turns a
    valid token into a 401 for the whole deployment.
    """
    if not force:
        cached = cache.get(JWKS_CACHE_KEY)
        if cached:
            return cached
        stored = _read_file()
        if stored:
            cache.set(JWKS_CACHE_KEY, stored, JWKS_TTL)
            return stored
    url = jwks_url()
    if not url:
        return None
    try:
        data = _fetch(url)
    except requests.RequestException:
        stored = _read_file()
        if stored:
            cache.set(JWKS_CACHE_KEY, stored, JWKS_TTL)
            return stored
        raise
    if data.get('keys'):
        cache.set(JWKS_CACHE_KEY, data, JWKS_TTL)
        _write_file(data)
    return data


def verify_supabase_jwt(token):
    """Verify signature + claims. Raises jwt exceptions on failure."""
    jwks = get_jwks()
    if not jwks or not jwks.get('keys'):
        raise jwt.InvalidTokenError('Supabase JWKS is not configured')

    header = jwt.get_unverified_header(token)
    kid = header.get('kid')
    alg = header.get('alg', 'RS256')
    key_data = next((k for k in jwks['keys'] if k.get('kid') == kid), None)
    if key_data is None:
        # Unknown kid may mean rotation: refetch once.
        jwks = get_jwks(force=True) or {}
        key_data = next((k for k in jwks.get('keys', [])
                         if k.get('kid') == kid), None)
    if key_data is None:
        raise jwt.InvalidTokenError('Unknown signing key')

    public_key = jwt.PyJWK(key_data).key
    return jwt.decode(
        token,
        public_key,
        algorithms=[alg],
        audience=jwt_audience(),
        issuer=jwt_issuer() or None,
        options={'require': ['exp', 'sub']},
        # Supabase and this host can disagree by a second or two; without
        # leeway a freshly-issued token is briefly "not yet valid" (iat) and
        # the API returns 401 straight after sign-in.
        leeway=60,
    )


def user_for_claims(claims):
    """Map verified claims to a local user (create on first login)."""
    email = (claims.get('email') or '').strip().lower()
    if not email:
        return None
    verified = bool(claims.get('email_verified')) or bool(
        claims.get('user_metadata', {}).get('email_verified'))
    provider = str((claims.get('app_metadata') or {}).get('provider') or '').lower()
    # NAMETS runs its own verification flag: Google accounts arrive verified by
    # Google; email accounts start unverified and become verified by clicking
    # the NAMETS verification link (sent via Brevo/Gmail), so new users can use
    # the dashboard immediately while privileged actions stay gated centrally.
    trusted_verified = verified and provider == 'google'
    User = get_user_model()
    user = User.objects.filter(email__iexact=email).first()
    if user is not None:
        if not user.is_active:
            return None  # suspended accounts lose access at once
        if not verified and (
                user.kind in PRIVILEGED_KINDS
                or user.is_staff or user.is_superuser):
            return None  # never link an unverified email to a privileged account
        if trusted_verified and not getattr(user, 'email_verified', False):
            user.email_verified = True
            user.save(update_fields=['email_verified'])
        return user
    # Open registration: public user by default.
    user = User.objects.create_user(
        email=email, password=None, kind='student',
        email_verified=trusted_verified,
    )
    user.set_unusable_password()
    user.save(update_fields=['password'])
    return user


class SupabaseJWTAuth(HttpBearer):
    """Ninja bearer auth; returns the local user or None."""

    def authenticate(self, request, token):
        try:
            # NAMETS-issued tokens are HS256 and this class has nothing to
            # add; skipping them avoids a needless JWKS lookup per request.
            if jwt.get_unverified_header(token).get('alg') == 'HS256':
                return None
            claims = verify_supabase_jwt(token)
        except jwt.PyJWTError:
            return None
        except requests.RequestException:
            return None
        except Exception:  # noqa: BLE001 - never leak auth internals
            return None
        user = user_for_claims(claims)
        if user is not None and request is not None:
            # Ninja exposes the auth result as request.auth only. Endpoints
            # (and any middleware) read request.user, which Django leaves as
            # AuthenticationMiddleware's lazy AnonymousUser without a session,
            # so bind the verified user explicitly.
            request.user = user
        return user


DJANGO_TOKEN_AUDIENCE = 'namets'
DJANGO_TOKEN_BUDGET_SECONDS = 30 * 24 * 3600


def issue_django_token(user):
    """Short-lived signed token for NAMETS-native (Django) email accounts."""
    now = int(time.time())
    payload = {
        'sub': str(user.pk),
        'email': (user.email or '').lower(),
        'aud': DJANGO_TOKEN_AUDIENCE,
        'iat': now,
        'exp': now + DJANGO_TOKEN_BUDGET_SECONDS,
        'typ': 'namets-access',
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm='HS256')


class DjangoTokenAuth(HttpBearer):
    """Accepts NAMETS-issued tokens (see issue_django_token) for accounts
    registered through the Django API — used so a new user can reach their
    dashboard immediately, before any Supabase email confirmation."""

    def authenticate(self, request, token):
        try:
            claims = jwt.decode(
                token, settings.SECRET_KEY, algorithms=['HS256'],
                audience=DJANGO_TOKEN_AUDIENCE,
                options={'require': ['exp', 'sub']},
                leeway=60,
            )
        except jwt.PyJWTError:
            return None
        email = (claims.get('email') or '').strip().lower()
        if not email:
            return None
        user = get_user_model().objects.filter(email__iexact=email, is_active=True).first()
        if user is not None and request is not None:
            request.user = user
        return user
