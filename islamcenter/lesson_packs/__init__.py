"""Authored lesson packs for the Study Hub.

Each pack is written for one lesson. A pack holds the substance of the
lesson (its own opening, its own beats, its own misconception, practice,
self-check questions, key terms, structured sources and quiz items), so
nothing is copied from lesson to lesson. The seeder renders a pack into
markdown with `render_body`, into questions with `quiz_items`, and into
glossary/source rows with the helpers in `seed_study_hub.py`.

Pack shape:

    {
        'one_line': str,            # used as the unit summary
        'objectives': [str, ...],   # 3-4 measurable outcomes
        'hook': str,                # 2-3 sentences, opens the lesson
        'beats': [(heading, md)],   # 3-5 substantive sections
        'text': (arabic, english, ref, note[, transliteration]),
        'hadith': (text, ref, grade),
        'turn': str,                # what this asks of the reader
        'slip': str,                # one misunderstanding, corrected
        'practice': str,            # subject-specific action
        'recap': [str, ...],        # 3-6 lines
        'check': [(question, answer), ...],   # 3 items
        'key_terms': [(term, definition), ...],
        'sources': [
            {'citation': str, 'kind': 'quran'|'hadith'|'book'|'other',
             'grade': str, 'url': str, 'note': str},
        ],
        'next': [str, ...],         # further reading (fallback for sources)
        'quiz': [ {text, options, correct_index, explanation, section}, ... ],
    }

Only `one_line`, `hook`, `beats`, `turn`, `slip`, `practice`, `recap`,
`check` and `quiz` are required.
"""

import importlib

# Merged registry: title -> pack. Later modules add more levels.
_MODULES = (
    'level1_a', 'level1_b', 'level1_c', 'level1_d', 'level1_e', 'level1_f',
    'level2_a', 'level2_b', 'level2_c',
    'level3_a', 'level3_b', 'level3_c',
    'level4_a', 'level4_b', 'level4_c',
    'level5_a', 'level5_b', 'level5_c',
    'level6_a', 'level6_b', 'level6_c',
    'extra',
)
PACKS = {}
for _name in _MODULES:
    try:
        _mod = importlib.import_module(f'.{_name}', __name__)
    except ModuleNotFoundError as _exc:
        # Only a module that has not been written yet may be skipped. A real
        # ImportError inside an existing pack must fail loudly.
        if _exc.name and _exc.name.endswith(_name):
            continue
        raise
    PACKS.update(getattr(_mod, 'PACKS', {}))


def get_pack(title):
    return PACKS.get((title or '').strip())


def has_pack(title):
    return (title or '').strip() in PACKS


def _bullets(lines):
    return '\n'.join(f'- {line.strip()}' for line in lines)


def render_body(level, title, pack):
    """Render one pack as lesson markdown for the reader."""
    parts = []

    hook = pack['hook'].strip()
    parts.append(f"### Start here\n\n{hook}")

    # Objectives and key terms live in their own model fields and are rendered
    # by the reader as dedicated blocks. Keeping them out of the body avoids a
    # second copy in the outline and on the page.
    for heading, body in pack['beats']:
        parts.append(f"## {heading}\n\n{body.strip()}")

    if pack.get('text'):
        values = pack['text']
        ar, en, ref, note = values[:4]
        translit = values[4] if len(values) > 4 else ''
        block = ["## The text itself\n", f"> [ar] ﴿ {ar} ﴾"]
        if translit:
            block.append(f"> [tr] {translit}")
        block.extend([f"> “{en}”", f"> — Qur’an {ref} [Q]"])
        if note:
            block.append(f"\n{note.strip()}")
        parts.append('\n'.join(block))

    if pack.get('hadith'):
        text, ref, grade = pack['hadith']
        parts.append(
            f"## From the Sunnah\n\n> “{text}”\n> — {ref} [{grade}]"
        )

    parts.append(f"## What this asks of you\n\n{pack['turn'].strip()}")
    parts.append(f"## The mistake to avoid\n\n{pack['slip'].strip()}")
    parts.append(f"## Practise this week\n\n{pack['practice'].strip()}")

    recap = _bullets(pack['recap'])
    parts.append(f"## In five lines\n\n{recap}")

    questions = '\n'.join(
        f'{i}. {q}' for i, (q, _a) in enumerate(pack['check'], start=1)
    )
    answers = '\n'.join(
        f'{i}. {a}' for i, (_q, a) in enumerate(pack['check'], start=1)
    )
    parts.append(
        f"## Think it through\n\nAnswer these in your own words before you open "
        f"the quiz.\n\n{questions}\n\n**Answers**\n\n{answers}"
    )

    sources = pack.get('sources') or []
    if sources:
        lines = []
        for item in sources:
            citation = item.get('citation', '').strip()
            note = item.get('note', '').strip()
            grade = item.get('grade', '').strip()
            tail = f" [{grade}]" if grade and grade != 'none' else ''
            lines.append(f"- {citation}{tail}{' — ' + note if note else ''}")
        parts.append(f"## Sources and further reading\n\n" + '\n'.join(lines))
    elif pack.get('next'):
        parts.append(f"## Go deeper: sources\n\n{_bullets(pack['next'])}")

    parts.append(
        "> This lesson is a study aid, not a fatwa. For a ruling on your own "
        "situation, ask a qualified scholar."
    )
    # A few authored strings use escaped newlines ("\\n\\n") inside Python
    # literals; Markdown shows those as visible backslash-n. Normalise them on
    # the way out so both source styles render as paragraphs.
    return '\n\n'.join(parts).replace('\\n', '\n') + '\n'


def quiz_items(title, pack):
    """Build the lesson quiz from the pack's own items."""
    default_section = pack['beats'][0][0] if pack.get('beats') else ''
    items = []
    for q in pack['quiz']:
        items.append({
            'text': q['text'],
            'options': list(q['options']),
            'correct_index': q['correct_index'],
            'explanation': q.get('explanation', ''),
            'section': q.get('section', default_section),
            'difficulty': q.get('difficulty', 'medium'),
        })
    return items


def coverage():
    return sorted(PACKS)
