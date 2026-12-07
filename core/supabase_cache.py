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
import threading
import time
import urllib.request
import urllib.error

from django.conf import settings

TABLE = 'namets_content_cache'
TTL_SECONDS = 60 * 60  # refresh hourly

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
}

# list key -> (detail key prefix, detail path template, slug field)
DETAIL_BUILDERS = {
    'events-upcoming': ('event-', '/api/v1/events/{slug}'),
    'events-past': ('event-', '/api/v1/events/{slug}'),
    'announcements': ('announcement-', '/api/v1/announcements/{slug}'),
    'courses': ('course-', '/api/v1/courses/{slug}'),
}

_lock = threading.Lock()
_last_sync = {}  # cache key -> monotonic timestamp of last sync attempt


def cache_key_for_path(path):
    """Map an incoming /api/v1 path+query to its Supabase cache key (or None)."""
    if not path.startswith('/api/v1/'):
        return None
    rest = path[len('/api/v1'):]
    clean = rest.split('?', 1)[0]
    if rest.startswith('/events?when=past'):
        return 'events-past'
    if rest.startswith('/events?when=upcoming'):
        return 'events-upcoming'
    parts = [seg for seg in clean.split('/') if seg]
    if len(parts) == 2 and parts[0] in ('events', 'announcements', 'courses'):
        prefix = {'events': 'event-', 'announcements': 'announcement-', 'courses': 'course-'}[parts[0]]
        return prefix + parts[1]
    if clean == '/resources' and 'q=' in rest and rest.split('q=', 1)[1].strip(' &'):
        return None  # search variants are not the cached catalogue
    if clean == '/library' and rest not in ('', '?q=&category=0&sort=title'):
        return None
    if clean == '/exams' and 'course=' in rest:
        return None
    for key, list_path in LIST_PATHS.items():
        if clean == list_path[len('/api/v1'):].split('?', 1)[0]:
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
    body = json.dumps([{'key': key, 'payload': payload}]).encode()
    req = urllib.request.Request(
        f'{url}/rest/v1/{TABLE}', data=body, method='POST',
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
    from django.test import Client
    client = Client(RaiseRequestException=False)
    resp = client.get(path)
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


def maybe_schedule_refresh(path):
    """Background hourly refresh, triggered by a public API hit.

    No-ops when the service-role key is not configured (local dev), so the
    app simply reads from Render/Supabase as before.
    """
    if not (_supabase_url() and _service_key()):
        return
    key = cache_key_for_path(path)
    if not key:
        return
    now = time.monotonic()
    with _lock:
        if now - _last_sync.get(key, 0) < TTL_SECONDS - 300:  # attempt at most hourly (5m slack)
            return
        _last_sync[key] = now

    def _run():
        try:
            if key in LIST_PATHS:
                sync_key(key)
            else:
                # detail key: refresh just that detail
                prefix = next((p for p in ('event-', 'announcement-', 'course-') if key.startswith(p)), None)
                if prefix:
                    slug = key[len(prefix):]
                    base = {'event-': '/api/v1/events/', 'announcement-': '/api/v1/announcements/',
                            'course-': '/api/v1/courses/'}[prefix]
                    payload = _fetch_json(base + slug)
                    if payload is not None:
                        upsert(key, payload)
        except Exception:
            pass

    threading.Thread(target=_run, daemon=True).start()
