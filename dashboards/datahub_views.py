"""DataHub (superadmin): ZIP archive export/import by category.

Export picks whole categories into one ZIP (manifest + JSON tables).
Import previews every row (new / update / unchanged / conflict) before
anything is written, then merges in a single transaction.
"""
import uuid
from functools import wraps

from django.contrib import messages
from django.core.cache import cache
from django.http import HttpResponse
from django.shortcuts import redirect, render
from django.utils import timezone

from core import archivehub


def superuser_only(view):
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        if not (request.user.is_authenticated and request.user.is_superuser):
            messages.error(request, 'The DataHub is restricted to super administrators.')
            return redirect('dashboards:dashboard')
        return view(request, *args, **kwargs)
    return wrapper


@superuser_only
def datahub_index(request):
    return render(request, 'dashboards/datahub.html', {
        'categories': archivehub.category_counts(),
    })


@superuser_only
def datahub_export(request):
    if request.method != 'POST':
        return redirect('dashboards:datahub')
    keys = request.POST.getlist('category')
    try:
        payload = archivehub.export_zip(keys)
    except ValueError as exc:
        messages.error(request, str(exc))
        return redirect('dashboards:datahub')
    stamp = timezone.now().strftime('%Y%m%d-%H%M')
    response = HttpResponse(payload, content_type='application/zip')
    response['Content-Disposition'] = f'attachment; filename="namets-datahub-{stamp}.zip"'
    response['Cache-Control'] = 'no-store'
    return response


@superuser_only
def datahub_import_preview(request):
    if request.method != 'POST':
        return redirect('dashboards:datahub')
    upload = request.FILES.get('archive')
    if not upload:
        messages.error(request, 'Choose a NAMETS DataHub ZIP file first.')
        return redirect('dashboards:datahub')
    try:
        manifest, data_map, media = archivehub.read_archive(upload.read())
    except ValueError as exc:
        messages.error(request, str(exc))
        return redirect('dashboards:datahub')
    preview = archivehub.classify(manifest, data_map)
    token = uuid.uuid4().hex
    cache.set(f'datahub-import:{token}', {
        'manifest': manifest, 'data': data_map, 'media': media,
        'user_id': request.user.id,
    }, timeout=3600)
    return render(request, 'dashboards/datahub_preview.html', {
        'manifest': manifest, 'preview': preview, 'token': token,
    })


@superuser_only
def datahub_import_apply(request):
    if request.method != 'POST':
        return redirect('dashboards:datahub')
    token = request.POST.get('token', '')
    key = f'datahub-import:{token}'
    stored = cache.get(key)
    if not stored or stored.get('user_id') != request.user.id:
        messages.error(request, 'That import preview has expired. Please upload the file again.')
        return redirect('dashboards:datahub')
    counts = archivehub.apply_import(stored['manifest'], stored['data'], stored.get('media'))
    cache.delete(key)
    return render(request, 'dashboards/datahub_done.html', {'counts': counts})
