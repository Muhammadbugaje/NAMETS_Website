"""Import Quran translations from Tanzil-style MySQL dumps.

The IslamicDatabase mirror ships one dump per translation:

    #  Name: Pickthall
    #  Translator: Mohammed Marmaduke William Pickthall
    #  Language: English
    #  ID: en.pickthall
    #  Source: Tanzil.net
    INSERT INTO `en_pickthall` (`index`, `sura`, `aya`, `text`) VALUES
    (1, 1, 1, 'In the name of Allah, the Beneficent, the Merciful.'), ...

Parsing is deliberately dependency-free: the files are plain SQL, the rows are
regular, and we only need four fields. MySQL string escapes are unescaped by
hand so a stray backslash cannot corrupt an ayah.
"""
from __future__ import annotations

import re
from pathlib import Path

ROW_RE = re.compile(
    r"\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*'((?:[^'\\]|\\.)*)'\s*\)",
    re.S,
)

META_RE = {
    'name': re.compile(r'^#\s*Name:\s*(.+?)\s*$', re.M | re.I),
    'translator': re.compile(r'^#\s*Translator:\s*(.+?)\s*$', re.M | re.I),
    'language': re.compile(r'^#\s*Language:\s*(.+?)\s*$', re.M | re.I),
    'slug': re.compile(r'^#\s*ID:\s*(.+?)\s*$', re.M | re.I),
    'source': re.compile(r'^#\s*Source:\s*(.+?)\s*$', re.M | re.I),
    'last_update': re.compile(r'^#\s*Last Update:\s*(.+?)\s*$', re.M | re.I),
}

LANGUAGE_CODES = {
    'english': 'en', 'arabic': 'ar', 'hausa': 'ha', 'yoruba': 'yo',
    'french': 'fr', 'urdu': 'ur', 'indonesian': 'id', 'malay': 'ms',
    'turkish': 'tr', 'bengali': 'bn', 'persian': 'fa', 'swahili': 'sw',
    'somali': 'so', 'russian': 'ru', 'german': 'de', 'spanish': 'es',
    'portuguese': 'pt', 'italian': 'it', 'dutch': 'nl', 'albanian': 'sq',
}


def _unescape(value: str) -> str:
    """Undo the MySQL string escapes used by phpMyAdmin dumps."""
    out: list[str] = []
    i = 0
    n = len(value)
    while i < n:
        ch = value[i]
        if ch != '\\' or i + 1 >= n:
            out.append(ch)
            i += 1
            continue
        nxt = value[i + 1]
        mapping = {
            '0': '\0', 'b': '\b', 'n': '\n', 'r': '\r', 't': '\t',
            'Z': '\x1a', '\\': '\\', "'": "'", '"': '"', '%': '%', '_': '_',
        }
        out.append(mapping.get(nxt, nxt))
        i += 2
    return ''.join(out)


def read_dump(path: str | Path) -> dict:
    """Return metadata plus ``rows`` keyed by ``(surah, ayah)``."""
    path = Path(path)
    raw = path.read_text(encoding='utf-8', errors='replace')

    meta = {}
    for key, pattern in META_RE.items():
        m = pattern.search(raw)
        if m:
            meta[key] = m.group(1).strip()

    lang_word = (meta.get('language') or '').strip().lower()
    meta['language_code'] = LANGUAGE_CODES.get(lang_word, lang_word[:2] or 'en')

    rows: dict[tuple[int, int], str] = {}
    for m in ROW_RE.finditer(raw):
        surah, ayah = int(m.group(2)), int(m.group(3))
        text = _unescape(m.group(4)).strip()
        if 1 <= surah <= 114 and 1 <= ayah <= 300 and text:
            rows[(surah, ayah)] = text

    meta['rows'] = rows
    meta['path'] = str(path)
    return meta


def parse_translation_dump(path: str | Path) -> dict:
    """Convenience wrapper: metadata + row count, useful for dry runs."""
    meta = read_dump(path)
    return {k: v for k, v in meta.items() if k != 'rows'} | {'count': len(meta['rows'])}
