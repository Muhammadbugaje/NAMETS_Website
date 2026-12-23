"""Public SPA translation bundle endpoints (mounted at /api/v1/i18n)."""
from __future__ import annotations

from django.http import JsonResponse
from ninja import Router
from ninja.security import django_auth

from core import ui_i18n
from core.supabase_auth import DjangoTokenAuth, SupabaseJWTAuth

AUTH = [django_auth, SupabaseJWTAuth(), DjangoTokenAuth()]
router = Router(tags=['i18n'])


def _json(payload, status=200):
    return JsonResponse(payload, status=status, safe=True,
                        json_dumps_params={'ensure_ascii': False})


@router.get('/status', auth=None)
def translation_status(request):
    return _json({
        'configured': ui_i18n.is_configured(),
        'ttl_hours': ui_i18n.ttl_hours(),
        'catalog': {
            'count': ui_i18n.load_catalog()['count'],
            'hash': ui_i18n.load_catalog()['hash'],
        },
        'languages': ui_i18n.status_rows(),
    })


@router.post('/refresh/{lang}', auth=AUTH)
def translation_refresh(request, lang: str):
    user = getattr(request, 'user', None)
    if not (user and user.is_authenticated and (user.is_staff or user.is_superuser)):
        return _json({'detail': 'Administrator access is required.'}, status=403)
    code = ui_i18n.normalize_lang(lang)
    if not code:
        return _json({'detail': 'Unsupported language.'}, status=404)
    if not ui_i18n.is_configured():
        return _json({'detail': 'GEMINI_API_KEY is not configured.'}, status=503)
    scheduled = ui_i18n.schedule_refresh(code, force=True)
    return _json({'lang': code, 'scheduled': bool(scheduled)})


@router.get('/{lang}', auth=None)
def translation_bundle(request, lang: str):
    payload = ui_i18n.get_bundle(lang)
    if payload is None:
        return _json({'detail': 'Unsupported language.'}, status=404)
    response = _json(payload)
    response['Cache-Control'] = 'public, max-age=300, stale-while-revalidate=600'
    return response
