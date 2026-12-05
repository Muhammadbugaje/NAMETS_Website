"""Upload validators (BUG-DRIFT-01: restored from the original NAMETS repo)."""
import re

from django.core.exceptions import ValidationError

BAD_SVG = re.compile(
    rb'<\s*script|on[a-z]+\s*=|<\s*foreignObject|javascript:|<\s*iframe|<!ENTITY',
    re.I)


def validate_logo(f):
    """Accept svg/png/jpg/webp up to 1 MB; SVGs must be free of scripts and
    event handlers."""
    name = (f.name or '').lower()
    ext = name.rsplit('.', 1)[-1] if '.' in name else ''
    if ext not in ('svg', 'png', 'jpg', 'jpeg', 'webp'):
        raise ValidationError('Use an SVG, PNG, JPG or WebP file.')
    if f.size > 1024 * 1024:
        raise ValidationError('The logo must be 1 MB or smaller.')
    head = f.read()
    f.seek(0)
    if ext == 'svg':
        if b'<svg' not in head[:2048].lower() or BAD_SVG.search(head):
            raise ValidationError(
                'That SVG contains scripts or is not a valid SVG.')
    elif ext == 'png' and not head.startswith(b'\x89PNG'):
        raise ValidationError('That file is not a real PNG.')
    elif ext in ('jpg', 'jpeg') and not head.startswith(b'\xff\xd8'):
        raise ValidationError('That file is not a real JPG.')
    return f
