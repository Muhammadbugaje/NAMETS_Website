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
import jwt
import requests
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from ninja.security import HttpBearer

JWKS_CACHE_KEY = 'supabase:jwks:v1'
JWKS_TTL = 3600
PRIVILEGED_KINDS = {'exco'}


def jwks_url():
    return getattr(settings, 'SUPABASE_JWKS_URL', '') or ''


def jwt_issuer():
    return getattr(settings, 'SUPABASE_JWT_ISSUER', '') or ''


def jwt_audience():
    return getattr(settings, 'SUPABASE_JWT_AUD', 'authenticated')


def get_jwks(force=False):
    """Fetch and cache the project's JWKS. Returns None when unconfigured."""
    if not force:
        cached = cache.get(JWKS_CACHE_KEY)
        if cached:
            return cached
    url = jwks_url()
    if not url:
        return None
    resp = requests.get(url, timeout=5)
    resp.raise_for_status()
    data = resp.json()
    cache.set(JWKS_CACHE_KEY, data, JWKS_TTL)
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
    )


def user_for_claims(claims):
    """Map verified claims to a local user (create on first login)."""
    email = (claims.get('email') or '').strip().lower()
    if not email:
        return None
    verified = bool(claims.get('email_verified')) or bool(
        claims.get('user_metadata', {}).get('email_verified'))
    User = get_user_model()
    user = User.objects.filter(email__iexact=email).first()
    if user is not None:
        if not verified and (
                user.kind in PRIVILEGED_KINDS
                or user.is_staff or user.is_superuser):
            return None  # never link an unverified email to a privileged account
        return user
    # Open registration: public user by default.
    user = User.objects.create_user(
        email=email, password=None, kind='student',
        email_verified=verified,
    )
    user.set_unusable_password()
    user.save(update_fields=['password'])
    return user


class SupabaseJWTAuth(HttpBearer):
    """Ninja bearer auth; returns the local user or None."""

    def authenticate(self, request, token):
        try:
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
