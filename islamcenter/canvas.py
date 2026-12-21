"""Editable certificate canvas — layer schema, validation, tokens and helpers.

A certificate design may carry an optional ``canvas`` object with a list of
free-form layers (text, tokens, shapes, images, signatures, seals and QR
codes). Designs without a canvas keep rendering through the original Study
Hub layout, so existing certificates and templates are untouched. Studio
editing can synthesize an editable layer stack from any legacy preset.
"""
from __future__ import annotations

import copy
import re
from urllib.parse import urlparse

from django.conf import settings

CANVAS_SIZES = {
    'landscape': (1123, 794),
    'portrait': (794, 1123),
}
MAX_LAYERS = 80
MAX_TEXT = 700
MAX_DATA_URL = 2_200_000

FONTS = ('serif', 'sans', 'display', 'arabic')
ALIGNMENTS = ('left', 'center', 'right')
SHAPES = ('rect', 'round', 'ellipse', 'line', 'diamond')
IMAGE_ASSETS = ('logo', 'mark', 'seal', 'watermark')
SIGNATURE_ROLES = (
    'wakeel', 'secretary_general', 'ict_head', 'president', 'coordinator', 'custom',
)
LAYER_TYPES = ('text', 'token', 'shape', 'image', 'signature', 'seal', 'qr')

TOKENS = (
    'name', 'email', 'matric_number', 'department', 'level', 'kind',
    'office', 'role_title', 'award_title', 'category', 'category_label',
    'reason', 'date', 'issued_on', 'number', 'organisation', 'score',
    'level_title', 'verify_url', 'group_label',
)

SAMPLE_TOKENS = {
    'name': 'Amina Bello Yusuf',
    'email': 'amina.bello@example.com',
    'matric_number': 'IS/2022/041',
    'department': 'Islamic Studies',
    'level': '300',
    'kind': 'Student member',
    'office': 'Secretary General',
    'role_title': 'Secretary General',
    'award_title': 'Certificate of Appreciation',
    'category': 'appreciation',
    'category_label': 'Appreciation',
    'reason': ('For dedicated service and outstanding contribution to the '
               'NAMETS community.'),
    'date': '21 December 2026',
    'issued_on': '21 December 2026',
    'number': 'NAMETS-AC-2026-SAMPLE',
    'organisation': 'NAMETS',
    'score': '92%',
    'level_title': 'Level 3 · Worship & Daily Life',
    'verify_url': 'https://namets.example/app/certificates/NAMETS-AC-2026-SAMPLE',
    'group_label': 'Executives',
}

_HEX = re.compile(r'^#[0-9a-fA-F]{6}$')
_DATA_URL = re.compile(r'^data:image/(png|jpe?g|webp);base64,', re.I)
_TOKEN_RE = re.compile(r'\{([a-zA-Z0-9_]+)\}')
_SAFE_ID = re.compile(r'^[a-zA-Z0-9_-]{1,40}$')


def _hex(value, fallback='', allow_blank=False):
    raw = str(value or '').strip()
    if not raw:
        return '' if allow_blank else fallback
    if not raw.startswith('#'):
        raw = '#' + raw
    if _HEX.match(raw):
        return raw.lower()
    return None


def _num(value, fallback, lo=None, hi=None):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return fallback
    if lo is not None and number < lo:
        number = lo
    if hi is not None and number > hi:
        number = hi
    return int(round(number)) if float(number).is_integer() else round(number, 2)


def _bool(value, fallback=False):
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        return value.strip().lower() in ('1', 'true', 'yes', 'on')
    return fallback


def _clip(text, limit):
    return str(text if text is not None else '')[:limit]


def _clean_data_url(value):
    text = str(value or '').strip()
    if not text:
        return ''
    if not _DATA_URL.match(text) or len(text) > MAX_DATA_URL:
        return None
    return text


def _base_layer(raw, index):
    layer_id = str(raw.get('id') or f'layer-{index + 1}').strip()
    if not _SAFE_ID.match(layer_id):
        layer_id = f'layer-{index + 1}'
    return {
        'id': layer_id,
        'type': raw.get('type'),
        'name': _clip(raw.get('name') or '', 80),
        'x': _num(raw.get('x'), 0, -600, 3000),
        'y': _num(raw.get('y'), 0, -600, 3000),
        'w': _num(raw.get('w'), 200, 4, 3000),
        'h': _num(raw.get('h'), 50, 4, 3000),
        'rotation': _num(raw.get('rotation'), 0, -360, 360),
        'opacity': _num(raw.get('opacity'), 1, 0, 1),
        'z': int(_num(raw.get('z'), index, -1000, 1000)),
    }


def validate_layer(raw, index, width, height):
    errors = {}
    if not isinstance(raw, dict):
        return None, {'layers': 'Each layer must be an object.'}
    layer = _base_layer(raw, index)
    layer_type = str(raw.get('type') or '').strip().lower()
    if layer_type not in LAYER_TYPES:
        return None, {f'layers.{index}.type': 'Choose a valid layer type.'}
    layer['type'] = layer_type

    if layer_type in ('text', 'token'):
        text = _clip(raw.get('text'), MAX_TEXT)
        token = str(raw.get('token') or '').strip()
        if layer_type == 'token':
            if token not in TOKENS:
                errors[f'layers.{index}.token'] = 'Choose a valid merge token.'
                token = 'name'
            if not text:
                text = '{' + token + '}'
        font = str(raw.get('font') or 'serif').strip().lower()
        if font not in FONTS:
            errors[f'layers.{index}.font'] = 'Choose one of: ' + ', '.join(FONTS) + '.'
            font = 'serif'
        align = str(raw.get('align') or 'center').strip().lower()
        if align not in ALIGNMENTS:
            errors[f'layers.{index}.align'] = 'Choose left, center or right.'
            align = 'center'
        color = _hex(raw.get('color'), '#17352b')
        if color is None:
            errors[f'layers.{index}.color'] = 'Use a 6-digit hex colour like #17352b.'
            color = '#17352b'
        bg = _hex(raw.get('bg_color'), '', allow_blank=True)
        if bg is None:
            errors[f'layers.{index}.bg_color'] = 'Use a 6-digit hex colour or leave blank.'
            bg = ''
        layer.update({
            'text': text,
            'token': token if layer_type == 'token' else '',
            'font': font,
            'size': int(_num(raw.get('size'), 24, 6, 180)),
            'color': color,
            'align': align,
            'bold': _bool(raw.get('bold'), False),
            'italic': _bool(raw.get('italic'), False),
            'uppercase': _bool(raw.get('uppercase'), False),
            'letter_spacing': _num(raw.get('letter_spacing'), 0, 0, 20),
            'line_height': _num(raw.get('line_height'), 1.25, 0.8, 2.2),
            'bg_color': bg,
            'hide_if_empty': _bool(raw.get('hide_if_empty'), False),
        })
    elif layer_type == 'shape':
        shape = str(raw.get('shape') or 'rect').strip().lower()
        if shape not in SHAPES:
            errors[f'layers.{index}.shape'] = 'Choose one of: ' + ', '.join(SHAPES) + '.'
            shape = 'rect'
        fill = _hex(raw.get('fill'), '', allow_blank=True)
        if fill is None:
            errors[f'layers.{index}.fill'] = 'Use a 6-digit hex fill or leave blank.'
            fill = ''
        stroke = _hex(raw.get('stroke'), '', allow_blank=True)
        if stroke is None:
            errors[f'layers.{index}.stroke'] = 'Use a 6-digit hex stroke or leave blank.'
            stroke = ''
        layer.update({
            'shape': shape,
            'fill': fill,
            'stroke': stroke,
            'stroke_width': _num(raw.get('stroke_width'), 0, 0, 30),
            'radius': _num(raw.get('radius'), 14, 0, 200),
        })
    elif layer_type == 'image':
        asset = str(raw.get('asset') or '').strip().lower()
        if asset and asset not in IMAGE_ASSETS:
            errors[f'layers.{index}.asset'] = 'Choose a valid built-in asset or upload an image.'
            asset = ''
        src = _clean_data_url(raw.get('src'))
        if src is None:
            errors[f'layers.{index}.src'] = 'Upload a PNG, JPG or WebP image under 1.5 MB.'
            src = ''
        if not asset and not src:
            errors[f'layers.{index}.src'] = 'Choose an asset or upload an image.'
        fit = str(raw.get('fit') or 'contain').strip().lower()
        if fit not in ('contain', 'cover', 'fill'):
            fit = 'contain'
        layer.update({'asset': asset, 'src': src, 'fit': fit})
    elif layer_type == 'signature':
        role = str(raw.get('role') or 'wakeel').strip().lower()
        if role not in SIGNATURE_ROLES:
            errors[f'layers.{index}.role'] = 'Choose a valid signatory role.'
            role = 'wakeel'
        line_color = _hex(raw.get('line_color'), '#b28a3f')
        if line_color is None:
            errors[f'layers.{index}.line_color'] = 'Use a 6-digit hex colour.'
            line_color = '#b28a3f'
        text_color = _hex(raw.get('text_color'), '#17352b')
        if text_color is None:
            errors[f'layers.{index}.text_color'] = 'Use a 6-digit hex colour.'
            text_color = '#17352b'
        layer.update({
            'role': role,
            'signer_name': _clip(raw.get('signer_name') or '', 120),
            'title': _clip(raw.get('title') or '', 120),
            'show_line': _bool(raw.get('show_line'), True),
            'show_name': _bool(raw.get('show_name'), True),
            'show_title': _bool(raw.get('show_title'), True),
            'show_date': _bool(raw.get('show_date'), False),
            'line_color': line_color,
            'text_color': text_color,
        })
    elif layer_type == 'seal':
        color = _hex(raw.get('color'), '#0f5132')
        ring_color = _hex(raw.get('ring_color'), '#b28a3f')
        errors_here = {}
        if color is None:
            errors_here[f'layers.{index}.color'] = 'Use a 6-digit hex colour.'
            color = '#0f5132'
        if ring_color is None:
            errors_here[f'layers.{index}.ring_color'] = 'Use a 6-digit hex colour.'
            ring_color = '#b28a3f'
        errors.update(errors_here)
        layer.update({
            'text': _clip(raw.get('text') or 'NAMETS', 48),
            'subtext': _clip(raw.get('subtext') or 'OFFICIAL SEAL', 60),
            'color': color,
            'ring_color': ring_color,
        })
    elif layer_type == 'qr':
        fg = _hex(raw.get('fg'), '#10231a')
        if fg is None:
            errors[f'layers.{index}.fg'] = 'Use a 6-digit hex colour.'
            fg = '#10231a'
        bg = _hex(raw.get('bg'), '#ffffff')
        if bg is None:
            errors[f'layers.{index}.bg'] = 'Use a 6-digit hex colour.'
            bg = '#ffffff'
        layer.update({
            'content': _clip(raw.get('content') or '{verify_url}', 400),
            'fg': fg,
            'bg': bg,
        })

    return layer, errors


def validate_canvas(raw, orientation='landscape'):
    """Validate a canvas config. Returns ``(cleaned, errors)``."""
    errors = {}
    if raw is None:
        return None, {}
    if not isinstance(raw, dict):
        return None, {'canvas': 'Canvas must be an object.'}
    default_w, default_h = CANVAS_SIZES.get(
        orientation if orientation in CANVAS_SIZES else 'landscape', CANVAS_SIZES['landscape'])
    width = int(_num(raw.get('width'), default_w, 300, 4000))
    height = int(_num(raw.get('height'), default_h, 300, 4000))
    show_border = _bool(raw.get('show_border'), True)
    background = _hex(raw.get('background_color'), '', allow_blank=True)
    if background is None:
        errors['background_color'] = 'Use a 6-digit hex colour or leave blank.'
        background = ''
    raw_layers = raw.get('layers')
    if raw_layers is None:
        raw_layers = []
    if not isinstance(raw_layers, list):
        return None, {'layers': 'Layers must be a list.'}
    if len(raw_layers) > MAX_LAYERS:
        errors['layers'] = f'A certificate can hold at most {MAX_LAYERS} layers.'
        raw_layers = raw_layers[:MAX_LAYERS]
    layers = []
    seen_ids = set()
    for index, item in enumerate(raw_layers):
        layer, layer_errors = validate_layer(item, index, width, height)
        errors.update(layer_errors)
        if layer is None:
            continue
        if layer['id'] in seen_ids:
            layer['id'] = f"layer-{index + 1}-{layer['id'][:24]}"
        seen_ids.add(layer['id'])
        layers.append(layer)
    cleaned = {
        'width': width,
        'height': height,
        'show_border': show_border,
        'background_color': background,
        'layers': layers,
    }
    return cleaned, errors


def resolve_tokens(text, tokens):
    """Replace known ``{token}`` placeholders; unknown ones become blank."""
    raw = str(text if text is not None else '')

    def repl(match):
        key = match.group(1)
        value = tokens.get(key)
        if value is None:
            return ''
        return str(value)

    return _TOKEN_RE.sub(repl, raw)


def layer_text(layer, tokens):
    text = layer.get('text') or ''
    if layer.get('type') == 'token' and layer.get('token'):
        if '{' not in text:
            text = '{' + layer['token'] + '}'
    text = resolve_tokens(text, tokens)
    if layer.get('uppercase'):
        text = text.upper()
    return text


def _layer_style(layer, tokens):
    return {
        'id': layer['id'],
        'type': layer['type'],
        'name': layer.get('name') or layer['type'].title(),
        'x': layer['x'], 'y': layer['y'], 'w': layer['w'], 'h': layer['h'],
        'rotation': layer['rotation'], 'opacity': layer['opacity'],
        'z': layer['z'],
        **{k: v for k, v in layer.items()
           if k not in ('id', 'type', 'name', 'x', 'y', 'w', 'h', 'rotation', 'opacity', 'z')},
    }


def synthesize_layers(design, *, award=False):
    """Turn any legacy design dictionary into editable canvas layers."""
    orientation = 'portrait' if design.get('orientation') == 'portrait' else 'landscape'
    W, H = CANVAS_SIZES[orientation]
    landscape = orientation == 'landscape'
    paper = design.get('paper_color') or '#fbf7ec'
    ink = design.get('ink_color') or '#17352b'
    muted = design.get('muted_color') or '#5d6d65'
    accent = design.get('accent_color') or '#0f5132'
    gold = design.get('gold_color') or '#b28a3f'
    cx = W / 2
    layers = []
    z = 0

    def add(layer_type, **props):
        nonlocal z
        z += 1
        base = {
            'id': f'{layer_type}-{z}',
            'type': layer_type,
            'name': '',
            'x': 0, 'y': 0, 'w': 200, 'h': 50,
            'rotation': 0, 'opacity': 1, 'z': z,
        }
        base.update(props)
        layer, errors = validate_layer(base, z - 1, W, H)
        if layer is not None and not errors:
            layers.append(layer)

    title_text = '{award_title}' if award else (design.get('title') or 'Certificate of Achievement')
    subtitle = (design.get('subtitle') or '').strip()
    if not subtitle or (award and 'STUDY HUB' in subtitle.upper()):
        subtitle = ('NAMETS · RECOGNITION & SERVICE' if award else 'NAMETS STUDY HUB')
    certifies = (design.get('certifies_label') or '').strip()
    if award and certifies in ('', 'This certifies that', 'This is to certify that'):
        certifies = 'This certificate is proudly presented to'
    if not certifies:
        certifies = 'This certifies that'
    presented = (design.get('presented_label') or '').strip()
    if award:
        presented = 'in recognition of'
    elif not presented:
        presented = 'has successfully completed'
    body_text = ((design.get('body_template') or
                  'This is to certify that {name} has successfully completed '
                  '{level_title} of the NAMETS Study Hub.') if not award else
                 '{reason}')

    logo_pos = design.get('logo_position', 'top-center')
    logo_on = design.get('show_logo', True)
    if logo_on:
        if logo_pos == 'top-left':
            add('image', id='logo', name='NAMETS crest', asset='logo',
                x=56, y=48, w=62, h=62, fit='contain')
        elif logo_pos == 'watermark':
            add('image', id='watermark', name='Watermark crest', asset='watermark',
                x=cx - 230, y=H * 0.24, w=460, h=460, opacity=0.08, fit='contain')
        else:
            add('image', id='logo', name='NAMETS crest', asset='logo',
                x=cx - (26 if landscape else 28),
                y=28 if landscape else 44,
                w=52 if landscape else 56, h=52 if landscape else 56, fit='contain')

    # Landscape award(s) share the 794px height with the signature lanes at
    # the bottom, so the upper stack is compact; portrait has plenty of room.
    cursor_y = 104 if landscape else 118
    if logo_on and logo_pos == 'top-left':
        cursor_y = 124 if landscape else 140
    elif logo_on and logo_pos == 'top-center':
        cursor_y = 86 if landscape else 112

    bismillah = (design.get('arabic_bismillah') or '').strip()
    if bismillah:
        add('text', id='bismillah', name='Bismillah', text=bismillah,
            x=cx - 320, y=cursor_y, w=640, h=28 if landscape else 30,
            font='arabic', size=20 if landscape else 22,
            color=gold, align='center', line_height=1.2)
        cursor_y += 34 if landscape else 40

    add('text', id='title', name='Certificate title', text=title_text,
        x=90, y=cursor_y, w=W - 180, h=58 if landscape else 66, font='display',
        size=46 if landscape else 48,
        color=accent, align='center', bold=True, line_height=1.08)
    cursor_y += 64 if landscape else 70

    if subtitle:
        add('text', id='subtitle', name='Subtitle', text=subtitle,
            x=120, y=cursor_y, w=W - 240, h=24 if landscape else 28, font='sans',
            size=12 if landscape else 13,
            color=gold, align='center', bold=True, letter_spacing=2.2 if landscape else 2.4, uppercase=True)
        cursor_y += 30 if landscape else 36

    add('shape', id='divider-left', name='Divider line (left)', shape='line',
        x=cx - 112, y=cursor_y + (8 if landscape else 9), w=86, h=2, fill=gold, stroke=gold, stroke_width=1.5)
    add('shape', id='divider-diamond', name='Divider diamond', shape='diamond',
        x=cx - 9, y=cursor_y + (2 if landscape else 2), w=18, h=18, fill=accent, stroke=gold, stroke_width=1)
    add('shape', id='divider-right', name='Divider line (right)', shape='line',
        x=cx + 26, y=cursor_y + (8 if landscape else 9), w=86, h=2, fill=gold, stroke=gold, stroke_width=1.5)
    cursor_y += 32 if landscape else 38

    add('text', id='certifies', name='Certifies label', text=certifies,
        x=100, y=cursor_y, w=W - 200, h=22 if landscape else 26, font='sans',
        size=13 if landscape else 14,
        color=muted, align='center', uppercase=True, letter_spacing=1.4)
    cursor_y += 30 if landscape else 36

    add('token', id='name', name='Recipient name', token='name', text='{name}',
        x=120, y=cursor_y, w=W - 240, h=66 if landscape else 74, font='display',
        size=52 if landscape else 50,
        color=accent, align='center', bold=True, line_height=1.1)
    cursor_y += 70 if landscape else 78

    add('shape', id='name-underline', name='Name underline', shape='line',
        x=cx - min(250, W * 0.24), y=cursor_y, w=min(500, W * 0.48), h=3,
        fill=gold, stroke=gold, stroke_width=2)
    cursor_y += 24 if landscape else 28

    add('text', id='presented', name='Presented label', text=presented,
        x=120, y=cursor_y, w=W - 240, h=22 if landscape else 26, font='sans',
        size=13 if landscape else 14,
        color=muted, align='center')
    cursor_y += 28 if landscape else 34

    if award:
        add('token', id='role-title', name='Role / office', token='office', text='{role_title}',
            x=150, y=cursor_y, w=W - 300, h=34 if landscape else 40, font='display',
            size=24 if landscape else 27,
            color=accent, align='center', bold=True, hide_if_empty=True)
        cursor_y += 38 if landscape else 46
        if '{reason}' not in body_text:
            body_text = '{reason}'
        add('text', id='body', name='Citation', text=body_text,
            x=140, y=cursor_y, w=W - 280, h=104 if landscape else 120, font='serif',
            size=16.5 if landscape else 17,
            color=ink, align='center', line_height=1.4, hide_if_empty=True)
        cursor_y += 80
    else:
        add('token', id='level', name='Level title', token='level_title',
            text='{level_title}', x=150, y=cursor_y, w=W - 300, h=40 if landscape else 44,
            font='display', size=23 if landscape else 24, color=accent, align='center', bold=True)
        cursor_y += 42 if landscape else 48
        add('text', id='score', name='Exam result', text='Exam result: {score}',
            x=150, y=cursor_y, w=W - 300, h=22 if landscape else 24, font='sans',
            size=11.5 if landscape else 12,
            color=muted, align='center', hide_if_empty=True)
        cursor_y += 26 if landscape else 30
        add('text', id='body', name='Body text', text=body_text,
            x=150, y=cursor_y, w=W - 300, h=120 if landscape else 130, font='serif',
            size=15.5 if landscape else 16,
            color=ink, align='center', line_height=1.42, hide_if_empty=True)

    # Signatures, QR, seal, footer anchored near the bottom.
    # Keep every bottom element inside the decorative border with clear
    # vertical lanes so PDF text never collides with the footer or QR/seal.
    if landscape:
        sig_y = H - 250
        sig_h = 100
        issued_h = 16
        issued_y = H - 118
        number_y = H - 101
        footer_y = H - 84
        note_y = H - 65
        arabic_y = H - 144
        qr_size = 72
        qr_y = H - 130
        seal_size = 76
        seal_y = H - 134
    else:
        sig_y = H - 288
        sig_h = 112
        issued_h = 16
        issued_y = H - 128
        number_y = H - 111
        footer_y = H - 94
        note_y = H - 75
        arabic_y = H - 154
        qr_size = 80
        qr_y = H - 142
        seal_size = 84
        seal_y = H - 146
    sig_w = 250
    left_x = W * 0.285 - sig_w / 2
    right_x = W * 0.715 - sig_w / 2
    add('signature', id='sig-wakeel', name='Wakeel signature', role='wakeel',
        title=design.get('wakeel_title') or 'Wakeel',
        x=left_x, y=sig_y, w=sig_w, h=sig_h,
        line_color=gold, text_color=ink)
    add('signature', id='sig-sg', name='Secretary General signature', role='secretary_general',
        title=design.get('secretary_general_title') or 'Secretary General',
        x=right_x, y=sig_y, w=sig_w, h=sig_h,
        line_color=gold, text_color=ink)

    add('text', id='issued-date', name='Issued date', text='Issued {date}',
        x=cx - 160, y=issued_y, w=320, h=issued_h, font='sans', size=10,
        color=muted, align='center')

    add('text', id='number', name='Certificate number',
        text='Certificate No. {number}',
        x=cx - 220, y=number_y, w=440, h=issued_h,
        font='sans', size=10, color=muted, align='center', hide_if_empty=True)

    if design.get('show_qr', True):
        add('qr', id='qr', name='Verification QR', content='{verify_url}',
            x=42, y=qr_y, w=qr_size, h=qr_size,
            fg='#10231a', bg='#ffffff')
    if design.get('show_seal', True):
        add('seal', id='seal', name='Official seal', text='NAMETS',
            subtext='OFFICIAL SEAL', x=W - (46 + seal_size),
            y=seal_y, w=seal_size, h=seal_size,
            color=accent, ring_color=gold)

    arabic_line = (design.get('arabic_line') or '').strip()
    if arabic_line:
        add('text', id='arabic-line', name='Arabic line', text=arabic_line,
            x=cx - 250, y=arabic_y, w=500, h=24,
            font='arabic', size=16, color=gold, align='center')

    footer = (design.get('footer_text') or '').strip()
    if footer:
        add('text', id='footer', name='Footer', text=footer,
            x=140, y=footer_y, w=W - 280, h=15, font='sans', size=9 if landscape else 9.5,
            color=accent, align='center', bold=True)
    note = (design.get('footer_note') or '').strip()
    if award and (not note or 'course completion' in note.lower()):
        note = 'This certificate recognises outstanding service and contribution to the NAMETS community.'
    if note:
        add('text', id='footer-note', name='Footer note', text=note,
            x=140, y=note_y, w=W - 280, h=14, font='sans', size=7.4,
            color=muted, align='center', line_height=1.2)

    return {
        'width': W,
        'height': H,
        'show_border': True,
        'background_color': paper,
        'layers': layers,
    }


def award_sample_design(design):
    """Return a copy configured with sample award wording for previews."""
    copy_design = copy.deepcopy(design or {})
    copy_design.setdefault('title', 'Certificate of Appreciation')
    if 'canvas' not in copy_design or not (copy_design.get('canvas') or {}).get('layers'):
        copy_design['canvas'] = synthesize_layers(copy_design, award=True)
    return copy_design


def verify_url_for(number):
    base = str(getattr(settings, 'PUBLIC_SITE_URL', '') or '').rstrip('/')
    path = f'/app/certificates/{number}'
    if base:
        try:
            parsed = urlparse(base)
            host = parsed.netloc or base
            return f'{parsed.scheme + "://" if parsed.scheme else ""}{host}{path}'
        except Exception:
            return base + path
    return path
