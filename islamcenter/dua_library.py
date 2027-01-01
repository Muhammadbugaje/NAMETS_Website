"""Load ``data/dua_library.json`` into the dua tables.

The file holds two things: supplications copied from open datasets, each with
its reference, and a list of Quranic supplications given only as verse numbers.
The Arabic of a verse is always read from the site's own Quran text, so it can
never differ from the Quran section.

Sources: fitrahive/dua-dhikr (MIT) and fawazahmed0/hadith-api (Unlicense).
Hadith outside Bukhari and Muslim are included only when graded sahih or hasan
by al-Albani.
"""
import json
from pathlib import Path

from .dua_titles import english_dua_title

DATA = Path(__file__).resolve().parent / 'data' / 'dua_library.json'
TRANSLATION = 'en.saheeh'
# slug: (title, Arabic title, order)
CATEGORIES = {
    'quran': ('From the Quran', 'أدعية من القرآن', 0),
    'morning-evening': ('Morning & Evening', '', 1),
    'sleep': ('Sleep & Waking', '', 2),
    'prayer': ('Prayer & Purification', '', 3),
    'home': ('Home, Mosque & Clothing', '', 4),
    'food': ('Food & Drink', '', 5),
    'travel': ('Travel', '', 6),
    'distress': ('Distress & Protection', '', 7),
    'refuge': ('Seeking Refuge', '', 8),
    'forgiveness': ('Forgiveness & Repentance', '', 9),
    'illness': ('Illness & Healing', '', 10),
    'funeral': ('Funerals & Graves', '', 11),
    'rain': ('Rain & Weather', '', 12),
    'hajj': ('Hajj & Umrah', '', 13),
    'family': ('Family & Social', '', 14),
    'praise': ('Praise & Gratitude', '', 15),
    'general': ('General Duas', '', 16),
}
# Chapters of Hisn al-Muslim that were filed under "General": words in the
# English chapter title, and where a reader would look for them.
MOVES = (
    ('sleep', ('sleep', 'dream', 'during the night', 'night fright')),
    ('rain', ('rain', 'wind blows', 'thunder', 'clear weather', 'crescent')),
    ('funeral', ('deceased', 'dying', 'grave', 'condolence', 'calamity', 'funeral')),
    ('hajj', ('safa', 'arafah', 'black stone', 'pillars', 'mash', 'ihram', 'sacrifice')),
    ('food', ('fast', 'gives a drink', 'first fruits')),
    ('illness', ('sick', 'pain', 'evil eye', 'afflicted with a trial')),
    ('travel', ('travel', 'town', 'mount', 'stopping at a place', 'staying behind')),
    ('home', ('mosque', 'home', 'garment', 'marketplace')),
    ('prayer', ('prostration', 'qunut', 'witr', 'opening the prayer')),
    ('distress', ('enemy', 'ruler', 'fearing a people', 'doubt', 'debt', 'distress', 'difficult',
                  'dislike', 'devils', 'dajjal', 'alarmed', 'angry')),
    ('family', ('newborn', 'children', 'married', 'newlywed', 'sneez', 'favour', 'says ',
                'gathering', 'wealth', 'lender', 'salam', 'reviled')),
    ('forgiveness', ('sin',)),
    ('praise', ('amazed', 'pleasing', 'glorify')),
)


def _verses(ref, models):
    """(arabic, translation, surah) for '2:201' or '3:26-27', or None."""
    surah, _, span = ref.partition(':')
    first, _, last = span.partition('-')
    numbers = list(range(int(first), int(last or first) + 1))
    ayahs = list(models['QuranAyah'].objects.filter(
        surah__number=int(surah), number__in=numbers).select_related('surah').order_by('number'))
    if len(ayahs) != len(numbers):
        return None
    texts = dict(models['QuranTranslation'].objects.filter(
        ayah__in=ayahs, edition__slug=TRANSLATION).values_list('ayah_id', 'text'))
    arabic = ' '.join(f'{a.text_uthmani} ﴿{a.number}﴾' if len(ayahs) > 1 else a.text_uthmani for a in ayahs)
    return arabic, ' '.join(texts.get(a.pk, '') for a in ayahs).strip(), ayahs[0].surah


def _quran_title(ref, text, surah):
    for start in ('Our Lord', 'My Lord', 'O Allah', 'There is no deity', 'Sufficient for us'):
        at = text.find(start)
        if at >= 0:
            words = text[at:].split('.')[0].split('!')[0].strip(' "”')
            return words if len(words) <= 90 else words[:90].rsplit(' ', 1)[0].rstrip(' ,;') + '…'
    return f'{surah.name_translit or surah.name_en} {ref}'


def load(models):
    """Add what is missing and return how many duas were added. Safe to repeat."""
    Category, Dua = models['DuaCategory'], models['Dua']
    data = json.loads(DATA.read_text(encoding='utf-8'))
    categories = {}
    for slug, (title, title_ar, order) in CATEGORIES.items():
        row, _ = Category.objects.get_or_create(slug=slug, defaults={'title': title, 'title_ar': title_ar})
        row.title, row.order = title, order
        row.save(update_fields=['title', 'order'])
        categories[slug] = row

    have = set(Dua.objects.values_list('reference', 'title'))
    # Older entries are whole book chapters: file them properly, after the
    # single duas that come with a translation.
    for dua in Dua.objects.select_related('category').filter(order__lt=1000, translation=''):
        title = english_dua_title(dua.title).lower()
        if dua.category.slug == 'general':
            slug = next((s for s, words in MOVES if any(w in title for w in words)), 'general')
            dua.category = categories[slug]
        dua.order += 1000
        dua.save(update_fields=['category', 'order'])

    rows = []
    for n, ref in enumerate(data['quran']):
        found = _verses(ref, models)
        if not found:
            continue
        arabic, text, surah = found
        rows.append((('quran'), _quran_title(ref, text, surah), arabic, '', text, f'Quran {ref}', n))
    for n, d in enumerate(data['duas']):
        rows.append((d['c'], d['t'], d['a'], d['l'], d['e'], d['r'], n))
    new = [Dua(category=categories[c], title=t[:200], arabic=a, transliteration=l, translation=e,
               reference=r[:300], order=n)
           for c, t, a, l, e, r, n in rows if (r[:300], t[:200]) not in have]
    Dua.objects.bulk_create(new, batch_size=200)
    return len(new)
