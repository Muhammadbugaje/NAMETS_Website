"""Automatic cleanup of cloud/local media when rows are replaced or deleted.

Django's ``CloudinaryField`` stores a ``CloudinaryResource`` describing an
upload that lives outside the database.  Deleting the row (or swapping in a
new upload) would otherwise leave the old asset behind forever.  These
signals centralise that lifecycle so every model gets the same behaviour:
announcements, gallery images, patron photos, profile pictures, magazine
PDFs, mosque covers, and so on.

Deletion is intentionally best-effort: a storage/network failure is logged but
never blocks the database operation.  Configured brand assets (for example the
default logo referenced by ``settings.LOGO_URL``) are protected.
"""
from __future__ import annotations

import logging
import re
import sys
from concurrent.futures import ThreadPoolExecutor

from django.db import transaction
from django.db.models.signals import pre_delete, pre_save

logger = logging.getLogger(__name__)
_remover = ThreadPoolExecutor(max_workers=2, thread_name_prefix='media-delete')


def _is_cloudinary_field(field) -> bool:
    return field.__class__.__name__ == 'CloudinaryField' or hasattr(field, 'resource_type') and hasattr(field, 'type')


def _is_file_field(field) -> bool:
    return getattr(field, 'get_internal_type', lambda: '')() in (
        'FileField', 'ImageField') or hasattr(field, 'storage') and hasattr(field, 'upload_to')


def media_fields_for(model):
    """Return all Cloudinary/File/Image fields declared on ``model``."""
    fields = []
    for field in model._meta.concrete_fields:
        if _is_cloudinary_field(field) or _is_file_field(field):
            fields.append(field)
    return fields


_MEDIA_FIELD_CACHE = {}


def _cached_media_fields(model):
    key = model._meta.label_lower
    fields = _MEDIA_FIELD_CACHE.get(key)
    if fields is None:
        fields = media_fields_for(model)
        _MEDIA_FIELD_CACHE[key] = fields
    return fields


# ---------------------------------------------------------------------------
# Cloudinary resource helpers
# ---------------------------------------------------------------------------
_CLOUDINARY_FIELD_RE = re.compile(
    r'^(?:(?P<resource_type>[^/]+)/)?(?:(?P<type>[^/]+)/)?'
    r'(?:v\d+/)?(?P<public_id>.+?)(?:\.(?P<format>[a-zA-Z0-9]+))?$'
)


def _cloudinary_resource(value, field=None):
    """Normalise a Cloudinary field value/DB string to a resource-like object."""
    if not value:
        return None
    if hasattr(value, 'public_id'):
        return value
    # UploadedFile / file-like values have not been uploaded yet.
    if hasattr(value, 'read') or hasattr(value, 'chunks'):
        return None
    if field is not None:
        try:
            parsed = field.to_python(value)
            if parsed is not None and not isinstance(parsed, str):
                return parsed
        except Exception:
            pass
    if isinstance(value, str):
        public_id = value
        resource_type = getattr(field, 'resource_type', None) or 'image'
        upload_type = getattr(field, 'type', None) or 'upload'
        # Stored DB form can be ``image/upload/v123/folder/file.ext``.
        parts = value.split('/')
        if len(parts) >= 3 and parts[1] in ('upload', 'authenticated', 'private', 'fetch', 'facebook', 'twitter', 'youtube'):
            resource_type, upload_type = parts[0], parts[1]
            rest = parts[2:]
            if rest and re.fullmatch(r'v\d+', rest[0]):
                rest = rest[1:]
            public_id = '/'.join(rest)
        public_id = re.sub(r'\.[a-zA-Z0-9]{2,5}$', '', public_id)
        return type('_CloudResource', (), {
            'public_id': public_id,
            'resource_type': resource_type,
            'type': upload_type,
        })()
    return None


def _cloudinary_key(value, field=None):
    res = _cloudinary_resource(value, field)
    if res is None or not getattr(res, 'public_id', None):
        return None
    return (
        str(res.public_id),
        str(getattr(res, 'resource_type', None) or getattr(field, 'resource_type', None) or 'image'),
        str(getattr(res, 'type', None) or getattr(field, 'type', None) or 'upload'),
    )


def protected_cloudinary_public_ids():
    """Public IDs that must never be destroyed (configured brand defaults)."""
    from django.conf import settings
    ids = set()
    for attr in ('LOGO_URL', 'DEFAULT_LOGO_URL', 'SITE_LOGO_URL'):
        url = getattr(settings, attr, '') or ''
        if url and 'res.cloudinary.com' in str(url):
            match = re.search(r'/upload/(?:v\d+/)?(.+?)(?:\.[a-zA-Z0-9]{2,5})?$', str(url))
            if match:
                ids.add(match.group(1))
    extra = getattr(settings, 'PROTECTED_MEDIA_PUBLIC_IDS', ()) or ()
    ids.update(str(x) for x in extra if x)
    # Known bundled NAMETS emblem used as a fallback across templates.
    ids.add('Namets_oaapzr')
    return ids


def delete_cloudinary_asset(public_id, resource_type='image', upload_type='upload'):
    """Destroy one Cloudinary asset, trying sensible fallbacks for PDFs/raw.

    Returns True when Cloudinary reports ``ok``.  Missing credentials or
    transport errors are swallowed and logged.
    """
    if not public_id or not str(public_id).strip():
        return False
    public_id = str(public_id)
    if public_id in protected_cloudinary_public_ids():
        logger.debug('Skipping protected Cloudinary asset %s', public_id)
        return False
    try:
        import cloudinary.uploader as uploader
    except Exception:
        logger.debug('Cloudinary uploader unavailable; cannot delete %s', public_id)
        return False

    primary_rt = resource_type or 'image'
    primary_type = upload_type or 'upload'
    attempts = [(primary_rt, primary_type)]
    for fallback_rt in ('image', 'raw', 'video'):
        for fallback_type in (primary_type, 'upload'):
            pair = (fallback_rt, fallback_type)
            if pair not in attempts:
                attempts.append(pair)

    last_exc = None
    for rt, tp in attempts:
        try:
            result = uploader.destroy(
                public_id, resource_type=rt, type=tp, invalidate=True)
        except Exception as exc:  # network / credentials / bad id
            last_exc = exc
            continue
        status = ''
        if isinstance(result, dict):
            status = str(result.get('result') or '').lower()
        if status == 'ok':
            return True
        # An explicit "not found" usually means the stored type was wrong;
        # keep trying the remaining resource types.
    if last_exc is not None:
        logger.debug('Cloudinary destroy failed for %s: %s', public_id, last_exc)
    return False


def delete_media_value(value, field=None):
    """Delete the storage object behind a CloudinaryField/FileField value.

    Accepts either a field value (CloudinaryResource, FieldFile, string) or a
    model instance together with a field.  Returns True when a delete was
    attempted successfully.
    """
    if value is None:
        return False

    if _is_cloudinary_field(field) if field is not None else (
            hasattr(value, 'public_id') or (isinstance(value, str) and '/upload/' in value)):
        res = _cloudinary_resource(value, field)
        key = _cloudinary_key(value, field)
        if key is None:
            return False
        public_id, resource_type, upload_type = key
        return delete_cloudinary_asset(public_id, resource_type, upload_type)

    # Plain FileField / ImageField: delete through the field's storage.
    name = ''
    storage = None
    if isinstance(value, str):
        name = value
        storage = getattr(field, 'storage', None)
    else:
        name = getattr(value, 'name', '') or ''
        storage = getattr(value, 'storage', None) or getattr(field, 'storage', None)
    if not name or storage is None:
        return False
    # Never delete static assets or paths outside media storage.
    if str(name).startswith(('http://', 'https://', '/static/')):
        return False
    try:
        storage.delete(name)
        return True
    except Exception as exc:
        logger.debug('Media storage delete failed for %s: %s', name, exc)
        return False


# ---------------------------------------------------------------------------
# Signal receivers
# ---------------------------------------------------------------------------
def _delete_later(value, field):
    """Remove the stored file once the change is saved, without keeping the page waiting.

    Each file is a slow call to the media host. Done inside the request, a
    gallery of twenty photos could outlast the page, which then reported an
    error for a deletion that had gone through. Waiting for the commit also
    keeps the file when the change itself is rolled back.
    """
    if 'test' in sys.argv:
        delete_media_value(value, field)
        return
    transaction.on_commit(lambda: _remover.submit(delete_media_value, value, field))


def _cleanup_instance_fields(instance, fields, *, old_values=None):
    for field in fields:
        try:
            if old_values is None:
                value = getattr(instance, field.attname)
            else:
                value = old_values.get(field.attname)
            if value in (None, ''):
                continue
            _delete_later(value, field)
        except Exception as exc:
            logger.debug('Media cleanup skipped for %s.%s: %s',
                         instance.__class__.__name__, field.name, exc)


def media_pre_delete(sender, instance, **kwargs):
    fields = _cached_media_fields(sender)
    if not fields:
        return
    _cleanup_instance_fields(instance, fields)


def media_pre_save(sender, instance, **kwargs):
    if instance._state.adding or instance.pk is None:
        return
    fields = _cached_media_fields(sender)
    if not fields:
        return
    update_fields = kwargs.get('update_fields')
    allowed = set(update_fields) if update_fields is not None else None
    names = []
    for field in fields:
        if allowed is not None and not ({field.name, field.attname} & allowed):
            continue
        names.append(field.attname)
    if not names:
        return
    try:
        old_values = (sender._base_manager.filter(pk=instance.pk)
                      .values(*names).first())
    except Exception:
        old_values = None
    if not old_values:
        return
    for field in fields:
        if allowed is not None and not ({field.name, field.attname} & allowed):
            continue
        old = old_values.get(field.attname)
        if old in (None, ''):
            continue
        new = getattr(instance, field.attname)
        if _is_cloudinary_field(field):
            old_key = _cloudinary_key(old, field)
            new_key = _cloudinary_key(new, field)
            # An UploadedFile (new upload) has no key yet -> replacement.
            if new_key is not None and old_key == new_key:
                continue
            if new_key is None and isinstance(new, str) and new == old:
                continue
            try:
                delete_media_value(old, field)
            except Exception as exc:
                logger.debug('Cloudinary replacement cleanup skipped: %s', exc)
        else:
            old_name = old if isinstance(old, str) else getattr(old, 'name', '')
            new_name = new if isinstance(new, str) else getattr(new, 'name', '')
            if not old_name or old_name == new_name:
                continue
            try:
                delete_media_value(old_name, field)
            except Exception as exc:
                logger.debug('File replacement cleanup skipped: %s', exc)


pre_delete.connect(media_pre_delete, dispatch_uid='core.media_pre_delete')
pre_save.connect(media_pre_save, dispatch_uid='core.media_pre_save')
