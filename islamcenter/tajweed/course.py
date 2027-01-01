"""Turns content.py and bank.json into lessons, exercises and the exam.

`build(key, seed)` always gives the same exercises for the same key and seed,
so a mistake can be found again later and nothing has to be stored but the seed.

Lesson keys: `<unit>/<n>` for a lesson, `<unit>/test` for the unit test and
`<section>/jump` for the test that skips a whole section.
"""
import functools
import json
import pathlib
import random
import re

from .content import LABEL, SECTIONS
from .letters import (
    CLOSED, HEAVY, LETTERS, MIDDLE, MOON, NOT_JOINING, ORDER, QALQALAH, SHAPES, SUN, THROAT, VOWELS, WHISPERED,
    WHISTLING, ZONES, forms, name,
)

HEARTS = 5
TEST_HEARTS = 3
EXAM_LENGTH = 40
EXAM_PASS = 80


@functools.lru_cache(maxsize=1)
def bank():
    data = json.loads((pathlib.Path(__file__).parent / 'bank.json').read_text(encoding='utf-8'))
    rules = data['rules']
    starts = {c: {v: rules.get(f'L{c}{v}', []) for v in 'aiuod'} for c in ORDER}
    for v in 'aiuod':       # one word for every letter with this mark
        rules[f'V{v}'] = [rows[0] for c in ORDER if (rows := starts[c][v]) and c not in 'ءا']
    for v in 'aiu':
        rules[f'long_{v}'] = [e for e in rules['natural'] if e[6] == v]
    rules['H'] = [rows[i] for i in (0, 1) for c in HEAVY for rows in [starts[c]['a'] or starts[c]['u']] if len(rows) > i]
    rules['Lt'] = [rows[i] for i in (0, 1) for c in 'بتدذسكفمنه' for rows in [starts[c]['a']] if len(rows) > i]
    return data


def example(row):
    """A word or two of the Qur'an: text, what to highlight, and where to hear it."""
    s, a, w, text, mark, clip, *_ = row
    return {'t': text, 'h': mark, 'c': [s, a, *clip], 'r': f'{s}:{a}'}


def letter_card(c):
    n, ar, latin, zone, how, _ = LETTERS[c]
    sound = bank()['rules'].get(f'L{c}a') or bank()['rules'].get(f'L{c}i') or []
    if c == 'ا':
        sound = bank()['rules']['long_a'][1:]
    return {'t': c, 'name': n, 'ar': ar, 'latin': latin, 'zone': zone, 'forms': forms(c),
            'words': [example(r) for r in sound[:3]], 'heavy': c in HEAVY}


TRAITS = [
    ('heavy', 'Heavy', HEAVY), ('throat', 'From the throat', THROAT), ('echo', 'Echoes when it rests', QALQALAH), ('whistle', 'Whistles', WHISTLING),
    ('breath', 'Breath flows', WHISPERED), ('sun', 'Sun letter', SUN), ('moon', 'Moon letter', MOON.replace('ا', 'ء')), ('alone', 'Never joins on the left', NOT_JOINING),
]


def alphabet():
    """Everything the letters page teaches: every letter, its shapes, marks, twins and words from the Qur'an."""
    rules = bank()['rules']
    first = lambda key, n=0: example(rules[key][n]) if len(rules.get(key, ())) > n else None
    by = lambda key, x: [example(r) for r in rules[key] if r[6] == x][:3]
    groups, seen = [], set()  # the course meets alif twice; a page lists it once
    for u in (u for s in SECTIONS for u in s['units'] if u['kind'] == 'letters'):
        again = any(c in seen for c in u['letters'])
        fresh = [c for c in u['letters'] if c not in seen]
        seen.update(fresh)
        groups.append((u['title'].split(' and Alif again')[0].replace(', ', ' and ') if again else u['title'], 'The last of the letters' if again else u['goal'], fresh))
    out = []
    for c in ORDER:
        card = letter_card(c)
        out.append({**card, 'code': f'{ord(c):x}', 'how': LETTERS[c][4], 'shape': SHAPES[c], 'mixed': list(LETTERS[c][5]), 'joins': c not in NOT_JOINING,
                    'traits': [k for k, _, s in TRAITS if c in s],
                    'places': {k: first(f'P{c}{k}') for k in 'sme'} if c != 'ا' else {},
                    'marks': {k: first(f'L{c}{k}', 1) or first(f'L{c}{k}') for k in 'aiuod'} if c != 'ا' else {},
                    'al': (by('sun', c) or by('moon', c) or [None])[0]})
    return {'letters': out, 'groups': [{'title': t, 'about': g, 'letters': list(s)} for t, g, s in groups],
            'traits': {k: {'title': t, 'letters': list(s)} for k, t, s in TRAITS},
            'zones': {k: {'title': t, 'arabic': a, 'text': x, 'letters': [c for c in ORDER if LETTERS[c][3] == k]} for k, (t, a, x) in ZONES.items()},
            'long': {k: by('natural', k) for k in 'aiu'}, 'tanween': {k: [example(r) for r in rules[f'tan_{k}'][:2]] for k in 'aiu'},
            'round': [example(r) for r in rules['ta_marbuta'][:3]]}


def resolve(ref):
    kind, _, rest = ref.partition(':')
    if kind == 'rule':
        key, _, n = rest.partition(':')
        return {'ex': example(bank()['rules'][key][int(n)])}
    if kind == 'L':
        return {'letter': letter_card(rest)}
    if kind == 'open':
        return {'ex': example(bank()['opens'][int(rest)])}
    if kind == 'wasl':
        return {'ex': example(bank()['wasl'][int(rest)])}
    if kind == 'sakt':
        return {'ex': example(bank()['sakt'][int(rest)])}
    return {'ar': rest}


WHY = {
    'izhar': 'A throat letter follows.', 'idgham_ghunnah': 'One of ي ن م و starts the next word.', 'idgham_plain': 'Laam or raa starts the next word.',
    'iqlab': 'Baa follows.', 'ikhfa': 'One of the fifteen hiding letters follows.', 'ikhfa_shafawi': 'Baa follows the resting meem.',
    'idgham_shafawi': 'Meem follows the resting meem.', 'izhar_shafawi': 'Neither baa nor meem follows.', 'ghunnah': 'It has a shaddah.',
    'qalqalah_small': 'The letter has a sukoon and you read on.', 'qalqalah_big': 'The ayah ends here, so you stop on the letter.',
    'sun': 'The letter after the laam has a shaddah.', 'moon': 'The laam has a sukoon.', 'same': 'The two letters are the same.', 'near': 'The two letters are different but close.',
    'ra_heavy': 'Its vowel, or the one before it, is a fatḥah or ḍammah.', 'ra_light': 'Its vowel, or the one before it, is a kasrah.',
    'allah_heavy': 'A fatḥah or ḍammah comes before the name.', 'allah_light': 'A kasrah comes before the name.', 'natural': 'No hamzah or sukoon follows.',
    'badal': 'The hamzah comes before the long vowel.', 'muttasil': 'The hamzah is in the same word.', 'munfasil': 'The hamzah starts the next word.',
    'lazim': 'A resting or doubled letter follows.', 'aarid': 'You stop right after the long vowel.', 'aarid_leen': 'You stop right after the soft letter.',
    'iwad': 'You stop on a tanween of fatḥah.', 'silah_small': 'The next word does not start with a hamzah.', 'silah_big': 'The next word starts with a hamzah.',
    'ta_marbuta': 'You stop on the round taa.',
}


# ---------------------------------------------------------------- exercises
class Maker:
    def __init__(self, unit, seed, known=''):
        self.u, self.r, self.known = unit, random.Random(seed), known or ''.join(ORDER)
        self.seen = set()

    def once(self, *sig):
        if sig in self.seen:
            return False
        self.seen.add(sig)
        return True

    def pick(self, q, right, wrong, why='', **more):
        """Options are dicts {t: words} {ar: Arabic} or {ex: example}."""
        out, keys = [], set()
        for o in [right, *wrong]:
            k = json.dumps(o, sort_keys=True, ensure_ascii=False)
            if k not in keys:
                keys.add(k)
                out.append(o)
        out = out[:4]
        self.r.shuffle(out)
        return {'k': 'pick', 'q': q, 'options': out, 'a': out.index(right), 'why': why, **more}

    def others(self, c, n=3):
        close = [x for x in LETTERS[c][5] if x in self.known]
        rest = [x for x in self.known if x != c and x not in close]
        self.r.shuffle(rest)
        return (close + rest + [x for x in ORDER if x != c])[:n]

    def letters(self):
        return self.u.get('letters') or self.known

    def rule(self, keys=None):
        """A random example of one of the unit's rules, not used yet in this lesson."""
        keys = list(keys or self.u['rules'])
        for _ in range(40):
            k = self.r.choice(keys)
            row = self.r.choice(bank()['rules'][k])
            if self.once('row', k, row[3]):
                return k, row
        return k, row

    # letters
    def fact(self):
        facts = self.u.get('facts') or []
        for f in self.r.sample(facts, len(facts)):
            if self.once('fact', f[0]):
                ar = not re.search('[A-Za-z]', f[1])
                box = (lambda x: {'ar': x}) if ar else (lambda x: {'t': x})
                return self.pick(f[0], box(f[1]), [box(x) for x in f[2]], f[3])

    def name_of(self):
        c = self.r.choice(self.letters())
        if self.once('name_of', c):
            return self.pick('What is this letter called?', {'t': name(c)}, [{'t': name(x)} for x in self.others(c)],
                             f'{name(c)}. {LETTERS[c][4]}', show={'ar': c})

    def glyph_of(self):
        c = self.r.choice(self.letters())
        if self.once('glyph_of', c):
            return self.pick(f'Which one is {name(c)}?', {'ar': c}, [{'ar': x} for x in self.others(c)], LETTERS[c][4])

    def hear_letter(self):
        c = self.r.choice([x for x in self.letters() if x != 'ا'] or ['ء'])
        v = self.r.choice('aiu')
        rows = bank()['rules'].get(f'L{c}{v}') or bank()['rules'][f'L{c}a']
        row = self.r.choice(rows)
        if self.once('hear', c, v):
            return self.pick('Listen. Which letter does the word start with?', {'ar': c}, [{'ar': x} for x in self.others(c) if x != 'ا'],
                             f'It starts with {name(c)}.', hear=example(row))

    def sound_of(self):
        c = self.r.choice([x for x in self.letters() if x != 'ا'] or ['ء'])
        if self.once('sound_of', c):
            far = [x for x in self.others(c, 8) if LETTERS[x][4] != LETTERS[c][4]]
            return self.pick(f'How do you say {name(c)}?', {'t': LETTERS[c][4]}, [{'t': LETTERS[x][4]} for x in far[:2]], '', show={'ar': c})

    def match_names(self):
        pool = list(dict.fromkeys(self.letters()))
        self.r.shuffle(pool)
        pool = (pool + [x for x in self.known if x not in pool])[:4]
        if len(pool) == 4 and self.once('match', *sorted(pool)):
            return {'k': 'match', 'q': 'Match each letter to its name', 'pairs': [[{'ar': c}, {'t': name(c)}] for c in pool]}

    def trace(self, c=None):
        c = c or self.r.choice(self.letters())
        if self.once('trace', c):
            return {'k': 'trace', 'q': f'Write {name(c)}', 'ar': c, 'why': 'Start at the right and move left. Add the dots last.'}

    def contains(self):
        c = self.r.choice([x for x in self.letters() if x not in 'اء'] or list('بسم'))
        mine = [r for p in 'sme' for r in bank()['rules'].get(f'P{c}{p}', [])]
        other = [r for x in 'بسملنقحد' if x != c for p in 'sm' for r in bank()['rules'].get(f'P{x}{p}', []) if c not in r[3]]
        if mine and self.once('contains', c):
            row = self.r.choice(mine)
            plain = lambda r: {'ex': {**example(r), 'h': [0, 0]}}
            return self.pick(f'Which word has {name(c)} in it?', plain(row), [plain(r) for r in self.r.sample(other, 3)],
                             f'{name(c)} is the coloured letter.', show={'ar': c}, reveal=example(row))

    def shape_of(self):
        c = self.r.choice(self.letters())
        i, where = self.r.choice([(1, 'at the start'), (2, 'in the middle'), (3, 'at the end')])
        if self.once('shape', c, i):
            return self.pick(f'How does {name(c)} look {where} of a word?', {'ar': forms(c)[i]},
                             [{'ar': forms(x)[i]} for x in self.others(c)], '', show={'ar': c})

    def joins(self):
        if self.once('joins'):
            inn = self.r.sample([c for c in NOT_JOINING if c != 'ء'], 3)
            out = self.r.sample('بسمعكن', 3)
            return self.sort('Does it join to the next letter?', ['Never joins', 'Joins'], [({'ar': c}, 0) for c in inn] + [({'ar': c}, 1) for c in out])

    def sort(self, q, bins, items, why=''):
        self.r.shuffle(items)
        return {'k': 'sort', 'q': q, 'bins': bins, 'items': [i for i, _ in items], 'a': [b for _, b in items], 'why': why}

    def sort_bins(self):
        bins = self.u.get('bins')
        if bins and self.once('bins', self.r.random() < .5):
            per = 3 if len(bins) == 2 else 2
            items = [({'ar': c}, i) for i, (_, cs) in enumerate(bins) for c in self.r.sample(list(cs), min(per, len(cs)))]
            return self.sort('Put each letter where it belongs', [b for b, _ in bins], items)

    def bin_of(self):
        bins = self.u.get('bins')
        if bins:
            i = self.r.randrange(len(bins))
            c = self.r.choice(bins[i][1])
            if self.once('bin_of', c):
                wrong = [x for j, (_, cs) in enumerate(bins) if j != i for x in cs if x not in bins[i][1]]
                return self.pick(f'Which letter belongs here? {bins[i][0]}', {'ar': c}, [{'ar': x} for x in self.r.sample(wrong, 3)], '')

    def build(self):
        for _ in range(30):
            c = self.r.choice([x for x in ORDER if x not in 'اء'])
            row = self.r.choice(bank()['rules'][f'P{c}{self.r.choice("sme")}'] or [None])
            if not row or 'ـ' in row[3] or 'ٱ' in row[3] or 'ٓ' in row[3]:
                continue
            parts = re.findall(r'[\u0621-\u064A\u0671][^\u0621-\u064A\u0671]*', row[3])
            if 3 <= len(parts) <= 6 and ''.join(parts) == row[3] and self.once('build', row[3]):
                extra = [x for x in self.r.sample('بتسمكلر', 3) if all(x != p[0] for p in parts)][:2]
                tiles = parts + [x + 'َ' for x in extra]
                order = list(range(len(tiles)))
                self.r.shuffle(order)
                return {'k': 'build', 'q': 'Build the word you hear', 'hear': example(row), 'tiles': [{'ar': tiles[i]} for i in order],
                        'a': [order.index(i) for i in range(len(parts))], 'join': '', 'why': ''}

    def syllable(self, n=None):
        n = n or self.r.choice([1, 1, 2])
        cs = [self.r.choice('بتجدرزسشفكلمنحخصطق') for _ in range(n)]
        vs = [self.r.choice('aiu') for _ in range(n)]
        ar = ''.join(c + VOWELS[v][0] for c, v in zip(cs, vs))
        say = lambda vv: '-'.join(LETTERS[c][2] + v for c, v in zip(cs, vv))
        if self.once('syl', ar):
            wrong = [w for w in ([*vs[:-1], v] for v in 'aiu') if w != vs]
            if n > 1:
                wrong.append([next(v for v in 'aiu' if v != vs[0]), *vs[1:]])
            return self.pick('How do you read this?', {'t': say(vs)}, [{'t': say(w)} for w in wrong], '', show={'ar': ar})

    # places in the mouth
    def place(self):
        c = self.r.choice([x for x in self.letters()])
        zone = LETTERS[c][3]
        if self.once('place', c):
            zones = [zone] + self.r.sample([z for z in ZONES if z != zone], 3)
            self.r.shuffle(zones)
            return {'k': 'mouth', 'q': f'Where is {name(c)} made?', 'show': {'ar': c}, 'zones': zones, 'a': zones.index(zone),
                    'why': f'{ZONES[zone][0]}. {ZONES[zone][2]}'}

    def from_place(self):
        c = self.r.choice([x for x in self.letters()])
        zone = LETTERS[c][3]
        if self.once('from_place', zone):
            wrong = [x for x in ORDER if LETTERS[x][3] != zone]
            return self.pick(f'Which letter is made here? {ZONES[zone][0]}', {'ar': c}, [{'ar': x} for x in self.r.sample(wrong, 3)], '', zone=zone)

    def twin(self):
        pair = self.r.choice(self.u['pairs'])
        c, other = self.r.sample(pair, 2)
        v = self.r.choice('aiu')
        rows = bank()['rules'].get(f'L{c}{v}') or bank()['rules'][f'L{c}a']
        if rows and self.once('twin', c, other, v):
            return self.pick('Listen closely. Which letter does the word start with?', {'ar': c}, [{'ar': other}],
                             f'{name(c)}: {LETTERS[c][4]}', hear=example(self.r.choice(rows)))

    def twin_sort(self):
        pair = self.r.choice(self.u['pairs'])
        if self.once('twin_sort', pair):
            items = [({'ex': {**example(r), 'h': r[4]}}, i) for i, c in enumerate(pair) for v in 'aiu' for r in bank()['rules'].get(f'L{c}{v}', [])[:1]]
            return self.sort('Listen to each word, then sort it by its first letter', [name(c) for c in pair], items)

    # rules
    def label(self, key):
        return self.u['rules'].get(key) or self.u.get('mix', {}).get(key) or LABEL[key]

    def labels(self, right, pool):
        names = [n for n in dict.fromkeys(self.label(k) for k in pool) if n != right]
        if len(names) < 2 and self.u.get('late'):   # rules the learner has met and that cannot be true here
            names += [LABEL['iqlab'], LABEL['ikhfa_shafawi']]
        return [{'t': n} for n in names[:3]]

    def why_rule(self, key, row):
        return f'{LABEL.get(key) or self.label(key)}. {WHY.get(key, "")}'.strip()

    def rule_of(self, hear=False):
        pool = [*self.u['rules'], *self.u.get('mix', {})]
        key, row = self.rule(pool if self.r.random() < .5 else None)
        ex = example(row)
        return self.pick('Listen and look. Which rule is this?' if hear else 'Which rule do you see in the coloured part?',
                         {'t': self.label(key)}, self.labels(self.label(key), pool), self.why_rule(key, row),
                         **({'hear': ex, 'see': True} if hear else {'show': {'ex': ex}}))

    def which(self):
        key, row = self.rule()
        against = [k for k in [*self.u['rules'], *self.u.get('mix', {})] if self.label(k) != self.label(key)]
        if not against:
            against = [k for k in ('ikhfa', 'qalqalah_small', 'natural') if k != key]
        wrong = [self.rule([k])[1] for k in (against * 3)[:3]]
        q = self.label(key)
        return self.pick(f'Find the one that shows this: {q}', {'ex': example(row)}, [{'ex': example(w)} for w in wrong], self.why_rule(key, row))

    def rule_sort(self):
        names, items = [], []
        for k in [*self.u['rules'], *self.u.get('mix', {})]:
            if self.label(k) not in names:
                names.append(self.label(k))
        if len(names) < 2:
            return None
        names = names[:3]
        for k in [*self.u['rules'], *self.u.get('mix', {})]:
            if self.label(k) in names:
                i = names.index(self.label(k))
                while sum(b == i for _, b in items) < (3 if len(names) == 2 else 2):
                    items.append(({'ex': example(self.rule([k])[1])}, i))
        if self.once('rule_sort', len(self.seen) // 9):
            return self.sort('Sort them by rule', names, items)

    def ayah(self, want, surahs=None):
        for _ in range(60):
            k = self.r.choice(AYAT(tuple(surahs or ())))
            words, times, rules = bank()['ayat'][k]
            hit = [z for z in want if z in rules and len(rules[z]) < len(words)]
            if hit and self.once('ayah', k):
                return k, words, times, rules, self.r.choice(hit)

    TAP = {
        'izhar': 'a clear noon or tanween (izhar)', 'idgham_ghunnah': 'a noon or tanween merges with a hum', 'idgham_plain': 'a noon or tanween merges with no hum',
        'iqlab': 'a noon or tanween turns into meem', 'ikhfa': 'a noon or tanween is hidden (ikhfa)', 'ikhfa_shafawi': 'a meem is hidden before baa',
        'idgham_shafawi': 'a resting meem merges into meem', 'izhar_shafawi': 'a resting meem is clear', 'ghunnah': 'a doubled noon or meem is held for two counts',
        'qalqalah_small': 'a resting letter echoes in the middle (small qalqalah)', 'sun': '“al” meets a sun letter', 'moon': '“al” meets a moon letter',
        'muttasil': 'a madd meets a hamzah in the same word', 'munfasil': 'a madd meets a hamzah in the next word', 'lazim': 'a madd is stretched six counts',
        'leen': 'a resting waaw or yaa follows a fatḥah (leen)', 'allah_heavy': 'the laam of Allah is heavy', 'allah_light': 'the laam of Allah is light',
    }

    def tap(self, surahs=None):
        want = [k for k in (self.u.get('rules') or self.TAP) if k in self.TAP]
        got = self.ayah(want, surahs) if want else None
        if got:
            k, words, times, rules, z = got
            s, a = k.split(':')
            n = len(rules[z])
            return {'k': 'tap', 'q': f'Tap where {self.TAP[z]}', 'words': words, 'a': rules[z], 'hear': {'c': [int(s), int(a), times[0][0], times[-1][1]], 'r': k},
                    'why': f'{n} place{"s" if n != 1 else ""} in this ayah. Where two words meet, either one is right.'}

    def order(self, surahs=None):
        ks = [k for k in AYAT(tuple(surahs or ())) if 3 <= len(bank()['ayat'][k][0]) <= 7 and len(set(bank()['ayat'][k][0])) == len(bank()['ayat'][k][0])]
        k = self.r.choice(ks)
        if self.once('order', k):
            words, times, _ = bank()['ayat'][k]
            s, a = map(int, k.split(':'))
            order = list(range(len(words)))
            self.r.shuffle(order)
            return {'k': 'build', 'q': 'Listen, then put the words in order', 'hear': {'t': '', 'h': [0, 0], 'c': [s, a, times[0][0], times[-1][1]], 'r': k},
                    'tiles': [{'ar': words[i]} for i in order], 'a': [order.index(i) for i in range(len(words))], 'join': ' ', 'why': f'Surah {s}, ayah {a}.'}

    def hold(self):
        h = self.u.get('hold') or ({'ghunnah': 2} if 'ghunnah' in self.u.get('rules', {}) else {})
        h = {**h, **{k: 2 for k in self.u.get('rules', {}) if k in ('ikhfa', 'iqlab', 'idgham_ghunnah', 'ikhfa_shafawi', 'idgham_shafawi')}}
        if h:
            k, row = self.rule(h)
            return {'k': 'hold', 'q': f'Hold for {h[k]} counts', 'ex': example(row), 'counts': h[k], 'why': self.label(k)}

    def say(self, surahs=None):
        if surahs or not self.u.get('rules'):
            k = self.r.choice(AYAT(tuple(surahs or ())))
            words, times, _ = bank()['ayat'][k]
            s, a = map(int, k.split(':'))
            ex = {'t': ' '.join(words), 'h': [0, 0], 'c': [s, a, times[0][0], times[-1][1]], 'r': k}
        else:
            ex = example(self.rule()[1])
        if self.once('say', ex['t']):
            return {'k': 'say', 'q': 'Listen, then say it yourself', 'ex': ex}

    def sign(self):
        signs = {'6d8': ('ۘ', 'You must stop'), '6d6': ('ۖ', 'Better to go on'), '6d7': ('ۗ', 'Better to stop'), '6da': ('ۚ', 'Stop or go on')}
        k = self.r.choice(list(signs))
        if self.once('sign', k, self.r.random() < .5):
            ex = example(self.r.choice(bank()['rules'][f'stop_{k}']))
            return self.pick('What does the coloured sign ask you to do?', {'t': signs[k][1]}, [{'t': v[1]} for x, v in signs.items() if x != k], '', show={'ex': ex})

    def sign_glyph(self):
        signs = [('ۘ', 'You must stop'), ('ۖ', 'You may stop, going on is better'), ('ۗ', 'You may go on, stopping is better'), ('ۚ', 'Both are equal'), ('ۜ', 'A short silence, no breath')]
        g, t = self.r.choice(signs)
        if self.once('sign_glyph', g):
            return self.pick(f'Which sign means this? {t}', {'ar': 'ـ' + g}, [{'ar': 'ـ' + x} for x, _ in signs if x != g], '')

    def wasl(self):
        row = self.r.choice(bank()['wasl'])
        names = {'a': 'Fatḥah: a', 'i': 'Kasrah: i', 'u': 'Ḍammah: u'}
        if self.once('wasl', row[3]):
            why = {'a': 'It is part of “al”.', 'u': 'The third letter has a true ḍammah.', 'i': 'The third letter does not have a ḍammah.'}[row[7]]
            return self.pick('You begin reading here. Which vowel starts the word?', {'t': names[row[7]]}, [{'t': v} for k, v in names.items() if k != row[7]], why,
                             show={'ex': {**example(row), 'c': None}}, reveal=example(row))

    def opening(self):
        data = {'2:1': 'Alif, laam, meem', '7:1': 'Alif, laam, meem, ṣaad', '19:1': 'Kaaf, haa, yaa, ʿayn, ṣaad', '20:1': 'Ṭaa, haa', '26:1': 'Ṭaa, seen, meem', '36:1': 'Yaa, seen', '40:1': 'Ḥaa, meem', '42:2': 'ʿAyn, seen, qaaf', '50:1': 'Qaaf', '68:1': 'Noon'}
        row = self.r.choice([r for r in bank()['opens'] if f'{r[0]}:{r[1]}' in data])
        k = f'{row[0]}:{row[1]}'
        if self.once('opening', k):
            return self.pick('How do you read this?', {'t': data[k]}, [{'t': v} for v in self.r.sample([v for x, v in data.items() if x != k], 3)], f'Surah {row[0]}.', show={'ex': example(row)})

    def opening_count(self):
        counts = {'ل': 6, 'م': 6, 'ن': 6, 'ق': 6, 'ص': 6, 'س': 6, 'ك': 6, 'ح': 2, 'ي': 2, 'ط': 2, 'ه': 2, 'ر': 2}
        c = self.r.choice(list(counts))
        if self.once('opening_count', c):
            n = counts[c]
            return self.pick(f'At the opening of a surah, how long is {name(c)}?', {'t': f'{n} counts'}, [{'t': f'{x} counts'} for x in (1, 2, 4, 6) if x != n][:3],
                             'Its name has a long vowel and then a resting letter.' if n == 6 else 'Nothing follows the long vowel in its name.', show={'ar': c})


@functools.lru_cache(maxsize=64)
def AYAT(surahs):
    return [k for k in bank()['ayat'] if not surahs or int(k.split(':')[0]) in surahs]


# ---------------------------------------------------------------- lesson plans
# Each plan is a list of lessons: (title, how many cards, [exercise names]).
def letter_plan(u):
    a, b = u['letters'][:2], u['letters'][2:]
    both = lambda s: ' and '.join(name(c) for c in s)
    return [(f'Meet {both(a)}', a, ['glyph_of', 'name_of', 'hear_letter', 'trace', 'glyph_of', 'sound_of', 'trace', 'hear_letter', 'name_of']),
            (f'Meet {both(b)}', b, ['glyph_of', 'name_of', 'hear_letter', 'trace', 'glyph_of', 'sound_of', 'trace', 'hear_letter', 'name_of']),
            ('Train your ear', '', ['hear_letter'] * 9 + ['match_names', 'sound_of', 'sound_of']),
            ('Write and find', '', ['trace'] * 4 + ['contains'] * 4 + ['match_names', 'glyph_of', 'name_of']),
            ('Everything so far', None, ['hear_letter', 'glyph_of', 'match_names', 'hear_letter', 'contains', 'name_of', 'sound_of', 'hear_letter', 'match_names', 'glyph_of', 'hear_letter', 'contains'])]


PLANS = {
    'shapes': [('Learn the shapes', 9, ['fact', 'shape_of', 'shape_of', 'fact', 'shape_of', 'shape_of', 'contains', 'shape_of']),
               ('Find them in words', 0, ['contains'] * 6 + ['shape_of'] * 4),
               ('Start, middle, end', 0, ['shape_of'] * 7 + ['joins', 'contains', 'contains']),
               ('Join them yourself', 0, ['build', 'contains', 'build', 'shape_of', 'build', 'joins', 'build', 'contains', 'build'])],
    'words': [('Short words', 9, ['build', 'contains', 'build', 'build', 'contains', 'build', 'build']),
              ('By ear', 0, ['build', 'hear_letter', 'build', 'contains', 'build', 'hear_letter', 'build', 'build']),
              ('Longer words', 0, ['build'] * 8 + ['joins']),
              ('Words in an ayah', 0, ['order', 'build', 'order', 'build', 'order', 'build', 'order'])],
    'vowels': [('The three marks', 9, ['fact', 'rule_of', 'syllable', 'fact', 'rule_of', 'syllable', 'syllable', 'which', 'fact']),
               ('Read one letter', 0, ['syllable'] * 7 + ['rule_of'] * 3 + ['which']),
               ('Hear the vowel', 0, ['hear_rule'] * 6 + ['rule_sort', 'syllable', 'syllable', 'which']),
               ('Two letters together', 0, ['syllable2'] * 8 + ['rule_sort', 'hear_rule', 'say']),
               ('Mix', 0, ['syllable2', 'hear_rule', 'build', 'which', 'syllable2', 'rule_sort', 'build', 'syllable2', 'hear_rule', 'say'])],
    'marks': [('Learn the marks', 9, ['fact', 'rule_of', 'which', 'fact', 'rule_of', 'which', 'fact']),
              ('See and hear', 0, ['hear_rule'] * 5 + ['which'] * 3 + ['rule_sort', 'rule_of']),
              ('Build with them', 0, ['build', 'rule_of', 'build', 'which', 'rule_sort', 'build', 'hear_rule', 'build']),
              ('Say it', 0, ['hear_rule', 'say', 'which', 'say', 'rule_sort', 'say', 'syllable2', 'hear_rule', 'which'])],
    'reading': [('Two letters', 9, ['fact', *['syllable2'] * 8]), ('Three letters', 0, ['syllable3'] * 8 + ['build', 'build']),
                ('Words', 0, ['build', 'syllable3', 'build', 'contains', 'build', 'syllable3', 'build', 'say']),
                ('Your first ayat', 0, ['order', 'build', 'order', 'say', 'build', 'order', 'say', 'order'])],
    'places': [('Find the places', 9, ['place', 'fact', 'place', 'place', 'fact', 'from_place', 'place']),
               ('Point to it', 0, ['place'] * 6 + ['from_place'] * 3 + ['sound_of']),
               ('Hear it', 0, ['hear_letter'] * 7 + ['place', 'place', 'sound_of']),
               ('Mix', 0, ['place', 'hear_letter', 'from_place', 'sound_of', 'hear_letter', 'place', 'match_names', 'hear_letter', 'from_place', 'hear_letter'])],
    'twins': [('Why it matters', 9, ['fact', 'twin', 'twin', 'fact', 'twin', 'twin', 'twin']), ('Listen closely', 0, ['twin'] * 10 + ['twin_sort']),
              ('Sort by ear', 0, ['twin_sort', 'twin', 'twin', 'twin_sort', 'twin', 'twin', 'twin_sort', 'twin']), ('Test your ear', 0, ['twin'] * 12)],
    'qualities': [('Learn it', 9, ['fact', 'bin_of', 'sort_bins', 'fact', 'bin_of', 'bin_of', 'fact']), ('Sort the letters', 0, ['sort_bins', 'bin_of', 'bin_of', 'sort_bins', 'bin_of', 'bin_of', 'bin_of', 'bin_of']),
                  ('Hear it', 0, ['hear_letter', 'bin_of', 'hear_letter', 'bin_of', 'hear_letter', 'sort_bins', 'hear_letter', 'bin_of', 'sound_of', 'sound_of'])],
    'rule': [('Learn the rule', 9, ['rule_of', 'fact', 'which', 'fact', 'rule_of', 'fact', 'which', 'bin_of']),
             ('See it', 0, ['rule_of', 'which', 'rule_of', 'rule_sort', 'which', 'rule_of', 'bin_of', 'which', 'rule_of', 'sort_bins', 'which']),
             ('Hear it and hold it', 0, ['hear_rule', 'hold', 'hear_rule', 'say', 'hear_rule', 'hold', 'hear_rule', 'hold', 'hear_rule', 'say', 'hear_rule']),
             ('Find it in the Qur’an', 0, ['tap', 'which', 'tap', 'rule_of', 'tap', 'order', 'tap', 'rule_of', 'tap', 'which', 'tap']),
             ('Mix it up', 0, ['rule_of', 'hear_rule', 'rule_sort', 'tap', 'which', 'hold', 'rule_of', 'tap', 'rule_sort', 'say', 'rule_of', 'which'])],
    'openings': [('Read the names', 9, ['opening', 'fact', 'opening', 'opening', 'fact', 'opening', 'fact']), ('How long?', 0, ['opening_count'] * 6 + ['opening'] * 4),
                 ('All of them', 0, ['opening', 'opening_count', 'opening', 'opening_count', 'opening', 'opening', 'opening_count', 'opening', 'opening_count', 'opening'])],
    'signs': [('Learn the signs', 9, ['sign_glyph', 'fact', 'sign', 'sign', 'sign_glyph', 'fact', 'sign_glyph']), ('In the muṣḥaf', 0, ['sign', 'sign_glyph'] * 5)],
    'wasl': [('Learn the three starts', 9, ['wasl', 'fact', 'wasl', 'wasl', 'fact', 'wasl', 'wasl']), ('Start the word', 0, ['wasl'] * 9)],
    'sakt': [('Learn the silence', 9, ['fact', 'fact', 'sign_glyph', 'fact', 'sign']), ],
    'manners': [('Learn the manners', 9, ['fact', 'fact', 'fact', 'fact', 'fact'])],
    'surahs': [('Listen and order', 0, ['order'] * 6 + ['say']), ('Find the rules', 0, ['tap'] * 7 + ['order']), ('Say it', 0, ['say', 'order', 'say', 'tap', 'say', 'order', 'say', 'tap']),
               ('All together', 0, ['tap', 'order', 'tap', 'say', 'order', 'tap', 'order', 'tap', 'tap'])],
}
TESTS = {
    'letters': ['hear_letter', 'glyph_of', 'name_of', 'contains'], 'shapes': ['shape_of', 'contains', 'shape_of', 'build'], 'words': ['build', 'contains', 'order'],
    'vowels': ['syllable', 'hear_rule', 'syllable2', 'which'], 'marks': ['rule_of', 'hear_rule', 'which', 'build'], 'reading': ['syllable3', 'build', 'order'],
    'places': ['place', 'hear_letter', 'from_place', 'fact'], 'twins': ['twin'], 'qualities': ['bin_of', 'sort_bins', 'fact', 'bin_of'],
    'rule': ['rule_of', 'which', 'tap', 'hear_rule', 'fact'], 'openings': ['opening', 'opening_count', 'fact'], 'signs': ['sign', 'sign_glyph', 'fact'],
    'wasl': ['wasl', 'wasl', 'fact'], 'sakt': ['fact', 'sign_glyph'], 'manners': ['fact'], 'surahs': ['order', 'tap', 'tap'],
}


def _units():
    for s in SECTIONS:
        for u in s['units']:
            yield s, u


for _s, _u in _units():
    _u['late'] = SECTIONS.index(_s) > [x['slug'] for x in SECTIONS].index('meem')
UNITS = {u['slug']: (s, u) for s, u in _units()}
SECTION = {s['slug']: s for s in SECTIONS}


def plan(u):
    return letter_plan(u) if u['kind'] == 'letters' else PLANS[u['kind']]


@functools.lru_cache(maxsize=1)
def path():
    """Every key on the path, in order."""
    return [f"{u['slug']}/{n}" for _, u in _units() for n in [*range(1, len(plan(u)) + 1), 'test']]


@functools.lru_cache(maxsize=1)
def outline():
    return [{'slug': s['slug'], 'title': s['title'], 'arabic': s['arabic'], 'about': s['about'], 'units': [
        {'slug': u['slug'], 'title': u['title'], 'goal': u['goal'],
         'lessons': [{'key': f"{u['slug']}/{n}", 'title': t[0]} for n, t in enumerate(plan(u), 1)] + [{'key': f"{u['slug']}/test", 'title': 'Unit test', 'test': True}]}
        for u in s['units']]} for s in SECTIONS]


def exists(key):
    slug, _, n = key.partition('/')
    return key in path() or (n == 'jump' and slug in SECTION)


def title(key):
    slug, _, n = key.partition('/')
    if n == 'jump':
        return f"{SECTION[slug]['title']}: section test"
    u = UNITS[slug][1]
    return f"{u['title']}: test" if n == 'test' else plan(u)[int(n) - 1][0]


def _make(m, kind):
    surahs = m.u.get('surahs')
    fn = {'hear_rule': lambda: m.rule_of(hear=True), 'syllable2': lambda: m.syllable(2), 'syllable3': lambda: m.syllable(3),
          'tap': lambda: m.tap(surahs), 'order': lambda: m.order(surahs), 'say': lambda: m.say(surahs)}.get(kind) or getattr(m, kind)
    for _ in range(12):
        ex = fn()
        if ex:
            return ex
    if kind in ('tap', 'hold', 'bin_of', 'sort_bins') and m.u.get('rules'):
        return m.which() if len(m.seen) % 2 else m.rule_of()
    return None


def _known(unit):
    """The letters met up to and including this unit."""
    out = ''
    for _, u in _units():
        if u['kind'] == 'letters':
            out += ''.join(c for c in u['letters'] if c not in out)
        if u is unit:
            return out
    return ''.join(ORDER)


def build(key, seed=0):
    """(title, hearts, exercises) for a key on the path."""
    slug, _, n = key.partition('/')
    if n == 'jump':
        return title(key), TEST_HEARTS, _mixed([u for u in SECTION[slug]['units']], 20, f'{key}#{seed}')
    u = UNITS[slug][1]
    if n == 'test':
        return title(key), TEST_HEARTS, _mixed([u], 14 if u['kind'] not in ('sakt', 'manners') else len(u['facts']), f'{key}#{seed}')
    name_, cards, kinds = plan(u)[int(n) - 1]
    known = _known(u)
    use = u
    out, teach = [], []
    if u['kind'] == 'letters':
        if cards:
            use = {**u, 'letters': cards}
            teach = [{'k': 'teach', 'title': name(c), 'text': LETTERS[c][4], 'letter': letter_card(c)} for c in cards]
        elif cards is None:
            use = {**u, 'letters': known}
    elif cards:
        teach = [{'k': 'teach', 'title': t, 'text': x, **resolve(ref)} for t, x, ref in u['cards']]
    m = Maker(use, f'{key}#{seed}', known)
    drills = [ex for kind in kinds if (ex := _make(m, kind))]
    if u['kind'] == 'letters' and teach:    # a question about a letter never comes before its card
        for c, card in zip(cards, teach):
            one = Maker({**u, 'letters': c}, f'{key}#{seed}{c}', known)
            out += [card, one.trace(), (c != 'ا' and one.hear_letter()) or one.glyph_of()]
        return name_, HEARTS, [x for x in out if x] + [d for d in drills if d['k'] != 'trace'][:8]
    while teach or drills:                  # a card, then a question, until the cards run out
        if teach:
            out.append(teach.pop(0))
            if teach and len(teach) % 2 == 0 and drills:
                out.append(drills.pop(0))
        else:
            out.append(drills.pop(0))
    return name_, HEARTS, out


def _mixed(units, count, seed, kinds=None):
    r = random.Random(seed)
    makers = [Maker(u, f'{seed}{u["slug"]}', _known(u)) for u in units]
    out, turn = [], 0
    while len(out) < count and turn < count * 6:
        m = makers[turn % len(makers)]
        allowed = [k for k in TESTS[m.u['kind']] if not kinds or k in kinds] or ['fact']
        ex = _make(m, allowed[(turn // len(makers) + turn % len(makers)) % len(allowed)])
        if ex:
            out.append(ex)
        turn += 1
    r.shuffle(out)
    return out


def exam(seed):
    """Forty questions drawn from every section, each with one clear answer."""
    kinds = {'rule_of', 'which', 'tap', 'fact', 'hear_letter', 'glyph_of', 'contains', 'shape_of', 'syllable2', 'syllable3', 'hear_rule', 'place', 'from_place', 'twin', 'bin_of', 'opening', 'opening_count', 'sign', 'wasl'}
    weight = {'letters': 3, 'joining': 2, 'vowels': 4, 'places': 4, 'qualities': 4, 'heavy-light': 4, 'noon': 6, 'meem': 3, 'laam': 2, 'madd': 5, 'stopping': 3}
    out = []
    for s in SECTIONS:
        n = weight.get(s['slug'])
        if n:
            units = [u for u in s['units'] if u['kind'] != 'words' and u['slug'] != 'reading']
            random.Random(f"{seed}{s['slug']}").shuffle(units)
            out += _mixed(units, n, f"exam{seed}{s['slug']}", kinds)
    return out[:EXAM_LENGTH]


def right(ex, given):
    """Is this answer to an exam question correct?"""
    if ex['k'] == 'tap':
        try:
            taps = {int(x) for x in given}
        except (TypeError, ValueError):
            return False
        allowed = {w for g in ex['a'] for w in g}
        return bool(taps) and taps <= allowed and all(taps & set(g) for g in ex['a'])
    return given == ex['a'] and not isinstance(given, bool)


def hide_answers(ex):
    out = {k: v for k, v in ex.items() if k not in ('a', 'why', 'reveal')}
    if out.get('hear') and not out.get('see'):
        out['hear'] = {**out['hear'], 't': '', 'h': [0, 0]}
    if ex['k'] == 'tap':
        out['count'] = len(ex['a'])
    return out
