"""Shared server cache for public API answers.

Public catalogue endpoints give every visitor the same answer, so the answer
is built once and kept, already compressed, in the cache both web workers
share. A hit costs no database query, session or template work.

What may be shared is decided by the API itself: only GET operations declared
with ``auth=None``, minus the few in ``NOT_SHARED`` that depend on the caller
or are random. Everything else is marked private.

Freshness: saving or deleting any content row starts a new "generation", which
retires every stored answer at once. ``FRESH_SECONDS`` covers changes that
send no signal (bulk updates, the clock). When an entry ages out, one request
rebuilds it while the others keep getting the previous copy.

The Islam Center (Quran, hadith, duas, lessons) has its own generation. Its
text does not change, so an answer is rebuilt once a day, or as soon as someone
edits Islam Center content. Edits elsewhere on the site leave it alone.
"""
import re
import time
from functools import lru_cache
from hashlib import blake2b

from django.conf import settings
from django.core.cache import cache
from django.http import HttpResponse, HttpResponseNotModified
from django.middleware.csrf import _get_new_csrf_string
from django.utils import timezone
from django.utils.cache import patch_vary_headers

PREFIX = '/api/v1'
SHARED_HEADER = 'X-Namets-Shared'
GENERATION_KEY = 'api-cache:generation'
FRESH_SECONDS = 120
KEEP_SECONDS = 6 * 3600
MAX_BYTES = 2 * 1024 * 1024
LIBRARY_PREFIX = PREFIX + '/islam/'
LIBRARY_GENERATION_KEY = 'api-cache:library-generation'
LIBRARY_KEEP_SECONDS = 3 * 24 * 3600
LIBRARY_MAX_BYTES = 8 * 1024 * 1024
KEPT_HEADERS = (
    'Content-Type', 'Content-Encoding', 'Cache-Control', 'Vary', 'Permissions-Policy',
    'Content-Security-Policy', 'Content-Security-Policy-Report-Only',
    'Cross-Origin-Resource-Policy', 'X-Content-Type-Options', 'Referrer-Policy',
    'X-Frame-Options', 'Cross-Origin-Opener-Policy', 'Strict-Transport-Security',
)

# Declared public, but the answer depends on who asks, on chance or on time.
NOT_SHARED = (
    '/health', '/cbt/{session_key}/state', '/cbt/hosted/lookup',
    '/certificates/published', '/certificates/published/{number}/preview',
    '/certificates/published/{number}/download', '/islam/placement/questions',
    '/islam/quiz/{quiz_id}', '/mosque/photos/{int:photo_id}', '/i18n/status',
    '/islam/videos/{pk}/thumbnail',
)

# Rows written by ordinary use of the site. They never change a public page,
# so they must not empty the cache.
ACTIVITY_APPS = {
    'sessions', 'admin', 'contenttypes', 'auth', 'messaging', 'memos',
    'namets_notifications', 'ict', 'governance', 'profiles', 'migrations',
}
ACTIVITY_MODELS = {
    'accounts.user', 'islamcenter.unitprogress', 'islamcenter.islamquizattempt',
    'islamcenter.playbackposition', 'islamcenter.quranlisteningposition',
    'islamcenter.dailyactivity', 'islamcenter.xptransaction', 'islamcenter.streak',
    'islamcenter.userlevel', 'islamcenter.userbadge', 'islamcenter.enrollment',
    'islamcenter.memorizationplan', 'islamcenter.memorizationattempt',
    'islamcenter.hifzportion', 'islamcenter.hifzreview', 'islamcenter.learningplan',
    'islamcenter.tajweedprogress', 'islamcenter.tajweedmistake', 'islamcenter.tajweedexam',
    'islamcenter.islamauditlog', 'business.paymentattempt',
    'communications.subscriber', 'core.datajob', 'core.emaillog',
    'core.dailyemailcounter', 'academics.cbtattempt', 'academics.cbtliveattempt',
    'academics.cbtviolation', 'academics.cbteligibility', 'academics.result',
    'academics.attendancerecord', 'academics.attendancesession',
    'academics.tutorialenrollment', 'academics.tutorevaluation',
    'academics.evaluation', 'academics.islamiyyaregistration',
    'accounts.excosignature', 'community.tutorapplication',
    'community.membershipapplication', 'dashboards.message',
    'dashboards.messagerecipient',
}


@lru_cache(maxsize=1)
def _shared_pattern():
    from api.api import api
    parts = []
    for prefix, router in api._routers:
        for path, view in router.path_operations.items():
            full = prefix + path
            if full in NOT_SHARED:
                continue
            if any('GET' in op.methods and not op.auth_callbacks for op in view.operations):
                parts.append(re.sub(r'\\\{[^}]*\\\}', '[^/]+', re.escape(full)))
    return re.compile(f"{PREFIX}(?:{'|'.join(parts)})/?")


def is_shared(request):
    """True when this answer is the same for every visitor."""
    return (request.method == 'GET' and request.path.startswith(PREFIX + '/')
            and _shared_pattern().fullmatch(request.path) is not None)


def _storable(request):
    # Free-text searches have endless variants; keeping them fills the cache.
    return is_shared(request) and not request.GET.get('q') and len(request.GET.urlencode()) < 200


def generation(library=False):
    return cache.get(LIBRARY_GENERATION_KEY if library else GENERATION_KEY) or 0


def start_new_generation(**_kwargs):
    cache.set(GENERATION_KEY, time.time_ns(), None)


def start_new_library_generation(**_kwargs):
    """Retire every stored Islam Center answer."""
    cache.set(LIBRARY_GENERATION_KEY, time.time_ns(), None)


def on_m2m_change(sender, **_kwargs):
    start_new_generation()
    if sender._meta.app_label == 'islamcenter':
        start_new_library_generation()


def on_model_change(sender, **_kwargs):
    label = sender._meta.label_lower
    if sender._meta.app_label not in ACTIVITY_APPS and label not in ACTIVITY_MODELS:
        start_new_generation()
        if sender._meta.app_label == 'islamcenter':
            start_new_library_generation()


class PublicApiCacheMiddleware:
    """Sits outside GZip so stored answers are already compressed."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not request.path.startswith(PREFIX + '/') or not _storable(request):
            return self.get_response(request)
        gz = 'gzip' in request.headers.get('Accept-Encoding', '')
        query = '&'.join(f'{k}={v}' for k in sorted(request.GET) for v in request.GET.getlist(k))
        digest = blake2b(f'{request.path}?{query}|{gz}'.encode(), digest_size=16).hexdigest()
        library = request.path.startswith(LIBRARY_PREFIX)
        now, current = time.time(), generation(library)
        today = timezone.localdate().isoformat()
        key = f'api-cache:{digest}'
        entry = cache.get(key)
        if entry and entry['generation'] == current:
            fresh = (entry.get('day') == today if library
                     else now - entry['stored'] < FRESH_SECONDS)
            # Only the request that wins the lock rebuilds; the rest go on.
            if fresh or not cache.add(f'{key}:rebuild', 1, 30):
                return self._serve(request, entry)

        response = self.get_response(request)
        if response.status_code == 200 and not response.streaming \
                and len(response.content) <= (LIBRARY_MAX_BYTES if library else MAX_BYTES) \
                and 'public' in response.get('Cache-Control', ''):
            entry = {
                'generation': current, 'stored': now, 'day': today, 'body': response.content,
                'etag': f'W/"{blake2b(response.content if not gz else self._plain(response), digest_size=12).hexdigest()}"',
                'headers': {h: response[h] for h in KEPT_HEADERS if response.has_header(h)},
            }
            entry['headers']['Vary'] = 'Accept-Encoding'
            cache.set(key, entry, LIBRARY_KEEP_SECONDS if library else KEEP_SECONDS)
            cache.delete(f'{key}:rebuild')
            return self._serve(request, entry, 'MISS')
        return response

    @staticmethod
    def _plain(response):
        """Bytes to fingerprint: Django pads gzip randomly, so unpack first."""
        if response.get('Content-Encoding') == 'gzip':
            import gzip
            return gzip.decompress(response.content)
        return response.content

    @staticmethod
    def _serve(request, entry, state='HIT'):
        tags = [t.strip() for t in request.headers.get('If-None-Match', '').split(',')]
        if entry['etag'] in tags:
            response = HttpResponseNotModified()
            response['Cache-Control'] = entry['headers'].get('Cache-Control', '')
        else:
            response = HttpResponse(entry['body'])
            for name, value in entry['headers'].items():
                response[name] = value
            response['Content-Length'] = str(len(entry['body']))
        response['ETag'] = entry['etag']
        response[SHARED_HEADER] = '1'
        response['X-Namets-Api-Cache'] = state
        if settings.CSRF_COOKIE_NAME not in request.COOKIES:
            # Forms posted later need this cookie, and a stored answer cannot
            # carry one: each visitor gets their own.
            response.set_cookie(
                settings.CSRF_COOKIE_NAME, _get_new_csrf_string(),
                max_age=settings.CSRF_COOKIE_AGE, domain=settings.CSRF_COOKIE_DOMAIN,
                path=settings.CSRF_COOKIE_PATH, secure=settings.CSRF_COOKIE_SECURE,
                httponly=settings.CSRF_COOKIE_HTTPONLY, samesite=settings.CSRF_COOKIE_SAMESITE)
        patch_vary_headers(response, ('Accept-Encoding',))
        return response
