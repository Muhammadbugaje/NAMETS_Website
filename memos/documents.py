"""Memo PDF and DOCX rendering with NAMETS letterhead.

Published memos render from their frozen ``issue_snapshot``. Open memos
(draft, awaiting approval, returned, rejected, cancelled) render from live
data with a diagonal watermark and status banner so they cannot be mistaken
for issued documents.
"""

from __future__ import annotations

import base64
import io
from datetime import datetime
from pathlib import Path
from xml.sax.saxutils import escape

from django.conf import settings
from django.utils import timezone
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    Image as PdfImage, KeepTogether, Paragraph, SimpleDocTemplate, Spacer,
    Table, TableStyle,
)

ORG_NAME = 'NAMETS'
ORG_FULL = 'National Association of Muslim Engineering and Technology Students'
ORG_ADDRESS = 'Ahmadu Bello University, Zaria · Nigeria'
ACCENT = colors.HexColor('#0f5132')
GOLD = colors.HexColor('#b28a3f')
INK = colors.HexColor('#1c2621')
MUTED = colors.HexColor('#5d6d65')
LINE = colors.HexColor('#d7ded7')
AMBER_BG = colors.HexColor('#fdf1d8')
AMBER_INK = colors.HexColor('#7a4b00')
RED = colors.HexColor('#9f1f1f')

_FONTS = False


def _ensure_fonts():
    global _FONTS
    if _FONTS:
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
    _FONTS = True


def _shape_arabic(text):
    try:
        import arabic_reshaper
        from bidi.algorithm import get_display
        return get_display(arabic_reshaper.reshape(text))
    except Exception:
        return text


def _logo_bytes():
    path = Path(settings.BASE_DIR) / 'static' / 'images' / 'logo' / 'namets-mark.png'
    try:
        return path.read_bytes()
    except Exception:
        return None


def _pdf_logo_reader():
    raw = _logo_bytes()
    if not raw:
        return None
    try:
        img = Image.open(io.BytesIO(raw)).convert('RGBA')
    except Exception:
        return None
    bg = Image.new('RGB', img.size, (255, 255, 255)).convert('RGBA')
    composed = Image.alpha_composite(bg, img).convert('RGB')
    out = io.BytesIO()
    composed.save(out, format='PNG')
    out.seek(0)
    return ImageReader(out)


def _decode_png(b64):
    if not b64:
        return None
    text = str(b64).strip()
    if text.startswith('data:'):
        text = text.split(',', 1)[-1]
    try:
        return base64.b64decode(text)
    except Exception:
        return None


def _fmt_date(value):
    if not value:
        return ''
    if isinstance(value, datetime):
        dt = timezone.localtime(value) if value.tzinfo else value
        return dt.strftime('%-d %B %Y')
    text = str(value)
    try:
        dt = datetime.fromisoformat(text.replace('Z', '+00:00'))
        dt = timezone.localtime(dt) if dt.tzinfo else dt
        return dt.strftime('%-d %B %Y')
    except Exception:
        return text[:10]


def _fmt_datetime(value):
    if not value:
        return ''
    if isinstance(value, datetime):
        dt = timezone.localtime(value) if value.tzinfo else value
        return dt.strftime('%-d %B %Y · %H:%M')
    text = str(value)
    try:
        dt = datetime.fromisoformat(text.replace('Z', '+00:00'))
        dt = timezone.localtime(dt) if dt.tzinfo else dt
        return dt.strftime('%-d %B %Y · %H:%M')
    except Exception:
        return text[:16]


def _fmt_size(size):
    size = int(size or 0)
    if size < 1024:
        return f'{size} B'
    if size < 1024 * 1024:
        return f'{size / 1024:.0f} KB'
    return f'{size / (1024 * 1024):.1f} MB'


def _decision_line(sig):
    decision = sig.get('decision')
    if decision == 'approved':
        when = _fmt_date(sig.get('decided_at'))
        return f'Signed {when}' if when else 'Approved'
    if decision == 'returned':
        return 'Returned for revision' + (
            f' — {sig.get("note")}' if sig.get('note') else '')
    if decision == 'rejected':
        return 'Rejected' + (f' — {sig.get("note")}' if sig.get('note') else '')
    return 'Awaiting sign-off'


def _external_lines(ctx):
    lines = []
    for item in ctx.get('recipients', {}).get('external') or []:
        org = str(item.get('organisation') or '').strip()
        name = str(item.get('name') or '').strip()
        addr = str(item.get('address') or '').strip()
        email = str(item.get('email') or '').strip()
        if not org:
            continue
        extra = []
        if name:
            extra.append(name)
        if addr:
            extra.append(addr)
        if email:
            extra.append(email)
        lines.append(org + (f' ({"; ".join(extra)})' if extra else ''))
    return lines


# ---------------------------------------------------------------------------
# PDF
# ---------------------------------------------------------------------------
class _NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        self._saved_page_states = []
        super().__init__(*args, **kwargs)

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_footer(total)
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)

    def _draw_footer(self, total):
        ref = getattr(self, '_memo_reference', '')
        W, H = A4
        self.saveState()
        self.setStrokeColor(LINE)
        self.setLineWidth(0.6)
        self.line(54, H - 44, W - 54, H - 44)
        self.setFont('Helvetica', 7.3)
        self.setFillColor(MUTED)
        self.drawString(54, H - 57, f'NAMETS · {ref} · Confidential — intended recipient(s) only')
        self.drawRightString(W - 54, H - 57, f'Page {getattr(self, "_pageNumber", 1)} of {total}')
        self.restoreState()


def _draw_watermark(c, ctx):
    mark = ctx.get('watermark') or ''
    if not mark:
        return
    W, H = A4
    c.saveState()
    c.translate(W / 2, H / 2)
    c.rotate(38)
    c.setFillColor(colors.Color(0.55, 0.12, 0.12, alpha=0.10))
    c.setFont('Helvetica-Bold', 62)
    c.drawCentredString(0, -10, mark)
    c.setFont('Helvetica-Bold', 13)
    c.drawCentredString(0, -34, 'NOT YET ISSUED')
    c.restoreState()


def _draw_first_header(c, doc, ctx):
    _ensure_fonts()
    W, H = A4
    c.saveState()
    logo = _pdf_logo_reader()
    if logo is not None:
        c.drawImage(logo, 54, H - 88, width=34, height=34,
                    preserveAspectRatio=True, mask=None)
    c.setFillColor(ACCENT)
    c.setFont('Helvetica-Bold', 15)
    c.drawString(96, H - 64, ORG_NAME)
    c.setFillColor(MUTED)
    c.setFont('Helvetica', 7.6)
    c.drawString(96, H - 76, ORG_FULL)
    c.setFont('Helvetica', 7.2)
    c.drawString(96, H - 86, ORG_ADDRESS)
    c.setFillColor(GOLD)
    c.setFont('Helvetica-Bold', 10.5)
    c.drawRightString(W - 54, H - 64, 'MEMORANDUM')
    c.setFillColor(MUTED)
    c.setFont('Helvetica', 8.2)
    c.drawRightString(W - 54, H - 78, str(ctx.get('reference') or ''))
    # Arabic masthead line (optional, small)
    arabic = _shape_arabic('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')
    if arabic:
        try:
            c.setFillColor(GOLD)
            c.setFont('Amiri', 10.5)
            c.drawCentredString(W / 2, H - 76, arabic)
        except Exception:
            pass
    c.setStrokeColor(ACCENT)
    c.setLineWidth(1.4)
    c.line(54, H - 96, W - 54, H - 96)
    c.setStrokeColor(GOLD)
    c.setLineWidth(0.6)
    c.line(54, H - 99, W - 54, H - 99)
    c.restoreState()
    _draw_watermark(c, ctx)


def _draw_later_header(c, doc, ctx):
    W, H = A4
    c.saveState()
    c.setFillColor(ACCENT)
    c.setFont('Helvetica-Bold', 9.5)
    c.drawString(54, H - 40, f'{ORG_NAME} · MEMORANDUM')
    c.setFillColor(MUTED)
    c.setFont('Helvetica', 8)
    c.drawRightString(W - 54, H - 40, str(ctx.get('reference') or ''))
    c.setStrokeColor(LINE)
    c.setLineWidth(0.6)
    c.line(54, H - 47, W - 54, H - 47)
    c.restoreState()
    _draw_watermark(c, ctx)


def _paragraph(text, *, font='Times-Roman', size=10.5, leading=15.5,
               color=INK, alignment=TA_LEFT, space_after=6, space_before=0):
    style = ParagraphStyle(
        'memo-p', fontName=font, fontSize=size, leading=leading,
        textColor=color, alignment=alignment, spaceAfter=space_after,
        spaceBefore=space_before,
    )
    return Paragraph(escape(text or '').replace('\n', '<br/>'), style)


def _signature_flowables(sig, width):
    """Return list of flowables for one signatory cell."""
    out = []
    png = _decode_png(sig.get('signature_png'))
    if png:
        try:
            img = Image.open(io.BytesIO(png)).convert('RGBA')
            bg = Image.new('RGB', img.size, (255, 255, 255)).convert('RGBA')
            composed = Image.alpha_composite(bg, img).convert('RGB')
            buf = io.BytesIO()
            composed.save(buf, format='PNG')
            buf.seek(0)
            iw, ih = composed.size
            max_w = min(width - 8, 150)
            max_h = 46
            scale = min(max_w / max(1, iw), max_h / max(1, ih))
            w, h = iw * scale, ih * scale
            out.append(PdfImage(ImageReader(buf), width=w, height=h))
        except Exception:
            pass
    else:
        out.append(Spacer(1, 34))
    # Signature rule
    rule = Table([['']], colWidths=[min(width - 6, 168)], rowHeights=[1])
    rule.setStyle(TableStyle([('LINEBELOW', (0, 0), (-1, -1), 0.8, ACCENT)]))
    out.append(rule)
    out.append(Spacer(1, 4))
    name = str(sig.get('name') or '').strip() or 'Awaiting appointment'
    out.append(_paragraph(name, font='Times-Bold', size=10.5, leading=13,
                          color=INK, space_after=1))
    title = str(sig.get('approver_title') or sig.get('role_title') or '').strip()
    if title:
        out.append(_paragraph(title, font='Helvetica-Bold', size=8.2, leading=11,
                              color=ACCENT, space_after=1))
    out.append(_paragraph(_decision_line(sig), font='Helvetica', size=7.8,
                          leading=10.5, color=MUTED, space_after=0))
    if sig.get('decision') == 'approved':
        signed_at = _fmt_datetime(sig.get('decided_at'))
        if signed_at:
            out.append(_paragraph(signed_at, font='Helvetica', size=7.2,
                                  leading=10, color=MUTED, space_after=0))
    return out


def memo_pdf_bytes(ctx):
    """Return PDF bytes for a memo context."""
    _ensure_fonts()
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        leftMargin=54, rightMargin=54, topMargin=66, bottomMargin=58,
        title=f"Memo {ctx.get('reference', '')} — {ctx.get('subject', '')}",
        author=ORG_NAME, subject=str(ctx.get('subject') or ''),
    )
    W = A4[0] - 108
    story = []
    status = ctx.get('status')
    if status != 'published':
        banner = Table([[_paragraph(
            f"{ctx.get('status_label') or status} — this memo is not yet issued.",
            font='Helvetica-Bold', size=8.6, leading=11, color=AMBER_INK,
            alignment=TA_CENTER, space_after=0,
        )]], colWidths=[W])
        banner.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), AMBER_BG),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#e0b866')),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        story.append(banner)
        story.append(Spacer(1, 12))

    title_style = ParagraphStyle(
        'memo-title', fontName='Times-Bold', fontSize=22, leading=26,
        textColor=ACCENT, alignment=TA_CENTER, spaceAfter=4,
    )
    story.append(Paragraph('MEMORANDUM', title_style))
    kind_label = ctx.get('kind_label') or 'Memo'
    sub = f"{kind_label} · {ctx.get('priority_label') or 'Normal'} priority"
    story.append(_paragraph(sub, font='Helvetica', size=8.6, leading=11,
                            color=MUTED, alignment=TA_CENTER, space_after=14))

    label_style = ParagraphStyle(
        'meta-label', fontName='Helvetica-Bold', fontSize=7.8, leading=11,
        textColor=MUTED,
    )
    value_style = ParagraphStyle(
        'meta-value', fontName='Helvetica', fontSize=9.4, leading=12.6,
        textColor=INK,
    )
    subject_style = ParagraphStyle(
        'meta-subject', fontName='Times-Bold', fontSize=11.2, leading=14,
        textColor=INK,
    )
    sender = ctx.get('sender') or {}
    sender_line = (sender.get('name') or '')
    if sender.get('title'):
        sender_line += f"\n{sender['title']}"
    if ctx.get('kind') == 'external':
        ext_lines = _external_lines(ctx)
        to_line = '\n'.join(ext_lines) if ext_lines else (ctx.get('recipients', {}).get('label') or 'External recipient')
    else:
        to_line = ctx.get('recipients', {}).get('label') or '—'
    meta_rows = [
        [Paragraph('REFERENCE', label_style),
         Paragraph(escape(str(ctx.get('reference') or '—')), value_style)],
        [Paragraph('DATE', label_style),
         Paragraph(escape(_fmt_date(ctx.get('date'))), value_style)],
        [Paragraph('FROM', label_style),
         Paragraph(escape(sender_line).replace('\n', '<br/>'), value_style)],
        [Paragraph('TO', label_style),
         Paragraph(escape(to_line).replace('\n', '<br/>'), value_style)],
        [Paragraph('SUBJECT', label_style),
         Paragraph(escape(str(ctx.get('subject') or '')), subject_style)],
    ]
    attachments = ctx.get('attachments') or []
    if attachments:
        names = ', '.join(f"{a.get('filename', 'file')} ({_fmt_size(a.get('size'))})"
                          for a in attachments)
        meta_rows.append([Paragraph('ATTACHMENTS', label_style),
                          Paragraph(escape(names), value_style)])
    meta = Table(meta_rows, colWidths=[76, W - 76])
    meta.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LINEBELOW', (0, 0), (-1, -2), 0.4, LINE),
        ('BOX', (0, 0), (-1, -1), 0.6, LINE),
        ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#f5f8f5')),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(meta)
    story.append(Spacer(1, 16))

    body = str(ctx.get('body') or '').strip()
    blocks = [b.strip() for b in body.split('\n\n') if b.strip()]
    if not blocks and body:
        blocks = [body]
    for block in blocks:
        lines = block.split('\n')
        html_lines = []
        for line in lines:
            stripped = line.strip()
            if stripped.startswith(('- ', '• ', '* ')):
                html_lines.append('•&nbsp;&nbsp;' + escape(stripped[2:].strip()))
            else:
                html_lines.append(escape(line))
        story.append(Paragraph('<br/>'.join(html_lines), ParagraphStyle(
            'memo-body', fontName='Times-Roman', fontSize=10.8, leading=16,
            textColor=INK, spaceAfter=10, alignment=TA_LEFT,
        )))
    if not blocks:
        story.append(_paragraph('(No body text)', font='Helvetica-Oblique', size=9,
                                color=MUTED))

    if attachments:
        story.append(Spacer(1, 6))
        story.append(_paragraph('Attachments', font='Helvetica-Bold', size=9,
                                color=ACCENT, space_after=3))
        for i, att in enumerate(attachments, 1):
            story.append(_paragraph(
                f"{i}. {att.get('filename', 'file')} ({_fmt_size(att.get('size'))})",
                font='Helvetica', size=8.8, leading=12, color=INK, space_after=2))

    signatories = ctx.get('signatories') or []
    if signatories:
        story.append(Spacer(1, 24))
        sig_title = 'Sign-off' if len(signatories) > 1 else 'Approval'
        story.append(_paragraph(sig_title, font='Helvetica-Bold', size=8,
                                color=MUTED, space_after=8))
        cells = []
        col_w = (W - 20 * (len(signatories) - 1)) / max(1, len(signatories))
        for sig in signatories:
            cells.append(_signature_flowables(sig, col_w - 12))
        # Normalise each cell to a single flowable list
        cell_data = [[cell] for cell in cells]
        rows = []
        max_len = max(len(c) for c in cells) if cells else 0
        for idx in range(max_len):
            row = []
            for c in cells:
                row.append(c[idx] if idx < len(c) else '')
            rows.append(row)
        sig_table = Table(rows, colWidths=[min(col_w, 210)] * len(signatories),
                          hAlign='LEFT')
        sig_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'BOTTOM'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 20),
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))
        story.append(sig_table)

    story.append(Spacer(1, 18))
    story.append(_paragraph(
        'This memorandum is issued by the National Association of Muslim '
        'Engineering and Technology Students (NAMETS). Internal and external '
        'memos are recorded in the NAMETS governance archive.',
        font='Helvetica-Oblique', size=7.6, leading=10.5, color=MUTED,
        space_after=0,
    ))

    ref = str(ctx.get('reference') or '')

    def make_canvas(*args, **kwargs):
        c = _NumberedCanvas(*args, **kwargs)
        c._memo_reference = ref
        return c

    doc.build(story, onFirstPage=lambda c, d: _draw_first_header(c, d, ctx),
              onLaterPages=lambda c, d: _draw_later_header(c, d, ctx),
              canvasmaker=make_canvas)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# DOCX
# ---------------------------------------------------------------------------
def _docx_bottom_border(paragraph, color='0F5132', size='12'):
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single')
    bottom.set(qn('w:sz'), size)
    bottom.set(qn('w:space'), '4')
    bottom.set(qn('w:color'), color)
    p_bdr.append(bottom)
    p_pr.append(p_bdr)


def _docx_shade(paragraph, fill='FDF1D8'):
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    p_pr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), fill)
    p_pr.append(shd)


def _docx_page_field(paragraph):
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    run = paragraph.add_run()
    fld_begin = OxmlElement('w:fldChar')
    fld_begin.set(qn('w:fldCharType'), 'begin')
    instr = OxmlElement('w:instrText')
    instr.set(qn('xml:space'), 'preserve')
    instr.text = ' PAGE '
    fld_end = OxmlElement('w:fldChar')
    fld_end.set(qn('w:fldCharType'), 'end')
    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_end)


def memo_docx_bytes(ctx):
    from docx import Document
    from docx.enum.section import WD_SECTION
    from docx.enum.table import WD_TABLE_ALIGNMENT
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Inches, Pt, RGBColor

    def rgb(hexstr):
        return RGBColor.from_string(hexstr.replace('#', '').upper())

    doc = Document()
    section = doc.sections[0]
    section.page_width = Inches(8.27)
    section.page_height = Inches(11.69)
    section.top_margin = Inches(0.72)
    section.bottom_margin = Inches(0.72)
    section.left_margin = Inches(0.78)
    section.right_margin = Inches(0.78)

    normal = doc.styles['Normal']
    normal.font.name = 'Calibri'
    normal.font.size = Pt(10.5)
    normal.paragraph_format.space_after = Pt(5)
    normal.paragraph_format.line_spacing = 1.12

    # Letterhead table
    header = doc.add_table(rows=1, cols=2)
    header.alignment = WD_TABLE_ALIGNMENT.CENTER
    header.autofit = False
    left, right = header.rows[0].cells
    left.width = Inches(4.6)
    right.width = Inches(2.1)
    lp = left.paragraphs[0]
    logo = _logo_bytes()
    if logo:
        try:
            run = lp.add_run()
            run.add_picture(io.BytesIO(logo), width=Inches(0.42))
            lp.add_run('  ')
        except Exception:
            pass
    r = lp.add_run(ORG_NAME)
    r.bold = True
    r.font.size = Pt(15)
    r.font.color.rgb = rgb('0F5132')
    p2 = left.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    r = p2.add_run(ORG_FULL)
    r.font.size = Pt(7.6)
    r.font.color.rgb = rgb('5D6D65')
    p3 = left.add_paragraph()
    p3.paragraph_format.space_after = Pt(0)
    r = p3.add_run(ORG_ADDRESS)
    r.font.size = Pt(7)
    r.font.color.rgb = rgb('5D6D65')
    rp = right.paragraphs[0]
    rp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = rp.add_run('MEMORANDUM')
    r.bold = True
    r.font.size = Pt(10.5)
    r.font.color.rgb = rgb('B28A3F')
    rp2 = right.add_paragraph()
    rp2.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = rp2.add_run(str(ctx.get('reference') or ''))
    r.font.size = Pt(8.2)
    r.font.color.rgb = rgb('5D6D65')
    rule = doc.add_paragraph()
    rule.paragraph_format.space_before = Pt(2)
    rule.paragraph_format.space_after = Pt(10)
    _docx_bottom_border(rule, '0F5132', '12')

    status = ctx.get('status')
    if status != 'published':
        banner = doc.add_paragraph()
        banner.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _docx_shade(banner, 'FDF1D8')
        run = banner.add_run(f"{ctx.get('status_label') or status} — this memo is not yet issued.")
        run.bold = True
        run.font.size = Pt(8.8)
        run.font.color.rgb = rgb('7A4B00')

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.space_before = Pt(6)
    title.paragraph_format.space_after = Pt(2)
    run = title.add_run('MEMORANDUM')
    run.bold = True
    run.font.size = Pt(22)
    run.font.name = 'Georgia'
    run.font.color.rgb = rgb('0F5132')
    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub.paragraph_format.space_after = Pt(12)
    run = sub.add_run(f"{ctx.get('kind_label') or 'Memo'} · {ctx.get('priority_label') or 'Normal'} priority")
    run.font.size = Pt(8.6)
    run.font.color.rgb = rgb('5D6D65')

    sender = ctx.get('sender') or {}
    if ctx.get('kind') == 'external':
        ext_lines = _external_lines(ctx)
        to_line = '\n'.join(ext_lines) if ext_lines else (
            ctx.get('recipients', {}).get('label') or 'External recipient')
    else:
        to_line = ctx.get('recipients', {}).get('label') or '—'
    sender_line = sender.get('name') or ''
    if sender.get('title'):
        sender_line += f"\n{sender['title']}"
    meta_rows = [
        ('REFERENCE', str(ctx.get('reference') or '—'), False),
        ('DATE', _fmt_date(ctx.get('date')), False),
        ('FROM', sender_line, False),
        ('TO', to_line, False),
        ('SUBJECT', str(ctx.get('subject') or ''), True),
    ]
    attachments = ctx.get('attachments') or []
    if attachments:
        meta_rows.append((
            'ATTACHMENTS',
            ', '.join(f"{a.get('filename', 'file')} ({_fmt_size(a.get('size'))})"
                      for a in attachments),
            False,
        ))
    # Light shaded meta table
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    def shade_cell(cell, fill='F5F8F5'):
        tc_pr = cell._tc.get_or_add_tcPr()
        shd = OxmlElement('w:shd')
        shd.set(qn('w:val'), 'clear')
        shd.set(qn('w:color'), 'auto')
        shd.set(qn('w:fill'), fill)
        tc_pr.append(shd)

    meta = doc.add_table(rows=len(meta_rows), cols=2)
    meta.autofit = False
    for i, (label, value, emphasize) in enumerate(meta_rows):
        c0, c1 = meta.rows[i].cells
        c0.width = Inches(1.15)
        c1.width = Inches(5.5)
        shade_cell(c0)
        p = c0.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(label)
        r.bold = True
        r.font.size = Pt(7.8)
        r.font.color.rgb = rgb('5D6D65')
        p = c1.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        lines = value.split('\n')
        for j, line in enumerate(lines):
            if j:
                p.add_run().add_break()
            r = p.add_run(line)
            r.font.size = Pt(11 if emphasize else 9.6)
            if emphasize:
                r.bold = True
        # bottom border on row cells
        for cell in (c0, c1):
            for para in cell.paragraphs:
                _docx_bottom_border(para, 'D7DED7', '4')
    doc.add_paragraph().paragraph_format.space_after = Pt(6)

    body = str(ctx.get('body') or '').strip()
    blocks = [b.strip() for b in body.split('\n\n') if b.strip()]
    if not blocks and body:
        blocks = [body]
    for block in blocks:
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)
        p.paragraph_format.line_spacing = 1.18
        for j, line in enumerate(block.split('\n')):
            if j:
                p.add_run().add_break()
            stripped = line.strip()
            if stripped.startswith(('- ', '• ', '* ')):
                stripped = '•  ' + stripped[2:].strip()
            run = p.add_run(stripped)
            run.font.size = Pt(10.8)
            run.font.name = 'Georgia' if stripped else 'Calibri'
    if not blocks:
        p = doc.add_paragraph('(No body text)')
        p.runs[0].italic = True

    if attachments:
        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(6)
        h.paragraph_format.space_after = Pt(3)
        r = h.add_run('Attachments')
        r.bold = True
        r.font.size = Pt(9)
        r.font.color.rgb = rgb('0F5132')
        for i, att in enumerate(attachments, 1):
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(2)
            r = p.add_run(f"{i}. {att.get('filename', 'file')} ({_fmt_size(att.get('size'))})")
            r.font.size = Pt(8.8)

    signatories = ctx.get('signatories') or []
    if signatories:
        sp = doc.add_paragraph()
        sp.paragraph_format.space_before = Pt(16)
        sp.paragraph_format.space_after = Pt(6)
        r = sp.add_run('Sign-off' if len(signatories) > 1 else 'Approval')
        r.bold = True
        r.font.size = Pt(8)
        r.font.color.rgb = rgb('5D6D65')
        sig_table = doc.add_table(rows=1, cols=len(signatories))
        sig_table.autofit = True
        for idx, sig in enumerate(signatories):
            cell = sig_table.rows[0].cells[idx]
            cell.width = Inches(5.5 / max(1, len(signatories)))
            png = _decode_png(sig.get('signature_png'))
            if png:
                try:
                    cp = cell.paragraphs[0]
                    cp.add_run().add_picture(io.BytesIO(png), width=Inches(1.45))
                except Exception:
                    pass
            line_p = cell.add_paragraph()
            line_p.paragraph_format.space_before = Pt(2)
            line_p.paragraph_format.space_after = Pt(2)
            _docx_bottom_border(line_p, '0F5132', '8')
            np = cell.add_paragraph()
            np.paragraph_format.space_after = Pt(1)
            r = np.add_run(str(sig.get('name') or '').strip() or 'Awaiting appointment')
            r.bold = True
            r.font.size = Pt(10.5)
            tp = cell.add_paragraph()
            tp.paragraph_format.space_after = Pt(1)
            r = tp.add_run(str(sig.get('approver_title') or sig.get('role_title') or ''))
            r.bold = True
            r.font.size = Pt(8.2)
            r.font.color.rgb = rgb('0F5132')
            dp = cell.add_paragraph()
            dp.paragraph_format.space_after = Pt(0)
            r = dp.add_run(_decision_line(sig))
            r.font.size = Pt(7.8)
            r.font.color.rgb = rgb('5D6D65')
            if sig.get('decision') == 'approved' and sig.get('decided_at'):
                ap = cell.add_paragraph()
                ap.paragraph_format.space_after = Pt(0)
                r = ap.add_run(_fmt_datetime(sig.get('decided_at')))
                r.font.size = Pt(7.2)
                r.font.color.rgb = rgb('5D6D65')

    note = doc.add_paragraph()
    note.paragraph_format.space_before = Pt(16)
    run = note.add_run(
        'This memorandum is issued by the National Association of Muslim '
        'Engineering and Technology Students (NAMETS). Internal and external '
        'memos are recorded in the NAMETS governance archive.'
    )
    run.italic = True
    run.font.size = Pt(7.6)
    run.font.color.rgb = rgb('5D6D65')

    # Footer
    footer = section.footer
    fp = footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r = fp.add_run(
        f"NAMETS · {ctx.get('reference') or ''} · Confidential — intended recipient(s) only    Page ")
    r.font.size = Pt(7.3)
    r.font.color.rgb = rgb('5D6D65')
    _docx_page_field(fp)
    for run in fp.runs:
        run.font.size = Pt(7.3)
        run.font.color.rgb = rgb('5D6D65')

    out = io.BytesIO()
    doc.save(out)
    return out.getvalue()
