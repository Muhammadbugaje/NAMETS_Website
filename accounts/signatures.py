"""Exco office helpers and private signature lifecycle.

A signature is processed into a cropped, transparent PNG and stored as bytes
in the database (``accounts.ExcoSignature``). It is never exposed through
public media storage or a media URL: only the owner receives a preview over
an authenticated endpoint, and issued PDFs embed the bytes server-side.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import io
import re

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_SIGNATURE_BYTES = 8 * 1024 * 1024
MIN_SIGNATURE_EDGE = 6
MAX_SIGNATURE_WIDTH = 900
MAX_SIGNATURE_HEIGHT = 360

OFFICE_WAKEEL = 'Wakeel'
OFFICE_SECRETARY_GENERAL = 'Secretary General'
ROLE_OFFICE = {
    'wakeel': OFFICE_WAKEEL,
    'secretary_general': OFFICE_SECRETARY_GENERAL,
}
OFFICE_ROLE = {v.lower(): k for k, v in ROLE_OFFICE.items()}
ROLE_TITLES = {
    'wakeel': 'Wakeel',
    'secretary_general': 'Secretary General',
}


class SignatureMissing(ValidationError):
    """Raised when an office holder tries to sign without an active signature."""


def signature_missing_message(what='approval'):
    return (
        'Add your signature first: Profile → Signature. '
        f'Your {what} carries your signature, so it stays on hold until a '
        'signature is on file.'
    )


# ---------------------------------------------------------------------------
# Office membership (active assignments only)
# ---------------------------------------------------------------------------
def office_holders(office_name):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    return (User.objects
            .filter(is_active=True,
                    office_assignments__is_active=True,
                    office_assignments__office__name__iexact=office_name)
            .distinct())


def role_holders(role):
    office_name = ROLE_OFFICE.get(role)
    if not office_name:
        return None
    return office_holders(office_name)


def user_holds_office(user, office_name):
    if not user or not getattr(user, 'pk', None):
        return False
    rows = getattr(user, 'active_office_assignments', None)
    if rows is not None:
        target = (office_name or '').strip().lower()
        return any(
            ((getattr(getattr(a, 'office', None), 'name', '') or '').strip().lower()
             == target)
            for a in rows if getattr(a, 'is_active', True))
    return user.office_assignments.filter(
        is_active=True, office__name__iexact=office_name).exists()


def user_office_roles(user):
    """Return the signatory roles (wakeel / secretary_general) a user holds."""
    if not user or not getattr(user, 'pk', None):
        return []
    rows = getattr(user, 'active_office_assignments', None)
    if rows is not None:
        names = {
            (getattr(getattr(a, 'office', None), 'name', '') or '')
            for a in rows if getattr(a, 'is_active', True)
        }
    else:
        names = set(user.office_assignments.filter(is_active=True)
                    .values_list('office__name', flat=True))
    roles = []
    for name in names:
        role = OFFICE_ROLE.get((name or '').strip().lower())
        if role and role not in roles:
            roles.append(role)
    return roles


def user_holds_role(user, role):
    office_name = ROLE_OFFICE.get(role)
    return bool(office_name and user_holds_office(user, office_name))


# ---------------------------------------------------------------------------
# Image processing
# ---------------------------------------------------------------------------
def _decode_data_url(raw):
    raw = (raw or '').strip()
    match = re.match(r'^data:(image/(?:png|jpeg|jpg|webp));base64,(.+)$', raw, re.I | re.S)
    if not match:
        raise ValidationError('Draw or upload a PNG, JPG or WebP signature.')
    try:
        return base64.b64decode(match.group(2), validate=True)
    except (binascii.Error, ValueError):
        raise ValidationError('The drawn signature could not be read. Try again.')


def process_signature_bytes(data: bytes) -> tuple[bytes, dict]:
    """Turn an upload/drawing into a clean, transparent, cropped PNG.

    Returns ``(png_bytes, meta)``. Raises ``ValidationError`` with a
    user-friendly message for anything unusable.
    """
    if not data:
        raise ValidationError('Choose a signature image or draw your signature.')
    if len(data) > MAX_SIGNATURE_BYTES:
        raise ValidationError('The signature image is larger than 8 MB.')
    try:
        img = Image.open(io.BytesIO(data))
        img.load()
    except (UnidentifiedImageError, OSError, ValueError):
        raise ValidationError('That file is not a readable image. Use a PNG, JPG or WebP.')
    if img.width * img.height > 24_000_000:
        raise ValidationError('That image is too large. Use a smaller signature image.')
    img = ImageOps.exif_transpose(img).convert('RGBA')

    # Every real pixel is opaque? Then treat light pixels as background and
    # derive transparency from ink darkness. If the image already carries
    # transparency (a drawn/erased canvas), keep that alpha channel.
    alpha = img.getchannel('A')
    has_alpha = alpha.getextrema()[0] < 245
    if not has_alpha:
        gray = img.convert('L')
        lut = []
        for p in range(256):
            if p >= 238:
                lut.append(0)
            elif p <= 64:
                lut.append(255)
            else:
                lut.append(int((238 - p) * 255 / (238 - 64)))
        img.putalpha(gray.point(lut))

    # Trim transparent margins with a little breathing room.
    alpha = img.getchannel('A')
    bbox = alpha.point(lambda p: 255 if p > 14 else 0).getbbox()
    if bbox is None:
        raise ValidationError('The signature image looks blank. Use a clear signature on a plain background.')
    img = img.crop(bbox)
    if img.width < MIN_SIGNATURE_EDGE or img.height < MIN_SIGNATURE_EDGE:
        raise ValidationError('The signature is too small. Upload a larger, clearer image.')

    pad = 10
    padded = Image.new('RGBA', (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    padded.paste(img, (pad, pad))
    img = padded

    ratio = min(MAX_SIGNATURE_WIDTH / img.width, MAX_SIGNATURE_HEIGHT / img.height, 1.0)
    if ratio < 1.0:
        img = img.resize((max(1, int(img.width * ratio)), max(1, int(img.height * ratio))),
                         Image.Resampling.LANCZOS)

    # Ink coverage is useful for showing quality feedback to the owner.
    a = img.getchannel('A')
    hist = a.histogram()
    ink_pixels = sum(hist[24:])
    total = max(1, img.width * img.height)

    out = io.BytesIO()
    img.save(out, format='PNG', optimize=True)
    png = out.getvalue()
    return png, {
        'width': img.width,
        'height': img.height,
        'ink_ratio': round(ink_pixels / total, 4),
        'sha256': hashlib.sha256(png).hexdigest(),
    }


def process_drawing(data_url: str) -> tuple[bytes, dict]:
    return process_signature_bytes(_decode_data_url(data_url))


# ---------------------------------------------------------------------------
# Persistence / lifecycle
# ---------------------------------------------------------------------------
def _audit(user, action, sig, extra=None):
    try:
        from islamcenter.models import IslamAuditLog
        IslamAuditLog.objects.create(
            user=user, action=action, model='ExcoSignature',
            object_id=str(sig.pk) if sig else '',
            after=extra or {'sha256': getattr(sig, 'sha256', '')})
    except Exception:
        pass


def active_for(user):
    if not user or not getattr(user, 'pk', None):
        return None
    from .models import ExcoSignature
    return ExcoSignature.objects.filter(user=user, is_active=True).first()


def pending_for(user):
    if not user or not getattr(user, 'pk', None):
        return None
    from .models import ExcoSignature
    return ExcoSignature.objects.filter(
        user=user, is_active=False, accepted_at__isnull=True).first()


def signature_at(user, at=None):
    """The signature that was active for ``user`` at time ``at`` (or now)."""
    from .models import ExcoSignature
    if not user or not getattr(user, 'pk', None):
        return None
    qs = ExcoSignature.objects.filter(user=user, accepted_at__isnull=False)
    if at is not None:
        row = qs.filter(accepted_at__lte=at).order_by('-accepted_at').first()
        if row:
            return row
    return active_for(user)


def png_for(user, at=None):
    sig = signature_at(user, at)
    return bytes(sig.image) if sig is not None and sig.image else None


def snapshot_for(user, at=None):
    """A self-contained signature snapshot for embedding in documents."""
    sig = signature_at(user, at)
    if sig is None or not sig.image:
        return None
    png = bytes(sig.image)
    return {
        'user_id': user.pk,
        'name': user.get_full_name() or user.email,
        'image': base64.b64encode(png).decode('ascii'),
        'sha256': hashlib.sha256(png).hexdigest(),
        'width': sig.width,
        'height': sig.height,
        'accepted_at': sig.accepted_at.isoformat() if sig.accepted_at else None,
    }


def require_active_signature(user, what='approval'):
    sig = active_for(user)
    if sig is None:
        raise SignatureMissing(signature_missing_message(what))
    return sig


@transaction.atomic
def save_pending(user, *, data: bytes, source_kind='upload', source_name='', ink='navy'):
    from .models import ExcoSignature
    png, info = process_signature_bytes(data)
    if ink not in dict(ExcoSignature.INK_CHOICES):
        ink = 'navy'
    # Only one pending signature is kept; the active one is untouched until
    # the owner explicitly accepts the new one.
    ExcoSignature.objects.filter(
        user=user, is_active=False, accepted_at__isnull=True).delete()
    sig = ExcoSignature.objects.create(
        user=user, image=png, source_name=(source_name or '')[:255],
        source_kind=source_kind if source_kind in dict(ExcoSignature.SOURCE_CHOICES) else 'upload',
        ink=ink, width=info['width'], height=info['height'],
        ink_ratio=info['ink_ratio'], sha256=info['sha256'],
        is_active=False, accepted_at=None, created_by=user,
    )
    _audit(user, 'signature_upload', sig, {'kind': sig.source_kind, 'sha256': sig.sha256})
    return sig


def save_pending_drawing(user, data_url: str, ink='navy'):
    data = _decode_data_url(data_url)
    return save_pending(user, data=data, source_kind='draw',
                        source_name='drawn-on-screen', ink=ink)


@transaction.atomic
def accept_pending(user):
    from .models import ExcoSignature
    pending = (ExcoSignature.objects.select_for_update()
               .filter(user=user, is_active=False, accepted_at__isnull=True)
               .order_by('-created_at').first())
    if pending is None:
        raise ValidationError('There is no new signature waiting to be accepted.')
    now = timezone.now()
    (ExcoSignature.objects.select_for_update()
     .filter(user=user, is_active=True).exclude(pk=pending.pk)
     .update(is_active=False, retired_at=now))
    pending.is_active = True
    pending.accepted_at = now
    pending.retired_at = None
    pending.save(update_fields=['is_active', 'accepted_at', 'retired_at', 'updated_at'])
    _audit(user, 'signature_accept', pending, {'sha256': pending.sha256})
    return pending


def discard_pending(user):
    from .models import ExcoSignature
    deleted, _ = ExcoSignature.objects.filter(
        user=user, is_active=False, accepted_at__isnull=True).delete()
    return bool(deleted)


@transaction.atomic
def retire_active(user):
    from .models import ExcoSignature
    now = timezone.now()
    rows = list(ExcoSignature.objects.select_for_update().filter(user=user, is_active=True))
    for row in rows:
        row.is_active = False
        row.retired_at = now
        row.save(update_fields=['is_active', 'retired_at', 'updated_at'])
        _audit(user, 'signature_remove', row, {'sha256': row.sha256})
    return len(rows)


# ---------------------------------------------------------------------------
# Serialisation (owner/admin only; preview is inline base64, not a URL)
# ---------------------------------------------------------------------------
def serialize_signature(sig, include_image=True):
    if sig is None:
        return None
    data = {
        'id': sig.pk,
        'source_kind': sig.source_kind,
        'source_name': sig.source_name,
        'ink': sig.ink,
        'width': sig.width,
        'height': sig.height,
        'ink_ratio': sig.ink_ratio,
        'sha256': sig.sha256,
        'is_active': sig.is_active,
        'is_pending': bool(not sig.is_active and sig.accepted_at is None),
        'accepted_at': sig.accepted_at.isoformat() if sig.accepted_at else None,
        'retired_at': sig.retired_at.isoformat() if sig.retired_at else None,
        'created_at': sig.created_at.isoformat() if sig.created_at else None,
    }
    if include_image and sig.image:
        data['preview'] = (
            'data:image/png;base64,' + base64.b64encode(bytes(sig.image)).decode('ascii'))
    return data


def signature_state(user):
    return {
        'active': serialize_signature(active_for(user)),
        'pending': serialize_signature(pending_for(user)),
        'roles': user_office_roles(user),
    }
