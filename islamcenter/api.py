"""Islam Center API — public reads first, personal endpoints second.

Mounted by ``api/api.py`` at ``/api/v1/islam/``. The router is deliberately
flat so the SPA can cache each response under its own Supabase key.
"""

from __future__ import annotations

from django.db.models import Count, Q
from ninja import Router
from ninja.security import django_auth

from core.supabase_auth import DjangoTokenAuth, SupabaseJWTAuth

from .importers import strip_arabic
from .models import (
    Dua, DuaCategory, Hadith, HadithCollection, IslamModule, IslamUnit,
    LearningPath, QuranAyah, QuranEdition, QuranSurah,
)

router = Router(tags=['islam'])
AUTH = [django_auth, SupabaseJWTAuth(), DjangoTokenAuth()]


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
    {'id': 'ar.husary', 'name': 'Mahmoud Khalil al-Husary', 'style': 'murattal'},
    {'id': 'ar.minshawi', 'name': 'Mohamed Siddiq al-Minshawi', 'style': 'murattal'},
]
AUDIO_BASE = 'https://cdn.islamic.network/quran/audio/128'


def _global_ayah_number(surah: int, ayah: int) -> int:
    return _surah_offsets().get(surah, 0) + ayah


def _ayah(a: QuranAyah, translation_slugs: list[str] | None = None,
          tafsir_slugs: list[str] | None = None) -> dict:
    translations = []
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
        data['tafsirs'] = [{
            'edition': t.edition.slug,
            'name': t.edition.name,
            'language': t.edition.language,
            'text': t.text,
        } for t in a.tafsirs.select_related('edition').filter(edition__slug__in=tafsir_slugs)]
    return data


def _hadith(h: Hadith) -> dict:
    return {
        'id': h.pk,
        'collection': h.collection.slug,
        'collection_name': h.collection.name_en,
        'number': h.number_in_book,
        'chapter': h.chapter.title_en if h.chapter else '',
        'arabic': h.arabic,
        'translation': h.translation,
        'grade': h.grade,
        'graded_by': h.graded_by,
        'is_publishable': h.is_publishable,
        'source_url': h.source_url,
    }


def _dua(d: Dua) -> dict:
    return {
        'id': d.pk,
        'title': d.title,
        'arabic': d.arabic,
        'transliteration': d.transliteration,
        'translation': d.translation,
        'reference': d.reference,
        'category': d.category.slug,
    }


# ---------------------------------------------------------------------------
# Hub
# ---------------------------------------------------------------------------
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
        return {'error': 'not_found'}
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
    """One lesson with its blocks resolved into displayable content."""
    from .models import Dua as DuaModel, Hadith as HadithModel, IslamBlock, IslamUnit

    try:
        unit = IslamUnit.objects.select_related('module').get(
            module__slug=module_slug, slug=unit_slug, is_published=True)
    except IslamUnit.DoesNotExist:
        return {'error': 'not_found'}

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

    return {
        'id': unit.pk,
        'module': {'slug': unit.module.slug, 'title': unit.module.title},
        'slug': unit.slug,
        'title': unit.title,
        'summary': unit.summary,
        'body_md': unit.body_md,
        'content_type': unit.content_type,
        'est_minutes': unit.est_minutes,
        'language': unit.language,
        'blocks': [resolve(b) for b in unit.blocks.select_related('source', 'media')],
    }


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
    for e in QuranEdition.objects.filter(enabled=True):
        if e.kind == QuranEdition.KIND_TAFSIR:
            count = e.tafsirs.count()
        else:
            count = e.translations.count()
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


@router.get('/quran/surahs/{number}', auth=None)
def quran_surah(request, number: int, translations: str = 'en.saheeh',
                tafsir: str = ''):
    try:
        surah = QuranSurah.objects.get(number=number)
    except QuranSurah.DoesNotExist:
        return {'error': 'not_found'}
    slugs = [s.strip() for s in translations.split(',') if s.strip()]
    tafsir_slugs = [s.strip() for s in tafsir.split(',') if s.strip()]
    ayahs = list(surah.ayahs.prefetch_related('translations__edition', 'tafsirs__edition')
                 .order_by('number'))
    return {
        **_surah(surah),
        'ayahs': [_ayah(a, slugs, tafsir_slugs) for a in ayahs],
    }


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
    qs = collection.hadiths.select_related('chapter', 'collection')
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
    return _hadith(h)


@router.get('/hadith/daily', auth=None)
def hadith_daily(request):
    from datetime import date
    count = Hadith.objects.filter(is_publishable=True).count()
    if not count:
        return {'error': 'empty'}
    index = date.today().toordinal() % count
    h = Hadith.objects.filter(is_publishable=True).select_related(
        'collection', 'chapter').order_by('collection__order', 'number_in_book')[index]
    return _hadith(h)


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
        qs = qs.filter(Q(title__icontains=q) | Q(translation__icontains=q) |
                       Q(arabic__icontains=q))
    total = qs.count()
    limit = max(1, min(limit, 200))
    return {
        'count': total,
        'results': [_dua(d) for d in qs[offset:offset + limit]],
    }


# ---------------------------------------------------------------------------
# Learning paths
# ---------------------------------------------------------------------------
@router.get('/learn/paths', auth=None)
def learn_paths(request):
    qs = LearningPath.objects.filter(is_published=True)
    return {'results': [{
        'slug': p.slug, 'title': p.title, 'description_md': p.description_md,
        'level': p.level, 'audience': p.audience, 'est_weeks': p.est_weeks,
        'modules': [{
            'slug': pm.module.slug, 'title': pm.module.title,
            'order': pm.order, 'required': pm.is_required,
        } for pm in p.modules.select_related('module').order_by('order')],
    } for p in qs]}


@router.get('/learn/paths/{slug}', auth=None)
def learn_path_detail(request, slug: str):
    try:
        p = LearningPath.objects.get(slug=slug, is_published=True)
    except LearningPath.DoesNotExist:
        return {'error': 'not_found'}
    modules = []
    for pm in p.modules.select_related('module').order_by('order'):
        m = pm.module
        modules.append({
            'slug': m.slug, 'title': m.title, 'subtitle': m.subtitle,
            'kind': m.kind, 'icon': m.icon, 'accent': m.accent,
            'order': pm.order, 'required': pm.is_required,
            'units': [{
                'id': u.pk, 'slug': u.slug, 'title': u.title,
                'est_minutes': u.est_minutes,
            } for u in m.units.filter(is_published=True).order_by('order')],
        })
    return {
        'slug': p.slug, 'title': p.title, 'description_md': p.description_md,
        'level': p.level, 'est_weeks': p.est_weeks, 'modules': modules,
    }
