"""Template helpers for optimized media delivery."""
from django import template

from core.media import field_media_url, optimize_cloudinary_url

register = template.Library()


@register.filter(name='media_url')
def media_url(field, width=None):
    """`{{ image|media_url:"800" }}` → Cloudinary-transformed, cached URL."""
    try:
        w = int(width) if width not in (None, '') else None
    except (TypeError, ValueError):
        w = None
    return field_media_url(field, width=w)


@register.filter(name='optimized_url')
def optimized_url(url, width=None):
    try:
        w = int(width) if width not in (None, '') else None
    except (TypeError, ValueError):
        w = None
    return optimize_cloudinary_url(str(url or ''), width=w)
