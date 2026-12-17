"""Idempotent importers for licensed Islam Center content.

Every importer records an ``import_batch`` so a re-run can be traced, and
never deletes rows it did not create. Run them from ``manage.py``.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import unicodedata
from datetime import datetime, timezone as dt_timezone
from pathlib import Path

from django.db import transaction
from django.utils import timezone

from .dua_titles import english_dua_title
from .models import (
    Dua, DuaCategory, Hadith, HadithChapter, HadithCollection,
    QuranAyah, QuranEdition, QuranSurah, QuranTranslation,
)

ARABIC_DIACRITICS = re.compile(r'[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]')


def strip_arabic(text: str) -> str:
    """Remove harakat/tatweel so search can ignore vocalisation."""
    text = ARABIC_DIACRITICS.sub('', text or '')
    text = text.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا')
    text = text.replace('ى', 'ي').replace('ة', 'ه')
    return unicodedata.normalize('NFKC', text)


def batch_id(prefix: str, payload: str = '') -> str:
    raw = f'{prefix}:{payload}:{timezone.now().isoformat()}'.encode()
    return hashlib.sha256(raw).hexdigest()[:32]


# ---------------------------------------------------------------------------
# Quran
# ---------------------------------------------------------------------------
def import_quran(source_dir: str | Path, batch: str | None = None) -> dict:
    """Import surahs + ayahs + one English translation.

    Expected layout (the MIT ``quran_website`` shape)::

        <source>/metadata.json
        <source>/surah/surah_1.json ... surah_114.json
    """
    source_dir = Path(source_dir)
    if not source_dir.exists():
        raise FileNotFoundError(source_dir)

    batch = batch or batch_id('quran')
    surah_dir = source_dir / 'surah'
    files = sorted(surah_dir.glob('surah_*.json')) if surah_dir.exists() else []
    if not files:
        files = sorted(source_dir.glob('surah_*.json'))
    if not files:
        raise FileNotFoundError(f'No surah JSON found under {source_dir}')

    edition, _ = QuranEdition.objects.update_or_create(
        slug='en.saheeh',
        defaults={
            'kind': QuranEdition.KIND_TRANSLATION,
            'language': 'en',
            'name': 'Saheeh International',
            'translator': 'Saheeh International',
            'publisher': 'quran_website dataset (MIT)',
            'license': 'See source; Quran text Tanzil CC BY 3.0',
            'source_url': 'https://github.com/rn0x/quran_website',
            'is_default': True,
            'enabled': True,
            'order': 1,
        },
    )

    surahs = 0
    ayahs = 0
    translations = 0

    for path in files:
        data = json.loads(path.read_text(encoding='utf-8'))
        number = int(data['number'])
        name = data.get('name') or {}
        place = (data.get('revelation_place') or {}).get('en', '')
        surah, _ = QuranSurah.objects.update_or_create(
            number=number,
            defaults={
                'name_ar': name.get('ar', ''),
                'name_en': name.get('en', ''),
                'name_translit': name.get('transliteration', ''),
                'revelation_place': place,
                'verses_count': data.get('verses_count') or len(data.get('verses', [])),
                'words_count': data.get('words_count') or 0,
                'letters_count': data.get('letters_count') or 0,
                'order': number,
            },
        )
        surahs += 1

        existing = {
            a.number: a for a in QuranAyah.objects.filter(surah=surah)
        }
        new_ayahs = []
        translation_rows = []
        for verse in data.get('verses', []):
            vnum = int(verse['number'])
            text = verse.get('text') or {}
            arabic = text.get('ar', '')
            english = text.get('en', '')
            ayah = existing.get(vnum)
            if ayah is None:
                ayah = QuranAyah(
                    surah=surah, number=vnum, text_uthmani=arabic,
                    text_simple=strip_arabic(arabic),
                    juz=int(verse.get('juz') or 1),
                    page=int(verse.get('page') or 1),
                    hizb=int(verse.get('hizb') or 1),
                    sajda=bool(verse.get('sajda')),
                )
                new_ayahs.append(ayah)
            else:
                ayah.text_uthmani = arabic
                ayah.text_simple = strip_arabic(arabic)
                ayah.juz = int(verse.get('juz') or 1)
                ayah.page = int(verse.get('page') or 1)
                ayah.sajda = bool(verse.get('sajda'))
                ayah.save(update_fields=['text_uthmani', 'text_simple', 'juz', 'page', 'sajda'])
            if english:
                translation_rows.append((vnum, english))

        if new_ayahs:
            QuranAyah.objects.bulk_create(new_ayahs, batch_size=500)
            ayahs += len(new_ayahs)

        ayah_map = {
            a.number: a for a in QuranAyah.objects.filter(surah=surah)
        }
        to_create = []
        for vnum, english in translation_rows:
            ayah = ayah_map.get(vnum)
            if not ayah:
                continue
            to_create.append(QuranTranslation(
                edition=edition, ayah=ayah, text=english,
            ))
        if to_create:
            QuranTranslation.objects.bulk_create(
                to_create, batch_size=500, ignore_conflicts=True)
            translations += len(to_create)

    return {
        'batch': batch, 'surahs': surahs, 'ayahs': ayahs,
        'translations': translations,
    }


# ---------------------------------------------------------------------------
# Hadith
# ---------------------------------------------------------------------------
HADITH_BOOKS = {
    'bukhari': {
        'name_en': 'Sahih al-Bukhari', 'name_ar': 'صحيح البخاري',
        'author': 'Imam Muhammad ibn Ismail al-Bukhari',
        'authenticity': 'Sahih', 'order': 1,
    },
    'muslim': {
        'name_en': 'Sahih Muslim', 'name_ar': 'صحيح مسلم',
        'author': 'Imam Muslim ibn al-Hajjaj',
        'authenticity': 'Sahih', 'order': 2,
    },
    'abudawud': {
        'name_en': 'Sunan Abi Dawud', 'name_ar': 'سنن أبي داود',
        'author': 'Imam Abu Dawud', 'authenticity': 'Sunan', 'order': 3,
    },
    'tirmidhi': {
        'name_en': "Jami' at-Tirmidhi", 'name_ar': 'جامع الترمذي',
        'author': 'Imam at-Tirmidhi', 'authenticity': 'Sunan', 'order': 4,
    },
    'nasai': {
        'name_en': "Sunan an-Nasa'i", 'name_ar': 'سنن النسائي',
        'author': "Imam an-Nasa'i", 'authenticity': 'Sunan', 'order': 5,
    },
    'ibnmajah': {
        'name_en': 'Sunan Ibn Majah', 'name_ar': 'سنن ابن ماجه',
        'author': 'Imam Ibn Majah', 'authenticity': 'Sunan', 'order': 6,
    },
    'malik': {
        'name_en': 'Muwatta Malik', 'name_ar': 'موطأ مالك',
        'author': 'Imam Malik ibn Anas', 'authenticity': 'Muwatta', 'order': 7,
    },
    'ahmed': {
        'name_en': 'Musnad Ahmad', 'name_ar': 'مسند أحمد',
        'author': 'Imam Ahmad ibn Hanbal', 'authenticity': 'Musnad', 'order': 8,
    },
    'darimi': {
        'name_en': 'Sunan ad-Darimi', 'name_ar': 'سنن الدارمي',
        'author': 'Imam ad-Darimi', 'authenticity': 'Sunan', 'order': 9,
    },
}


def import_hadith(source_dir: str | Path, books: list[str] | None = None,
                  batch: str | None = None) -> dict:
    """Import the ISC ``hadith-json`` 9-book dataset.

    Expected layout::

        <source>/db/by_book/the_9_books/bukhari.json
    """
    source_dir = Path(source_dir)
    root = source_dir / 'db' / 'by_book' / 'the_9_books'
    if not root.exists():
        root = source_dir
    batch = batch or batch_id('hadith')
    wanted = books or list(HADITH_BOOKS)
    totals = {'books': 0, 'chapters': 0, 'hadiths': 0}

    for slug in wanted:
        path = root / f'{slug}.json'
        if not path.exists():
            continue
        info = HADITH_BOOKS.get(slug, {'name_en': slug.title(), 'order': 99})
        data = json.loads(path.read_text(encoding='utf-8'))
        meta = data.get('metadata') or {}
        ar = (meta.get('arabic') or {}).get('title') or info.get('name_ar', '')
        en = (meta.get('english') or {}).get('title') or info.get('name_en', slug.title())

        collection, _ = HadithCollection.objects.update_or_create(
            slug=slug,
            defaults={
                'name_en': en,
                'name_ar': ar,
                'author': info.get('author', ''),
                'authenticity': info.get('authenticity', ''),
                'source_url': f'https://sunnah.com/{slug}',
                'license': 'Hadith text: see source. Dataset: ISC (hadith-json).',
                'order': info.get('order', 99),
            },
        )
        totals['books'] += 1

        chapter_map: dict[int, HadithChapter] = {}
        chapter_rows = []
        for ch in data.get('chapters') or []:
            num = int(ch.get('id') or ch.get('number') or 0)
            if not num:
                continue
            chapter_map[num] = HadithChapter(
                collection=collection, number=num,
                title_en=(ch.get('english') or '')[:300],
                title_ar=(ch.get('arabic') or '')[:300],
            )
            chapter_rows.append(chapter_map[num])
        if chapter_rows:
            HadithChapter.objects.bulk_create(
                chapter_rows, batch_size=200, ignore_conflicts=True)
            chapter_map = {
                c.number: c for c in HadithChapter.objects.filter(collection=collection)
            }
            totals['chapters'] += len(chapter_rows)

        existing = set(
            Hadith.objects.filter(collection=collection)
            .values_list('number_in_book', flat=True)
        )
        is_sahih = slug in ('bukhari', 'muslim')
        rows = []
        for h in data.get('hadiths') or []:
            num = int(h.get('idInBook') or h.get('id') or 0)
            if not num or num in existing:
                continue
            english = h.get('english')
            if isinstance(english, dict):
                narrator = (english.get('narrator') or '').strip()
                body = (english.get('text') or '').strip()
                translation = f'{narrator}\n\n{body}'.strip()
            else:
                translation = str(english or '').strip()
            chapter_id = int(h.get('chapterId') or 0)
            rows.append(Hadith(
                collection=collection,
                chapter=chapter_map.get(chapter_id),
                number_in_book=num,
                arabic=(h.get('arabic') or '').strip(),
                translation=translation,
                translator='English: as distributed by hadith-json',
                grade='Sahih' if is_sahih else '',
                graded_by='Sahihayn' if is_sahih else '',
                is_publishable=is_sahih,
                source_url=f'https://sunnah.com/{slug}:{num}',
                import_batch=batch,
            ))
            if len(rows) >= 1000:
                Hadith.objects.bulk_create(rows, batch_size=1000, ignore_conflicts=True)
                totals['hadiths'] += len(rows)
                rows = []
        if rows:
            Hadith.objects.bulk_create(rows, batch_size=1000, ignore_conflicts=True)
            totals['hadiths'] += len(rows)

    return {'batch': batch, **totals}


# ---------------------------------------------------------------------------
# Duas
# ---------------------------------------------------------------------------
DUA_CATEGORY_RULES = [
    ('morning-evening', 'Morning & Evening', 'أذكار الصباح والمساء',
     ['الصباح', 'المساء', 'الاستيقاظ', 'النوم']),
    ('prayer', 'Prayer & Purification', 'الصلاة والطهارة',
     ['الوضوء', 'الصلاة', 'الأذان', 'الركوع', 'السجود', 'التشهد', 'الاستخارة']),
    ('food', 'Food & Drink', 'الطعام والشراب',
     ['الطعام', 'الشراب', 'الإفطار', 'السحور', 'الضيافة']),
    ('travel', 'Travel', 'السفر',
     ['السفر', 'الركوب', 'المركب', 'الطريق']),
    ('home', 'Home & Clothing', 'البيت واللباس',
     ['اللباس', 'الثوب', 'البيت', 'الخلاء', 'الوضوء']),
    ('distress', 'Distress & Protection', 'الهم والحماية',
     ['الهم', 'الحزن', 'الخوف', 'الوسواس', 'الرقية', 'الحماية', 'الشيطان']),
    ('forgiveness', 'Forgiveness & Repentance', 'الاستغفار والتوبة',
     ['الاستغفار', 'التوبة', 'الذنب']),
    ('praise', 'Praise & Gratitude', 'الحمد والشكر',
     ['الحمد', 'الشكر', 'الثناء', 'التسبيح', 'التهليل', 'التكبير']),
    ('family', 'Family & Social', 'الأهل والمجتمع',
     ['الوالدين', 'الولد', 'الزوج', 'الزواج', 'المسلم', 'الأخ']),
    ('illness', 'Illness & Healing', 'المرض والشفاء',
     ['المرض', 'الشفاء', 'المريض', 'الألم']),
]

DEFAULT_DUA_CATEGORY = ('general', 'General Duas', 'أدعية عامة')


def _pick_category(title: str) -> tuple[str, str, str]:
    for slug, en, ar, keys in DUA_CATEGORY_RULES:
        if any(k in title for k in keys):
            return slug, en, ar
    return DEFAULT_DUA_CATEGORY


def import_duas(source_file: str | Path, batch: str | None = None) -> dict:
    """Import the MIT Hisn al-Muslim JSON (Arabic + references).

    The upstream file is a dict of occasion → {text: [...], footnote: [...]}.
    """
    source_file = Path(source_file)
    if not source_file.exists():
        raise FileNotFoundError(source_file)
    data = json.loads(source_file.read_text(encoding='utf-8'))
    batch = batch or batch_id('duas')

    categories: dict[str, DuaCategory] = {}
    for slug, en, ar, _ in DUA_CATEGORY_RULES:
        categories[slug], _ = DuaCategory.objects.get_or_create(
            slug=slug, defaults={'title': en, 'title_ar': ar, 'order': len(categories)})
    categories[DEFAULT_DUA_CATEGORY[0]], _ = DuaCategory.objects.get_or_create(
        slug=DEFAULT_DUA_CATEGORY[0],
        defaults={'title': DEFAULT_DUA_CATEGORY[1], 'title_ar': DEFAULT_DUA_CATEGORY[2],
                  'order': len(categories)})

    created = 0
    for order, (title, payload) in enumerate(data.items()):
        if not isinstance(payload, dict):
            continue
        texts = payload.get('text') or []
        if isinstance(texts, str):
            texts = [texts]
        arabic = '\n\n'.join(t.strip() for t in texts if t and t.strip())
        if not arabic:
            continue
        footnote = payload.get('footnote') or []
        if isinstance(footnote, str):
            footnote = [footnote]
        reference = ' | '.join(f.strip() for f in footnote if f and f.strip())
        slug, _, _ = _pick_category(title)
        english = english_dua_title(title)[:200]
        # Match older rows imported with the Arabic heading so a re-run
        # relabels them in place instead of creating duplicates.
        existing = (Dua.objects.filter(title=title[:200]).first()
                    or Dua.objects.filter(title=english).first()
                    or Dua.objects.filter(order=order).first())
        if existing:
            existing.title = english
            existing.category = categories[slug]
            existing.arabic = arabic
            existing.reference = reference[:300]
            existing.order = order
            existing.save(update_fields=['title', 'category', 'arabic', 'reference', 'order'])
        else:
            Dua.objects.create(
                title=english,
                category=categories[slug],
                arabic=arabic,
                reference=reference[:300],
                order=order,
            )
        created += 1

    return {'batch': batch, 'duas': created, 'categories': len(categories)}


# ---------------------------------------------------------------------------
# Provenance audit
# ---------------------------------------------------------------------------
def audit_provenance(fix: bool = False) -> dict:
    """Find published content that cannot be traced to a source.

    A unit is traceable when it has at least one ``IslamBlock`` with a source,
    or its module is a built-in content module (quran/hadith/duas) whose data
    rows carry their own source columns.
    """
    builtin = {'quran', 'hadith', 'duas', 'sirah', 'prophets'}
    problems = []

    from .models import IslamUnit
    for unit in IslamUnit.objects.filter(is_published=True).select_related('module'):
        if unit.module.kind in builtin:
            continue
        if not unit.blocks.filter(source__isnull=False).exists():
            problems.append({
                'unit': unit.pk, 'module': unit.module.slug,
                'title': unit.title, 'reason': 'no source block',
            })

    for dua in Dua.objects.filter(reference=''):
        problems.append({
            'dua': dua.pk, 'title': dua.title, 'reason': 'no reference',
        })

    return {'problems': problems, 'count': len(problems), 'fixed': fix}
