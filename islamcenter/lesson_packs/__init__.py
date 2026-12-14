"""Authored lesson packs for the Study Hub.

Each pack is written for one lesson. A pack holds the substance of the
lesson (its own opening, its own beats, its own misconception, practice,
self-check questions and quiz items), so nothing is copied from lesson
to lesson. The seeder renders a pack into markdown with `render_body`
and into questions with `quiz_items`.

Pack shape:

    {
        'one_line': str,            # used as the unit summary
        'hook': str,                # 2-3 sentences, opens the lesson
        'beats': [(heading, md)],   # 2-5 substantive sections
        'text': (arabic, english, ref, note),
        'hadith': (text, ref, grade),
        'turn': str,                # what this asks of the reader
        'slip': str,                # one misunderstanding, corrected
        'practice': str,            # subject-specific action
        'recap': [str, ...],        # 3-6 lines
        'check': [(question, answer), ...],   # 3 items
        'next': [str, ...],         # further reading
        'quiz': [ {text, options, correct_index, explanation}, ... ],
    }

Only `one_line`, `hook`, `beats`, `turn`, `slip`, `practice`, `recap`,
`check` and `quiz` are required.
"""

import importlib

# Merged registry: title -> pack. Later modules add more levels.
_MODULES = ('level1_a', 'level1_b', 'level1_c')
PACKS = {}
for _name in _MODULES:
    try:
        _mod = importlib.import_module(f'.{_name}', __name__)
    except ImportError as _exc:  # module not written yet
        if 'cannot import' not in str(_exc) and _name not in str(_exc):
            raise
        continue
    PACKS.update(getattr(_mod, 'PACKS', {}))


def get_pack(title):
    return PACKS.get((title or '').strip())


def has_pack(title):
    return (title or '').strip() in PACKS


def render_body(level, title, pack):
    """Render one pack as lesson markdown for the reader."""
    parts = []

    hook = pack['hook'].strip()
    parts.append(f"### Start here\n\n{hook}")

    for heading, body in pack['beats']:
        parts.append(f"## {heading}\n\n{body.strip()}")

    if pack.get('text'):
        ar, en, ref, note = pack['text']
        block = [f"## The text itself\n", f"> [ar] ﴿ {ar} ﴾", f"> “{en}”", f"> — Qur’an {ref} [Q]"]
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

    recap = '\n'.join(f'- {line.strip()}' for line in pack['recap'])
    parts.append(f"## In five lines\n\n{recap}")

    questions = '\n'.join(
        f'{i}. {q}' for i, (q, _a) in enumerate(pack['check'], start=1)
    )
    answers = '\n'.join(
        f'{i}. {a}' for i, (_q, a) in enumerate(pack['check'], start=1)
    )
    parts.append(
        f"## Check yourself\n\nAnswer these in your own words before you open "
        f"the quiz.\n\n{questions}\n\n**Answers**\n\n{answers}"
    )

    if pack.get('next'):
        deeper = '\n'.join(f'- {line.strip()}' for line in pack['next'])
        parts.append(f"## Go deeper: sources\n\n{deeper}")

    parts.append(
        "> This lesson is a study aid, not a fatwa. For a ruling on your own "
        "situation, ask a qualified scholar."
    )
    return '\n\n'.join(parts) + '\n'


def quiz_items(title, pack):
    """Build the lesson quiz from the pack's own items."""
    items = []
    for q in pack['quiz']:
        items.append({
            'text': q['text'],
            'options': list(q['options']),
            'correct_index': q['correct_index'],
            'explanation': q.get('explanation', ''),
            'difficulty': q.get('difficulty', 'medium'),
        })
    return items


def coverage():
    return sorted(PACKS)
