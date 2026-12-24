"""Media URL helpers — Cloudinary-aware delivery transforms.

Cloudinary stores the original upload and can resize/convert on the fly from
the URL (`f_auto,q_auto,w_...`). Serving WebP/AVIF at the displayed width cuts
multi-megabyte hero/gallery payloads by an order of magnitude without changing
stored files. Non-Cloudinary URLs (local /static, R2) are returned untouched.
"""
from __future__ import annotations

from urllib.parse import urlsplit, urlunsplit

_IMAGE_EXTENSIONS = ('.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp', '.tif', '.tiff', '.heic')
_CLOUDINARY_HOSTS = ('res.cloudinary.com',)


def _is_version_segment(segment: str) -> bool:
    return bool(segment) and segment[0] == 'v' and segment[1:].isdigit()


def optimize_cloudinary_url(url: str, width=None, height=None, *, quality='auto',
                            fetch_format='auto', crop='limit') -> str:
    """Insert Cloudinary delivery transforms into an upload URL.

    Idempotent: URLs that already carry a transformation segment are returned
    as-is so callers can safely pass stored values through again.
    """
    if not url or not isinstance(url, str):
        return url or ''
    try:
        parts = urlsplit(url)
    except Exception:
        return url
    if (parts.hostname or '').lower() not in _CLOUDINARY_HOSTS:
        return url
    segments = parts.path.split('/')
    try:
        upload_idx = segments.index('upload')
    except ValueError:
        return url
    tail = segments[upload_idx + 1:]
    if not tail:
        return url
    first = tail[0]
    # Already transformed (e.g. c_limit,f_auto,q_auto,w_600 or t_...): leave it.
    if first and not _is_version_segment(first):
        return url
    ext_source = segments[-1].lower().split('?', 1)[0]
    if not ext_source.endswith(_IMAGE_EXTENSIONS):
        return url
    transforms = []
    if crop and (width or height):
        transforms.append(f'c_{crop}')
    if fetch_format:
        transforms.append(f'f_{fetch_format}')
    if quality:
        transforms.append(f'q_{quality}')
    if width:
        transforms.append(f'w_{int(width)}')
    if height:
        transforms.append(f'h_{int(height)}')
    if not transforms:
        return url
    new_segments = segments[:upload_idx + 1] + [','.join(transforms)] + tail
    return urlunsplit((
        parts.scheme,
        parts.netloc,
        '/'.join(new_segments),
        parts.query,
        parts.fragment,
    ))


def field_media_url(field, width=None, height=None, **kwargs) -> str:
    """Best-effort URL for an ImageField/CloudinaryField/FieldFile value."""
    if not field:
        return ''
    try:
        raw = field.url or ''
    except Exception:
        return ''
    return optimize_cloudinary_url(raw, width=width, height=height, **kwargs)
