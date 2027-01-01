"""Targeted Supabase-cache invalidation on model writes.

When an editor saves one event, we rewrite the ``events`` and ``home`` cache
rows (plus that event's detail row) — not the whole catalogue. The actual
refresh runs on a single background thread and coalesces bursts, so a bulk
import does not spawn hundreds of threads or hammer the API/DB.

Only public content models are mapped. User data (results, orders, attempts,
registrations) is never mirrored into the shared cache.
"""
from django.apps import apps
from django.core.cache import cache
from django.db import transaction
from django.db.models.signals import m2m_changed, post_delete, post_migrate, post_save

from core.supabase_cache import queue_refresh

# app_label.model_name -> cache keys. "{slug}" expands from the saved object.
MODEL_KEYS = {
    # site shell / home
    'core.heroslide': ('home',),
    'core.sitesettings': ('about', 'contact', 'mosque', 'home'),

    # communications
    'communications.announcement': ('announcements', 'home', 'announcement-{slug}'),
    'communications.prayerschedule': ('prayer-times', 'home'),
    'communications.donationcampaign': ('donations', 'home'),
    'communications.mosqueinfo': ('mosque',),
    'communications.mosquerule': ('mosque',),
    'communications.magazineissue': ('resources',),
    'communications.article': ('resources',),

    # events
    'events.event': ('events-upcoming', 'events-past', 'home', 'event-{slug}'),
    'events.eventcategory': ('events-upcoming', 'events-past'),
    'events.eventpin': ('events-upcoming', 'home'),

    # academics
    'academics.course': ('courses', 'home', 'course-{slug}'),
    'academics.tutor': ('courses', 'home'),
    'academics.session': ('home',),
    'academics.material': ('courses', 'course-{slug}'),
    'academics.timetableentry': ('courses',),
    'academics.competitionresult': ('competition-results',),
    'academics.book': ('library',),
    'academics.bookcategory': ('library',),
    'academics.cbtcourse': ('cbt', 'exams'),
    'academics.questionbank': ('cbt', 'exams'),
    'academics.islamiyyacourse': ('islamiyya',),
    'academics.islamiyyasettings': ('islamiyya',),
    'academics.userresourcesubmission': ('resources',),

    # community / public pages
    'lostfound.item': ('lostfound', 'home'),
    'community.patron': ('patrons', 'home'),
    'community.executive': ('executives', 'home'),
    'community.executiveyear': ('executives', 'home'),
    'community.developer': ('developers',),
    'community.websitecontributor': ('contributors',),
    'community.question': ('questions',),
    'community.answer': ('questions',),
    'community.aboutpage': ('about',),
    'community.contactphone': ('contact',),
    'community.socialmedialink': ('contact',),

    # gallery
    'gallery.gallery': ('gallery', 'home'),
    'gallery.galleryimage': ('gallery', 'home'),

    # business
    'business.collectioncenter': ('business', 'donations'),
    'business.bankaccount': ('business', 'donations'),
    'business.equipmentitem': ('business',),
    'business.shopitem': ('business',),
    'business.sellableform': ('business',),
    'business.bookinglisting': ('business',),

    # Islam Center (Quran text itself is imported once; bulk_create bypasses
    # signals, so this covers module/lesson/collection edits in the admin).
    'islamcenter.islammodule': ('islam-modules', 'islam-paths', 'islam-stats'),
    'islamcenter.islamunit': ('islam-modules', 'islam-paths', 'islam-stats'),
    'islamcenter.islamblock': ('islam-modules', 'islam-paths'),
    'islamcenter.quransurah': ('islam-surahs', 'islam-stats'),
    'islamcenter.quranedition': ('islam-surahs', 'islam-editions'),
    'islamcenter.duacategory': ('islam-dua-categories', 'islam-stats'),
    'islamcenter.dua': ('islam-dua-categories', 'islam-stats'),
    'islamcenter.learningpath': ('islam-paths', 'islam-stats'),
    'islamcenter.pathmodule': ('islam-paths',),
}


def keys_for_instance(instance):
    label = f'{instance._meta.app_label}.{instance._meta.model_name}'
    specs = MODEL_KEYS.get(label)
    if not specs:
        return []
    slug = getattr(instance, 'slug', None)
    keys = []
    for spec in specs:
        if '{slug}' in spec:
            if slug:
                keys.append(spec.format(slug=slug))
        else:
            keys.append(spec)
    return keys


def _on_model_change(sender, instance, **kwargs):
    if sender._meta.label_lower == 'core.sitesettings':
        cache.delete('spa:loader-settings')
    keys = keys_for_instance(instance)
    if not keys:
        return
    # The API fetch must see the committed row, never the in-flight write.
    transaction.on_commit(lambda: queue_refresh(keys))


def _refresh_home_after_migrate(sender, **kwargs):
    """After a deploy's migrations land, rewrite the shared home payload.

    Data migrations update rows with ``QuerySet.update()``, which fires no
    post_save signal, so the Supabase ``home`` row would otherwise serve the
    previous hero copy until its six-hour repair refresh. The migration has
    committed by the time post_migrate fires, so an in-process fetch sees the
    new rows. No-op when the service-role key is absent (local dev/tests).
    """
    if getattr(sender, 'label', '') != 'core':
        return
    from core.api_cache import start_new_generation, start_new_library_generation
    start_new_generation()
    start_new_library_generation()
    try:
        from core.supabase_cache import refresh_key
        refresh_key('home', '/api/v1/home')
    except Exception:
        pass


def connect_cache_signals():
    """Connect save/delete receivers once, at app-ready time."""
    post_migrate.connect(
        _refresh_home_after_migrate,
        dispatch_uid='namets-cache-refresh-home-post-migrate',
        weak=False,
    )
    from core.api_cache import on_m2m_change, on_model_change
    post_save.connect(on_model_change, dispatch_uid='namets-api-cache-save')
    post_delete.connect(on_model_change, dispatch_uid='namets-api-cache-delete')
    m2m_changed.connect(on_m2m_change, dispatch_uid='namets-api-cache-m2m')
    wanted = set(MODEL_KEYS)
    for model in apps.get_models():
        label = f'{model._meta.app_label}.{model._meta.model_name}'
        if label not in wanted:
            continue
        post_save.connect(
            _on_model_change, sender=model,
            dispatch_uid=f'namets-cache-save-{label}', weak=False,
        )
        post_delete.connect(
            _on_model_change, sender=model,
            dispatch_uid=f'namets-cache-delete-{label}', weak=False,
        )
