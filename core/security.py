"""Security helpers: headers middleware, rate limiting, safe HTML, upload checks."""
import hashlib
import logging
import time

from django.contrib.auth.tokens import PasswordResetTokenGenerator

from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse

log = logging.getLogger('namets.security')

def _connect_src():
    """connect-src including the configured Supabase project (auth + API)."""
    hosts = ["'self'", 'blob:', 'https://api.aladhan.com', 'https://api.alquran.cloud']
    supabase = (getattr(settings, 'SUPABASE_URL', '') or '').rstrip('/')
    if supabase:
        hosts.append(supabase)
    return ' '.join(hosts)


def csp_header():
    return (
        "default-src 'self'; "
        "img-src 'self' data: blob: https://res.cloudinary.com https://*.tile.openstreetmap.org "
        "https://images-assets.nasa.gov https://upload.wikimedia.org https://i.ytimg.com https://img.youtube.com https://lh3.googleusercontent.com; "
        "media-src 'self' blob: https://res.cloudinary.com https://audio.qurancdn.com https://cdn.islamic.network https://everyayah.com https://www.youtube.com https://drive.google.com; "
        "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; "
        "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com; "
        "worker-src 'self' blob:; "
        f"connect-src {_connect_src()}; "
        "frame-src 'self' blob: https://www.youtube.com https://www.youtube-nocookie.com https://www.google.com https://docs.google.com https://drive.google.com https://player.vimeo.com https://res.cloudinary.com; "
        "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    )


CSP = csp_header()


class TokenApiCsrfMiddleware:
    """Bearer-token API requests skip CSRF (no ambient credentials are used,
    so there is nothing for CSRF to forge with), and API GET responses issue
    the csrftoken cookie so cookie-based posts keep working too."""
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith('/api/v1/'):
            auth = request.headers.get('Authorization', '')
            if auth.lower().startswith('bearer '):
                request._dont_enforce_csrf_checks = True
            # Issue the csrftoken cookie on API GETs BEFORE the response is
            # built. get_token() marks the request so CsrfViewMiddleware's
            # process_response writes the cookie; calling it after
            # get_response() ran too late and the cookie was never set, so
            # cookie-authenticated POSTs (CBT submit, profile saves) failed
            # with 403 whenever the shell's cookie was missing or expired.
            if request.method == 'GET':
                try:
                    from django.middleware.csrf import get_token
                    get_token(request)
                except Exception:
                    pass
        return self.get_response(request)


class SecurityHeadersMiddleware:
    """Adds CSP (report-only until CSP_ENFORCE), Permissions-Policy and cache rules for private pages."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        header = 'Content-Security-Policy' if getattr(settings, 'CSP_ENFORCE', False) else 'Content-Security-Policy-Report-Only'
        if not response.has_header(header) and not request.path.startswith('/admin/'):
            response[header] = csp_header()
        response.setdefault('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(self), payment=(self)')
        response.setdefault('Cross-Origin-Resource-Policy', 'same-site')
        # Study Hub reads are anonymous and contain no per-user fields. They
        # can be held at the edge and by the service worker, which is the
        # cheapest fix for cold lesson latency on a slow connection.
        study_public = (
            request.method == 'GET'
            and request.path.startswith('/api/v1/islam/')
            and any(part in request.path for part in (
                '/learn/paths', '/units/', '/modules'))
        )
        # Public catalogue GETs stay public even when the browser also carries
        # a session cookie (the dashboard fetches them while signed in). The
        # private markers below are the only paths that must never be cached.
        private_markers = (
            '/auth/', '/dashboard', '/me', '/notifications', '/settings',
            '/admin/', '/profile', '/results', '/enrollment', '/progress',
            '/islam/progress', '/islam/quiz', '/islam/placement', '/islam/playback',
            '/workspace', '/subscription', '/cbt/hosted',
        )
        # Only answers that are the same for everyone are public. Judging by
        # the address alone once marked tasks and certificates public.
        from core.api_cache import is_shared
        shared = is_shared(request)
        study_public = study_public and shared
        public_catalogue = shared and not any(x in request.path for x in private_markers)
        if study_public and 'Cache-Control' not in response:
            response['Cache-Control'] = 'public, max-age=300, stale-while-revalidate=86400'
            try:
                from core.supabase_cache import maybe_schedule_refresh
                full = request.path + (('?' + request.META.get('QUERY_STRING', '')) if request.META.get('QUERY_STRING') else '')
                maybe_schedule_refresh(full)
            except Exception:
                pass
        elif public_catalogue and 'Cache-Control' not in response:
            # Public catalogues (courses, events, gallery, ...) can be held
            # briefly at the edge/browser, so repeat visits feel instant.
            response['Cache-Control'] = 'public, max-age=60, stale-while-revalidate=300'
            # Kick the hourly Supabase-cache refresh in the background
            # (no-op without a service-role key configured).
            try:
                from core.supabase_cache import maybe_schedule_refresh
                full = request.path + (('?' + request.META.get('QUERY_STRING', '')) if request.META.get('QUERY_STRING') else '')
                maybe_schedule_refresh(full)
            except Exception:
                pass
        elif 'Cache-Control' not in response and (
                request.path.startswith('/api/v1/') or request.user.is_authenticated):
            response['Cache-Control'] = 'private, no-store'
        return response


def client_ip(request):
    """Best-effort client IP. Trusts the last hop of X-Forwarded-For (the platform proxy) only."""
    xff = request.META.get('HTTP_X_FORWARDED_FOR', '')
    if xff:
        return xff.split(',')[-1].strip()
    return request.META.get('REMOTE_ADDR', '')


def _key(scope, ident):
    return 'rl:%s:%s' % (scope, hashlib.sha256(str(ident).encode()).hexdigest()[:32])


def rate_check(scope, ident, hit=True):
    """Return (allowed, retry_after_seconds). Increments the counter when hit=True."""
    limit, window = settings.RATE_LIMITS.get(scope, (30, 300))
    key = _key(scope, ident)
    now = int(time.time())
    data = cache.get(key) or {'n': 0, 'start': now}
    if now - data['start'] >= window:
        data = {'n': 0, 'start': now}
    if data['n'] >= limit:
        return False, max(1, window - (now - data['start']))
    if hit:
        data['n'] += 1
        cache.set(key, data, window)
    return True, 0


def rate_reset(scope, ident):
    cache.delete(_key(scope, ident))


def rate_limited_response(retry_after):
    minutes = max(1, retry_after // 60)
    r = HttpResponse('Too many attempts. Please wait %d minute(s) and try again.' % minutes, status=429, content_type='text/plain')
    r['Retry-After'] = str(retry_after)
    return r


def rate_limit(scope, by='ip', count_get=False):
    """Decorator for views: counts POSTs (and GETs when count_get) per client."""
    from functools import wraps

    def deco(view):
        @wraps(view)
        def wrapper(request, *a, **kw):
            if request.method in ('GET', 'HEAD', 'OPTIONS') and not count_get:
                return view(request, *a, **kw)
            ident = client_ip(request) if by == 'ip' or not request.user.is_authenticated else request.user.pk
            ok, wait = rate_check(scope, ident)
            if not ok:
                log.warning('rate limit hit scope=%s ident=%s path=%s', scope, ident, request.path)
                return rate_limited_response(wait)
            return view(request, *a, **kw)
        return wrapper
    return deco


# ---- HTML sanitising -------------------------------------------------------
# A-05 S-05: allow-list keeps real CKEditor output (styles, headings, tables)
# intact while scripts/handlers/frames never pass. `style` is allowed because
# editors rely on it; modern browsers do not execute JS from CSS declarations.
ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'del', 'ins', 'mark', 'small',
                'ul', 'ol', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
                'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'caption', 'colgroup', 'col',
                'span', 'div', 'hr', 'code', 'pre', 'figure', 'figcaption']
ALLOWED_ATTRS = {'a': ['href', 'title', 'target', 'rel'], 'img': ['src', 'alt', 'title', 'width', 'height'],
                 'td': ['colspan', 'rowspan', 'style'], 'th': ['colspan', 'rowspan', 'scope', 'style'],
                 'ol': ['start'],
                 '*': ['class', 'dir', 'lang', 'style']}

# A-05 S-05: bleach empties `style=""` values unless a CSS sanitizer parses the
# declaration. tinycss2 (pinned) powers this; only presentation-safe properties
# pass — no `expression()`, `url()` javascript, or `behavior`.
ALLOWED_CSS = [
    'text-align', 'text-decoration', 'text-transform', 'text-indent', 'line-height',
    'color', 'background-color', 'background',
    'font-family', 'font-size', 'font-style', 'font-weight', 'letter-spacing', 'word-spacing',
    'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
    'border-collapse', 'border-radius', 'border-spacing', 'border-style', 'border-width',
    'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height',
    'display', 'vertical-align', 'white-space', 'overflow', 'float', 'clear',
    'list-style-type', 'list-style-position', 'opacity', 'direction', 'unicode-bidi',
]
_css_sanitizer = None


def _get_css_sanitizer():
    global _css_sanitizer
    if _css_sanitizer is None:
        from bleach.css_sanitizer import CSSSanitizer
        _css_sanitizer = CSSSanitizer(allowed_css_properties=ALLOWED_CSS)
    return _css_sanitizer


def clean_html(value):
    import bleach
    cleaned = bleach.clean(value or '', tags=ALLOWED_TAGS, attributes=ALLOWED_ATTRS,
                           protocols=['http', 'https', 'mailto', 'tel'], strip=True,
                           css_sanitizer=_get_css_sanitizer())
    return bleach.linkify(cleaned, callbacks=[_nofollow_blank])


def _nofollow_blank(attrs, new=False):
    attrs[(None, 'rel')] = 'noopener noreferrer nofollow'
    if (None, 'href') in attrs and attrs[(None, 'href')].startswith('http'):
        attrs[(None, 'target')] = '_blank'
    return attrs


# ---- Upload validation -----------------------------------------------------
MAGIC = {
    b'%PDF': 'pdf', b'\x89PNG': 'png', b'\xff\xd8\xff': 'jpg', b'GIF8': 'gif', b'PK\x03\x04': 'zip',
    b'RIFF': 'webp', b'\xd0\xcf\x11\xe0': 'ole',
}
EXT_OK = {
    'pdf': {'pdf'}, 'png': {'png'}, 'jpg': {'jpg', 'jpeg'}, 'gif': {'gif'}, 'webp': {'webp'},
    'zip': {'docx', 'xlsx', 'pptx', 'zip'}, 'ole': {'doc', 'xls', 'ppt'},
}


def validate_upload(f, allowed_exts, max_mb=10):
    """Raise ValidationError unless extension, size and file signature agree."""
    from django.core.exceptions import ValidationError
    name = (f.name or '').lower()
    ext = name.rsplit('.', 1)[-1] if '.' in name else ''
    if ext not in allowed_exts:
        raise ValidationError('File type .%s is not allowed.' % ext)
    if f.size > max_mb * 1024 * 1024:
        raise ValidationError('File is larger than %d MB.' % max_mb)
    head = f.read(8)
    f.seek(0)
    kind = next((v for k, v in MAGIC.items() if head.startswith(k)), None)
    if ext in ('txt', 'csv', 'md'):
        return f
    if kind is None or ext not in EXT_OK.get(kind, set()):
        raise ValidationError('The file content does not match its extension.')
    return f


class EmailVerificationTokenGenerator(PasswordResetTokenGenerator):
    """Token generator for NAMETS email verification links.

    Django's PasswordResetTokenGenerator no longer accepts a custom ``salt``
    in make_token/check_token (Django 6), so a dedicated subclass carries the
    salt in ``key_salt`` instead. Tokens still expire after PASSWORD_RESET_TIMEOUT.
    """
    key_salt = 'namets.email.verify.v1'
    algorithm = 'sha256'


email_verification_token = EmailVerificationTokenGenerator()
