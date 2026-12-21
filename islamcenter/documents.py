"""Printable Study Hub certificate renderer (ReportLab, vector PDF).

The renderer only reads the immutable context built by
``islamcenter.certificates.certificate_context``: an issued certificate
always embeds its frozen design, signatory names and signature PNGs.
"""

from __future__ import annotations

import base64
import io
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
    for name, filename in (('Amiri', 'Amiri-Regular.ttf'),
                           ('Amiri-Bold', 'Amiri-Bold.ttf')):
        path = base / filename
        if name not in registered and path.exists():
            try:
                pdfmetrics.registerFont(TTFont(name, str(path)))
            except Exception:
                pass
    _FONTS_READY = True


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


def _prepared_reader(png_bytes, paper_hex, opacity=1.0):  # noqa: F811
    if not png_bytes:
        return None
    try:
        img = Image.open(io.BytesIO(png_bytes)).convert('RGBA')
    except Exception:
        return None
    bg = Image.new('RGB', img.size, _paper_rgb(paper_hex)).convert('RGBA')
    if opacity < 1.0:
        alpha = img.getchannel('A').point(lambda p: int(p * opacity))
        img.putalpha(alpha)
    composed = Image.alpha_composite(bg, img).convert('RGB')
    out = io.BytesIO()
    composed.save(out, format='PNG')
    out.seek(0)
    return ImageReader(out)


def _logo_bytes():
    base = Path(settings.BASE_DIR) / 'static' / 'images'
    for rel in (('logo', 'namets-mark.png'),
                ('Namets-removebg.png',),
                ('Namets.jpg',)):
        path = base.joinpath(*rel)
        try:
            if path.exists():
                return path.read_bytes()
        except Exception:
            continue
    return None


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


def _draw_border(c, W, H, design):
    paper = design.get('paper_color', '#fbf7ec')
    accent = _color(design.get('accent_color'), '#0f5132')
    gold = _color(design.get('gold_color'), '#b28a3f')
    style = design.get('border_style', 'ornate')
    margin = 24 if W > H else 28
    c.setFillColor(_color(paper))
    c.rect(0, 0, W, H, stroke=0, fill=1)

    if style == 'minimal':
        c.setStrokeColor(gold)
        c.setLineWidth(1.2)
        c.rect(margin, margin, W - 2 * margin, H - 2 * margin)
        return

    c.setStrokeColor(accent)
    c.setLineWidth(3.2)
    c.rect(margin, margin, W - 2 * margin, H - 2 * margin)
    c.setStrokeColor(gold)
    c.setLineWidth(1.1)
    c.rect(margin + 7, margin + 7, W - 2 * margin - 14, H - 2 * margin - 14)

    if style in ('ornate', 'double'):
        c.setLineWidth(0.5)
        c.rect(margin + 13, margin + 13, W - 2 * margin - 26, H - 2 * margin - 26)

    if style == 'geometric':
        inner = margin + 18
        step = 24
        x = inner
        while x <= W - inner:
            _diamond(c, x, margin + 15, 2.6, fill=gold)
            _diamond(c, x, H - margin - 15, 2.6, fill=gold)
            x += step
        y = inner
        while y <= H - inner:
            _diamond(c, margin + 15, y, 2.6, fill=gold)
            _diamond(c, W - margin - 15, y, 2.6, fill=gold)
            y += step

    if style == 'ornate':
        # Corner arabesque motifs and top/bottom centre medallions.
        c.setStrokeColor(gold)
        c.setLineWidth(0.9)
        for cx, cy in ((margin + 22, margin + 22),
                       (W - margin - 22, margin + 22),
                       (margin + 22, H - margin - 22),
                       (W - margin - 22, H - margin - 22)):
            _diamond(c, cx, cy, 7, stroke=gold, lw=1.0)
            _diamond(c, cx, cy, 2.4, fill=accent)
        inner = margin + 13
        for x0, x1 in ((inner + 26, inner + 86),
                       (W - inner - 86, W - inner - 26)):
            c.line(x0, inner + 9, x1, inner + 9)
            c.line(x0, H - inner - 9, x1, H - inner - 9)
        _diamond(c, W / 2, H - margin - 15, 5, fill=gold)
        _diamond(c, W / 2, margin + 15, 5, fill=gold)
        c.line(W / 2 - 54, H - margin - 15, W / 2 - 12, H - margin - 15)
        c.line(W / 2 + 12, H - margin - 15, W / 2 + 54, H - margin - 15)
        c.line(W / 2 - 54, margin + 15, W / 2 - 12, margin + 15)
        c.line(W / 2 + 12, margin + 15, W / 2 + 54, margin + 15)
    elif style == 'double':
        c.setStrokeColor(gold)
        c.setLineWidth(0.7)
        inner = margin + 18
        c.rect(inner, inner, W - 2 * inner, H - 2 * inner)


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


def _draw_seal(c, cx, cy, r, accent, gold):
    c.saveState()
    c.setStrokeColor(gold)
    c.setLineWidth(2.2)
    c.circle(cx, cy, r, stroke=1, fill=0)
    c.setLineWidth(0.8)
    c.circle(cx, cy, r - 4.5, stroke=1, fill=0)
    c.setFillColor(accent)
    c.circle(cx, cy, r - 8.5, stroke=0, fill=1)
    c.setFillColor(gold)
    # Small five-point star.
    import math
    star_r, star_r2 = r * 0.34, r * 0.15
    p = c.beginPath()
    for i in range(10):
        ang = math.pi / 2 + i * math.pi / 5
        rr = star_r if i % 2 == 0 else star_r2
        x = cx + math.cos(ang) * rr
        y = cy + 3 + math.sin(ang) * rr
        if i == 0:
            p.moveTo(x, y)
        else:
            p.lineTo(x, y)
    p.close()
    c.drawPath(p, stroke=0, fill=1)
    c.setFillColor(white)
    c.setFont('Helvetica-Bold', max(4.2, r * 0.15))
    c.drawCentredString(cx, cy - r * 0.34, 'NAMETS')
    c.setFont('Helvetica', max(3.6, r * 0.115))
    c.drawCentredString(cx, cy - r * 0.53, 'VERIFIED')
    c.restoreState()


def _draw_signature(c, png_b64, cx, line_y, design, paper_hex, accent, gold,
                    max_w, max_h):
    c.setStrokeColor(accent)
    c.setLineWidth(1.0)
    if design.get('signature_style') == 'underline':
        c.setStrokeColor(gold)
        c.setLineWidth(1.6)
    c.line(cx - max_w / 2, line_y, cx + max_w / 2, line_y)
    png = _decode_b64_image(png_b64)
    reader = _prepared_reader(png, paper_hex) if png else None
    if reader is not None:
        try:
            img = Image.open(io.BytesIO(png))
            iw, ih = img.size
            scale = min(max_w / max(1, iw), max_h / max(1, ih))
            dw, dh = iw * scale, ih * scale
            c.drawImage(reader, cx - dw / 2, line_y + 6, width=dw, height=dh,
                        preserveAspectRatio=True, mask=None)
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
        return 'Times-BoldItalic' if italic else 'Times-Bold'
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
    is_arabic = str(layer.get('font') or '').lower() == 'arabic'
    color = _canvas_layer_color(layer, 'color', '#17352b')
    font_name = _canvas_font_name(layer)
    size = max(4.0, float(layer.get('size') or 20) * sx)
    align = str(layer.get('align') or 'center').lower()
    line_height = max(0.8, float(layer.get('line_height') or 1.25))
    text = str(text or '')
    if layer.get('uppercase'):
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
                c.drawCentredString(0, y, lines[0])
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
    if asset in ('logo', 'mark', 'watermark'):
        return _logo_bytes()
    if asset == 'seal':
        base = Path(settings.BASE_DIR) / 'static' / 'images'
        for cand in (base / 'logo' / 'namets-seal.png', base / 'logo' / 'namets-mark.png'):
            try:
                if cand.exists():
                    return cand.read_bytes()
            except Exception:
                continue
        return _logo_bytes()
    src = layer.get('src')
    if src:
        return _decode_b64_image(src)
    return None


def _draw_canvas_text_layer(c, layer, text, bw, bh, sx, sy, opacity):
    _draw_canvas_text(c, layer, text, bw, bh, sx, sy, opacity)


def _draw_canvas_layers(c, W, H, design, ctx):
    from . import canvas as canvas_lib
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
                if str(layer.get('asset') or '').lower() == 'watermark' and effective_opacity >= 0.99:
                    effective_opacity = 0.10
                reader = _prepared_reader(raw, paper_hex, opacity=effective_opacity)
                if reader is not None:
                    fit = str(layer.get('fit') or 'contain').lower()
                    if fit == 'fill':
                        c.drawImage(reader, -bw / 2, -bh / 2, width=bw, height=bh,
                                    preserveAspectRatio=False, mask=None)
                    else:
                        c.drawImage(reader, -bw / 2, -bh / 2, width=bw, height=bh,
                                    preserveAspectRatio=True, anchor='c', mask=None)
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
                reader = _prepared_reader(png, paper_hex, opacity=opacity)
                if reader is not None:
                    try:
                        img = Image.open(io.BytesIO(png))
                        iw, ih = img.size
                        max_w = line_w * 0.86
                        max_h = max(8.0, bh * 0.58)
                        scale = min(max_w / max(1, iw), max_h / max(1, ih))
                        dw, dh = max(4, iw * scale), max(4, ih * scale)
                        c.drawImage(reader, -dw / 2, line_y + 4 * sy,
                                    width=dw, height=dh, preserveAspectRatio=True, mask=None)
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
            color = _alpha_color(layer.get('color') or design.get('accent_color') or '#0f5132', opacity)
            ring_color = _alpha_color(layer.get('ring_color') or design.get('gold_color') or '#b28a3f', opacity)
            r = min(bw, bh) / 2
            c.setStrokeColor(ring_color)
            c.setLineWidth(max(1.0, 2.0 * sx))
            c.circle(0, 0, r, stroke=1, fill=0)
            c.setLineWidth(max(0.5, 0.8 * sx))
            c.circle(0, 0, r * 0.88, stroke=1, fill=0)
            c.setFillColor(color)
            c.circle(0, 0, r * 0.74, stroke=0, fill=1)
            c.setFillColor(ring_color)
            import math as _math
            star_r, star_r2 = r * 0.30, r * 0.13
            p = c.beginPath()
            for i in range(10):
                ang = _math.pi / 2 + i * _math.pi / 5
                rr = star_r if i % 2 == 0 else star_r2
                px = _math.cos(ang) * rr
                py = 4 * sy + _math.sin(ang) * rr
                if i == 0:
                    p.moveTo(px, py)
                else:
                    p.lineTo(px, py)
            p.close()
            c.drawPath(p, stroke=0, fill=1)
            seal_text = str(layer.get('text') or 'NAMETS').upper()
            c.setFillColor(white)
            ssize = max(4.0, min(r * 0.34, (r * 1.35) / max(1, len(seal_text))))
            c.setFont('Helvetica-Bold', ssize)
            c.drawCentredString(0, -r * 0.40, seal_text)
            sub = str(layer.get('subtext') or 'OFFICIAL SEAL').upper()
            c.setFont('Helvetica', max(3.4, min(ssize * 0.72, (r * 1.35) / max(1, len(sub)))))
            c.drawCentredString(0, -r * 0.62, sub)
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
                        preserveAspectRatio=True, mask=None)

    top = H - (48 if landscape else 62)
    cursor = top
    if logo_png and logo_pos == 'top-center':
        lsize = 38 if landscape else 44
        reader = _prepared_reader(logo_png, paper_hex)
        if reader is not None:
            c.drawImage(reader, cx - lsize / 2, top - lsize, width=lsize,
                        height=lsize, preserveAspectRatio=True, mask=None)
        cursor = top - lsize - 4
    elif logo_png and logo_pos == 'top-left':
        lsize = 36 if landscape else 42
        reader = _prepared_reader(logo_png, paper_hex)
        if reader is not None:
            c.drawImage(reader, 48, top - lsize, width=lsize, height=lsize,
                        preserveAspectRatio=True, mask=None)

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
    if signatories is None:
        signatories = build_signatories_preview()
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
