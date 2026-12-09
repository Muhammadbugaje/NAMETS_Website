"""Import 'Umdat al-Ahkam (عمدة الأحكام) as its own hadith collection.

Arabic source: bundled ``islamcenter/data/umdatul_ahkam.json`` (414
narrations, 19 kutub / 80 abwab, fully vocalised; the classical text of
Imam 'Abd al-Ghani al-Maqdisi, d. 600 AH). Every narration in the book is
drawn from Sahih al-Bukhari and/or Sahih Muslim, so the English
translation is matched from those two collections already in the library
by Arabic-text containment (the narrator/hint fields make this reliable:
~99% match). Unmatched rows keep an empty translation rather than a guess.

Idempotent: re-running updates chapters/translations in place.
"""
import collections
import difflib
import json
import re
import unicodedata
from pathlib import Path

from django.core.management.base import BaseCommand

DEFAULT_FILE = Path(__file__).resolve().parents[2] / 'data' / 'umdatul_ahkam.json'

# (kitab_en, bab_en) in the dataset's encounter order (80 chapters).
CHAPTER_TITLES = [
    ('Kitab al-Taharah (Purification)', 'Introduction'),
    ('Kitab al-Taharah (Purification)', 'Istinjah — cleansing oneself'),
    ('Kitab al-Taharah (Purification)', 'The miswak (tooth-stick)'),
    ('Kitab al-Taharah (Purification)', 'Wiping over socks and footwear'),
    ('Kitab al-Taharah (Purification)', 'Madhy and related discharges'),
    ('Kitab al-Taharah (Purification)', 'Janabah (major impurity)'),
    ('Kitab al-Taharah (Purification)', 'Tayammum (dry ablution)'),
    ('Kitab al-Taharah (Purification)', 'Menstruation'),
    ('Kitab al-Salah (Prayer)', 'Prayer times'),
    ('Kitab al-Salah (Prayer)', 'Virtue and obligation of praying in congregation'),
    ('Kitab al-Salah (Prayer)', 'The adhan (call to prayer)'),
    ('Kitab al-Salah (Prayer)', 'Facing the qiblah'),
    ('Kitab al-Salah (Prayer)', 'The rows'),
    ('Kitab al-Salah (Prayer)', 'The imam'),
    ('Kitab al-Salah (Prayer)', 'How the Prophet ﷺ prayed'),
    ('Kitab al-Salah (Prayer)', 'Tranquility in bowing and prostration is obligatory'),
    ('Kitab al-Salah (Prayer)', 'Recitation in prayer'),
    ('Kitab al-Salah (Prayer)', 'Not reciting the basmalah aloud'),
    ('Kitab al-Salah (Prayer)', 'The prostration of forgetfulness'),
    ('Kitab al-Salah (Prayer)', 'Passing in front of a person praying'),
    ('Kitab al-Salah (Prayer)', 'General rulings on prayer'),
    ('Kitab al-Salah (Prayer)', 'The tashahhud'),
    ('Kitab al-Salah (Prayer)', 'The witr prayer'),
    ('Kitab al-Salah (Prayer)', 'Remembrance after the prayer'),
    ('Kitab al-Salah (Prayer)', 'Combining two prayers while travelling'),
    ('Kitab al-Salah (Prayer)', 'Shortening the prayer while travelling'),
    ('Kitab al-Salah (Prayer)', 'Jumu‘ah (Friday prayer)'),
    ('Kitab al-Salah (Prayer)', 'The two Eids'),
    ('Kitab al-Salah (Prayer)', 'The eclipse prayer'),
    ('Kitab al-Salah (Prayer)', 'The rain-seeking prayer (istisqa)'),
    ('Kitab al-Salah (Prayer)', 'The fear prayer'),
    ('Kitab al-Jana’iz (Funerals)', 'Introduction'),
    ('Kitab al-Zakah (Zakat)', 'Introduction'),
    ('Kitab al-Zakah (Zakat)', 'Zakat al-Fitr'),
    ('Kitab al-Siyam (Fasting)', 'Introduction'),
    ('Kitab al-Siyam (Fasting)', 'Fasting while travelling and related rulings'),
    ('Kitab al-Siyam (Fasting)', 'The best days to fast and related rulings'),
    ('Kitab al-Siyam (Fasting)', 'Laylat al-Qadr (the Night of Decree)'),
    ('Kitab al-Siyam (Fasting)', 'I‘tikaf (retreat in the mosque)'),
    ('Kitab al-Hajj (Hajj)', 'The miqat (stations for entering ihram)'),
    ('Kitab al-Hajj (Hajj)', 'What the muhrim may wear'),
    ('Kitab al-Hajj (Hajj)', 'The fidyah (expiation)'),
    ('Kitab al-Hajj (Hajj)', 'The sanctity of Makkah'),
    ('Kitab al-Hajj (Hajj)', 'What may be killed'),
    ('Kitab al-Hajj (Hajj)', 'Entering Makkah'),
    ('Kitab al-Hajj (Hajj)', 'Tamattu‘'),
    ('Kitab al-Hajj (Hajj)', 'The hady (sacrificial animal)'),
    ('Kitab al-Hajj (Hajj)', 'Ghusl for the muhrim'),
    ('Kitab al-Hajj (Hajj)', 'Changing Hajj to ‘Umrah (faskh)'),
    ('Kitab al-Hajj (Hajj)', 'A muhrim eating game hunted by a halal person'),
    ('Kitab al-Buyu‘ (Transactions)', 'Introduction'),
    ('Kitab al-Buyu‘ (Transactions)', 'Transactions that are prohibited'),
    ('Kitab al-Buyu‘ (Transactions)', 'Al-‘araya and related cases'),
    ('Kitab al-Buyu‘ (Transactions)', 'Salam (forward sale)'),
    ('Kitab al-Buyu‘ (Transactions)', 'Conditions in a sale'),
    ('Kitab al-Buyu‘ (Transactions)', 'Riba and currency exchange'),
    ('Kitab al-Buyu‘ (Transactions)', 'Pledge (rahn) and related rulings'),
    ('Kitab al-Buyu‘ (Transactions)', 'Found property (luqatah)'),
    ('Kitab al-Buyu‘ (Transactions)', 'Wills and testaments'),
    ('Kitab al-Buyu‘ (Transactions)', 'Inheritance shares (fara’id)'),
    ('Kitab al-Nikah (Marriage)', 'Introduction'),
    ('Kitab al-Nikah (Marriage)', 'The mahr (dowry)'),
    ('Kitab al-Talaq (Divorce)', 'Introduction'),
    ('Kitab al-Talaq (Divorce)', 'The ‘iddah (waiting period)'),
    ('Kitab al-Li‘an (Mutual Imprecation)', 'Introduction'),
    ('Kitab al-Rada‘ (Suckling)', 'Introduction'),
    ('Kitab al-Qisas (Retaliation)', 'Introduction'),
    ('Kitab al-Hudud (Prescribed Punishments)', 'Introduction'),
    ('Kitab al-Hudud (Prescribed Punishments)', 'The punishment for theft'),
    ('Kitab al-Hudud (Prescribed Punishments)', 'The punishment for wine-drinking'),
    ('Kitab al-Ayman wa’l-Nudhur (Oaths & Vows)', 'Introduction'),
    ('Kitab al-Ayman wa’l-Nudhur (Oaths & Vows)', 'Vows (nudhur)'),
    ('Kitab al-Ayman wa’l-Nudhur (Oaths & Vows)', 'Judging between people (qada)'),
    ('Kitab al-At‘imah (Foods)', 'Introduction'),
    ('Kitab al-At‘imah (Foods)', 'Hunting'),
    ('Kitab al-At‘imah (Foods)', 'Sacrifices (adahi)'),
    ('Kitab al-Ashribah (Drinks)', 'Introduction'),
    ('Kitab al-Libas (Clothing)', 'Introduction'),
    ('Kitab al-Jihad (Jihad)', 'Introduction'),
    ('Kitab al-‘Itq (Manumission)', 'Introduction'),
]


def _norm(text):
    text = unicodedata.normalize('NFKD', text or '')
    text = ''.join(c for c in text if unicodedata.category(c) != 'Mn')
    text = text.translate(str.maketrans({
        'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي',
    }))
    text = re.sub(r'[^0-9a-z؀-ۿ ]', ' ', text)
    return re.sub(r'\s+', ' ', text).strip()


def _containment(query_tokens, book_tokens):
    if not query_tokens or not book_tokens:
        return 0.0
    sm = difflib.SequenceMatcher(None, query_tokens, book_tokens, autojunk=False)
    matched = sum(b.size for b in sm.get_matching_blocks())
    return matched / max(1, len(query_tokens))


class Command(BaseCommand):
    help = 'Import Umdat al-Ahkam (Arabic, chapter by chapter) with matched English from Bukhari/Muslim.'

    def add_arguments(self, parser):
        parser.add_argument('--file', default=str(DEFAULT_FILE))

    def handle(self, *args, **options):
        from islamcenter.models import Hadith, HadithChapter, HadithCollection

        raw = json.loads(Path(options['file']).read_text(encoding='utf-8'))
        collection, _ = HadithCollection.objects.update_or_create(
            slug='umdatul-ahkam',
            defaults={
                'name_en': 'Umdat al-Ahkam',
                'name_ar': 'عمدة الأحكام',
                'author': 'Imam ‘Abd al-Ghani al-Maqdisi (d. 600 AH)',
                'authenticity': 'From Sahih al-Bukhari & Sahih Muslim',
                'source_url': '',
                'license': 'Classical text (Imam al-Maqdisi); English matched from the Sahih collections in the NAMETS library',
                'order': 10,
            })

        # Encounter-order chapters.
        chapter_keys = []
        for row in raw:
            key = (row.get('kitab_name', ''), row.get('bab_name', ''))
            if key not in chapter_keys:
                chapter_keys.append(key)
        if len(chapter_keys) != len(CHAPTER_TITLES):
            self.stdout.write(self.style.WARNING(
                f'chapter count {len(chapter_keys)} != titles {len(CHAPTER_TITLES)}; titles may misalign'))
        chapters = {}
        for idx, (kitab_ar, bab_ar) in enumerate(chapter_keys, start=1):
            kit_en, bab_en = CHAPTER_TITLES[idx - 1] if idx <= len(CHAPTER_TITLES) else (kitab_ar, bab_ar)
            chapter, _ = HadithChapter.objects.update_or_create(
                collection=collection, number=idx,
                defaults={
                    'title_en': f'{kit_en} — {bab_en}'[:300],
                    'title_ar': f'{kitab_ar}: {bab_ar}'[:300],
                })
            chapters[(kitab_ar, bab_ar)] = chapter

        # English matching pool: Sahih al-Bukhari + Sahih Muslim already imported.
        pool = []
        index = collections.defaultdict(list)
        qs = (Hadith.objects.filter(collection__slug__in=('bukhari', 'muslim'))
              .exclude(translation='')
              .values_list('collection__slug', 'number_in_book', 'arabic', 'translation'))
        for slug, num, arabic, translation in qs.iterator(chunk_size=1000):
            toks = _norm(arabic).split()
            pos = len(pool)
            pool.append((slug, num, toks, set(toks), translation))
            for tok in set(toks):
                if len(tok) >= 3:
                    index[tok].append(pos)
        self.stdout.write(f'matching pool: {len(pool)} narrations')

        created = updated = matched = 0
        for row in raw:
            number = int(row.get('id') or 0)
            if not number:
                continue
            hint_tokens = _norm(row.get('hint') or '').split()
            content = re.sub(r'\s+', ' ', row.get('content') or '').strip()
            m = re.search(r'«(.+?)»', row.get('content') or '', re.S)
            matn_tokens = _norm(m.group(1)).split()[:25] if m else hint_tokens
            cand = collections.Counter()
            for tok in set(hint_tokens[:10]):
                if len(tok) >= 3:
                    for pos in index.get(tok, [])[:6000]:
                        cand[pos] += 1
            best_score, best = 0.0, None
            for pos, _hits in cand.most_common(80):
                slug, num, toks, _tset, translation = pool[pos]
                score = max(_containment(hint_tokens, toks), _containment(matn_tokens, toks))
                if score > best_score:
                    best_score, best = score, (slug, num, translation)
            translation = ''
            source = ''
            if best and best_score >= 0.5:
                translation = re.sub(r'\s+', ' ', best[2] or '').strip()
                source = f'{best[0]} {best[1]}'
                matched += 1
            chapter = chapters.get((row.get('kitab_name', ''), row.get('bab_name', '')))
            _obj, was_created = Hadith.objects.update_or_create(
                collection=collection, number_in_book=number,
                defaults={
                    'chapter': chapter,
                    'arabic': content,
                    'translation': translation,
                    'translator': (f'Matched from Sahih collection in the NAMETS library ({source})'
                                   if source else ''),
                    'grade': 'Sahihain',
                    'graded_by': 'Selections from Sahih al-Bukhari & Sahih Muslim',
                    'is_publishable': True,
                    'source_url': '',
                    'import_batch': 'umdatul-2026-12',
                })
            created += int(was_created)
            updated += int(not was_created)
        self.stdout.write(self.style.SUCCESS(
            f'Umdat al-Ahkam done: {created} created, {updated} updated, '
            f'{matched}/{len(raw)} English translations matched.'))
