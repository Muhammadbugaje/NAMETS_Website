"""Supabase content cache: the fast front layer for public pages.

Public catalogue payloads (home, events, announcements, courses + their
details/materials, prayer times, about, gallery, ...) are copied into the
Supabase table ``namets_content_cache`` so the SPA can read them from
Supabase (fast, always awake) instead of waiting for a cold Render instance.

Freshness: entries are refreshed at most once an hour. A background thread
performs the refresh lazily (triggered by the first public API hit after
the hour), and ``python manage.py sync_supabase_cache`` does a full sync
on demand. Writes use the service-role key server-side only; browsers
have read-only (anon) access via RLS.
"""
import json
import re
import threading
import time
import urllib.request
import urllib.error
from datetime import datetime, timezone
from urllib.parse import parse_qs, urlparse

from django.conf import settings

TABLE = 'namets_content_cache'
TTL_SECONDS = 6 * 60 * 60  # repair refresh only; writes refresh immediately

LIST_PATHS = {
    'home': '/api/v1/home',
    'events-upcoming': '/api/v1/events?when=upcoming',
    'events-past': '/api/v1/events?when=past',
    'announcements': '/api/v1/announcements',
    'courses': '/api/v1/courses',
    'patrons': '/api/v1/patrons',
    'executives': '/api/v1/executives',
    'developers': '/api/v1/developers',
    'contributors': '/api/v1/contributors',
    'gallery': '/api/v1/gallery',
    'lostfound': '/api/v1/lostfound',
    'mosque': '/api/v1/mosque',
    'contact': '/api/v1/contact',
    'business': '/api/v1/business',
    'donations': '/api/v1/donations',
    'competition-results': '/api/v1/competition-results',
    'resources': '/api/v1/resources?q=',
    'about': '/api/v1/about',
    'prayer-times': '/api/v1/prayer-times',
    'questions': '/api/v1/questions',
    'library': '/api/v1/library?q=&category=0&sort=title',
    'exams': '/api/v1/exams',
    'cbt': '/api/v1/cbt',
    # Islam Center: the heaviest client traffic, so it sits in the same cache.
    'islam-stats': '/api/v1/islam/stats',
    'islam-modules': '/api/v1/islam/modules',
    'islam-surahs': '/api/v1/islam/quran/surahs',
    'islam-editions': '/api/v1/islam/quran/editions',
    'islam-reciters': '/api/v1/islam/quran/reciters',
    'islam-hadith-v2-collections': '/api/v1/islam/hadith/collections',
    'islam-hadith-v2-daily': '/api/v1/islam/hadith/daily',
    'islam-dua-categories': '/api/v1/islam/duas/categories',
    'islam-paths': '/api/v1/islam/learn/paths',
}

# list key -> (detail key prefix, detail path template, slug field)
DETAIL_BUILDERS = {
    'events-upcoming': ('event-', '/api/v1/events/{slug}'),
    'events-past': ('event-', '/api/v1/events/{slug}'),
    'announcements': ('announcement-', '/api/v1/announcements/{slug}'),
    'courses': ('course-', '/api/v1/courses/{slug}'),
    'islam-modules': ('islam-module-', '/api/v1/islam/modules/{slug}'),
    'islam-paths': ('islam-path-', '/api/v1/islam/learn/paths/{slug}'),
}

_lock = threading.Lock()
_last_sync = {}  # cache key -> monotonic timestamp of last sync attempt


def _islam_cache_key(clean, qs):
    """Cache keys for Islam Center endpoints (lists and lazy details)."""
    def q(name, default=''):
        values = qs.get(name)
        return values[0] if values else default

    base = '/api/v1/islam'
    if clean == base + '/stats':
        return 'islam-stats'
    if clean == base + '/modules':
        return 'islam-modules'
    m = re.fullmatch(re.escape(base) + r'/modules/([^/]+)', clean)
    if m:
        return f'islam-module-{m.group(1)}'

    if clean == base + '/quran/surahs':
        return 'islam-surahs'
    if clean == base + '/quran/editions':
        return 'islam-editions'
    if clean == base + '/quran/reciters':
        return 'islam-reciters'
    if clean == base + '/quran/search':
        return None  # arbitrary search results are never shared
    m = re.fullmatch(re.escape(base) + r'/quran/surahs/(\d+)', clean)
    if m:
        translation = q('translations', 'en.saheeh') or 'en.saheeh'
        if translation != 'en.saheeh' or q('tafsir'):
            return None  # only the default edition is mirrored
        return f'islam-surah-{m.group(1)}'
    m = re.fullmatch(re.escape(base) + r'/quran/ayah/(\d+)/(\d+)', clean)
    if m:
        return f'islam-ayah-{m.group(1)}-{m.group(2)}'

    if clean == base + '/hadith/collections':
        return 'islam-hadith-v2-collections'
    if clean == base + '/hadith/daily':
        return 'islam-hadith-v2-daily'
    m = re.fullmatch(re.escape(base) + r'/hadith/collections/([^/]+)', clean)
    if m:
        if q('q'):
            return None  # searches stay on Render
        page = q('page', '1') or '1'
        chapter = q('chapter', '0') or '0'
        return f'islam-hadith-v2-{m.group(1)}-p{page}-c{chapter}'
    m = re.fullmatch(re.escape(base) + r'/hadith/collections/([^/]+)/chapters', clean)
    if m:
        return f'islam-hadith-v2-{m.group(1)}-chapters'
    m = re.fullmatch(re.escape(base) + r'/hadith/collections/([^/]+)/(\d+)', clean)
    if m:
        return f'islam-hadith-v2-{m.group(1)}-{m.group(2)}'

    if clean == base + '/duas/categories':
        return 'islam-dua-categories'
    if clean == base + '/duas':
        if q('q'):
            return None
        return f"islam-duas-{q('category') or 'all'}"

    if clean == base + '/learn/paths':
        return 'islam-paths'
    m = re.fullmatch(re.escape(base) + r'/learn/paths/([^/]+)', clean)
    if m:
        return f'islam-path-{m.group(1)}'
    m = re.fullmatch(re.escape(base) + r'/units/([^/]+)/([^/]+)', clean)
    if m:
        return f'islam-unit-{m.group(1)}-{m.group(2)}'
    return None


def cache_key_for_path(path):
    """Map an incoming /api/v1 path+query to its Supabase cache key (or None)."""
    if not path.startswith('/api/v1/'):
        return None
    parsed = urlparse(path)
    clean = parsed.path.rstrip('/') or '/'
    qs = parse_qs(parsed.query, keep_blank_values=True)

    if clean == '/api/v1/events':
        when = (qs.get('when') or ['upcoming'])[0]
        return 'events-past' if when == 'past' else 'events-upcoming'

    if clean.startswith('/api/v1/islam/'):
        return _islam_cache_key(clean, qs)

    rest = path[len('/api/v1'):]
    rest_clean = rest.split('?', 1)[0]
    parts = [seg for seg in rest_clean.split('/') if seg]
    if len(parts) == 2 and parts[0] in ('events', 'announcements', 'courses'):
        prefix = {'events': 'event-', 'announcements': 'announcement-', 'courses': 'course-'}[parts[0]]
        return prefix + parts[1]
    if clean == '/api/v1/resources' and (qs.get('q') or [''])[0]:
        return None  # search variants are not the cached catalogue
    if clean == '/api/v1/library' and rest not in ('', '?q=&category=0&sort=title'):
        return None
    if clean == '/api/v1/exams' and 'course=' in rest:
        return None
    for key, list_path in LIST_PATHS.items():
        if clean == list_path.split('?', 1)[0]:
            return key
    return None


def _service_key():
    return getattr(settings, 'SUPABASE_SERVICE_ROLE_KEY', '') or ''


def _supabase_url():
    return (getattr(settings, 'SUPABASE_URL', '') or '').rstrip('/')


def upsert(key, payload):
    """Write one payload to Supabase via REST (service role). Returns bool."""
    url = _supabase_url()
    svc = _service_key()
    if not url or not svc:
        return False
    body = json.dumps([{
        'key': key,
        'payload': payload,
        'updated_at': datetime.now(timezone.utc).isoformat(),
    }]).encode()
    req = urllib.request.Request(
        f'{url}/rest/v1/{TABLE}?on_conflict=key', data=body, method='POST',
        headers={
            'apikey': svc,
            'Authorization': f'Bearer {svc}',
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates,return=minimal',
        })
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return 200 <= resp.status < 300
    except Exception:
        return False


def _fetch_json(path):
    """Fetch one of our own API paths in-process (no HTTP round trip)."""
    from django.conf import settings
    from django.test import Client
    # Django's test client defaults to Host: testserver. Production
    # ALLOWED_HOSTS deliberately excludes it, so use a host this deployment
    # actually allows or every cache refresh would be rejected.
    allowed = [h for h in getattr(settings, 'ALLOWED_HOSTS', []) if h and h != '*']
    host = allowed[0] if allowed else 'localhost'
    client = Client(SERVER_NAME=host, RaiseRequestException=False)
    # `secure=True` keeps SECURE_SSL_REDIRECT from turning the in-process
    # request into a 301 during production builds.
    resp = client.get(path, secure=True)
    if resp.status_code != 200:
        return None
    try:
        return json.loads(resp.content.decode('utf-8'))
    except Exception:
        return None


def sync_key(key, path=None):
    """Fetch and upsert a single cache key (plus its details, for lists)."""
    path = path or LIST_PATHS.get(key)
    if not path:
        return False
    payload = _fetch_json(path)
    if payload is None:
        return False
    ok = upsert(key, payload)
    builder = DETAIL_BUILDERS.get(key)
    if builder and isinstance(payload, dict):
        prefix, template = builder
        for item in payload.get('results') or []:
            slug = item.get('slug') if isinstance(item, dict) else None
            if slug:
                detail = _fetch_json(template.format(slug=slug))
                if detail is not None:
                    upsert(prefix + slug, detail)
    return ok


def sync_all():
    """Sync every catalogue key. Returns (synced_keys, dry_run)."""
    dry = not (_supabase_url() and _service_key())
    done = []
    for key, path in LIST_PATHS.items():
        if dry:
            done.append(key)
        elif sync_key(key, path):
            done.append(key)
    return done, dry


def _path_for_key(key):
    """Canonical API path for a detail key (lists use LIST_PATHS)."""
    for prefix, base in (
        ('event-', '/api/v1/events/'),
        ('announcement-', '/api/v1/announcements/'),
        ('course-', '/api/v1/courses/'),
    ):
        if key.startswith(prefix):
            return base + key[len(prefix):]
    if key.startswith('islam-module-'):
        return '/api/v1/islam/modules/' + key[len('islam-module-'):]
    if key.startswith('islam-path-'):
        return '/api/v1/islam/learn/paths/' + key[len('islam-path-'):]
    if key.startswith('islam-surah-'):
        return '/api/v1/islam/quran/surahs/' + key[len('islam-surah-'):] + '?translations=en.saheeh'
    return None


def refresh_key(key, path=None):
    """Refresh one key in place (list payload + its details, or one detail)."""
    if key in LIST_PATHS:
        return sync_key(key)
    path = path or _path_for_key(key)
    if not path:
        return False
    payload = _fetch_json(path)
    if payload is None:
        return False
    return upsert(key, payload)


def maybe_schedule_refresh(path):
    """Background repair refresh, triggered by a public API hit.

    Fresh writes are handled by core.cache_signals immediately; this is only
    a safety net (6h) for rows whose signal was missed. No-ops when the
    service-role key is not configured (local dev).
    """
    if not (_supabase_url() and _service_key()):
        return
    key = cache_key_for_path(path)
    if not key:
        return
    now = time.monotonic()
    with _lock:
        if now - _last_sync.get(key, 0) < TTL_SECONDS - 300:
            return
        _last_sync[key] = now

    def _run():
        try:
            refresh_key(key, path)
        except Exception:
            pass

    threading.Thread(target=_run, daemon=True).start()


# ------------------------------------------------------------------ signals
# Writes refresh only the rows they affect. A single worker thread coalesces
# bursts (bulk edits, data imports) so the API and Supabase stay quiet.
_pending = set()
_worker_active = False
_queue_lock = threading.Lock()
SIGNAL_DEBOUNCE = 2.0


def queue_refresh(keys):
    """Queue specific cache keys for an async refresh after a model write."""
    if not (_supabase_url() and _service_key()):
        return
    clean = [k for k in keys if k]
    if not clean:
        return
    global _worker_active
    with _queue_lock:
        _pending.update(clean)
        if _worker_active:
            return
        _worker_active = True
    threading.Thread(target=_drain_refresh_queue, daemon=True).start()


def _drain_refresh_queue():
    global _worker_active
    while True:
        time.sleep(SIGNAL_DEBOUNCE)  # let the transaction finish / coalesce
        with _queue_lock:
            batch = list(_pending)
            _pending.clear()
            if not batch:
                _worker_active = False
                return
        for key in batch:
            try:
                refresh_key(key)
            except Exception:
                pass
