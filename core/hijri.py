"""Shared, accurate Hijri date helpers.

The site previously had three different Hijri calculations (browser Intl in
the React prayer strip, AlAdhan in a legacy helper, and nothing at all in
several places).  This module is the single source of truth:

* It asks AlAdhan's ``gToH`` endpoint using the Umm al-Qura based HJCoSA
  calendar and memoises the answer in Django's cache for a day.
* When the network is unavailable it falls back to the tabular Islamic
  (Kuwaiti) algorithm, which agrees with HJCoSA for the current decades.

Callers only ever see a plain dictionary, so they never block on a third
party twice and the whole site displays the same day.
"""

from __future__ import annotations

import logging
from datetime import date, datetime
from math import ceil, floor

import requests
from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

logger = logging.getLogger(__name__)

MONTHS_EN = (
    '', 'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani",
    'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', "Sha'ban",
    'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah',
)
MONTHS_AR = (
    '', 'مُحَرَّم', 'صَفَر', 'رَبِيع الأوَّل', 'رَبِيع الآخِر',
    'جُمَادَى الأُولَى', 'جُمَادَى الآخِرَة', 'رَجَب', 'شَعْبَان',
    'رَمَضَان', 'شَوَّال', 'ذُو القَعْدَة', 'ذُو الحِجَّة',
)
WEEKDAYS_EN = (
    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
    'Sunday',
)

# Cache keys: computed fallback expires sooner so the next request can retry
# the network once connectivity returns.
_CACHE_TTL_OK = 60 * 60 * 24
_CACHE_TTL_FALLBACK = 60 * 30


def _gregorian_to_jd(year: int, month: int, day: int) -> int:
    a = (14 - month) // 12
    y = year + 4800 - a
    m = month + 12 * a - 3
    return day + (153 * m + 2) // 5 + 365 * y + y // 4 - y // 100 + y // 400 - 32045


def _islamic_to_jd(year: int, month: int, day: int) -> float:
    return (day + ceil(29.5 * (month - 1)) + (year - 1) * 354
            + floor((3 + 11 * year) / 30) + 1948439.5 - 1)


def _fallback_hijri(d: date) -> tuple[int, int, int]:
    jd = floor(_gregorian_to_jd(d.year, d.month, d.day)) + 0.5
    year = floor((30 * (jd - 1948439.5) + 10646) / 10631)
    month = min(12, ceil((jd - (29 + _islamic_to_jd(year, 1, 1))) / 29.5) + 1)
    month = max(1, month)
    day = int(jd - _islamic_to_jd(year, month, 1)) + 1
    return int(year), int(month), int(day)


def _pack(d: date, hy: int, hm: int, hd: int, source: str) -> dict:
    month_en = MONTHS_EN[hm] if 1 <= hm <= 12 else str(hm)
    month_ar = MONTHS_AR[hm] if 1 <= hm <= 12 else ''
    return {
        'gregorian': d.isoformat(),
        'weekday': WEEKDAYS_EN[d.weekday()],
        'day': hd,
        'month': hm,
        'month_name': month_en,
        'month_ar': month_ar,
        'year': hy,
        'formatted': f'{hd} {month_en} {hy} AH',
        'short': f'{hd} {month_en} {hy}',
        'source': source,
    }


def _fetch_aladhan(d: date) -> tuple[int, int, int] | None:
    """Ask AlAdhan for the HJCoSA (Umm al-Qura) date. Never raises."""
    if not getattr(settings, 'HIJRI_LOOKUP_ENABLED', True):
        return None
    timeout = float(getattr(settings, 'HIJRI_API_TIMEOUT', 2.5))
    try:
        res = requests.get(
            'https://api.aladhan.com/v1/gToH',
            params={
                'date': d.strftime('%d-%m-%Y'),
                'calendarMethod': 'HJCoSA',
            },
            timeout=timeout,
            headers={'User-Agent': 'NAMETS/1.0 (+https://nametsabu.com.ng)'},
        )
        res.raise_for_status()
        payload = res.json()
        if payload.get('code') != 200:
            return None
        hijri = (payload.get('data') or {}).get('hijri') or {}
        day = int(str(hijri.get('day') or '').strip())
        year = int(str(hijri.get('year') or '').strip())
        month_raw = hijri.get('month') or {}
        month = int(month_raw.get('number') or 0)
        if not (1 <= day <= 30 and 1 <= month <= 12 and year > 1000):
            return None
        return year, month, day
    except Exception as exc:  # network, JSON, bad payload — never break a page
        logger.info('Hijri lookup failed for %s: %s', d, exc)
        return None


def hijri_for(when: date | datetime | None = None) -> dict:
    """Return the Hijri date dictionary for ``when`` (defaults to today)."""
    if when is None:
        when = timezone.localdate()
    if isinstance(when, datetime):
        d = when.date() if timezone.is_aware(when) else when.date()
    else:
        d = when
    key = f'core:hijri:v2:{d.isoformat()}'
    cached = cache.get(key)
    if isinstance(cached, dict) and cached.get('formatted'):
        return cached

    remote = _fetch_aladhan(d)
    if remote:
        hy, hm, hd = remote
        data = _pack(d, hy, hm, hd, 'aladhan')
        cache.set(key, data, _CACHE_TTL_OK)
        return data

    hy, hm, hd = _fallback_hijri(d)
    data = _pack(d, hy, hm, hd, 'calculated')
    cache.set(key, data, _CACHE_TTL_FALLBACK)
    return data
