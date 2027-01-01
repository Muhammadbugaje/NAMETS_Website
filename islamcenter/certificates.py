"""Study Hub certificate workflow — request, dual sign-off, design, snapshots.

Lifecycle (replaces the old auto-issued certificate):

1. Passing a level exam creates a **pending** ``Certificate`` row. Nothing is
   downloadable yet.
2. The learner requests the certificate from the Study Hub. Only requested
   certificates enter the Exco review queue.
3. The Wakeel and the Secretary General each approve. Sign-off requires an
   active Exco profile signature; a base64 PNG snapshot is captured on each
   ``CertificateApproval`` row.
4. When both offices have approved the certificate is marked ``approved`` and
   issued: the active design, signatory names/titles and signature PNGs are
   frozen into ``Certificate.design_snapshot``. Only then can the owner
   download or print the PDF.
"""

from __future__ import annotations

import base64
import hashlib
import re
import secrets
from datetime import date

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from .models import (
    Certificate, CertificateApproval, CertificateCanvasDesign, CertificateDesign,
    CertificateReview, IslamAuditLog, IslamQuizAttempt, TajweedExam,
)
from . import canvas as canvas_lib

User = get_user_model()

LEVEL_NAMES = {
    1: 'Foundations',
    2: 'Beliefs',
    3: 'Worship & Daily Life',
    4: 'The Qur’an',
    5: 'The Prophets',
    6: 'History & Civilization',
}
# The tajweed course gives the same kind of certificate as a level, signed by
# the same two offices. It is stored as study level 7.
TAJWEED_LEVEL = 7
LEVEL_NAMES[TAJWEED_LEVEL] = 'Tajweed'

ROLE_WAKEEL = 'wakeel'
ROLE_SECRETARY_GENERAL = 'secretary_general'
ROLE_ORDER = [ROLE_WAKEEL, ROLE_SECRETARY_GENERAL]
ROLE_TITLES = {
    ROLE_WAKEEL: 'Wakeel',
    ROLE_SECRETARY_GENERAL: 'Secretary General',
}
ROLE_OFFICES = {
    ROLE_WAKEEL: 'Wakeel',
    ROLE_SECRETARY_GENERAL: 'Secretary General',
}
OFFICE_ROLES = {
    'wakeel': ROLE_WAKEEL,
    'secretary general': ROLE_SECRETARY_GENERAL,
    'secretary_general': ROLE_SECRETARY_GENERAL,
}

# ---------------------------------------------------------------------------
# Design schema / defaults
# ---------------------------------------------------------------------------
LANGUAGES = {
    'en': 'English',
    'ar': 'العربية · Arabic',
    'fr': 'Français · French',
    'ha': 'Hausa',
    'yo': 'Yorùbá',
    'ig': 'Igbo',
}
# Built-in label translations applied when a design's language is switched.
# Designers can override any of them through the studio (stored in config).
DESIGN_TRANSLATIONS = {
    'ar': {
        'title': 'شهادة تقدير',
        'subtitle': 'مركز نمتس التعليمي',
        'certifies_label': 'يشهد هذا بأن',
        'presented_label': 'قد أتم بنجاح',
        'award_label': 'تقديرًا لـ',
        'body_template': ('تشهد هذه الشهادة بأن {name} قد أتم بنجاح {level_title} '
                          'في مركز نمتس التعليمي، وتُمنح بتاريخ {date} تقديرًا لجهوده في التعلّم.'),
        'footer_text': 'الرابطة الوطنية لطلاب الهندسة والتكنولوجيا المسلمين',
        'footer_note': ('تشهد هذه الشهادة بإتمام الدورة فقط ولا تدّعي أي سلطة دينية.'),
        'wakeel_title': 'الوكيل',
        'secretary_general_title': 'الأمين العام',
    },
    'fr': {
        'title': 'Certificat de réussite',
        'subtitle': 'NAMETS · PÔLE D’ÉTUDE',
        'certifies_label': 'Ce certificat atteste que',
        'presented_label': 'a complété avec succès',
        'award_label': 'en reconnaissance de',
        'body_template': ('Ce certificat atteste que {name} a complété avec succès '
                          '{level_title} au sein du NAMETS Study Hub, décerné le {date} '
                          'en reconnaissance de son engagement.'),
        'footer_text': ('Association nationale des étudiants musulmans en ingénierie '
                        'et technologie'),
        'footer_note': ('Ce certificat confirme uniquement la réussite de la formation '
                        'et ne revendique aucune autorité religieuse.'),
        'wakeel_title': 'Wakeel',
        'secretary_general_title': 'Secrétaire général',
    },
    'ha': {
        'title': 'Takardar Shaida ta Nasara',
        'subtitle': 'CIBIYAR KARATUN NAMETS',
        'certifies_label': 'Wannan takardar shaida tana tabbatar da cewa',
        'presented_label': 'ya kammala cikin nasara',
        'award_label': 'don girmamawa ga',
        'body_template': ('Wannan takardar tana tabbatar da cewa {name} ya kammala '
                          '{level_title} a Cibiyar Karatun NAMETS, an ba da ita a ranar '
                          '{date} don jajircewarsa.'),
        'footer_text': 'Ƙungiyar Ƙasa ta Daliban Injiniya da Fasaha Musulmi',
        'footer_note': ('Wannan takardar tana tabbatar da kammala karatun ne kawai, '
                        'ba ta da wata ikon addini.'),
        'wakeel_title': 'Wakili',
        'secretary_general_title': 'Sakatare-Janar',
    },
    'yo': {
        'title': 'Ẹri-ẹ̀rí Àṣeyọrí',
        'subtitle': 'ILÉ-ÌKẸ́KỌ̀Ọ́ NAMETS',
        'certifies_label': 'Ẹri-ẹ̀rí yìí jẹ́rìí pé',
        'presented_label': 'ti parí ní àṣeyọrí',
        'award_label': 'fún ìdánimọ̀ fún',
        'body_template': ('Ẹri-ẹ̀rí yìí jẹ́rìí pé {name} ti parí {level_title} ní '
                          'Ilé-ìkẹ́kọ̀ọ́ NAMETS, a fún un ní ọjọ́ {date} fún ìtara ẹ̀kọ́.'),
        'footer_text': 'Ẹgbẹ́ Orílẹ̀-èdè àwọn ọmọlẹ́yìn Ẹ̀kọ́ Imọ̀-ẹ̀rọ Musulumi',
        'footer_note': ('Ẹri-ẹ̀rí yìí jẹ́ ìmúdájú ìparí ẹ̀kọ́ nìkan, kò sì ṣe àṣojú '
                        'àṣẹ ẹ̀sìn.'),
        'wakeel_title': 'Wakili',
        'secretary_general_title': 'Akọ̀wé Gbogbogbò',
    },
    'ig': {
        'title': 'Asambodo Mmezu',
        'subtitle': 'NAMETS STUDY HUB',
        'certifies_label': 'Asambodo a na-egosi na',
        'presented_label': 'mezuru nke ọma',
        'award_label': 'n’ụtụrụ aka maka',
        'body_template': ('Asambodo a na-egosi na {name} mezuru {level_title} na '
                          'NAMETS Study Hub, enyere ya na {date} iji kwanyere mbọ ya ùgwù.'),
        'footer_text': 'Mba Ndị Mmụta Injinịa na Nkà na Ụzụ Alakụba',
        'footer_note': ('Asambodo a na-egosipụta naanị na e mechara ọmụmụ, ọ naghị '
                        'ekwu maka ikike okpukperechi.'),
        'wakeel_title': 'Onye nnọchi anya',
        'secretary_general_title': 'Odeakwụkwọ Ukwu',
    },
}

DEFAULT_DESIGN = {
    'version': 1,
    'template': 'classic',               # preset id from CERTIFICATE_TEMPLATES
    'language': 'en',                    # see LANGUAGES
    'translations': {},                  # optional per-language label overrides
    'title_font': 'display',             # see canvas.FONTS
    'body_font': 'serif',                # see canvas.FONTS
    'seal_style': 'classic',             # classic | rosette | laurel
    'orientation': 'landscape',          # landscape | portrait
    'paper_color': '#fbf7ec',
    'ink_color': '#17352b',
    'muted_color': '#5d6d65',
    'accent_color': '#0f5132',
    'gold_color': '#b28a3f',
    'border_style': 'ornate',            # see DESIGN_ENUMS['border_style']
    'title': 'Certificate of Achievement',
    'subtitle': 'NAMETS STUDY HUB',
    'certifies_label': 'This certifies that',
    'presented_label': 'has successfully completed',
    'body_template': (
        'This is to certify that {name} has successfully completed '
        '{level_title} of the NAMETS Study Hub and is awarded this certificate '
        'in recognition of dedication to learning.'
    ),
    'arabic_bismillah': 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    'arabic_line': 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
    'show_logo': True,
    'logo_position': 'top-center',       # top-center | top-left | top-right | watermark
    'mssn_logo': 'none',                 # none | beside | top-right | side-left | side-right
    'watermark_position': 'none',        # none | left | right | top-center | center
    'watermark_asset': 'logo',           # logo | mssn | watermark
    'watermark_size': 420,
    'show_seal': True,
    'show_qr': True,
    'show_score': True,
    'show_number': True,
    'signature_style': 'line',           # line | underline
    'wakeel_title': 'Wakeel',
    'secretary_general_title': 'Secretary General',
    'footer_text': ('National Association of Muslim Engineering and '
                    'Technology Students'),
    'footer_note': ('This certificate confirms course completion only and '
                    'makes no claim to religious authority.'),
}
LOCALIZED_FIELDS = (
    'title', 'subtitle', 'certifies_label', 'presented_label', 'award_label',
    'body_template', 'footer_text', 'footer_note', 'wakeel_title',
    'secretary_general_title', 'arabic_bismillah', 'arabic_line',
)

DESIGN_ENUMS = {
    'template': {
        'classic', 'royal_navy', 'desert_gold', 'midnight_gold', 'sage_minimal',
        'maroon_gold', 'sapphire_modern', 'rose_ivory', 'amber_geometric',
        'portrait_honours',
        'girih_emerald', 'medallion_navy', 'manuscript_sepia', 'dark_emerald',
        'mosque_cream', 'lantern_border', 'calligraphy_band', 'geometric_arch',
        'ribbon_seal', 'indigo_motif', 'sage_dual', 'sky_friendly',
    },
    'orientation': {'landscape', 'portrait'},
    'border_style': {
        'ornate', 'double', 'geometric', 'minimal', 'art_deco', 'laurel',
        'guilloche', 'arabesque', 'editorial',
    },
    'logo_position': {'top-center', 'top-left', 'top-right', 'watermark'},
    'mssn_logo': {'none', 'beside', 'top-right', 'side-left', 'side-right'},
    'watermark_position': {'none', 'left', 'right', 'top-center', 'center'},
    'watermark_asset': {'logo', 'mssn', 'watermark'},
    'signature_style': {'line', 'underline'},
    'language': set(LANGUAGES),
    'title_font': {'serif', 'sans', 'display', 'arabic', 'modern', 'editorial', 'roman', 'script'},
    'body_font': {'serif', 'sans', 'display', 'arabic', 'modern', 'editorial', 'roman', 'script'},
    'seal_style': {'classic', 'rosette', 'laurel'},
}
DESIGN_INTS = {'watermark_size'}
DESIGN_COLORS = {
    'paper_color': 'Paper colour',
    'ink_color': 'Ink colour',
    'muted_color': 'Muted text colour',
    'accent_color': 'Accent colour',
    'gold_color': 'Gold accent colour',
}
DESIGN_BOOLS = {
    'show_logo', 'show_seal', 'show_qr', 'show_score', 'show_number',
}
DESIGN_TEXT_LIMITS = {
    'title': 80,
    'subtitle': 80,
    'certifies_label': 80,
    'presented_label': 100,
    'body_template': 420,
    'arabic_bismillah': 180,
    'arabic_line': 180,
    'wakeel_title': 60,
    'secretary_general_title': 60,
    'footer_text': 160,
    'footer_note': 220,
}
TEMPLATE_FIELDS = {
    'name', 'level', 'level_title', 'date', 'number', 'score', 'organisation',
}
_HEX_COLOR = re.compile(r'^#[0-9a-fA-F]{6}$')
DESIGN_CACHE_KEY = 'namets:islam:certificate-design:v1'

# ---------------------------------------------------------------------------
# Ten ready-made certificate templates (all fields stay editable afterwards)
# ---------------------------------------------------------------------------
CERTIFICATE_TEMPLATES = [
    {
        'id': 'classic',
        'name': 'Classic Emerald',
        'description': 'Cream paper, an ornate emerald-and-gold frame and the NAMETS crest.',
        'design': {
            'border_style': 'ornate',
            'logo_position': 'top-center',
            'mssn_logo': 'none',
        },
    },
    {
        'id': 'royal_navy',
        'name': 'Royal Navy',
        'description': 'Guilloche security-print frame, navy and antique gold, NAMETS and MSSN crests at the corners.',
        'design': {
            'paper_color': '#f5f3ed', 'ink_color': '#10233f', 'muted_color': '#4f5c70',
            'accent_color': '#1e3a5f', 'gold_color': '#b9975b', 'border_style': 'guilloche',
            'logo_position': 'top-left', 'mssn_logo': 'top-right',
            'title': 'Certificate of Excellence',
            'subtitle': 'NAMETS STUDY HUB · EXCELLENCE',
            'certifies_label': 'This certificate is proudly presented to',
            'presented_label': 'for outstanding completion of',
            'body_template': ('{name} has demonstrated exceptional diligence in '
                              'completing {level_title} of the NAMETS Study Hub, '
                              'awarded on {date}.'),
            'signature_style': 'underline',
        },
    },
    {
        'id': 'desert_gold',
        'name': 'Desert Gold',
        'description': 'Warm sand paper, an arabesque star frame and the NAMETS + MSSN lockup.',
        'design': {
            'paper_color': '#fbf4e2', 'ink_color': '#3b2f1c', 'muted_color': '#6b5b3e',
            'accent_color': '#8a6a1f', 'gold_color': '#c9a227', 'border_style': 'arabesque',
            'logo_position': 'top-center', 'mssn_logo': 'beside',
            'title': 'Certificate of Achievement',
            'subtitle': 'NAMETS STUDY HUB · GOLD STANDARD',
            'body_template': ('This certifies that {name} has completed {level_title} '
                              'at the NAMETS Study Hub with a recorded result of {score} '
                              'on {date}.'),
        },
    },
    {
        'id': 'midnight_gold',
        'name': 'Midnight & Gold',
        'description': 'Art-deco frame on midnight paper with gold lettering and a soft crest watermark.',
        'design': {
            'paper_color': '#122033', 'ink_color': '#f5ead0', 'muted_color': '#c8bfa6',
            'accent_color': '#d4af37', 'gold_color': '#f0d98a', 'border_style': 'art_deco',
            'logo_position': 'top-center', 'watermark_position': 'center',
            'watermark_asset': 'logo', 'watermark_size': 380,
            'title': 'Certificate of Achievement',
            'subtitle': 'NAMETS STUDY HUB · NIGHT EDITION',
            'certifies_label': 'Be it known that',
            'signature_style': 'underline',
            'body_template': ('{name} has successfully completed {level_title} of the '
                              'NAMETS Study Hub and is awarded this certificate on {date} '
                              'in recognition of dedicated study.'),
        },
    },
    {
        'id': 'sage_minimal',
        'name': 'Sage Minimal',
        'description': 'Clean editorial hairlines, sage palette, crest top-left and a quiet side MSSN mark.',
        'design': {
            'paper_color': '#f7f8f3', 'ink_color': '#26332b', 'muted_color': '#5f6f64',
            'accent_color': '#3f6b52', 'gold_color': '#7d9b86', 'border_style': 'minimal',
            'logo_position': 'top-left', 'mssn_logo': 'side-right',
            'title': 'Certificate of Completion',
            'subtitle': 'NAMETS STUDY HUB',
            'certifies_label': 'Awarded to',
            'presented_label': 'upon successful completion of',
            'body_template': ('{name} completed all requirements of {level_title} in the '
                              'NAMETS Study Hub on {date}.'),
        },
    },
    {
        'id': 'maroon_gold',
        'name': 'Maroon & Gold',
        'description': 'Laurel-wreath frame in academic maroon and gold with a paired NAMETS + MSSN lockup.',
        'design': {
            'paper_color': '#fdf6ee', 'ink_color': '#3a1f1f', 'muted_color': '#6d5555',
            'accent_color': '#7b1e2b', 'gold_color': '#b98a3c', 'border_style': 'laurel',
            'logo_position': 'top-center', 'mssn_logo': 'beside',
            'title': 'Certificate of Honour',
            'subtitle': 'NAMETS STUDY HUB · HONOURS',
            'certifies_label': 'Presented in recognition to',
            'presented_label': 'for distinguished completion of',
            'body_template': ('{name} is awarded this certificate of honour for completing '
                              '{level_title} of the NAMETS Study Hub on {date} with '
                              'commitment and excellence.'),
            'signature_style': 'underline',
        },
    },
    {
        'id': 'sapphire_modern',
        'name': 'Sapphire Modern',
        'description': 'Modern editorial colour bands in sapphire blue, crest top-left and a left watermark.',
        'design': {
            'paper_color': '#f4f8fc', 'ink_color': '#142a42', 'muted_color': '#50657d',
            'accent_color': '#1f5f99', 'gold_color': '#5d8fc0', 'border_style': 'editorial',
            'logo_position': 'top-left', 'watermark_position': 'left',
            'watermark_asset': 'mssn', 'watermark_size': 330,
            'title': 'Certificate of Proficiency',
            'subtitle': 'NAMETS STUDY HUB · PROFICIENCY',
            'certifies_label': 'This is to certify that',
            'presented_label': 'has attained proficiency in',
            'body_template': ('{name} has completed {level_title} of the NAMETS Study Hub '
                              'with a result of {score}, issued on {date}.'),
        },
    },
    {
        'id': 'rose_ivory',
        'name': 'Rose Ivory',
        'description': 'Fine double-rule ivory certificate with rose accents and a dainty NAMETS seal.',
        'design': {
            'paper_color': '#fdf5f5', 'ink_color': '#3f2730', 'muted_color': '#715a63',
            'accent_color': '#8f3b55', 'gold_color': '#c48a9c', 'border_style': 'double',
            'logo_position': 'top-center', 'mssn_logo': 'side-left',
            'title': 'Certificate of Achievement',
            'subtitle': 'NAMETS STUDY HUB · ROSE EDITION',
            'body_template': ('This certificate is awarded to {name} for successfully '
                              'completing {level_title} of the NAMETS Study Hub on {date}.'),
        },
    },
    {
        'id': 'amber_geometric',
        'name': 'Amber Geometric',
        'description': 'Repeating diamond frame in warm amber with a right-side MSSN watermark.',
        'design': {
            'paper_color': '#fff8ed', 'ink_color': '#3a2a18', 'muted_color': '#6f5a42',
            'accent_color': '#a35a16', 'gold_color': '#d99a3e', 'border_style': 'geometric',
            'logo_position': 'top-center', 'watermark_position': 'right',
            'watermark_asset': 'mssn', 'watermark_size': 340,
            'title': 'Certificate of Mastery',
            'subtitle': 'NAMETS STUDY HUB · MASTERY',
            'certifies_label': 'This certifies that',
            'presented_label': 'has mastered the curriculum of',
            'body_template': ('{name} has demonstrated mastery of {level_title} at the '
                              'NAMETS Study Hub, achieving {score} on {date}.'),
            'signature_style': 'underline',
        },
    },
    {
        'id': 'portrait_honours',
        'name': 'Portrait Honours',
        'description': 'Portrait arabesque frame in emerald and gold with the NAMETS + MSSN lockup.',
        'design': {
            'orientation': 'portrait', 'paper_color': '#f7f0e4',
            'ink_color': '#2b2a24', 'muted_color': '#66604e',
            'accent_color': '#0f5132', 'gold_color': '#b28a3f', 'border_style': 'arabesque',
            'logo_position': 'top-center', 'mssn_logo': 'beside',
            'title': 'Certificate of Honour',
            'subtitle': 'NAMETS STUDY HUB · PORTRAIT EDITION',
            'certifies_label': 'This certificate is presented to',
            'presented_label': 'having completed',
            'body_template': ('{name} has successfully completed {level_title} of the '
                              'NAMETS Study Hub and is awarded this certificate on {date} '
                              'in recognition of sincere effort and achievement.'),
        },
    },
    {
        'id': 'girih_emerald',
        'name': 'Girih Star Emerald',
        'description': 'Emerald and gold geometric frame with four girih-style corner stars and a rosette seal.',
        'design': {
            'paper_color': '#f3f8f4', 'ink_color': '#123326', 'muted_color': '#516558',
            'accent_color': '#0b5d3b', 'gold_color': '#c29a3a', 'border_style': 'geometric',
            'title_font': 'display', 'body_font': 'serif', 'seal_style': 'rosette',
            'logo_position': 'top-center', 'mssn_logo': 'none',
            'title': 'Certificate of Achievement',
            'subtitle': 'NAMETS STUDY HUB · GIRIH EDITION',
            'body_template': ('This certifies that {name} has completed {level_title} '
                              'of the NAMETS Study Hub with distinction on {date}.'),
        },
    },
    {
        'id': 'medallion_navy',
        'name': 'Navy Medallion',
        'description': 'Deep navy medallion laurel frame with classic Roman titling and antique gold.',
        'design': {
            'paper_color': '#f6f4ec', 'ink_color': '#14213d', 'muted_color': '#4f5a73',
            'accent_color': '#16325c', 'gold_color': '#c8a24a', 'border_style': 'laurel',
            'title_font': 'roman', 'body_font': 'serif', 'seal_style': 'rosette',
            'logo_position': 'top-center', 'mssn_logo': 'none',
            'title': 'Certificate of Distinction',
            'subtitle': 'NAMETS STUDY HUB · DISTINCTION',
            'certifies_label': 'Be it known that',
            'presented_label': 'has attained distinction in',
            'body_template': ('{name} is awarded this certificate of distinction for '
                              'completing {level_title} at the NAMETS Study Hub on {date}.'),
            'signature_style': 'underline',
        },
    },
    {
        'id': 'manuscript_sepia',
        'name': 'Manuscript Sepia',
        'description': 'Warm parchment, sepia ink and an ornate frame inspired by classical manuscripts.',
        'design': {
            'paper_color': '#f6eddb', 'ink_color': '#3f2d1e', 'muted_color': '#6d5a43',
            'accent_color': '#6b4226', 'gold_color': '#a67c3d', 'border_style': 'ornate',
            'title_font': 'serif', 'body_font': 'editorial', 'seal_style': 'classic',
            'logo_position': 'top-left', 'mssn_logo': 'beside',
            'title': 'Certificate of Scholarship',
            'subtitle': 'NAMETS STUDY HUB · MANUSCRIPT SERIES',
            'certifies_label': 'Know all people by these presents that',
            'presented_label': 'has faithfully pursued',
            'body_template': ('{name} has completed {level_title} of the NAMETS Study Hub '
                              'with dedication and scholarly commitment on {date}.'),
        },
    },
    {
        'id': 'dark_emerald',
        'name': 'Dark Emerald Luxe',
        'description': 'Dark emerald paper, luminous gold art-deco frame and a luminous central watermark.',
        'design': {
            'paper_color': '#0d2a22', 'ink_color': '#f4e8c8', 'muted_color': '#c3b691',
            'accent_color': '#d8b45a', 'gold_color': '#efd68c', 'border_style': 'art_deco',
            'title_font': 'display', 'body_font': 'serif', 'seal_style': 'rosette',
            'logo_position': 'top-center', 'watermark_position': 'center',
            'watermark_asset': 'watermark', 'watermark_size': 360,
            'title': 'Certificate of Excellence',
            'subtitle': 'NAMETS STUDY HUB · EMERALD LUXE',
            'certifies_label': 'Be it known that',
            'body_template': ('{name} has successfully completed {level_title} of the '
                              'NAMETS Study Hub and is awarded this certificate on {date}.'),
            'signature_style': 'underline',
        },
    },
    {
        'id': 'mosque_cream',
        'name': 'Cream Mosque Arch',
        'description': 'Cream paper with arabesque frame, paired NAMETS + MSSN crests and gold accents.',
        'design': {
            'paper_color': '#fdf7e8', 'ink_color': '#23352a', 'muted_color': '#5b6b5e',
            'accent_color': '#145c3c', 'gold_color': '#c39a3d', 'border_style': 'arabesque',
            'title_font': 'display', 'body_font': 'serif', 'seal_style': 'classic',
            'logo_position': 'top-center', 'mssn_logo': 'beside',
            'title': 'Certificate of Achievement',
            'subtitle': 'NAMETS STUDY HUB · MOSQUE ARCH',
            'body_template': ('This certifies that {name} has completed {level_title} of '
                              'the NAMETS Study Hub on {date} with a result of {score}.'),
        },
    },
    {
        'id': 'lantern_border',
        'name': 'Lantern Border Portrait',
        'description': 'Portrait emerald-and-gold double-rule certificate with rosette seal and lantern rhythm.',
        'design': {
            'orientation': 'portrait', 'paper_color': '#fff8e6',
            'ink_color': '#233026', 'muted_color': '#626e5e',
            'accent_color': '#0f5235', 'gold_color': '#d6a83c', 'border_style': 'double',
            'title_font': 'display', 'body_font': 'modern', 'seal_style': 'rosette',
            'logo_position': 'top-center', 'mssn_logo': 'top-right',
            'title': 'Certificate of Merit',
            'subtitle': 'NAMETS STUDY HUB · LANTERN EDITION',
            'certifies_label': 'This certificate is awarded to',
            'presented_label': 'in recognition of completion of',
            'body_template': ('{name} has completed {level_title} of the NAMETS Study Hub '
                              'on {date}, awarded with merit and distinction.'),
        },
    },
    {
        'id': 'calligraphy_band',
        'name': 'Calligraphy Band',
        'description': 'Navy editorial bands, Roman display lettering and warm Lora body copy.',
        'design': {
            'paper_color': '#f8f2e4', 'ink_color': '#17233d', 'muted_color': '#525d75',
            'accent_color': '#14284b', 'gold_color': '#caa24c', 'border_style': 'editorial',
            'title_font': 'roman', 'body_font': 'editorial', 'seal_style': 'classic',
            'logo_position': 'top-left', 'mssn_logo': 'none',
            'title': 'Certificate of Proficiency',
            'subtitle': 'NAMETS STUDY HUB · CALLIGRAPHY SERIES',
            'certifies_label': 'This is to certify that',
            'presented_label': 'has demonstrated proficiency in',
            'body_template': ('{name} has completed {level_title} of the NAMETS Study Hub '
                              'with a result of {score}, issued on {date}.'),
        },
    },
    {
        'id': 'geometric_arch',
        'name': 'Emerald Geometric Portrait',
        'description': 'Portrait geometric emerald frame with a paired crest lockup and classic seal.',
        'design': {
            'orientation': 'portrait', 'paper_color': '#f9f5e9',
            'ink_color': '#1d3027', 'muted_color': '#5a6b60',
            'accent_color': '#0e5a3c', 'gold_color': '#c7a041', 'border_style': 'geometric',
            'title_font': 'display', 'body_font': 'serif', 'seal_style': 'classic',
            'logo_position': 'top-center', 'mssn_logo': 'beside',
            'title': 'Certificate of Completion',
            'subtitle': 'NAMETS STUDY HUB · PORTRAIT GEOMETRIC',
            'body_template': ('{name} completed all requirements of {level_title} in the '
                              'NAMETS Study Hub on {date}.'),
        },
    },
    {
        'id': 'ribbon_seal',
        'name': 'Maroon Ribbon Seal',
        'description': 'Parchment certificate with burgundy ornate frame, Lora body and rosette seal.',
        'design': {
            'paper_color': '#f7efdd', 'ink_color': '#3c2630', 'muted_color': '#6e5b60',
            'accent_color': '#7a2030', 'gold_color': '#b88a39', 'border_style': 'ornate',
            'title_font': 'display', 'body_font': 'editorial', 'seal_style': 'rosette',
            'logo_position': 'top-left', 'mssn_logo': 'side-right',
            'title': 'Certificate of Honour',
            'subtitle': 'NAMETS STUDY HUB · RIBBON SEAL',
            'certifies_label': 'Presented in recognition to',
            'presented_label': 'for distinguished completion of',
            'body_template': ('{name} is awarded this certificate of honour for completing '
                              '{level_title} of the NAMETS Study Hub on {date}.'),
            'signature_style': 'underline',
        },
    },
    {
        'id': 'indigo_motif',
        'name': 'Indigo Nigerian Motif',
        'description': 'Indigo geometric frame with gold adire-inspired geometry and a laurel seal.',
        'design': {
            'paper_color': '#f5f3ea', 'ink_color': '#1c2244', 'muted_color': '#575d7a',
            'accent_color': '#1e2a5a', 'gold_color': '#cfa53f', 'border_style': 'geometric',
            'title_font': 'display', 'body_font': 'modern', 'seal_style': 'laurel',
            'logo_position': 'top-center', 'mssn_logo': 'top-right',
            'title': 'Certificate of Recognition',
            'subtitle': 'NAMETS STUDY HUB · INDIGO MOTIF',
            'body_template': ('This certificate recognises {name} for completing '
                              '{level_title} at the NAMETS Study Hub on {date}.'),
        },
    },
    {
        'id': 'sage_dual',
        'name': 'Sage Dual Crest',
        'description': 'Quiet sage minimal border, dual top crests and clean modern typography.',
        'design': {
            'paper_color': '#eef3ea', 'ink_color': '#2c3a33', 'muted_color': '#5c6b62',
            'accent_color': '#3f6b52', 'gold_color': '#b59a5e', 'border_style': 'minimal',
            'title_font': 'modern', 'body_font': 'modern', 'seal_style': 'classic',
            'logo_position': 'top-left', 'mssn_logo': 'top-right',
            'title': 'Certificate of Participation',
            'subtitle': 'NAMETS STUDY HUB · SAGE EDITION',
            'certifies_label': 'Awarded to',
            'presented_label': 'for participating in',
            'body_template': ('{name} completed {level_title} with the NAMETS Study Hub '
                              'on {date}.'),
        },
    },
    {
        'id': 'sky_friendly',
        'name': 'Friendly Sky',
        'description': 'Airy sky-blue double-rule frame with modern display type and soft crest watermark.',
        'design': {
            'paper_color': '#f7fbff', 'ink_color': '#18324a', 'muted_color': '#506a82',
            'accent_color': '#2b6cb0', 'gold_color': '#d2a84a', 'border_style': 'double',
            'title_font': 'modern', 'body_font': 'sans', 'seal_style': 'classic',
            'logo_position': 'top-center', 'mssn_logo': 'none',
            'watermark_position': 'right', 'watermark_asset': 'mssn', 'watermark_size': 300,
            'title': 'Certificate of Participation',
            'subtitle': 'NAMETS STUDY HUB · SKY EDITION',
            'body_template': ('This certificate is presented to {name} for successfully '
                              'completing {level_title} on {date}.'),
        },
    },
]

def template_catalog():
    """Full designs for every preset so the studio can apply them instantly."""
    out = []
    for preset in CERTIFICATE_TEMPLATES:
        design = {**DEFAULT_DESIGN, **preset['design'], 'template': preset['id']}
        out.append({
            'id': preset['id'],
            'name': preset['name'],
            'description': preset['description'],
            'swatch': {
                'paper': design['paper_color'],
                'accent': design['accent_color'],
                'gold': design['gold_color'],
                'ink': design['ink_color'],
            },
            'design': design,
        })
    return out


class CertificateError(Exception):
    def __init__(self, message, status=400, code=''):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code


class DesignValidationError(Exception):
    def __init__(self, errors):
        super().__init__('Invalid certificate design.')
        self.errors = errors


# ---------------------------------------------------------------------------
# Design
# ---------------------------------------------------------------------------
def _template_error(template):
    if not template.strip():
        return 'Body text cannot be blank.'
    if '{name}' not in template:
        return 'Body text must include the {name} placeholder.'
    fields = re.findall(r'\{([^{}]*)\}', template)
    unknown = sorted({f for f in fields if f not in TEMPLATE_FIELDS})
    if unknown:
        return ('Unknown placeholder(s): ' + ', '.join(unknown) +
                '. Available: ' + ', '.join(sorted(TEMPLATE_FIELDS)) + '.')
    # Unbalanced braces (after stripping valid placeholders)
    leftover = re.sub(r'\{[^{}]*\}', '', template)
    if '{' in leftover or '}' in leftover:
        return 'Body text has unbalanced braces.'
    return None


def validate_design(raw):
    """Return ``(cleaned_config, errors)``. Missing fields use defaults."""
    errors = {}
    if not isinstance(raw, dict):
        return dict(DEFAULT_DESIGN), {'config': 'Design must be an object.'}
    cleaned = dict(DEFAULT_DESIGN)
    for key, default in DEFAULT_DESIGN.items():
        if key not in raw:
            continue
        val = raw.get(key)
        if key == 'translations':
            if val is None:
                cleaned['translations'] = {}
                continue
            if not isinstance(val, dict):
                errors['translations'] = 'Translations must be a language map.'
                continue
            out_trans = {}
            for lang, fields in val.items():
                lang_key = str(lang or '').strip()
                if lang_key not in LANGUAGES:
                    errors['translations'] = 'Choose a supported translation language.'
                    continue
                if not isinstance(fields, dict):
                    errors['translations.' + lang_key] = 'Translation fields must be an object.'
                    continue
                clean_fields = {}
                for fname, fval in fields.items():
                    if fname not in LOCALIZED_FIELDS:
                        errors['translations.' + lang_key + '.' + str(fname)] = (
                            'Choose a translatable label field.')
                        continue
                    limit = DESIGN_TEXT_LIMITS.get(fname, 200)
                    ftext = str(fval if fval is not None else '').strip()
                    if len(ftext) > limit:
                        errors['translations.' + lang_key + '.' + fname] = (
                            f'Keep this under {limit} characters.')
                    elif fname == 'body_template':
                        err = _template_error(ftext) if ftext else None
                        if err:
                            errors['translations.' + lang_key + '.' + fname] = err
                        else:
                            clean_fields[fname] = ftext
                    elif fname in ('title', 'subtitle', 'wakeel_title',
                                   'secretary_general_title') and not ftext:
                        errors['translations.' + lang_key + '.' + fname] = (
                            'This field cannot be blank.')
                    else:
                        clean_fields[fname] = ftext
                out_trans[lang_key] = clean_fields
            cleaned['translations'] = out_trans
            continue
        if key in DESIGN_COLORS:
            text = str(val or '').strip()
            if not _HEX_COLOR.match(text):
                errors[key] = 'Use a 6-digit hex colour like #0f5132.'
            else:
                cleaned[key] = text.lower()
        elif key in DESIGN_ENUMS:
            text = str(val or '').strip()
            if text not in DESIGN_ENUMS[key]:
                errors[key] = 'Choose one of: ' + ', '.join(sorted(DESIGN_ENUMS[key])) + '.'
            else:
                cleaned[key] = text
        elif key in DESIGN_BOOLS:
            if not isinstance(val, bool):
                errors[key] = 'Must be true or false.'
            else:
                cleaned[key] = val
        elif key in DESIGN_INTS:
            try:
                number = int(float(val))
            except (TypeError, ValueError):
                errors[key] = 'Choose a whole number between 160 and 720.'
            else:
                if number < 160 or number > 720:
                    errors[key] = 'Choose a whole number between 160 and 720.'
                else:
                    cleaned[key] = number
        elif key == 'version':
            continue
        else:
            limit = DESIGN_TEXT_LIMITS.get(key, 200)
            text = str(val if val is not None else '').strip()
            if len(text) > limit:
                errors[key] = f'Keep this under {limit} characters.'
            elif key == 'body_template':
                err = _template_error(text)
                if err:
                    errors[key] = err
                else:
                    cleaned[key] = text
            elif key in ('title', 'subtitle', 'wakeel_title',
                         'secretary_general_title') and not text:
                errors[key] = 'This field cannot be blank.'
            else:
                cleaned[key] = text
    if 'canvas' in raw:
        canvas_cleaned, canvas_errors = canvas_lib.validate_canvas(
            raw.get('canvas'), cleaned.get('orientation', 'landscape'))
        for key, message in (canvas_errors or {}).items():
            errors[key if key.startswith(('layers', 'canvas', 'background_color',
                                          'show_border', 'width', 'height')) else f'canvas.{key}'] = message
        if canvas_cleaned is not None:
            cleaned['canvas'] = canvas_cleaned
            cleaned['version'] = 2
    cleaned['version'] = 2 if cleaned.get('canvas') else 1
    return cleaned, errors


def translatable_english_fields():
    """English preset/default wording that built-in translations may replace."""
    english = {field: {DEFAULT_DESIGN.get(field, '')} for field in LOCALIZED_FIELDS}
    for preset in CERTIFICATE_TEMPLATES:
        pdesign = preset.get('design') or {}
        for field in LOCALIZED_FIELDS:
            if pdesign.get(field) is not None:
                english[field].add(pdesign.get(field))
    # Generic award titles (e.g. “Certificate of Appreciation”) are English
    # wording too, so built-in translations should replace them unless the
    # designer typed a custom title or a translation override.
    english['title'].update(value for value in AWARD_CATEGORIES.values() if value)
    return {field: sorted(v for v in values if v) for field, values in english.items()}


def localized_design(design, *, award=False):
    """Return a copy with the selected language's labels applied.

    Stored fields stay authoritative once a designer edits them; built-in
    translations fill in any field that still carries English preset/default
    wording. Explicit ``translations[language]`` values always win.
    """
    base = dict(design or {})
    lang = str(base.get('language') or 'en').strip()
    if lang == 'en' or lang not in LANGUAGES:
        return base
    built = DESIGN_TRANSLATIONS.get(lang) or {}
    if not built:
        return base
    raw_all = base.get('translations')
    explicit = (raw_all.get(lang) if isinstance(raw_all, dict) and
                isinstance(raw_all.get(lang), dict) else {})
    english = {field: set(values) for field, values in translatable_english_fields().items()}
    for field in LOCALIZED_FIELDS:
        if field == 'award_label':
            if not award:
                continue
            if explicit.get('award_label'):
                base['presented_label'] = explicit['award_label']
            elif built.get('award_label'):
                current_presented = str(base.get('presented_label') or '').strip()
                if (not current_presented or
                        current_presented in english.get('presented_label', set()) or
                        current_presented == built.get('presented_label')):
                    base['presented_label'] = built['award_label']
            continue
        if explicit.get(field):
            base[field] = explicit[field]
            continue
        value = built.get(field)
        if value is None:
            continue
        current = str(base.get(field) or '').strip()
        if not current or current in english.get(field, set()) or current == value:
            base[field] = value
    return base


def get_active_design():
    cached = cache.get(DESIGN_CACHE_KEY)
    if isinstance(cached, dict):
        return dict(cached)
    row = CertificateDesign.objects.filter(key=CertificateDesign.KEY_ACTIVE).first()
    config = dict(DEFAULT_DESIGN)
    if row and isinstance(row.config, dict):
        cleaned, _errors = validate_design({**DEFAULT_DESIGN, **row.config})
        config = cleaned
    cache.set(DESIGN_CACHE_KEY, config, 60)
    return dict(config)


def save_active_design(user, raw):
    cleaned, errors = validate_design(raw)
    if errors:
        raise DesignValidationError(errors)
    row, _created = CertificateDesign.objects.update_or_create(
        key=CertificateDesign.KEY_ACTIVE,
        defaults={'config': cleaned, 'updated_by': user},
    )
    cache.delete(DESIGN_CACHE_KEY)
    audit(user, 'certificate_design_save', 'CertificateDesign', row.pk,
          after={'theme': cleaned.get('border_style'),
                 'orientation': cleaned.get('orientation'),
                 'title': cleaned.get('title')})
    return cleaned


def reset_active_design(user):
    cleaned = dict(DEFAULT_DESIGN)
    row, _created = CertificateDesign.objects.update_or_create(
        key=CertificateDesign.KEY_ACTIVE,
        defaults={'config': cleaned, 'updated_by': user},
    )
    cache.delete(DESIGN_CACHE_KEY)
    audit(user, 'certificate_design_reset', 'CertificateDesign', row.pk)
    return cleaned


# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------
def audit(user, action, model, object_id='', before=None, after=None):
    try:
        IslamAuditLog.objects.create(
            user=user if getattr(user, 'pk', None) else None,
            action=action, model=model, object_id=str(object_id or ''),
            before=before or {}, after=after or {},
        )
    except Exception:
        pass


def _dt(value):
    return value.isoformat() if value else None


AWARD_CATEGORY_CHOICES = [
    ('appreciation', 'Appreciation'),
    ('service', 'Service'),
    ('volunteer', 'Volunteer service'),
    ('participation', 'Participation'),
    ('leadership', 'Leadership'),
    ('excellence', 'Excellence'),
    ('completion', 'Completion'),
    ('custom', 'Custom'),
]
AWARD_CATEGORIES = {
    'appreciation': 'Certificate of Appreciation',
    'service': 'Certificate of Service',
    'volunteer': 'Certificate of Volunteer Service',
    'participation': 'Certificate of Participation',
    'leadership': 'Certificate of Leadership',
    'excellence': 'Certificate of Excellence',
    'completion': 'Certificate of Completion',
    'custom': 'Certificate of Recognition',
}


def learner_name(cert):
    meta = cert.metadata or {}
    recipient = meta.get('recipient') if isinstance(meta.get('recipient'), dict) else {}
    if recipient and str(recipient.get('name') or '').strip():
        return str(recipient['name']).strip()
    user = cert.user
    return (user.get_full_name() or '').strip() or user.email


def recipient_profile(user):
    """Profile-derived merge tokens for a recipient (never public by itself)."""
    name = ((user.get_full_name() or '').strip() or user.email) if user else 'Recipient'
    department = ''
    try:
        department = user.department.name if getattr(user, 'department_id', None) else ''
    except Exception:
        department = ''
    office = ''
    try:
        held = [a for a in user.office_assignments.all() if a.is_active]
        row = max(held, key=lambda a: a.assigned_at, default=None)
        if row:
            office = row.display_label or row.office.name
    except Exception:
        office = ''
    kind_raw = getattr(user, 'kind', '') or ''
    try:
        kind_display = user.get_kind_display()
    except Exception:
        kind_display = kind_raw
    return {
        'id': getattr(user, 'pk', None),
        'name': name,
        'email': getattr(user, 'email', '') or '',
        'matric_number': getattr(user, 'matric_number', '') or '',
        'department': department,
        'level': str(getattr(user, 'level', '') or ''),
        'kind': kind_raw,
        'kind_label': kind_display or kind_raw,
        'office': office,
        'role_title': office,
    }


def recipient_snapshot(cert):
    meta = cert.metadata or {}
    raw = meta.get('recipient') if isinstance(meta.get('recipient'), dict) else {}
    out = recipient_profile(cert.user)
    for key, value in raw.items():
        if value not in (None, ''):
            out[key] = value
    out['name'] = out.get('name') or recipient_profile(cert.user)['name']
    return out


def award_category_label(category, custom=''):
    category = str(category or 'appreciation').strip().lower()
    if category == 'custom' or category not in AWARD_CATEGORIES:
        return (str(custom or '').strip() or 'Certificate of Recognition')
    return AWARD_CATEGORIES[category]


def award_fields(cert, design=None):
    meta = cert.metadata or {}
    design = design or {}
    category = str(meta.get('award_category') or '').strip().lower()
    if not category:
        category = 'completion'
    custom = str(meta.get('award_category_custom') or meta.get('category_label') or '').strip()
    labels = dict(AWARD_CATEGORY_CHOICES)
    label = labels.get(category) or custom or category.replace('_', ' ').title()
    if category == 'custom':
        label = custom or 'Custom'
    if cert.kind == Certificate.KIND_AWARD:
        title = (str(meta.get('award_title') or '').strip() or
                 AWARD_CATEGORIES.get(category) or 'Certificate of Recognition')
    else:
        title = str(design.get('title') or 'Certificate of Achievement')
    return {
        'category': category,
        'category_label': label,
        'title': title,
        'reason': str(meta.get('reason') or '').strip(),
        'group': str(meta.get('group') or '').strip(),
        'group_label': str(meta.get('group_label') or '').strip(),
        'design_id': meta.get('design_id'),
        'design_name': str(meta.get('design_name') or '').strip(),
    }


def design_for_certificate(cert):
    """Stored award canvas wins; Study Hub certificates use the active design."""
    meta = getattr(cert, 'metadata', None) or {}
    raw = meta.get('design_config')
    if isinstance(raw, dict) and raw:
        cleaned, _errors = validate_design({**DEFAULT_DESIGN, **raw})
        return cleaned
    return get_active_design()


def certificate_level(cert):
    meta = cert.metadata or {}
    try:
        level = int(meta.get('study_level') or 0)
    except (TypeError, ValueError):
        level = 0
    return level


def level_label(level):
    """How a certificate's course is named inside a sentence."""
    return 'Tajweed course' if int(level or 0) == TAJWEED_LEVEL else f'Level {level}'


def level_title(level):
    if int(level or 0) == TAJWEED_LEVEL:
        return 'the Tajweed Course'
    name = LEVEL_NAMES.get(int(level or 0), '')
    return f'Level {level} · {name}' if name else f'Level {level}'


def roles_for_user(user):
    if not user or not getattr(user, 'pk', None):
        return []
    names = set(user.office_assignments.filter(is_active=True)
                .values_list('office__name', flat=True))
    roles = []
    for raw in names:
        role = OFFICE_ROLES.get((raw or '').strip().lower())
        if role and role not in roles:
            roles.append(role)
    return [r for r in ROLE_ORDER if r in roles]


def role_holders(role):
    office = ROLE_OFFICES.get(role)
    if not office:
        return User.objects.none()
    return (User.objects
            .filter(is_active=True,
                    office_assignments__is_active=True,
                    office_assignments__office__name__iexact=office)
            .distinct().order_by('pk'))


def _has_perm(user, permission):
    if not user or not getattr(user, 'pk', None):
        return False
    if user.is_superuser or user.is_staff:
        return True
    try:
        if user.has_perm(permission):
            return True
    except Exception:
        pass
    try:
        app_label, codename = permission.split('.', 1)
    except ValueError:
        return False
    from accounts.models import OfficeAssignment
    return OfficeAssignment.objects.filter(
        user=user, is_active=True,
        office__permissions__codename=codename,
        office__permissions__content_type__app_label=app_label).exists()


def is_ict_officer(user):
    """ICT Head / ICT Officer office holders (plus protected account)."""
    if not user or not getattr(user, 'pk', None):
        return False
    if getattr(user, 'is_super_protected', False):
        return True
    from accounts.models import OfficeAssignment
    assignments = (OfficeAssignment.objects.filter(user=user, is_active=True)
                   .select_related('office'))
    for row in assignments:
        name = (row.office.name or '').strip().lower()
        label = (row.display_label or '').strip().lower()
        for value in (name, label):
            if value in ('ict head', 'ict officer', 'ict') or value.startswith('ict '):
                return True
    return False


def can_publish_certificates(user):
    return (_has_perm(user, 'islamcenter.publish_certificate') or
            is_ict_officer(user))


def can_manage_certificates(user):
    return (_has_perm(user, 'islamcenter.change_islammodule') or
            _has_perm(user, 'islamcenter.manage_certificate_design') or
            can_publish_certificates(user))


def can_design_certificate(user):
    return (_has_perm(user, 'islamcenter.manage_certificate_design') or
            _has_perm(user, 'islamcenter.change_islammodule') or
            can_publish_certificates(user))


def can_access_certificate_studio(user):
    return (can_manage_certificates(user) or can_design_certificate(user) or
            can_publish_certificates(user))


def _active_signature(user):
    from accounts import signatures
    return signatures.active_for(user)


def _signature_payload(user):
    sig = _active_signature(user)
    if not sig or not sig.image:
        return None
    png = bytes(sig.image)
    return {
        'png_base64': base64.b64encode(png).decode('ascii'),
        'sha256': hashlib.sha256(png).hexdigest(),
        'signature_id': sig.pk,
    }


def invalidate_member(user):
    if not user or not getattr(user, 'pk', None):
        return
    cache.delete(f'namets:dashboard:{user.pk}')
    cache.delete(f'namets:workspace:{user.pk}')


# ---------------------------------------------------------------------------
# Eligibility / requests
# ---------------------------------------------------------------------------
def has_passed_level(user, level):
    if level == TAJWEED_LEVEL:
        return TajweedExam.objects.filter(user=user, passed=True).exists()
    return IslamQuizAttempt.objects.filter(
        Q(quiz__title__icontains=f'Level {level} exam') |
        Q(quiz__module__slug=f'study-level-{level}',
          quiz__title__icontains='exam'),
        user=user, passed=True,
    ).exists()


def passed_levels(user):
    """Every level this learner has passed, by the same rule as has_passed_level."""
    rows = IslamQuizAttempt.objects.filter(
        user=user, passed=True, quiz__title__icontains='exam',
    ).values_list('quiz__title', 'quiz__module__slug').distinct()
    return {level for level in range(1, 7) for title, slug in rows
            if f'level {level} exam' in title.lower() or slug == f'study-level-{level}'}


def find_level_certificate(user, level):
    certs = Certificate.objects.filter(
        user=user, metadata__study_level=level).order_by('-created_at', '-id')
    # Prefer an active certificate over a rejected/revoked historical one.
    active = certs.exclude(status__in=(Certificate.STATUS_REJECTED,
                                       Certificate.STATUS_REVOKED)).first()
    return active or certs.first()


def issue_level_certificate_pending(user, level, score=None):
    """Idempotently create the pending certificate after a passed exam.

    Nothing is auto-approved: the learner must request it and both offices
    must sign off before it can be downloaded.
    """
    existing = find_level_certificate(user, level)
    if existing:
        return existing
    number = f"NAMETS-{'TJ' if level == TAJWEED_LEVEL else f'L{level}'}-" + secrets.token_hex(4).upper()
    cert = Certificate.objects.create(
        user=user, kind=Certificate.KIND_PATH, number=number,
        status=Certificate.STATUS_PENDING, score=score,
        issued_at=None,
        metadata={
            'study_level': level,
            'course_completion_only': True,
            'label': f'{level_label(level)} completion' if level == TAJWEED_LEVEL else f'Level {level} course completion',
            'level_name': LEVEL_NAMES.get(level, ''),
            'exam_passed': True,
        },
    )
    audit(user, 'certificate_passed', 'Certificate', cert.pk,
          after={'level': level, 'number': number})
    return cert


def request_certificate(user, level):
    try:
        level = int(level)
    except (TypeError, ValueError):
        raise CertificateError('Choose a valid Study Hub level.', 400, 'invalid_level')
    if level < 1 or level > TAJWEED_LEVEL:
        raise CertificateError('Choose a valid Study Hub level.', 400, 'invalid_level')
    cert = find_level_certificate(user, level)
    if cert is None:
        if not has_passed_level(user, level):
            raise CertificateError(
                f'Pass the {level_label(level)} exam before requesting this certificate.',
                400, 'not_eligible')
        cert = issue_level_certificate_pending(user, level)
    if cert.status == Certificate.STATUS_APPROVED:
        return cert
    if cert.status in (Certificate.STATUS_REJECTED, Certificate.STATUS_REVOKED):
        raise CertificateError(
            f'This certificate was {cert.status}. Please contact the Islam Center office.',
            409, 'closed')
    if cert.requested_at is not None:
        return cert
    cert.requested_at = timezone.now()
    cert.status = Certificate.STATUS_PENDING
    cert.save(update_fields=['requested_at', 'status', 'updated_at'])
    audit(user, 'certificate_request', 'Certificate', cert.pk,
          after={'level': level, 'number': cert.number})
    _notify_reviewers(cert)
    invalidate_member(user)
    return cert


def _notify_reviewers(cert):
    from namets_notifications.models import Notification
    holders = set()
    for role in ROLE_ORDER:
        for holder in role_holders(role):
            holders.add(holder.pk)
    if not holders:
        return
    name = learner_name(cert)
    level = certificate_level(cert)
    title = 'Certificate request awaiting sign-off'
    message = (f'{name} requested their {level_label(level)} Study Hub certificate '
               f'({cert.number}). Approval from both the Wakeel and the '
               'Secretary General is required before it can be issued.')
    Notification.objects.bulk_create([
        Notification(recipient_id=pk, notification_type='governance',
                     title=title, message=message,
                     admin_link='/dashboard/islam-studio/?tab=certificates')
        for pk in holders
    ])


def _notify_reviewers_awarded(cert, actor):
    """Alert the dual sign-off offices that a certificate was added manually."""
    from namets_notifications.models import Notification
    holders = set()
    for role in ROLE_ORDER:
        for holder in role_holders(role):
            holders.add(holder.pk)
    if not holders:
        return
    name = learner_name(cert)
    level = certificate_level(cert)
    by = (actor.get_full_name() or actor.email) if actor else 'the Islam Center office'
    title = 'Certificate awaiting sign-off'
    message = (f'{by} added the {level_label(level)} Study Hub certificate for {name} '
               f'({cert.number}) to the sign-off queue. Approval from both the '
               'Wakeel and the Secretary General is required before it can be issued.')
    Notification.objects.bulk_create([
        Notification(recipient_id=pk, notification_type='governance',
                     title=title, message=message,
                     admin_link='/dashboard/islam-studio/?tab=certificates')
        for pk in holders
    ])


def award_level_certificate(actor, learner, level, note='', confirm_override=False):
    """Manually award a Study Hub certificate to a learner (admin action).

    Creates (or queues) a **pending** certificate and records an audit trail.
    It never skips sign-off: the Wakeel and the Secretary General must still
    approve it before the learner can download or print the PDF.

    If the learner has not passed the level exam the caller must explicitly
    confirm the override **and** supply a reason.
    """
    if not can_manage_certificates(actor):
        raise CertificateError(
            'You do not have permission to award certificates.', 403, 'forbidden')
    if not learner or not getattr(learner, 'pk', None):
        raise CertificateError('Choose a learner to award.', 400, 'invalid_user')
    try:
        level = int(level)
    except (TypeError, ValueError):
        raise CertificateError('Choose a valid Study Hub level.', 400, 'invalid_level')
    if level < 1 or level > 6:
        raise CertificateError('Choose a valid Study Hub level.', 400, 'invalid_level')

    note = str(note or '').strip()[:1000]
    passed = has_passed_level(learner, level)
    name = (learner.get_full_name() or '').strip() or learner.email

    if not passed:
        if not confirm_override:
            raise CertificateError(
                f'{name} has not passed the Level {level} exam. Confirm the '
                'manual award override and give a reason to continue.',
                409, 'override_required')
        if not note:
            raise CertificateError(
                'A reason is required when awarding a certificate to a learner '
                'who has not passed the level exam.',
                400, 'override_reason_required')

    now = timezone.now()
    by_name = (actor.get_full_name() or '').strip() or actor.email
    with transaction.atomic():
        active = (Certificate.objects.select_for_update()
                  .filter(user=learner, metadata__study_level=level)
                  .exclude(status__in=(Certificate.STATUS_REJECTED,
                                       Certificate.STATUS_REVOKED))
                  .order_by('-created_at', '-id').first())
        award_meta = {
            'manually_awarded': True,
            'awarded_by': actor.pk,
            'awarded_by_name': by_name,
            'award_note': note,
            'exam_override': not passed,
        }
        if not passed:
            award_meta['override_reason'] = note

        if active and active.status == Certificate.STATUS_APPROVED:
            raise CertificateError(
                f'{name} already has an approved Level {level} certificate '
                f'({active.number}).',
                409, 'already_issued')
        if active and active.requested_at is not None:
            raise CertificateError(
                f'{name} already has a Level {level} certificate awaiting '
                f'sign-off ({active.number}).',
                409, 'already_pending')

        if active:
            cert = active
            meta = dict(cert.metadata or {})
            meta.update(award_meta)
            cert.metadata = meta
            cert.requested_at = now
            cert.status = Certificate.STATUS_PENDING
            cert.save(update_fields=['metadata', 'requested_at', 'status',
                                     'updated_at'])
            audit(actor, 'certificate_award', 'Certificate', cert.pk,
                  after={'level': level, 'number': cert.number,
                         'learner_id': learner.pk, 'queued_existing': True,
                         'exam_override': not passed, 'note': note})
        else:
            number = f'NAMETS-L{level}-' + secrets.token_hex(4).upper()
            meta = {
                'study_level': level,
                'course_completion_only': True,
                'label': f'Level {level} course completion',
                'level_name': LEVEL_NAMES.get(level, ''),
                'exam_passed': passed,
                **award_meta,
            }
            cert = Certificate.objects.create(
                user=learner, kind=Certificate.KIND_PATH, number=number,
                status=Certificate.STATUS_PENDING, score=None,
                requested_at=now, issued_at=None, metadata=meta,
            )
            audit(actor, 'certificate_award', 'Certificate', cert.pk,
                  after={'level': level, 'number': number,
                         'learner_id': learner.pk, 'queued_existing': False,
                         'exam_override': not passed, 'note': note})

    _notify_reviewers_awarded(cert, actor)
    _notify_learner(
        cert, 'Certificate added for sign-off',
        f'Your Level {level} Study Hub certificate ({cert.number}) was added '
        'to the sign-off queue. You can download it once both the Wakeel and '
        'the Secretary General approve.')
    invalidate_member(learner)
    return cert


def _notify_learner(cert, title, message):
    from namets_notifications.models import Notification
    Notification.objects.create(
        recipient=cert.user, notification_type='governance',
        title=title, message=message,
        admin_link='/islam/studyhub#certificates')


# ---------------------------------------------------------------------------
# Approvals / snapshots
# ---------------------------------------------------------------------------
def _latest_approvals(cert):
    latest = {}
    for row in cert.approvals.order_by('decided_at', 'id'):
        latest[row.role] = row
    return latest


def approval_state(cert):
    rows = _latest_approvals(cert)
    state = {}
    for role in ROLE_ORDER:
        row = rows.get(role)
        state[role] = {
            'role': role,
            'title': ROLE_TITLES[role],
            'decision': row.decision if row else None,
            'approver_name': row.approver_name if row else '',
            'decided_at': _dt(row.decided_at) if row else None,
            'note': row.note if row else '',
            'has_signature': bool(row and row.signature_data) if row else False,
        }
    return state


def signatory_status():
    """Current office holders and whether each office has an active signature."""
    out = {}
    from accounts import signatures
    for role in ROLE_ORDER:
        holders = list(role_holders(role))
        with_sig = [h for h in holders if signatures.active_for(h) is not None]
        out[role] = {
            'role': role,
            'title': ROLE_TITLES[role],
            'office': ROLE_OFFICES[role],
            'holders': [{
                'id': h.pk, 'name': h.get_full_name() or h.email,
                'email': h.email,
                'has_signature': signatures.active_for(h) is not None,
            } for h in holders],
            'has_holder': bool(holders),
            'has_signature': bool(with_sig),
        }
    return out


def build_signatories_preview():
    """Signatories for previews: current office holders and signatures."""
    from accounts import signatures
    status = signatory_status()
    out = {}
    for role in ROLE_ORDER:
        holders = list(role_holders(role))
        signer = next((h for h in holders if signatures.active_for(h)), None)
        if signer is None and holders:
            signer = holders[0]
        payload = None
        if signer is not None:
            sig = signatures.active_for(signer)
            if sig and sig.image:
                png = bytes(sig.image)
                payload = {
                    'png_base64': base64.b64encode(png).decode('ascii'),
                    'sha256': hashlib.sha256(png).hexdigest(),
                    'signature_id': sig.pk,
                }
        out[role] = {
            'role': role,
            'name': (signer.get_full_name() or signer.email) if signer else '',
            'email': signer.email if signer else '',
            'office': ROLE_OFFICES[role],
            'title': (DEFAULT_DESIGN['wakeel_title'] if role == ROLE_WAKEEL
                      else DEFAULT_DESIGN['secretary_general_title']),
            'signature_png': payload['png_base64'] if payload else '',
            'signature_sha256': payload['sha256'] if payload else '',
            'has_signature': bool(payload),
            'signed_at': None,
        }
    return out


def build_design_snapshot(cert):
    design = design_for_certificate(cert)
    award_fields_preview = award_fields(cert, design)
    design = localized_design(design, award=bool(award_fields_preview.get('category')))
    approvals = _latest_approvals(cert)
    signatories = {}
    preview = build_signatories_preview() if (
        cert.kind == Certificate.KIND_AWARD and not approvals) else None
    for role in ROLE_ORDER:
        row = approvals.get(role)
        signed_at = _dt(row.decided_at) if row else None
        if preview is not None:
            # Awards carry the current Wakeel / Secretary General signatures
            # frozen at verification time (single approval, no dual sign-off).
            pv = preview.get(role) or {}
            signatories[role] = {
                'role': role,
                'name': pv.get('name') or '',
                'email': pv.get('email') or '',
                'approver_id': None,
                'office': ROLE_OFFICES[role],
                'title': (design.get('wakeel_title') if role == ROLE_WAKEEL
                          else design.get('secretary_general_title')) or ROLE_TITLES[role],
                'signature_png': pv.get('signature_png') or '',
                'signature_sha256': pv.get('signature_sha256') or '',
                'has_signature': bool(pv.get('signature_png')),
                'signed_at': _dt(cert.issued_at),
            }
            continue
        signatories[role] = {
            'role': role,
            'name': (row.approver_name if row else ''),
            'email': (row.approver.email if row and row.approver_id else ''),
            'approver_id': row.approver_id if row else None,
            'office': ROLE_OFFICES[role],
            'title': (design.get('wakeel_title') if role == ROLE_WAKEEL
                      else design.get('secretary_general_title')) or ROLE_TITLES[role],
            'signature_png': row.signature_data if row else '',
            'signature_sha256': row.signature_sha256 if row else '',
            'has_signature': bool(row and row.signature_data),
            'signed_at': signed_at,
        }
    level = certificate_level(cert)
    issued_at = cert.issued_at or timezone.now()
    learner = recipient_snapshot(cert)
    learner['id'] = cert.user_id
    award = award_fields(cert, design)
    return {
        'version': 2 if design.get('canvas') else 1,
        'design': design,
        'number': cert.number,
        'issued_at': issued_at.isoformat(),
        'learner': learner,
        'award': award,
        'level': level,
        'level_title': level_title(level),
        'score': cert.score,
        'signatories': signatories,
        'verify_url': canvas_lib.verify_url_for(cert.number),
    }


def _resolve_approval_role(cert, user, role_param, approvals):
    held = roles_for_user(user)
    if not held:
        raise CertificateError(
            'Only the Wakeel or the Secretary General can sign off certificates.',
            403, 'forbidden')
    requested = None
    if role_param:
        raw = str(role_param).strip().lower()
        requested = OFFICE_ROLES.get(raw) or (raw if raw in ROLE_ORDER else None)
        if requested not in held:
            raise CertificateError(
                'You do not hold that office, so you cannot sign as it.', 403, 'forbidden')
    if requested:
        if approvals.get(requested) and approvals[requested].decision == CertificateApproval.DECISION_APPROVED:
            raise CertificateError(
                f'You have already approved this certificate as {ROLE_TITLES[requested]}.',
                409, 'already_approved')
        return requested
    pending_roles = [r for r in held if not (
        approvals.get(r) and approvals[r].decision == CertificateApproval.DECISION_APPROVED)]
    if not pending_roles:
        raise CertificateError(
            'You have already approved this certificate.', 409, 'already_approved')
    if len(pending_roles) > 1:
        raise CertificateError(
            'You hold both offices — choose which office you are signing as.',
            400, 'role_required')
    return pending_roles[0]


@transaction.atomic
def decide_certificate(cert, user, decision, role=None, note=''):
    decision = str(decision or '').strip().lower()
    aliases = {'approve': CertificateApproval.DECISION_APPROVED,
               'reject': CertificateApproval.DECISION_REJECTED,
               'revoke': CertificateApproval.DECISION_REVOKED}
    decision = aliases.get(decision, decision)
    if decision not in (CertificateApproval.DECISION_APPROVED,
                        CertificateApproval.DECISION_REJECTED,
                        CertificateApproval.DECISION_REVOKED):
        raise CertificateError('Invalid decision.', 400, 'invalid_decision')
    note = str(note or '').strip()[:1000]
    cert = (Certificate.objects.select_for_update()
            .select_related('user').get(pk=cert.pk))
    approvals = _latest_approvals(cert)
    now = timezone.now()

    if decision == CertificateApproval.DECISION_REVOKED:
        if not (can_manage_certificates(user) or roles_for_user(user)):
            raise CertificateError('Forbidden.', 403, 'forbidden')
        if cert.status != Certificate.STATUS_APPROVED:
            raise CertificateError('Only an approved certificate can be revoked.', 409, 'not_approved')
        cert.status = Certificate.STATUS_REVOKED
        cert.save(update_fields=['status', 'updated_at'])
        CertificateReview.objects.create(
            certificate=cert, reviewer=user, decision=Certificate.STATUS_REVOKED, note=note)
        audit(user, 'certificate_revoke', 'Certificate', cert.pk,
              before={'status': 'approved'}, after={'status': 'revoked', 'note': note})
        _notify_learner(cert, 'Certificate revoked',
                        f'Your certificate {cert.number} was revoked. Contact the Islam Center office for details.')
        invalidate_member(cert.user)
        return cert

    if decision == CertificateApproval.DECISION_REJECTED:
        held = roles_for_user(user)
        if not (held or can_manage_certificates(user)):
            raise CertificateError('Forbidden.', 403, 'forbidden')
        if cert.status not in (Certificate.STATUS_PENDING,):
            raise CertificateError('Only a pending certificate can be rejected.', 409, 'not_pending')
        if held:
            reject_role = None
            if role:
                raw = str(role).strip().lower()
                reject_role = OFFICE_ROLES.get(raw) or (raw if raw in ROLE_ORDER else None)
                if reject_role not in held:
                    raise CertificateError('You do not hold that office.', 403, 'forbidden')
            else:
                reject_role = held[0]
            CertificateApproval.objects.create(
                certificate=cert, role=reject_role,
                decision=CertificateApproval.DECISION_REJECTED,
                approver=user, approver_name=user.get_full_name() or user.email,
                note=note)
        cert.status = Certificate.STATUS_REJECTED
        cert.save(update_fields=['status', 'updated_at'])
        CertificateReview.objects.create(
            certificate=cert, reviewer=user, decision=Certificate.STATUS_REJECTED, note=note)
        audit(user, 'certificate_reject', 'Certificate', cert.pk,
              after={'note': note})
        _notify_learner(cert, 'Certificate request declined',
                        f'Your certificate request {cert.number} was declined.' +
                        (f' Reason: {note}' if note else ''))
        invalidate_member(cert.user)
        return cert

    # ---- approve ----
    if cert.status == Certificate.STATUS_APPROVED:
        raise CertificateError('This certificate has already been issued.', 409, 'already_issued')
    if cert.status != Certificate.STATUS_PENDING:
        raise CertificateError(
            f'This certificate is {cert.status} and cannot be approved.', 409, 'not_pending')
    if cert.requested_at is None:
        raise CertificateError(
            'The learner has not requested this certificate yet.', 400, 'not_requested')
    sign_role = _resolve_approval_role(cert, user, role, approvals)
    from accounts import signatures
    try:
        sig = signatures.require_active_signature(user, 'certificate approval')
    except Exception as exc:
        msg = getattr(exc, 'messages', None)
        raise CertificateError(
            (msg[0] if msg else str(exc)),
            400, 'signature_required')
    png = bytes(sig.image)
    b64 = base64.b64encode(png).decode('ascii')
    sha = hashlib.sha256(png).hexdigest()
    row = CertificateApproval.objects.create(
        certificate=cert, role=sign_role,
        decision=CertificateApproval.DECISION_APPROVED,
        approver=user, approver_name=user.get_full_name() or user.email,
        note=note, signature_data=b64, signature_sha256=sha)
    approvals[sign_role] = row
    audit(user, 'certificate_approve', 'Certificate', cert.pk,
          after={'role': sign_role, 'signature_sha256': sha})

    both = all(
        approvals.get(r) and approvals[r].decision == CertificateApproval.DECISION_APPROVED
        for r in ROLE_ORDER
    )
    if both:
        cert.status = Certificate.STATUS_APPROVED
        cert.approved_by = user
        cert.approved_at = now
        cert.issued_at = now
        cert.design_snapshot = build_design_snapshot(cert)
        cert.save(update_fields=['status', 'approved_by', 'approved_at',
                                 'issued_at', 'design_snapshot', 'updated_at'])
        CertificateReview.objects.create(
            certificate=cert, reviewer=user, decision=Certificate.STATUS_APPROVED,
            note=note or 'Both the Wakeel and Secretary General approved.')
        audit(user, 'certificate_issue', 'Certificate', cert.pk,
              after={'number': cert.number, 'level': certificate_level(cert)})
        _notify_learner(cert, 'Certificate ready to download',
                        f'Your {level_label(certificate_level(cert))} certificate {cert.number} '
                        'has been signed by both offices and is ready to download and print.')
    else:
        cert.save(update_fields=['updated_at'])
    invalidate_member(cert.user)
    return cert


# ---------------------------------------------------------------------------
# Serialisation
# ---------------------------------------------------------------------------
def is_download_ready(cert):
    if cert.status != Certificate.STATUS_APPROVED:
        return False
    if cert.kind == Certificate.KIND_AWARD:
        return True
    latest = _latest_approvals(cert)
    return all(
        latest.get(role) and latest[role].decision == CertificateApproval.DECISION_APPROVED
        and latest[role].signature_data
        for role in ROLE_ORDER
    )


def decision_options_for(cert, user):
    """Which decision buttons the given user may act on for this certificate.

    Awards are verified in one step by certificate managers; Study Hub
    certificates use the dual Wakeel / Secretary General sign-off and the
    learner must have requested the certificate first.
    """
    if not user or not getattr(user, 'is_authenticated', False):
        return {'options': [], 'roles': []}
    if cert.kind == Certificate.KIND_AWARD:
        if not can_manage_certificates(user):
            return {'options': [], 'roles': []}
        if cert.status == Certificate.STATUS_PENDING:
            return {'options': ['approved', 'rejected'], 'roles': []}
        if cert.status == Certificate.STATUS_APPROVED:
            return {'options': ['revoked'], 'roles': []}
        return {'options': [], 'roles': []}
    held = roles_for_user(user)
    manager = can_manage_certificates(user)
    if cert.status == Certificate.STATUS_APPROVED:
        return {'options': ['revoked'] if (manager or held) else [], 'roles': []}
    if cert.status != Certificate.STATUS_PENDING:
        return {'options': [], 'roles': []}
    approvals = _latest_approvals(cert)
    pending_roles = [
        r for r in held
        if not (approvals.get(r) and
                approvals[r].decision == CertificateApproval.DECISION_APPROVED)
    ]
    options = []
    if cert.requested_at is not None and pending_roles:
        options.append('approved')
    if manager or held:
        options.append('rejected')
    return {
        'options': options,
        'roles': pending_roles if cert.requested_at is not None else [],
    }


def serialize_certificate(cert, *, admin=False, design=False,
                          include_approvals=True, include_signatories=False,
                          actor=None):
    state = approval_state(cert)
    level = certificate_level(cert)
    award_design = design_for_certificate(cert) if cert.kind == Certificate.KIND_AWARD else None
    award = award_fields(cert, award_design)
    recipient = recipient_snapshot(cert)
    data = {
        'id': cert.pk,
        'number': cert.number,
        'kind': cert.kind,
        'status': cert.status,
        'score': cert.score,
        'level': level,
        'level_title': level_title(level) if level else '',
        'kind_label': ('Study Hub Level Certificate' if level else
                       'Award certificate' if cert.kind == Certificate.KIND_AWARD
                       else cert.get_kind_display()),
        'module': cert.module.title if cert.module_id else '',
        'path': cert.path.title if cert.path_id else level_title(level) if level else '',
        'metadata': cert.metadata or {},
        'issued_at': _dt(cert.issued_at),
        'requested_at': _dt(cert.requested_at),
        'created_at': _dt(cert.created_at),
        'approved_at': _dt(cert.approved_at),
        'published_at': _dt(cert.published_at),
        'is_published': bool(cert.is_published),
        'published': bool(cert.is_published),
        'is_award': cert.kind == Certificate.KIND_AWARD,
        'award_title': award['title'],
        'title': award['title'],
        'category': award['category'],
        'category_label': award['category_label'],
        'reason': award['reason'],
        'group': award['group'],
        'group_label': award['group_label'],
        'design_id': award['design_id'],
        'design_name': award['design_name'],
        'ready_to_download': is_download_ready(cert),
        'requested': cert.requested_at is not None,
        'owner': {
            'id': cert.user_id,
            'name': learner_name(cert),
            'email': cert.user.email,
            'matric_number': recipient.get('matric_number', ''),
            'department': recipient.get('department', ''),
            'level': recipient.get('level', ''),
            'kind': recipient.get('kind', ''),
            'kind_label': recipient.get('kind_label', ''),
            'office': recipient.get('office', ''),
            'role_title': recipient.get('role_title', ''),
        },
    }
    if actor is not None:
        decisions = decision_options_for(cert, actor)
        data['can_decide'] = bool(decisions['options'])
        data['decision_options'] = decisions['options']
        data['sign_roles'] = decisions['roles']
    if include_approvals:
        data['approvals'] = state
    if include_signatories:
        data['signatory_status'] = signatory_status()
    if design:
        data['design'] = get_active_design()
        data['signatories_preview'] = build_signatories_preview()
    if admin:
        data['user'] = learner_name(cert)
        data['email'] = cert.user.email
        data['matric_number'] = getattr(cert.user, 'matric_number', '')
    return data


def serialize_learner_certificates(user):
    """Everything the Study Hub needs: eligibility per level + cert state."""
    passed = {}
    done = passed_levels(user)
    for level in range(1, 7):
        passed[level] = level in done
    passed[TAJWEED_LEVEL] = has_passed_level(user, TAJWEED_LEVEL)
    certs = list(
        Certificate.objects.filter(user=user)
        .select_related('user', 'user__department', 'module', 'path')
        .prefetch_related('approvals__approver')
        .order_by('-created_at', '-id')
    )
    by_level = {}
    for cert in certs:
        lvl = certificate_level(cert)
        if lvl and lvl not in by_level:
            by_level[lvl] = cert
    levels = []
    for level in range(1, 8):
        cert = by_level.get(level)
        if level == TAJWEED_LEVEL and not (cert or passed[level]):
            continue
        levels.append({
            'level': level,
            'name': LEVEL_NAMES[level],
            'title': 'Tajweed course' if level == TAJWEED_LEVEL else level_title(level),
            'exam_passed': passed[level],
            'certificate': serialize_certificate(cert) if cert else None,
            'can_request': bool(
                (cert is None and passed[level]) or
                (cert and cert.requested_at is None and
                 cert.status == Certificate.STATUS_PENDING)),
            'requested': bool(cert and cert.requested_at is not None),
            'ready': bool(cert and is_download_ready(cert)),
        })
    design = get_active_design()
    return {
        'levels': levels,
        'certificates': [serialize_certificate(c) for c in certs],
        'design': design,
        'signatories': {
            role: {
                'title': ROLE_TITLES[role],
                'holder': (role_holders(role).first().get_full_name()
                           or role_holders(role).first().email)
                          if role_holders(role).exists() else '',
            }
            for role in ROLE_ORDER
        },
        'signatory_status': signatory_status(),
    }


def certificate_context(cert_or_snapshot, *, preview=False):
    """Normalised data used by the PDF renderer and tests.

    Accepts either a ``Certificate`` (issued or preview) or an already
    frozen ``design_snapshot`` dict. Issued certificates always render from
    their snapshot so later design/signature changes never alter them.
    """
    if isinstance(cert_or_snapshot, dict):
        snap = cert_or_snapshot
        return snap
    cert = cert_or_snapshot
    snap = cert.design_snapshot if cert.design_snapshot else None
    if snap and snap.get('design') and snap.get('signatories'):
        return snap
    # Preview / pending certificate — build live context.
    design = design_for_certificate(cert)
    award = award_fields(cert, design)
    design = localized_design(design, award=bool(award.get('category')))
    learner = recipient_snapshot(cert)
    learner['id'] = cert.user_id
    level = certificate_level(cert)
    if preview:
        signatories = build_signatories_preview()
        for sig in signatories.values():
            title = (design.get('wakeel_title') if sig['role'] == ROLE_WAKEEL
                     else design.get('secretary_general_title')) or sig['title']
            sig['title'] = title
        issued_at = cert.issued_at or timezone.now()
        return {
            'version': 2 if design.get('canvas') else 1,
            'design': design,
            'number': cert.number,
            'issued_at': issued_at.isoformat(),
            'learner': learner,
            'award': award,
            'level': level,
            'level_title': level_title(level),
            'score': cert.score,
            'signatories': signatories,
            'verify_url': canvas_lib.verify_url_for(cert.number),
        }
    # Legacy approved certificate issued before the snapshot existed.
    issued_at = cert.issued_at or cert.created_at or timezone.now()
    sigs = {}
    latest = _latest_approvals(cert)
    for role in ROLE_ORDER:
        row = latest.get(role)
        sigs[role] = {
            'role': role,
            'name': row.approver_name if row else '',
            'office': ROLE_OFFICES[role],
            'title': (design.get('wakeel_title') if role == ROLE_WAKEEL
                      else design.get('secretary_general_title')),
            'signature_png': row.signature_data if row else '',
            'signature_sha256': row.signature_sha256 if row else '',
            'has_signature': bool(row and row.signature_data),
            'signed_at': _dt(row.decided_at) if row else None,
        }
    return {
        'version': 2 if design.get('canvas') else 1,
        'design': design,
        'number': cert.number,
        'issued_at': issued_at.isoformat(),
        'learner': learner,
        'award': award,
        'level': level,
        'level_title': level_title(level),
        'score': cert.score,
        'signatories': sigs,
        'verify_url': canvas_lib.verify_url_for(cert.number),
    }
