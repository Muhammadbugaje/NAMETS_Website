"""Canonical public origin helpers.

Every emailed link, unsubscribe URL, crest image and returned file URL must
point at the public website origin (the Cloudflare Worker / custom domain),
never at an internal Render hostname or localhost.
"""
from __future__ import annotations

from django.conf import settings

FALLBACK_PUBLIC_ORIGIN = 'https://namets-web.muhammad-iliyasu2348.workers.dev'


def public_origin() -> str:
    """Return the configured public origin without a trailing slash."""
    configured = (
        getattr(settings, 'PUBLIC_SITE_URL', '')
        or getattr(settings, 'SITE_URL', '')
        or FALLBACK_PUBLIC_ORIGIN
    )
    origin = str(configured).strip().rstrip('/')
    if not origin:
        origin = FALLBACK_PUBLIC_ORIGIN
    if not origin.startswith(('http://', 'https://')):
        origin = 'https://' + origin
    return origin


def public_url(path: str = '') -> str:
    """Join a path onto the canonical public origin."""
    if not path:
        return public_origin() + '/'
    if path.startswith(('http://', 'https://')):
        return path
    return public_origin() + (path if path.startswith('/') else '/' + path)
