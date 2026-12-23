"""Django-rendered EXCO workspace pages (desktop + mobile variants).

Every studio screen lives inside the legacy /dashboard/ shell. Each page
picks a dedicated desktop or mobile template based on the ``namets_device``
cookie (written by the base template from the real viewport width), falling
back to a light user-agent check on the very first request.
"""
from __future__ import annotations

import re

from django.contrib.auth.decorators import login_required
from django.shortcuts import get_object_or_404, redirect, render

MOBILE_UA = re.compile(r'iphone|ipod|android.*mobile|windows phone|mobile', re.I)


def device_variant(request):
    """Return 'mobile' or 'desktop' for the current request."""
    forced = (request.GET.get('device') or '').strip().lower()
    if forced in ('mobile', 'desktop'):
        return forced
    cookie = (request.COOKIES.get('namets_device') or '').strip().lower()
    if cookie in ('mobile', 'desktop'):
        return cookie
    ua = request.META.get('HTTP_USER_AGENT') or ''
    if MOBILE_UA.search(ua):
        return 'mobile'
    # A narrow viewport hint via Client Hints (Chromium) when available.
    hint = (request.META.get('HTTP_SEC_CH_VIEWPORT_WIDTH') or '').strip()
    if hint.isdigit() and int(hint) <= 860:
        return 'mobile'
    return 'desktop'


def workspace_profile(user):
    """Small permission profile used to hide unreachable admin controls."""
    try:
        from api.api import _workspace_mini
        return _workspace_mini(user)
    except Exception:  # pragma: no cover - defensive fallback
        return {
            'id': getattr(user, 'pk', 0),
            'email': getattr(user, 'email', ''),
            'full_name': user.get_full_name() if hasattr(user, 'get_full_name') else '',
            'is_superuser': bool(getattr(user, 'is_superuser', False)),
            'is_staff': bool(getattr(user, 'is_staff', False)),
            'can_manage_settings': bool(getattr(user, 'is_superuser', False)),
            'can_manage_memo_policy': bool(getattr(user, 'is_superuser', False)),
            'can_manage_mosque': bool(getattr(user, 'is_superuser', False)),
            'can_manage_islam': bool(getattr(user, 'is_superuser', False)),
            'can_manage_certificates': bool(getattr(user, 'is_superuser', False)),
            'can_manage_community': bool(getattr(user, 'is_superuser', False)),
            'can_assign_offices': bool(getattr(user, 'is_superuser', False)),
            'can_manage_tasks': bool(getattr(user, 'is_superuser', False)),
            'can_use_datahub': bool(getattr(user, 'is_superuser', False)),
            'can_use_memos': bool(getattr(user, 'is_superuser', False)),
        }


def _render(request, page, **extra):
    variant = device_variant(request)
    ctx = {
        'device_variant': variant,
        'workspace': workspace_profile(request.user),
        'page_key': page,
    }
    ctx.update(extra)
    return render(request, f'dashboards/exco/{variant}/{page}.html', ctx)


@login_required
def messages_page(request):
    return _render(request, 'messages')


@login_required
def tasks_page(request):
    return _render(request, 'tasks')


@login_required
def memos_page(request):
    return _render(request, 'memos')


@login_required
def memo_form_page(request, pk=None):
    memo = None
    if pk is not None:
        from memos.models import Memo
        memo = get_object_or_404(Memo, pk=pk)
    return _render(request, 'memo_form', memo_id=(memo.pk if memo else ''))


@login_required
def memo_detail_page(request, pk):
    from memos.models import Memo
    memo = get_object_or_404(Memo, pk=pk)
    return _render(request, 'memo_detail', memo_id=memo.pk)


@login_required
def notifications_page(request):
    return _render(request, 'notifications')


@login_required
def settings_page(request):
    return _render(request, 'settings')


@login_required
def roles_page(request):
    return _render(request, 'roles')


@login_required
def executives_page(request):
    return _render(request, 'executives')


@login_required
def islam_studio_page(request):
    if (request.GET.get('tab') or '').strip().lower() == 'design':
        return redirect('/dashboard/certificate-studio/')
    return _render(request, 'islam_studio')


@login_required
def cbt_studio_page(request):
    return _render(request, 'cbt_studio')


@login_required
def certificate_studio_page(request):
    return _render(request, 'certificate_studio')


@login_required
def datahub_page(request):
    from core import archivehub

    variant = device_variant(request)
    return render(request, f'dashboards/exco/{variant}/datahub.html', {
        'device_variant': variant,
        'workspace': workspace_profile(request.user),
        'page_key': 'datahub',
        'categories': archivehub.category_counts(),
    })


# Legacy React-studio URLs now land on the Django workspace pages.
@login_required
def legacy_settings_redirect(request):
    tab = (request.GET.get('tab') or '').strip()
    target = '/dashboard/settings/'
    if tab:
        target += f'?tab={tab}'
    return redirect(target)


@login_required
def legacy_roles_redirect(request):
    return redirect('/dashboard/roles/')


@login_required
def legacy_executives_redirect(request):
    return redirect('/dashboard/executives/')


@login_required
def dashboard_catchall(request, rest=''):
    """Unknown /dashboard/* paths return to the dashboard home."""
    target = '/dashboard/'
    if rest and not rest.startswith(('api/',)):
        # Preserve simple query strings on deep links where possible.
        qs = request.META.get('QUERY_STRING') or ''
        if qs:
            target += '?' + qs
    return redirect(target)
