"""Printable Study Hub certificate renderer (ReportLab, vector PDF).

The renderer only reads the immutable context built by
``islamcenter.certificates.certificate_context``: an issued certificate
always embeds its frozen design, signatory names and signature PNGs.
"""

from __future__ import annotations

import base64
import io
import math
import re
from datetime import date, datetime
from pathlib import Path
from xml.sax.saxutils import escape

from django.conf import settings
from django.utils import timezone
from PIL import Image
from reportlab.lib.colors import HexColor, white
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

_FONTS_READY = False


def _ensure_fonts():
    global _FONTS_READY
    if _FONTS_READY:
        return
    base = Path(settings.BASE_DIR) / 'static' / 'fonts'
    registered = set(pdfmetrics.getRegisteredFontNames())
    fonts = (
        ('Amiri', 'Amiri-Regular.ttf'),
        ('Amiri-Bold', 'Amiri-Bold.ttf'),
        ('PlayfairDisplay', 'PlayfairDisplay-SemiBold.ttf'),
        ('PlayfairDisplay-Bold', 'PlayfairDisplay-Bold.ttf'),
        ('PlayfairDisplay-Italic', 'PlayfairDisplay-Italic.ttf'),
        ('PlayfairDisplay-BoldItalic', 'PlayfairDisplay-BoldItalic.ttf'),
        ('CormorantGaramond', 'CormorantGaramond-Medium.ttf'),
        ('CormorantGaramond-SemiBold', 'CormorantGaramond-SemiBold.ttf'),
        ('CormorantGaramond-Italic', 'CormorantGaramond-Italic.ttf'),
        ('CormorantGaramond-SemiBoldItalic', 'CormorantGaramond-SemiBoldItalic.ttf'),
        ('Montserrat', 'Montserrat-Regular.ttf'),
        ('Montserrat-SemiBold', 'Montserrat-SemiBold.ttf'),
        ('Montserrat-Bold', 'Montserrat-Bold.ttf'),
        ('Lora', 'Lora-Regular.ttf'),
        ('Lora-SemiBold', 'Lora-SemiBold.ttf'),
        ('Lora-Bold', 'Lora-Bold.ttf'),
        ('Lora-Italic', 'Lora-Italic.ttf'),
        ('Lora-SemiBoldItalic', 'Lora-SemiBoldItalic.ttf'),
        ('Cinzel-Regular', 'Cinzel-Regular.ttf'),
        ('Cinzel-SemiBold', 'Cinzel-SemiBold.ttf'),
        ('Cinzel-Bold', 'Cinzel-Bold.ttf'),
        ('GreatVibes', 'GreatVibes-Regular.ttf'),
    )
    for name, filename in fonts:
        path = base / filename
        if name not in registered and path.exists():
            try:
                pdfmetrics.registerFont(TTFont(name, str(path)))
            except Exception:
                pass
    _FONTS_READY = True


_ARABIC_CHAR = re.compile(r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]')


def _has_arabic(text):
    return bool(_ARABIC_CHAR.search(str(text or '')))


def _shape_arabic(text):
    text = (text or '').strip()
    if not text:
        return ''
    try:
        import arabic_reshaper
        from bidi.algorithm import get_display
        return get_display(arabic_reshaper.reshape(text))
    except Exception:
        return text


def _color(value, fallback='#17352b'):
    try:
        return HexColor(str(value or fallback))
    except Exception:
        return HexColor(fallback)


def _alpha_color(value, alpha):
    col = _color(value)
    try:
        return col.clone(alpha=alpha)
    except Exception:
        return col


def _draw_spaced_centered(c, x, y, text, font, size, char_space=0):
    width = (pdfmetrics.stringWidth(text, font, size) +
             char_space * max(0, len(text) - 1))
    to = c.beginText(x - width / 2, y)
    to.setFont(font, size)
    if char_space:
        to.setCharSpace(char_space)
    to.textOut(text)
    c.drawText(to)


def _fit_font(text, font_name, max_size, min_size, max_width):
    size = max_size
    while size > min_size and pdfmetrics.stringWidth(str(text), font_name, size) > max_width:
        size -= 1
    return size


def _decode_b64_image(value):
    if not value:
        return None
    if isinstance(value, (bytes, bytearray)):
        return bytes(value)
    text = str(value).strip()
    if text.startswith('data:'):
        text = text.split(',', 1)[-1]
    try:
        return base64.b64decode(text)
    except Exception:
        return None


def _paper_rgb(paper_hex):
    col = _color(paper_hex, '#fbf7ec')
    try:
        r, g, b = col.rgb()
    except TypeError:
        r, g, b = col.red, col.green, col.blue
    return tuple(max(0, min(255, int(round(v * 255)))) for v in (r, g, b))


def _prepared_reader(png_bytes, paper_hex, opacity=1.0, lighten=False):  # noqa: F811
    """Return a transparent PNG ImageReader (optionally fading its alpha).

    Keeping real alpha transparency is what lets the NAMETS / MSSN crests sit
    over frames and watermarks without painting an opaque white box. For
    signatures printed on dark paper the ink can be lightened so it stays
    legible.
    """
    if not png_bytes:
        return None
    try:
        img = Image.open(io.BytesIO(png_bytes)).convert('RGBA')
    except Exception:
        return None
    if lighten:
        alpha = img.getchannel('A')
        img = Image.new('RGBA', img.size, (242, 233, 212, 255))
        img.putalpha(alpha)
    if opacity < 1.0:
        alpha = img.getchannel('A').point(lambda p: int(p * opacity))
        img.putalpha(alpha)
    out = io.BytesIO()
    img.save(out, format='PNG')
    out.seek(0)
    return ImageReader(out)


_ASSET_FILES = {
    'logo': 'namets-mark-transparent.png',
    'mark': 'namets-mark-transparent.png',
    'seal': 'namets-seal-transparent.png',
    'watermark': 'namets-watermark-transparent.png',
    'mssn': 'mssn-mark.png',
}


def _asset_bytes(asset):
    """Read a transparent crest PNG from ``static/images/logo``.

    Only the alpha-preserving PNGs are used for certificate rendering; the
    white-backed legacy ``namets-mark.png`` is deliberately never a fallback
    so crests can never paint an opaque white box over the frame.
    """
    base = Path(settings.BASE_DIR) / 'static' / 'images'
    filename = _ASSET_FILES.get(str(asset or 'logo').lower())
    if not filename:
        return None
    path = base / 'logo' / filename
    try:
        if path.exists() and path.suffix.lower() == '.png':
            return path.read_bytes()
    except Exception:
        pass
    return None


def _logo_bytes():
    return _asset_bytes('logo')


def _hex_to_rgb(value, fallback='#17352b'):
    col = _color(value, fallback)
    try:
        r, g, b = col.rgb()
    except TypeError:
        r, g, b = col.red, col.green, col.blue
    return r, g, b


def _luminance(value, fallback='#17352b'):
    r, g, b = _hex_to_rgb(value, fallback)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _ink_on(fill_hex, dark='#0f1f18', light='#ffffff'):
    return dark if _luminance(fill_hex, dark) > 0.62 else light


def _diamond(c, x, y, r, fill=None, stroke=None, lw=0.8):
    p = c.beginPath()
    p.moveTo(x, y + r)
    p.lineTo(x + r, y)
    p.lineTo(x, y - r)
    p.lineTo(x - r, y)
    p.close()
    if fill is not None:
        c.setFillColor(fill)
    if stroke is not None:
        c.setStrokeColor(stroke)
        c.setLineWidth(lw)
    c.drawPath(p, stroke=1 if stroke is not None else 0,
               fill=1 if fill is not None else 0)


def _star(c, cx, cy, r, points=8, inner=0.44, fill=None, stroke=None, lw=0.8,
          rot=None):
    if rot is None:
        rot = math.pi / 2
    p = c.beginPath()
    total = points * 2
    for i in range(total):
        rr = r if i % 2 == 0 else r * inner
        ang = rot + i * math.pi / points
        px, py = cx + math.cos(ang) * rr, cy + math.sin(ang) * rr
        if i == 0:
            p.moveTo(px, py)
        else:
            p.lineTo(px, py)
    p.close()
    if fill is not None:
        c.setFillColor(fill)
    if stroke is not None:
        c.setStrokeColor(stroke)
        c.setLineWidth(lw)
    c.drawPath(p, stroke=1 if stroke is not None else 0,
               fill=1 if fill is not None else 0)


def _leaf(c, x, y, rx, ry, angle, fill=True, color=None):
    c.saveState()
    c.translate(x, y)
    c.rotate(angle)
    if color is not None:
        c.setFillColor(color)
    c.ellipse(-rx, -ry, rx, ry, stroke=0, fill=1 if fill else 0)
    c.restoreState()


def _draw_border(c, W, H, design):
    """Professional certificate frames.

    Geometry is authored in canvas pixel units and scaled to the PDF page so
    the studio (CSS px) and the exported PDF agree closely.  Nine genuinely
    different frames are supported; unknown values fall back to ``ornate``.
    """
    paper_hex = design.get('paper_color') or design.get('background_color') or '#fbf7ec'
    accent_hex = design.get('accent_color') or '#0f5132'
    gold_hex = design.get('gold_color') or '#b28a3f'
    accent = _color(accent_hex, '#0f5132')
    gold = _color(gold_hex, '#b28a3f')
    gold_soft = _alpha_color(gold_hex, 0.6)
    accent_soft = _alpha_color(accent_hex, 0.35)
    c.setFillColor(_color(paper_hex, '#fbf7ec'))
    c.rect(0, 0, W, H, stroke=0, fill=1)

    landscape = W >= H
    u = W / (1123.0 if landscape else 794.0)
    m = 24 if landscape else 28
    style = str(design.get('border_style') or 'ornate')
    if style not in ('ornate', 'double', 'geometric', 'minimal', 'art_deco',
                     'laurel', 'guilloche', 'arabesque', 'editorial'):
        style = 'ornate'

    def P(v):
        return v * u

    def frame_rect(inset, lw, color):
        c.setStrokeColor(color)
        c.setLineWidth(max(0.35, lw * u))
        c.rect(P(inset), P(inset), W - 2 * P(inset), H - 2 * P(inset))

    def diamonds_between(x1, x2, y1, y2):
        return []

    corners = [
        (P(m), P(m), 1, 1), (W - P(m), P(m), -1, 1),
        (P(m), H - P(m), 1, -1), (W - P(m), H - P(m), -1, -1),
    ]
    cx = W / 2

    def with_corner(corner, fn):
        x, y, sxn, syn = corner
        c.saveState()
        c.translate(x, y)
        c.scale(sxn, syn)
        fn()
        c.restoreState()

    if style == 'minimal':
        frame_rect(m, 1.1, gold)
        frame_rect(m + 5, 0.45, accent_soft)
        for cy in (P(m), H - P(m)):
            c.setStrokeColor(gold)
            c.setLineWidth(max(0.6, 0.9 * u))
            c.line(cx - P(40), cy, cx - P(8), cy)
            c.line(cx + P(8), cy, cx + P(40), cy)
            _diamond(c, cx, cy, P(3.6), fill=accent, stroke=gold, lw=max(0.5, 0.6 * u))
        for corner in corners:
            with_corner(corner, lambda: (
                c.setStrokeColor(accent), c.setLineWidth(max(0.8, 1.5 * u)),
                c.line(P(12), P(12), P(24), P(12)),
                c.line(P(12), P(12), P(12), P(24))))
        return

    if style == 'double':
        frame_rect(m + 1, 2.4, accent)
        frame_rect(m + 8, 0.9, gold)
        frame_rect(m + 14, 0.45, gold_soft)
        for corner in corners:
            def _double_corner():
                _diamond(c, P(23), P(23), P(5), fill=accent, stroke=gold, lw=max(0.6, 0.8 * u))
                _diamond(c, P(23), P(23), P(1.8), fill=gold)
                c.setStrokeColor(gold)
                c.setLineWidth(max(0.5, 0.7 * u))
                c.line(P(23), P(31), P(23), P(47))
                c.line(P(31), P(23), P(47), P(23))
            with_corner(corner, _double_corner)
        for cy in (H - P(m + 8), P(m + 8)):
            _diamond(c, cx, cy, P(4.4), fill=accent, stroke=gold, lw=max(0.5, 0.7 * u))
            c.setFillColor(gold)
            for dx in (12, 20):
                c.circle(cx - P(dx), cy, P(1.15), stroke=0, fill=1)
                c.circle(cx + P(dx), cy, P(1.15), stroke=0, fill=1)
        return

    if style == 'geometric':
        frame_rect(m + 1, 2.0, accent)
        frame_rect(m + 8, 1.0, gold)
        frame_rect(m + 18, 0.45, gold_soft)
        band = P(m + 13)
        step = P(30)
        x = P(m + 40)
        while x <= W - P(m + 40):
            _diamond(c, x, band, P(3.0), fill=gold)
            _diamond(c, x, H - band, P(3.0), fill=gold)
            x += step
        y = P(m + 40)
        while y <= H - P(m + 40):
            _diamond(c, band, y, P(3.0), fill=gold)
            _diamond(c, W - band, y, P(3.0), fill=gold)
            y += step
        for corner in corners:
            def _geo_corner():
                c.setStrokeColor(accent)
                c.setLineWidth(max(1.0, 2.2 * u))
                c.line(P(20), P(20), P(54), P(20))
                c.line(P(20), P(20), P(20), P(54))
                _diamond(c, P(31), P(31), P(7), stroke=gold, lw=max(0.6, 1.0 * u))
                _diamond(c, P(31), P(31), P(2.8), fill=accent)
                c.setFillColor(gold)
                c.circle(P(48), P(48), P(1.8), stroke=0, fill=1)
                _diamond(c, P(48), P(31), P(2.2), fill=gold)
                _diamond(c, P(31), P(48), P(2.2), fill=gold)
            with_corner(corner, _geo_corner)
        for cy in (H - P(m + 8), P(m + 8)):
            _star(c, cx, cy, P(7), points=8, inner=0.45, fill=accent, stroke=gold,
                  lw=max(0.5, 0.8 * u))
            _diamond(c, cx, cy, P(2.2), fill=gold)
        return

    if style == 'art_deco':
        frame_rect(m + 1, 2.0, accent)
        frame_rect(m + 7, 0.9, gold)
        frame_rect(m + 16, 0.4, gold_soft)
        for corner in corners:
            def _deco_corner():
                c.setStrokeColor(gold)
                c.setLineWidth(max(0.6, 1.0 * u))
                # concentric stepped sun-ray fans
                for i in range(5):
                    inset = 12 + i * 8
                    c.line(P(inset), P(16 + i * 8), P(16 + i * 8), P(inset))
                    c.line(P(inset + 8), P(14 + i * 4), P(14 + i * 4), P(inset + 8))
                for angle in (20, 35, 50, 65, 80):
                    rad = math.radians(angle)
                    c.line(P(12), P(12), P(12) + math.cos(rad) * P(52),
                           P(12) + math.sin(rad) * P(52))
                c.setStrokeColor(accent)
                c.setLineWidth(max(1.2, 2.4 * u))
                c.line(P(12), P(12), P(48), P(12))
                c.line(P(12), P(12), P(12), P(48))
                _diamond(c, P(30), P(30), P(5.0), fill=accent, stroke=gold,
                         lw=max(0.5, 0.7 * u))
                _diamond(c, P(30), P(30), P(1.8), fill=gold)
            with_corner(corner, _deco_corner)
        for cy, flip in ((H - P(m + 7), -1), (P(m + 7), 1)):
            c.setStrokeColor(gold)
            c.setLineWidth(max(0.6, 0.9 * u))
            for k in (0, 1, 2):
                half = P(18 + k * 12)
                c.line(cx - half, cy, cx - P(10), cy)
                c.line(cx + P(10), cy, cx + half, cy)
            _star(c, cx, cy, P(7.5), points=8, inner=0.42, fill=accent, stroke=gold,
                  lw=max(0.5, 0.7 * u))
            _diamond(c, cx, cy, P(2.2), fill=gold)
        return

    if style == 'guilloche':
        frame_rect(m + 1, 2.2, accent)
        frame_rect(m + 8, 0.9, gold)
        frame_rect(m + 20, 0.45, accent_soft)
        # Interlocking rosette band between the two gold rules.
        band = P(m + 14)
        step = P(14)
        r = P(6.2)
        x = P(m + 26)
        while x <= W - P(m + 26):
            for cy in (band, H - band):
                c.setStrokeColor(gold if int(round(x / step)) % 2 == 0 else accent)
                c.setLineWidth(max(0.35, 0.55 * u))
                c.circle(x, cy, r, stroke=1, fill=0)
                c.setFillColor(accent)
                c.circle(x, cy, P(1.25), stroke=0, fill=1)
            x += step
        y = P(m + 26)
        while y <= H - P(m + 26):
            for bx in (band, W - band):
                c.setStrokeColor(gold if int(round(y / step)) % 2 == 0 else accent)
                c.setLineWidth(max(0.35, 0.55 * u))
                c.circle(bx, y, r, stroke=1, fill=0)
                c.setFillColor(accent)
                c.circle(bx, y, P(1.25), stroke=0, fill=1)
            y += step
        for corner in corners:
            def _gui_corner():
                c.setFillColor(_color(paper_hex, '#fbf7ec'))
                c.circle(P(14), P(14), P(13), stroke=0, fill=1)
                c.setStrokeColor(accent)
                c.setLineWidth(max(0.7, 1.2 * u))
                c.circle(P(14), P(14), P(11), stroke=1, fill=0)
                _star(c, P(14), P(14), P(6.5), points=8, inner=0.42, fill=gold)
            with_corner(corner, _gui_corner)
        for cy in (H - P(m + 14), P(m + 14)):
            c.setFillColor(_color(paper_hex, '#fbf7ec'))
            c.circle(cx, cy, P(15), stroke=0, fill=1)
            c.setStrokeColor(gold)
            c.setLineWidth(max(0.6, 0.9 * u))
            c.circle(cx, cy, P(14), stroke=1, fill=0)
            _star(c, cx, cy, P(8.5), points=12, inner=0.54, fill=accent)
            c.setFillColor(gold)
            c.circle(cx, cy, P(2.4), stroke=0, fill=1)
        return

    if style == 'laurel':
        frame_rect(m + 1, 2.0, accent)
        frame_rect(m + 8, 0.8, gold)
        for corner in corners:
            def _laurel_corner():
                c.setStrokeColor(gold)
                c.setLineWidth(max(0.6, 1.0 * u))
                # Curved stem from the corner into the page.
                p = c.beginPath()
                p.moveTo(P(5), P(8))
                p.curveTo(P(20), P(10), P(38), P(24), P(50), P(48))
                c.drawPath(p, stroke=1, fill=0)
                # Leaves alternating along the sprig.
                for i, (lx, ly, ang, rx) in enumerate((
                        (13, 10, 20, 9), (20, 13, 24, 10), (27, 17, 28, 10),
                        (33, 22, 32, 10), (38, 28, 38, 9), (42, 35, 44, 9),
                        (45, 42, 50, 8))):
                    _leaf(c, P(lx), P(ly), P(rx), P(3.8), -ang + 90, color=gold)
                    _leaf(c, P(lx + 2), P(ly - 2), P(rx * 0.82), P(3.1),
                          -ang + 58, color=accent)
                c.setFillColor(gold)
                c.circle(P(54), P(54), P(2.1), stroke=0, fill=1)
                _diamond(c, P(54), P(54), P(4.6), stroke=gold, lw=max(0.5, 0.7 * u))
            with_corner(corner, _laurel_corner)
        for cy, up in ((H - P(m + 8), False), (P(m + 8), True)):
            c.setStrokeColor(gold)
            c.setLineWidth(max(0.55, 0.8 * u))
            c.line(cx - P(42), cy, cx - P(9), cy)
            c.line(cx + P(9), cy, cx + P(42), cy)
            _diamond(c, cx, cy, P(5.6), fill=accent, stroke=gold, lw=max(0.5, 0.7 * u))
            _diamond(c, cx, cy, P(1.9), fill=gold)
            _leaf(c, cx - P(50), cy, P(8), P(3.2), 25, color=gold)
            _leaf(c, cx + P(50), cy, P(8), P(3.2), 155, color=gold)
        return

    if style == 'ornate':
        frame_rect(m + 1, 2.8, accent)
        frame_rect(m + 8, 1.1, gold)
        frame_rect(m + 14, 0.45, gold_soft)
        for corner in corners:
            def _ornate_corner():
                c.setStrokeColor(gold)
                c.setLineWidth(max(0.55, 0.9 * u))
                for rad in (12, 18):
                    c.arc(P(18 - rad), P(18 - rad), P(18 + rad), P(18 + rad), 0, 90)
                c.setFillColor(accent)
                c.circle(P(18), P(18), P(4.6), stroke=0, fill=1)
                _diamond(c, P(18), P(18), P(6.4), stroke=gold, lw=max(0.5, 0.8 * u))
                c.setFillColor(gold)
                c.circle(P(18), P(18), P(1.6), stroke=0, fill=1)
                _leaf(c, P(34), P(12), P(9), P(3.2), -15, color=gold)
                _leaf(c, P(12), P(34), P(9), P(3.2), -75, color=gold)
                _leaf(c, P(43), P(12), P(8), P(2.8), -15, color=accent)
                _leaf(c, P(12), P(43), P(8), P(2.8), -75, color=accent)
                c.setStrokeColor(gold)
                c.setLineWidth(max(0.5, 0.75 * u))
                c.line(P(30), P(12), P(58), P(12))
                c.line(P(12), P(30), P(12), P(58))
            with_corner(corner, _ornate_corner)
        for cy, flip in ((P(m + 8), 1), (H - P(m + 8), -1)):
            _star(c, cx, cy, P(8), points=8, inner=0.46, fill=accent, stroke=gold,
                  lw=max(0.5, 0.7 * u))
            _diamond(c, cx, cy, P(2.2), fill=gold)
            c.setStrokeColor(gold)
            c.setLineWidth(max(0.55, 0.8 * u))
            for d in (16, 24):
                c.line(cx - P(d + 24), cy, cx - P(d), cy)
                c.line(cx + P(d), cy, cx + P(d + 24), cy)
            _diamond(c, cx - P(58), cy, P(3.2), fill=gold)
            _diamond(c, cx + P(58), cy, P(3.2), fill=gold)
            _leaf(c, cx - P(72), cy, P(8), P(3.0), 25 * flip, color=gold)
            _leaf(c, cx + P(72), cy, P(8), P(3.0), 155 * flip, color=gold)
        return

    if style == 'arabesque':
        frame_rect(m + 1, 2.4, accent)
        frame_rect(m + 8, 1.1, gold)
        frame_rect(m + 15, 0.45, gold_soft)
        for corner in corners:
            def _arab_corner():
                # Two interlaced squares form an eight-point star.
                for rot in (0, 45):
                    c.saveState()
                    c.translate(P(29), P(29))
                    c.rotate(rot)
                    c.setStrokeColor(gold)
                    c.setLineWidth(max(0.55, 0.9 * u))
                    sq = P(15)
                    c.rect(-sq / 2, -sq / 2, sq, sq, stroke=1, fill=0)
                    c.restoreState()
                _star(c, P(29), P(29), P(9.5), points=8, inner=0.52,
                      fill=accent, stroke=gold, lw=max(0.5, 0.7 * u))
                c.setFillColor(gold)
                c.circle(P(29), P(29), P(2.0), stroke=0, fill=1)
                # small satellite diamonds
                _diamond(c, P(53), P(53), P(4.2), fill=gold)
                _diamond(c, P(53), P(15), P(2.4), fill=accent)
                _diamond(c, P(15), P(53), P(2.4), fill=accent)
                c.setStrokeColor(gold)
                c.setLineWidth(max(0.5, 0.75 * u))
                c.line(P(46), P(15), P(68), P(15))
                c.line(P(15), P(46), P(15), P(68))
            with_corner(corner, _arab_corner)
        for cy in (H - P(m + 8), P(m + 8)):
            _star(c, cx, cy, P(9), points=8, inner=0.52, fill=accent, stroke=gold,
                  lw=max(0.5, 0.7 * u))
            _diamond(c, cx, cy, P(2.4), fill=gold)
            c.setStrokeColor(gold)
            c.setLineWidth(max(0.55, 0.8 * u))
            for d in (14, 20):
                c.line(cx - P(d + 14), cy, cx - P(d), cy)
                c.line(cx + P(d), cy, cx + P(d + 14), cy)
            _diamond(c, cx - P(42), cy, P(2.8), fill=gold)
            _diamond(c, cx + P(42), cy, P(2.8), fill=gold)
        return

    # editorial — modern asymmetric bands and accent rules
    left = P(m)
    right = W - P(m)
    bottom = P(m)
    top = H - P(m)
    band = P(7)
    c.setFillColor(accent)
    c.rect(left, top - band, right - left, band, stroke=0, fill=1)
    c.rect(left, bottom, right - left, band, stroke=0, fill=1)
    c.setFillColor(gold)
    c.rect(left, top - band - P(3.2), right - left, P(1.3), stroke=0, fill=1)
    c.rect(left, bottom + band + P(2.0), right - left, P(1.3), stroke=0, fill=1)
    c.setFillColor(accent)
    c.rect(left, bottom + band + P(2), P(2.6), top - bottom - band * 2 - P(4), stroke=0, fill=1)
    c.setFillColor(gold)
    c.rect(right - P(1.8), bottom + band + P(2), P(1.8), top - bottom - band * 2 - P(4), stroke=0, fill=1)
    c.setFillColor(gold)
    for bx, by in ((left, bottom), (right - P(12), top - band - P(12))):
        c.rect(bx + (P(10) if bx == left else 0), by + (0 if bx == left else P(1)),
               P(4), P(4), stroke=0, fill=1)


def _draw_round_seal(c, cx, cy, r, accent_hex, gold_hex, *, text='NAMETS',
                     subtext='OFFICIAL SEAL', style='classic'):
    """Circular official seal with curved ring text, rosette/laurel detailing
    and a raised star emblem. Three styles share the same geometry so a seal
    layer stays interchangeable across designs."""
    accent = _color(accent_hex, '#0f5132')
    gold = _color(gold_hex, '#b28a3f')
    text_ink = _color(_ink_on(accent_hex, '#10231a', '#ffffff'), '#ffffff')
    style = str(style or 'classic').lower()
    if style not in ('classic', 'rosette', 'laurel'):
        style = 'classic'
    font_bold = 'PlayfairDisplay-Bold' if 'PlayfairDisplay-Bold' in pdfmetrics.getRegisteredFontNames() else 'Helvetica-Bold'
    font_regular = 'PlayfairDisplay' if 'PlayfairDisplay' in pdfmetrics.getRegisteredFontNames() else 'Helvetica'

    c.saveState()
    # Soft drop ring + outer rim
    c.setStrokeColor(gold)
    c.setFillColor(accent)
    c.setFillAlpha(0.08 if style != 'classic' else 0.0)
    c.circle(cx, cy, r * 1.03, stroke=0, fill=1)
    c.setFillAlpha(1.0)
    c.setLineWidth(max(1.3, r * 0.07))
    c.circle(cx, cy, r, stroke=1, fill=0)
    c.setLineWidth(max(0.45, r * 0.022))
    c.circle(cx, cy, r * 0.965, stroke=1, fill=0)
    c.circle(cx, cy, r * 0.705, stroke=1, fill=0)

    if style == 'rosette':
        petals = 28
        for i in range(petals):
            ang = 2 * math.pi * i / petals
            px = cx + math.cos(ang) * r * 0.925
            py = cy + math.sin(ang) * r * 0.925
            c.setFillColor(gold if i % 2 == 0 else accent)
            c.circle(px, py, max(0.55, r * (0.030 if i % 2 == 0 else 0.016)),
                     stroke=0, fill=1)
        beads = 28
    elif style == 'laurel':
        leaves = 20
        for i in range(leaves):
            ang = 2 * math.pi * i / leaves
            lx = cx + math.cos(ang) * r * 0.79
            ly = cy + math.sin(ang) * r * 0.79
            c.saveState()
            c.translate(lx, ly)
            c.rotate(math.degrees(ang) + 90)
            c.setFillColor(gold)
            c.ellipse(-r * 0.028, -r * 0.052, r * 0.028, r * 0.052,
                      stroke=0, fill=1)
            c.restoreState()
        beads = 12
    else:
        beads = 36

    for i in range(beads):
        ang = 2 * math.pi * i / beads
        bx = cx + math.cos(ang) * r * 0.735
        by = cy + math.sin(ang) * r * 0.735
        c.setFillColor(gold if (style != 'rosette' or i % 2 == 0) else accent)
        c.circle(bx, by, max(0.45, r * (0.014 if style == 'classic' else 0.011)),
                 stroke=0, fill=1)
    if style == 'rosette':
        for i in range(16):
            ang = 2 * math.pi * i / 16 + math.pi / 16
            c.setFillColor(gold)
            c.circle(cx + math.cos(ang) * r * 0.635,
                     cy + math.sin(ang) * r * 0.635,
                     max(0.35, r * 0.010), stroke=0, fill=1)
    if style == 'laurel':
        # Two side sprigs hugging the inner disc.
        for side in (1, -1):
            for j in range(5):
                ang = math.radians(180 + side * (22 + j * 17)) if side == -1 else math.radians(-(22 + j * 17))
                c.setFillColor(gold)
                c.circle(cx + math.cos(ang) * r * 0.585,
                         cy + math.sin(ang) * r * 0.585,
                         max(0.4, r * 0.013), stroke=0, fill=1)

    # Inner disc and centre emblem
    c.setFillColor(accent)
    c.circle(cx, cy, r * 0.665, stroke=0, fill=1)
    c.setStrokeColor(gold)
    c.setLineWidth(max(0.45, r * 0.024))
    c.circle(cx, cy, r * 0.595, stroke=1, fill=0)
    if style != 'classic':
        c.setLineWidth(max(0.3, r * 0.012))
        c.circle(cx, cy, r * 0.545, stroke=1, fill=0)
    star_fill = gold if _luminance(accent_hex, '#0f5132') < 0.62 else text_ink
    points = 8
    inner = 0.44
    if style == 'rosette':
        inner = 0.52
    if style == 'laurel':
        # small crown dots above the star
        for dx in (-0.11, 0.0, 0.11):
            c.setFillColor(gold)
            c.circle(cx + dx * r, cy + r * 0.40, max(0.4, r * 0.016), stroke=0, fill=1)
    _star(c, cx, cy + r * 0.125, r * 0.27, points=points, inner=inner,
          fill=star_fill)
    c.setFillColor(gold)
    c.circle(cx, cy + r * 0.125, max(0.4, r * 0.035), stroke=0, fill=1)
    c.setFillColor(text_ink)
    c.setFont(font_regular, max(3.5, r * 0.105))
    c.drawCentredString(cx, cy - r * 0.31, 'VERIFIED')
    c.setStrokeColor(gold)
    c.setLineWidth(max(0.4, r * 0.018))
    c.line(cx - r * 0.22, cy - r * 0.17, cx + r * 0.22, cy - r * 0.17)
    # separator diamonds left/right of the ring
    for sign in (-1, 1):
        c.setFillColor(gold)
        c.circle(cx + sign * r * 0.78, cy, max(0.45, r * 0.022), stroke=0, fill=1)

    def arc_text(txt, radius, font_name, size, top=True, spacing=0.12):
        txt = str(txt or '').upper().strip()
        if not txt:
            return
        # Shrink long text so it stays inside the ring band.
        max_span = math.radians(168 if top else 150)
        widths = [pdfmetrics.stringWidth(ch, font_name, size) + size * spacing for ch in txt]
        total = sum(widths)
        max_len = max_span * radius
        if total > max_len and total > 0:
            scale = max_len / total
            size *= scale
            widths = [w * scale for w in widths]
            total = sum(widths)
        span = total / radius if radius else 0
        if top:
            theta = math.pi / 2 + span / 2
            step = -1
            for ch, w in zip(txt, widths):
                theta += step * (w / radius) / 2
                c.saveState()
                c.translate(cx + math.cos(theta) * radius,
                            cy + math.sin(theta) * radius)
                c.rotate(math.degrees(theta - math.pi / 2))
                c.setFillColor(gold)
                c.setFont(font_name, size)
                c.drawCentredString(0, -size * 0.33, ch)
                c.restoreState()
                theta += step * (w / radius) / 2
        else:
            theta = -math.pi / 2 - span / 2
            step = 1
            for ch, w in zip(txt, widths):
                theta += step * (w / radius) / 2
                c.saveState()
                c.translate(cx + math.cos(theta) * radius,
                            cy + math.sin(theta) * radius)
                c.rotate(math.degrees(theta + math.pi / 2))
                c.setFillColor(gold)
                c.setFont(font_name, size)
                c.drawCentredString(0, -size * 0.33, ch)
                c.restoreState()
                theta += step * (w / radius) / 2

    arc_text(text, r * 0.835, font_bold, max(4.0, r * 0.175), top=True, spacing=0.16)
    arc_text(subtext, r * 0.835, font_regular, max(3.4, r * 0.135), top=False, spacing=0.10)
    c.restoreState()

def _draw_seal(c, cx, cy, r, accent, gold):
    accent_hex = design_hex(accent, '#0f5132')
    gold_hex = design_hex(gold, '#b28a3f')
    _draw_round_seal(c, cx, cy, r, accent_hex, gold_hex, text='NAMETS',
                     subtext='VERIFIED')


def design_hex(col, fallback='#17352b'):
    try:
        return '#%02x%02x%02x' % (
            max(0, min(255, int(round(col.red * 255)))),
            max(0, min(255, int(round(col.green * 255)))),
            max(0, min(255, int(round(col.blue * 255)))),
        )
    except Exception:
        return str(col or fallback)


def _draw_centered_paragraph(c, text, cx, y_top, width, font_name, font_size,
                             leading, color, align=TA_CENTER):
    style = ParagraphStyle(
        'cert-body', fontName=font_name, fontSize=font_size, leading=leading,
        textColor=color, alignment=align, spaceAfter=0, spaceBefore=0,
    )
    safe = escape(text or '').replace('\n', '<br/>')
    para = Paragraph(safe, style)
    _w, h = para.wrap(width, 10000)
    para.drawOn(c, cx - width / 2, y_top - h)
    return h


def _draw_signature(c, png_b64, cx, line_y, design, paper_hex, accent, gold,
                    max_w, max_h):
    c.setStrokeColor(accent)
    c.setLineWidth(1.0)
    if design.get('signature_style') == 'underline':
        c.setStrokeColor(gold)
        c.setLineWidth(1.6)
    c.line(cx - max_w / 2, line_y, cx + max_w / 2, line_y)
    png = _decode_b64_image(png_b64)
    dark_paper = _luminance(paper_hex or '#fbf7ec', '#fbf7ec') < 0.4
    reader = _prepared_reader(png, paper_hex, lighten=dark_paper) if png else None
    if reader is not None:
        try:
            img = Image.open(io.BytesIO(png))
            iw, ih = img.size
            scale = min(max_w / max(1, iw), max_h / max(1, ih))
            dw, dh = iw * scale, ih * scale
            c.drawImage(reader, cx - dw / 2, line_y + 6, width=dw, height=dh,
                        preserveAspectRatio=True, mask='auto')
        except Exception:
            pass
    else:
        c.setFillColor(_alpha_color(design.get('muted_color'), 0.85))
        c.setFont('Helvetica-Oblique', 8.5)
        c.drawCentredString(cx, line_y + 15, 'Signature pending')


def _draw_qr(c, payload, x, y, size, fg='black', bg='white'):
    try:
        import qrcode
        qr = qrcode.QRCode(border=1, box_size=10)
        qr.add_data(payload)
        qr.make(fit=True)
        img = qr.make_image(fill_color=fg or 'black', back_color=bg or 'white').convert('RGB')
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        buf.seek(0)
        c.drawImage(ImageReader(buf), x, y, width=size, height=size,
                    preserveAspectRatio=True)
    except Exception:
        pass


def _iso_date(value):
    if isinstance(value, datetime):
        return timezone.localtime(value).strftime('%-d %B %Y') if value.tzinfo else value.strftime('%-d %B %Y')
    if isinstance(value, date):
        return value.strftime('%-d %B %Y')
    text = str(value or '')
    try:
        dt = datetime.fromisoformat(text.replace('Z', '+00:00'))
        local = timezone.localtime(dt) if dt.tzinfo else dt
        return local.strftime('%-d %B %Y')
    except Exception:
        return text[:10]



# ---------------------------------------------------------------------------
# Free-form layered canvas renderer (Canva-style editable designs)
# ---------------------------------------------------------------------------
def _canvas_tokens(ctx):
    from . import canvas as canvas_lib
    learner = ctx.get('learner') or {}
    award = ctx.get('award') or {}
    design = ctx.get('design') or {}
    issued = _iso_date(ctx.get('issued_at') or timezone.now())
    level = ctx.get('level') or 0
    score = ctx.get('score')
    score_text = ''
    if score is not None:
        try:
            score_text = f'{float(score):g}%'
        except (TypeError, ValueError):
            score_text = str(score)
    reason = str(award.get('reason') or '').strip()
    title = (str(award.get('title') or '').strip() or
             str(design.get('title') or '').strip() or
             'Certificate of Achievement')
    category = str(award.get('category') or '').strip()
    category_label = str(award.get('category_label') or '').strip()
    if not category_label and category:
        from .certificates import award_category_label
        category_label = award_category_label(category)
    office = str(learner.get('office') or learner.get('role_title') or '').strip()
    kind_raw = str(learner.get('kind') or '').strip()
    kind_label = str(learner.get('kind_label') or kind_raw).strip()
    verify_url = (str(ctx.get('verify_url') or '').strip() or
                  canvas_lib.verify_url_for(str(ctx.get('number') or '')))
    tokens = {
        'name': str(learner.get('name') or '').strip(),
        'email': str(learner.get('email') or '').strip(),
        'matric_number': str(learner.get('matric_number') or '').strip(),
        'department': str(learner.get('department') or '').strip(),
        'level': str(learner.get('level') if learner.get('level') not in (None, '') else level),
        'kind': kind_label or kind_raw,
        'office': office,
        'role_title': office,
        'award_title': title,
        'category': category,
        'category_label': category_label,
        'reason': reason,
        'date': issued,
        'issued_on': issued,
        'number': str(ctx.get('number') or ''),
        'organisation': 'NAMETS',
        'score': score_text,
        'level_title': str(ctx.get('level_title') or ''),
        'verify_url': verify_url,
        'group_label': str(award.get('group_label') or '').strip(),
    }
    if ctx.get('sample'):
        for key, value in canvas_lib.SAMPLE_TOKENS.items():
            if not str(tokens.get(key) or '').strip():
                tokens[key] = value
        if not tokens['award_title']:
            tokens['award_title'] = canvas_lib.SAMPLE_TOKENS['award_title']
    return tokens


def _layer_has_blank_only_tokens(layer, tokens):
    text = str(layer.get('text') or '')
    import re as _re
    found = _re.findall(r'\{([a-zA-Z0-9_]+)\}', text)
    if not found:
        return not text.strip()
    return all(not str(tokens.get(key) or '').strip() for key in found)


def _canvas_font_name(layer):
    font = str(layer.get('font') or 'serif').lower()
    bold = bool(layer.get('bold'))
    italic = bool(layer.get('italic'))
    registered = set(pdfmetrics.getRegisteredFontNames())
    if font == 'arabic':
        return 'Amiri-Bold' if bold else 'Amiri'
    if font == 'sans':
        if bold and italic:
            return 'Helvetica-BoldOblique'
        if bold:
            return 'Helvetica-Bold'
        if italic:
            return 'Helvetica-Oblique'
        return 'Helvetica'
    if font == 'display':
        if 'PlayfairDisplay-Bold' in registered:
            if bold and italic:
                return 'PlayfairDisplay-BoldItalic'
            if italic:
                return 'PlayfairDisplay-Italic'
            if bold:
                return 'PlayfairDisplay-Bold'
            return 'PlayfairDisplay'
        return 'Times-BoldItalic' if italic else 'Times-Bold'
    if font == 'modern':
        if 'Montserrat-Bold' in registered:
            if bold:
                return 'Montserrat-Bold'
            if layer.get('bold') is False and not layer.get('italic'):
                return 'Montserrat'
            return 'Montserrat-SemiBold'
        return 'Helvetica-Bold' if bold else 'Helvetica'
    if font == 'editorial':
        if 'Lora-Bold' in registered:
            if bold and italic:
                return 'Lora-SemiBoldItalic'
            if italic:
                return 'Lora-Italic'
            if bold:
                return 'Lora-Bold'
            return 'Lora'
        return 'Times-Bold' if bold else 'Times-Roman'
    if font == 'roman':
        if 'Cinzel-Bold' in registered:
            return 'Cinzel-Bold' if bold else 'Cinzel-Regular'
        return 'Times-Bold' if bold else 'Times-Roman'
    if font == 'script':
        if 'GreatVibes' in registered:
            return 'GreatVibes'
        return 'Times-Italic'
    if 'CormorantGaramond' in registered:
        if bold and italic:
            return 'CormorantGaramond-SemiBoldItalic'
        if italic:
            return 'CormorantGaramond-Italic'
        if bold:
            return 'CormorantGaramond-SemiBold'
        return 'CormorantGaramond'
    if bold and italic:
        return 'Times-BoldItalic'
    if bold:
        return 'Times-Bold'
    if italic:
        return 'Times-Italic'
    return 'Times-Roman'


def _canvas_layer_color(layer, key, fallback):
    return _alpha_color(layer.get(key) or fallback, max(0.0, min(1.0, float(layer.get('opacity', 1) or 0))))


def _draw_canvas_text(c, layer, text, bw, bh, sx, sy, layer_opacity):
    if layer.get('bg_color'):
        c.setFillColor(_alpha_color(layer.get('bg_color'), 0.85 * layer_opacity))
        c.roundRect(-bw / 2, -bh / 2, bw, bh, 6 * sx, stroke=0, fill=1)
    is_arabic = str(layer.get('font') or '').lower() == 'arabic' or _has_arabic(text)
    color = _canvas_layer_color(layer, 'color', '#17352b')
    font_name = _canvas_font_name(layer)
    if is_arabic and str(layer.get('font') or '').lower() != 'arabic':
        reg = set(pdfmetrics.getRegisteredFontNames())
        font_name = 'Amiri' if 'Amiri' in reg else font_name
        if layer.get('bold') and 'Amiri-Bold' in reg:
            font_name = 'Amiri-Bold'
    size = max(4.0, float(layer.get('size') or 20) * sx)
    align = str(layer.get('align') or 'center').lower()
    line_height = max(0.8, float(layer.get('line_height') or 1.25))
    text = str(text or '')
    if layer.get('uppercase') and not is_arabic:
        text = text.upper()
    if is_arabic:
        text = _shape_arabic(text)
    raw_lines = text.split('\n') if text else ['']
    if is_arabic:
        lines = raw_lines
    else:
        lines = raw_lines
    # Single-line fast path with letter spacing support.
    if len(lines) == 1 and not is_arabic:
        spacing = max(0.0, float(layer.get('letter_spacing') or 0) * sx)
        width = (pdfmetrics.stringWidth(lines[0], font_name, size) +
                 spacing * max(0, len(lines[0]) - 1))
        if width <= bw + 1:
            while size > 5 and width > bw:
                size -= 0.5
                width = (pdfmetrics.stringWidth(lines[0], font_name, size) +
                         spacing * max(0, len(lines[0]) - 1))
            c.setFillColor(color)
            c.setFont(font_name, size)
            y = -size * 0.34
            if align == 'left':
                x = -bw / 2
                to = c.beginText(x, y)
                to.setFont(font_name, size)
                if spacing:
                    to.setCharSpace(spacing)
                to.textOut(lines[0])
                c.drawText(to)
            elif align == 'right':
                x = bw / 2 - width
                to = c.beginText(x, y)
                to.setFont(font_name, size)
                if spacing:
                    to.setCharSpace(spacing)
                to.textOut(lines[0])
                c.drawText(to)
            else:
                x = -width / 2
                to = c.beginText(x, y)
                to.setFont(font_name, size)
                if spacing:
                    to.setCharSpace(spacing)
                to.textOut(lines[0])
                c.drawText(to)
            return
    # Multi-line / wrapped / Arabic path.
    if is_arabic:
        line_texts = [ln for ln in lines if ln.strip()] or ['']
        leading = size * line_height
        total_h = leading * len(line_texts)
        y = total_h / 2 - leading + (leading - size) * 0.35
        c.setFillColor(color)
        for ln in line_texts:
            c.setFont(font_name, max(5, min(size, 90)))
            c.drawCentredString(0, y, ln)
            y -= leading
        return
    spacing_attr = ''
    safe = escape(text).replace('\n', '<br/>')
    chosen = None
    for fsize in [size] + [size - i * 0.6 for i in range(1, 14)]:
        if fsize < 5:
            break
        style = ParagraphStyle(
            'cv-text', fontName=font_name, fontSize=fsize,
            leading=fsize * line_height, textColor=color,
            alignment={'left': 0, 'center': 1, 'right': 2}.get(align, 1),
        )
        para = Paragraph(safe, style)
        _w, h = para.wrap(bw, 10000)
        if h <= bh + 1 or fsize <= 5.2:
            chosen = (para, h)
            break
    if chosen:
        para, h = chosen
        y = max(-bh / 2, min(bh / 2 - h, (bh - h) / 2))
        para.drawOn(c, -bw / 2, y)


def _canvas_asset_bytes(layer):
    asset = str(layer.get('asset') or '').lower()
    if asset in _ASSET_FILES:
        data = _asset_bytes(asset)
        if data:
            return data
    src = layer.get('src')
    if src:
        return _decode_b64_image(src)
    return None


def _draw_canvas_text_layer(c, layer, text, bw, bh, sx, sy, opacity):
    _draw_canvas_text(c, layer, text, bw, bh, sx, sy, opacity)


def _draw_canvas_layers(c, W, H, design, ctx):
    from . import canvas as canvas_lib
    from .certificates import localized_design
    design = localized_design(design, award=bool(ctx.get('award')))
    # Keep signatory titles in step with the localized design wording.
    sign_src = ctx.get('signatories') or {}
    signatories = {}
    for role, sig in sign_src.items():
        sig_copy = dict(sig or {})
        if role == 'wakeel' and design.get('wakeel_title'):
            sig_copy['title'] = design.get('wakeel_title')
        elif role == 'secretary_general' and design.get('secretary_general_title'):
            sig_copy['title'] = design.get('secretary_general_title')
        signatories[role] = sig_copy
    ctx = {**ctx, 'design': design, 'signatories': signatories}
    canvas_cfg = design.get('canvas') or {}
    cw = float(canvas_cfg.get('width') or 1123)
    ch = float(canvas_cfg.get('height') or 794)
    sx = W / cw
    sy = H / ch
    paper_hex = (canvas_cfg.get('background_color') or
                 design.get('paper_color') or '#fbf7ec')
    if canvas_cfg.get('show_border', True):
        border_design = dict(design)
        border_design['paper_color'] = paper_hex
        _draw_border(c, W, H, border_design)
    else:
        c.setFillColor(_color(paper_hex, '#fbf7ec'))
        c.rect(0, 0, W, H, stroke=0, fill=1)
    tokens = _canvas_tokens(ctx)
    signatories = ctx.get('signatories') or {}
    layers = [ln for ln in (canvas_cfg.get('layers') or []) if isinstance(ln, dict)]
    indexed = list(enumerate(layers))
    indexed.sort(key=lambda pair: (int(pair[1].get('z') or 0), pair[0]))
    for _idx, layer in indexed:
        ltype = str(layer.get('type') or '').lower()
        if str(layer.get('id') or '') == 'number':
            continue
        raw_text = str(layer.get('text') or '').lower()
        if ltype in ('text', 'token') and 'certificate no.' in raw_text:
            continue
        x = float(layer.get('x') or 0) * sx
        y_top = float(layer.get('y') or 0) * sy
        bw = max(1.0, float(layer.get('w') or 10) * sx)
        bh = max(1.0, float(layer.get('h') or 10) * sy)
        cx = x + bw / 2
        cy = H - (y_top + bh / 2)
        rotation = float(layer.get('rotation') or 0)
        opacity = max(0.0, min(1.0, float(layer.get('opacity', 1) if layer.get('opacity') is not None else 1)))
        c.saveState()
        c.translate(cx, cy)
        if rotation:
            c.rotate(-rotation)
        if ltype in ('text', 'token'):
            lid = str(layer.get('id') or '')
            overlay = {
                'title': design.get('title'),
                'subtitle': design.get('subtitle'),
                'certifies': design.get('certifies_label'),
                'presented': design.get('presented_label'),
                'body': design.get('body_template'),
                'footer': design.get('footer_text'),
                'footer-note': design.get('footer_note'),
            }.get(lid)
            if overlay:
                layer = {**layer, 'text': overlay}
            if layer.get('hide_if_empty') and _layer_has_blank_only_tokens(layer, tokens):
                c.restoreState()
                continue
            text = canvas_lib.layer_text(layer, tokens)
            if layer.get('hide_if_empty') and not str(text).strip():
                c.restoreState()
                continue
            _draw_canvas_text(c, layer, text, bw, bh, sx, sy, opacity)
        elif ltype == 'shape':
            shape = str(layer.get('shape') or 'rect').lower()
            fill = layer.get('fill') or ''
            stroke = layer.get('stroke') or ''
            fill_col = _alpha_color(fill, opacity) if fill else None
            stroke_col = _alpha_color(stroke, opacity) if stroke else None
            lw = max(0.4, float(layer.get('stroke_width') or 0)) * sx
            if shape == 'line':
                if not (fill or stroke):
                    c.restoreState(); continue
                c.setStrokeColor(stroke_col or fill_col)
                c.setLineWidth(max(0.6, (float(layer.get('stroke_width') or 1.5)) * sx))
                c.line(-bw / 2, 0, bw / 2, 0)
            elif shape == 'ellipse':
                if fill_col is not None:
                    c.setFillColor(fill_col)
                if stroke_col is not None:
                    c.setStrokeColor(stroke_col)
                    c.setLineWidth(lw)
                c.ellipse(-bw / 2, -bh / 2, bw / 2, bh / 2,
                          stroke=1 if stroke_col is not None else 0,
                          fill=1 if fill_col is not None else 0)
            elif shape == 'diamond':
                p = c.beginPath()
                p.moveTo(0, bh / 2); p.lineTo(bw / 2, 0)
                p.lineTo(0, -bh / 2); p.lineTo(-bw / 2, 0); p.close()
                if fill_col is not None:
                    c.setFillColor(fill_col)
                if stroke_col is not None:
                    c.setStrokeColor(stroke_col)
                    c.setLineWidth(lw)
                c.drawPath(p, stroke=1 if stroke_col is not None else 0,
                           fill=1 if fill_col is not None else 0)
            else:
                if fill_col is not None:
                    c.setFillColor(fill_col)
                if stroke_col is not None:
                    c.setStrokeColor(stroke_col)
                    c.setLineWidth(lw)
                if shape == 'round':
                    radius = max(0.0, min(bw, bh, float(layer.get('radius') or 14) * sx))
                    c.roundRect(-bw / 2, -bh / 2, bw, bh, radius,
                                stroke=1 if stroke_col is not None else 0,
                                fill=1 if fill_col is not None else 0)
                else:
                    c.rect(-bw / 2, -bh / 2, bw, bh,
                           stroke=1 if stroke_col is not None else 0,
                           fill=1 if fill_col is not None else 0)
        elif ltype == 'image':
            raw = _canvas_asset_bytes(layer)
            if raw:
                effective_opacity = opacity
                placement = str(layer.get('placement') or '').lower()
                if (str(layer.get('asset') or '').lower() == 'watermark' or
                        placement.startswith('watermark')) and effective_opacity >= 0.99:
                    effective_opacity = 0.10
                reader = _prepared_reader(raw, paper_hex, opacity=effective_opacity)
                if reader is not None:
                    fit = str(layer.get('fit') or 'contain').lower()
                    if fit == 'fill':
                        c.drawImage(reader, -bw / 2, -bh / 2, width=bw, height=bh,
                                    preserveAspectRatio=False, mask='auto')
                    else:
                        c.drawImage(reader, -bw / 2, -bh / 2, width=bw, height=bh,
                                    preserveAspectRatio=True, anchor='c', mask='auto')
        elif ltype == 'signature':
            role = str(layer.get('role') or 'wakeel').lower()
            sig = signatories.get(role) or {}
            png_b64 = sig.get('signature_png') or ''
            line_color = _alpha_color(layer.get('line_color') or '#b28a3f', opacity)
            text_color = _alpha_color(layer.get('text_color') or '#17352b', opacity)
            line_y = bh * 0.02
            line_w = bw * 0.94
            if layer.get('show_line', True):
                c.setStrokeColor(line_color)
                c.setLineWidth(1.2)
                c.line(-line_w / 2, line_y, line_w / 2, line_y)
            png = _decode_b64_image(png_b64)
            if png:
                dark_paper = _luminance(paper_hex or '#fbf7ec', '#fbf7ec') < 0.4
                reader = _prepared_reader(png, paper_hex, opacity=opacity,
                                          lighten=dark_paper)
                if reader is not None:
                    try:
                        img = Image.open(io.BytesIO(png))
                        iw, ih = img.size
                        max_w = line_w * 0.86
                        max_h = max(8.0, bh * 0.58)
                        scale = min(max_w / max(1, iw), max_h / max(1, ih))
                        dw, dh = max(4, iw * scale), max(4, ih * scale)
                        c.drawImage(reader, -dw / 2, line_y + 4 * sy,
                                    width=dw, height=dh, preserveAspectRatio=True, mask='auto')
                    except Exception:
                        pass
            else:
                c.setFillColor(_alpha_color(layer.get('line_color') or '#b28a3f', 0.7 * opacity))
                c.setFont('Helvetica-Oblique', max(5.5, 8 * sx))
                c.drawCentredString(0, line_y + 8 * sy, 'Signature pending')
            if layer.get('show_name', True):
                sig_name = (layer.get('signer_name') or sig.get('name') or '').strip()
                if sig_name:
                    nsize = max(5.5, 11.5 * sx)
                    while nsize > 5.5 and pdfmetrics.stringWidth(sig_name, 'Times-Bold', nsize) > line_w:
                        nsize -= 0.5
                    c.setFillColor(text_color)
                    c.setFont('Times-Bold', nsize)
                    c.drawCentredString(0, line_y - 13 * sy, sig_name)
            if layer.get('show_title', True):
                sig_title = (layer.get('title') or sig.get('title') or '').strip()
                if sig_title:
                    c.setFillColor(_alpha_color(layer.get('text_color') or '#17352b', 0.8 * opacity))
                    c.setFont('Helvetica', max(5.0, 8.4 * sx))
                    c.drawCentredString(0, line_y - 24 * sy, sig_title)
            if layer.get('show_date', False):
                sig_date = _iso_date(sig.get('signed_at')) if sig.get('signed_at') else ''
                if sig_date:
                    c.setFillColor(_alpha_color(layer.get('text_color') or '#17352b', 0.7 * opacity))
                    c.setFont('Helvetica', max(4.5, 7.2 * sx))
                    c.drawCentredString(0, line_y - 34 * sy, f'Signed {sig_date}')
        elif ltype == 'seal':
            color_hex = layer.get('color') or design.get('accent_color') or '#0f5132'
            ring_hex = layer.get('ring_color') or design.get('gold_color') or '#b28a3f'
            r = min(bw, bh) / 2
            c.saveState()
            if opacity < 0.995:
                try:
                    c.setFillAlpha(opacity)
                    c.setStrokeAlpha(opacity)
                except Exception:
                    pass
            _draw_round_seal(
                c, 0, 0, r, color_hex, ring_hex,
                text=str(layer.get('text') or 'NAMETS'),
                subtext=str(layer.get('subtext') or 'OFFICIAL SEAL'),
                style=str(layer.get('style') or design.get('seal_style') or 'classic'))
            c.restoreState()
        elif ltype == 'qr':
            from . import canvas as _canvas
            content = _canvas.resolve_tokens(layer.get('content') or '{verify_url}', tokens)
            if content:
                size = min(bw, bh)
                _draw_qr(c, content, -size / 2, -size / 2, size,
                         fg=layer.get('fg') or '#10231a',
                         bg=layer.get('bg') or '#ffffff')
        c.restoreState()


def render_certificate_pdf(cert_or_snapshot, *, preview=False, snapshot=None):
    """Return PDF bytes for a certificate or a frozen snapshot."""
    from .certificates import certificate_context
    if snapshot is not None:
        ctx = snapshot
    else:
        ctx = certificate_context(cert_or_snapshot, preview=preview)
    _ensure_fonts()
    design = ctx.get('design') or {}
    signatories = ctx.get('signatories') or {}
    learner = ctx.get('learner') or {}
    name = str(learner.get('name') or 'Learner')
    number = str(ctx.get('number') or '')
    level = ctx.get('level') or 0
    level_title = str(ctx.get('level_title') or f'Level {level}')
    score = ctx.get('score')
    issued_text = _iso_date(ctx.get('issued_at') or timezone.now())

    orientation = design.get('orientation', 'landscape')
    W, H = (842.0, 595.0) if orientation == 'landscape' else (595.0, 842.0)
    paper_hex = design.get('paper_color', '#fbf7ec')
    ink = _color(design.get('ink_color'), '#17352b')
    muted = _color(design.get('muted_color'), '#5d6d65')
    accent = _color(design.get('accent_color'), '#0f5132')
    gold = _color(design.get('gold_color'), '#b28a3f')

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=(W, H))
    c.setTitle(f'Certificate — {name}')
    c.setAuthor('NAMETS')
    c.setSubject(f'{level_title} certificate · {number}')
    c.setCreator('NAMETS Study Hub')

    canvas_cfg = design.get('canvas')
    if isinstance(canvas_cfg, dict) and canvas_cfg.get('layers'):
        _draw_canvas_layers(c, W, H, design, ctx)
        c.showPage()
        c.save()
        return buf.getvalue()

    _draw_border(c, W, H, design)

    cx = W / 2
    landscape = W > H
    scale = 1.0 if landscape else 1.12

    # Watermark logo option.
    logo_png = _logo_bytes() if design.get('show_logo', True) else None
    logo_pos = design.get('logo_position', 'top-center')
    if logo_png and logo_pos == 'watermark':
        wm = _prepared_reader(logo_png, paper_hex, opacity=0.10)
        wsize = 240 if landscape else 210
        if wm is not None:
            c.drawImage(wm, cx - wsize / 2, H * 0.34, width=wsize, height=wsize,
                        preserveAspectRatio=True, mask='auto')

    top = H - (48 if landscape else 62)
    cursor = top
    if logo_png and logo_pos == 'top-center':
        lsize = 38 if landscape else 44
        reader = _prepared_reader(logo_png, paper_hex)
        if reader is not None:
            c.drawImage(reader, cx - lsize / 2, top - lsize, width=lsize,
                        height=lsize, preserveAspectRatio=True, mask='auto')
        cursor = top - lsize - 4
    elif logo_png and logo_pos == 'top-left':
        lsize = 36 if landscape else 42
        reader = _prepared_reader(logo_png, paper_hex)
        if reader is not None:
            c.drawImage(reader, 48, top - lsize, width=lsize, height=lsize,
                        preserveAspectRatio=True, mask='auto')

    bismillah = _shape_arabic(design.get('arabic_bismillah', ''))
    if bismillah:
        c.setFillColor(gold)
        c.setFont('Amiri', 17 if landscape else 19)
        baseline = cursor - 15
        c.drawCentredString(cx, baseline, bismillah)
        cursor = baseline - 11

    # Title
    title = design.get('title') or 'Certificate of Achievement'
    title_size = _fit_font(title, 'Times-Bold', 32 if landscape else 34, 20, W - 170)
    c.setFillColor(accent)
    c.setFont('Times-Bold', title_size)
    baseline = cursor - title_size * 0.78
    c.drawCentredString(cx, baseline, title)
    cursor = baseline - 13

    subtitle = str(design.get('subtitle') or '').strip()
    if subtitle:
        sub_size = _fit_font(subtitle, 'Helvetica-Bold', 10.5, 7.5, W - 190)
        c.setFillColor(gold)
        baseline = cursor - sub_size * 0.85
        _draw_spaced_centered(c, cx, baseline, subtitle.upper(),
                              'Helvetica-Bold', sub_size, 1.6)
        cursor = baseline - 15

    # Divider
    c.setStrokeColor(gold)
    c.setLineWidth(0.9)
    c.line(cx - 92, cursor, cx + 92, cursor)
    _diamond(c, cx, cursor, 3.4, fill=accent)
    cursor -= 18 * scale

    certifies = design.get('certifies_label') or 'This certifies that'
    c.setFillColor(muted)
    _draw_spaced_centered(c, cx, cursor - 10, certifies.upper(),
                          'Helvetica', 10.5, 1.1)
    cursor -= 44 * scale

    name_size = _fit_font(name, 'Times-Bold', 32 if landscape else 34, 18, W - 190)
    c.setFillColor(accent)
    c.setFont('Times-Bold', name_size)
    baseline = cursor
    c.drawCentredString(cx, baseline, name)
    underline_w = min(W - 220, max(250, pdfmetrics.stringWidth(name, 'Times-Bold', name_size) + 54))
    c.setStrokeColor(gold)
    c.setLineWidth(1.3)
    c.line(cx - underline_w / 2, baseline - 9, cx + underline_w / 2, baseline - 9)
    cursor = baseline - 32 * scale

    presented = design.get('presented_label') or 'has successfully completed'
    p_size = _fit_font(presented, 'Helvetica', 10.5, 8, W - 160)
    c.setFillColor(muted)
    c.setFont('Helvetica', p_size)
    c.drawCentredString(cx, cursor - 9, presented)
    cursor -= 25

    lt_size = _fit_font(level_title, 'Times-Bold', 16.5, 11, W - 180)
    c.setFillColor(accent)
    c.setFont('Times-Bold', lt_size)
    baseline = cursor - 8
    c.drawCentredString(cx, baseline, level_title)
    cursor = baseline - 12

    if design.get('show_score', True) and score is not None:
        try:
            score_text = f'Exam result: {float(score):g}%'
        except (TypeError, ValueError):
            score_text = f'Exam result: {score}'
        c.setFillColor(muted)
        c.setFont('Helvetica', 9.2)
        baseline = cursor - 9
        c.drawCentredString(cx, baseline, score_text)
        cursor = baseline - 8
    cursor -= 8 * scale

    # Body paragraph — dynamically shrink to protect the signature zone.
    template = design.get('body_template') or (
        'This is to certify that {name} has successfully completed '
        '{level_title} of the NAMETS Study Hub.'
    )
    score_text = ''
    if score is not None:
        try:
            score_text = f'{float(score):g}%'
        except (TypeError, ValueError):
            score_text = str(score)
    fill = {
        'name': name,
        'level': str(level),
        'level_title': level_title,
        'date': issued_text,
        'number': number,
        'score': score_text,
        'organisation': 'NAMETS',
    }
    try:
        body = template.format(**fill)
    except Exception:
        body = template
    body_width = min(580 if landscape else 450, W - 150)
    body_top = cursor - 2
    min_bottom = H * (0.285 if landscape else 0.30)
    chosen = None
    for fsize in (11.5, 11, 10.5, 10, 9.5, 9, 8.5, 8):
        style = ParagraphStyle(
            'cert-body', fontName='Times-Roman', fontSize=fsize,
            leading=fsize * 1.42, textColor=ink, alignment=TA_CENTER,
        )
        para = Paragraph(escape(body).replace('\n', '<br/>'), style)
        _w, h = para.wrap(body_width, 10000)
        if body_top - h >= min_bottom or fsize == 8:
            chosen = (para, h)
            break
    if chosen:
        para, h = chosen
        para.drawOn(c, cx - body_width / 2, body_top - h)
        cursor = body_top - h

    if design.get('show_number', True) and number:
        c.setFillColor(muted)
        c.setFont('Helvetica', 8.8)
        c.drawCentredString(cx, max(cursor - 16, min_bottom - 10),
                            f'Certificate No. {number}')

    # Signature blocks
    sig_line_y = 112 if landscape else 196
    sig_max_w = 174 if landscape else 190
    sig_max_h = 46 if landscape else 56
    columns = {'wakeel': W * 0.285, 'secretary_general': W * 0.715}
    titles = {
        'wakeel': design.get('wakeel_title') or 'Wakeel',
        'secretary_general': design.get('secretary_general_title') or 'Secretary General',
    }
    for role, x_center in columns.items():
        sig = signatories.get(role) or {}
        _draw_signature(c, sig.get('signature_png'), x_center, sig_line_y,
                        design, paper_hex, accent, gold, sig_max_w, sig_max_h)
        sig_name = str(sig.get('name') or '').strip() or 'Awaiting appointment'
        n_size = _fit_font(sig_name, 'Times-Bold', 12, 8.5, sig_max_w + 20)
        c.setFillColor(ink)
        c.setFont('Times-Bold', n_size)
        c.drawCentredString(x_center, sig_line_y - 17, sig_name)
        role_title = str(sig.get('title') or titles.get(role) or '').strip()
        c.setFillColor(muted)
        c.setFont('Helvetica', 9.2)
        c.drawCentredString(x_center, sig_line_y - 31, role_title)
        sig_date = _iso_date(sig.get('signed_at')) if sig.get('signed_at') else ''
        if sig_date:
            c.setFont('Helvetica', 7.2)
            c.drawCentredString(x_center, sig_line_y - 43, f'Signed {sig_date}')

    # Issued date centred under the signatures.
    c.setFillColor(muted)
    c.setFont('Helvetica', 8.6)
    c.drawCentredString(cx, sig_line_y - 22, f'Issued {issued_text}')

    # QR (left) and seal (right)
    qr_y = 62 if landscape else 84
    qr_size = 48 if landscape else 54
    if design.get('show_qr', True) and number:
        base_url = str(getattr(settings, 'PUBLIC_SITE_URL', '') or '').rstrip('/')
        payload = (
            f'NAMETS Study Hub Certificate\nNo: {number}\nName: {name}\n'
            f'Level: {level}\nIssued: {issued_text}'
            + (f'\nVerify: {base_url}/islam/studyhub#certificates' if base_url else '')
        )
        _draw_qr(c, payload, 50 if landscape else 44, qr_y, qr_size)
    if design.get('show_seal', True):
        seal_r = 27 if landscape else 30
        _draw_seal(c, W - (72 if landscape else 78),
                   92 if landscape else 118, seal_r, accent, gold)

    # Arabic line near the footer centre.
    arabic_line = _shape_arabic(design.get('arabic_line', ''))
    if arabic_line:
        c.setFillColor(_alpha_color(design.get('gold_color'), 0.9))
        c.setFont('Amiri', 12 if landscape else 13)
        c.drawCentredString(cx, (62 if landscape else 84), arabic_line)

    # Footer
    footer = str(design.get('footer_text') or '').strip()
    note = str(design.get('footer_note') or '').strip()
    if footer:
        f_size = _fit_font(footer, 'Helvetica-Bold', 8, 5.8, W - 90)
        c.setFillColor(accent)
        c.setFont('Helvetica-Bold', f_size)
        c.drawCentredString(cx, 38 if landscape else 58, footer)
    if note:
        n_size = _fit_font(note, 'Helvetica', 7.2, 5.2, W - 80)
        c.setFillColor(muted)
        c.setFont('Helvetica', n_size)
        c.drawCentredString(cx, 24 if landscape else 42, note)

    c.showPage()
    c.save()
    return buf.getvalue()


def render_certificate_preview_pdf(design, *, signatories=None, learner_name=None):
    """Render an administrator's (possibly unsaved) design with sample data."""
    from .certificates import (
        DEFAULT_DESIGN, LEVEL_NAMES, build_signatories_preview,
        validate_design, level_title,
    )
    cleaned, errors = validate_design({**DEFAULT_DESIGN, **(design or {})})
    if errors:
        from .certificates import DesignValidationError
        raise DesignValidationError(errors)
    from .certificates import localized_design
    cleaned = localized_design(cleaned, award=True)
    if signatories is None:
        signatories = build_signatories_preview()
    signatories = {role: dict(sig or {}) for role, sig in signatories.items()}
    # Reflect custom signatory titles from the design.
    for role in ('wakeel', 'secretary_general'):
        sig = dict(signatories.get(role) or {})
        sig['title'] = (cleaned['wakeel_title'] if role == 'wakeel'
                        else cleaned['secretary_general_title'])
        signatories[role] = sig
    from . import canvas as canvas_lib
    sample = canvas_lib.SAMPLE_TOKENS
    snapshot = {
        'version': 2 if cleaned.get('canvas') else 1,
        'design': cleaned,
        'number': 'NAMETS-AC-2026-SAMPLE',
        'issued_at': timezone.now().isoformat(),
        'learner': {
            'id': 0, 'name': learner_name or sample['name'],
            'email': sample['email'],
            'matric_number': sample['matric_number'],
            'department': sample['department'],
            'level': sample['level'],
            'kind': 'student', 'kind_label': 'Student member',
            'office': sample['office'], 'role_title': sample['role_title'],
        },
        'award': {
            'category': 'appreciation',
            'category_label': 'Appreciation',
            'title': cleaned.get('title') or sample['award_title'],
            'reason': sample['reason'],
            'group': 'executives',
            'group_label': sample['group_label'],
        },
        'level': 3,
        'level_title': level_title(3),
        'score': 92,
        'verify_url': sample['verify_url'],
        'sample': True,
        'signatories': signatories,
    }
    return render_certificate_pdf(None, snapshot=snapshot)


def render_certificate_preview_for_design(design=None, signatories=None):
    from .certificates import get_active_design
    return render_certificate_preview_pdf(design or get_active_design(),
                                          signatories=signatories)
