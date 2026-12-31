#!/usr/bin/env python3
"""Add the chapters in story-expansions/more/<slug>.md to the prophet stories.

    python3 scripts/add-story-chapters.py            # rebuild (safe to repeat)
    python3 scripts/add-story-chapters.py --verses db.sqlite3   # refresh verses

A chapter file looks like this:

    # Chapter title
    summary: One sentence.
    scene: night
    ambience: wind
    source: Where the tradition comes from.

    A paragraph of prose. Claims carry [Q 12:4], [H] or [T].

    @12:4            <- the whole verse, Arabic and translation
    @12:4-5          <- several verses

Verses are never typed by hand. They come from verses.json, copied from the
site's own Quran tables, so a story cannot misquote one.
"""
import json
import re
import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parent
MORE = HERE / 'story-expansions' / 'more'
STORIES = APP / 'public/content/prophets'
MANIFEST = APP / 'src/pages/islam/storyManifest.ts'
VERSES = MORE / 'verses.json'
SCENES = {'garden', 'stars', 'flood', 'dunes', 'mountain', 'fire', 'night', 'spring', 'well',
          'healing', 'scales', 'sea', 'mount', 'birds', 'palace', 'sunrise', 'palms',
          'deepsea', 'lamp', 'purity', 'claybirds', 'hira'}
AMBIENCE = {'rain', 'sea', 'fire', 'desert', 'wind', 'night', 'cave', 'water', 'garden',
            'courtyard', 'dawn', 'deepsea'}
TOKEN = re.compile(r'^@(\d+):(\d+)(?:-(\d+))?$', re.M)
WORDS_A_MINUTE = 145


def expand(match):
    surah, first, last = int(match[1]), int(match[2]), int(match[3] or match[2])
    return [f'{surah}:{n}' for n in range(first, last + 1)]


def refresh_verses(database):
    wanted = sorted({v for f in MORE.glob('*.md') for m in TOKEN.finditer(f.read_text())
                     for v in expand(m)}, key=lambda v: tuple(map(int, v.split(':'))))
    db = sqlite3.connect(f'file:{database}?mode=ro', uri=True)
    out = {}
    for verse in wanted:
        row = db.execute(
            '''SELECT a.text_uthmani, t.text FROM islamcenter_quranayah a
               JOIN islamcenter_quransurah s ON s.id = a.surah_id
               JOIN islamcenter_qurantranslation t ON t.ayah_id = a.id
               JOIN islamcenter_quranedition e ON e.id = t.edition_id
               WHERE s.number = ? AND a.number = ? AND e.slug = 'en.saheeh' ''',
            tuple(map(int, verse.split(':')))).fetchone()
        if not row:
            sys.exit(f'No such verse: {verse}')
        out[verse] = {'ar': row[0].strip(), 'en': row[1].strip()}
    VERSES.write_text(json.dumps(out, ensure_ascii=False, indent=0) + '\n')
    print(len(out), 'verses copied')


def sentence(text):
    """The stored translations leave off their last full stop."""
    return text if text[-1] in '.!?,;:”"' else text + '.'


def count(text):
    return len(re.sub(r'<[^>]+>', ' ', text).split())


def read_chapters(path, verses):
    slug = path.stem
    for number, block in enumerate(re.split(r'^# ', path.read_text(), flags=re.M)[1:], 1):
        head, _, body = block.partition('\n\n')
        title, *meta = head.strip().split('\n')
        meta = dict(line.split(': ', 1) for line in meta)
        if meta['scene'] not in SCENES or meta['ambience'] not in AMBIENCE:
            sys.exit(f'{slug}: unknown scene or ambience in "{title}"')
        paragraphs, refs = [], []
        for text in filter(None, (p.strip() for p in body.split('\n\n'))):
            token = TOKEN.match(text)
            if token:
                ref = text[1:]
                group = [verses[v] for v in expand(token)]
                refs.append(ref)
                paragraphs.append({
                    'en': '“' + ' '.join(sentence(v['en']) for v in group).replace('"', '’') + '”',
                    'ar': ' '.join(v['ar'] for v in group), 'ref': f'Qur\'an {ref}'})
            else:
                paragraphs.append({'en': ' '.join(text.split()), 'ar': ''})
        words = sum(count(p['en']) for p in paragraphs)
        yield {
            'id': f'{slug}-more-{number}', 'title': title.strip(), 'titleAr': '',
            'summary': meta['summary'], 'summaryAr': '', 'scene': meta['scene'],
            'ambience': meta['ambience'], 'image': f"/art/photos/{meta['scene']}.webp",
            'paragraphs': paragraphs, 'words': words,
            'minutes': max(1, round(words / WORDS_A_MINUTE)), 'extra': True,
            'quranRefs': refs[:6], 'sourceNote': meta.get('source', '')}


def build():
    verses = json.loads(VERSES.read_text())
    text = MANIFEST.read_text()
    start = text.index('= {', text.index('STORY_MANIFEST')) + 2
    manifest, length = json.JSONDecoder().raw_decode(text[start:])
    for path in sorted(MORE.glob('*.md')):
        target = STORIES / f'{path.stem}.json'
        story = json.loads(target.read_text())
        before = [c for c in story['chapters'] if '-more-' not in c['id']]
        # New scenes belong before reference chapters such as timelines and glossaries.
        at = next((i for i, c in enumerate(before) if re.match(
            r'(Questions, Disagreements|Sources, and|Master Timeline|Timeline of|Index of|Glossary)',
            c['title'])), len(before))
        added = list(read_chapters(path, verses))
        story['chapters'] = before[:at] + added + before[at:]
        for c in before:
            c.setdefault('words', sum(count(p['en']) for p in c['paragraphs']))
            c.setdefault('minutes', max(1, round(c['words'] / WORDS_A_MINUTE)))
        story['totalWords'] = sum(c['words'] for c in story['chapters'])
        story['totalMinutes'] = max(1, round(story['totalWords'] / WORDS_A_MINUTE))
        target.write_text(json.dumps(story, ensure_ascii=False, separators=(',', ':')))
        manifest[path.stem].update(
            totalWords=story['totalWords'], totalMinutes=story['totalMinutes'],
            chapters=[{k: c[k] for k in ('title', 'minutes', 'scene')} for c in story['chapters']])
        print(f"{path.stem}: +{len(added)} chapters, {sum(c['words'] for c in added)} words;"
              f" now {len(story['chapters'])} and {story['totalWords']}")
    MANIFEST.write_text(text[:start] + json.dumps(manifest, ensure_ascii=False, indent=2) + text[start + length:])


if __name__ == '__main__':
    if sys.argv[1:2] == ['--verses']:
        refresh_verses(sys.argv[2])
    build()
