"""Split raw hadith texts into narration chain/context and the main text.

The imported collections carry full texts: Arabic often opens with a long
chain (``حدثنا ... عن ... قال``) and English with ``Narrated …:`` plus
editorial tails. Readers want the Prophet's words (the *matn*) front and
centre, with the chain/context one click away — never deleted, just folded.

The splitter is deliberately conservative: it only cuts at an explicit
quoted block or a clear ``the Messenger of Allah said`` marker, and falls
back to the whole text as the main text when the shape is unusual.
"""
import re

_WS = re.compile(r'\s+')
_AR_STOP = (' قال', ' أن ', ' ثم ', ' رضي الله', ' ـ', ' - ', '، قَالَ', ' قالت', ' فقال')


def _clean(text: str) -> str:
    text = (text or '').replace('‏', '').replace('‎', '')
    text = text.replace('‏.‏', '.').replace(' . ', '. ')
    return _WS.sub(' ', text).strip()


def _first_quote(text: str):
    """(start, end, inner) of the first substantial quoted block, or None."""
    pairs = [('"', '"'), ('«', '»'), ('{', '}'), ('“', '”')]
    best = None
    for open_c, close_c in pairs:
        start = text.find(open_c)
        if start == -1:
            continue
        end = text.find(close_c, start + 1) if close_c != open_c else text.find(close_c, start + 1)
        if end == -1:
            continue
        inner = text[start + 1:end].strip()
        if len(inner) < 15:
            continue
        if best is None or start < best[0]:
            best = (start, end, inner)
    return best


_AR_MARKERS = (
    'قال رسول الله', 'قال النبي', 'أن رسول الله صلى الله عليه وسلم',
    'أن النبي صلى الله عليه وسلم', 'رسول الله صلى الله عليه وسلم يقول',
    'النبي صلى الله عليه وسلم قال', 'عن النبي صلى الله عليه وسلم قال',
)
_EN_MARKERS = (
    "Messenger of Allah (peace be upon him) said",
    "Messenger of Allah (ﷺ) said",
    "Allah's Messenger (ﷺ) saying", "Allah's Messenger (ﷺ) said",
    "Prophet (ﷺ) said", "Prophet said", "the Prophet said",
)


def split_arabic(text: str):
    """Return (before, matn, after) for an Arabic hadith text."""
    t = _clean(text)
    if not t:
        return '', '', ''
    quote = _first_quote(t)
    if quote:
        start, end, inner = quote
        before = t[:start].rstrip(' :،؛').strip()
        after = t[end + 1:].strip(' .،؛')
        return before, inner, after
    for marker in _AR_MARKERS:
        idx = t.find(marker)
        if idx > 0:
            return t[:idx].rstrip(' :،؛').strip(), t[idx:].strip(), ''
    return '', t, ''


def split_english(text: str):
    """Return (before, matn, after) for an English hadith translation."""
    t = _clean(text)
    if not t:
        return '', '', ''
    quote = _first_quote(t)
    if quote:
        start, end, inner = quote
        before = t[:start].rstrip(' :،؛').strip()
        after = t[end + 1:].strip(' .،؛')
        return before, inner, after
    lower = t.lower()
    for marker in _EN_MARKERS:
        idx = lower.find(marker.lower())
        if idx > 0:
            return t[:idx].rstrip(' :،؛').strip(), t[idx:].strip(), ''
    return '', t, ''


def _tidy_narrator(raw: str) -> str:
    raw = _WS.sub(' ', raw or '').strip().strip('\'"‘’“” ')
    raw = raw.split('(')[0].strip().strip('\'"‘’“” ')
    for cut in (' Allah', ' (peace', ':'):
        if cut == ':' and raw.endswith(':'):
            raw = raw[:-1].strip()
    # Drop honorific tails that sometimes ride along.
    raw = re.sub(r'\s+(Allah be pleased[^,]*|may Allah[^,]*)$', '', raw).strip()
    return raw if 1 < len(raw) <= 70 else ''


def narrator_english(before: str, full: str) -> str:
    text = before or full
    patterns = [
        r'^(?:It is narrated (?:from|on the authority of)|It was narrated (?:from|on the authority of)|Narrated(?: by)?|On the authority of|Transmitted by)\s+([^:\n]{2,70}?)(?:\s*:|\s+that\b|\s+by\b|$)',
        r'^([A-Z][A-Za-z\'’`.\- ]{1,55}?)\s+(?:narrated|reported)(?!\s+to\s+me)(?:\s+that)?[:\b]',
        r'^([A-Z][A-Za-z\'’`.\-]{1,30}(?:\s+[A-Z][A-Za-z\'’`.\-]{0,30}){0,4})\s+said:',
    ]
    for pat in patterns:
        m = re.match(pat, text)
        if m:
            name = _tidy_narrator(m.group(1))
            if name and name.lower() not in ('the prophet', 'allah\'s messenger', 'it', 'it is', 'it was'):
                return name
    return ''


def narrator_arabic(before: str) -> str:
    # Vowel marks sit between the letters of عَنْ, so search a stripped copy.
    import unicodedata as _ud
    text = ''.join(c for c in _ud.normalize('NFKD', before or '')
                   if _ud.category(c) != 'Mn' and c != 'ـ')
    if not text:
        return ''
    candidates = list(re.finditer(r'عن\s+([^،,]{2,60})', text))
    if not candidates:
        return ''
    raw = candidates[-1].group(1).strip()
    for stop in (' قال', ' قالت', ' فقال', ' ان ', ' ثم ', ' رضي الله', ' سال', ' سأل'):
        pos = raw.find(stop)
        if pos > 2:
            raw = raw[:pos]
            break
    raw = re.sub(r'\s+(رضي الله عنه.*|عليه السلام.*)$', '', raw.strip())
    raw = raw.strip(' :،؛')
    words = raw.split()
    if not (1 <= len(words) <= 6):
        return ''
    if any(w in ('فلان',) for w in words):
        return ''
    return raw


def hadith_parts(arabic: str, translation: str) -> dict:
    """Full display split for one hadith (used by the API serializer)."""
    before_ar, matn_ar, after_ar = split_arabic(arabic)
    before_en, matn_en, after_en = split_english(translation)
    narrator = narrator_english(before_en, translation) or narrator_arabic(before_ar)
    return {
        'narrator': narrator,
        'matn_ar': matn_ar,
        'isnad_ar': before_ar,
        'post_ar': after_ar,
        'matn_en': matn_en,
        'isnad_en': before_en,
        'post_en': after_en,
    }
