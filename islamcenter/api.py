"""Islam Center API — public reads first, personal endpoints second.

Mounted by ``api/api.py`` at ``/api/v1/islam/``. The router is deliberately
flat so the SPA can cache each response under its own Supabase key.
"""

from __future__ import annotations

import threading
import re
from datetime import date, datetime, time as dtime, timedelta

from django.core.cache import cache
from django.db import connection
from django.db.models import Count, Prefetch, Q
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from urllib.parse import parse_qs, quote, urlparse
from ninja import Router
from ninja.errors import HttpError
from ninja.security import django_auth

from core.supabase_auth import DjangoTokenAuth, SupabaseJWTAuth

from .dua_titles import ALL_TITLES_EN, english_dua_title
from .importers import strip_arabic
from .models import (
    Dua, DuaCategory, Hadith, HadithCollection, IslamModule, IslamUnit,
    IslamVideo, LearningPath, PlaybackPosition, ProphetWorldSetting,
    QuranAyah, QuranEdition, QuranListeningPosition, QuranSurah, QuranTafsir,
    QuranTranslation,
)

router = Router(tags=['islam'])
AUTH = [django_auth, SupabaseJWTAuth(), DjangoTokenAuth()]

# Practice checks pass at 65%. Level exams keep their authored 16/20 (80%)
# standard and always present the full question bank. The SPA, the
# quiz-start payload and this grader must all agree, otherwise a learner can
# see "73%" and still be told "Not yet".
QUIZ_PASS_MARK = 65


def _is_level_exam_unit(unit) -> bool:
    return bool(unit and unit.slug.endswith('-exam'))


def _quiz_pass_mark(quiz) -> int:
    return quiz.pass_mark if _is_level_exam_unit(quiz.unit) else QUIZ_PASS_MARK


def _module(m: IslamModule) -> dict:
    return {
        'slug': m.slug,
        'title': m.title,
        'subtitle': m.subtitle,
        'kind': m.kind,
        'description_md': m.description_md,
        'icon': m.icon,
        'accent': m.accent,
        'audience': m.audience,
        'requires_auth': m.requires_auth,
        'est_minutes': m.est_minutes,
        'order': m.order,
        'unit_count': getattr(m, 'unit_count', None),
    }


_YT_ID_RE = re.compile(r'^[A-Za-z0-9_-]{6,20}$')
_DRIVE_ID_RE = re.compile(r'^[A-Za-z0-9_-]{10,120}$')


def _host(url: str) -> str:
    try:
        return (urlparse(url).hostname or '').lower()
    except Exception:
        return ''


def video_provider_for(url: str) -> str:
    """Classify the external host of a video link."""
    url = (url or '').strip()
    host = _host(url)
    if host in ('youtu.be', 'youtube.com', 'www.youtube.com', 'm.youtube.com',
                'youtube-nocookie.com', 'www.youtube-nocookie.com'):
        return IslamVideo.PROVIDER_YOUTUBE
    if host in ('drive.google.com', 'docs.google.com'):
        return IslamVideo.PROVIDER_DRIVE
    if host == 'res.cloudinary.com' or host.endswith('.cloudinary.com'):
        return IslamVideo.PROVIDER_CLOUDINARY
    if host in ('t.me', 'telegram.me', 'telegram.dog'):
        return IslamVideo.PROVIDER_TELEGRAM
    if host in ('wa.me', 'api.whatsapp.com', 'chat.whatsapp.com',
                'whatsapp.com', 'www.whatsapp.com'):
        return IslamVideo.PROVIDER_WHATSAPP
    return IslamVideo.PROVIDER_DIRECT


def youtube_video_id(url: str) -> str:
    url = (url or '').strip()
    try:
        parts = urlparse(url)
    except Exception:
        return ''
    host = (parts.hostname or '').lower()
    vid = ''
    if host == 'youtu.be':
        vid = parts.path.lstrip('/').split('/')[0]
    elif host.endswith('youtube.com') or host.endswith('youtube-nocookie.com'):
        if parts.path.startswith('/watch'):
            vid = (parse_qs(parts.query).get('v') or [''])[0]
        elif parts.path.startswith('/shorts/') or parts.path.startswith('/embed/') \
                or parts.path.startswith('/live/') or parts.path.startswith('/v/'):
            bits = parts.path.split('/')
            vid = bits[2] if len(bits) > 2 else ''
    vid = (vid or '').strip()
    return vid if _YT_ID_RE.match(vid) else ''


def drive_file_id(url: str) -> str:
    url = (url or '').strip()
    try:
        parts = urlparse(url)
    except Exception:
        return ''
    m = re.search(r'/file/d/([A-Za-z0-9_-]+)', parts.path)
    fid = m.group(1) if m else ((parse_qs(parts.query).get('id') or [''])[0])
    fid = (fid or '').strip()
    return fid if _DRIVE_ID_RE.match(fid) else ''


def video_embed_url(provider: str, url: str) -> str:
    if provider == IslamVideo.PROVIDER_YOUTUBE:
        vid = youtube_video_id(url)
        if vid:
            return f'https://www.youtube-nocookie.com/embed/{vid}?rel=0&modestbranding=1'
        return ''
    if provider == IslamVideo.PROVIDER_DRIVE:
        fid = drive_file_id(url)
        if fid:
            return f'https://drive.google.com/file/d/{fid}/preview'
        return ''
    if provider in (IslamVideo.PROVIDER_CLOUDINARY, IslamVideo.PROVIDER_DIRECT):
        return url or ''
    return ''


def video_download_url(provider: str, url: str) -> str:
    if provider == IslamVideo.PROVIDER_YOUTUBE:
        vid = youtube_video_id(url)
        return f'https://www.youtube.com/watch?v={vid}' if vid else url
    if provider == IslamVideo.PROVIDER_DRIVE:
        fid = drive_file_id(url)
        return f'https://drive.google.com/uc?export=download&id={fid}' if fid else url
    if provider == IslamVideo.PROVIDER_CLOUDINARY and '/upload/' in (url or '') \
            and 'fl_attachment' not in url:
        return url.replace('/upload/', '/upload/fl_attachment/', 1)
    return url or ''


def serialise_video(v: IslamVideo, admin: bool = False) -> dict:
    labels = v.labels if isinstance(v.labels, list) else []
    unit = None
    if v.unit_id:
        unit = {
            'id': v.unit_id, 'slug': v.unit.slug if v.unit else '',
            'title': v.unit.title if v.unit else '',
            'module_slug': v.unit.module.slug if v.unit and v.unit.module_id else '',
            'module_title': v.unit.module.title if v.unit and v.unit.module_id else '',
        }
    data = {
        'id': v.pk,
        'kind': v.kind,
        'slug': v.slug,
        'title': v.title,
        'description': v.description,
        'category': v.category or 'General',
        'labels': [str(x) for x in labels if str(x).strip()],
        'provider': v.provider,
        'provider_label': v.get_provider_display(),
        'url': v.url,
        'embed_url': video_embed_url(v.provider, v.url),
        'download_url': video_download_url(v.provider, v.url),
        'thumbnail_url': v.thumbnail_url,
        'has_thumbnail': bool(v.thumbnail),
        'duration_label': v.duration_label,
        'order': v.order,
        'is_published': v.is_published,
        'is_featured': v.is_featured,
        'unit': unit,
        'section_index': v.section_index,
        'section_title': v.section_title,
        'created_at': v.created_at.isoformat() if v.created_at else None,
        'updated_at': v.updated_at.isoformat() if v.updated_at else None,
    }
    if admin:
        data['thumbnail_content_type'] = v.thumbnail_content_type
        data['thumbnail_filename'] = v.thumbnail_filename
        data['created_by'] = (
            (v.created_by.get_full_name() or '').strip() or v.created_by.email
            if v.created_by_id else ''
        )
    return data


@router.get('/videos', auth=None)
def videos_list(request, kind: str = 'tutorial', q: str = '', category: str = ''):
    """Published tutorial recordings / lesson videos with search + filters."""
    qs = (IslamVideo.objects.filter(is_published=True)
          .select_related('unit', 'unit__module'))
    if kind:
        qs = qs.filter(kind=kind)
    if category:
        qs = qs.filter(category=category)
    q = (q or '').strip()
    if q:
        qs = qs.filter(
            Q(title__icontains=q) | Q(description__icontains=q)
            | Q(category__icontains=q) | Q(labels__icontains=q)
            | Q(section_title__icontains=q)
        )
    rows = list(qs.order_by('-is_featured', 'order', 'id')[:200])
    cats = (IslamVideo.objects.filter(is_published=True, kind=kind)
            .exclude(category='').values_list('category', flat=True).distinct())
    return {
        'count': len(rows),
        'categories': sorted({*cats, 'Getting started', 'Study Hub', 'Quran', 'Account'},
                             key=lambda s: s.lower()),
        'results': [serialise_video(v) for v in rows],
    }


@router.get('/videos/{pk}/thumbnail', auth=None)
def video_thumbnail(request, pk: int):
    """Serve an uploaded video poster from the database."""
    v = IslamVideo.objects.filter(pk=pk).only(
        'thumbnail', 'thumbnail_content_type', 'is_published').first()
    if v is None or not v.thumbnail:
        raise HttpError(404, 'not_found')
    response = HttpResponse(bytes(v.thumbnail), content_type=v.thumbnail_content_type or 'image/jpeg')
    response['Cache-Control'] = 'public, max-age=86400' if v.is_published else 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


@router.get('/videos/{slug}', auth=None)
def video_detail(request, slug: str):
    v = (IslamVideo.objects.filter(slug=slug, is_published=True)
         .select_related('unit', 'unit__module').first())
    if v is None:
        raise HttpError(404, 'not_found')
    return {'video': serialise_video(v)}


def _surah(s: QuranSurah) -> dict:
    return {
        'number': s.number,
        'name_ar': s.name_ar,
        'name_en': s.name_en,
        'name_translit': s.name_translit,
        'revelation_place': s.revelation_place,
        'verses_count': s.verses_count,
    }


def _surah_offsets() -> dict[int, int]:
    """Ayah number offset for each surah, e.g. surah 2 starts at 7."""
    global _OFFSETS
    if _OFFSETS is None:
        offsets: dict[int, int] = {}
        running = 0
        for number, verses in QuranSurah.objects.values_list('number', 'verses_count'):
            offsets[number] = running
            running += verses
        _OFFSETS = offsets
    return _OFFSETS


_OFFSETS: dict[int, int] | None = None

RECITERS = [
    {'id': 'ar.alafasy', 'name': 'Mishary Rashid al-Afasy', 'style': 'murattal'},
    {'id': 'ar.abdurrahmaansudais', 'name': 'Abdul Rahman al-Sudais', 'style': 'murattal',
     'template': 'https://everyayah.com/data/Abdurrahmaan_As-Sudais_192kbps/{surah}{ayah}.mp3'},
    {'id': 'ar.saoodshuraym', 'name': 'Saud al-Shuraim', 'style': 'murattal',
     'template': 'https://everyayah.com/data/Saood_ash-Shuraym_128kbps/{surah}{ayah}.mp3'},
    {'id': 'ar.mahermuaiqly', 'name': 'Maher al-Muaiqly', 'style': 'murattal'},
    {'id': 'ar.yasseraldosari', 'name': 'Yasser al-Dosari', 'style': 'murattal',
     'template': 'https://everyayah.com/data/Yasser_Ad-Dussary_128kbps/{surah}{ayah}.mp3'},
    {'id': 'ar.husary', 'name': 'Mahmoud Khalil al-Husary', 'style': 'murattal'},
    {'id': 'ar.minshawi', 'name': 'Mohamed Siddiq al-Minshawi', 'style': 'murattal'},
    {'id': 'ar.muhammadayyoub', 'name': 'Muhammad Ayyoub', 'style': 'murattal'},
    {'id': 'ar.hudhaify', 'name': 'Ali al-Hudhaify', 'style': 'murattal'},
    {'id': 'ar.shaatree', 'name': 'Abu Bakr al-Shatri', 'style': 'murattal'},
    {'id': 'ar.ahmedajamy', 'name': 'Ahmed ibn Ali al-Ajamy', 'style': 'murattal'},
]
AUDIO_BASE = 'https://cdn.islamic.network/quran/audio/128'
SURAH_CACHE_TTL = 24 * 60 * 60  # the Qur'an does not change; one build a day is plenty


def _global_ayah_number(surah: int, ayah: int) -> int:
    return _surah_offsets().get(surah, 0) + ayah


def _ayah(a: QuranAyah, translation_slugs: list[str] | None = None,
          tafsir_slugs: list[str] | None = None) -> dict:
    translations = []
    qs = getattr(a, 'wanted_translations', None)
    if qs is None:
        qs = a.translations.select_related('edition')
        if translation_slugs:
            qs = qs.filter(edition__slug__in=translation_slugs)
    for t in qs:
        translations.append({
            'edition': t.edition.slug,
            'name': t.edition.name,
            'language': t.edition.language,
            'text': t.text,
        })
    data = {
        'surah': a.surah.number,
        'number': a.number,
        'global': _global_ayah_number(a.surah.number, a.number),
        'text_uthmani': a.text_uthmani,
        'juz': a.juz,
        'page': a.page,
        'sajda': a.sajda,
        'translations': translations,
    }
    if tafsir_slugs:
        notes = getattr(a, 'wanted_tafsirs', None)
        if notes is None:
            notes = a.tafsirs.select_related('edition').filter(edition__slug__in=tafsir_slugs)
        data['tafsirs'] = [{
            'edition': t.edition.slug,
            'name': t.edition.name,
            'language': t.edition.language,
            'text': t.text,
        } for t in notes]
    return data


def _hadith(h: Hadith) -> dict:
    from .hadith_text import hadith_parts
    parts = hadith_parts(h.arabic, h.translation)
    return {
        'id': h.pk,
        'collection': h.collection.slug,
        'collection_name': h.collection.name_en,
        'number': h.number_in_book,
        'chapter': h.chapter.title_en if h.chapter else '',
        'chapter_number': h.chapter.number if h.chapter else 0,
        'chapter_title_ar': h.chapter.title_ar if h.chapter else '',
        'arabic': h.arabic,
        'translation': h.translation,
        'grade': h.grade,
        'graded_by': h.graded_by,
        'is_publishable': h.is_publishable,
        'source_url': h.source_url,
        # Readable split: main text (matn) vs narration chain/context.
        'narrator': parts['narrator'],
        'matn_ar': parts['matn_ar'],
        'isnad_ar': parts['isnad_ar'],
        'post_ar': parts['post_ar'],
        'matn_en': parts['matn_en'],
        'isnad_en': parts['isnad_en'],
        'post_en': parts['post_en'],
    }


def _dua(d: Dua) -> dict:
    return {
        'id': d.pk,
        'title': english_dua_title(d.title),
        'arabic': d.arabic,
        'transliteration': d.transliteration,
        'translation': d.translation,
        'reference': d.reference,
        'category': d.category.slug,
    }


# ---------------------------------------------------------------------------
# Hub
# ---------------------------------------------------------------------------
@router.get('/prophet-world/settings', auth=None)
def prophet_world_settings(request):
    value,_=ProphetWorldSetting.objects.get_or_create(pk=1)
    return {
        'islam.3d':value.islam_3d,
        'islam.audio':value.islam_audio,
        'islam.weather':value.islam_weather,
        'islam.3d_intro':value.islam_3d_intro,
        'islam.3d_quality_override':value.islam_3d_quality_override or None,
        'islam.3d_garden_hunt':value.islam_3d_garden_hunt,
    }


@router.get('/modules', auth=None)
def modules(request, audience: str = ''):
    from django.utils import timezone
    qs = IslamModule.objects.filter(enabled=True).filter(
        Q(published_at__isnull=True) | Q(published_at__lte=timezone.now())
    )
    qs = qs.filter(audience__in=['all', audience or 'all']).annotate(
        unit_count=Count('units', filter=Q(units__is_published=True)))
    return {'results': [_module(m) for m in qs.order_by('order', 'title')]}


@router.get('/modules/{slug}', auth=None)
def module_detail(request, slug: str):
    try:
        m = IslamModule.objects.get(slug=slug, enabled=True)
    except IslamModule.DoesNotExist:
        raise HttpError(404, 'not_found')
    units = m.units.filter(is_published=True, parent__isnull=True).order_by('order')
    return {
        **_module(m),
        'units': [{
            'id': u.pk, 'slug': u.slug, 'title': u.title, 'summary': u.summary,
            'content_type': u.content_type, 'est_minutes': u.est_minutes,
            'language': u.language,
        } for u in units],
    }


@router.get('/units/{module_slug}/{unit_slug}', auth=None)
def unit_detail(request, module_slug: str, unit_slug: str):
    """One lesson with its blocks resolved into displayable content.

    This payload is deliberately anonymous: it never embeds per-user progress,
    which lets the CDN and the service worker cache it for every reader.
    """
    from .models import Dua as DuaModel, Hadith as HadithModel, IslamBlock, IslamUnit

    try:
        unit = IslamUnit.objects.select_related('module').get(
            module__slug=module_slug, slug=unit_slug, is_published=True)
    except IslamUnit.DoesNotExist:
        raise HttpError(404, 'not_found')

    def resolve(block: IslamBlock) -> dict:
        payload = block.payload or {}
        base = {
            'id': block.pk, 'kind': block.kind, 'order': block.order,
            'source': ({
                'citation': block.source.citation,
                'url': block.source.url,
                'grade': block.source.grade,
                'publisher': block.source.publisher,
            } if block.source else None),
        }
        if block.kind == IslamBlock.KIND_AYAH:
            surah_no = int(payload.get('surah') or 0)
            start = int(payload.get('ayah_start') or 1)
            end = int(payload.get('ayah_end') or start)
            rows = QuranAyah.objects.select_related('surah').filter(
                surah__number=surah_no, number__gte=start, number__lte=end,
            ).prefetch_related('translations__edition').order_by('number')
            return {**base, 'ayahs': [_ayah(a) for a in rows]}
        if block.kind == IslamBlock.KIND_HADITH:
            h = HadithModel.objects.select_related('collection', 'chapter').filter(
                collection__slug=payload.get('collection', ''),
                number_in_book=int(payload.get('number') or 0),
            ).first()
            return {**base, 'hadith': _hadith(h) if h else None}
        if block.kind == IslamBlock.KIND_DUA:
            d = DuaModel.objects.filter(pk=int(payload.get('id') or 0)).first()
            return {**base, 'dua': _dua(d) if d else None}
        if block.media_id:
            return {**base, 'media': {
                'kind': block.media.kind, 'url': block.media.url,
                'alt': block.media.alt, 'credit': block.media.credit,
                'license': block.media.license,
            }}
        return {**base, 'payload': payload}

    quiz = unit.quizzes.filter(is_published=True).order_by('-id').first()
    return {
        'id': unit.pk,
        'module': {'slug': unit.module.slug, 'title': unit.module.title},
        'slug': unit.slug,
        'title': unit.title,
        'summary': unit.summary,
        'body_md': unit.body_md,
        'objectives': unit.objectives or [],
        'word_count': unit.word_count,
        'content_type': unit.content_type,
        'est_minutes': unit.est_minutes,
        'language': unit.language,
        'blocks': [resolve(b) for b in unit.blocks.select_related('source', 'media')],
        'glossary': [{
            'term': term.term, 'definition': term.definition,
            'aliases': term.aliases or [],
        } for term in unit.glossary_terms.all()],
        'quiz': ({
            'id': quiz.pk, 'title': quiz.title, 'pass_mark': _quiz_pass_mark(quiz),
            'question_count': quiz.questions.count(),
        } if quiz else None),
        'videos': [
            serialise_video(v)
            for v in IslamVideo.objects.filter(unit=unit, is_published=True)
            .select_related('unit', 'unit__module')
            .order_by('section_index', 'order', 'id')
        ],
    }


# ---------------------------------------------------------------------------
# Smart shared Verse of the Day (12-hour rotation) + Hijri calendar
# ---------------------------------------------------------------------------
VOTD_CACHE_TTL = 13 * 60 * 60  # one slot plus a small safety margin

# Compact English + Arabic fallbacks keep the card alive even on a database
# that has not imported the Qur'an corpus yet (fresh installs, tests).
_VOTD_FALLBACK_VERSES: dict[tuple[int, int], tuple[str, str, str, str]] = {
    (18, 10): (
        'Al-Kahf', 'الكهف',
        'إِذْ أَوَى الْفِتْيَةُ إِلَى الْكَهْفِ فَقَالُوا رَبَّنَا آتِنَا مِن لَّدُنكَ رَحْمَةً وَهَيِّئْ لَنَا مِنْ أَمْرِنَا رَشَدًا',
        'When the young men fled to the cave and said: “Our Lord, grant us mercy from Yourself and prepare for us right guidance in our affair.”',
    ),
    (2, 286): (
        'Al-Baqarah', 'البقرة',
        'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
        'Allah does not burden a soul beyond that it can bear.',
    ),
    (3, 139): (
        'Ali ’Imran', 'آل عمران',
        'وَلَا تَهِنُوا وَلَا تَحْزَنُوا وَأَنتُمُ الْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ',
        'Do not weaken and do not grieve, and you will be superior if you are [true] believers.',
    ),
    (13, 28): (
        'Ar-Ra’d', 'الرعد',
        'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
        'Verily, in the remembrance of Allah do hearts find rest.',
    ),
    (65, 3): (
        'At-Talaq', 'الطلاق',
        'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
        'And whoever relies upon Allah — then He is sufficient for him.',
    ),
    (94, 6): (
        'Ash-Sharh', 'الشرح',
        'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
        'Indeed, with hardship [will be] ease.',
    ),
    (103, 3): (
        'Al-’Asr', 'العصر',
        'إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ',
        'Except those who believe and do righteous deeds and advise each other to truth and advise each other to patience.',
    ),
    (39, 53): (
        'Az-Zumar', 'الزمر',
        'لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا',
        'Do not despair of the mercy of Allah. Indeed, Allah forgives all sins.',
    ),
    (2, 152): (
        'Al-Baqarah', 'البقرة',
        'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
        'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
    ),
    (2, 183): (
        'Al-Baqarah', 'البقرة',
        'يَا أَيُّهَا الَّذِينَ آمَنُوا كُتِبَ عَلَيْكُمُ الصِّيَامُ كَمَا كُتِبَ عَلَى الَّذِينَ مِن قَبْلِكُمْ لَعَلَّكُمْ تَتَّقُونَ',
        'O you who have believed, decreed upon you is fasting as it was decreed upon those before you that you may become righteous.',
    ),
    (2, 185): (
        'Al-Baqarah', 'البقرة',
        'شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ هُدًى لِّلنَّاسِ وَبَيِّنَاتٍ مِّنَ الْهُدَىٰ وَالْفُرْقَانِ',
        'The month of Ramadan [is that] in which was revealed the Qur’an, a guidance for the people and clear proofs of guidance and criterion.',
    ),
    (97, 3): (
        'Al-Qadr', 'القدر',
        'لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ',
        'The Night of Decree is better than a thousand months.',
    ),
    (5, 3): (
        'Al-Ma’idah', 'المائدة',
        'الْيَوْمَ أَكْمَلْتُ لَكُمْ دِينَكُمْ وَأَتْمَمْتُ عَلَيْكُمْ نِعْمَتِي وَرَضِيتُ لَكُمُ الْإِسْلَامَ دِينًا',
        'This day I have perfected for you your religion and completed My favour upon you and have approved for you Islam as religion.',
    ),
    (108, 2): (
        'Al-Kawthar', 'الكوثر',
        'فَصَلِّ لِرَبِّكَ وَانْحَرْ',
        'So pray to your Lord and sacrifice [to Him alone].',
    ),
    (9, 36): (
        'At-Tawbah', 'التوبة',
        'إِنَّ عِدَّةَ الشُّهُورِ عِندَ اللَّهِ اثْنَا عَشَرَ شَهْرًا فِي كِتَابِ اللَّهِ يَوْمَ خَلَقَ السَّمَاوَاتِ وَالْأَرْضَ مِنْهَا أَرْبَعَةٌ حُرُمٌ',
        'Indeed, the number of months with Allah is twelve [lunar] months in the register of Allah from the day He created the heavens and the earth; of these, four are sacred.',
    ),
    (89, 2): (
        'Al-Fajr', 'الفجر',
        'وَلَيَالٍ عَشْرٍ',
        'And [by] ten nights.',
    ),
    (2, 203): (
        'Al-Baqarah', 'البقرة',
        'وَاذْكُرُوا اللَّهَ فِي أَيَّامٍ مَّعْدُودَاتٍ',
        'And remember Allah during [specific] numbered days.',
    ),
}

# Normal rota of beloved verses; deterministic per date + 12-hour slot.
_VOTD_DAILY_REFS: list[tuple[int, int]] = [
    (2, 286), (3, 139), (13, 28), (65, 3), (94, 6), (103, 3),
    (39, 53), (2, 152), (2, 183), (13, 28), (103, 3), (39, 53),
]

_VOTD_KAHF_REFS: list[tuple[int, int]] = [(18, n) for n in range(1, 11)]


def _votd_ayah_payload(surah_no: int, ayah_no: int) -> dict:
    """Fetch one ayah from the imported corpus or the compact fallback."""
    row = (QuranAyah.objects.select_related('surah')
           .prefetch_related('translations__edition')
           .filter(surah__number=surah_no, number=ayah_no).first())
    if row:
        translations = list(row.translations.all())
        default = next(
            (t for t in translations if t.edition.is_default and t.edition.language == 'en'),
            None,
        ) or next((t for t in translations if t.edition.language == 'en'), None) \
          or (translations[0] if translations else None)
        translation = default.text if default else ''
        translation_name = default.edition.name if default else ''
        surah_name = row.surah.name_translit or row.surah.name_en or f'Surah {surah_no}'
        surah_ar = row.surah.name_ar or ''
        return {
            'surah': surah_no,
            'ayah': ayah_no,
            'surah_name': surah_name,
            'surah_name_ar': surah_ar,
            'arabic': row.text_uthmani,
            'translation': translation,
            'translation_name': translation_name,
            'reference': f'Surah {surah_name} {surah_no}:{ayah_no}',
            'url': f'/islam/quran/{surah_no}?ayah={ayah_no}',
        }
    fallback = _VOTD_FALLBACK_VERSES.get((surah_no, ayah_no))
    if not fallback:
        same_surah = [key for key in _VOTD_FALLBACK_VERSES if key[0] == surah_no]
        fallback_key = same_surah[0] if same_surah else next(iter(_VOTD_FALLBACK_VERSES))
        surah_no, ayah_no = fallback_key
        fallback = _VOTD_FALLBACK_VERSES[fallback_key]
    name, name_ar, arabic, translation = fallback
    return {
        'surah': surah_no,
        'ayah': ayah_no,
        'surah_name': name,
        'surah_name_ar': name_ar,
        'arabic': arabic,
        'translation': translation,
        'translation_name': 'Saheeh International',
        'reference': f'Surah {name} {surah_no}:{ayah_no}',
        'url': f'/islam/quran/{surah_no}?ayah={ayah_no}',
    }


def _votd_theme(hijri: dict, day: date) -> tuple[dict, dict | None]:
    """Return (primary theme, optional occasion) for the given day.

    Friday always leads with Surah Al-Kahf, as the Prophet ﷺ encouraged.
    Other days are themed around Ramadans, Eids, the sacred months and the
    days/seasons the Prophet ﷺ recommended for fasting.
    """
    month = int(hijri.get('month') or 0)
    hday = int(hijri.get('day') or 0)
    weekday = day.weekday()  # Monday=0 … Friday=4
    is_friday = weekday == 4

    def hadith(text: str, source: str) -> dict:
        return {'text': text, 'source': source}

    occasion: dict | None = None
    daily: dict

    if month == 9:
        if hday >= 21 and hday % 2 == 1:
            daily = {
                'key': 'laylat_al_qadr',
                'label': 'Ramadan · Last Ten Nights',
                'title': 'Seek Laylat al-Qadr',
                'description': 'The last ten nights of Ramadan are here. Increase your prayer, Qur’an and du’a — Laylat al-Qadr is better than a thousand months.',
                'icon': '✨',
                'accent': 'gold',
                'hadith': hadith(
                    'Whoever stands in prayer on Laylat al-Qadr out of faith and seeking reward, his previous sins will be forgiven.',
                    'Sahih al-Bukhari — Abu Hurayrah (may Allah be pleased with him)',
                ),
                'verse': (97, 3),
            }
        else:
            daily = {
                'key': 'ramadan',
                'label': 'Ramadan Kareem',
                'title': 'The month of the Qur’an and fasting',
                'description': 'Ramadan is a season of mercy, patience and nearness to Allah. Fast, recite and give.',
                'icon': '🌙',
                'accent': 'green',
                'hadith': hadith(
                    'Whoever fasts Ramadan out of sincere faith and hoping to attain Allah’s reward, all his past sins will be forgiven.',
                    'Sahih al-Bukhari 38 — Abu Hurayrah (may Allah be pleased with him)',
                ),
                'verse': (2, 183),
            }
    elif month == 10 and hday == 1:
        daily = {
            'key': 'eid_fitr',
            'label': 'Eid Mubarak',
            'title': 'Eid al-Fitr — a day of gratitude',
            'description': 'Complete the fast of Ramadan with joy, takbir, family and charity. And keep the momentum with voluntary fasts.',
            'icon': '🎉',
            'accent': 'gold',
            'hadith': hadith(
                'Whoever fasts Ramadan and follows it with six days of Shawwal, it will be as if he fasted for a lifetime.',
                'Sahih Muslim — Abu Ayyub al-Ansari (may Allah be pleased with him)',
            ),
            'verse': (2, 185),
        }
    elif month == 12 and hday == 10:
        daily = {
            'key': 'eid_adha',
            'label': 'Eid al-Adha',
            'title': 'Eid al-Adha — the day of sacrifice',
            'description': 'A day of gratitude, takbir and sharing. Remember those in need and follow the way of Ibrahim (peace be upon him).',
            'icon': '🐏',
            'accent': 'gold',
            'hadith': hadith(
                'The best day in the sight of Allah is the Day of Sacrifice.',
                'Sunan Abi Dawud — Abdullah ibn Qurṭ (may Allah be pleased with him)',
            ),
            'verse': (108, 2),
        }
    elif month == 12 and 11 <= hday <= 13:
        daily = {
            'key': 'tashreeq',
            'label': 'Days of Tashreeq',
            'title': 'Eat, drink and remember Allah',
            'description': 'The 11th–13th of Dhul-Hijjah are days of remembrance and gratitude; fasting on these days is not allowed.',
            'icon': '🤲',
            'accent': 'green',
            'hadith': hadith(
                'The days of Mina are days of eating, drinking and remembering Allah.',
                'Sahih Muslim — Ibn ‘Umar (may Allah be pleased with him)',
            ),
            'verse': (2, 203),
        }
    elif month == 12 and hday == 9:
        daily = {
            'key': 'arafah',
            'label': 'Day of Arafah',
            'title': 'Fasting the Day of Arafah',
            'description': 'For those not standing at Arafah, fasting this day is an immense means of forgiveness. Make du’a — especially for your families and the ummah.',
            'icon': '🤍',
            'accent': 'blue',
            'hadith': hadith(
                'Fasting the day of Arafah expiates the sins of the previous year and the coming year.',
                'Sahih Muslim — Abu Qatadah (may Allah be pleased with him)',
            ),
            'verse': (5, 3),
        }
    elif month == 12 and 1 <= hday <= 8:
        daily = {
            'key': 'dhul_hijjah',
            'label': 'First Ten Days of Dhul-Hijjah',
            'title': 'The most beloved days for good deeds',
            'description': 'These ten days are among the best of the year. Fast, give charity, make dhikr and increase your good deeds.',
            'icon': '🕋',
            'accent': 'gold',
            'hadith': hadith(
                'There are no days on which righteous deeds are more beloved to Allah than these ten days.',
                'Sahih al-Bukhari 969 — Ibn ‘Abbas (may Allah be pleased with him)',
            ),
            'verse': (89, 2),
        }
    elif month == 1 and hday == 10:
        daily = {
            'key': 'ashura',
            'label': 'Day of Ashura',
            'title': 'Fasting the Day of Ashura',
            'description': 'Fast the 10th of Muharram seeking Allah’s reward, alongside the 9th where possible.',
            'icon': '🤍',
            'accent': 'blue',
            'hadith': hadith(
                'Fasting the day of Ashura expiates the sins of the previous year.',
                'Sahih Muslim — Abu Qatadah (may Allah be pleased with him)',
            ),
            'verse': (9, 36),
        }
    elif month == 1 and hday == 9:
        daily = {
            'key': 'tasua',
            'label': 'Tasu‘a — 9th Muharram',
            'title': 'Fast the 9th and the 10th',
            'description': 'The Prophet ﷺ fasted Ashura and intended to add the ninth day; combine them if you can.',
            'icon': '🤍',
            'accent': 'blue',
            'hadith': hadith(
                'If I live until next year, I will certainly fast the ninth day.',
                'Sahih Muslim — Ibn ‘Abbas (may Allah be pleased with him)',
            ),
            'verse': (9, 36),
        }
    elif month == 1:
        daily = {
            'key': 'muharram',
            'label': 'Muharram · Sacred Month',
            'title': 'The month of Allah',
            'description': 'Muharram opens the Hijri year and is one of the four sacred months. Increase voluntary fasting and remembrance.',
            'icon': '🌙',
            'accent': 'green',
            'hadith': hadith(
                'The best fasting after Ramadan is in the month of Allah, Muharram.',
                'Sahih Muslim — Abu Hurayrah (may Allah be pleased with him)',
            ),
            'verse': (9, 36),
        }
    elif month == 8:
        daily = {
            'key': 'shaban',
            'label': "Sha’ban · Month of the Prophet ﷺ",
            'title': 'Prepare your heart for Ramadan',
            'description': 'The Prophet ﷺ fasted much of Sha’ban. Begin turning back to Allah, the Qur’an and fasting before Ramadan arrives.',
            'icon': '🌙',
            'accent': 'green',
            'hadith': hadith(
                'The Messenger of Allah ﷺ used to fast in Sha’ban more than any other month.',
                'Sahih Muslim — ‘A’ishah (may Allah be pleased with her)',
            ),
            'verse': (2, 183),
        }
    elif month == 7:
        daily = {
            'key': 'rajab',
            'label': 'Rajab · Sacred Month',
            'title': 'A sacred month of mercy',
            'description': 'Rajab is one of the four sacred months. Guard your deeds, increase istighfar and prepare for the seasons of worship ahead.',
            'icon': '🌙',
            'accent': 'green',
            'hadith': hadith(
                'The year is twelve months, of which four are sacred: Dhul-Qa’dah, Dhul-Hijjah, Muharram and Rajab.',
                'Sahih al-Bukhari 3197 — Abu Bakrah (may Allah be pleased with him)',
            ),
            'verse': (9, 36),
        }
    elif month == 11:
        daily = {
            'key': 'dhul_qadah',
            'label': 'Dhul-Qa’dah · Sacred Month',
            'title': 'A month of stillness and worship',
            'description': 'Dhul-Qa’dah is one of the four sacred months — a quiet season to slow down, repent and worship with intention.',
            'icon': '🌙',
            'accent': 'green',
            'hadith': hadith(
                'The year is twelve months, of which four are sacred: Dhul-Qa’dah, Dhul-Hijjah, Muharram and Rajab.',
                'Sahih al-Bukhari 3197 — Abu Bakrah (may Allah be pleased with him)',
            ),
            'verse': (9, 36),
        }
    elif 13 <= hday <= 15:
        daily = {
            'key': 'white_days',
            'label': 'Ayyam al-Beed · White Days',
            'title': 'Fasting the three white days',
            'description': 'The 13th, 14th and 15th of every lunar month are a Prophetic habit of voluntary fasting.',
            'icon': '🤍',
            'accent': 'blue',
            'hadith': hadith(
                'If you fast three days of every month, then fast the 13th, 14th and 15th.',
                'Jami‘ at-Tirmidhi — Abu Dharr (may Allah be pleased with him)',
            ),
            'verse': (2, 183),
        }
    elif weekday in (0, 3):
        daily = {
            'key': 'monday_thursday',
            'label': 'Monday / Thursday · Deeds Presented',
            'title': 'Fast on the day deeds are presented',
            'description': 'Monday and Thursday are days on which deeds are presented to Allah. Fasting on them is a beloved Sunnah.',
            'icon': '🌿',
            'accent': 'green',
            'hadith': hadith(
                'Deeds are presented on Monday and Thursday, and I love that my deeds are presented while I am fasting.',
                'Jami‘ at-Tirmidhi — Abu Hurayrah (may Allah be pleased with him)',
            ),
            'verse': (2, 183),
        }
    else:
        daily = {
            'key': 'daily',
            'label': 'Verse of the Day',
            'title': 'Guided by the Qur’an',
            'description': 'Pause for a moment with the words of Allah — one verse to carry through your day.',
            'icon': '📖',
            'accent': 'green',
            'hadith': hadith(
                'The best of you are those who learn the Qur’an and teach it.',
                'Sahih al-Bukhari 5027 — ‘Uthman (may Allah be pleased with him)',
            ),
            'verse': None,
        }

    # Major occasions are never hidden by Friday's Al-Kahf focus.
    if (month, hday) in [(10, 1), (12, 10), (12, 9), (1, 10), (9, 1)]:
        occasion = daily

    if is_friday:
        friday = {
            'key': 'friday',
            'label': 'Jumu‘ah Mubarak',
            'title': 'Friday · Surah Al-Kahf',
            'description': 'It is Friday — the best day of the week. Read Surah Al-Kahf and send abundant salawat upon the Prophet ﷺ.',
            'icon': '🕌',
            'accent': 'gold',
            'hadith': hadith(
                'Whoever recites Surah Al-Kahf on Friday, it will be a light for him between the two Fridays.',
                'Al-Hakim, al-Mustadrak; graded sahih by Al-Albani',
            ),
            'verse': None,
            'prompt': {
                'title': 'Read at least 10 verses of Surah Al-Kahf',
                'text': 'Click through and read at least ten verses today — the Prophet ﷺ said it is a protection from the Dajjal.',
                'hadith': 'Whoever memorises ten verses from the beginning of Surah Al-Kahf will be protected from the Dajjal.',
                'hadith_source': 'Sahih Muslim 809 — Abu Darda’ (may Allah be pleased with him)',
                'cta': 'Read Surah Al-Kahf',
                'url': '/islam/quran/18',
            },
        }
        return friday, occasion
    return daily, None


def build_votd(day: date, slot: int = 0) -> dict:
    """Assemble the complete, deterministic payload for one 12h slot."""
    from core.hijri import hijri_for

    slot = 1 if int(slot) else 0
    hijri = hijri_for(day)
    theme, occasion = _votd_theme(hijri, day)

    if theme['key'] == 'friday':
        refs = _VOTD_KAHF_REFS
        index = (day.toordinal() * 2 + slot) % len(refs)
    else:
        ref = theme.get('verse')
        if ref:
            # Themed days lead with the occasion's verse in the first slot and
            # rotate to a second, distinct verse after 12:00 so the card still
            # changes at every boundary.
            alt_index = (day.toordinal() + slot) % len(_VOTD_DAILY_REFS)
            alt = _VOTD_DAILY_REFS[alt_index]
            if alt == ref:
                alt = _VOTD_DAILY_REFS[(alt_index + 1) % len(_VOTD_DAILY_REFS)]
            refs = [ref, alt]
            index = slot
        else:
            refs = _VOTD_DAILY_REFS
            index = (day.toordinal() * 2 + slot) % len(refs)
    surah_no, ayah_no = refs[index]
    verse = _votd_ayah_payload(surah_no, ayah_no)

    # If a themed verse was requested but the corpus has it, great. If the
    # fallback corpus lacked it we still return a real verse rather than a
    # broken link; swap to the daily rota in that case.
    if theme['key'] != 'friday' and (surah_no, ayah_no) not in _VOTD_FALLBACK_VERSES:
        if not QuranAyah.objects.filter(surah__number=surah_no, number=ayah_no).exists():
            alt_surah, alt_ayah = _VOTD_DAILY_REFS[index % len(_VOTD_DAILY_REFS)]
            verse = _votd_ayah_payload(alt_surah, alt_ayah)

    payload = {
        'date': day.isoformat(),
        'slot': slot,
        'slot_key': f'{day.isoformat()}:{slot}',
        'changes_at': (datetime.combine(day, dtime(hour=12 if slot == 0 else 0))
                       + (timedelta(days=1) if slot == 1 else timedelta())).isoformat(),
        'weekday': hijri['weekday'],
        'is_friday': hijri['weekday'] == 'Friday',
        'hijri': hijri,
        'theme': {
            'key': theme['key'],
            'label': theme['label'],
            'title': theme['title'],
            'description': theme['description'],
            'icon': theme['icon'],
            'accent': theme['accent'],
            'hadith': theme['hadith'],
            'prompt': theme.get('prompt'),
        },
        'occasion': ({
            'key': occasion['key'],
            'label': occasion['label'],
            'title': occasion['title'],
            'description': occasion['description'],
            'icon': occasion['icon'],
            'hadith': occasion['hadith'],
        } if occasion else None),
        'verse': verse,
    }
    return payload


def _votd_slot_for(dt) -> int:
    return 0 if dt.hour < 12 else 1


@router.get('/votd', auth=None)
def verse_of_the_day(request):
    """Shared Verse of the Day — cached 12 hours for every visitor.

    The payload rotates at 00:00 and 12:00 local time (Africa/Lagos), so the
    text, theme, hadith hint and Hijri date are identical for all readers
    within a slot and change automatically twice a day.
    """
    now_local = timezone.localtime()
    day = now_local.date()
    slot = _votd_slot_for(now_local)
    key = f'islam:votd:v2:{day.isoformat()}:{slot}'
    payload = cache.get(key)
    if not isinstance(payload, dict):
        payload = build_votd(day, slot)
        cache.set(key, payload, VOTD_CACHE_TTL)
    # Edge/CDN clients may cache briefly too, but never past the 12h boundary.
    seconds_to_boundary = (
        (12 - now_local.hour) * 3600 - now_local.minute * 60 - now_local.second
        if slot == 0 else
        (24 - now_local.hour) * 3600 - now_local.minute * 60 - now_local.second
    )
    max_age = max(60, min(seconds_to_boundary, 3600))
    resp = JsonResponse(payload)
    resp['Cache-Control'] = f'public, max-age={max_age}, stale-while-revalidate=600'
    return resp


@router.get('/stats', auth=None)
def stats(request):
    return {
        'surahs': QuranSurah.objects.count(),
        'ayahs': QuranAyah.objects.count(),
        'hadith': Hadith.objects.count(),
        'collections': HadithCollection.objects.count(),
        'duas': Dua.objects.count(),
        'modules': IslamModule.objects.filter(enabled=True).count(),
        'paths': LearningPath.objects.filter(is_published=True).count(),
    }


# ---------------------------------------------------------------------------
# Quran
# ---------------------------------------------------------------------------
@router.get('/quran/surahs', auth=None)
def quran_surahs(request):
    return {'results': [_surah(s) for s in QuranSurah.objects.all()]}


@router.get('/quran/editions', auth=None)
def quran_editions(request):
    rows = []
    texts = dict(QuranTranslation.objects.values_list('edition').annotate(Count('id')).order_by())
    notes = dict(QuranTafsir.objects.values_list('edition').annotate(Count('id')).order_by())
    for e in QuranEdition.objects.filter(enabled=True):
        count = (notes if e.kind == QuranEdition.KIND_TAFSIR else texts).get(e.pk, 0)
        rows.append({
            'slug': e.slug, 'name': e.name, 'language': e.language,
            'translator': e.translator, 'license': e.license,
            'kind': e.kind, 'count': count, 'is_default': e.is_default,
        })
    return {'results': rows}


@router.get('/quran/reciters', auth=None)
def quran_reciters(request):
    return {
        'base': AUDIO_BASE,
        'results': RECITERS,
    }


def _surah_cache_key(number: int, slugs: list[str], tafsir_slugs: list[str]) -> str:
    return 'islam:surah:v1:%d:%s:%s' % (
        number, ','.join(sorted(slugs)), ','.join(sorted(tafsir_slugs)))


def _build_surah(number: int, slugs: list[str], tafsir_slugs: list[str],
                 limit: int = 0, offset: int = 0) -> dict:
    surah = QuranSurah.objects.get(number=number)
    # Fetch only the requested editions, in three queries for any length.
    texts = QuranTranslation.objects.select_related('edition').order_by('pk')
    notes = QuranTafsir.objects.select_related('edition').order_by('pk')
    if slugs:
        texts = texts.filter(edition__slug__in=slugs)
    notes = notes.filter(edition__slug__in=tafsir_slugs) if tafsir_slugs else notes.none()
    qs = surah.ayahs.select_related('surah').prefetch_related(
        Prefetch('translations', queryset=texts, to_attr='wanted_translations'),
        Prefetch('tafsirs', queryset=notes, to_attr='wanted_tafsirs'),
    ).order_by('number')
    if limit:
        qs = qs[offset:offset + limit]
    ayahs = [_ayah(a, slugs, tafsir_slugs) for a in qs]
    return {
        **_surah(surah),
        'ayahs': ayahs,
        'partial': len(ayahs) < surah.verses_count,
    }


def _warm_surah_cache(number: int, slugs: list[str], tafsir_slugs: list[str]) -> None:
    """Build and store the complete surah in the background after a fast
    first-50 response, so the next visitor gets the whole thing instantly."""
    key = _surah_cache_key(number, slugs, tafsir_slugs)
    lock = key + ':warm'
    if not cache.add(lock, 1, 180):
        return
    try:
        if cache.get(key) is None:
            cache.set(key, _build_surah(number, slugs, tafsir_slugs), SURAH_CACHE_TTL)
    except Exception:
        pass
    finally:
        try:
            connection.close()
        except Exception:
            pass
        cache.delete(lock)


@router.get('/quran/surahs/{number}', auth=None)
def quran_surah(request, number: int, translations: str = 'en.saheeh',
                tafsir: str = '', limit: int = 0, offset: int = 0):
    limit = max(0, min(int(limit or 0), 300))
    offset = max(0, int(offset or 0))
    slugs = [s.strip() for s in translations.split(',') if s.strip()]
    tafsir_slugs = [s.strip() for s in tafsir.split(',') if s.strip()]
    key = _surah_cache_key(number, slugs, tafsir_slugs)

    full = cache.get(key)
    if full is not None:
        ayahs = full.get('ayahs', [])
        sliced = ayahs[offset:offset + limit] if limit else ayahs[offset:]
        return {
            **{k: v for k, v in full.items() if k != 'ayahs'},
            'ayahs': sliced,
            'partial': len(sliced) < int(full.get('verses_count') or len(ayahs)),
        }

    try:
        partial = _build_surah(number, slugs, tafsir_slugs, limit, offset)
    except QuranSurah.DoesNotExist:
        return {'error': 'not_found'}

    # A request for the first page answers immediately; the rest of a long
    # surah (al-Baqarah has 286 ayahs) is warmed in the background.
    if partial['partial']:
        threading.Thread(
            target=_warm_surah_cache,
            args=(number, slugs, tafsir_slugs),
            daemon=True,
        ).start()
    else:
        cache.set(key, partial, SURAH_CACHE_TTL)
    return partial


@router.get('/quran/ayah/{surah}/{ayah}', auth=None)
def quran_ayah(request, surah: int, ayah: int):
    try:
        a = QuranAyah.objects.select_related('surah').get(
            surah__number=surah, number=ayah)
    except QuranAyah.DoesNotExist:
        return {'error': 'not_found'}
    data = _ayah(a)
    data['tafsirs'] = [{
        'edition': t.edition.slug, 'name': t.edition.name, 'text': t.text,
    } for t in a.tafsirs.select_related('edition')]
    return data


@router.get('/quran/search', auth=None)
def quran_search(request, q: str = '', limit: int = 20, offset: int = 0):
    q = (q or '').strip()
    if len(q) < 2:
        return {'count': 0, 'results': []}
    simple = strip_arabic(q)
    qs = QuranAyah.objects.select_related('surah').filter(
        Q(text_simple__icontains=simple) | Q(translations__text__icontains=q)
    ).distinct()
    total = qs.count()
    limit = max(1, min(limit, 50))
    rows = qs.order_by('surah__number', 'number')[offset:offset + limit]
    return {
        'count': total,
        'results': [{
            'surah': a.surah.number,
            'surah_name': a.surah.name_en,
            'number': a.number,
            'text_uthmani': a.text_uthmani,
        } for a in rows],
    }


# ---------------------------------------------------------------------------
# Hadith
# ---------------------------------------------------------------------------
@router.get('/hadith/collections', auth=None)
def hadith_collections(request):
    qs = HadithCollection.objects.annotate(
        hadith_count=Count('hadiths')).order_by('order', 'name_en')
    return {'results': [{
        'slug': c.slug, 'name_en': c.name_en, 'name_ar': c.name_ar,
        'author': c.author, 'authenticity': c.authenticity,
        'count': c.hadith_count, 'source_url': c.source_url,
    } for c in qs]}


@router.get('/hadith/collections/{slug}/chapters', auth=None)
def hadith_chapters(request, slug: str):
    try:
        collection = HadithCollection.objects.get(slug=slug)
    except HadithCollection.DoesNotExist:
        return {'error': 'not_found'}
    return {'results': [{
        'number': c.number, 'title_en': c.title_en, 'title_ar': c.title_ar,
    } for c in collection.chapters.all()]}


@router.get('/hadith/collections/{slug}', auth=None)
def hadith_list(request, slug: str, chapter: int = 0, q: str = '',
                page: int = 1, per_page: int = 25):
    try:
        collection = HadithCollection.objects.get(slug=slug)
    except HadithCollection.DoesNotExist:
        return {'error': 'not_found'}
    qs = collection.hadiths.select_related('chapter', 'collection').order_by('number_in_book')
    if chapter:
        qs = qs.filter(chapter__number=chapter)
    if q:
        qs = qs.filter(Q(translation__icontains=q) | Q(arabic__icontains=q))
    total = qs.count()
    per_page = max(1, min(per_page, 50))
    page = max(1, page)
    start = (page - 1) * per_page
    return {
        'count': total, 'page': page, 'per_page': per_page,
        'pages': (total + per_page - 1) // per_page,
        'results': [_hadith(h) for h in qs[start:start + per_page]],
    }


@router.get('/hadith/collections/{slug}/{number}', auth=None)
def hadith_detail(request, slug: str, number: int):
    try:
        h = Hadith.objects.select_related('collection', 'chapter').get(
            collection__slug=slug, number_in_book=number)
    except Hadith.DoesNotExist:
        return {'error': 'not_found'}
    data = _hadith(h)
    prev_q = (Hadith.objects.filter(collection=h.collection, number_in_book__lt=number)
              .order_by('-number_in_book').values_list('number_in_book', flat=True).first())
    next_q = (Hadith.objects.filter(collection=h.collection, number_in_book__gt=number)
              .order_by('number_in_book').values_list('number_in_book', flat=True).first())
    data['prev_number'] = prev_q
    data['next_number'] = next_q
    return data


@router.get('/hadith/daily', auth=None)
def hadith_daily(request):
    from datetime import date
    # Counting per collection uses the index; skipping rows across the whole
    # joined table took about a second.
    rows = list(Hadith.objects.filter(is_publishable=True).order_by('collection__order')
                .values_list('collection_id').annotate(n=Count('id')))
    count = sum(n for _, n in rows)
    if not count:
        return {'error': 'empty'}
    index = date.today().toordinal() % count
    for collection_id, n in rows:
        if index < n:
            break
        index -= n
    pk = Hadith.objects.filter(
        collection_id=collection_id, is_publishable=True,
    ).order_by('number_in_book').values_list('pk', flat=True)[index]
    return _hadith(Hadith.objects.select_related('collection', 'chapter').get(pk=pk))


# ---------------------------------------------------------------------------
# Duas
# ---------------------------------------------------------------------------
@router.get('/duas/categories', auth=None)
def dua_categories(request):
    qs = DuaCategory.objects.annotate(dua_count=Count('duas')).order_by('order', 'title')
    return {'results': [{
        'slug': c.slug, 'title': c.title, 'title_ar': c.title_ar,
        'count': c.dua_count,
    } for c in qs]}


@router.get('/duas', auth=None)
def duas(request, category: str = '', q: str = '', limit: int = 50, offset: int = 0):
    qs = Dua.objects.select_related('category')
    if category:
        qs = qs.filter(category__slug=category)
    if q:
        title_q = Q(title__icontains=q) | Q(translation__icontains=q) | Q(arabic__icontains=q)
        # Rows imported before English titles were added still carry the Arabic
        # heading, so match the English title back to its stored heading too.
        needle = q.strip().lower()
        if needle:
            stored = [ar for ar, en in ALL_TITLES_EN.items() if needle in en.lower()]
            if stored:
                title_q |= Q(title__in=stored)
        qs = qs.filter(title_q)
    total = qs.count()
    limit = max(1, min(limit, 200))
    offset = max(0, offset)
    return {
        'count': total,
        'results': [_dua(d) for d in qs[offset:offset + limit]],
    }


# ---------------------------------------------------------------------------
# Learning paths
# ---------------------------------------------------------------------------
@router.get('/learn/paths', auth=None)
def learn_paths(request):
    from django.db.models import Prefetch
    from .models import IslamUnit
    unit_qs = IslamUnit.objects.filter(is_published=True, parent__isnull=True).order_by('order')
    qs = LearningPath.objects.filter(is_published=True).prefetch_related(
        Prefetch('modules__module__units', queryset=unit_qs),
        'modules__module',
    )
    results = []
    for p in qs:
        modules = []
        all_units = []
        for pm in sorted(p.modules.all(), key=lambda row: (row.order, row.module.title)):
            units = list(pm.module.units.all())
            all_units.extend(units)
            modules.append({
                'slug': pm.module.slug, 'title': pm.module.title,
                'order': pm.order, 'required': pm.is_required,
                'unit_count': len(units),
                'lesson_count': sum(1 for u in units if u.content_type != IslamUnit.TYPE_QUIZ),
            })
        lessons = [u for u in all_units if u.content_type != IslamUnit.TYPE_QUIZ]
        results.append({
            'slug': p.slug, 'title': p.title, 'description_md': p.description_md,
            'level': p.level, 'audience': p.audience, 'est_weeks': p.est_weeks,
            'unit_count': len(all_units),
            'lesson_count': len(lessons),
            'total_minutes': sum(u.est_minutes or 0 for u in lessons),
            'unit_ids': [u.pk for u in all_units],
            'preview': [u.title for u in lessons[:4]],
            'modules': modules,
        })
    return {'results': results}


@router.get('/learn/hub', auth=None)
def learn_hub(request):
    """All six study levels with their lesson lists: everything the Study Hub
    shows before sign-in, in one answer."""
    from .models import IslamUnit
    levels = {}
    rows = (IslamUnit.objects
            .filter(is_published=True, parent__isnull=True,
                    module__slug__regex=r'^study-level-[1-6]$')
            .order_by('module__slug', 'order')
            .values_list('module__slug', 'id', 'slug', 'title', 'est_minutes', 'content_type'))
    for module, pk, slug, title, minutes, kind in rows:
        level = levels.setdefault(module, {
            'level': int(module[-1]), 'module': module, 'minutes': 0,
            'lessons': [], 'exam': None})
        if kind == IslamUnit.TYPE_QUIZ or slug.endswith('-exam'):
            level['exam'] = slug
        else:
            level['minutes'] += minutes or 0
            level['lessons'].append({'id': pk, 'slug': slug, 'title': title, 'minutes': minutes or 0})
    return {'levels': list(levels.values())}


@router.get('/learn/paths/{slug}', auth=None)
def learn_path_detail(request, slug: str):
    from django.db.models import Prefetch
    from .models import IslamUnit
    try:
        p = LearningPath.objects.prefetch_related(
            Prefetch(
                'modules__module__units',
                queryset=IslamUnit.objects.filter(
                    is_published=True, parent__isnull=True).order_by('order'),
            ),
            'modules__module',
        ).get(slug=slug, is_published=True)
    except LearningPath.DoesNotExist:
        raise HttpError(404, 'not_found')
    modules = []
    all_units = []
    for pm in sorted(p.modules.all(), key=lambda row: (row.order, row.module.title)):
        m = pm.module
        units = list(m.units.all())
        all_units.extend(units)
        modules.append({
            'slug': m.slug, 'title': m.title, 'subtitle': m.subtitle,
            'kind': m.kind, 'icon': m.icon, 'accent': m.accent,
            'order': pm.order, 'required': pm.is_required,
            'units': [{
                'id': u.pk, 'slug': u.slug, 'title': u.title,
                'summary': u.summary, 'content_type': u.content_type,
                'est_minutes': u.est_minutes,
            } for u in units],
        })
    lessons = [u for u in all_units if u.content_type != IslamUnit.TYPE_QUIZ]
    return {
        'slug': p.slug, 'title': p.title, 'description_md': p.description_md,
        'level': p.level, 'est_weeks': p.est_weeks, 'modules': modules,
        'unit_count': len(all_units), 'lesson_count': len(lessons),
        'total_minutes': sum(u.est_minutes or 0 for u in lessons),
    }


# ---------------------------------------------------------------------------
# Personal learning: progress, streaks, XP and quizzes
# ---------------------------------------------------------------------------
def _award_xp(user, amount, reason, ref_type='', ref_id=''):
    """Give XP once per (reason, ref). Returns the XP given, 0 on a repeat."""
    given = 0
    from .models import DailyActivity, Streak, UserLevel, XPTransaction
    if amount and not (
        ref_type and ref_id and XPTransaction.objects.filter(
            user=user, reason=reason, ref_type=ref_type, ref_id=ref_id).exists()
    ):
        XPTransaction.objects.create(
            user=user, amount=amount, reason=reason,
            ref_type=ref_type, ref_id=str(ref_id))
        level, _ = UserLevel.objects.get_or_create(user=user)
        level.xp_total = max(0, level.xp_total + amount)
        level.level = max(1, 1 + level.xp_total // 500)
        level.save(update_fields=['xp_total', 'level', 'updated_at'])
        given = amount

    today = timezone.localdate()
    streak, _ = Streak.objects.get_or_create(user=user)
    if streak.last_active_date != today:
        if streak.last_active_date == today - timedelta(days=1):
            streak.current = max(1, streak.current + 1)
        else:
            streak.current = 1
        streak.longest = max(streak.longest, streak.current)
        streak.last_active_date = today
        streak.save(update_fields=['current', 'longest', 'last_active_date', 'updated_at'])
    if given:
        daily, _ = DailyActivity.objects.get_or_create(user=user, date=today)
        daily.xp += max(0, given)
        daily.save(update_fields=['xp'])
    return given


@router.get('/progress', auth=AUTH)
def progress(request):
    from . import certificates as certs
    from .models import Certificate, Enrollment, Streak, UnitProgress, UserLevel
    user = request.user
    level = UserLevel.objects.filter(user=user).first()
    streak = Streak.objects.filter(user=user).first()
    completed = list(UnitProgress.objects.filter(
        user=user, status='completed').values_list('unit_id', flat=True))
    in_progress = list(UnitProgress.objects.filter(
        user=user, status='in_progress').values_list('unit_id', flat=True))
    active = [{
        'unit': row.unit_id,
        'module': row.unit.module.slug,
        'slug': row.unit.slug,
        'title': row.unit.title,
        'status': row.status,
        'position': row.last_position or {},
        'updated_at': row.updated_at.isoformat(),
    } for row in UnitProgress.objects.filter(
        user=user, status='in_progress').select_related('unit', 'unit__module')[:12]]
    # Every saved cursor, not just the in-progress ones: a reader who
    # finished a lesson and comes back to it on another device still lands
    # in the right section.
    positions = [{
        'unit': row.unit_id,
        'module': row.unit.module.slug,
        'slug': row.unit.slug,
        'position': row.last_position or {},
        'updated_at': row.updated_at.isoformat(),
    } for row in UnitProgress.objects.filter(
        user=user, last_position__isnull=False).exclude(
        last_position={}).select_related('unit', 'unit__module')[:200]]
    enrollments = [{
        'id': e.pk, 'path': e.path.slug, 'title': e.path.title,
        'status': e.status, 'started_at': e.started_at.isoformat(),
    } for e in Enrollment.objects.filter(user=user).select_related('path')]
    certificates = [
        certs.serialize_certificate(c)
        for c in Certificate.objects.filter(user=user)
        .select_related('user', 'user__department', 'module', 'path')
        .prefetch_related('approvals__approver')
    ]
    return {
        'xp': getattr(level, 'xp_total', 0),
        'level': getattr(level, 'level', 1),
        'placement_level': getattr(level, 'placement_level', None),
        'streak': getattr(streak, 'current', 0),
        'longest_streak': getattr(streak, 'longest', 0),
        'completed_units': completed,
        'in_progress_units': in_progress,
        'in_progress': active,
        'positions': positions,
        'enrollments': enrollments,
        'certificates': certificates,
    }


def _clean_position(raw):
    """Normalise a reading cursor. Pixels are a fallback; section anchors are
    the durable part because font size and viewport change between devices."""
    if not isinstance(raw, dict):
        return None
    try:
        percent = float(raw.get('percent') or 0)
    except (TypeError, ValueError):
        percent = 0.0
    try:
        offset = int(float(raw.get('offset_px') or 0))
    except (TypeError, ValueError):
        offset = 0
    try:
        section_index = int(raw.get('section_index') or 0)
    except (TypeError, ValueError):
        section_index = 0
    section = str(raw.get('section') or '')[:160]
    title = str(raw.get('section_title') or '')[:200]
    stamp = str(raw.get('updated_at') or '')
    return {
        'section': section,
        'section_title': title,
        'section_index': max(0, section_index),
        'percent': round(min(1.0, max(0.0, percent / 100 if percent > 1 else percent)), 4),
        'offset_px': max(0, offset),
        'updated_at': stamp or timezone.now().isoformat(),
    }


@router.post('/progress/unit', auth=AUTH)
def progress_unit(request):
    """Mark a lesson in progress or complete, and/or save the reading cursor.

    Writes are idempotent. A client that was offline may replay an older
    cursor after a newer one; the stored `updated_at` wins in that case.
    """
    import json
    from .models import IslamUnit, UnitProgress
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    module_slug = str(payload.get('module') or '').strip()
    unit_slug = str(payload.get('unit') or '').strip()
    status = str(payload.get('status') or 'in_progress').strip()
    if status not in ('in_progress', 'completed'):
        return {'error': 'invalid_status'}
    unit = IslamUnit.objects.filter(
        module__slug=module_slug, slug=unit_slug, is_published=True).first()
    if unit is None:
        return {'error': 'not_found'}
    row, _ = UnitProgress.objects.get_or_create(user=request.user, unit=unit)
    position = _clean_position(payload.get('position'))
    if position is not None:
        previous = row.last_position or {}
        previous_stamp = str(previous.get('updated_at') or '')
        if not previous_stamp or position['updated_at'] >= previous_stamp:
            row.last_position = position
    if status == 'completed' and row.status != 'completed':
        row.status = 'completed'
        row.completed_at = timezone.now()
    elif row.status == 'not_started':
        row.status = 'in_progress'
    row.save()
    if status == 'completed':
        _award_xp(request.user, 10 + min(20, unit.est_minutes // 2),
                  'unit_complete', 'unit', unit.pk)
    return {
        'saved': True, 'status': row.status,
        'position': row.last_position or {},
        'xp': getattr(getattr(request.user, 'islam_level', None), 'xp_total', 0),
        'streak': getattr(getattr(request.user, 'islam_streak', None), 'current', 0),
    }


@router.post('/progress/session', auth=AUTH)
def progress_session(request):
    """Small heartbeat: save the cursor without changing completion state."""
    return progress_unit(request)


@router.get('/progress/continue', auth=AUTH)
def progress_continue(request):
    """The single resume card on the hub: where this learner stopped, or the
    next unread lesson if they finished the last one."""
    from .models import IslamUnit, UnitProgress
    user = request.user

    def payload_for(unit, position=None, reason='resume'):
        level_match = re.match(r'study-level-(\d+)', unit.module.slug)
        return {
            'module': unit.module.slug,
            'unit': unit.slug,
            'title': unit.title,
            'level': int(level_match.group(1)) if level_match else 1,
            'section': (position or {}).get('section', ''),
            'section_title': (position or {}).get('section_title', ''),
            'percent': int(round(float((position or {}).get('percent') or 0) * 100)),
            'position': position or {},
            'reason': reason,
        }

    latest = (UnitProgress.objects.filter(user=user)
              .select_related('unit', 'unit__module')
              .order_by('-updated_at').first())
    if latest is None:
        first = (IslamUnit.objects.filter(
            module__slug='study-level-1', is_published=True,
            content_type=IslamUnit.TYPE_LESSON, parent__isnull=True)
            .order_by('order').first())
        return {'continue': payload_for(first, reason='start') if first else None}

    unit = latest.unit
    if latest.status != 'completed':
        return {'continue': payload_for(unit, latest.last_position, 'resume')}

    # Finished: next published lesson in the same module, then the next level.
    nxt = (IslamUnit.objects.filter(
        module=unit.module, is_published=True, content_type=IslamUnit.TYPE_LESSON,
        parent__isnull=True, order__gt=unit.order).order_by('order').first())
    if nxt is None:
        level_match = re.match(r'study-level-(\d+)', unit.module.slug)
        level = int(level_match.group(1)) if level_match else 1
        nxt = (IslamUnit.objects.filter(
            module__slug=f'study-level-{level + 1}', is_published=True,
            content_type=IslamUnit.TYPE_LESSON, parent__isnull=True)
            .order_by('order').first())
    if nxt is None:
        return {'continue': payload_for(unit, latest.last_position, 'complete')}
    return {'continue': payload_for(nxt, reason='next')}


@router.post('/placement/result', auth=AUTH)
def placement_result(request):
    """Remember the placement level so the hub can pin a 'start here' ribbon."""
    import json
    from .models import UserLevel
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    try:
        level = int(payload.get('level') or 0)
    except (TypeError, ValueError):
        return {'error': 'invalid_level'}
    if level < 1 or level > 6:
        return {'error': 'invalid_level'}
    row, _ = UserLevel.objects.get_or_create(user=request.user)
    row.placement_level = level
    row.save(update_fields=['placement_level', 'updated_at'])
    return {'saved': True, 'placement_level': level}


@router.get('/quran/position', auth=AUTH)
def quran_position(request):
    """Last Qur'an listening position for the signed-in user."""
    from .models import QuranListeningPosition
    pos = QuranListeningPosition.objects.filter(user=request.user).first()
    if not pos:
        return {'position': None}
    return {
        'position': {
            'surah': pos.surah,
            'ayah': pos.ayah,
            'reciter': pos.reciter or '',
            'playback': pos.playback or {},
            'updated_at': pos.updated_at.isoformat(),
        }
    }


@router.post('/quran/position', auth=AUTH)
def quran_position_save(request):
    """Save the Qur'an listening position (synced from the client every few
    minutes so it survives browser data loss and roams across devices)."""
    import json
    from .models import QuranListeningPosition
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    surah = int(payload.get('surah') or 0)
    ayah = int(payload.get('ayah') or 0)
    if surah < 1 or surah > 114 or ayah < 1:
        return {'error': 'invalid_position'}
    reciter = str(payload.get('reciter') or '')[:64]
    playback = payload.get('playback') if isinstance(payload.get('playback'), dict) else {}
    row, _ = QuranListeningPosition.objects.update_or_create(
        user=request.user,
        defaults={'surah': surah, 'ayah': ayah, 'reciter': reciter, 'playback': playback},
    )
    return {'saved': True, 'surah': row.surah, 'ayah': row.ayah}


@router.get('/playback/position', auth=AUTH)
def playback_position(request, medium: str = '', key: str = ''):
    """Last narration stop for one medium/key (hadith, story, lesson)."""
    medium = (medium or '').strip()
    key = (key or '').strip()[:200]
    if medium not in dict(PlaybackPosition.MEDIUM_CHOICES) or not key:
        return {'position': None}
    row = PlaybackPosition.objects.filter(
        user=request.user, medium=medium, key=key).first()
    if not row:
        return {'position': None}
    return {
        'position': {
            'medium': row.medium,
            'key': row.key,
            'position': row.position or {},
            'updated_at': row.updated_at.isoformat(),
        }
    }


@router.post('/playback/position', auth=AUTH)
def playback_position_save(request):
    """Upsert a narration stop. Body: {medium, key, position}."""
    import json
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    medium = str(payload.get('medium') or '').strip()
    key = str(payload.get('key') or '').strip()[:200]
    position = payload.get('position')
    if medium not in dict(PlaybackPosition.MEDIUM_CHOICES) or not key:
        return {'error': 'invalid_medium_or_key'}
    if not isinstance(position, dict):
        return {'error': 'invalid_position'}
    # Keep the row small; a position is a handful of numbers, not a document.
    if len(json.dumps(position)) > 4000:
        return {'error': 'position_too_large'}
    row, _ = PlaybackPosition.objects.update_or_create(
        user=request.user, medium=medium, key=key,
        defaults={'position': position},
    )
    return {
        'saved': True, 'medium': row.medium, 'key': row.key,
        'updated_at': row.updated_at.isoformat(),
    }


@router.get('/playback/recent', auth=AUTH)
def playback_recent(request, medium: str = '', limit: int = 20):
    """Recent stops, newest first — powers Continue listening rows."""
    medium = (medium or '').strip()
    qs = PlaybackPosition.objects.filter(user=request.user)
    if medium in dict(PlaybackPosition.MEDIUM_CHOICES):
        qs = qs.filter(medium=medium)
    limit = max(1, min(50, int(limit or 20)))
    return {
        'results': [
            {
                'medium': row.medium,
                'key': row.key,
                'position': row.position or {},
                'updated_at': row.updated_at.isoformat(),
            }
            for row in qs[:limit]
        ]
    }


@router.post('/enroll', auth=AUTH)
def enroll(request):
    import json
    from .models import Enrollment, LearningPath
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    path = LearningPath.objects.filter(
        slug=str(payload.get('path') or '').strip(), is_published=True).first()
    if path is None:
        return {'error': 'not_found'}
    row, created = Enrollment.objects.get_or_create(user=request.user, path=path)
    _award_xp(request.user, 0, 'daily')
    return {'enrolled': True, 'created': created, 'path': path.slug}


@router.get('/quiz/{quiz_id}', auth=None)
def quiz_detail(request, quiz_id: int):
    from .models import IslamQuiz
    quiz = IslamQuiz.objects.filter(pk=quiz_id, is_published=True).first()
    if quiz is None:
        return {'error': 'not_found'}
    return {
        'id': quiz.pk, 'title': quiz.title, 'pass_mark': _quiz_pass_mark(quiz),
        'time_limit_minutes': quiz.time_limit_minutes,
        'questions': [{
            'id': q.pk, 'text': q.text, 'options': q.options,
            'difficulty': q.difficulty, 'order': q.order,
        } for q in quiz.questions.order_by('order', 'id')],
    }


@router.post('/quiz/{quiz_id}/submit', auth=AUTH)
def quiz_submit(request, quiz_id: int):
    import json
    from .models import IslamQuiz, IslamQuizAttempt
    quiz = IslamQuiz.objects.filter(pk=quiz_id, is_published=True).first()
    if quiz is None:
        return {'error': 'not_found'}
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    answers = payload.get('answers') if isinstance(payload.get('answers'), list) else []
    question_ids = payload.get('question_ids') if isinstance(payload.get('question_ids'), list) else None
    all_questions = list(quiz.questions.order_by('order', 'id'))
    if question_ids:
        # The start endpoint may shuffle the paper (practice checks do), and
        # answers are aligned to that served order — not to the bank order.
        by_id = {q.pk: q for q in all_questions}
        questions = [by_id[i] for i in question_ids if i in by_id]
    else:
        questions = all_questions
    if not questions:
        return {'error': 'empty_quiz'}
    score = 0
    review = []
    for index, question in enumerate(questions):
        given = answers[index] if index < len(answers) else -1
        try:
            given = int(given)
        except (TypeError, ValueError):
            given = -1
        correct = given == question.correct_index
        if correct:
            score += 1
        review.append({
            'question': question.pk, 'given': given,
            'correct_index': question.correct_index,
            'correct': correct, 'explanation': question.explanation,
            'section': question.section,
        })
    total = len(questions)
    percentage = round(score * 100 / total, 1)
    pass_mark = _quiz_pass_mark(quiz)
    passed = percentage >= pass_mark
    attempt = IslamQuizAttempt.objects.create(
        user=request.user, quiz=quiz, score=score, total=total,
        percentage=percentage, answers=answers, passed=passed,
        question_ids=[q.pk for q in questions])
    if passed:
        _award_xp(request.user, 20 + score * 2, 'quiz_pass', 'quiz', quiz.pk)
        unit = quiz.unit
        if unit is not None:
            from .models import UnitProgress
            row, _ = UnitProgress.objects.get_or_create(user=request.user, unit=unit)
            if row.status != 'completed':
                row.status = 'completed'
                row.completed_at = timezone.now()
                row.save()
                _award_xp(request.user, 10, 'unit_complete', 'unit', unit.pk)
    return {
        'attempt': attempt.pk, 'score': score, 'total': total,
        'percentage': percentage, 'passed': passed,
        'pass_mark': pass_mark, 'review': review,
    }


@router.get('/quiz/start/{module_slug}/{unit_slug}', auth=AUTH)
def quiz_start(request, module_slug: str, unit_slug: str):
    """Start a lesson check or a level exam.

    Lesson checks use the lesson's own authored items (six in a finished
    pack). Previously-asked question IDs are preferred to be excluded so a
    retake serves fresh questions, but a retake never shrinks below the full
    authored set. Level exams always present their fixed paper.
    """
    import random as _random
    from .models import IslamUnit, IslamQuiz, IslamQuestion, IslamQuizAttempt

    unit = (
        IslamUnit.objects.filter(
            module__slug=module_slug, slug=unit_slug, is_published=True
        )
        .select_related('module')
        .first()
    )
    if unit is None:
        raise HttpError(404, 'unit_not_found')

    quiz = (
        IslamQuiz.objects.filter(unit=unit, is_published=True)
        .order_by('-created_at')
        .first()
    )
    if quiz is None:
        raise HttpError(404, 'quiz_not_found')

    difficulty = quiz.difficulty or 'medium'
    is_exam = _is_level_exam_unit(unit)

    all_q = list(IslamQuestion.objects.filter(quiz=quiz))
    if is_exam:
        # A level exam is a fixed paper: the full authored bank, in order,
        # every sitting. No random thinning.
        picked = all_q
    else:
        # The blueprint is six items per lesson. Older fallback banks hold
        # five; show the whole bank rather than inventing filler.
        n = min(len(all_q), 6)
        # Previously-asked question IDs for this user + quiz, so retakes
        # serve new questions with little to no repetition.
        seen = set()
        for attempt in IslamQuizAttempt.objects.filter(user=request.user, quiz=quiz):
            seen.update(attempt.question_ids or [])
        unseen = [q for q in all_q if q.pk not in seen]
        _random.shuffle(unseen)
        # Prefer fresh questions, then top the draw up with earlier ones so a
        # retake is never a short quiz just because the bank ran low.
        if len(unseen) < n:
            rest = [q for q in all_q if q.pk in seen]
            _random.shuffle(rest)
            unseen = unseen + rest
        picked = unseen[:n]

    questions = []
    for q in picked:
        questions.append({
            'id': q.pk,
            'text': q.text,
            'options': q.options or [],
        })

    return {
        'quiz_id': quiz.pk,
        'title': quiz.title,
        'pass_mark': _quiz_pass_mark(quiz),
        'question_count': len(questions),
        'difficulty': difficulty,
        'questions': questions,
        'question_ids': [q.pk for q in picked],
    }


# ---------------------------------------------------------------------------
# Study Hub: placement test, level exams, certificates (guide §18)
# ---------------------------------------------------------------------------
PLACEMENT_LEVELS = [1, 2, 3, 4, 5, 6]


def _placement_questions():
    """Adaptive placement bank: broadly covering 60 questions, 10 per level."""
    from .models import IslamQuiz
    quiz = IslamQuiz.objects.filter(
        title__icontains='placement', is_published=True).order_by('-created_at').first()
    if quiz is None:
        return []
    return list(quiz.questions.order_by('order', 'id'))


def _placement_step(level, correct):
    return max(1, min(6, level + (1 if correct else -1)))


@router.get('/placement/questions', auth=None)
def placement_questions(request):
    """One adaptive question at the requested level (details hidden)."""
    import random as _random
    try:
        level = int(request.GET.get('level') or 3)
    except (TypeError, ValueError):
        level = 3
    level = max(1, min(6, level))
    import re as _re
    seen_raw = request.GET.get('seen') or ''
    seen = {int(x) for x in _re.findall(r'\d+', seen_raw)}
    all_questions = _placement_questions()
    unseen = [q for q in all_questions if q.pk not in seen]
    if not unseen:
        return {'level': level, 'question': None}
    bank = [q for q in unseen
            if getattr(q, 'difficulty', '') == f'level{level}']
    if not bank:
        # The requested level is exhausted; draw from any level not yet seen
        # so a single run never repeats a question.
        bank = unseen
    q = _random.choice(bank)
    return {
        'level': level,
        'question': {'id': q.pk, 'text': q.text, 'options': q.options, 'order': q.order},
    }


@router.post('/placement/answer', auth=AUTH)
def placement_answer(request):
    import json as _json
    from .models import IslamQuestion
    try:
        payload = _json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    try:
        qid = int(payload.get('question_id'))
        given = int(payload.get('answer', -1))
        level = int(payload.get('level') or 3)
    except (TypeError, ValueError):
        return {'error': 'invalid_payload'}
    question = IslamQuestion.objects.filter(pk=qid).first()
    if question is None:
        return {'error': 'not_found'}
    correct = given == question.correct_index
    return {
        'correct': correct,
        'correct_index': question.correct_index,
        'explanation': question.explanation,
        'next_level': _placement_step(level, correct),
    }


def _issue_level_certificate(user, level, score=None):
    """Idempotently create the pending level certificate after an exam pass.

    Passing the exam no longer auto-issues a certificate: the learner must
    request it from the Study Hub and both the Wakeel and the Secretary
    General must approve before it can be downloaded or printed.
    """
    from . import certificates as certs
    return certs.issue_level_certificate_pending(user, level, score=score)


def _cert_json_error(exc):
    return JsonResponse(
        {'detail': exc.message, 'code': exc.code}, status=exc.status)


def _pdf_cert_response(data, filename, *, inline=False):
    response = HttpResponse(data, content_type='application/pdf')
    disposition = 'inline' if inline else 'attachment'
    ascii_name = filename.encode('ascii', 'replace').decode().replace('"', '')
    response['Content-Disposition'] = (
        f'{disposition}; filename="{ascii_name}"; '
        f"filename*=UTF-8''{quote(filename)}")
    response['Content-Length'] = str(len(data))
    response['Cache-Control'] = 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


@router.post('/studyhub/level-exam/{level}/submit', auth=AUTH)
def studyhub_level_exam_submit(request, level: int):
    """Grade a 20-question level exam (16/20 passes); award certificate."""
    import json as _json
    from .models import IslamQuiz, IslamQuizAttempt, IslamUnit
    if level < 1 or level > 6:
        return {'error': 'invalid_level'}
    quiz = IslamQuiz.objects.filter(
        title__icontains=f'Level {level} exam', is_published=True).order_by('-created_at').first()
    if quiz is None:
        return {'error': 'exam_unavailable'}
    try:
        payload = _json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    answers = payload.get('answers') if isinstance(payload.get('answers'), list) else []
    questions = list(quiz.questions.order_by('order', 'id'))
    if not questions:
        return {'error': 'empty_quiz'}
    score, review = 0, []
    for index, question in enumerate(questions):
        try:
            given = int(answers[index]) if index < len(answers) else -1
        except (TypeError, ValueError):
            given = -1
        correct = given == question.correct_index
        score += int(correct)
        review.append({'question': question.pk, 'given': given,
                       'correct_index': question.correct_index,
                       'correct': correct, 'explanation': question.explanation,
                       'section': question.section})
    total = len(questions)
    percentage = round(score * 100 / total, 1)
    # Pass mark scales with the bank: 80%, rounded up. A fixed 16 fails any
    # exam that does not hold exactly 20 questions.
    pass_mark = max(1, -(-total * 8 // 10)) if total else 0
    passed = score >= pass_mark if total else False
    attempt = IslamQuizAttempt.objects.create(
        user=request.user, quiz=quiz, score=score, total=total,
        percentage=percentage, answers=answers, passed=passed)
    certificate = None
    if passed:
        _award_xp(request.user, 50 + score * 2, 'quiz_pass', 'level-exam', f'{level}')
        cert = _issue_level_certificate(request.user, level, score=percentage)
        certificate = {
            'id': cert.pk, 'number': cert.number, 'status': cert.status,
            'requested': cert.requested_at is not None,
            'ready_to_download': False,
        }
        # Mark the level's exam unit complete too.
        unit = IslamUnit.objects.filter(
            module__slug=f'study-level-{level}', slug=f'level-{level}-exam').first()
        if unit is not None:
            from .models import UnitProgress
            row, _ = UnitProgress.objects.get_or_create(user=request.user, unit=unit)
            if row.status != 'completed':
                row.status = 'completed'
                row.completed_at = timezone.now()
                row.save()
    return {
        'attempt': attempt.pk, 'score': score, 'total': total,
        'percentage': percentage, 'passed': passed, 'pass_mark': pass_mark,
        'certificate': certificate, 'review': review,
    }


# ---------------------------------------------------------------------------
# Study Hub certificates — learner request, approval status and download
# ---------------------------------------------------------------------------
def _owned_certificate(request, cert_id):
    from .models import Certificate
    return (Certificate.objects.select_related('user', 'user__department',
                                              'module', 'path')
            .prefetch_related('approvals__approver')
            .filter(pk=cert_id, user=request.user).first())


@router.get('/certificates', auth=AUTH)
def learner_certificates(request):
    """Level eligibility, certificate states, active design and signatories."""
    from . import certificates as certs
    return certs.serialize_learner_certificates(request.user)


@router.post('/certificates/request', auth=AUTH)
def learner_certificate_request(request):
    import json as _json
    from . import certificates as certs
    try:
        payload = _json.loads(request.body or '{}')
    except ValueError:
        return JsonResponse(
            {'detail': 'Invalid JSON body.', 'code': 'invalid_json'}, status=400)
    if not isinstance(payload, dict):
        return JsonResponse(
            {'detail': 'Invalid JSON body.', 'code': 'invalid_json'}, status=400)
    level = payload.get('level', payload.get('study_level'))
    if level in (None, '') and payload.get('certificate_id'):
        from .models import Certificate
        cert = Certificate.objects.filter(
            pk=payload.get('certificate_id'), user=request.user).first()
        if cert is None:
            return JsonResponse(
                {'detail': 'Certificate not found.', 'code': 'not_found'}, status=404)
        level = certs.certificate_level(cert)
    try:
        cert = certs.request_certificate(request.user, level)
    except certs.CertificateError as exc:
        return _cert_json_error(exc)
    return {
        'saved': True,
        'certificate': certs.serialize_certificate(cert),
        'studyhub': certs.serialize_learner_certificates(request.user),
    }


@router.get('/certificates/{int:cert_id}', auth=AUTH)
def learner_certificate_detail(request, cert_id: int):
    from . import certificates as certs
    cert = _owned_certificate(request, cert_id)
    if cert is None:
        return JsonResponse(
            {'detail': 'Certificate not found.', 'code': 'not_found'}, status=404)
    return {
        'certificate': certs.serialize_certificate(cert),
        'signatory_status': certs.signatory_status(),
    }


def _learner_certificate_pdf(request, cert_id, *, inline):
    from . import certificates as certs
    from .documents import render_certificate_pdf
    cert = _owned_certificate(request, cert_id)
    if cert is None:
        return JsonResponse(
            {'detail': 'Certificate not found.', 'code': 'not_found'}, status=404)
    if not certs.is_download_ready(cert):
        return JsonResponse({
            'detail': ('Your certificate becomes available to download and '
                       'print after both the Wakeel and the Secretary General '
                       'have approved it.'),
            'code': 'not_ready',
            'approvals': certs.approval_state(cert),
        }, status=409)
    try:
        pdf = render_certificate_pdf(cert)
    except Exception:
        return JsonResponse({
            'detail': 'The certificate could not be generated. Please contact the Islam Center office.',
            'code': 'render_failed',
        }, status=500)
    return _pdf_cert_response(pdf, f'{cert.number}-certificate.pdf',
                              inline=inline)


@router.get('/certificates/{int:cert_id}/preview', auth=AUTH)
def learner_certificate_preview(request, cert_id: int):
    return _learner_certificate_pdf(request, cert_id, inline=True)


@router.get('/certificates/{int:cert_id}/download', auth=AUTH)
def learner_certificate_download(request, cert_id: int):
    return _learner_certificate_pdf(request, cert_id, inline=False)


# ---------------------------------------------------------------------------
# Memorization plans (guided ḥifẓ): pace → daily chunks, saved to profile
# ---------------------------------------------------------------------------
PACE_DAYS = {'beginner': 14, 'intermediate': 7, 'experienced': 3}


def _plan_dict(plan):
    done = plan.completed_set()
    total = plan.total_verses
    start = max(1, getattr(plan, 'start_ayah', 1) or 1)
    end = max(start, start + total - 1)
    next_ayah = next((n for n in range(start, end + 1) if n not in done), None)
    today_range = None
    if next_ayah is not None:
        today_range = [next_ayah, min(end, next_ayah + plan.chunk_size - 1)]
    return {
        'id': plan.pk,
        'surah': plan.surah_number,
        'surah_name': plan.surah_name,
        'pace': plan.pace,
        'start_ayah': start,
        'end_ayah': end,
        'total_verses': total,
        'chunk_size': plan.chunk_size,
        'total_days': plan.total_days,
        'completed_ayahs': len(done),
        'pct': round(len(done) * 100 / total) if total else 0,
        'next_ayah': next_ayah,
        'today_range': today_range,
        'remind_time': plan.remind_time,
        'is_active': plan.is_active,
        'updated_at': plan.updated_at.isoformat() if plan.updated_at else None,
    }


@router.post('/memorize/plans', auth=AUTH)
def memorize_plan_create(request):
    import json as _json
    import math as _math
    from .models import MemorizationPlan
    try:
        payload = _json.loads(request.body or '{}')
    except ValueError:
        return {'error': 'invalid_json'}
    try:
        surah_number = int(payload.get('surah') or 0)
    except (TypeError, ValueError):
        return {'error': 'invalid_surah'}
    surah = QuranSurah.objects.filter(number=surah_number).first()
    if surah is None:
        return {'error': 'not_found'}
    pace = str(payload.get('pace') or 'intermediate').strip().lower()
    if pace not in PACE_DAYS:
        pace = 'intermediate'
    try:
        days = int(payload.get('days') or PACE_DAYS[pace])
    except (TypeError, ValueError):
        days = PACE_DAYS[pace]
    days = max(1, min(60, days))
    verses_count = max(1, int(surah.verses_count or 1))
    try:
        start_ayah = int(payload.get('start_ayah') or 1)
    except (TypeError, ValueError):
        start_ayah = 1
    try:
        end_ayah = int(payload.get('end_ayah') or verses_count)
    except (TypeError, ValueError):
        end_ayah = verses_count
    start_ayah = max(1, min(start_ayah, verses_count))
    end_ayah = max(start_ayah, min(end_ayah, verses_count))
    total = end_ayah - start_ayah + 1
    chunk = max(1, _math.ceil(total / days)) if total else 1
    remind = str(payload.get('remind_time') or '').strip()[:5]
    if remind and (len(remind) != 5 or remind[2] != ':' or not remind.replace(':', '').isdigit()):
        remind = ''
    MemorizationPlan.objects.filter(
        user=request.user, surah_number=surah_number, is_active=True).update(is_active=False)
    plan = MemorizationPlan.objects.create(
        user=request.user, surah_number=surah_number,
        surah_name=surah.name_translit or surah.name_en or f'Surah {surah_number}',
        pace=pace, start_ayah=start_ayah, total_verses=total,
        chunk_size=chunk, total_days=days, remind_time=remind)
    return _plan_dict(plan)


@router.get('/memorize/plans', auth=AUTH)
def memorize_plans_mine(request):
    from .models import MemorizationPlan
    plans = MemorizationPlan.objects.filter(user=request.user).order_by('-is_active', '-updated_at')
    return {'results': [_plan_dict(p) for p in plans[:20]]}


@router.post('/memorize/plans/{plan_id}/progress', auth=AUTH)
def memorize_plan_progress(request, plan_id: int):
    import json as _json
    from .models import MemorizationPlan
    plan = MemorizationPlan.objects.filter(pk=plan_id, user=request.user).first()
    if plan is None:
        return {'error': 'not_found'}
    try:
        payload = _json.loads(request.body or '{}')
        lo = int(payload.get('from') or 0)
        hi = int(payload.get('to') or 0)
    except (TypeError, ValueError):
        return {'error': 'invalid_range'}
    start = max(1, getattr(plan, 'start_ayah', 1) or 1)
    end = max(start, start + plan.total_verses - 1)
    lo = max(start, min(lo, end))
    hi = max(lo, min(hi, end))
    before = plan.completed_set()
    ranges = [list(r) for r in (plan.completed_ranges or [])]
    ranges.append([lo, hi])
    plan.completed_ranges = ranges
    plan.save(update_fields=['completed_ranges', 'updated_at'])
    added = len(plan.completed_set() - before)
    awarded = 0
    if added:
        awarded = 10 + added
        _award_xp(request.user, awarded, 'hifz_new', 'memorize', f'{plan.pk}:{lo}-{hi}')
    result = _plan_dict(plan)
    result['awarded_xp'] = awarded
    result['added_ayahs'] = added
    return result


@router.delete('/memorize/plans/{plan_id}', auth=AUTH)
def memorize_plan_delete(request, plan_id: int):
    from .models import MemorizationPlan
    plan = MemorizationPlan.objects.filter(pk=plan_id, user=request.user).first()
    if plan is None:
        return {'error': 'not_found'}
    plan.is_active = False
    plan.save(update_fields=['is_active', 'updated_at'])
    return {'deleted': True}


@router.post('/memorize/validate', auth=AUTH)
def memorize_validate(request):
    """Record one recitation check (score computed in the browser).

    Audio never leaves the device: the client sends only the percentage
    match. ≥70% passes and earns a small XP award once per ayah.
    """
    import json as _json
    from .models import MemorizationAttempt
    try:
        payload = _json.loads(request.body or '{}')
        surah_number = int(payload.get('surah') or 0)
        ayah_number = int(payload.get('ayah') or 0)
        score = int(round(float(payload.get('score'))))
    except (TypeError, ValueError):
        return {'error': 'invalid_payload'}
    score = max(0, min(100, score))
    surah = QuranSurah.objects.filter(number=surah_number).first()
    if surah is None or ayah_number < 1 or ayah_number > surah.verses_count:
        return {'error': 'invalid_ayah'}
    passed = score >= 70
    MemorizationAttempt.objects.create(
        user=request.user, surah_number=surah_number,
        ayah_number=ayah_number, score=score, passed=passed)
    awarded = 0
    if passed:
        awarded = 5
        _award_xp(request.user, awarded, 'hifz_review', 'memorize_check',
                  f'{surah_number}:{ayah_number}')
    return {'passed': passed, 'score': score, 'xp_awarded': awarded}


# ---------------------------------------------------------------------------
# Tajweed course and the learners' leaderboard
# ---------------------------------------------------------------------------
from .tajweed.api import router as tajweed_router  # noqa: E402  (it needs AUTH from this file)

router.add_router('/tajweed', tajweed_router)
