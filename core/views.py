import json
from django.shortcuts import render
from django.core.cache import cache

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




def get_cached(key, func, timeout=60):
    data = cache.get(key)
    if data is None:
        data = func()
        cache.set(key, data, timeout)
    return data


def _spa_preloads():
    """Hashed assets the SPA shell should preload (vendor chunk, if built)."""
    import json
    import os
    from django.conf import settings as dj_settings

    def build():
        path = os.path.join(dj_settings.BASE_DIR, 'static', 'spa', 'precache.json')
        try:
            with open(path, 'r', encoding='utf-8') as fh:
                files = json.load(fh).get('files', [])
        except (OSError, ValueError):
            return {}
        vendor = next(
            (f for f in files if isinstance(f, str) and f.startswith('chunk-vendor-')),
            '',
        )
        vendor_css = next(
            (f for f in files if isinstance(f, str) and f.startswith('assets/vendor-') and f.endswith('.css')),
            '',
        )
        return {'spa_vendor_chunk': vendor, 'spa_vendor_css': vendor_css}

    return get_cached('spa_preloads', build, 30)


@ensure_csrf_cookie
def spa(request, rest=None):
    """Phase 7: serve the Vite/React SPA shell (same origin as the API)."""
    import os
    from django.conf import settings as dj_settings

    def asset_version(name: str) -> str:
        path = os.path.join(dj_settings.BASE_DIR, 'static', 'spa', name)
        try:
            return str(int(os.path.getmtime(path)))
        except OSError:
            return '1'

    from core.site_urls import public_origin
    import json
    loader = {'enabled': True, 'style': 'cube', 'speed': 100}
    try:
        from core.models import SiteSettings
        st = SiteSettings.objects.only(
            'loader_enabled', 'loader_style', 'loader_speed',
            'loader_adaptive', 'loader_fast_ms', 'loader_slow_ms',
            'loader_fast_seconds', 'loader_slow_seconds').first()
        if st is not None:
            style = getattr(st, 'loader_style', 'cube') or 'cube'
            speed = int(getattr(st, 'loader_speed', 100) or 100)
            fast_ms = int(getattr(st, 'loader_fast_ms', 150) or 150)
            slow_ms = int(getattr(st, 'loader_slow_ms', 600) or 600)
            if slow_ms <= fast_ms + 40:
                slow_ms = min(10000, fast_ms + 200)
            fast_s = float(getattr(st, 'loader_fast_seconds', 2.2) or 2.2)
            slow_s = float(getattr(st, 'loader_slow_seconds', 3.8) or 3.8)
            loader = {
                'enabled': bool(getattr(st, 'loader_enabled', True)),
                'style': style if style in ('cube', 'sweep') else 'cube',
                'speed': max(50, min(200, speed)),
                'adaptive': bool(getattr(st, 'loader_adaptive', True)),
                'fastMs': max(20, min(5000, fast_ms)),
                'slowMs': max(60, min(10000, slow_ms)),
                'fastSeconds': max(0.9, min(6.0, fast_s)),
                'slowSeconds': max(0.9, min(6.0, slow_s)),
            }
    except Exception:
        pass
    response = render(request, 'spa.html', {
        'supabase_url': getattr(dj_settings, 'SUPABASE_URL', ''),
        'supabase_anon_key': getattr(dj_settings, 'SUPABASE_ANON_KEY', ''),
        'public_origin': public_origin(),
        'spa_loader_json': json.dumps(loader),
        'spa_js_version': asset_version('app.js'),
        'spa_css_version': asset_version('app.css'),
        **_spa_preloads(),
    })
    if (rest or '').strip('/') == 'loader-preview':
        # The Exco settings page frames this one screen (it shows only the
        # loading animation). Every other page keeps the site-wide DENY.
        from core.security import csp_header
        policy = csp_header().replace("frame-ancestors 'none'", "frame-ancestors 'self'")
        response['X-Frame-Options'] = 'SAMEORIGIN'
        response['Content-Security-Policy' if getattr(dj_settings, 'CSP_ENFORCE', False)
                 else 'Content-Security-Policy-Report-Only'] = policy
    return response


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

