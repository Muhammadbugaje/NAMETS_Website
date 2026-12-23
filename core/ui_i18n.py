"""Daily-cached, complete SPA translations powered by Gemini.

The SPA source is scanned once at build time into ``core/data/ui_catalog.json``.
For every supported language this module generates (at most once per 24 hours)
a complete translation bundle with Gemini and stores it in the database
(``core.UiTranslation``). The public API serves that cached bundle, so every
browser gets the full dictionary without ever seeing the Gemini key.

Behaviour highlights:
- Cache hit within 24h and matching catalogue hash: served instantly.
- Stale bundle: the previous bundle is served immediately while a single
  background thread refreshes it (stale-while-revalidate).
- Cold bundle: a background refresh starts and the client polls until ready.
- No ``GEMINI_API_KEY`` (e.g. local development): safe no-op, English fallback.
- Gemini output is validated (same length, sane bounds) and failures fall back
  to the previous cached translation or the English source string.
"""
from __future__ import annotations

import hashlib
import json
import logging
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor, wait, FIRST_COMPLETED
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.db import close_old_connections
from django.utils import timezone

logger = logging.getLogger(__name__)

CATALOG_PATH = Path(__file__).resolve().parent / 'data' / 'ui_catalog.json'

# Language code -> (English name, target-script instruction for Gemini)
LANGUAGES: dict[str, tuple[str, str]] = {
    'ha': ('Hausa', 'Nigerian Standard Hausa in Latin script'),
    'fr': ('French', 'natural modern French'),
    'ar': ('Arabic', 'Modern Standard Arabic'),
    'ig': ('Igbo', 'Standard Igbo in Latin script'),
    'yo': ('Yoruba', 'Standard Yoruba (with diacritics) in Latin script'),
    'de': ('German', 'natural modern German'),
    'ru': ('Russian', 'natural modern Russian'),
    'es': ('Spanish', 'natural modern Spanish'),
    'zh': ('Chinese', 'Simplified Chinese'),
    'sw': ('Swahili', 'Standard Kiswahili'),
    'pt': ('Portuguese', 'natural modern Portuguese'),
    'tr': ('Turkish', 'natural modern Turkish'),
    'ur': ('Urdu', 'Standard Urdu in Nastaliq/Arabic script'),
    'id': ('Indonesian', 'natural modern Indonesian'),
    'ms': ('Malay', 'natural modern Malay'),
    'bn': ('Bengali', 'Standard Bengali'),
    'hi': ('Hindi', 'Standard Hindi in Devanagari script'),
}
SUPPORTED_LANGS = tuple(LANGUAGES.keys())

CATALOG_CACHE: dict = {'mtime': None, 'path': None, 'payload': None}
_ACTIVE_LOCK = threading.Lock()
_ACTIVE_LANGS: set[str] = set()

CHUNK_MAX_CHARS = 7800
CHUNK_MAX_ITEMS = 160
STALE_REFRESH_MINUTES = 15
ERROR_COOLDOWN_MINUTES = 10


class TranslationError(RuntimeError):
    """Raised when Gemini cannot produce a usable chunk."""


class MalformedTranslation(TranslationError):
    """Gemini responded, but the JSON did not match the requested batch."""


# ---------------------------------------------------------------------------
# Settings helpers
# ---------------------------------------------------------------------------
def api_key() -> str:
    return (getattr(settings, 'GEMINI_API_KEY', '') or '').strip()


def is_configured() -> bool:
    return bool(api_key())


def ttl_hours() -> int:
    try:
        return max(1, int(getattr(settings, 'UI_TRANSLATIONS_TTL_HOURS', 24)))
    except (TypeError, ValueError):
        return 24


def worker_count() -> int:
    try:
        return max(1, min(6, int(getattr(settings, 'UI_TRANSLATIONS_WORKERS', 3))))
    except (TypeError, ValueError):
        return 3


def request_timeout_ms() -> int:
    """Hard per-request timeout so one stalled HTTPS call cannot wedge a build."""
    try:
        return max(5000, int(getattr(settings, 'UI_TRANSLATIONS_TIMEOUT_MS', 90000)))
    except (TypeError, ValueError):
        return 90000


def ttl() -> timedelta:
    return timedelta(hours=ttl_hours())


def model_chain() -> list[str]:
    primary = (getattr(settings, 'GEMINI_TRANSLATION_MODEL', '')
               or 'gemini-3.1-flash-lite').strip()
    configured = getattr(settings, 'GEMINI_TRANSLATION_FALLBACK_MODELS', None)
    if configured is None:
        fallbacks = ['gemini-3.5-flash-lite', 'gemini-3.5-flash']
    elif isinstance(configured, str):
        fallbacks = [m.strip() for m in configured.split(',') if m.strip()]
    else:
        fallbacks = [str(m).strip() for m in configured if str(m).strip()]
    out: list[str] = []
    for name in [primary, *fallbacks]:
        if name and name not in out:
            out.append(name)
    return out


# ---------------------------------------------------------------------------
# Catalogue
# ---------------------------------------------------------------------------
def load_catalog() -> dict:
    path = Path(getattr(settings, 'UI_TRANSLATION_CATALOG', CATALOG_PATH))
    try:
        mtime = path.stat().st_mtime_ns
    except OSError:
        return {'version': 1, 'count': 0, 'hash': '', 'strings': []}
    with _ACTIVE_LOCK:
        if (CATALOG_CACHE['mtime'] == mtime
                and CATALOG_CACHE['path'] == str(path)
                and CATALOG_CACHE['payload'] is not None):
            return CATALOG_CACHE['payload']
    try:
        raw = json.loads(path.read_text(encoding='utf-8'))
        strings = [s for s in raw.get('strings', []) if isinstance(s, str) and s]
        # Preserve published order but guarantee uniqueness.
        seen = set()
        cleaned = []
        for item in strings:
            if item not in seen:
                seen.add(item)
                cleaned.append(item)
        digest = raw.get('hash') or hashlib.sha256(
            json.dumps(cleaned, ensure_ascii=False).encode('utf-8')).hexdigest()
        payload = {
            'version': raw.get('version', 1),
            'count': len(cleaned),
            'hash': digest,
            'strings': cleaned,
        }
    except (OSError, ValueError, TypeError) as exc:
        logger.warning('Could not load UI translation catalogue: %s', exc)
        payload = {'version': 1, 'count': 0, 'hash': '', 'strings': []}
    with _ACTIVE_LOCK:
        CATALOG_CACHE.update({'mtime': mtime, 'path': str(path), 'payload': payload})
    return payload


def normalize_lang(lang: str | None) -> str:
    code = (lang or '').strip().lower().replace('_', '-')
    if code in SUPPORTED_LANGS:
        return code
    if code == 'zh-cn' or code == 'zh-hans':
        return 'zh'
    base = code.split('-', 1)[0]
    return base if base in SUPPORTED_LANGS else ''


# ---------------------------------------------------------------------------
# Cache state
# ---------------------------------------------------------------------------
def _row_for(lang: str):
    from .models import UiTranslation
    return UiTranslation.objects.filter(lang=lang).first()


def is_stale(row, catalog: dict | None = None, now=None) -> bool:
    from .models import UiTranslation
    now = now or timezone.now()
    catalog = catalog if catalog is not None else load_catalog()
    if row is None:
        return True
    if row.status != UiTranslation.STATUS_READY:
        return True
    if not row.strings:
        return True
    if row.source_hash != catalog['hash']:
        return True
    if not row.generated_at:
        return True
    return (now - row.generated_at) > ttl()


def _in_flight_recent(row, now=None) -> bool:
    from .models import UiTranslation
    now = now or timezone.now()
    if row is None:
        return False
    if row.status == UiTranslation.STATUS_REFRESHING and row.last_attempt_at:
        return (now - row.last_attempt_at) < timedelta(minutes=STALE_REFRESH_MINUTES)
    if (row.status == UiTranslation.STATUS_ERROR and row.last_attempt_at
            and (now - row.last_attempt_at) < timedelta(minutes=ERROR_COOLDOWN_MINUTES)):
        return True
    return False


def _payload(lang: str, row, catalog: dict, *, refreshing: bool = False) -> dict:
    from .models import UiTranslation
    strings = row.strings if (row and isinstance(row.strings, dict)) else {}
    status = row.status if row else UiTranslation.STATUS_MISSING
    if strings:
        status = UiTranslation.STATUS_READY
    elif status == UiTranslation.STATUS_REFRESHING:
        status = UiTranslation.STATUS_REFRESHING
    stale = is_stale(row, catalog)
    return {
        'lang': lang,
        'status': status,
        'hash': catalog['hash'],
        'source_count': catalog['count'],
        'translated_count': len(strings),
        'generated_at': row.generated_at.isoformat() if row and row.generated_at else None,
        'stale': stale,
        'refreshing': bool(refreshing),
        'configured': is_configured(),
        'strings': strings,
    }


def get_bundle(lang: str, *, schedule: bool = True) -> dict | None:
    """Return the translation bundle for ``lang``.

    Public, side-effect-aware read used by the API. Returns ``None`` for an
    unsupported language code.
    """
    from .models import UiTranslation

    code = normalize_lang(lang)
    if not code:
        return None
    catalog = load_catalog()
    row = _row_for(code)
    stale = is_stale(row, catalog)
    refreshing = False
    if stale and schedule and is_configured() and not _in_flight_recent(row):
        refreshing = schedule_refresh(code)
    elif stale and row and row.status == UiTranslation.STATUS_REFRESHING:
        refreshing = True
    if (row is None or not row.strings) and stale and schedule and is_configured():
        refreshing = True
    return _payload(code, row, catalog, refreshing=refreshing)


def status_rows() -> list[dict]:
    from .models import UiTranslation
    catalog = load_catalog()
    existing = {r.lang: r for r in UiTranslation.objects.all()}
    now = timezone.now()
    out = []
    for code in SUPPORTED_LANGS:
        row = existing.get(code)
        out.append({
            'lang': code,
            'language': LANGUAGES[code][0],
            'status': row.status if row else UiTranslation.STATUS_MISSING,
            'source_hash': row.source_hash if row else '',
            'source_count': catalog['count'],
            'translated_count': len(row.strings) if row and row.strings else 0,
            'generated_at': row.generated_at.isoformat() if row and row.generated_at else None,
            'last_attempt_at': row.last_attempt_at.isoformat() if row and row.last_attempt_at else None,
            'last_error': row.last_error if row else '',
            'stale': is_stale(row, catalog, now),
            'in_flight': _in_flight_recent(row, now),
        })
    return out


# ---------------------------------------------------------------------------
# Background refresh plumbing
# ---------------------------------------------------------------------------
def _worker(lang: str):
    try:
        close_old_connections()
        build_bundle(lang)
    except Exception:  # pragma: no cover - defensive background guard
        logger.exception('UI translation refresh failed for %s', lang)
    finally:
        try:
            close_old_connections()
        except Exception:
            pass
        with _ACTIVE_LOCK:
            _ACTIVE_LANGS.discard(lang)


def schedule_refresh(lang: str, *, force: bool = False) -> bool:
    """Start a single background refresh thread for ``lang`` if due."""
    from .models import UiTranslation

    code = normalize_lang(lang)
    if not code or not is_configured():
        return False
    with _ACTIVE_LOCK:
        if code in _ACTIVE_LANGS:
            return False
        row = _row_for(code)
        now = timezone.now()
        if not force and _in_flight_recent(row, now):
            return False
        if (not force and row and row.status == UiTranslation.STATUS_READY
                and not is_stale(row)):
            return False
        _ACTIVE_LANGS.add(code)
    thread = threading.Thread(
        target=_worker, args=(code,), name=f'ui-i18n-{code}', daemon=True)
    thread.start()
    return True


# ---------------------------------------------------------------------------
# Gemini translation
# ---------------------------------------------------------------------------
def _chunks(strings: list[str], max_chars: int = CHUNK_MAX_CHARS,
            max_items: int = CHUNK_MAX_ITEMS):
    current: list[str] = []
    size = 0
    for text in strings:
        extra = len(text) + 8
        if current and (len(current) >= max_items or size + extra > max_chars):
            yield current
            current, size = [], 0
        current.append(text)
        size += extra
    if current:
        yield current


def _clean_response_text(text: str) -> str:
    raw = (text or '').strip()
    if raw.startswith('```'):
        raw = re.sub(r'^```(?:json)?\s*', '', raw, flags=re.I)
        raw = re.sub(r'\s*```$', '', raw)
    return raw.strip()


def _parse_translations(text: str, expected: int) -> list[str] | None:
    raw = _clean_response_text(text)
    try:
        data = json.loads(raw)
    except ValueError:
        # Try to salvage the outermost JSON array/object.
        start = min([i for i in (raw.find('['), raw.find('{')) if i >= 0] or [-1])
        if start < 0:
            return None
        end = max(raw.rfind(']'), raw.rfind('}'))
        if end <= start:
            return None
        try:
            data = json.loads(raw[start:end + 1])
        except ValueError:
            return None
    if isinstance(data, dict):
        # Accept {"0": "...", ...} or {"translations": [...]} shapes.
        if isinstance(data.get('translations'), list):
            data = data['translations']
        else:
            items = []
            for key, value in data.items():
                try:
                    items.append((int(key), value))
                except (TypeError, ValueError):
                    continue
            if len(items) != expected:
                return None
            items.sort(key=lambda pair: pair[0])
            data = [value for _, value in items]
    if not isinstance(data, list) or len(data) != expected:
        return None
    out: list[str] = []
    for value in data:
        if not isinstance(value, str):
            return None
        out.append(value.strip())
    return out


def _valid_translation(source: str, translated: str) -> bool:
    if not translated:
        return False
    if len(translated) > max(400, len(source) * 6 + 160):
        return False
    # Reject accidental prompt leakage.
    lowered = translated.lower()
    if 'translate the following' in lowered or 'json array' in lowered and '[' in translated:
        return False
    return True


def _prompt(strings: list[str], code: str) -> str:
    name, style = LANGUAGES[code]
    return (
        f'You are a professional UI translator localising NAMETS, a Nigerian '
        f'Islamic students\' association web application, into {name} ({style}).\n'
        'Translate every English UI string in the JSON array below. Translate '
        'natural-language interface copy, captions, headings, labels, buttons, '
        'descriptions, notifications and educational prose faithfully and '
        'concisely for a student audience. Preserve the meaning and tone.\n'
        'Rules:\n'
        '- Keep placeholders such as {name}, {count}, %s, %d, {{x}} unchanged.\n'
        '- Keep URLs, email addresses, file names, code identifiers, numbers, '
        'Quran chapter:verse references, and brand/product names (NAMETS, CBT, '
        'Quran, Hadith, Islamiyya) unchanged unless they are ordinary words.\n'
        '- Keep punctuation, emoji, symbols and leading dashes/arrows/bullets.\n'
        '- Never leave an English sentence or UI phrase untranslated merely '
        'because it contains a proper noun, course title or technical term.\n'
        '- Only return a string unchanged when it is purely a number, symbol, '
        'reference, code token or untranslatable proper name.\n'
        '- Do not add explanations, notes, numbering or markdown.\n'
        f'- Return ONLY a JSON array of exactly {len(strings)} translated '
        'strings in the exact same order as the input array.\n\n'
        'INPUT JSON ARRAY:\n' + json.dumps(strings, ensure_ascii=False)
    )


def _repair_prompt(strings: list[str], code: str) -> str:
    name, style = LANGUAGES[code]
    return (
        f'You are fixing incomplete {name} ({style}) localisation for NAMETS, '
        'a Nigerian Islamic students\' association web application. Each string '
        'below is English interface or educational copy that was accidentally '
        f'left in English instead of being translated into {name}.\n'
        f'Translate every string into natural, concise {name}. Translate full '
        'sentences, notifications, descriptions, headings and phrases even when '
        'they mention NAMETS, courses, offices or technical terms. Keep only '
        'placeholders ({name}, %s, %d, {{x}}), URLs, email addresses, numbers, '
        'Quran chapter:verse references and truly untranslatable proper names as '
        'they are. Do not copy an English sentence unchanged.\n'
        '- Do not add explanations, notes, numbering or markdown.\n'
        f'- Return ONLY a JSON array of exactly {len(strings)} translated '
        'strings in the exact same order as the input array.\n\n'
        'INPUT JSON ARRAY:\n' + json.dumps(strings, ensure_ascii=False)
    )


def _gemini_generate(contents: str, *, model: str):
    from google import genai
    from google.genai.types import (
        GenerateContentConfig, HttpOptions, HttpRetryOptions,
    )

    # One bounded attempt per model: our own model fallback chain handles
    # transient 503s, and a timed-out request can never hang the build.
    client = genai.Client(
        api_key=api_key(),
        http_options=HttpOptions(
            timeout=request_timeout_ms(),
            retry_options=HttpRetryOptions(attempts=1),
        ),
    )
    return client.models.generate_content(
        model=model,
        contents=contents,
        config=GenerateContentConfig(
            temperature=0.15,
            response_mime_type='application/json',
            max_output_tokens=32768,
        ),
    )


def _translate_chunk_once(strings: list[str], code: str, *,
                          repair: bool = False) -> list[str]:
    prompt = (_repair_prompt if repair else _prompt)(strings, code)
    models = model_chain()
    network_error: Exception | None = None
    parse_error: Exception | None = None
    for pos, model in enumerate(models):
        try:
            response = _gemini_generate(prompt, model=model)
        except Exception as exc:  # network / quota / model overloaded
            network_error = exc
            logger.warning('Gemini translation call failed (%s, %s chars, %s): %s',
                           code, len(prompt), model, str(exc)[:240])
            if pos < len(models) - 1:
                time.sleep(0.6)
            continue
        parsed = _parse_translations(getattr(response, 'text', '') or '', len(strings))
        if parsed is None:
            parse_error = MalformedTranslation(
                f'Gemini returned malformed or incomplete JSON ({model}).')
            logger.warning('Gemini translation parse failed (%s, %s chars, %s)',
                           code, len(prompt), model)
            if pos < len(models) - 1:
                time.sleep(0.4)
            continue
        values = []
        for source, translated in zip(strings, parsed):
            values.append(translated if _valid_translation(source, translated) else source)
        return values
    if parse_error is not None:
        raise parse_error
    raise TranslationError(str(network_error) if network_error else 'Gemini unavailable')


def translate_strings(strings: list[str], code: str, *, depth: int = 0,
                      repair: bool = False) -> list[str]:
    """Translate a batch, repairing malformed JSON by splitting the batch.

    Network/quota failures propagate as ``TranslationError`` so callers can
    stop early instead of hammering an unavailable model; malformed response
    shapes are retried by splitting until individual strings succeed.
    """
    if not strings:
        return []
    try:
        return _translate_chunk_once(strings, code, repair=repair)
    except MalformedTranslation as exc:
        if len(strings) == 1 or depth >= 6:
            logger.warning('Translation malformed permanently for %s (%s chars): %s',
                           code, len(strings[0]), str(exc)[:200])
            return list(strings)
        mid = len(strings) // 2
        first = translate_strings(strings[:mid], code, depth=depth + 1, repair=repair)
        second = translate_strings(strings[mid:], code, depth=depth + 1, repair=repair)
        return first + second


_COPY_REPAIR_SKIP_RE = re.compile(
    r'(https?://|mailto:|@|[{}\\\\]|</|=>|::|^\s*(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER)\b|'
    r'\b(?:var|const|let|function|class|uniform|return)\s|display:|grid-|flex-|'
    r'--[a-z]|\d+px\b|prefers-|manage\.py|quran-layout|'
    r'\b(?:CC[- ]BY|MIT OR|Apache(?:-2\.0)?|GPL)\b)', re.I)
_COPY_REPAIR_WORDS_RE = re.compile(
    r"\b(?:the|and|to|of|in|is|are|for|with|your|you|this|that|not|only|or|on|"
    r"from|by|will|be|have|has|can|all|more|when|before|after|please|no|yes|"
    r"it|its|their|they|we|our|if|as|at|but|so|into|across|every|each|any|"
    r"open|saved|submitted|private|visible|sent|allowed|denied|found|failed|"
    r"required|merge|update|existing|same|title|assignee|settings|memo|memos|"
    r"task|tasks|module|modules|lesson|lessons|learner|learners|miracle|miracles|"
    r"mercy|history|people|student|students|message|messages|certificate|"
    r"certificates|quiz|quizzes|narration|audio|recording|recitations?|science|"
    r"modern|citations?|faculty|department|university|semester|level|grade|class|"
    r"division|programme|program|course|courses|study|learning|teaching|"
    r"welcome|thank|sorry|error|warning|success|select|choose|enter|click|tap|"
    r"loading|search|filter|download|upload|delete|remove|add|new|edit|save|"
    r"cancel|confirm|continue|back|next|previous|close|done|complete)\b", re.I)


def _looks_like_untranslated_copy(source: str) -> bool:
    """True for English UI sentences/phrases worth re-requesting when Gemini
    echoed the source. Skips code, URLs, templates and pure citations."""
    text = (source or '').strip()
    if len(text) < 6 or not re.search(r'[A-Za-z]{2,}', text):
        return False
    if _COPY_REPAIR_SKIP_RE.search(text):
        return False
    words = re.findall(r"[A-Za-z][A-Za-z'’\-]+", text)
    if len(words) < 2:
        return False
    if not _COPY_REPAIR_WORDS_RE.search(text):
        return False
    # Strings that are mostly verse/citation numbers and names stay as-is
    # unless they also contain clear prose signal words.
    if re.search(r'\b\d+:\d+\b', text) and not re.search(
            r"\b(?:the|and|to|of|is|are|for|with|your|you|this|that|not|only|"
            r"memo|memos|task|tasks|module|modules|miracle|miracles|mercy|"
            r"submitted|saved|private|visible|settings)\b", text, re.I):
        return False
    return True


# ---------------------------------------------------------------------------
# Bundle generation
# ---------------------------------------------------------------------------
def _claim(lang: str, catalog: dict, *, force: bool = False, now=None):
    """Atomically mark a language row as refreshing; return (row, reused)."""
    from .models import UiTranslation

    now = now or timezone.now()
    row, _ = UiTranslation.objects.get_or_create(lang=lang)
    if (not force and row.status == UiTranslation.STATUS_READY
            and not is_stale(row, catalog, now)):
        return row, True
    cutoff = now - timedelta(minutes=STALE_REFRESH_MINUTES)
    qs = UiTranslation.objects.filter(pk=row.pk)
    if not force:
        qs = qs.exclude(status=UiTranslation.STATUS_REFRESHING, last_attempt_at__gt=cutoff)
    claimed = qs.update(
        status=UiTranslation.STATUS_REFRESHING,
        last_attempt_at=now,
        source_count=catalog['count'],
        updated_at=now,
    )
    if not claimed:
        return None, False
    row.refresh_from_db()
    return row, False


def build_bundle(lang: str, *, force: bool = False):
    """Generate and persist the full translation bundle for ``lang``.

    Returns the updated ``UiTranslation`` row (or ``None`` when another worker
    is already refreshing it). Safe to call from management commands and tests.
    """
    from .models import UiTranslation

    code = normalize_lang(lang)
    if not code:
        return None
    if not is_configured():
        logger.info('UI translations skipped for %s: GEMINI_API_KEY is not set.', code)
        return _row_for(code)
    catalog = load_catalog()
    sources = catalog['strings']
    prior = _row_for(code)
    resumable = bool(
        prior and isinstance(prior.strings, dict) and prior.strings
        and prior.source_hash == catalog['hash']
        and prior.status in (UiTranslation.STATUS_REFRESHING,
                             UiTranslation.STATUS_ERROR)
    )
    row, reused = _claim(code, catalog, force=force)
    if reused:
        return row
    if row is None:
        return None

    previous = row.strings if (isinstance(row.strings, dict)
                               and row.source_hash == catalog['hash']) else {}
    translated: dict[str, str] = {}
    if resumable:
        # Resume an interrupted / failed partial build: keep completed
        # translations and only request the strings still missing.
        translated = {
            source: previous[source] for source in sources
            if previous.get(source) and previous.get(source) != source
        }
    pending_sources = [s for s in sources if s not in translated]
    batch_errors: list[str] = []
    failed_sources: list[str] = []
    completed = 0
    try:
        batches = list(_chunks(pending_sources))
        # Translate several chunks concurrently; progress is persisted by this
        # thread every few completions so clients polling the bundle see
        # translations fill in progressively while a cold cache warms up.
        executor = ThreadPoolExecutor(
            max_workers=min(worker_count(), max(1, len(batches))),
            thread_name_prefix=f'ui-i18n-{code}',
        )
        future_batches = {
            executor.submit(translate_strings, batch, code): batch
            for batch in batches
        }
        pending = set(future_batches)
        failure_limit = max(3, len(batches) // 4)
        try:
            while pending:
                done, pending = wait(pending, return_when=FIRST_COMPLETED)
                for future in done:
                    batch = future_batches[future]
                    completed += 1
                    try:
                        values = future.result()
                    except TranslationError as exc:
                        batch_errors.append(str(exc))
                        failed_sources.extend(batch)
                        values = [previous.get(source, source) for source in batch]
                        logger.warning('Translation batch %s/%s failed for %s: %s',
                                       completed, len(batches), code, str(exc)[:200])
                    except Exception as exc:
                        batch_errors.append(str(exc))
                        failed_sources.extend(batch)
                        values = [previous.get(source, source) for source in batch]
                        logger.exception('Translation batch crashed for %s', code)
                    for source, value in zip(batch, values):
                        translated[source] = value if value else previous.get(source, source)
                # Persist partial progress periodically so a cold bundle becomes
                # usable even if the process is interrupted mid-way.
                if completed % 3 == 0 or completed == len(batches):
                    UiTranslation.objects.filter(pk=row.pk).update(
                        strings=translated,
                        translated_count=len(translated),
                        source_hash=catalog['hash'],
                        last_error='',
                        updated_at=timezone.now(),
                    )
                if len(batch_errors) >= failure_limit:
                    for pending_future in pending:
                        pending_future.cancel()
                    pending = set()
                    break
        finally:
            executor.shutdown(wait=False, cancel_futures=True)
        # One gentle repair pass for chunks that hit transient 503s. If the
        # first pass mostly failed we leave them for the next scheduled retry.
        if failed_sources and len(failed_sources) <= max(1, len(pending_sources) // 2):
            repair_sources = list(dict.fromkeys(failed_sources))
            logger.info('Repairing %s untranslated strings for %s', len(repair_sources), code)
            time.sleep(1.5)
            repair_errors: list[str] = []
            for batch in _chunks(repair_sources):
                try:
                    values = translate_strings(batch, code)
                except TranslationError as exc:
                    repair_errors.append(str(exc))
                    continue
                except Exception as exc:
                    repair_errors.append(str(exc))
                    logger.exception('Translation repair crashed for %s', code)
                    continue
                for source, value in zip(batch, values):
                    translated[source] = value if value else previous.get(source, source)
            batch_errors = repair_errors if repair_errors else []
            if not repair_errors:
                failed_sources = []
        # Gemini occasionally echoes an English UI sentence unchanged, often
        # because it contains a proper noun or course title. Re-request only
        # those copied-English strings with a stricter repair prompt.
        copy_candidates = [
            s for s in sources
            if translated.get(s) == s and _looks_like_untranslated_copy(s)
        ]
        if copy_candidates and not batch_errors:
            logger.info('Re-requesting %s copied-English strings for %s',
                        len(copy_candidates), code)
            for batch in _chunks(copy_candidates):
                try:
                    values = translate_strings(batch, code, repair=True)
                except Exception as exc:
                    logger.warning('Copied-English repair failed for %s: %s',
                                   code, str(exc)[:200])
                    break
                for source, value in zip(batch, values):
                    if value and value != source and _valid_translation(source, value):
                        translated[source] = value
        missing = [s for s in sources if not translated.get(s)]
        for source in missing:
            translated[source] = previous.get(source, source)
        improved = any(value != source for source, value in translated.items())
        if batch_errors:
            # Some calls failed: keep any prior/partial bundle but record an
            # error so the bundle is retried after the cooldown instead of
            # being marked fresh for another 24 hours.
            error = (f'{len(batch_errors)}/{len(batches)} translation batches '
                     f'failed: {batch_errors[-1]}')
            stored = translated if improved else {}
            UiTranslation.objects.filter(pk=row.pk).update(
                status=UiTranslation.STATUS_ERROR,
                strings=stored,
                translated_count=len(stored),
                source_hash=catalog['hash'],
                last_error=error[:2000],
                updated_at=timezone.now(),
            )
            row.refresh_from_db()
            return row
        if not improved and sources:
            # Nothing came back translated — keep any prior bundle and back off.
            error = 'Gemini did not return usable translations.'
            UiTranslation.objects.filter(pk=row.pk).update(
                status=UiTranslation.STATUS_ERROR,
                strings={},
                translated_count=0,
                last_error=error[:2000],
                updated_at=timezone.now(),
            )
            row.refresh_from_db()
            return row
        now = timezone.now()
        fallback_count = sum(1 for source, value in translated.items()
                             if value == source)
        error = (f'{fallback_count} strings fall back to English.'
                 if fallback_count > max(25, len(sources) // 20) else '')
        UiTranslation.objects.filter(pk=row.pk).update(
            strings=translated,
            translated_count=sum(1 for s in sources if translated.get(s)),
            source_count=len(sources),
            source_hash=catalog['hash'],
            status=UiTranslation.STATUS_READY,
            generated_at=now,
            last_error=error[:2000],
            updated_at=now,
        )
        row.refresh_from_db()
        return row
    except Exception as exc:
        logger.exception('UI translation bundle failed for %s', code)
        merged = dict(previous)
        merged.update(translated)
        improved = any(value != source for source, value in merged.items())
        UiTranslation.objects.filter(pk=row.pk).update(
            status=UiTranslation.STATUS_ERROR,
            strings=merged,
            translated_count=len(merged),
            last_error=str(exc)[:2000],
            updated_at=timezone.now(),
        )
        return _row_for(code)
    finally:
        try:
            close_old_connections()
        except Exception:
            pass


def ensure_bundle(lang: str, *, force: bool = False):
    """Synchronously build a bundle when stale (used by management command)."""
    code = normalize_lang(lang)
    if not code:
        return None
    if not force and not is_stale(_row_for(code)):
        return _row_for(code)
    return build_bundle(code, force=force)
