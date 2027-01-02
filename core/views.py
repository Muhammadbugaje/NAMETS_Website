import json
import logging
import os
import re
from functools import lru_cache

from django.conf import settings
from django.core.cache import cache
from django.db import DatabaseError
from django.shortcuts import render

from communications.selectors import (
    get_next_prayer,
    get_pinned_announcements,
    get_active_donation_campaigns,
    get_today_prayer_schedule,
)
from events.selectors import get_featured_events, get_upcoming_events
from academics.selectors import get_upcoming_sessions
from lostfound.selectors import get_recent_unclaimed
from community.selectors import get_active_developers, get_featured_patron
from gallery.selectors import get_recent_gallery_images


from django.contrib.auth.decorators import login_required
from django.views.decorators.csrf import ensure_csrf_cookie
from django.contrib import messages
from django.shortcuts import render, redirect

from .models import SiteSettings
from .forms import SiteSettingsForm

from core.models import HeroSlide

logger = logging.getLogger(__name__)




def get_cached(key, func, timeout=60):
    data = cache.get(key)
    if data is None:
        data = func()
        cache.set(key, data, timeout)
    return data


@lru_cache(maxsize=2)
def _read_manifest(path, mtime):
    with open(path, encoding='utf-8') as fh:
        manifest = json.load(fh)
    manifest['pages'] = [
        (re.compile('^' + re.sub(r':\w+', '[^/]+', address) + '/?$'), files)
        for address, files in manifest['pages'] if not address.endswith('/*')]
    return manifest


def spa_assets(path='/'):
    """The hashed files the page shell needs, including those of this page.

    Naming the page's own files here lets the browser fetch everything at
    once instead of discovering them one after another.
    """
    manifest_path = os.path.join(settings.BASE_DIR, 'static', 'spa', 'precache.json')
    try:
        manifest = _read_manifest(manifest_path, os.path.getmtime(manifest_path))
    except (OSError, ValueError, KeyError):
        logger.exception('The app build manifest is missing or unreadable')
        return {'entry': '', 'css': [], 'scripts': [], 'page_css': []}
    page = next((files for pattern, files in manifest['pages'] if pattern.match(path)), [])
    return {
        'entry': manifest['entry'],
        'css': manifest['css'],
        'scripts': manifest['shared'] + [f for f in page if f.endswith('.js')],
        'page_css': [f for f in page if f.endswith('.css')],
    }


LOADER_CACHE_KEY = 'spa:loader-settings'


def _loader_settings():
    """How the opening animation plays; asked for on every page load."""
    loader = cache.get(LOADER_CACHE_KEY)
    if loader is not None:
        return loader
    loader = {'enabled': True, 'style': 'mix', 'speed': 100}
    try:
        st = SiteSettings.objects.only(
            'loader_enabled', 'loader_style', 'loader_speed',
            'loader_adaptive', 'loader_fast_ms', 'loader_slow_ms',
            'loader_fast_seconds', 'loader_slow_seconds').first()
        if st is not None:
            fast_ms = int(st.loader_fast_ms or 150)
            slow_ms = int(st.loader_slow_ms or 600)
            if slow_ms <= fast_ms + 40:
                slow_ms = min(10000, fast_ms + 200)
            loader = {
                'enabled': bool(st.loader_enabled),
                'style': st.loader_style if st.loader_style in dict(SiteSettings.LOADER_CHOICES) else 'mix',
                'speed': max(50, min(200, int(st.loader_speed or 100))),
                'adaptive': bool(st.loader_adaptive),
                'fastMs': max(20, min(5000, fast_ms)),
                'slowMs': max(60, min(10000, slow_ms)),
                'fastSeconds': max(0.9, min(6.0, float(st.loader_fast_seconds or 2.2))),
                'slowSeconds': max(0.9, min(6.0, float(st.loader_slow_seconds or 3.8))),
            }
    except DatabaseError:
        return loader
    cache.set(LOADER_CACHE_KEY, loader, 600)
    return loader


@ensure_csrf_cookie
def spa(request, rest=None):
    """Phase 7: serve the Vite/React SPA shell (same origin as the API)."""
    from core.page_meta import page_meta
    from core.site_urls import public_origin
    response = render(request, 'spa.html', {
        'meta': page_meta(rest),
        'supabase_url': getattr(settings, 'SUPABASE_URL', ''),
        'supabase_anon_key': getattr(settings, 'SUPABASE_ANON_KEY', ''),
        'public_origin': public_origin(),
        'spa_loader_json': json.dumps(_loader_settings()),
        'spa': spa_assets('/' + (rest or '')),
    })
    # The shell holds nothing personal, so Cloudflare may share it. Browsers
    # still ask each time and so pick up a new release at once.
    response['Cache-Control'] = 'no-cache'
    response['X-Namets-Shared'] = '1'
    if (rest or '').strip('/') == 'loader-preview':
        # The Exco settings page frames this one screen (it shows only the
        # loading animation). Every other page keeps the site-wide DENY.
        del response['X-Namets-Shared']
        from core.security import csp_header
        policy = csp_header().replace("frame-ancestors 'none'", "frame-ancestors 'self'")
        response['X-Frame-Options'] = 'SAMEORIGIN'
        response['Content-Security-Policy' if getattr(settings, 'CSP_ENFORCE', False)
                 else 'Content-Security-Policy-Report-Only'] = policy
    return response


def robots(request):
    """What search engines may visit, and where the list of pages is."""
    from django.http import HttpResponse
    from core.site_urls import public_origin
    private = ('/admin/', '/accounts/', '/dashboard/', '/api/', '/impersonate/', '/settings/')
    lines = ['User-agent: *'] + [f'Disallow: {path}' for path in private]
    lines += ['', f'Sitemap: {public_origin()}/sitemap.xml', '']
    return HttpResponse('\n'.join(lines), content_type='text/plain; charset=utf-8')


def sitemap(request):
    """Every public page, announcement and event, for search engines."""
    from django.http import HttpResponse
    from django.utils import timezone
    from django.utils.html import escape
    from communications.models import Announcement
    from core.page_meta import PAGES
    from core.site_urls import public_origin
    from events.models import Event
    body = cache.get('sitemap')
    if body is None:
        paths = list(PAGES)
        paths += ['announcements/' + slug for slug in Announcement.objects.filter(
            is_active=True, publish_at__lte=timezone.now()).values_list('slug', flat=True)[:2000]]
        paths += ['events/' + slug for slug in Event.objects.filter(
            is_active=True).values_list('slug', flat=True)[:2000]]
        origin = public_origin()
        rows = ''.join(f'<url><loc>{escape(origin)}/app/{escape(path)}</loc></url>' for path in paths)
        body = ('<?xml version="1.0" encoding="UTF-8"?>'
                f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{rows}</urlset>')
        cache.set('sitemap', body, 3600)
    return HttpResponse(body, content_type='application/xml; charset=utf-8')


def service_worker(request):
    """Serve the offline/notification service worker at the origin root so
    its scope covers /app/ (a script under /static/spa/ could not control
    pages outside that path)."""
    import os
    from django.conf import settings as dj_settings
    from django.http import HttpResponse
    path = os.path.join(dj_settings.BASE_DIR, 'static', 'spa', 'sw.js')
    try:
        with open(path, 'rb') as fh:
            body = fh.read()
    except OSError:
        body = b"self.addEventListener('fetch', function(){});\n"
    response = HttpResponse(body, content_type='application/javascript; charset=utf-8')
    response['Service-Worker-Allowed'] = '/'
    response['Cache-Control'] = 'no-cache'
    return response


def homepage(request):
    # Build prayer times JSON for the JS countdown (homepage only)
    schedule = get_today_prayer_schedule()
    prayer_times_json = '{}'
    if schedule:
        prayer_times_json = json.dumps({
            'Fajr':    schedule.fajr_adhan.strftime('%H:%M'),
            'Dhuhr':   schedule.dhuhr_adhan.strftime('%H:%M'),
            'Asr':     schedule.asr_adhan.strftime('%H:%M'),
            'Maghrib': schedule.maghrib_adhan.strftime('%H:%M'),
            'Isha':    schedule.isha_adhan.strftime('%H:%M'),
        })

    context = {
        'next_prayer':       get_next_prayer(),
        'prayer_times_json': prayer_times_json,
        'pinned_announcements': get_cached(
            'hp_announcements', lambda: get_pinned_announcements()[:3], 60*2),
        'featured_event': get_cached(
            'hp_featured_event', lambda: get_featured_events().first(), 60*3),
        'upcoming_events': get_cached(
            'hp_upcoming_events', lambda: get_upcoming_events()[:2], 60*3),
        'upcoming_sessions': get_cached(
            'hp_sessions', lambda: get_upcoming_sessions()[:5], 60*5),
        'recent_items': get_cached(
            'hp_lost_found', lambda: get_recent_unclaimed()[:1], 60*5),
        'featured_patron':    get_cached('hp_patron',     get_featured_patron,                60*10),
        'active_developers':  get_cached('hp_developers', lambda: get_active_developers()[:3], 60*10),
        'active_campaigns':   get_cached('hp_campaigns',  lambda: get_active_donation_campaigns()[:1], 60*5),
        'recent_gallery_images': get_cached(
        'hp_gallery_v2', lambda: get_recent_gallery_images(6), 60*10),
        'hero_slides': HeroSlide.active(),
    }
    return render(request, 'core/homepage.html', context)



# ============================================================
#  SITE SETTINGS — EXCO edit page
# ============================================================

@login_required
def site_settings_view(request):
    """A proper EXCO page for editing SiteSettings (replaces Django admin)."""
    if not (request.user.is_superuser or request.user.has_perm('core.change_sitesettings')):
        messages.error(request, "Permission denied.")
        return redirect('dashboards:dashboard')

    # Singleton pattern — create once if missing
    settings_obj = SiteSettings.objects.first()
    if not settings_obj:
        settings_obj = SiteSettings.objects.create()

    if request.method == 'POST':
        form = SiteSettingsForm(request.POST, instance=settings_obj)
        if form.is_valid():
            form.save()
            messages.success(request, "✅ Site settings saved successfully.")
            return redirect('core:site_settings')
        else:
            messages.error(request, "Please fix the errors below before saving.")
    else:
        form = SiteSettingsForm(instance=settings_obj)

    return render(request, 'core/site_settings.html', {
        'form': form,
        'settings_obj': settings_obj,
    })


from django.http import HttpResponse, JsonResponse


def health_check(request):
    """Ultra-lightweight endpoint for uptime monitors and cron keep-alives."""
    return HttpResponse("ok", content_type="text/plain")


def edge_cache_stub(request, key):
    """Origin fallback for the Worker's /api/cache routes.

    Cloudflare normally answers these at the edge. When a request reaches
    Django (local runserver, or the Worker passing through), return an empty
    row instead of an HTML 404 page so the SPA quietly falls back to its
    Supabase/Render path.
    """
    response = JsonResponse(
        {'rows': []} if key == '__manifest'
        else {'key': key, 'payload': None, 'updated_at': None}
    )
    response['Cache-Control'] = 'no-store'
    return response


def terms(request):
    """Legacy entry point — serve the redesigned SPA Terms of Service page."""
    return redirect('/app/terms')


def privacy(request):
    """Legacy entry point — serve the redesigned SPA Privacy Policy page."""
    return redirect('/app/privacy')

