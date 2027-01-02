import json
import re
"""Phase 3 — NAMETS API v1 (Django Ninja). Django stays the brain (C1/D2).

Conventions:
- Versioned at /api/v1/; OpenAPI auto-generated (/api/v1/openapi.json, /docs).
- Session auth (django_auth) + Supabase JWT/JWKS (AUTH) for the SPA.
- Read-heavy MVP: courses, events, announcements public; profile, results,
  notifications, CBT behind auth. CBT payloads exclude answer keys (A-005).
"""
from datetime import datetime, timezone

from django.db import connection
from django.db.models import Count, Prefetch, Q
from django.http import HttpResponse, JsonResponse
from ninja import NinjaAPI
from ninja.security import django_auth
from core.supabase_auth import SupabaseJWTAuth, DjangoTokenAuth, issue_django_token

from academics.models import CBTCourse, Course, QuestionBank, Result, TimetableEntry
from communications.models import Announcement
from core.security import clean_html
from events.models import Event
from namets_notifications.models import Notification

from . import schemas

# Phase 5: session auth for the Django-rendered pages, Supabase JWT for the SPA.
AUTH = [django_auth, SupabaseJWTAuth(), DjangoTokenAuth()]

api = NinjaAPI(
    title='NAMETS API',
    version='v1',
    description='NAMETS hybrid backend API. Public reads are open; profile, results and CBT require a session.',
    docs_url='/docs',
)

# Islam Center — Quran, hadith, duas, learning paths, progress.
from islamcenter.api import router as islam_router  # noqa: E402
api.add_router('/islam', islam_router)

# Exco internal / external memos.
from memos.api import router as memos_router  # noqa: E402
api.add_router('/memos', memos_router)

# Executive messaging threads, attachments and read state.
from messaging.api import router as messaging_router  # noqa: E402
api.add_router('/messages', messaging_router)

# Work Desk tasks, assignments, progress and CSV import/export.
from governance.api import router as tasks_router  # noqa: E402
api.add_router('/tasks', tasks_router)

# Daily-cached complete SPA translations (core.ui_i18n).
from .i18n_api import router as i18n_router  # noqa: E402
api.add_router('/i18n', i18n_router)


def _page(qs, request, limit: int = 50, offset: int = 0):
    limit = max(1, min(limit, 100))
    offset = max(0, offset)
    total = qs.count()
    items = list(qs[offset:offset + limit])
    return {'count': total, 'results': items, 'limit': limit, 'offset': offset}


# ---------------------------------------------------------------------------
# Public
# ---------------------------------------------------------------------------
@api.get('/health', response=schemas.HealthOut, auth=None)
def health(request):
    db = 'up'
    try:
        connection.ensure_connection()
    except Exception:
        db = 'down'
    return {'status': 'ok', 'time': datetime.now(timezone.utc), 'db': db}


@api.get('/courses', response=dict, auth=None)
def courses(request, limit: int = 50, offset: int = 0):
    qs = Course.objects.filter(is_active=True).order_by('name')
    page = _page(qs, request, limit, offset)
    page['results'] = [
        schemas.CourseOut.model_validate(c).model_dump() for c in page['results']
    ]
    return page


@api.get('/timetables', response=dict, auth=None)
def timetables(request):
    """Active tutorial (Level 1 / Level 2) and Islamiyya timetable entries."""
    qs = (TimetableEntry.objects.filter(is_active=True)
          .order_by('day', 'time_start', 'order', 'id'))

    def _row(entry):
        return {
            'id': entry.pk,
            'day': entry.day,
            'day_display': entry.get_day_display(),
            'time_start': entry.time_start.strftime('%H:%M'),
            'time_end': entry.time_end.strftime('%H:%M'),
            'course_name': entry.course_name,
            'venue': (entry.venue or '').strip(),
            'entry_type': entry.entry_type,
            'level': entry.level,
        }

    rows = [_row(e) for e in qs]
    return {
        'tutorial': {
            'level1': [r for r in rows
                       if r['entry_type'] == 'tutorial' and r['level'] == 'level1'],
            'level2': [r for r in rows
                       if r['entry_type'] == 'tutorial' and r['level'] == 'level2'],
        },
        'islamiyya': [r for r in rows if r['entry_type'] == 'islamiyya'],
    }


@api.get('/events', response=dict, auth=None)
def events(request, when: str = 'upcoming', limit: int = 50, offset: int = 0):
    qs = Event.objects.filter(is_active=True)
    if when == 'past':
        qs = qs.filter(end_datetime__lt=datetime.now(timezone.utc)).order_by('-start_datetime')
    else:
        qs = qs.filter(end_datetime__gte=datetime.now(timezone.utc)).order_by('start_datetime')
    page = _page(qs, request, limit, offset)
    out = []
    for e in page['results']:
        data = schemas.EventOut.model_validate(e).model_dump()
        data['image'] = _media(e.image, width=900)
        data['description'] = clean_html(e.description or '')
        data['category'] = e.category.name if e.category else ''
        out.append(data)
    page['results'] = out
    return page


@api.get('/announcements', response=dict, auth=None)
def announcements(request, limit: int = 20, offset: int = 0):
    qs = Announcement.objects.filter(is_active=True).order_by('-publish_at')
    page = _page(qs, request, limit, offset)
    # S-05 defense-in-depth: sanitise rich text BEFORE it leaves the API so no
    # consumer can be hit by stored XSS even if it renders content raw.
    page['results'] = [
        {
            'id': a.id, 'title': a.title, 'slug': a.slug,
            'category': a.category, 'publish_at': a.publish_at,
            'image': _media(a.image, width=700),
            'content': clean_html(a.content or ''),
        }
        for a in page['results']
    ]
    return page


@api.get('/home', response=dict, auth=None)
def home(request):
    """Homepage payload: hero slides, prayer strip and the public feed."""
    from core.models import HeroSlide
    from communications.selectors import (get_pinned_announcements,
                                          get_today_prayer_schedule)
    from events.selectors import get_featured_events, get_upcoming_events
    from academics.selectors import get_upcoming_sessions
    from lostfound.selectors import get_recent_unclaimed

    schedule = get_today_prayer_schedule()
    prayer = None
    if schedule:
        prayer = {
            'date': schedule.date,
            'Fajr': schedule.fajr_adhan.strftime('%H:%M'),
            'Dhuhr': schedule.dhuhr_adhan.strftime('%H:%M'),
            'Asr': schedule.asr_adhan.strftime('%H:%M'),
            'Maghrib': schedule.maghrib_adhan.strftime('%H:%M'),
            'Isha': schedule.isha_adhan.strftime('%H:%M'),
        }

    slides = [
        {
            'id': s.pk, 'title': s.title, 'subtitle': s.subtitle,
            'desktop_image': s.desktop_url, 'mobile_image': s.mobile_url,
            'video_desktop': s.video_desktop_url if s.has_video else '',
            'video_mobile': s.video_mobile_url if s.has_video else '',
            'primary_text': s.primary_button_text,
            'primary_url': s.primary_button_url,
            'secondary_text': s.secondary_button_text,
            'secondary_url': s.secondary_button_url,
        }
        for s in HeroSlide.active()[:5]
    ]

    featured = get_featured_events().first()
    from community.selectors import (get_featured_patron, get_featured_patrons,
                                     get_newest_executives)
    from communications.selectors import get_active_donation_campaigns
    from gallery.selectors import (get_recent_gallery_images, get_gallery_category_groups,
                                   gallery_category, gallery_category_label)
    patron = get_featured_patron()
    patrons = list(get_featured_patrons(3))
    exec_session, newest_executives = get_newest_executives(6)
    campaigns = list(get_active_donation_campaigns()[:1])
    gallery_images = list(get_recent_gallery_images(8))
    gallery_groups = get_gallery_category_groups(images_per_category=7, max_categories=8)

    def _gallery_item(g):
        return {'id': g.pk, 'image': _media(g.image, width=700), 'caption': g.caption or '',
                'gallery': g.gallery.title, 'gallery_id': g.gallery_id,
                'category': gallery_category(g.gallery),
                'category_label': gallery_category_label(g.gallery)}
    try:
        from islamcenter import awards as cert_awards
        # Public homepage preview is capped at six; the dedicated /awards page
        # lists every published certificate via the paginated endpoint.
        published_certificates = cert_awards.published_certificates(6)
    except Exception:
        published_certificates = []
    return {
        'hero_slides': slides,
        'published_certificates': published_certificates,
        'prayer': prayer,
        'pinned_announcements': [
            {'id': a.id, 'title': a.title, 'slug': a.slug,
             'category': a.category, 'image': _media(a.image, width=700),
             'content': clean_html(a.content or '')}
            for a in get_pinned_announcements()[:3]
        ],
        'featured_event': (
            {'id': featured.id, 'title': featured.title,
             'slug': featured.slug, 'start_datetime': featured.start_datetime,
             'location': featured.location} if featured else None),
        'upcoming_events': [
            {'id': e.id, 'title': e.title, 'slug': e.slug,
             'start_datetime': e.start_datetime, 'location': e.location,
             'image': _media(e.image, width=900)}
            for e in get_upcoming_events()[:3]
        ],
        'upcoming_sessions': [
            {'id': x.id, 'title': x.title, 'course': x.course.name,
             'date': x.date, 'start_time': x.start_time, 'location': x.location}
            for x in get_upcoming_sessions()[:5]
        ],
        'recent_lost_found': [
            {'id': i.id, 'title': i.title, 
             'description': i.description, 'image': _media(i.image, width=500),
             'status': i.status,
             'status_display': i.get_status_display()}
            for i in get_recent_unclaimed(limit=4)
        ],
        'featured_patron': (
            {'id': patron.pk, 'name': patron.name,
             'designation': patron.designation, 'bio': patron.bio,
             'image': _media(patron.image, width=500)} if patron else None),
        'featured_patrons': [
            {'id': p.pk, 'name': p.name,
             'designation': p.designation, 'bio': p.bio,
             'image': _media(p.image, width=500)} for p in patrons],
        'active_campaigns': [
            {'id': c.pk, 'title': c.title, 'description': c.description,
             'goal_amount': str(c.goal_amount)} for c in campaigns],
        'executive_session': exec_session,
        'newest_executives': [
            {'id': x.pk, 'name': x.name, 'role': x.role, 'slug': x.slug or str(x.pk),
             'photo': _portrait(x.photo)} for x in newest_executives],
        'recent_gallery_images': [_gallery_item(g) for g in gallery_images],
        'gallery_categories': [
            {'category': grp['category'], 'label': grp['label'],
             'images': [_gallery_item(g) for g in grp['images']]}
            for grp in gallery_groups],
        'mosque': _mosque_public_brief(),
    }


def _media(field, width=None):
    """URL for an ImageField/CloudinaryField value ('' when empty).

    Cloudinary URLs get `f_auto,q_auto` (and a width cap when provided) so
    browsers fetch right-sized WebP/AVIF instead of multi-megabyte originals.
    """
    try:
        if not field:
            return ''
        url = field.url or ''
    except Exception:
        return ''
    try:
        from core.media import optimize_cloudinary_url
        return optimize_cloudinary_url(url, width=width)
    except Exception:
        return url


def _portrait(field, width=420, height=560):
    """One shape, with every face about the same size, so a row of people lines up."""
    url = _media(field, width=width)
    return url.replace('/c_limit,', f'/c_thumb,g_face,z_0.5,h_{height},', 1)


@api.get('/announcements/{slug}', response=dict, auth=None)
def announcement_detail(request, slug):
    a = Announcement.objects.filter(slug=slug, is_active=True).first()
    if not a:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {
        'id': a.id, 'title': a.title, 'slug': a.slug, 'category': a.category,
        'publish_at': a.publish_at, 'image': _media(a.image, width=1200),
        'content': clean_html(a.content or ''),
    }


@api.get('/events/{slug}', response=dict, auth=None)
def event_detail(request, slug):
    e = Event.objects.filter(slug=slug, is_active=True).first()
    if not e:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {
        'id': e.id, 'title': e.title, 'slug': e.slug,
        'description': clean_html(e.description or ''),
        'start_datetime': e.start_datetime, 'end_datetime': e.end_datetime,
        'location': e.location, 'image': _media(e.image, width=1600),
        'category': e.category.name if e.category else '',
        'hero_layout': getattr(e, 'hero_layout', 'overlay') or 'overlay',
    }


@api.get('/courses/{slug}', response=dict, auth=None)
def course_detail(request, slug):
    c = Course.objects.filter(slug=slug, is_active=True).first()
    if not c:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {
        'id': c.id, 'name': c.name, 'slug': c.slug,
        'description': c.description, 'course_type': c.course_type,
        'tutors': [{'id': t.id, 'name': t.name, 'bio': t.bio,
                    'photo': _media(t.photo, width=240)} for t in c.tutors.all()],
        'materials': [
            {'id': m.id, 'title': m.title, 'file': _media(m.file),
             'description': getattr(m, 'description', '')}
            for m in c.materials.filter(is_active=True)[:50]
        ],
        'sessions': [
            {'id': x.id, 'title': x.title, 'date': x.date,
             'start_time': x.start_time, 'location': x.location}
            for x in c.sessions.filter(is_active=True)[:20]
        ],
        'evaluations': [
            {'id': ev.id, 'title': ev.title, 'description': ev.description,
             'date': ev.date, 'total_marks': ev.total_marks,
             'is_active': ev.is_active}
            for ev in c.evaluations.all()[:50]
        ],
    }


@api.get('/courses/{slug}/enrollment', response=dict, auth=AUTH)
def course_enrollment(request, slug):
    """Is the signed-in user registered for this tutorial course?"""
    from academics.models import Course, TutorialEnrollment
    c = Course.objects.filter(slug=slug, is_active=True).first()
    if not c:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    enr = TutorialEnrollment.objects.filter(user=request.user, course=c).first()
    return {
        'enrolled': bool(enr and enr.status == 'enrolled'),
        'status': enr.status if enr else '',
        'course': c.name, 'slug': c.slug,
    }


@api.post('/courses/{slug}/evaluate', response=dict, auth=AUTH)
def course_evaluate(request, slug):
    """Tutor evaluation — only students enrolled in this tutorial may submit.
    The student name is taken from the account, never from the client."""
    from academics.models import (Course, Tutor, TutorEvaluation,
                                  TutorialEnrollment)
    from core.models import SiteSettings
    st = SiteSettings.objects.first()
    if not st or not st.tutor_evaluations_open:
        return api.create_response(
            request, {'detail': 'Tutor evaluations are closed right now.'}, status=403)
    c = Course.objects.filter(slug=slug, is_active=True).first()
    if not c:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    if not TutorialEnrollment.objects.filter(
            user=request.user, course=c, status='enrolled').exists():
        return api.create_response(request, {
            'detail': 'Only students registered for this tutorial can evaluate '
                      'its tutors. Register on the course page first.',
        }, status=403)
    try:
        payload = json.loads(request.body or '{}')
    except (ValueError, TypeError):
        return api.create_response(request, {'detail': 'Invalid request body.'}, status=400)
    tutor = Tutor.objects.filter(pk=payload.get('tutor_id'), courses=c, is_active=True).first()
    if not tutor:
        return api.create_response(
            request, {'detail': 'Choose a tutor for this course.'}, status=400)
    try:
        rating = int(payload.get('rating') or 0)
    except (TypeError, ValueError):
        rating = 0
    if rating < 1 or rating > 5:
        return api.create_response(
            request, {'detail': 'Choose a rating from 1 to 5.'}, status=400)
    ev = TutorEvaluation.objects.create(
        course=c, tutor=tutor,
        student_name=request.user.get_full_name() or request.user.email,
        rating=rating,
        comments=str(payload.get('comments') or '')[:2000],
    )
    return {'ok': True, 'id': ev.id}


@api.get('/exams', response=dict, auth=None)
def exams(request, course: str = '', limit: int = 100, offset: int = 0):
    from academics.models import Evaluation
    qs = (Evaluation.objects.filter(is_active=True).select_related('course')
          .order_by('-date'))
    if course:
        qs = qs.filter(course__slug=course)
    page = _page(qs, request, limit, offset)
    page['results'] = [{
        'id': ev.id, 'title': ev.title, 'description': ev.description,
        'date': ev.date, 'total_marks': str(ev.total_marks),
        'course_name': ev.course.name, 'course_slug': ev.course.slug,
    } for ev in page['results']]
    return page


def _private_json(payload):
    """An answer with people's details: no browser, edge or app may keep it."""
    response = JsonResponse(payload)
    response['Cache-Control'] = 'private, no-store'
    return response


@api.get('/exams/{exam_id}', response=dict, auth=None)
def exam_detail_api(request, exam_id: int):
    """The exam itself. Names and marks need a sign-in: see ``exam_results_api``."""
    from academics.models import Evaluation
    ev = (Evaluation.objects.filter(pk=exam_id, is_active=True)
          .select_related('course').first())
    if not ev:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {
        'id': ev.id, 'title': ev.title, 'description': ev.description,
        'date': ev.date, 'total_marks': str(ev.total_marks),
        'course_name': ev.course.name, 'course_slug': ev.course.slug,
        'results_count': ev.results.count(),
        'results': [],  # older copies of the phone app read this list
    }


@api.get('/exams/{exam_id}/results', auth=AUTH)
def exam_results_api(request, exam_id: int, student: str = ''):
    from academics.models import Evaluation
    ev = Evaluation.objects.filter(pk=exam_id, is_active=True).first()
    if not ev:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    from academics.result_access import sees_whole_course, visible_results
    results = visible_results(request.user, ev.results.all()).order_by('student_name')
    everyone = sees_whole_course(request.user, ev.course_id)
    if student and everyone:
        results = results.filter(student_name__icontains=student)
    return _private_json({'everyone': everyone, 'results': [{
        'id': r.id, 'student_name': r.student_name,
        'registration_number': r.registration_number,
        'marks_obtained': str(r.marks_obtained), 'grade': r.grade,
        'remarks': r.remarks,
    } for r in results[:500]]})


@api.get('/patrons', response=dict, auth=None)
def patrons(request):
    from community.models import Patron
    qs = Patron.objects.filter(is_active=True).order_by('hierarchy_order', 'name')
    return {'results': [
        {'id': x.pk, 'name': x.name, 'slug': x.slug,
         'designation': x.designation, 'bio': x.bio,
         'image': _media(x.image, width=700)} for x in qs]}


@api.get('/executives', response=dict, auth=None)
def executives(request):
    from community.models import Executive, ExecutiveYear
    qs = (Executive.objects.filter(is_active=True).select_related('year')
          .order_by('year__display_order', 'display_order', 'name'))
    years = [y.year_label for y in ExecutiveYear.objects.filter(is_active=True).order_by('display_order')]
    return {'results': [
        {'id': x.pk, 'name': x.name, 'role': x.role,
         'slug': getattr(x, 'slug', '') or '',
         'photo': _media(x.photo, width=600),
         'year': x.year.year_label if x.year else '',
         'bio': getattr(x, 'bio', '') or '',
         'manifesto': getattr(x, 'manifesto', '') or '',
         'contributions': getattr(x, 'contributions', '') or '',
         'contribution_summary': x.contribution_summary} for x in qs],
        'default_year': years[0] if years else '',
        'years': years}


@api.get('/developers', response=dict, auth=None)
def developers(request):
    from community.models import Developer
    qs = Developer.objects.filter(is_active=True).order_by('display_order', 'name')
    return {'results': [
        {'id': x.pk, 'name': x.name, 'role': x.role, 'bio': x.bio,
         'slug': getattr(x, 'slug', '') or '',
         'photo': _media(x.photo, width=500), 'github_link': x.github_link,
         'linkedin_link': x.linkedin_link} for x in qs]}


@api.get('/contributors', response=dict, auth=None)
def contributors(request):
    from community.models import WebsiteContributor
    qs = WebsiteContributor.objects.filter(is_active=True).order_by('display_order', 'name')
    return {'results': [
        {'id': x.pk, 'name': x.name, 'role': x.role, 'contribution': x.contribution,
         'bio': x.bio, 'photo': _media(x.photo, width=500),
         'github_link': x.github_link, 'linkedin_link': x.linkedin_link} for x in qs]}


@api.get('/about', response=dict, auth=None)
def about(request):
    from community.models import AboutPage, Developer, NAMETSDocument
    a = AboutPage.objects.first()
    payload = {
        'mission_statement': a.mission_statement if a else '',
        'vision_statement': a.vision_statement if a else '',
        'history': a.history if a else '',
        'established_year': a.established_year if a else '',
        'developers': [
            {'id': x.pk, 'name': x.name, 'role': x.role, 'bio': x.bio,
             'slug': getattr(x, 'slug', '') or '',
             'photo': _media(x.photo, width=500), 'github_link': x.github_link,
             'linkedin_link': x.linkedin_link}
            for x in Developer.objects.filter(is_active=True).order_by('display_order', 'name')
        ],
        'documents': [
            {'id': x.pk, 'title': x.title, 'description': x.description,
             'file': _media(x.file), 'uploaded_at': x.uploaded_at}
            for x in NAMETSDocument.objects.filter(is_active=True)
        ],
    }
    return payload


@api.get('/questions', response=dict, auth=None)
def questions(request):
    from community.models import Question
    qs = Question.objects.filter(is_public=True).select_related('answer').order_by('-submitted_at')[:100]
    results = []
    for q in qs:
        try:
            ans = q.answer
        except Exception:
            ans = None
        results.append({
            'id': q.pk, 'name': q.name, 'question_text': q.question_text,
            'category': q.category, 'submitted_at': q.submitted_at,
            'answer': ans.answer_text if ans else '',
            'answered_at': ans.responded_at if ans else None,
        })
    return {'results': results}


@api.get('/gallery', response=dict, auth=None)
def gallery(request):
    from gallery.models import Gallery
    from gallery.selectors import gallery_category, gallery_category_label
    from gallery.models import GalleryImage
    qs = (Gallery.objects.all().order_by('-date', '-created_at')
          .prefetch_related(Prefetch(
              'images',
              queryset=GalleryImage.objects.order_by('order', 'id'))))
    out = []
    for g in qs:
        out.append({
            'id': g.pk, 'title': g.title, 'description': g.description,
            'date': g.date, 'cover_image': _media(g.cover_image, width=1000),
            'category': gallery_category(g), 'category_label': gallery_category_label(g),
            'images': [
                {'id': i.pk, 'image': _media(i.image, width=1200), 'caption': i.caption}
                for i in g.images.all()],
        })
    return {'results': out}


@api.get('/lostfound', response=dict, auth=None)
def lostfound(request):
    from lostfound.models import Item
    qs = Item.objects.filter(is_active=True).order_by('-reported_at')[:200]
    return {'results': [
        {'id': x.pk, 'title': x.title, 'description': x.description,
         'image': _media(x.image, width=700), 'status': x.status, 'category': x.category,
         'reported_at': x.reported_at} for x in qs]}


def _mosque_public_brief():
    """Cover + active slideshow photos for the homepage mosque showcase."""
    from communications.models import MosqueInfo, MosquePhoto
    from core.models import HeroSlide
    m = MosqueInfo.objects.first()
    cover = (MosquePhoto.objects.filter(kind=MosquePhoto.KIND_COVER, is_active=True)
             .defer('image')
             .order_by('order', '-created_at', '-pk').first())
    slides = list(MosquePhoto.objects.filter(kind=MosquePhoto.KIND_SLIDE, is_active=True)
                  .defer('image')
                  .order_by('order', '-created_at', '-pk'))
    hero = HeroSlide.active().first()
    cloud_photo = _media(m.photo, width=1400) if m and getattr(m, 'photo', None) else ''
    cover_url = cover.url if cover else (cloud_photo or (hero.desktop_url if hero else ''))
    photos = [{
        'id': s.pk, 'url': s.url, 'caption': s.caption or '',
    } for s in slides]
    if not photos and cover_url:
        photos = [{'id': cover.pk if cover else 0, 'url': cover_url, 'caption': ''}]
    return {
        'location': m.location if m else '',
        'description': m.description if m else '',
        'imam_name': m.imam_name if m else '',
        'imam_phone': m.imam_phone if m else '',
        'imam_email': m.imam_email if m else '',
        'chairman_name': m.chairman_name if m else '',
        'chairman_phone': m.chairman_phone if m else '',
        'chairman_email': m.chairman_email if m else '',
        'contact_email': m.contact_email if m else '',
        'contact_phone': m.contact_phone if m else '',
        'photo': cover_url,
        'cover_url': cover_url,
        'has_custom_cover': bool(cover),
        'photos': photos,
        'slideshow': photos,
        'url': '/mosque',
    }


@api.get('/mosque', response=dict, auth=None)
def mosque(request):
    from communications.models import MosqueRule
    brief = _mosque_public_brief()
    brief['rules'] = [
        {'id': r.pk, 'title': r.title, 'content': r.content}
        for r in MosqueRule.objects.filter(is_active=True)
    ]
    return brief


def _optimized_mosque_image(pk, raw, content_type):
    """Return a right-sized WebP for large uploads, cached per photo row.

    Small images (including the upload test fixture) are returned untouched so
    byte-for-byte expectations keep holding. Large camera photos are resized
    to 1280px and re-encoded once (WebP q72, JPEG fallback), then reused from
    cache on every request.
    """
    if len(raw) <= 200_000 or content_type not in ('image/jpeg', 'image/png', 'image/webp'):
        return raw, content_type
    from django.core.cache import cache
    key = f'mosque_photo_opt:{pk}:{len(raw)}:v2'
    cached = cache.get(key)
    if isinstance(cached, tuple) and len(cached) == 2:
        return cached[0], cached[1]
    try:
        import io
        from PIL import Image, ImageOps
        with Image.open(io.BytesIO(raw)) as img:
            img.load()
            if getattr(img, 'is_animated', False):
                return raw, content_type
            img = ImageOps.exif_transpose(img)
            has_alpha = img.mode in ('RGBA', 'LA') or (
                img.mode == 'P' and 'transparency' in img.info)
            if has_alpha:
                rgba = img.convert('RGBA')
                bg = Image.new('RGB', rgba.size, (255, 255, 255))
                bg.paste(rgba, mask=rgba.split()[-1])
                out = bg
            else:
                out = img.convert('RGB')
            out.thumbnail((1280, 1280), Image.LANCZOS)
            data = b''
            out_type = 'image/jpeg'
            try:
                buf = io.BytesIO()
                out.save(buf, format='WEBP', quality=72, method=4)
                webp_data = buf.getvalue()
                if webp_data:
                    data = webp_data
                    out_type = 'image/webp'
            except Exception:
                data = b''
            if not data:
                buf = io.BytesIO()
                out.save(buf, format='JPEG', quality=74, optimize=True, progressive=True)
                data = buf.getvalue()
                out_type = 'image/jpeg'
        if data and len(data) < len(raw):
            cache.set(key, (data, out_type), 86400 * 7)
            return data, out_type
    except Exception:
        pass
    return raw, content_type


@api.get('/mosque/photos/{int:photo_id}', auth=None)
def mosque_photo(request, photo_id: int):
    from communications.models import MosquePhoto
    photo = MosquePhoto.objects.filter(pk=photo_id).first()
    if photo is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    size = photo.size or len(photo.image)
    etag = f'"{photo.pk}-{size}-v2"'
    if etag in [tag.strip() for tag in request.headers.get('If-None-Match', '').split(',')]:
        response = HttpResponse(status=304)
        response['ETag'] = etag
        response['Cache-Control'] = 'public, max-age=31536000, immutable'
        return response
    raw = bytes(photo.image)
    content_type = photo.content_type or 'image/jpeg'
    raw, content_type = _optimized_mosque_image(photo.pk, raw, content_type)
    response = HttpResponse(raw, content_type=content_type)
    response['Cache-Control'] = 'public, max-age=31536000, immutable'
    response['Content-Length'] = str(len(raw))
    response['ETag'] = etag
    response['X-Content-Type-Options'] = 'nosniff'
    return response


@api.get('/contact', response=dict, auth=None)
def contact(request):
    """All public contact channels: phones, emails, mosque office, socials."""
    from community.models import ContactPhone, SocialMediaLink
    from communications.models import MosqueInfo
    m = MosqueInfo.objects.first()
    emails = []
    for e in ['nametsabu@gmail.com', 'namets.notifications@gmail.com']:
        if e not in emails:
            emails.append(e)
    if m and m.contact_email and m.contact_email not in emails:
        emails.append(m.contact_email)
    return {
        'general_emails': emails,
        'phones': [
            {'id': x.pk, 'label': x.label, 'phone_number': x.phone_number}
            for x in ContactPhone.objects.filter(is_active=True).order_by('order', 'label')],
        'socials': [
            {'id': x.pk, 'platform': x.platform, 'label': x.get_platform_display(), 'url': x.url}
            for x in SocialMediaLink.objects.filter(is_active=True).order_by('order', 'platform')],
        'mosque': {
            'location': m.location if m else '',
            'imam_name': m.imam_name if m else '',
            'imam_phone': m.imam_phone if m else '',
            'imam_email': m.imam_email if m else '',
            'chairman_name': m.chairman_name if m else '',
            'chairman_phone': m.chairman_phone if m else '',
            'chairman_email': m.chairman_email if m else '',
            'contact_email': m.contact_email if m else '',
            'contact_phone': m.contact_phone if m else '',
        },
    }


@api.get('/prayer-times', response=dict, auth=None)
def prayer_times_api(request):
    from communications.selectors import get_today_prayer_schedule
    s = get_today_prayer_schedule()
    if not s:
        return {'schedule': None}
    names = [('Fajr', 'fajr'), ('Dhuhr', 'dhuhr'), ('Asr', 'asr'),
             ('Maghrib', 'maghrib'), ('Isha', 'isha')]
    return {'schedule': {
        'date': s.date,
        **{n: {'adhan': getattr(s, f'{k}_adhan').strftime('%H:%M'),
               'iqama': getattr(s, f'{k}_iqama').strftime('%H:%M')}
           for n, k in names}}}


@api.get('/articles', response=dict, auth=None)
def articles(request):
    from communications.models import Article
    qs = Article.objects.filter(is_active=True).order_by('-published_at')[:100]
    return {'results': [
        {'id': a.pk, 'title': a.title, 'slug': a.slug, 'category': a.category,
         'author': a.author, 'content': clean_html(a.content or ''),
         'image': _media(a.image, width=900), 'published_at': a.published_at}
        for a in qs]}


@api.get('/magazines', response=dict, auth=None)
def magazines(request):
    from communications.models import MagazineIssue
    qs = MagazineIssue.objects.filter(is_active=True).order_by('-published_date')
    return {'results': [
        {'id': m.pk, 'title': m.title, 'slug': m.slug,
         'description': m.description, 'cover_image': _media(m.cover_image, width=600),
         'pdf': _media(m.pdf_file), 'published_date': m.published_date}
        for m in qs]}


@api.get('/cbt', response=dict, auth=None)
def cbt_home(request):
    """Public CBT landing data (only when CBT is enabled)."""
    from django.db.models import Count, Q as MQ
    from core.models import SiteSettings
    st = SiteSettings.objects.first()
    enabled = bool(st.cbt_enabled) if st else False
    if not enabled:
        return {'enabled': False, 'courses': [], 'total_questions': 0}
    courses = (
        CBTCourse.objects.filter(is_active=True)
        .annotate(q_total=Count('questions', filter=MQ(questions__is_active=True)))
        .filter(q_total__gte=1).order_by('order', 'name'))
    topics_map = {}
    if st and getattr(st, 'cbt_allow_topic_filter', False):
        topic_rows = (QuestionBank.objects.filter(is_active=True, course__in=list(courses))
                      .exclude(topic='')
                      .values('course_id', 'topic')
                      .annotate(n=Count('id')).order_by('-n'))
        for row in topic_rows:
            bucket = topics_map.setdefault(row['course_id'], [])
            if len(bucket) < 40:
                bucket.append({'topic': row['topic'], 'count': row['n']})
    return {
        'enabled': True,
        'courses': [{'id': c.pk, 'name': c.name, 'slug': getattr(c, 'slug', ''),
                     'description': getattr(c, 'description', ''),
                     'icon': getattr(c, 'icon', '') or '📘',
                     'questions': c.q_total,
                     'topics': topics_map.get(c.pk, [])} for c in courses],
        'total_questions': QuestionBank.objects.filter(
            is_active=True, course__is_active=True).count(),
        'options': {
            'allow_difficulty': bool(st.cbt_allow_difficulty_choice) if st else True,
            'allow_topic': bool(st.cbt_allow_topic_filter) if st else False,
            'allow_retake': bool(st.cbt_allow_retake) if st else False,
            'default_count': st.cbt_default_question_count if st else 10,
            'min_count': st.cbt_min_questions if st else 5,
            'max_count': st.cbt_max_questions if st else 30,
            'default_minutes': st.cbt_default_time_minutes if st else 15,
            'timing_mode': getattr(st, 'cbt_timing_mode', 'per_question') if st else 'per_question',
            'seconds_easy': getattr(st, 'cbt_seconds_easy', 30) if st else 30,
            'seconds_medium': getattr(st, 'cbt_seconds_medium', 60) if st else 60,
            'seconds_hard': getattr(st, 'cbt_seconds_hard', 90) if st else 90,
            'grace_seconds': st.cbt_grace_seconds if st else 0,
            'tab_warning': st.cbt_tab_switch_warning_threshold if st else 3,
            'pre_test_message': st.cbt_pre_test_message if st else '',
            'pre_test_verse': st.cbt_pre_test_verse if st else '',
        },
    }


@api.get('/library', response=dict, auth=None)
def library(request, q: str = '', category: int = 0, sort: str = 'title'):
    from django.db.models import Count, Q as DQ
    from academics.models import Book, BookCategory
    qs = Book.objects.select_related('category').filter(is_published=True)
    if q:
        qs = qs.filter(Q(title__icontains=q) | Q(author__icontains=q)
                       | Q(isbn__icontains=q) | Q(description__icontains=q))
    if category:
        qs = qs.filter(category_id=category)
    if sort == 'author':
        qs = qs.order_by('author', 'title')
    elif sort == 'recent':
        qs = qs.order_by('-created_at')
    else:
        qs = qs.order_by('order', 'title')
    qs = qs[:200]

    def book_item(b):
        return {'id': b.pk, 'title': b.title, 'author': getattr(b, 'author', ''),
                'category': b.category.name if getattr(b, 'category_id', None) else '',
                'category_icon': getattr(b.category, 'icon', '') if getattr(b, 'category_id', None) else '',
                'cover': getattr(b, 'cover_url', '') or _media(getattr(b, 'cover_image', None), width=500),
                'file': getattr(b, 'download_url', '') or _media(getattr(b, 'file', None)),
                'file_extension': getattr(b, 'file_extension', '') or '',
                'is_featured': bool(getattr(b, 'is_featured', False))}

    featured = Book.objects.select_related('category').filter(
        is_featured=True, is_published=True).order_by('order', 'title')[:6]
    categories = (BookCategory.objects.annotate(
        count=Count('books', filter=DQ(books__is_published=True)))
        .order_by('order', 'name'))
    return {
        'total_books': Book.objects.filter(is_published=True).count(),
        'categories': [{'id': c.pk, 'name': c.name, 'count': c.count,
                        'icon': getattr(c, 'icon', '') or ''}
                       for c in categories],
        'featured': [book_item(b) for b in featured],
        'results': [book_item(b) for b in qs],
    }


@api.get('/business', response=dict, auth=None)
def business_hub(request):
    """Business landing payload (shop / free claims / bookings)."""
    from business.models import ShopItem, BookingListing
    shop = ShopItem.objects.filter(
        is_active=True, is_public=True, available_quantity__gt=0
    ).order_by('-created_at')[:12]
    free = ShopItem.objects.filter(
        is_active=True, is_public=True, is_free=True,
        available_quantity__gt=0).order_by('-created_at')[:6]
    bookings = BookingListing.objects.filter(
        is_active=True, is_public=True, quantity_available__gt=0
    ).order_by('-date_time', '-created_at')[:6]

    def item(x):
        return {'id': x.pk, 'name': x.name,
                'description': getattr(x, 'description', ''),
                'price': str(x.price), 'is_free': x.is_free,
                'image': _media(getattr(x, 'image', None), width=700),
                'stock': x.available_quantity}

    return {
        'shop_items': [item(x) for x in shop],
        'free_items': [item(x) for x in free],
        'bookings': [
            {'id': b.pk, 'title': b.title,
             'description': getattr(b, 'description', ''),
             'price': str(getattr(b, 'price', '')),
             'date_time': getattr(b, 'date_time', None),
             'location': getattr(b, 'venue', ''),
             'venue': getattr(b, 'venue', ''),
             'category': getattr(b, 'category', ''),
             'category_display': b.get_category_display() if hasattr(b, 'get_category_display') else '',
             'instructions': getattr(b, 'instructions', ''),
             'available': b.quantity_available,
             'image': _media(getattr(b, 'image', None), width=800)}
            for b in bookings],
    }


@api.get('/donations', response=dict, auth=None)
def donations(request):
    from business.models import BankAccount
    from communications.selectors import get_active_donation_campaigns
    accounts = BankAccount.objects.filter(is_active=True, is_public=True)
    return {'bank_accounts': [
        {'id': a.pk, 'bank_name': getattr(a, 'bank_name', ''),
         'account_name': getattr(a, 'account_name', ''),
         'account_number': getattr(a, 'account_number', '')}
        for a in accounts], 'results': [
        {'id': c.pk, 'title': c.title, 'description': c.description,
         'goal_amount': str(c.goal_amount), 'bank_details': c.bank_details}
        for c in get_active_donation_campaigns()]}


@api.get('/resources', response=dict, auth=None)
def resources(request, q: str = ''):
    from academics.models import UserResourceSubmission
    qs = UserResourceSubmission.objects.filter(
        status='approved').order_by('-submitted_at')
    if q:
        qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q))
    return {'results': [
        {'id': r.pk, 'title': r.title,
         'description': getattr(r, 'description', ''),
         'file': _media(getattr(r, 'file', None)),
         'submitted_by': getattr(r, 'submitted_by', '') or '',
         'download_count': getattr(r, 'download_count', 0) or 0,
         'submitted_at': r.submitted_at} for r in qs[:100]]}


@api.get('/competition-results', response=dict, auth=None)
def competition_results(request):
    from academics.models import CompetitionResult
    qs = CompetitionResult.objects.filter(is_active=True)
    return {'results': [
        {'id': c.pk, 'event': c.event_name, 'category': c.category,
         'position': c.position, 'participant': c.participant_name,
         'department': c.department, 'points': str(c.points or ''),
         'year': c.year} for c in qs[:300]],
        'events': sorted(set(qs.values_list('event_name', flat=True)))}


@api.get('/lostfound/{item_id}', response=dict, auth=None)
def lostfound_detail(request, item_id: int):
    from lostfound.models import Item
    i = Item.objects.filter(pk=item_id, is_active=True).first()
    if not i:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {'id': i.pk, 'title': i.title, 'description': i.description,
            'image': _media(i.image, width=1200), 'status': i.status,
            'status_display': i.get_status_display(), 'category': i.category,
            'category_display': i.get_category_display(),
            'reported_at': i.reported_at,
            'claimed_at': i.claimed_at}


@api.get('/lostfound/{item_id}/claim', auth=AUTH)
def lostfound_claim(request, item_id: int):
    """Who collected the item. Kept apart because the item page is public."""
    from lostfound.models import Item
    i = Item.objects.filter(pk=item_id, is_active=True, status='claimed').first()
    if not i:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return _private_json({'claimed_by_name': i.claimed_by_name,
                          'claimed_by_contact': i.claimed_by_contact})


@api.get('/library/{book_id}', response=dict, auth=None)
def library_detail(request, book_id: int):
    from academics.models import Book
    b = Book.objects.filter(pk=book_id).first()
    if not b:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {'id': b.pk, 'title': b.title, 'author': getattr(b, 'author', ''),
            'description': getattr(b, 'description', ''),
            'cover': _media(getattr(b, 'cover', None), width=500),
            'file': _media(getattr(b, 'file', None)),
            'category': b.category.name if getattr(b, 'category_id', None) else ''}


@api.get('/islamiyya', response=dict, auth=None)
def islamiyya_home(request):
    """Islamiyya registration page payload."""
    from academics.models import IslamiyyaCourse, IslamiyyaSettings
    st = IslamiyyaSettings.objects.filter(is_active=True).first()
    courses = IslamiyyaCourse.objects.all().order_by('name')
    return {
        'open': bool(st and st.is_currently_open),
        'settings': {
            'academic_session': st.academic_session if st else '',
            'registration_fee': str(st.registration_fee) if st else '0',
            'instructions': st.instructions if st else '',
            'is_open': st.is_open if st else False,
            'opens_at': st.registration_opens_at if st else None,
            'closes_at': st.registration_closes_at if st else None,
        } if st else None,
        'courses': [{'id': c.pk, 'name': c.name} for c in courses],
        'levels': [['beginner', 'Beginner'], ['intermediate', 'Intermediate'],
                   ['advanced', 'Advanced']],
        'genders': [['M', 'Male'], ['F', 'Female'], ['O', 'Other']],
    }


@api.get('/apply', response=dict, auth=None)
def apply_info(request):
    """Which applications are open + the skill choices."""
    from community.models import Skill
    from core.models import SiteSettings
    st = SiteSettings.objects.first()
    return {
        'tutor_open': bool(st and st.tutor_applications_open),
        'membership_open': bool(st and st.membership_applications_open),
        'tutor_evaluations_open': bool(st and st.tutor_evaluations_open),
        'tutor_intro': st.tutor_intro_text if st else '',
        'membership_intro': st.membership_intro_text if st else '',
        'skills': [{'id': x.pk, 'name': x.name}
                   for x in Skill.objects.filter(is_active=True)],
        'comfort_levels': [[i, str(i)] for i in range(1, 6)],
        'genders': [['M', 'Male'], ['F', 'Female']],
        'islamic_knowledge': [['beginner', 'Beginner'],
                              ['intermediate', 'Intermediate'],
                              ['advanced', 'Advanced']],
        'quran_memorization': [['none', 'None'], ['some', 'Some Surahs'],
                               ['half', 'Half'], ['whole', 'Whole Quran']],
    }


@api.get('/business/shop/{item_id}', response=dict, auth=None)
def shop_item(request, item_id: int):
    from business.models import ShopItem
    x = ShopItem.objects.filter(pk=item_id, is_active=True, is_public=True).first()
    if not x:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {'id': x.pk, 'name': x.name, 'description': x.description,
            'price': str(x.price), 'is_free': x.is_free,
            'image': _media(getattr(x, 'image', None), width=700),
            'stock': x.available_quantity}


@api.get('/business/free-claims', response=dict, auth=None)
def free_claims(request):
    from business.models import ShopItem
    qs = ShopItem.objects.filter(is_active=True, is_public=True, is_free=True,
                                  available_quantity__gt=0).order_by('-created_at')
    return {'results': [
        {'id': x.pk, 'name': x.name, 'description': x.description,
         'image': _media(getattr(x, 'image', None), width=700),
         'stock': x.available_quantity} for x in qs]}


@api.get('/business/bookings', response=dict, auth=None)
def bookings(request):
    from business.models import BookingListing
    qs = BookingListing.objects.filter(is_active=True, is_public=True,
                                       quantity_available__gt=0).order_by('-date_time')
    return {'results': [
        {'id': x.pk, 'title': x.title,
         'description': getattr(x, 'description', ''),
         'price': str(getattr(x, 'price', '')),
         'date_time': getattr(x, 'date_time', None),
         'location': getattr(x, 'venue', '') or getattr(x, 'location', ''),
         'venue': getattr(x, 'venue', ''),
         'category': getattr(x, 'category', ''),
         'category_display': x.get_category_display() if hasattr(x, 'get_category_display') else '',
         'instructions': getattr(x, 'instructions', ''),
         'collection_center': x.collection_center.name if getattr(x, 'collection_center', None) else '',
         'image': _media(getattr(x, 'image', None), width=800),
         'available': x.quantity_available} for x in qs]}


@api.get('/business/bookings/{booking_id}', response=dict, auth=None)
def booking_detail(request, booking_id: int):
    from business.models import BookingListing
    x = BookingListing.objects.filter(pk=booking_id, is_active=True, is_public=True).first()
    if not x:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {'id': x.pk, 'title': x.title,
            'description': getattr(x, 'description', ''),
            'price': str(getattr(x, 'price', '')),
            'date_time': getattr(x, 'date_time', None),
            'location': getattr(x, 'venue', ''),
            'venue': getattr(x, 'venue', ''),
            'category': getattr(x, 'category', ''),
            'category_display': x.get_category_display() if hasattr(x, 'get_category_display') else '',
            'instructions': getattr(x, 'instructions', ''),
            'collection_center': x.collection_center.name if getattr(x, 'collection_center', None) else '',
            'image': _media(getattr(x, 'image', None), width=1000),
            'available': x.quantity_available}


@api.get('/business/forms', response=dict, auth=None)
def sellable_forms(request):
    from business.models import SellableForm
    qs = SellableForm.objects.filter(is_active=True, is_public=True).order_by('title')
    return {'results': [
        {'id': x.pk, 'title': x.title,
         'description': getattr(x, 'description', ''),
         'price': str(getattr(x, 'price', '')),
         'image': _media(getattr(x, 'image', None), width=700)} for x in qs]}


# ---------------------------------------------------------------------------
# Authenticated
# ---------------------------------------------------------------------------
@api.post('/auth/register', response=dict, auth=None)
def register_account(request):
    """NAMETS-native email registration: creates the account and returns a
    signed token so the user lands on their dashboard immediately. Email
    verification happens afterwards via the Brevo/Gmail link (the dashboard
    keeps reminding until it is clicked)."""
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    email = str(payload.get('email') or '').strip().lower()
    password = str(payload.get('password') or '')
    name = str(payload.get('name') or '').strip()
    terms = bool(payload.get('terms'))
    if not terms:
        return api.create_response(request, {
            'detail': 'You must agree to the Terms of Service and Privacy Policy.'}, status=400)
    if '@' not in email or len(password) < 8:
        return api.create_response(request, {
            'detail': 'Enter a valid email and a password of at least 8 characters.'}, status=400)
    # Gentle per-IP throttle against credential stuffing.
    from core.security import client_ip
    from django.core.cache import cache as _cache
    throttle_key = f'auth-register:{client_ip(request)}'
    try:
        hits = int(_cache.get(throttle_key, 0) or 0)
        if hits >= 10:
            return api.create_response(request, {'detail': 'Too many attempts — please wait a few minutes.'}, status=429)
        _cache.set(throttle_key, hits + 1, 3600)
    except Exception:
        pass
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.filter(email__iexact=email).first()
    if user is not None:
        return api.create_response(request, {
            'detail': 'An account with this email already exists. Please sign in.'}, status=400)
    parts = name.split()
    first = parts[0] if parts else ''
    last = ' '.join(parts[1:]) if len(parts) > 1 else ''
    user = User.objects.create_user(
        email=email, password=password, kind='student',
        first_name=first, last_name=last, email_verified=False)
    return {'ok': True, 'token': issue_django_token(user),
            'user': {'email': user.email, 'full_name': user.get_full_name(),
                     'email_verified': bool(getattr(user, 'email_verified', False))}}


def _too_many(request, wait):
    minutes = max(1, -(-wait // 60))
    response = api.create_response(request, {
        'detail': f'Too many attempts. Please wait {minutes} minute{"" if minutes == 1 else "s"} and try again.'},
        status=429)
    response['Retry-After'] = str(wait)
    return response


@api.post('/auth/login', response=dict, auth=None)
def login_account(request):
    """NAMETS-native email login (for accounts registered through /auth/register
    and legacy Django accounts). Returns a signed token on success."""
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    email = str(payload.get('email') or '').strip().lower()
    password = str(payload.get('password') or '')
    from django.contrib.auth import authenticate as _django_authenticate
    from core.security import client_ip, rate_check, rate_reset
    ip = client_ip(request)
    waits = [rate_check('member_login', email, hit=False)[1],
             rate_check('member_login_ip', ip, hit=False)[1]]
    if max(waits):
        return _too_many(request, max(waits))
    user = _django_authenticate(request, username=email, password=password)
    if user is None:
        rate_check('member_login', email)
        rate_check('member_login_ip', ip)
        return api.create_response(request, {'detail': 'Invalid email or password.'}, status=401)
    rate_reset('member_login', email)
    return {'ok': True, 'token': issue_django_token(user),
            'user': {'email': user.email, 'full_name': user.get_full_name(),
                     'email_verified': bool(getattr(user, 'email_verified', False)
                                            or user.is_staff or user.is_superuser)}}


@api.post('/auth/send-verification', response=dict, auth=AUTH)
def send_verification(request):
    """Send the NAMETS verification email (Brevo -> Gmail) for the signed-in user."""
    from django.utils.encoding import force_str
    from django.utils.http import urlsafe_base64_encode
    from core.security import email_verification_token
    user = request.user
    if _is_verified_account(user):
        return {'ok': True, 'already_verified': True}
    token = email_verification_token.make_token(user)
    uid = urlsafe_base64_encode(force_str(user.pk).encode())
    link = f"{_public_origin()}/accounts/verify-email/{uid}/{token}/"
    first = (user.get_full_name().split()[0] if user.get_full_name() else '')
    sent = _send_account_email(
        user,
        'Marhaba! Verify your NAMETS email',
        f"Marhaba{', ' + first if first else ''} — welcome to NAMETS!",
        'Assalamu Alaikum, and welcome to NAMETS. Please verify your email address to unlock '
        'email reminders and full account features. You can already ask questions and register '
        'for tutorials while you are here.',
        'Verify your email', link, category='credentials',
    )
    if not sent:
        return api.create_response(request, {
            'detail': 'We could not send the verification email right now. Please try again in a few minutes.',
        }, status=502)
    return {'ok': True, 'sent': True}


@api.post('/auth/forgot-password', response=dict, auth=None)
def forgot_password(request):
    """Enumeration-safe password reset email via Brevo/Gmail fallback.

    If a Supabase service-role key is configured, a real Supabase recovery
    link is generated; otherwise a NAMETS reset link (Django token) is sent.
    """
    import logging
    logger = logging.getLogger(__name__)
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        payload = {}
    email = str(payload.get('email') or '').strip().lower()
    from core.security import client_ip, rate_check
    ok, wait = rate_check('forgot_password_ip', client_ip(request))
    if not ok:
        return _too_many(request, wait)
    # Over the per-address limit nothing more is sent, but the answer stays the
    # same so it never reveals which emails have accounts.
    if email and rate_check('forgot_password', email)[0]:
        from django.contrib.auth import get_user_model
        user = get_user_model().objects.filter(email__iexact=email).first()
        if user is not None:
            from ict.services import send_password_reset_email
            try:
                send_password_reset_email(user)
            except Exception as exc:  # enumeration-safe: never leak delivery errors
                logger.warning('Password reset email failed: %s', exc)
    return {'ok': True}


@api.post('/auth/reset-password', response=dict, auth=None)
def reset_password_django(request):
    """Complete a NAMETS (Django-token) password reset from the emailed link."""
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    password = str(payload.get('password') or '')
    if len(password) < 8:
        return api.create_response(request, {'detail': 'Password must be at least 8 characters.'}, status=400)
    from django.contrib.auth import get_user_model
    from django.contrib.auth.tokens import PasswordResetTokenGenerator
    from django.utils.http import urlsafe_base64_decode
    try:
        uid = urlsafe_base64_decode(str(payload.get('uid') or '')).decode('utf-8')
        user = get_user_model().objects.filter(pk=uid).first()
    except Exception:
        user = None
    if user is None or not PasswordResetTokenGenerator().check_token(
            user, str(payload.get('token') or '')):
        return api.create_response(request, {'detail': 'This reset link is invalid or expired.'}, status=400)
    user.set_password(password)
    user.email_verified = True
    user.save(update_fields=['password', 'email_verified'])
    from django.core.cache import cache as _cache
    _cache.delete(f'namets:dashboard:{user.pk}')
    _cache.delete(f'namets:workspace:{user.pk}')
    return {'ok': True}


@api.post('/auth/change-password', response=dict, auth=AUTH)
def change_password(request):
    """Change the password of the signed-in NAMETS account.

    Requires the current password so a borrowed session cannot silently take
    over the account. All new passwords pass Django's configured validators.
    """
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    current = str(payload.get('current_password') or payload.get('current') or '')
    new_password = str(payload.get('new_password') or payload.get('password') or '')
    user = request.user
    if not user.check_password(current):
        return api.create_response(
            request, {'detail': 'Your current password is not correct.'}, status=400)
    if len(new_password) < 8:
        return api.create_response(
            request, {'detail': 'New password must be at least 8 characters.'}, status=400)
    from django.contrib.auth.password_validation import validate_password
    from django.core.exceptions import ValidationError
    try:
        validate_password(new_password, user)
    except ValidationError as exc:
        return api.create_response(
            request, {'detail': ' '.join(str(m) for m in exc.messages)}, status=400)
    user.set_password(new_password)
    user.must_change_password = False
    user.save(update_fields=['password', 'must_change_password'])
    from django.core.cache import cache as _cache
    _cache.delete(f'namets:dashboard:{user.pk}')
    _cache.delete(f'namets:workspace:{user.pk}')
    return {'ok': True}


@api.post('/support', response=dict, auth=None)
def support_request_create(request):
    """Public ICT support/complaint submission (email + identifying details)."""
    from django.core.validators import validate_email
    from django.core.exceptions import ValidationError
    from ict.models import SupportRequest
    from ict.services import support_request_dict

    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    email = str(data.get('email') or '').strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        return api.create_response(request, {'detail': 'Enter a valid email address.'}, status=400)
    full_name = str(data.get('full_name') or data.get('name') or '').strip()[:160]
    identifier = str(data.get('identifier') or data.get('matric_number') or '').strip()[:160]
    category = str(data.get('category') or 'other').strip().lower()
    valid_categories = {key for key, _ in SupportRequest.CATEGORY_CHOICES}
    if category not in valid_categories:
        category = 'other'
    subject = str(data.get('subject') or '').strip()[:180]
    details = str(data.get('details') or data.get('message') or '').strip()[:4000]
    if not (identifier or details):
        return api.create_response(request, {
            'detail': 'Add your matric number, username, phone number or a short description so ICT can find your account.'},
            status=400)

    from core.security import client_ip
    from django.core.cache import cache as _cache
    throttle_key = f'support-create:{client_ip(request)}'
    try:
        hits = int(_cache.get(throttle_key, 0) or 0)
        if hits >= 12:
            return api.create_response(request, {
                'detail': 'Too many support requests — please wait a little before trying again.'}, status=429)
        _cache.set(throttle_key, hits + 1, 3600)
    except Exception:
        pass

    obj = SupportRequest.objects.create(
        email=email, full_name=full_name, identifier=identifier,
        category=category, subject=subject, details=details,
    )
    return {'ok': True, 'request': support_request_dict(obj)}


@api.get('/me', response=schemas.MeOut, auth=AUTH)
def me(request):
    u = request.user
    unread = Notification.objects.filter(recipient=u, is_read=False).count()
    return {
        'id': u.id, 'email': u.email,
        'full_name': u.get_full_name() or u.username,
        'is_staff': u.is_staff,
        'unread_notifications': unread,
        'kind': getattr(u, 'kind', 'student'),
        'is_alumni': getattr(u, 'is_alumni', False),
        'matric_number': getattr(u, 'matric_number', ''),
        'department': u.department.name if getattr(u, 'department', None) else '',
        'level': getattr(u, 'level', ''),
        'profile_completion': getattr(u, 'profile_completion_percentage', 0),
    }


@api.get('/results', response=dict, auth=AUTH)
def results(request, limit: int = 50, offset: int = 0):
    """Own results only: matched by matric number or e-mail (S-06 privacy)."""
    from academics.result_access import own_results
    qs = (own_results(request.user).select_related('evaluation__course')
          .order_by('-created_at'))
    page = _page(qs, request, limit, offset)
    page['results'] = [
        {
            'course': r.evaluation.course.name,
            'evaluation': r.evaluation.title,
            'marks': str(r.marks_obtained),
            'grade': r.grade,
            'registration_number': r.registration_number,
        }
        for r in page['results']
    ]
    return page


_NOTIF_LINK_MAP = {
    'announcement': '/announcements', 'event': '/events',
    'membership': '/dashboard', 'tutor_app': '/dashboard',
    'islamiyya': '/academics/islamiyya/status', 'lostfound': '/lostfound',
    'qa': '/questions', 'gallery': '/gallery',
    'shop_order': '/dashboard', 'form_purchase': '/dashboard',
    'booking': '/business/bookings', 'free_claim': '/business/free-claims',
    'equipment': '/business/bookings', 'cbt': '/academics/cbt',
    'resource': '/resources', 'task': '/dashboard',
    'proposal': '/dashboard', 'vote': '/dashboard',
    'nomination': '/dashboard', 'oath': '/dashboard',
    'handover': '/dashboard', 'governance': '/dashboard',
    'general': '/notifications',
}


def _notification_link(n):
    """Where a notification should take the user (Django dashboard / SPA)."""
    raw = (getattr(n, 'admin_link', '') or '').strip()
    if raw:
        path, _, query = raw.partition('?')
        suffix = ('?' + query) if query else ''
        base = path.rstrip('/')
        if base.startswith('/dashboard'):
            routes = {
                '/dashboard/messages': '/dashboard/messages/',
                '/dashboard/tasks': '/dashboard/tasks/',
                '/dashboard/memos': '/dashboard/memos/',
                '/dashboard/notifications': '/dashboard/notifications/',
                '/dashboard/islam-studio': '/dashboard/islam-studio/',
                '/dashboard/cbt-studio': '/dashboard/cbt-studio/',
                '/dashboard/settings': '/dashboard/settings/',
                '/dashboard/roles': '/dashboard/roles/',
                '/dashboard/executives': '/dashboard/executives/',
                '/dashboard/datahub': '/dashboard/datahub/',
            }
            if base == '/dashboard/inbox':
                return '/dashboard'
            if base in routes:
                return routes[base] + suffix
            if base.startswith('/dashboard/memos/'):
                return base + '/' + suffix
            return (base if base else '/dashboard') + ('/' if base else '') + suffix
        if raw.startswith('/accounts/namets-exco'):
            return '/accounts/namets-exco/'
        for prefix, target in (
            ('/messages', '/dashboard/messages/'),
            ('/tasks', '/dashboard/tasks/'),
            ('/islam-studio', '/dashboard/islam-studio/'),
            ('/cbt-studio', '/dashboard/cbt-studio/'),
            ('/notifications', '/dashboard/notifications/'),
        ):
            if base == prefix or base.startswith(prefix + '/'):
                rest = base[len(prefix):].lstrip('/')
                return target + rest + ('/' if rest else '') + suffix
        if base == '/memos' or base.startswith('/memos/'):
            rest = base[len('/memos'):].strip('/')
            return '/dashboard/memos/' + (rest + '/' if rest else '') + suffix
        if raw.startswith('/'):
            return raw
    return _NOTIF_LINK_MAP.get(n.notification_type, '/notifications')


@api.get('/notifications', response=dict, auth=AUTH)
def notifications(request, limit: int = 20, offset: int = 0):
    qs = Notification.objects.filter(recipient=request.user).order_by('-created_at')
    page = _page(qs, request, limit, offset)
    page['results'] = [
        {
            'id': n.id, 'title': n.title, 'message': n.message,
            'notification_type': n.notification_type, 'is_read': n.is_read,
            'created_at': n.created_at, 'link': _notification_link(n),
        }
        for n in page['results']
    ]
    page['unread_count'] = Notification.objects.filter(
        recipient=request.user, is_read=False
    ).count()
    return page


@api.post('/notifications/{notification_id}/read', response=dict, auth=AUTH)
def notification_read(request, notification_id: int):
    n = Notification.objects.filter(pk=notification_id, recipient=request.user).first()
    if not n:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    n.mark_read()
    _invalidate_member_caches(request.user)
    unread = Notification.objects.filter(recipient=request.user, is_read=False).count()
    return {'ok': True, 'id': n.id, 'is_read': True, 'unread': unread}


@api.post('/notifications/read-all', response=dict, auth=AUTH)
def notifications_read_all(request):
    from django.utils import timezone
    Notification.objects.filter(recipient=request.user, is_read=False).update(
        is_read=True, read_at=timezone.now())
    _invalidate_member_caches(request.user)
    return {'ok': True, 'unread': 0}


@api.get('/search', response=dict, auth=AUTH)
def global_search(request, q: str = '', limit: int = 5):
    """Permission-aware global search used by the dashboard top bar.

    Every provider re-uses the same scoping rules as the page it links to, so
    a result can never reveal a task, memo, thread, notification or office
    the signed-in user is not allowed to see.
    """
    user = request.user
    raw = (q or '').strip()
    if len(raw) < 2:
        return {'query': raw, 'groups': [], 'total': 0, 'min_query': 2}
    try:
        lim = max(1, min(int(limit or 5), 10))
    except (TypeError, ValueError):
        lim = 5
    needle = raw.lower()
    groups = []

    def add_group(key, label, icon, items):
        items = [i for i in items if i][:lim]
        if items:
            groups.append({'key': key, 'label': label, 'icon': icon, 'items': items})

    def row(title, subtitle, url, icon, meta=''):
        return {'title': (title or '')[:160], 'subtitle': (subtitle or '')[:220],
                'url': url, 'icon': icon, 'meta': meta}

    def clip(text, size=110):
        text = re.sub(r'\s+', ' ', str(text or '')).strip()
        return text if len(text) <= size else text[:size - 1].rstrip() + '…'

    from django.urls import reverse

    def safe_url(name):
        try:
            return reverse(name)
        except Exception:
            return ''

    # ---- Pages (only the destinations this user can actually open) ----
    try:
        from accounts.models import OfficeAssignment
        office_holder = OfficeAssignment.objects.filter(user=user, is_active=True).exists()
    except Exception:
        office_holder = False
    pages = [
        ('Dashboard', 'Workspace overview and quick actions', '/dashboard/', 'fa-house', True),
        ('Notifications', 'Alerts, approvals and updates', '/dashboard/notifications/', 'fa-bell', True),
        ('Messages', 'Direct and group conversations', '/dashboard/messages/', 'fa-comment-dots', True),
        ('Settings', 'Appearance, rules and data tools', '/dashboard/settings/', 'fa-sliders', True),
        ('Tasks', 'Work Desk board and assignments', '/dashboard/tasks/', 'fa-list-check',
         _can_manage_tasks(user) or office_holder),
        ('Memos', 'Internal and external correspondence', '/dashboard/memos/', 'fa-file-signature',
         _can_use_memos(user)),
        ('Roles & offices', 'Offices, holders and permissions', '/dashboard/roles/', 'fa-user-shield',
         _can_assign_offices(user)),
        ('Executives', 'Executive gallery by session', '/dashboard/executives/', 'fa-user-tie',
         _can_manage_community(user)),
        ('Study Hub Studio', 'Modules, learners and certificates', '/dashboard/islam-studio/',
         'fa-book-quran', _can_manage_islam(user)),
        ('CBT Studio', 'Question bank and timed tests', '/dashboard/cbt-studio/', 'fa-brain',
         bool(user.is_superuser or _has_office_permission(user, 'academics.view_questionbank'))),
        ('DataHub', 'Import, export and backups', '/dashboard/datahub/', 'fa-database',
         _can_use_datahub(user)),
    ]
    page_items = []
    for title, subtitle, url, icon, allowed in pages:
        if not allowed:
            continue
        if needle in title.lower() or needle in subtitle.lower():
            page_items.append(row(title, subtitle, url, icon, 'Page'))
    add_group('pages', 'Pages', 'fa-compass', page_items)

    # ---- Tasks (same visibility rule as /api/v1/tasks) ----
    try:
        from governance.api import _visible_base as _task_visible_base
        from governance.models import Task  # noqa: F401
        task_qs = (_task_visible_base(user)
                   .filter(Q(title__icontains=raw) | Q(description__icontains=raw))
                   .select_related('assigned_to', 'assigned_office', 'assigned_by')
                   .order_by('-updated_at', '-id')[:lim])
        task_items = []
        for t in task_qs:
            who = ((t.assigned_to.get_full_name() or '').strip() or t.assigned_to.email
                   if t.assigned_to_id else (t.assigned_office.name if t.assigned_office_id else 'Unassigned'))
            task_items.append(row(
                t.title, f"{t.get_status_display()} · {t.get_priority_display()} · {who}",
                f'/dashboard/tasks/?task={t.pk}', 'fa-list-check', 'Task'))
        add_group('tasks', 'Tasks', 'fa-list-check', task_items)
    except Exception:
        pass

    # ---- Memos (visibility mirrors can_view_memo) ----
    if _can_use_memos(user):
        try:
            from memos.models import Memo
            from memos.services import can_view_memo
            memo_qs = (Memo.objects
                       .filter(Q(subject__icontains=raw) | Q(reference__icontains=raw) |
                               Q(body__icontains=raw))
                       .order_by('-created_at', '-id')[:80])
            memo_items = []
            for m in memo_qs:
                if len(memo_items) >= lim:
                    break
                if not can_view_memo(user, m):
                    continue
                meta = [m.reference or '', m.get_status_display()]
                memo_items.append(row(
                    m.subject or 'Untitled memo', ' · '.join(x for x in meta if x),
                    f'/dashboard/memos/{m.pk}/', 'fa-file-signature', 'Memo'))
            add_group('memos', 'Memos', 'fa-file-signature', memo_items)
        except Exception:
            pass

    # ---- Messages (only threads this user participates in) ----
    try:
        from messaging.models import Message
        msg_qs = (Message.objects
                  .filter(conversation__participants__user=user, body__icontains=raw)
                  .exclude(body='')
                  .select_related('conversation', 'sender')
                  .distinct()
                  .order_by('-created_at', '-id')[:lim])
        msg_items = []
        for m in msg_qs:
            sender = (m.sender.get_full_name() or m.sender.email) if m.sender_id else 'Someone'
            subject = (m.conversation.subject or '').strip()
            sub = f'{sender}' + (f' · {subject}' if subject else '')
            msg_items.append(row(clip(m.body, 80), sub,
                                 f'/dashboard/messages/?thread={m.conversation_id}',
                                 'fa-comment-dots', 'Message'))
        add_group('messages', 'Messages', 'fa-comment-dots', msg_items)
    except Exception:
        pass

    # ---- Notifications (recipient only) ----
    try:
        notif_qs = (Notification.objects
                    .filter(recipient=user)
                    .filter(Q(title__icontains=raw) | Q(message__icontains=raw))
                    .order_by('-created_at')[:lim])
        notif_items = []
        for n in notif_qs:
            url = _notification_link(n) or '/dashboard/notifications/'
            if not url.startswith('/dashboard'):
                url = '/dashboard/notifications/'
            notif_items.append(row(n.title, clip(n.message, 100), url, 'fa-bell', 'Notification'))
        add_group('notifications', 'Notifications', 'fa-bell', notif_items)
    except Exception:
        pass

    # ---- Study Hub modules (Islam managers only) ----
    if _can_manage_islam(user):
        try:
            from islamcenter.models import IslamModule
            mod_qs = (IslamModule.objects
                      .filter(Q(title__icontains=raw) | Q(subtitle__icontains=raw) |
                              Q(slug__icontains=raw))
                      .order_by('order', 'title')[:lim])
            mod_items = [row(
                m.title, clip(m.subtitle or m.get_kind_display() or '', 90),
                '/dashboard/islam-studio/?tab=content', 'fa-book-quran', 'Study Hub')
                for m in mod_qs]
            add_group('islam', 'Study Hub', 'fa-book-quran', mod_items)
        except Exception:
            pass

    # ---- Offices (office assigners only) ----
    if _can_assign_offices(user):
        try:
            from accounts.models import Office, office_icon_fa
            off_qs = (Office.objects
                      .filter(Q(name__icontains=raw) | Q(description__icontains=raw))
                      .order_by('-is_protected', 'name')[:lim])
            off_items = [row(
                o.name, clip(o.description or 'Office', 100),
                '/dashboard/roles/', office_icon_fa(o.icon), 'Office')
                for o in off_qs]
            add_group('offices', 'Offices', 'fa-building-columns', off_items)
        except Exception:
            pass

    # ---- Executives (community managers only) ----
    if _can_manage_community(user):
        try:
            from community.models import Executive
            ex_qs = (Executive.objects
                     .filter(Q(name__icontains=raw) | Q(role__icontains=raw) |
                             Q(bio__icontains=raw))
                     .select_related('year').order_by('display_order', 'name')[:lim])
            ex_items = [row(
                e.name, f'{e.role} · {e.year.year_label if e.year_id else ""}'.strip(' ·'),
                '/dashboard/executives/', 'fa-user-tie', 'Executive')
                for e in ex_qs]
            add_group('executives', 'Executives', 'fa-user-tie', ex_items)
        except Exception:
            pass

    total = sum(len(g['items']) for g in groups)
    return {'query': raw, 'groups': groups, 'total': total}


@api.get('/admin/tutorial-enrollments', response=dict, auth=AUTH)
def admin_tutorial_enrollments(request, q: str = ''):
    """Per-course tutorial rosters for the academic committee / admins."""
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from academics.models import Course, TutorialEnrollment
    enrollments = (TutorialEnrollment.objects
                   .select_related('user', 'course')
                   .order_by('course__name', 'user__first_name', 'user__last_name'))
    if q:
        enrollments = enrollments.filter(
            Q(user__email__icontains=q) | Q(user__first_name__icontains=q)
            | Q(user__last_name__icontains=q)
            | Q(user__matric_number__icontains=q))
    courses = []
    by_course = {}
    for e in enrollments[:2000]:
        by_course.setdefault(e.course_id, {
            'id': e.course_id, 'name': e.course.name, 'slug': e.course.slug,
            'students': [],
        })['students'].append({
            'name': e.user.get_full_name() or e.user.email,
            'email': e.user.email,
            'matric_number': getattr(e.user, 'matric_number', '') or '',
            'department': (e.user.department.name
                           if getattr(e.user, 'department', None) else ''),
            'level': getattr(e.user, 'level', '') or '',
            'status': e.status,
            'enrolled_at': e.created_at,
        })
    for _, group in sorted(by_course.items(), key=lambda kv: kv[1]['name']):
        group['enrolled'] = len(group['students'])
        courses.append(group)
    return {'courses': courses, 'total': sum(c['enrolled'] for c in courses)}


# ---------------------------------------------------------------------------
# CBT (auth required; answer keys NEVER leave the server — A-005)
# ---------------------------------------------------------------------------
def _can_cbt_admin(user):
    return _has_office_permission(user, 'academics.view_questionbank')


@api.get('/admin/cbt/overview', response=dict, auth=AUTH)
def admin_cbt_overview(request):
    """CBT question-bank health for the portal studio (mirrors the Django
    CBT dashboard numbers: courses, difficulty mix, per-course counts,
    low-performing questions)."""
    if not _can_cbt_admin(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.db.models import Count, Q as DjQ, Sum
    from academics.models import CBTCourse, CBTAttempt, QuestionBank

    # Questions and attempts are counted apart: joined in one query, each
    # question would be counted once for every attempt.
    attempts = dict(CBTAttempt.objects.order_by().values_list('course').annotate(n=Count('pk')))
    courses = []
    for c in (CBTCourse.objects.annotate(
            q_count=Count('questions', filter=DjQ(questions__is_active=True)),
            q_total=Count('questions'))
            .order_by('order', 'name')):
        courses.append({
            'id': c.pk, 'name': c.name, 'slug': c.slug, 'icon': c.icon,
            'is_active': c.is_active, 'questions': c.q_count,
            'questions_total': c.q_total, 'attempts': attempts.get(c.pk, 0),
        })
    active = DjQ(is_active=True)
    agg = QuestionBank.objects.aggregate(
        ans=Sum('times_answered'), cor=Sum('times_correct'),
        total=Count('pk'), active=Count('pk', filter=active),
        **{d: Count('pk', filter=active & DjQ(difficulty=d)) for d in ('easy', 'medium', 'hard')})
    rate = round(agg['cor'] * 100 / agg['ans'], 1) if agg['ans'] else None
    low = []
    for q in (QuestionBank.objects.filter(is_active=True, times_answered__gte=5)
              .select_related('course')
              .order_by('times_correct', '-times_answered')[:60]):
        pct = q.correct_rate
        if pct is not None and pct < 40:
            low.append({
                'id': q.pk, 'text': q.question_text[:160], 'course': q.course.name,
                'topic': q.topic, 'difficulty': q.difficulty,
                'attempts': q.times_answered, 'correct_pct': pct,
            })
        if len(low) >= 15:
            break
    low.sort(key=lambda r: r['correct_pct'])
    return {
        'stats': {
            'courses': len(courses),
            'active_courses': sum(c['is_active'] for c in courses),
            'questions': agg['total'],
            'active_questions': agg['active'],
            'attempts': sum(attempts.values()),
            'avg_correct_rate': rate,
            'needs_review': len(low),
        },
        'difficulty': {
            'easy': agg['easy'], 'medium': agg['medium'], 'hard': agg['hard'],
        },
        'courses': courses,
        'low_performers': low,
    }


@api.get('/admin/cbt/questions', response=dict, auth=AUTH)
def admin_cbt_questions(request, q: str = '', course: int = 0, difficulty: str = ''):
    if not _can_cbt_admin(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from academics.models import QuestionBank
    qs = QuestionBank.objects.select_related('course').order_by('-updated_at')
    if course:
        qs = qs.filter(course_id=course)
    if difficulty in ('easy', 'medium', 'hard'):
        qs = qs.filter(difficulty=difficulty)
    q = (q or '').strip()
    if q:
        qs = qs.filter(Q(question_text__icontains=q) | Q(topic__icontains=q))
    rows = [{
        'id': x.pk, 'text': x.question_text[:220], 'course': x.course.name,
        'course_id': x.course_id, 'topic': x.topic, 'difficulty': x.difficulty,
        'is_active': x.is_active, 'source': x.source,
        'attempts': x.times_answered, 'correct_pct': x.correct_rate,
    } for x in qs[:150]]
    return {'results': rows}


@api.post('/admin/cbt/course/{course_id}/toggle', response=dict, auth=AUTH)
def admin_cbt_course_toggle(request, course_id: int):
    if not _can_cbt_admin(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from academics.models import CBTCourse
    data = _json_payload(request) or {}
    course = CBTCourse.objects.filter(pk=course_id).first()
    if course is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    course.is_active = bool(data.get('is_active', not course.is_active))
    course.save(update_fields=['is_active'])
    return {'saved': True, 'id': course.pk, 'is_active': course.is_active}


@api.post('/admin/cbt/question/{question_id}/toggle', response=dict, auth=AUTH)
def admin_cbt_question_toggle(request, question_id: int):
    if not _can_cbt_admin(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from academics.models import QuestionBank
    data = _json_payload(request) or {}
    question = QuestionBank.objects.filter(pk=question_id).first()
    if question is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    question.is_active = bool(data.get('is_active', not question.is_active))
    question.save(update_fields=['is_active'])
    return {'saved': True, 'id': question.pk, 'is_active': question.is_active}


@api.get('/cbt/courses', response=dict, auth=AUTH)
def cbt_courses(request, limit: int = 50, offset: int = 0):
    qs = (
        CBTCourse.objects.filter(is_active=True)
        .annotate(question_count=Count('questions', filter=Q(questions__is_active=True)))
        .order_by('name')
    )
    page = _page(qs, request, limit, offset)
    page['results'] = [
        {
            'id': c.id, 'name': c.name, 'slug': c.slug,
            'description': c.description, 'icon': c.icon,
            'question_count': c.question_count,
        }
        for c in page['results']
    ]
    return page


@api.get('/cbt/questions', response=dict, auth=AUTH)
def cbt_questions(request, course: str, limit: int = 100, offset: int = 0):
    qs = (
        QuestionBank.objects.filter(course__slug=course, is_active=True)
        .order_by('id')
    )
    page = _page(qs, request, limit, offset)
    # Explicit allow-list build: correct_option/explanation/stats structurally
    # cannot appear in the payload.
    page['results'] = [
        {
            'id': q.id, 'question_text': q.question_text,
            'option_a': q.option_a, 'option_b': q.option_b,
            'option_c': q.option_c, 'option_d': q.option_d,
            'topic': q.topic, 'difficulty': q.difficulty,
        }
        for q in page['results']
    ]
    return page


# ---------------------------------------------------------------------------
# Public CBT taking flow (TypeScript exam; answer keys never leave the server)
#
# The public test used to be a Django session + template round trip. These
# endpoints keep the same server-side grading (academics.cbt_views helpers)
# but the SPA drives setup -> pretest -> timed test -> result in one page.
# Test state lives in a DB-backed Django session under an opaque key the
# client echoes back, so answer autosave/resume works across workers and
# the correct_option never appears in any payload.
# ---------------------------------------------------------------------------
def _cbt_store_new(payload, ttl):
    from django.contrib.sessions.backends.db import SessionStore
    store = SessionStore()
    store['cbt'] = payload
    store.create()
    store.set_expiry(max(120, int(ttl)))
    store.save()
    return store.session_key


def _cbt_store_get(key):
    if not key:
        return None
    from django.contrib.sessions.backends.db import SessionStore
    try:
        data = SessionStore(session_key=key).get('cbt')
    except Exception:
        return None
    return data if isinstance(data, dict) else None


def _cbt_store_put(key, payload, ttl):
    from django.contrib.sessions.backends.db import SessionStore
    store = SessionStore(session_key=key)
    store['cbt'] = payload
    store.set_expiry(max(120, int(ttl)))
    store.save()


def _cbt_store_del(key):
    from django.contrib.sessions.backends.db import SessionStore
    try:
        SessionStore(session_key=key).delete()
    except Exception:
        pass


def _cbt_detect_user(request):
    user = getattr(request, 'user', None)
    if user is not None and getattr(user, 'is_authenticated', False):
        return user
    header = request.META.get('HTTP_AUTHORIZATION', '') or ''
    if header.lower().startswith('bearer '):
        token = header[7:].strip()
        for auth in AUTH:
            authenticate = getattr(auth, 'authenticate', None)
            if not callable(authenticate):
                continue
            try:
                candidate = authenticate(request, token)
            except Exception:
                continue
            if candidate is not None and getattr(candidate, 'is_authenticated', False):
                return candidate
    return None


def _cbt_questions_payload(test):
    # Before "Begin" the timer is not running, so only the number of questions
    # and their time are sent. The wording comes with the begin response.
    begun = bool(test.get('started_at'))
    rows = {q.id: q for q in QuestionBank.objects.filter(id__in=test['question_ids'])}
    answers = test.get('answers') or {}
    flagged = set(test.get('flagged') or [])
    out = []
    for qid in test['question_ids']:
        q = rows.get(qid)
        if not q:
            continue
        out.append({
            'id': q.id, 'text': q.question_text if begun else '',
            'options': ({'a': q.option_a, 'b': q.option_b, 'c': q.option_c, 'd': q.option_d}
                        if begun else {'a': '', 'b': '', 'c': '', 'd': ''}),
            'difficulty': q.difficulty, 'topic': q.topic,
            'allocated_seconds': int((test.get('allocations') or {}).get(str(q.id), 0) or 0),
            'saved_answer': answers.get(str(qid)),
            'flagged': q.id in flagged,
        })
    return out


def _cbt_public_payload(key, test):
    from academics.cbt_views import _cbt_flag, _cbt_tab_switch_threshold, _test_is_expired
    course = CBTCourse.objects.filter(id=test.get('course_id')).first()
    return {
        'session_key': key,
        'course': ({
            'id': course.id, 'name': course.name, 'slug': course.slug,
            'icon': course.icon or '📘', 'description': course.description or '',
            'instructions': getattr(course, 'instructions', '') or '',
        } if course else None),
        'difficulty': test.get('difficulty', 'mixed'),
        'topic': test.get('topic', ''),
        'timing_mode': test.get('timing_mode', 'per_question'),
        'started_at': test.get('started_at'),
        'time_limit_seconds': int(test.get('time_limit_seconds') or 0),
        'tab_warning_threshold': _cbt_tab_switch_threshold(),
        'tab_switches': int(test.get('tab_switches') or 0),
        'expired': bool(test.get('started_at') and _test_is_expired(test)),
        'hosted': _hosted_payload(test),
        'pretest': {
            'verse': _cbt_flag('cbt_pre_test_verse', '') or '',
            'message': _cbt_flag('cbt_pre_test_message', '') or '',
        },
        'questions': _cbt_questions_payload(test),
    }


def _hosted_payload(test):
    hosted_id = test.get('hosted_test_id') if isinstance(test, dict) else None
    if not hosted_id:
        return None
    from academics.models import HostedCBTTest as _H
    hosted = _H.objects.select_related('course').filter(pk=hosted_id).first()
    if hosted is None:
        return None
    return {
        'id': hosted.pk, 'title': hosted.title, 'access_code': hosted.access_code,
        'status': hosted.status,
        'closes_at': _dt(hosted.closes_at) if hosted.closes_at else None,
        'reg_number': test.get('reg_number') or '',
    }


def _live_attempt_update(session_key, **fields):
    from django.utils import timezone as _dj_tz
    from academics.models import CBTLiveAttempt as _LA
    fields['last_seen_at'] = _dj_tz.now()
    _LA.objects.filter(session_key=session_key).update(**fields)


def _cbt_ttl_for(test, extra=1800):
    from academics.cbt_views import _cbt_grace_seconds
    return int(test.get('time_limit_seconds') or 1200) + int(_cbt_grace_seconds()) + extra


def _cbt_clean_answers(test, raw_answers):
    valid_ids = {str(qid) for qid in test.get('question_ids') or []}
    cleaned = {}
    for key, value in (raw_answers or {}).items():
        key = str(key)
        if key not in valid_ids:
            continue
        letter = str(value or '').strip().lower()
        cleaned[key] = letter if letter in ('a', 'b', 'c', 'd') else None
    return cleaned


@api.post('/cbt/start', response=dict, auth=None)
def cbt_public_start(request):
    from academics.cbt_views import (
        _build_question_pool, _pick_random_questions, _cbt_allocations,
        _cbt_allow_difficulty, _cbt_allow_topic, _cbt_default_count,
        _cbt_enabled, _cbt_max_questions, _cbt_min_questions,
        _cbt_time_limit_seconds, _cbt_timing_mode,
    )
    if not _cbt_enabled():
        return api.create_response(request, {'detail': 'CBT is currently disabled.'}, status=403)
    data = _json_payload(request) or {}
    hosted = None
    eligibility = None
    reg_number = _norm_reg_api(data.get('reg_number'))
    hosted_code = str(data.get('hosted_code') or '').strip()
    if hosted_code:
        from academics.models import HostedCBTTest as _H
        hosted = _H.objects.select_related('course').filter(access_code__iexact=hosted_code).first()
        if hosted is None:
            return api.create_response(request, {'detail': 'No live test matches that code.'}, status=404)
        _ok, _msg = hosted.window_allows_start()
        if not _ok:
            return api.create_response(request, {'detail': _msg}, status=403)
        if hosted.eligibility.exists():
            if not reg_number:
                return api.create_response(
                    request, {'detail': 'Enter your registration number to join this test.'}, status=400)
            eligibility = hosted.eligibility.filter(reg_number=reg_number).first()
            if eligibility is None:
                return api.create_response(
                    request, {'detail': 'This reg number is not on the eligible list for this test.'}, status=403)
    course_slug = hosted.course.slug if hosted else str(data.get('course') or '').strip()
    course = CBTCourse.objects.filter(slug=course_slug, is_active=True).first()
    if not course:
        return api.create_response(request, {'detail': 'Please select a valid course.'}, status=400)
    student_name = str(data.get('student_name') or '').strip() or (eligibility.full_name if eligibility else '')
    student_email = str(data.get('student_email') or '').strip() or (eligibility.email if eligibility else '')
    if not student_name:
        return api.create_response(request, {'detail': 'Please enter your full name.'}, status=400)
    if '@' not in student_email or '.' not in student_email.rsplit('@', 1)[-1]:
        return api.create_response(request, {'detail': 'Please enter a valid email address.'}, status=400)
    try:
        num_questions = int(data.get('num_questions') or _cbt_default_count())
    except (TypeError, ValueError):
        num_questions = _cbt_default_count()
    num_questions = max(_cbt_min_questions(), min(_cbt_max_questions(), num_questions))
    difficulty = str(data.get('difficulty') or 'mixed').strip().lower()
    if difficulty not in ('easy', 'medium', 'hard', 'mixed') or not _cbt_allow_difficulty():
        difficulty = 'mixed'
    topic = str(data.get('topic') or '').strip() if _cbt_allow_topic() else ''
    if hosted is not None:
        difficulty = hosted.difficulty if hosted.difficulty in ('easy', 'medium', 'hard', 'mixed') else 'mixed'
        topic = hosted.topic or ''
        num_questions = max(_cbt_min_questions(), min(_cbt_max_questions(), hosted.num_questions))
    pool = _build_question_pool(course, difficulty=difficulty, topic=topic)
    if not pool:
        return api.create_response(
            request, {'detail': 'No questions are available for that selection. Try different filters.'}, status=400)
    if len(pool) < num_questions:
        num_questions = len(pool)
    question_ids = _pick_random_questions(pool, num_questions)
    test = {
        'course_id': course.id, 'course_slug': course.slug,
        'difficulty': difficulty, 'topic': topic,
        'hosted_test_id': hosted.pk if hosted else None,
        'eligibility_id': eligibility.pk if eligibility else None,
        'reg_number': reg_number if hosted else '',
        'hosted_duration_seconds': (hosted.duration_minutes * 60) if hosted and hosted.duration_minutes else 0,
        'num_questions': num_questions,
        'time_limit_seconds': 0,
        'timing_mode': 'fixed' if hosted and hosted.duration_minutes else _cbt_timing_mode(),
        'allocations': _cbt_allocations(question_ids),
        'started_at': None, 'question_ids': question_ids,
        'answers': {}, 'flagged': [], 'tab_switches': 0, 'warning_shown': False,
        'student_name': student_name[:200], 'student_email': student_email[:254],
    }
    provisional = _cbt_time_limit_seconds(course, question_ids)
    key = _cbt_store_new(test, provisional + 3600)
    return _cbt_public_payload(key, test)


@api.post('/cbt/{session_key}/begin', response=dict, auth=None)
def cbt_public_begin(request, session_key: str):
    from django.utils import timezone as dj_timezone
    from academics.cbt_views import _cbt_allocations, _cbt_enabled, _cbt_time_limit_seconds
    if not _cbt_enabled():
        return api.create_response(request, {'detail': 'CBT is currently disabled.'}, status=403)
    test = _cbt_store_get(session_key)
    if not test:
        return api.create_response(request, {'detail': 'This test session has expired. Please start again.'}, status=404)
    if not test.get('started_at'):
        course = CBTCourse.objects.filter(id=test.get('course_id')).first()
        if test.get('hosted_duration_seconds'):
            test['allocations'] = {}
            test['time_limit_seconds'] = int(test['hosted_duration_seconds'])
        else:
            test['allocations'] = _cbt_allocations(test['question_ids'])
            test['time_limit_seconds'] = _cbt_time_limit_seconds(course, test['question_ids'])
        if test.get('eligibility_id'):
            from academics.models import CBTEligibility as _E
            extra = _E.objects.filter(pk=test['eligibility_id']).values_list('extra_minutes', flat=True).first() or 0
            test['time_limit_seconds'] = int(test['time_limit_seconds']) + int(extra) * 60
        test['started_at'] = dj_timezone.now().isoformat()
        _cbt_store_put(session_key, test, _cbt_ttl_for(test))
        if test.get('hosted_test_id'):
            from academics.models import CBTEligibility as _E, CBTLiveAttempt as _LA
            elig = _E.objects.filter(pk=test['eligibility_id']).first() if test.get('eligibility_id') else None
            user = _cbt_detect_user(request)
            _LA.objects.get_or_create(
                session_key=session_key,
                defaults={
                    'test_id': test['hosted_test_id'], 'eligibility': elig,
                    'user': user if (user is not None and getattr(user, 'is_authenticated', False)) else None,
                    'student_name': test.get('student_name') or '', 'student_email': test.get('student_email') or '',
                    'reg_number': test.get('reg_number') or (elig.reg_number if elig else ''),
                    'school': elig.school if elig else '',
                    'status': 'in_progress', 'started_at': dj_timezone.now(),
                    'last_seen_at': dj_timezone.now(),
                    'total_questions': len(test.get('question_ids') or []),
                })
    return _cbt_public_payload(session_key, test)


@api.get('/cbt/{session_key}/state', response=dict, auth=None)
def cbt_public_state(request, session_key: str):
    test = _cbt_store_get(session_key)
    if not test:
        return api.create_response(request, {'detail': 'This test session has expired. Please start again.'}, status=404)
    return _cbt_public_payload(session_key, test)


@api.post('/cbt/{session_key}/answers', response=dict, auth=None)
def cbt_public_answers(request, session_key: str):
    from academics.cbt_views import _test_is_expired
    test = _cbt_store_get(session_key)
    if not test:
        return api.create_response(request, {'detail': 'This test session has expired. Please start again.'}, status=404)
    if not test.get('started_at'):
        return api.create_response(request, {'detail': 'Begin the test before answering.'}, status=409)
    if _test_is_expired(test):
        return api.create_response(
            request, {'detail': 'Time is up. The answers you saved in time will be graded.'}, status=403)
    data = _json_payload(request) or {}
    answers = dict(test.get('answers') or {})
    answers.update(_cbt_clean_answers(test, data.get('answers')))
    test['answers'] = answers
    valid_ids = {int(q) for q in test.get('question_ids') or []}
    if isinstance(data.get('flagged'), list):
        test['flagged'] = [int(f) for f in data['flagged'] if str(f).isdigit() and int(f) in valid_ids]
    _cbt_store_put(session_key, test, _cbt_ttl_for(test))
    answered = sum(1 for v in answers.values() if v)
    if test.get('hosted_test_id'):
        try:
            current_q = max(0, int(data.get('current_question') or 0))
        except (TypeError, ValueError):
            current_q = 0
        _live_attempt_update(session_key, answered_count=answered, current_question=current_q)
    return {'saved': True, 'answered': answered}


@api.post('/cbt/{session_key}/tab-switch', response=dict, auth=None)
def cbt_public_tab_switch(request, session_key: str):
    from academics.cbt_views import _cbt_tab_switch_threshold
    test = _cbt_store_get(session_key)
    if not test:
        return api.create_response(request, {'detail': 'This test session has expired.'}, status=404)
    data = _json_payload(request) or {}
    try:
        delta = max(1, min(5, int(data.get('delta') or 1)))
    except (TypeError, ValueError):
        delta = 1
    test['tab_switches'] = int(test.get('tab_switches') or 0) + delta
    threshold = _cbt_tab_switch_threshold()
    should_warn = test['tab_switches'] >= threshold and not test.get('warning_shown')
    if should_warn:
        test['warning_shown'] = True
    _cbt_store_put(session_key, test, _cbt_ttl_for(test))
    if test.get('hosted_test_id'):
        _live_attempt_update(session_key, tab_switches=test['tab_switches'])
    return {
        'ok': True, 'switches': test['tab_switches'], 'threshold': threshold,
        'should_warn': should_warn,
    }


@api.post('/cbt/{session_key}/violation', response=dict, auth=None)
def cbt_public_violation(request, session_key: str):
    """Log a single anti-cheat violation for the current CBT session.

    The client reports rule-break events (tab switch, fullscreen exit,
    copy/paste attempts, right-click, dev tools). Strikes are counted per
    attempt (the attempt id, defaults to the session key); the third
    strike makes the server flag the attempt for an automatic submit.
    """
    from academics.models import CBTViolation
    test = _cbt_store_get(session_key)
    if not test:
        return api.create_response(request, {'detail': 'This test session has expired.'}, status=404)
    data = _json_payload(request) or {}
    vtype = str(data.get('violation_type') or '').strip()
    valid_types = {code for code, _ in CBTViolation.VIOLATION_TYPES}
    if vtype not in valid_types:
        return api.create_response(request, {'detail': 'Unknown violation type'}, status=400)
    attempt_id = str(data.get('attempt_id') or session_key).strip() or session_key
    prior_count = CBTViolation.objects.filter(attempt_id=attempt_id).count()
    new_count = prior_count + 1
    will_trigger_submit = new_count >= 3
    metadata = data.get('metadata') if isinstance(data.get('metadata'), dict) else {}
    CBTViolation.objects.create(
        attempt_id=attempt_id,
        user=_cbt_detect_user(request),
        course_id=test.get('course_id'),
        violation_type=vtype,
        metadata=metadata,
        triggered_submit=will_trigger_submit,
    )
    return {
        'ok': True,
        'total': new_count,
        'should_submit': will_trigger_submit,
        'remaining': max(0, 3 - new_count),
    }


@api.post('/cbt/{session_key}/submit', response=dict, auth=None)
def cbt_public_submit(request, session_key: str):
    from django.utils import timezone as dj_timezone
    from academics.cbt_views import (
        _canned_report, _cbt_allow_retake, _cbt_enabled,
        _cbt_show_answers, _grade_test, _increment_question_stats, _test_is_expired,
        _test_seconds_elapsed,
    )
    if not _cbt_enabled():
        return api.create_response(request, {'detail': 'CBT is currently disabled.'}, status=403)
    test = _cbt_store_get(session_key)
    if not test:
        return api.create_response(request, {'detail': 'This test session has expired. Please start again.'}, status=404)
    if not test.get('started_at'):
        return api.create_response(request, {'detail': 'Begin the test before submitting.'}, status=409)
    data = _json_payload(request) or {}
    answers = dict(test.get('answers') or {})
    # After the time limit and its short grace period, only answers that were
    # already saved count. Anything sent now is ignored.
    late = _test_is_expired(test)
    if not late:
        answers.update(_cbt_clean_answers(test, data.get('answers')))
    valid_ids = [int(q) for q in test.get('question_ids') or []]
    flagged_ids = []
    if isinstance(data.get('flagged'), list):
        flagged_ids = [int(f) for f in data['flagged'] if str(f).isdigit() and int(f) in set(valid_ids)]
    result_core = _grade_test(test, answers)
    questions = {q.id: q for q in QuestionBank.objects.filter(id__in=valid_ids)}
    _increment_question_stats(valid_ids, answers, questions)
    course = CBTCourse.objects.filter(id=test.get('course_id')).first()
    show_answers = _cbt_show_answers()
    review = []
    if show_answers:
        flagged_set = set(flagged_ids)
        for qid in valid_ids:
            q = questions.get(qid)
            if not q:
                continue
            your = answers.get(str(qid))
            review.append({
                'id': q.id, 'text': q.question_text,
                'options': {'a': q.option_a, 'b': q.option_b, 'c': q.option_c, 'd': q.option_d},
                'difficulty': q.difficulty, 'topic': q.topic,
                'your_answer': your, 'correct_option': q.correct_option,
                'is_correct': your == q.correct_option,
                'explanation': q.explanation or '', 'flagged': q.id in flagged_set,
            })
    result = {
        'course_id': test.get('course_id'),
        'course_name': course.name if course else '—',
        'course_slug': course.slug if course else '',
        'difficulty': test.get('difficulty', 'mixed'),
        'score': result_core['score'], 'total': result_core['total'],
        'percentage': result_core['percentage'], 'band': result_core['band'],
        'per_difficulty': result_core['per_difficulty'],
        'per_topic': result_core['per_topic'],
        'flagged_ids': flagged_ids,
        'time_taken_seconds': _test_seconds_elapsed(test),
        'time_limit_seconds': int(test.get('time_limit_seconds') or 0),
        'expired': late,
        'submitted_at': dj_timezone.now().isoformat(),
        'show_answers': show_answers, 'allow_retake': _cbt_allow_retake(),
        'review': review,
    }
    result['report'] = _canned_report({
        'band': result['band'],
        'student_name': test.get('student_name', ''),
    })
    try:
        from academics.models import CBTAttempt
        user = _cbt_detect_user(request)
        CBTAttempt.objects.create(
            user=user if (user is not None and getattr(user, 'is_authenticated', False)) else None,
            student_email=(test.get('student_email') or '')[:254],
            student_name=(test.get('student_name') or '')[:200],
            course=course, course_name=(course.name if course else '')[:200],
            score=result['score'], total=result['total'],
            percentage=result['percentage'], difficulty=result['difficulty'],
        )
    except Exception:
        import logging
        logging.getLogger(__name__).exception('Public CBT attempt save failed')
    if test.get('hosted_test_id'):
        _live_attempt_update(
            session_key, status='submitted', score=result['score'], total=result['total'],
            percentage=result['percentage'], submitted_at=dj_timezone.now())
    _cbt_store_del(session_key)
    result_key = _cbt_store_new(result, 1800)
    return {**result, 'result_key': result_key}


# ---------------------------------------------------------------------------
# Tutor CBT studio + hosted live tests (adapted from EE-Hub's cbt app)
#
# Ownership tiers: superadmin / staff with academics.view_questionbank see
# and manage everything. A course tutor (Tutor row whose email matches the
# user, linked via Course → CBTCourse.course, with normalised name/slug as
# a fallback) manages only their own courses' questions and only hosted
# tests they created. Nobody can touch another tutor's course.
# ---------------------------------------------------------------------------
def _norm_reg_api(value):
    return ''.join(str(value or '').split()).upper()


def _norm_course_key(value):
    import re as _re
    return _re.sub(r'[^a-z0-9]', '', str(value or '').lower())


def _tutor_cbt_course_ids(user):
    if _can_cbt_admin(user):
        return list(CBTCourse.objects.values_list('id', flat=True))
    if not getattr(user, 'is_authenticated', False):
        return []
    from academics.result_access import email_is_theirs
    if not email_is_theirs(user):
        return []  # an unconfirmed address proves nothing about who this is
    from academics.models import Course, Tutor
    general_ids = list(
        Tutor.objects.filter(email__iexact=user.email)
        .values_list('courses__id', flat=True).distinct())
    if not general_ids:
        return []
    keys = set()
    for c in Course.objects.filter(id__in=general_ids):
        keys.add(_norm_course_key(c.name))
        keys.add(_norm_course_key(c.slug))
    ids = []
    for c in CBTCourse.objects.select_related('course').all():
        if c.course_id in general_ids or _norm_course_key(c.name) in keys or _norm_course_key(c.slug) in keys:
            ids.append(c.id)
    return ids


def _can_manage_cbt_course(user, course):
    return bool(course) and course.id in _tutor_cbt_course_ids(user)


def _manageable_cbt_course(user, course_id):
    course = CBTCourse.objects.filter(pk=course_id).first()
    if course is not None and _can_manage_cbt_course(user, course):
        return course
    return None


def _get_manageable_hosted(user, hosted_id):
    from academics.models import HostedCBTTest
    hosted = HostedCBTTest.objects.select_related('course').filter(pk=hosted_id).first()
    if hosted is None:
        return None
    if _can_cbt_admin(user):
        return hosted
    if hosted.created_by_id == user.id and _can_manage_cbt_course(user, hosted.course):
        return hosted
    return None


def _hosted_test_row(t):
    attempts = t.live_attempts.all()
    return {
        'id': t.pk, 'title': t.title, 'access_code': t.access_code,
        'course_id': t.course_id, 'course_name': t.course.name,
        'course_slug': t.course.slug, 'difficulty': t.difficulty,
        'topic': t.topic, 'num_questions': t.num_questions,
        'duration_minutes': t.duration_minutes, 'instructions': t.instructions,
        'status': t.status,
        'opens_at': _dt(t.opens_at) if hasattr(t, 'opens_at') else None,
        'closes_at': _dt(t.closes_at) if hasattr(t, 'closes_at') else None,
        'eligible_count': t.eligibility.count(),
        'live_count': attempts.filter(status='in_progress').count(),
        'done_count': attempts.exclude(status='in_progress').count(),
        'created_by': t.created_by.get_full_name() if t.created_by_id else '',
        'created_at': _dt(t.created_at),
    }


def _read_table_rows(upload):
    """Excel (.xlsx/.xlsm) or CSV upload -> list of dict rows (header-keyed)."""
    import csv as _csv
    import io as _io
    name = (getattr(upload, 'name', '') or '').lower()
    if name.endswith('.csv'):
        text = upload.read().decode('utf-8-sig', errors='replace')
        return list(_csv.DictReader(_io.StringIO(text)))
    if name.endswith(('.xlsx', '.xlsm')):
        import openpyxl
        wb = openpyxl.load_workbook(upload, read_only=True, data_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            return []
        headers = [str(h or '') for h in rows[0]]
        return [dict(zip(headers, r)) for r in rows[1:]]
    raise ValueError('Upload an Excel (.xlsx) or CSV file.')


def _header_key(h):
    import re as _re
    return _re.sub(r'[^a-z]', '', str(h or '').lower())


def _s_cell(v):
    if v is None:
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


@api.get('/tutor/cbt/courses', response=dict, auth=AUTH)
def tutor_cbt_courses(request):
    """CBT courses this user may manage (own tutor courses, or all for admins)."""
    ids = _tutor_cbt_course_ids(request.user)
    from django.db.models import Count as DjCount
    from academics.models import QuestionBank as _QB
    rows, totals, active, topics = [], {}, {}, {}
    # One pass over the bank instead of four queries per course.
    for cid, topic, is_active, n in (
            _QB.objects.filter(course_id__in=ids).order_by('course_id', 'topic')
            .values_list('course_id', 'topic', 'is_active').annotate(DjCount('id'))):
        totals[cid] = totals.get(cid, 0) + n
        if is_active:
            active[cid] = active.get(cid, 0) + n
            if topic:
                topics.setdefault(cid, []).append(topic)
    for c in (CBTCourse.objects.filter(id__in=ids).select_related('course')
              .annotate(hosted_n=DjCount('hosted_tests')).order_by('order', 'name')):
        general = c.course
        rows.append({
            'id': c.pk, 'name': c.name, 'slug': c.slug, 'icon': c.icon or '📘',
            'description': c.description or '',
            'general_course': general.name if general else '',
            'general_course_id': general.id if general else None,
            'questions': active.get(c.pk, 0),
            'questions_total': totals.get(c.pk, 0),
            'hosted_count': c.hosted_n,
            'topics': topics.get(c.pk, [])[:40],
        })
    return {'results': rows, 'is_admin': _can_cbt_admin(request.user)}


@api.get('/tutor/cbt/questions', response=dict, auth=AUTH)
def tutor_cbt_questions(request, course: int = 0, q: str = '', difficulty: str = ''):
    cbt_course = _manageable_cbt_course(request.user, course)
    if cbt_course is None:
        return api.create_response(request, {'detail': 'You do not teach this course (or it does not exist).'}, status=403)
    from academics.models import QuestionBank as _QB
    qs = _QB.objects.filter(course=cbt_course).order_by('-updated_at')
    if difficulty in ('easy', 'medium', 'hard'):
        qs = qs.filter(difficulty=difficulty)
    q = (q or '').strip()
    if q:
        qs = qs.filter(Q(question_text__icontains=q) | Q(topic__icontains=q))
    rows = [{
        'id': x.pk, 'text': x.question_text[:220], 'topic': x.topic,
        'difficulty': x.difficulty, 'is_active': x.is_active, 'source': x.source,
        'attempts': x.times_answered, 'correct_pct': x.correct_rate,
        'correct_option': x.correct_option,
    } for x in qs[:200]]
    return {'results': rows}


@api.post('/tutor/cbt/question/{question_id}/toggle', response=dict, auth=AUTH)
def tutor_cbt_question_toggle(request, question_id: int):
    from academics.models import QuestionBank as _QB
    question = _QB.objects.select_related('course').filter(pk=question_id).first()
    if question is None or not _can_manage_cbt_course(request.user, question.course):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    data = _json_payload(request) or {}
    question.is_active = bool(data.get('is_active', not question.is_active))
    question.save(update_fields=['is_active'])
    return {'saved': True, 'id': question.pk, 'is_active': question.is_active}


@api.get('/tutor/cbt/questions/export', response=dict, auth=AUTH)
def tutor_cbt_questions_export(request, course: int = 0):
    cbt_course = _manageable_cbt_course(request.user, course)
    if cbt_course is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from academics.models import QuestionBank as _QB
    rows = [{
        'question': x.question_text, 'option_a': x.option_a, 'option_b': x.option_b,
        'option_c': x.option_c, 'option_d': x.option_d,
        'correct': x.correct_option.upper(), 'difficulty': x.difficulty,
        'topic': x.topic, 'explanation': x.explanation or '',
        'is_active': x.is_active,
    } for x in _QB.objects.filter(course=cbt_course).order_by('id')]
    return {'rows': rows, 'course': cbt_course.name}


@api.get('/tutor/cbt/import-template', response=dict, auth=AUTH)
def tutor_cbt_import_template(request):
    """Styled .xlsx template (base64) tutors fill in and upload back."""
    import base64 as _b64
    import io as _io
    import openpyxl
    from openpyxl.styles import Font, PatternFill
    from openpyxl.utils import get_column_letter

    columns = ['Question', 'Option A', 'Option B', 'Option C', 'Option D',
               'Correct', 'Difficulty', 'Topic', 'Explanation']
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Questions'
    ws.append(columns)
    for i, _ in enumerate(columns, start=1):
        cell = ws.cell(row=1, column=i)
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = PatternFill('solid', fgColor='1F6B3E')
        ws.column_dimensions[get_column_letter(i)].width = 42 if columns[i - 1] == 'Question' else 16
    ws.append(['Which loss in a transformer depends mainly on the load current?',
               'Copper loss', 'Hysteresis loss', 'Eddy-current loss', 'Dielectric loss',
               'A', 'easy', 'Transformers', 'Copper (I2R) loss rises with load.'])
    ws.append(['Water boils at 100°C at standard atmospheric pressure.',
               'True', 'False', '', '', 'A', 'easy', 'General', ''])
    notes = wb.create_sheet('How to fill')
    for line in [
        'One question per row. Delete the example rows before you upload.',
        'Correct: the letter of the right option (A, B, C or D) — or type the full option text.',
        'Difficulty: easy, medium or hard (blank = medium).',
        'Option C and D may be left blank for two-option questions.',
        'Explanation is optional and shown to students after the test (if reviews are on).',
        'Upload the file back on the Tutor CBT page — you will see a preview before anything is saved.',
    ]:
        notes.append([line])
    notes.column_dimensions['A'].width = 110
    buf = _io.BytesIO()
    wb.save(buf)
    return {
        'filename': 'namets-cbt-questions-template.xlsx',
        'content_base64': _b64.b64encode(buf.getvalue()).decode('ascii'),
    }


def _parse_question_rows(raw_rows, existing_texts):
    """Validate import rows against NAMETS MCQ standard. Returns preview rows."""
    out = []
    seen = set()
    for n, raw in enumerate(raw_rows, start=2):
        r = {_header_key(k): v for k, v in (raw or {}).items()}
        question = _s_cell(r.get('question') or r.get('questiontext') or r.get('text'))
        options = [_s_cell(r.get(f'option{c}')) for c in 'abcd']
        correct_raw = _s_cell(r.get('correct') or r.get('answer') or r.get('correctoption'))
        difficulty = (_s_cell(r.get('difficulty')).lower() or 'medium')
        topic = _s_cell(r.get('topic'))[:120]
        explanation = _s_cell(r.get('explanation'))
        errors = []
        if not question:
            errors.append('The question is empty.')
        filled = [o for o in options if o]
        if len(filled) < 2:
            errors.append('Give at least two options.')
        if len(set(o.lower() for o in filled)) != len(filled):
            errors.append('Options must be different from each other.')
        letter = ''
        m = __import__('re').match(r'^([A-Da-d])\b', correct_raw) if correct_raw else None
        if m:
            letter = m.group(1).lower()
        elif correct_raw:
            for i, o in enumerate(options):
                if o and o.lower() == correct_raw.lower():
                    letter = 'abcd'[i]
                    break
        if not letter:
            errors.append('Say which option is right (Correct = A, B, C or D).')
        elif filled and 'abcd'.index(letter) >= len([o for o in options if o]) and not options['abcd'.index(letter)]:
            errors.append('Correct refers to an empty option.')
        if difficulty not in ('easy', 'medium', 'hard'):
            errors.append(f"Difficulty must be easy, medium or hard (got '{difficulty}').")
            difficulty = 'medium'
        norm_q = ' '.join(question.lower().split())
        if norm_q and norm_q in seen:
            errors.append('Duplicate question in this file.')
        seen.add(norm_q)
        if norm_q and norm_q in existing_texts:
            errors.append('Already in this course bank.')
        out.append({
            'line': n, 'question': question[:400], 'options': options,
            'correct': letter, 'difficulty': difficulty, 'topic': topic,
            'explanation': explanation[:2000], 'errors': errors, 'valid': not errors,
        })
    return out


@api.post('/tutor/cbt/import/preview', response=dict, auth=AUTH)
def tutor_cbt_import_preview(request):
    try:
        course_id = int(request.POST.get('course_id') or 0)
    except (TypeError, ValueError):
        course_id = 0
    cbt_course = _manageable_cbt_course(request.user, course_id)
    if cbt_course is None:
        return api.create_response(request, {'detail': 'You do not teach this course (or it does not exist).'}, status=403)
    uploaded = request.FILES.get('file')
    if uploaded is None:
        return api.create_response(request, {'detail': 'Choose an Excel or CSV file first.'}, status=400)
    if uploaded.size > 8 * 1024 * 1024:
        return api.create_response(request, {'detail': 'The file is larger than 8 MB.'}, status=400)
    try:
        raw_rows = _read_table_rows(uploaded)
    except Exception as exc:
        return api.create_response(request, {'detail': f'That file could not be read: {exc}'}, status=400)
    if len(raw_rows) > 1000:
        return api.create_response(request, {'detail': 'Please split files larger than 1,000 questions.'}, status=400)
    from academics.models import QuestionBank as _QB
    existing = {' '.join(t.lower().split()) for t in
                _QB.objects.filter(course=cbt_course).values_list('question_text', flat=True)}
    parsed = _parse_question_rows(raw_rows, existing)
    valid = [r for r in parsed if r['valid']]
    key = _cbt_store_new({
        'kind': 'tutor-import', 'course_id': cbt_course.id, 'user_id': request.user.id,
        'rows': valid,
    }, 1800)
    return {
        'preview_key': key,
        'rows': parsed,
        'summary': {
            'total': len(parsed), 'valid': len(valid),
            'invalid': len(parsed) - len(valid),
        },
        'course': cbt_course.name,
    }


@api.post('/tutor/cbt/import/confirm', response=dict, auth=AUTH)
def tutor_cbt_import_confirm(request):
    from academics.models import QuestionBank as _QB
    data = _json_payload(request) or {}
    key = str(data.get('preview_key') or '')
    payload = _cbt_store_get(key)
    if not payload or payload.get('kind') != 'tutor-import':
        return api.create_response(request, {'detail': 'This preview has expired — upload the file again.'}, status=404)
    if payload.get('user_id') != request.user.id and not _can_cbt_admin(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    cbt_course = _manageable_cbt_course(request.user, int(payload.get('course_id') or 0))
    if cbt_course is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    created = 0
    for r in payload.get('rows') or []:
        opts = (r.get('options') or []) + ['', '', '', '']
        _QB.objects.create(
            course=cbt_course, question_text=r['question'],
            option_a=opts[0][:500], option_b=opts[1][:500],
            option_c=opts[2][:500], option_d=opts[3][:500],
            correct_option=r['correct'], difficulty=r['difficulty'],
            topic=r.get('topic') or '', explanation=r.get('explanation') or '',
            source='excel', is_active=True, created_by=request.user)
        created += 1
    _cbt_store_del(key)
    return {'saved': True, 'created': created, 'course': cbt_course.name}


def _new_access_code():
    import secrets as _secrets
    from academics.models import HostedCBTTest as _H
    alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    for _ in range(20):
        code = ''.join(_secrets.choice(alphabet) for _ in range(6))
        if not _H.objects.filter(access_code=code).exists():
            return code
    return ''.join(_secrets.choice(alphabet) for _ in range(10))


def _parse_dt(value):
    from django.utils import timezone as _dj_tz
    from django.utils.dateparse import parse_datetime
    if not value:
        return None
    parsed = parse_datetime(str(value).replace('Z', '+00:00'))
    if parsed is None:
        return None
    if _dj_tz.is_naive(parsed):
        parsed = _dj_tz.make_aware(parsed)
    return parsed


@api.post('/tutor/cbt/hosted', response=dict, auth=AUTH)
def tutor_cbt_hosted_create(request):
    from academics.models import HostedCBTTest as _H
    data = _json_payload(request) or {}
    try:
        course_id = int(data.get('course_id') or 0)
    except (TypeError, ValueError):
        course_id = 0
    cbt_course = _manageable_cbt_course(request.user, course_id)
    if cbt_course is None:
        return api.create_response(request, {'detail': 'You do not teach this course (or it does not exist).'}, status=403)
    title = str(data.get('title') or '').strip()
    if not title:
        return api.create_response(request, {'detail': 'Give the test a title.'}, status=400)
    difficulty = str(data.get('difficulty') or 'mixed').strip().lower()
    if difficulty not in ('easy', 'medium', 'hard', 'mixed'):
        difficulty = 'mixed'
    try:
        num_questions = max(1, min(100, int(data.get('num_questions') or 10)))
    except (TypeError, ValueError):
        num_questions = 10
    duration = data.get('duration_minutes')
    try:
        duration = max(1, min(600, int(duration))) if duration not in (None, '') else None
    except (TypeError, ValueError):
        duration = None
    hosted = _H.objects.create(
        title=title[:200], course=cbt_course, created_by=request.user,
        difficulty=difficulty, topic=str(data.get('topic') or '')[:120],
        num_questions=num_questions, duration_minutes=duration,
        instructions=str(data.get('instructions') or ''),
        access_code=_new_access_code(), status=_H.STATUS_DRAFT,
        opens_at=_parse_dt(data.get('opens_at')), closes_at=_parse_dt(data.get('closes_at')))
    return {'saved': True, 'test': _hosted_test_row(hosted)}


@api.get('/tutor/cbt/hosted', response=dict, auth=AUTH)
def tutor_cbt_hosted_list(request):
    from academics.models import HostedCBTTest as _H
    if _can_cbt_admin(request.user):
        qs = _H.objects.all()
    else:
        qs = _H.objects.filter(created_by=request.user)
    return {'results': [_hosted_test_row(t) for t in qs.order_by('-created_at')[:60]]}


@api.post('/tutor/cbt/hosted/{hosted_id}/status', response=dict, auth=AUTH)
def tutor_cbt_hosted_status(request, hosted_id: int):
    from academics.models import HostedCBTTest as _H
    hosted = _get_manageable_hosted(request.user, hosted_id)
    if hosted is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    data = _json_payload(request) or {}
    status = str(data.get('status') or '').strip().lower()
    if status not in (_H.STATUS_DRAFT, _H.STATUS_LIVE, _H.STATUS_CLOSED):
        return api.create_response(request, {'detail': 'Status must be draft, live or closed.'}, status=400)
    if status == _H.STATUS_LIVE:
        available = hosted.course.questions.filter(is_active=True)
        if hosted.difficulty in ('easy', 'medium', 'hard'):
            available = available.filter(difficulty=hosted.difficulty)
        if hosted.topic:
            available = available.filter(topic__iexact=hosted.topic)
        if not available.exists():
            return api.create_response(
                request, {'detail': 'No active questions match this test yet — add or import questions first.'}, status=400)
    hosted.status = status
    hosted.save(update_fields=['status', 'updated_at'])
    return {'saved': True, 'test': _hosted_test_row(hosted)}


@api.get('/tutor/cbt/hosted/{hosted_id}/eligibility', response=dict, auth=AUTH)
def tutor_cbt_eligibility_list(request, hosted_id: int):
    hosted = _get_manageable_hosted(request.user, hosted_id)
    if hosted is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    rows = [{
        'id': e.pk, 'reg_number': e.reg_number, 'full_name': e.full_name,
        'email': e.email, 'school': e.school, 'extra_minutes': e.extra_minutes,
        'source': e.source,
    } for e in hosted.eligibility.all()]
    return {'results': rows}


@api.post('/tutor/cbt/hosted/{hosted_id}/eligibility/import', response=dict, auth=AUTH)
def tutor_cbt_eligibility_import(request, hosted_id: int):
    from academics.models import CBTEligibility as _E
    hosted = _get_manageable_hosted(request.user, hosted_id)
    if hosted is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    uploaded = request.FILES.get('file')
    if uploaded is None:
        return api.create_response(request, {'detail': 'Choose an Excel or CSV file first.'}, status=400)
    if uploaded.size > 8 * 1024 * 1024:
        return api.create_response(request, {'detail': 'The file is larger than 8 MB.'}, status=400)
    try:
        raw_rows = _read_table_rows(uploaded)
    except Exception as exc:
        return api.create_response(request, {'detail': f'That file could not be read: {exc}'}, status=400)
    from accounts.models import User as _User
    known_regs = {_norm_reg_api(r) for r in
                  _User.objects.exclude(matric_number='').values_list('matric_number', flat=True)}
    seen_reg, unknown, added, skipped = set(), [], 0, 0
    for raw in raw_rows[:5000]:
        r = {_header_key(k): v for k, v in (raw or {}).items()}
        reg = _norm_reg_api(r.get('regnumber') or r.get('regno') or r.get('registrationnumber')
                            or r.get('matricno') or r.get('matricnumber') or r.get('reg'))
        if not reg or reg in seen_reg:
            skipped += bool(reg)
            continue
        seen_reg.add(reg)
        try:
            extra = max(0, min(240, int(float(r.get('extraminutes') or r.get('extratime') or 0))))
        except (TypeError, ValueError):
            extra = 0
        if reg not in known_regs:
            unknown.append(reg)
        _obj, made = _E.objects.update_or_create(
            test=hosted, reg_number=reg,
            defaults={
                'full_name': _s_cell(r.get('name') or r.get('fullname') or r.get('studentname'))[:200],
                'email': _s_cell(r.get('email'))[:254],
                'school': _s_cell(r.get('school') or r.get('department') or r.get('faculty'))[:160],
                'extra_minutes': extra, 'source': _E.SOURCE_UPLOAD,
            })
        added += int(made)
    return {
        'saved': True, 'rows': len(seen_reg), 'added': added, 'skipped': skipped,
        'unknown': unknown[:10], 'unknown_count': len(unknown),
        'eligible_count': hosted.eligibility.count(),
    }


@api.post('/tutor/cbt/hosted/{hosted_id}/eligibility/enrolled', response=dict, auth=AUTH)
def tutor_cbt_eligibility_enrolled(request, hosted_id: int):
    from academics.models import CBTEligibility as _E, TutorialEnrollment
    hosted = _get_manageable_hosted(request.user, hosted_id)
    if hosted is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    general = hosted.course.course
    if general is None:
        return api.create_response(
            request, {'detail': 'Link this CBT course to a general course first (ask an admin), then pull the enrolled list.'},
            status=400)
    added = skipped = 0
    enrollments = (TutorialEnrollment.objects.filter(course=general, status='enrolled')
                   .select_related('user', 'user__department'))
    for en in enrollments:
        reg = _norm_reg_api(getattr(en.user, 'matric_number', ''))
        if not reg:
            skipped += 1
            continue
        _obj, made = _E.objects.update_or_create(
            test=hosted, reg_number=reg,
            defaults={
                'full_name': en.user.get_full_name() or en.user.email,
                'email': en.user.email or '',
                'school': en.user.department.name if en.user.department_id else '',
                'source': _E.SOURCE_ENROLLMENT,
            })
        added += int(made)
    return {'saved': True, 'added': added, 'skipped_no_reg': skipped,
            'eligible_count': hosted.eligibility.count(), 'course': general.name}


@api.post('/tutor/cbt/hosted/{hosted_id}/eligibility/manual', response=dict, auth=AUTH)
def tutor_cbt_eligibility_manual(request, hosted_id: int):
    from academics.models import CBTEligibility as _E
    hosted = _get_manageable_hosted(request.user, hosted_id)
    if hosted is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    data = _json_payload(request) or {}
    reg = _norm_reg_api(data.get('reg_number'))
    if not reg:
        return api.create_response(request, {'detail': 'Type a registration number.'}, status=400)
    _E.objects.update_or_create(
        test=hosted, reg_number=reg,
        defaults={
            'full_name': str(data.get('full_name') or '')[:200],
            'email': str(data.get('email') or '')[:254],
            'school': str(data.get('school') or '')[:160],
            'extra_minutes': max(0, min(240, int(data.get('extra_minutes') or 0))),
            'source': _E.SOURCE_MANUAL,
        })
    return {'saved': True, 'eligible_count': hosted.eligibility.count()}


@api.post('/tutor/cbt/hosted/{hosted_id}/eligibility/remove', response=dict, auth=AUTH)
def tutor_cbt_eligibility_remove(request, hosted_id: int):
    from academics.models import CBTEligibility as _E
    hosted = _get_manageable_hosted(request.user, hosted_id)
    if hosted is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    data = _json_payload(request) or {}
    _E.objects.filter(test=hosted, pk=data.get('id')).delete()
    return {'saved': True, 'eligible_count': hosted.eligibility.count()}


@api.get('/tutor/cbt/hosted/{hosted_id}/monitor', response=dict, auth=AUTH)
def tutor_cbt_monitor(request, hosted_id: int):
    from django.utils import timezone as _dj_tz
    from academics.models import CBTLiveAttempt as _LA
    hosted = _get_manageable_hosted(request.user, hosted_id)
    if hosted is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    now = _dj_tz.now()
    attempts = {a.eligibility_id or a.reg_number: a for a in hosted.live_attempts.all()}
    attempts_by_reg = {a.reg_number: a for a in hosted.live_attempts.all() if a.reg_number}
    rows = []

    def _row(reg, name, email, school, eligibility_id, attempt):
        if attempt is None:
            status = 'not_started'
        elif attempt.status == 'in_progress':
            status = 'live'
        else:
            status = 'done'
        stale = bool(attempt and attempt.status == 'in_progress' and attempt.last_seen_at
                     and (now - attempt.last_seen_at).total_seconds() > 45)
        return {
            'reg_number': reg,
            'eligibility_id': eligibility_id or 0,
            'name': name, 'email': email, 'school': school,
            'status': status, 'stale': stale,
            'attempt_id': attempt.pk if attempt else None,
            'answered': attempt.answered_count if attempt else 0,
            'total': attempt.total_questions if attempt and attempt.total_questions else hosted.num_questions,
            'current_question': attempt.current_question if attempt else 0,
            'tab_switches': attempt.tab_switches if attempt else 0,
            'score': attempt.score if attempt else None,
            'total_score': attempt.total if attempt else None,
            'percentage': attempt.percentage if attempt else None,
            'started_at': _dt(attempt.started_at) if attempt and attempt.started_at else None,
            'last_seen_at': _dt(attempt.last_seen_at) if attempt and attempt.last_seen_at else None,
            'submitted_at': _dt(attempt.submitted_at) if attempt and attempt.submitted_at else None,
        }

    eligibility = list(hosted.eligibility.all())
    listed_keys = set()
    for e in eligibility:
        listed_keys.add(e.pk)
        listed_keys.add(e.reg_number)
        attempt = attempts.get(e.pk) or attempts_by_reg.get(e.reg_number)
        rows.append(_row(e.reg_number, e.full_name or 'No name yet', e.email, e.school, e.pk, attempt))
    for a in hosted.live_attempts.all():
        if a.eligibility_id in listed_keys or a.reg_number in listed_keys:
            continue
        listed_keys.add(a.reg_number or a.pk)
        rows.append(_row(a.reg_number, a.student_name or a.student_email or 'Student',
                         a.student_email, a.school, a.eligibility_id, a))
    rows.sort(key=lambda r: ({'live': 0, 'done': 1, 'not_started': 2}.get(r['status'], 3),
                             -r['tab_switches'], r['reg_number']))
    done = [r for r in rows if r['status'] == 'done' and r['percentage'] is not None]
    counts = {
        'all': len(rows),
        'live': sum(1 for r in rows if r['status'] == 'live'),
        'done': sum(1 for r in rows if r['status'] == 'done'),
        'flagged': sum(1 for r in rows if r['tab_switches'] > 0),
        'not_started': sum(1 for r in rows if r['status'] == 'not_started'),
        'avg_done': round(sum(r['percentage'] for r in done) / len(done), 1) if done else None,
    }
    from academics.cbt_views import _cbt_tab_switch_threshold
    return {
        'test': _hosted_test_row(hosted),
        'counts': counts, 'rows': rows,
        'tab_warning_threshold': _cbt_tab_switch_threshold(),
        'now': _dt(now),
    }


@api.post('/tutor/cbt/hosted/{hosted_id}/attempt/{attempt_id}/force-submit', response=dict, auth=AUTH)
def tutor_cbt_force_submit(request, hosted_id: int, attempt_id: int):
    from django.utils import timezone as _dj_tz
    from academics.cbt_views import _grade_test, _increment_question_stats
    from academics.models import CBTAttempt as _CA, CBTLiveAttempt as _LA
    hosted = _get_manageable_hosted(request.user, hosted_id)
    if hosted is None:
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    attempt = _LA.objects.filter(pk=attempt_id, test=hosted).first()
    if attempt is None:
        return api.create_response(request, {'detail': 'Attempt not found.'}, status=404)
    if attempt.status != 'in_progress':
        return api.create_response(request, {'detail': 'This attempt is already finished.'}, status=400)
    test = _cbt_store_get(attempt.session_key)
    if test:
        answers = dict(test.get('answers') or {})
        valid_ids = [int(q) for q in test.get('question_ids') or []]
        core = _grade_test(test, answers)
        questions = {q.id: q for q in QuestionBank.objects.filter(id__in=valid_ids)}
        _increment_question_stats(valid_ids, answers, questions)
        course = CBTCourse.objects.filter(id=test.get('course_id')).first()
        try:
            _CA.objects.create(
                user=attempt.user, student_email=(test.get('student_email') or '')[:254],
                student_name=(test.get('student_name') or '')[:200], course=course,
                course_name=(course.name if course else '')[:200],
                score=core['score'], total=core['total'], percentage=core['percentage'],
                difficulty=test.get('difficulty', 'mixed'))
        except Exception:
            pass
        attempt.score, attempt.total, attempt.percentage = core['score'], core['total'], core['percentage']
        _cbt_store_del(attempt.session_key)
    attempt.status = 'forced'
    attempt.submitted_at = _dj_tz.now()
    attempt.save(update_fields=['status', 'submitted_at', 'score', 'total', 'percentage', 'updated_at'])
    return {'saved': True, 'attempt_id': attempt.pk, 'status': attempt.status,
            'score': attempt.score, 'percentage': attempt.percentage}


@api.get('/cbt/hosted/lookup', response=dict, auth=None)
def cbt_hosted_lookup(request, code: str = '', reg: str = ''):
    """Public preview for the join-a-live-test card (no answer data)."""
    from academics.models import HostedCBTTest as _H
    code = (code or '').strip().upper()
    hosted = _H.objects.select_related('course').filter(access_code__iexact=code).first()
    if hosted is None:
        return api.create_response(request, {'detail': 'No live test matches that code.'}, status=404)
    ok, message = hosted.window_allows_start()
    reg_norm = _norm_reg_api(reg)
    eligible = None
    student_name = ''
    student_email = ''
    if hosted.eligibility.exists():
        row = hosted.eligibility.filter(reg_number=reg_norm).first() if reg_norm else None
        eligible = row is not None
        if row:
            student_name, student_email = row.full_name, row.email
    return {
        'found': True, 'open': ok, 'message': message,
        'title': hosted.title, 'access_code': hosted.access_code,
        'status': hosted.status, 'difficulty': hosted.difficulty,
        'num_questions': hosted.num_questions,
        'course': {'id': hosted.course_id, 'name': hosted.course.name,
                   'slug': hosted.course.slug, 'icon': hosted.course.icon or '📘'},
        'opens_at': _dt(hosted.opens_at) if hosted.opens_at else None,
        'closes_at': _dt(hosted.closes_at) if hosted.closes_at else None,
        'eligible': eligible, 'student_name': student_name, 'student_email': student_email,
        'eligible_count': hosted.eligibility.count(),
    }



# ---------------------------------------------------------------------------
# Member hub: everything that concerns the signed-in user
# ---------------------------------------------------------------------------
DASHBOARD_SECTIONS = ('profile', 'subscription', 'notifications',
                      'pinned_events', 'cbt_attempts', 'tutorials',
                      'class_reminders', 'exam_results',
                      'competition_results', 'purchases', 'applications',
                      'questions')


def _dashboard_prefs(u):
    prefs = (u.prefs or {}).get('dashboard', {})
    return {k: bool(prefs.get(k, True)) for k in DASHBOARD_SECTIONS}


LEVELS = ('100', '200', '300', '400', '500', '600', '700')
ACCENT_PRESETS = ('emerald', 'gold', 'sapphire', 'teal', 'violet', 'rose', 'custom')
GOLD_PRESETS = ('gold', 'bronze', 'champagne', 'emerald', 'sapphire', 'rose', 'custom')
UI_DEFAULTS = {'theme': 'auto', 'accent': 'emerald', 'accent_custom': '',
               'gold': 'gold', 'gold_custom': '',
               'density': 'comfortable', 'motion': 'on', 'layout': 'rail'}
UI_CHOICES = {
    'theme': ('auto', 'light', 'dark'),
    'accent': ACCENT_PRESETS,
    'gold': GOLD_PRESETS,
    'density': ('comfortable', 'compact', 'roomy'),
    'motion': ('on', 'off'),
    'layout': ('rail', 'wide', 'compact'),
}
HEX_RE = re.compile(r'^#[0-9a-fA-F]{6}$')


def _clean_hex(value):
    raw = str(value or '').strip()
    if raw and not raw.startswith('#'):
        raw = '#' + raw
    return raw.upper() if HEX_RE.match(raw) else ''


def _ui_prefs(u):
    from core.models import SiteSettings
    st = SiteSettings.objects.first()
    ui = dict(UI_DEFAULTS)
    if st is not None:
        ui['theme'] = getattr(st, 'default_theme', 'auto') or 'auto'
        ui['accent'] = getattr(st, 'default_accent', 'emerald') or 'emerald'
        if ui['accent'] not in ACCENT_PRESETS:
            ui['accent'] = 'emerald'
        ui['accent_custom'] = _clean_hex(getattr(st, 'default_accent_custom', ''))
        ui['gold'] = getattr(st, 'default_gold', 'gold') or 'gold'
        if ui['gold'] not in GOLD_PRESETS:
            ui['gold'] = 'gold'
        ui['gold_custom'] = _clean_hex(getattr(st, 'default_gold_custom', ''))
        density = getattr(st, 'default_density', 'comfortable') or 'comfortable'
        if density in UI_CHOICES['density']:
            ui['density'] = density
        motion = getattr(st, 'default_motion', 'on') or 'on'
        if motion in UI_CHOICES['motion']:
            ui['motion'] = motion
        layout = getattr(st, 'default_layout', 'rail') or 'rail'
        if layout in UI_CHOICES['layout']:
            ui['layout'] = layout
    saved = (getattr(u, 'prefs', None) or {}).get('ui') or {}
    for key, value in saved.items():
        if key in UI_CHOICES and value in UI_CHOICES[key]:
            ui[key] = value
        elif key in ('accent_custom', 'gold_custom'):
            cleaned = _clean_hex(value)
            if cleaned:
                ui[key] = cleaned
    # Custom presets always fall back to a usable default hex so the UI never
    # renders an empty custom palette.
    if ui['accent'] == 'custom' and not ui.get('accent_custom'):
        ui['accent_custom'] = '#166E4E'
    if ui['gold'] == 'custom' and not ui.get('gold_custom'):
        ui['gold_custom'] = '#C8A951'
    return ui
PROFILE_REQUIRED = (
    ('department', 'Department'), ('level', 'Level'), ('gender', 'Gender'),
    ('matric_number', 'Matric number'), ('phone_number', 'Phone number'),
)


def _signature_capabilities(user):
    from accounts import signatures
    roles = signatures.user_office_roles(user)
    active = signatures.active_for(user)
    can_use = bool(roles) or getattr(user, 'kind', '') == 'exco' or bool(
        getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False))
    return {
        'signature_roles': roles,
        'has_active_signature': active is not None,
        'can_use_signature': can_use,
    }


def _can_use_memos(user):
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    if (getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False)
            or getattr(user, 'kind', '') == 'exco'):
        return True
    return user.office_assignments.filter(is_active=True).exists()


def _can_use_signature(user):
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    return _signature_capabilities(user)['can_use_signature']


def _validation_message(exc):
    msgs = getattr(exc, 'messages', None)
    if msgs:
        return msgs[0]
    return str(exc) or 'Invalid input.'


def _profile_dict(u):
    missing = [label for field, label in PROFILE_REQUIRED
               if not getattr(u, field, None)]
    sig_caps = _signature_capabilities(u)
    return {
        'id': u.id, 'email': u.email,
        'first_name': u.first_name, 'middle_name': u.middle_name,
        'last_name': u.last_name,
        'full_name': u.get_full_name(),
        'phone_number': u.phone_number,
        'matric_number': u.matric_number,
        'level': u.level,
        'gender': u.gender or '',
        'address': u.address,
        'department': ({'id': u.department.id, 'name': u.department.name,
                        'code': u.department.code}
                       if u.department_id else None),
        'kind': getattr(u, 'kind', 'student'),
        'is_exco': getattr(u, 'kind', '') == 'exco',
        'is_alumni': bool(getattr(u, 'is_alumni', False)),
        'profile_completion': u.profile_completion_percentage,
        'missing': missing,
        'complete': not missing,
        'can_use_memos': _can_use_memos(u),
        **sig_caps,
    }


@api.get('/profile', response=dict, auth=AUTH)
def get_profile(request):
    from accounts.models import Department
    try:
        from islamcenter import awards as cert_awards
        certificates = cert_awards.owner_certificates(request.user)
    except Exception:
        certificates = {'count': 0, 'published_count': 0, 'total': 0, 'items': []}
    return {
        'profile': _profile_dict(request.user),
        'departments': list(Department.objects.order_by('name')
                            .values('id', 'name', 'code')),
        'levels': list(LEVELS),
        'genders': [{'value': 'male', 'label': 'Male'},
                    {'value': 'female', 'label': 'Female'}],
        'certificates': certificates,
    }


@api.post('/profile', response=dict, auth=AUTH)
def update_profile(request):
    """Update the signed-in user's own profile. Department is a choice only
    (S-15): an unknown id is rejected instead of creating free text."""
    from accounts.models import Department
    u = request.user
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return api.create_response(request, {'error': 'Invalid JSON'}, status=400)

    text_fields = ('first_name', 'middle_name', 'last_name',
                   'phone_number', 'matric_number', 'address')
    if 'matric_number' in payload:
        from academics.result_access import matric_change_problem
        problem = matric_change_problem(u, str(payload['matric_number'] or ''))
        if problem:
            return api.create_response(request, {'error': problem}, status=400)
    for field in text_fields:
        if field in payload:
            setattr(u, field, str(payload[field] or '').strip()[:200])

    if 'phone_number' in payload:
        phone = u.phone_number.replace(' ', '').replace('-', '')
        if phone and (not phone.lstrip('+').isdigit() or not 7 <= len(phone) <= 16):
            return api.create_response(
                request, {'error': 'Enter a valid phone number.'}, status=400)

    if 'level' in payload:
        level = str(payload['level'] or '').strip()
        if level and level not in LEVELS:
            return api.create_response(
                request, {'error': 'Choose a valid level.'}, status=400)
        u.level = level

    if 'gender' in payload:
        gender = str(payload['gender'] or '').strip().lower()
        if gender and gender not in ('male', 'female'):
            return api.create_response(
                request, {'error': 'Choose male or female.'}, status=400)
        u.gender = gender or None

    if 'department_id' in payload or 'department' in payload:
        raw = payload.get('department_id', payload.get('department'))
        if raw in (None, '', 'null'):
            u.department = None
        else:
            try:
                dept_id = int(raw)
            except (TypeError, ValueError):
                return api.create_response(
                    request, {'error': 'Choose a department from the list.'},
                    status=400)
            dept = Department.objects.filter(pk=dept_id).first()
            if dept is None:
                return api.create_response(
                    request, {'error': 'Choose a department from the list.'},
                    status=400)
            u.department = dept

    u.save()
    u.calculate_profile_completion()
    return {'saved': True, 'profile': _profile_dict(u)}


# ---------------------------------------------------------------------------
# Exco profile signature (private PNG bytes in the database)
# ---------------------------------------------------------------------------
def _signature_forbidden(request):
    return api.create_response(
        request,
        {'detail': 'Signatures are available to Exco members and office holders.'},
        status=403)


@api.get('/profile/signature', response=dict, auth=AUTH)
def get_profile_signature(request):
    from accounts import signatures
    if not _can_use_signature(request.user):
        return _signature_forbidden(request)
    state = signatures.signature_state(request.user)
    state['can_use'] = True
    return state


@api.post('/profile/signature/upload', response=dict, auth=AUTH)
def upload_profile_signature(request):
    import base64
    from django.core.exceptions import ValidationError
    from accounts import signatures
    u = request.user
    if not _can_use_signature(u):
        return _signature_forbidden(request)
    content_type = (request.content_type or '').split(';')[0].strip().lower()
    data = None
    source_name = 'signature'
    ink = 'navy'
    if content_type == 'multipart/form-data':
        upload = (request.FILES.get('file') or request.FILES.get('signature')
                  or request.FILES.get('image'))
        if upload is None:
            return api.create_response(
                request, {'detail': 'Choose a signature image to upload.'}, status=400)
        if upload.size > signatures.MAX_SIGNATURE_BYTES:
            return api.create_response(
                request, {'detail': 'The signature image is larger than 8 MB.'}, status=400)
        try:
            data = upload.read()
        except Exception:
            data = None
        source_name = getattr(upload, 'name', '') or 'signature'
        ink = str(request.POST.get('ink') or 'navy').strip().lower()
    else:
        payload = _json_payload(request)
        if not isinstance(payload, dict):
            return api.create_response(
                request, {'detail': 'Invalid JSON body.'}, status=400)
        raw = (payload.get('data_url') or payload.get('data')
               or payload.get('image') or '')
        ink = str(payload.get('ink') or 'navy').strip().lower()
        source_name = str(payload.get('filename') or payload.get('name')
                          or 'signature')[:255]
        text = str(raw or '').strip()
        if text.startswith('data:'):
            text = text.split(',', 1)[-1]
        text = ''.join(text.split())
        if not text:
            return api.create_response(
                request, {'detail': 'Choose a signature image to upload.'}, status=400)
        try:
            data = base64.b64decode(text, validate=True)
        except Exception:
            return api.create_response(
                request, {'detail': 'The signature image could not be read. Try again.'},
                status=400)
    try:
        sig = signatures.save_pending(
            u, data=data or b'', source_kind='upload',
            source_name=source_name, ink=ink)
    except ValidationError as exc:
        return api.create_response(
            request, {'detail': _validation_message(exc)}, status=400)
    _invalidate_member_caches(u)
    return {
        'saved': True,
        'signature': signatures.serialize_signature(sig),
        'state': signatures.signature_state(u),
    }


@api.post('/profile/signature/draw', response=dict, auth=AUTH)
def draw_profile_signature(request):
    from django.core.exceptions import ValidationError
    from accounts import signatures
    u = request.user
    if not _can_use_signature(u):
        return _signature_forbidden(request)
    payload = _json_payload(request)
    if not isinstance(payload, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    data_url = str(payload.get('data_url') or payload.get('data') or '').strip()
    ink = str(payload.get('ink') or 'navy').strip().lower()
    if not data_url:
        return api.create_response(
            request, {'detail': 'Draw your signature before saving.'}, status=400)
    try:
        sig = signatures.save_pending_drawing(u, data_url, ink=ink)
    except ValidationError as exc:
        return api.create_response(
            request, {'detail': _validation_message(exc)}, status=400)
    _invalidate_member_caches(u)
    return {
        'saved': True,
        'signature': signatures.serialize_signature(sig),
        'state': signatures.signature_state(u),
    }


@api.post('/profile/signature/accept', response=dict, auth=AUTH)
def accept_profile_signature(request):
    from django.core.exceptions import ValidationError
    from accounts import signatures
    u = request.user
    if not _can_use_signature(u):
        return _signature_forbidden(request)
    try:
        sig = signatures.accept_pending(u)
    except ValidationError as exc:
        return api.create_response(
            request, {'detail': _validation_message(exc)}, status=400)
    _invalidate_member_caches(u)
    return {
        'saved': True,
        'signature': signatures.serialize_signature(sig),
        'state': signatures.signature_state(u),
    }


@api.post('/profile/signature/discard', response=dict, auth=AUTH)
def discard_profile_signature(request):
    from accounts import signatures
    u = request.user
    if not _can_use_signature(u):
        return _signature_forbidden(request)
    discarded = signatures.discard_pending(u)
    _invalidate_member_caches(u)
    return {
        'saved': True, 'discarded': bool(discarded),
        'state': signatures.signature_state(u),
    }


@api.post('/profile/signature/remove', response=dict, auth=AUTH)
def remove_profile_signature(request):
    from accounts import signatures
    u = request.user
    if not _can_use_signature(u):
        return _signature_forbidden(request)
    removed = signatures.retire_active(u)
    _invalidate_member_caches(u)
    return {
        'saved': True, 'removed': bool(removed),
        'state': signatures.signature_state(u),
    }


@api.get('/settings', response=dict, auth=AUTH)
def get_settings(request):
    from core.models import SiteSettings
    u = request.user
    return {
        'profile': {'email': u.email, 'full_name': u.get_full_name(),
                    'matric_number': getattr(u, 'matric_number', ''),
                    'level': getattr(u, 'level', ''),
                    'department': u.department.name if getattr(u, 'department', None) else ''},
        'prefs': u.prefs or {},
        'ui': _ui_prefs(u),
        'ui_options': UI_CHOICES,
        'dashboard_sections': _dashboard_prefs(u),
        'sections': list(DASHBOARD_SECTIONS),
        # Admin master switch for browser notifications (school vs holiday).
        'notifications_enabled': bool(
            (lambda st: st.browser_notifications_enabled if st else True)(
                SiteSettings.objects.first())),
    }


@api.post('/settings', response=dict, auth=AUTH)
def save_settings(request):
    u = request.user
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        payload = {}
    prefs = dict(u.prefs or {})
    dash = dict(prefs.get('dashboard', {}))
    for key, value in (payload.get('dashboard') or {}).items():
        if key in DASHBOARD_SECTIONS:
            dash[key] = bool(value)
    if dash:
        prefs['dashboard'] = dash
    if isinstance(payload.get('notifications'), dict):
        notes = dict(prefs.get('notifications', {}))
        for key in ('prayer', 'announcements', 'events', 'reminders', 'islam'):
            if key in payload['notifications']:
                notes[key] = bool(payload['notifications'][key])
        prefs['notifications'] = notes
    if isinstance(payload.get('ui'), dict):
        ui = dict(prefs.get('ui', {}))
        for key in UI_CHOICES:
            if key in payload['ui']:
                value = str(payload['ui'][key])
                if value in UI_CHOICES[key]:
                    ui[key] = value
        for key in ('accent_custom', 'gold_custom'):
            if key in payload['ui']:
                cleaned = _clean_hex(payload['ui'][key])
                if cleaned:
                    ui[key] = cleaned
                else:
                    ui.pop(key, None)
        # Never store a custom preset without a colour; fall back to presets.
        if ui.get('accent') == 'custom' and not ui.get('accent_custom'):
            ui['accent'] = 'emerald'
        if ui.get('gold') == 'custom' and not ui.get('gold_custom'):
            ui['gold'] = 'gold'
        prefs['ui'] = ui
    u.prefs = prefs
    u.save(update_fields=['prefs'])
    _invalidate_member_caches(request.user)
    return {'saved': True, 'prefs': prefs, 'ui': _ui_prefs(u),
            'ui_options': UI_CHOICES,
            'dashboard_sections': _dashboard_prefs(u),
            'notifications': prefs.get('notifications', {})}
def _dt(v):
    return v.isoformat() if v else None


def _workspace_mini(u):
    """The small, fast profile that powers the studio shell and its nav."""
    from accounts.models import OfficeAssignment
    from islamcenter import certificates as certs
    offices = (OfficeAssignment.objects.filter(user=u, is_active=True)
               .select_related('office'))
    sig_caps = _signature_capabilities(u)
    return {
        'id': u.id, 'email': u.email, 'full_name': u.get_full_name(),
        'kind': getattr(u, 'kind', 'student'),
        'is_exco': getattr(u, 'kind', '') == 'exco',
        'is_superuser': bool(u.is_superuser),
        'is_staff': bool(u.is_staff),
        'can_assign_offices': _can_assign_offices(u),
        'can_manage_community': _can_manage_community(u),
        'can_manage_islam': _can_manage_islam(u),
        'can_manage_certificates': _can_manage_certificates(u),
        'can_design_certificates': certs.can_design_certificate(u),
        'can_publish_certificates': certs.can_publish_certificates(u),
        'can_access_certificate_studio': certs.can_access_certificate_studio(u),
        'is_ict_officer': certs.is_ict_officer(u),
        'can_manage_settings': _can_manage_site_settings(u),
        'can_manage_memo_policy': _can_manage_memo_policy(u),
        'can_manage_mosque': _can_manage_mosque(u),
        'can_manage_support': _can_manage_support(u),
        'can_manage_tasks': _can_manage_tasks(u),
        'can_use_datahub': _can_use_datahub(u),
        'can_use_memos': _can_use_memos(u),
        **sig_caps,
        'profile_completion': u.profile_completion_percentage,
        'offices': [{'id': a.office_id, 'name': a.office.name,
                     'label': a.display_label} for a in offices],
    }


@api.get('/workspace/profile', response=dict, auth=AUTH)
def workspace_profile(request):
    # The studio shell asks for this on every page load. Auth still runs per
    # request (so a revoked/expired token is rejected immediately); only the
    # profile payload is cached, and office changes delete the key below.
    from django.core.cache import cache
    cache_key = f'namets:workspace:{request.user.pk}'
    cached = cache.get(cache_key)
    if cached is not None:
        return {'profile': cached}
    profile = _workspace_mini(request.user)
    cache.set(cache_key, profile, 45)
    return {'profile': profile}


def _invalidate_member_caches(user):
    """Drop the 45s dashboard/workspace payloads after a self-service change
    (pin, subscription, read receipts, enrolment, preferences) so the next
    dashboard load rebuilds instead of serving the pre-change snapshot."""
    from django.core.cache import cache
    cache.delete(f'namets:dashboard:{user.pk}')
    cache.delete(f'namets:workspace:{user.pk}')


@api.get('/dashboard', response=dict, auth=AUTH)
def member_dashboard(request):
    from django.core.cache import cache
    cache_key = f'namets:dashboard:{request.user.pk}'
    cached = cache.get(cache_key)
    if cached is not None:
        return cached
    payload = _member_dashboard_build(request)
    cache.set(cache_key, payload, 45)
    return payload


def _member_dashboard_build(request):
    from accounts.models import OfficeAssignment
    from academics.models import (CBTAttempt, CompetitionResult,
                                  IslamiyyaRegistration)
    from business.models import Booking, FormPurchase, FreeClaim, ShopOrder
    from communications.models import Subscriber
    from community.models import Answer, MembershipApplication, Question, TutorApplication
    from events.models import EventPin

    u = request.user
    email = (u.email or '').lower()
    matric = getattr(u, 'matric_number', '') or ''

    sub = Subscriber.objects.filter(email__iexact=email).first()
    pins = (EventPin.objects.filter(user=u).select_related('event')
            .order_by('-created_at')[:20])

    attempts = CBTAttempt.objects.filter(is_cleared=False).filter(
        Q(user=u) | Q(student_email__iexact=email)).distinct()[:20]

    from academics.result_access import own_results
    results = (own_results(u).select_related('evaluation__course')
               .order_by('-created_at')[:50])

    full_name = u.get_full_name()
    comp = CompetitionResult.objects.filter(is_active=True)
    if full_name:
        comp = comp.filter(participant_name__icontains=full_name.split()[0])
    else:
        comp = CompetitionResult.objects.none()

    orders = ShopOrder.objects.filter(buyer_email__iexact=email).order_by('-created_at')[:20]
    claims = FreeClaim.objects.filter(claimant_email__iexact=email).order_by('-created_at')[:20]
    bookings = Booking.objects.filter(booker_email__iexact=email).order_by('-created_at')[:20]
    form_buys = FormPurchase.objects.filter(buyer_email__iexact=email).order_by('-created_at')[:20]

    tutor_app = TutorApplication.objects.filter(email__iexact=email).order_by('-id')[:5]
    member_app = MembershipApplication.objects.filter(email__iexact=email).order_by('-id')[:5]
    isl = IslamiyyaRegistration.objects.filter(email__iexact=email).order_by('-id')[:5]

    my_qs = Question.objects.filter(Q(email__iexact=email) if email else Q(pk__in=[])).order_by('-submitted_at')[:20]
    answers = Answer.objects.filter(question__in=my_qs).select_related('question')

    offices = OfficeAssignment.objects.filter(user=u, is_active=True).select_related('office')

    inbox = Notification.objects.filter(recipient=u).order_by('-created_at')[:15]
    unread_notifications = Notification.objects.filter(
        recipient=u, is_read=False).count()

    from academics.models import Session as ClassSession, TutorialEnrollment
    from django.utils import timezone as dj_timezone
    enrollments = TutorialEnrollment.objects.filter(
        user=u, status='enrolled').select_related('course')
    reminders = ClassSession.objects.filter(
        course__in=[e.course for e in enrollments],
        is_active=True, date__gte=dj_timezone.localdate()
    ).select_related('course').order_by('date', 'start_time')[:20]

    return {
        'profile': {
            'id': u.id, 'email': u.email, 'full_name': full_name,
            'kind': getattr(u, 'kind', 'student'),
            'is_exco': getattr(u, 'kind', '') == 'exco',
            'matric_number': matric, 'level': getattr(u, 'level', ''),
            'department': u.department.name if getattr(u, 'department', None) else '',
            'profile_completion': getattr(u, 'profile_completion_percentage', 0),
            'can_assign_offices': _can_assign_offices(u),
            'is_superuser': bool(u.is_superuser),
            'is_staff': bool(u.is_staff),
            'is_tutor': len(_tutor_cbt_course_ids(u)) > 0,
            'tutor_course_count': len(_tutor_cbt_course_ids(u)),
            'can_manage_community': _can_manage_community(u),
            'can_manage_islam': _can_manage_islam(u),
            'can_manage_settings': _can_manage_site_settings(u),
            'can_manage_support': _can_manage_support(u),
            'can_use_datahub': _can_use_datahub(u),
            'email_verified': _is_verified_account(u),
            'permissions': account_permissions(u),
            'missing': [label for field, label in PROFILE_REQUIRED
                        if not getattr(u, field, None)],
            'complete': all(getattr(u, field, None)
                            for field, _ in PROFILE_REQUIRED),
            'offices': [{'id': a.office_id, 'name': a.office.name,
                         'label': a.display_label} for a in offices],
        },
        'notifications': {
            'unread': unread_notifications,
            'items': [{'id': n.id, 'title': n.title, 'message': n.message,
                       'type': n.notification_type, 'is_read': n.is_read,
                       'created_at': _dt(n.created_at),
                       'link': _notification_link(n)} for n in inbox],
        },
        'subscription': (
            {'email': sub.email, 'is_active': sub.is_active,
             'is_verified': sub.is_verified,
             'notify_announcements': sub.notify_announcements,
             'notify_events': sub.notify_events,
             'notify_prayer_changes': sub.notify_prayer_changes}
            if sub else None),
        'pinned_events': [
            {'pin_id': x.id, 'event_id': x.event_id, 'title': x.event.title,
             'slug': x.event.slug, 'start': _dt(x.event.start_datetime),
             'end': _dt(x.event.end_datetime), 'location': x.event.location}
            for x in pins],
        'cbt_attempts': [
            {'id': a.id, 'course': a.course_name, 'score': a.score,
             'total': a.total, 'percentage': a.percentage,
             'taken_at': _dt(a.taken_at)} for a in attempts],
        'exam_results': [
            {'id': r.id, 'course': r.evaluation.course.name,
             'evaluation': r.evaluation.title, 'marks': str(r.marks_obtained),
             'grade': r.grade, 'created_at': _dt(r.created_at)} for r in results],
        'competition_results': [
            {'id': c.id, 'event': c.event_name, 'category': c.category,
             'position': c.position, 'points': str(c.points or '')} for c in comp[:20]],
        'purchases': {
            'shop_orders': [
                {'id': o.id, 'item': o.item.name, 'status': o.status,
                 'total': str(o.total_amount), 'created_at': _dt(o.created_at),
                 'collected_at': _dt(o.collected_at)} for o in orders],
            'free_claims': [
                {'id': o.id, 'item': o.item.name, 'status': o.status,
                 'created_at': _dt(o.created_at)} for o in claims],
            'bookings': [
                {'id': o.id, 'title': o.listing.title, 'status': o.status,
                 'created_at': _dt(o.created_at)} for o in bookings],
            'form_purchases': [
                {'id': o.id, 'form': o.form.title, 'status': o.status,
                 'amount_paid': str(o.amount_paid), 'created_at': _dt(o.created_at)}
                for o in form_buys],
        },
        'applications': {
            'tutor': [{'id': a.id, 'status': 'processed' if a.is_processed else 'pending',
                       'preferred_course': a.preferred_course} for a in tutor_app],
            'membership': [{'id': a.id, 'status': 'processed' if a.is_processed else 'pending'} for a in member_app],
            'islamiyya': [
                {'id': a.id, 'application_id': a.application_id,
                 'payment_status': a.payment_status,
                 'session': a.session_settings.academic_session if a.session_settings else '',
                 'created_at': _dt(getattr(a, 'registered_at', None) or getattr(a, 'created_at', None))}
                for a in isl],
        },
        'tutorials': [
            {'id': e.id, 'course': e.course.name, 'slug': e.course.slug,
             'status': e.status} for e in enrollments],
        'class_reminders': [
            {'id': x.id, 'course': x.course.name, 'title': x.title,
             'date': x.date.isoformat(), 'start_time': x.start_time.strftime('%H:%M'),
             'location': x.location} for x in reminders],
        'questions': [
            {'id': q.id, 'question': q.question_text, 'is_public': q.is_public,
             'submitted_at': _dt(q.submitted_at),
             'answers': [
                 {'id': an.id, 'answer': an.answer_text,
                  'answered_at': _dt(getattr(an, 'answered_at', None))}
                 for an in answers if an.question_id == q.id]}
            for q in my_qs],
    }


@api.post('/dashboard/pin/{event_id}', response=dict, auth=AUTH)
def pin_event(request, event_id: int):
    from events.models import Event, EventPin
    ev = Event.objects.filter(pk=event_id, is_active=True).first()
    if not ev:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    pin, created = EventPin.objects.get_or_create(user=request.user, event=ev)
    if not created:
        pin.delete()
    _invalidate_member_caches(request.user)
    return {'pinned': created, 'event_id': ev.id}


@api.post('/tutorials/{slug}/enroll', response=dict, auth=AUTH)
def enroll_tutorial(request, slug: str):
    blocked = _block_unverified(request, 'tutorial')
    if blocked is not None:
        return blocked
    from academics.models import Course, TutorialEnrollment
    course = Course.objects.filter(slug=slug, is_active=True).first()
    if not course:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    enr, created = TutorialEnrollment.objects.get_or_create(
        user=request.user, course=course)
    _invalidate_member_caches(request.user)
    if not created:
        enr.delete()
        return {'enrolled': False, 'course': course.name}
    return {'enrolled': True, 'course': course.name}


@api.post('/dashboard/cbt/{attempt_id}/clear', response=dict, auth=AUTH)
def clear_cbt(request, attempt_id: int):
    from academics.models import CBTAttempt
    a = CBTAttempt.objects.filter(pk=attempt_id).filter(
        Q(user=request.user) | Q(student_email__iexact=request.user.email or '')).first()
    if not a:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    a.is_cleared = True
    a.save(update_fields=['is_cleared'])
    _invalidate_member_caches(request.user)
    return {'cleared': True, 'id': a.id}


@api.post('/dashboard/subscription', response=dict, auth=AUTH)
def update_subscription(request):
    """Subscribe, change preferences or unsubscribe — from the dashboard.

    The signed-in email is the only address that can be managed here, and a
    verified Supabase session marks the subscriber verified.
    """
    from communications.models import Subscriber
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)

    email = (request.user.email or '').strip().lower()
    if not email:
        return api.create_response(request, {'detail': 'No email on account'},
                                   status=400)
    action = str(payload.get('action') or 'update')
    if action in ('subscribe', 'update'):
        blocked = _block_unverified(request, 'subscribe')
        if blocked is not None:
            return blocked
    sub = Subscriber.objects.filter(email__iexact=email).first()

    if action == 'subscribe':
        if sub is None:
            sub = Subscriber.objects.create(email=email, is_verified=True)
        else:
            changed = []
            if not sub.is_active:
                sub.is_active = True
                changed.append('is_active')
            if not sub.is_verified:
                sub.is_verified = True
                changed.append('is_verified')
            if changed:
                sub.save(update_fields=changed)
    elif sub is None:
        return api.create_response(
            request, {'detail': 'Not subscribed'}, status=404)
    elif action == 'unsubscribe':
        if sub.is_active:
            sub.is_active = False
            sub.save(update_fields=['is_active'])
    else:
        fields = ('notify_announcements', 'notify_events',
                  'notify_prayer_changes')
        changed = []
        for field in fields:
            if field in payload:
                value = bool(payload[field])
                if getattr(sub, field) != value:
                    setattr(sub, field, value)
                    changed.append(field)
        if changed:
            sub.save(update_fields=changed)

    _invalidate_member_caches(request.user)
    return {
        'saved': True,
        'subscription': {
            'email': sub.email, 'is_active': sub.is_active,
            'is_verified': sub.is_verified,
            'notify_announcements': sub.notify_announcements,
            'notify_events': sub.notify_events,
            'notify_prayer_changes': sub.notify_prayer_changes,
        },
    }



# ---------------------------------------------------------------------------
# A3: office administration (existing members only, never a new account)
# ---------------------------------------------------------------------------

def _is_verified_account(user) -> bool:
    return bool(getattr(user, 'email_verified', False)
                or getattr(user, 'is_staff', False)
                or getattr(user, 'is_superuser', False))


_UNVERIFIED_DEFAULTS = {
    'subscribe': False, 'ask': True, 'tutorial': True, 'apply': False,
}
_UNVERIFIED_FIELDS = {
    'subscribe': 'unverified_can_subscribe',
    'ask': 'unverified_can_ask',
    'tutorial': 'unverified_can_tutorial',
    'apply': 'unverified_can_apply',
}


def unverified_allowed(capability: str) -> bool:
    """Admin-configurable gate for accounts that have not verified email."""
    try:
        from core.models import SiteSettings
        st = SiteSettings.objects.first()
        if st is None:
            return _UNVERIFIED_DEFAULTS.get(capability, False)
        return bool(getattr(st, _UNVERIFIED_FIELDS[capability],
                            _UNVERIFIED_DEFAULTS.get(capability, False)))
    except Exception:
        return _UNVERIFIED_DEFAULTS.get(capability, False)


def account_permissions(user) -> dict:
    if _is_verified_account(user):
        return {'subscribe': True, 'ask': True, 'tutorial': True, 'apply': True}
    return {cap: unverified_allowed(cap) for cap in _UNVERIFIED_DEFAULTS}


def _block_unverified(request, capability: str):
    """Return a 403 response when an unverified account hits a gated action."""
    if _is_verified_account(request.user) or unverified_allowed(capability):
        return None
    return api.create_response(request, {
        'detail': 'Please verify your email address first — use the verification button on your dashboard.',
        'code': 'email_unverified',
    }, status=403)


def _public_origin() -> str:
    from core.site_urls import public_origin as canonical_public_origin
    return canonical_public_origin()


def _send_account_email(user, subject, heading, intro, button_label, link, category='credentials'):
    """Branded NAMETS account email via Brevo -> Gmail fallback."""
    from core.email_utils import send_email_with_fallback
    crest = f"{_public_origin()}/static/images/logo/namets-mark.png"
    html = (
        '<div style="font-family:Arial,Helvetica,sans-serif;background:#f2f5f1;padding:28px 14px">'
        '<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #dce6df">'
        '<div style="background:#0F3D2E;padding:26px;text-align:center">'
        f'<img src="{crest}" width="72" height="72" alt="NAMETS crest" style="display:block;margin:0 auto 10px">'
        '<div style="color:#fff;font-size:22px;font-weight:bold;letter-spacing:2px">NAMETS</div>'
        '<div style="color:#C8A951;font-size:11px;letter-spacing:2px;margin-top:4px">TECHNOLOGY FOR CREATIVE ISLAMIC LIFE</div></div>'
        f'<div style="padding:30px 34px"><h1 style="margin:0 0 12px;color:#0F3D2E;font-size:24px">{heading}</h1>'
        f'<p style="font-size:15px;line-height:1.65;color:#3d4a43">{intro}</p>'
        '<p style="text-align:center;margin:22px 0">'
        f'<a href="{link}" style="display:inline-block;background:#166e4e;color:#fff;text-decoration:none;font-weight:bold;padding:14px 32px;border-radius:999px">{button_label}</a></p>'
        f'<p style="font-size:12px;color:#718076;word-break:break-all">If the button does not work, open this link: {link}</p>'
        '</div></div></div>'
    )
    text = heading + "\n\n" + intro + "\n\n" + button_label + ": " + link + "\n"
    return send_email_with_fallback(subject, text, [user.email], html_message=html, category=category)


def _has_office_permission(user, permission):
    """True when a user holds a Django permission directly, via a group, or
    through any active office that grants it."""
    if not getattr(user, 'is_authenticated', False):
        return False
    if user.is_superuser or user.is_staff:
        return True
    if user.has_perm(permission):
        return True
    try:
        app_label, codename = permission.split('.', 1)
    except ValueError:
        return False
    from accounts.models import OfficeAssignment
    return OfficeAssignment.objects.filter(
        user=user, is_active=True,
        office__permissions__codename=codename,
        office__permissions__content_type__app_label=app_label,
    ).exists()


def _can_assign_offices(user):
    """Same rule as the Django reassign screen (S-05).

    Superuser, a user holding accounts.change_officeassignment directly/via a
    group, or an exco whose active office grants that permission.
    """
    return _has_office_permission(user, 'accounts.change_officeassignment')


def _can_manage_community(user):
    """Executives, patrons and leadership pages."""
    return _has_office_permission(user, 'community.change_executive')


def _can_manage_islam(user):
    """Islam Center modules, lessons, quizzes and learners."""
    return (_has_office_permission(user, 'islamcenter.change_islammodule')
            or _has_office_permission(user, 'islamcenter.change_islamunit'))


def _can_manage_certificates(user):
    """Staff/Islam managers plus current Wakeel and Secretary General."""
    from islamcenter import certificates as certs
    return certs.can_manage_certificates(user) or bool(certs.roles_for_user(user))


def _can_manage_site_settings(user):
    return _has_office_permission(user, 'core.change_sitesettings')


def _can_manage_memo_policy(user):
    """Memo routing rules sit with settings managers and office assigners."""
    return (_can_manage_site_settings(user)
            or _can_assign_offices(user)
            or _has_office_permission(user, 'memos.change_memopolicy')
            or _has_office_permission(user, 'memos.add_memopolicy'))


def _can_manage_mosque(user):
    return (_has_office_permission(user, 'communications.change_mosqueinfo')
            or _can_manage_site_settings(user))


def _can_manage_support(user):
    from ict.services import can_manage_support
    return can_manage_support(user)


def _can_manage_tasks(user):
    """Exco members, active office holders and staff run the Work Desk."""
    from governance.visibility import can_use_workdesk
    return can_use_workdesk(user)


def _member_card(u):
    active = [a for a in u.office_assignments.all() if a.is_active]
    return {
        'id': u.id, 'email': u.email,
        'full_name': u.get_full_name(), 'matric_number': u.matric_number,
        'department': u.department.name if u.department_id else '',
        'level': u.level, 'kind': getattr(u, 'kind', 'student'),
        'is_exco': getattr(u, 'kind', '') == 'exco',
        'is_staff': u.is_staff,
        'date_joined': u.date_joined.isoformat() if u.date_joined else None,
        'offices': [{'assignment_id': a.id, 'office_id': a.office_id,
                     'name': a.office.name,
                     'label': a.display_label or a.office.name}
                    for a in active],
    }


@api.get('/admin/members', response=dict, auth=AUTH)
def admin_members(request, q: str = ''):
    if not _can_assign_offices(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.contrib.auth import get_user_model
    User = get_user_model()
    qs = User.objects.all().order_by('first_name', 'last_name')
    q = (q or '').strip()
    if q:
        qs = qs.filter(
            Q(email__icontains=q) | Q(matric_number__icontains=q) |
            Q(first_name__icontains=q) | Q(last_name__icontains=q) |
            Q(username__icontains=q))
    qs = qs.select_related('department').prefetch_related('office_assignments__office')[:25]
    return {'query': q, 'results': [_member_card(u) for u in qs]}


@api.get('/admin/members/{user_id}', response=dict, auth=AUTH)
def admin_member(request, user_id: int):
    if not _can_assign_offices(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.contrib.auth import get_user_model
    from accounts.models import Office
    User = get_user_model()
    u = User.objects.filter(pk=user_id).first()
    if u is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    assignments = {a.office_id: a
                   for a in u.office_assignments.all().select_related('office')}
    offices = []
    for office in Office.objects.order_by('-is_protected', 'name'):
        a = assignments.get(office.id)
        offices.append({
            'id': office.id, 'name': office.name,
            'is_protected': office.is_protected,
            'assignment_id': a.id if a else None,
            'active': bool(a and a.is_active),
            'display_label': a.display_label if a else '',
        })
    return {'member': _member_card(u), 'offices': offices,
            'can_manage_protected': bool(request.user.is_superuser)}


@api.post('/admin/members/{user_id}/office', response=dict, auth=AUTH)
def admin_set_office(request, user_id: int):
    """Grant or detach one office on an EXISTING member.

    `kind` becomes 'exco' while at least one office is active and returns to
    'student' when the last one is detached (D7: never re-register people).
    """
    if not _can_assign_offices(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.contrib.auth import get_user_model
    from accounts.models import Office, OfficeAssignment
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    User = get_user_model()
    u = User.objects.filter(pk=user_id).first()
    if u is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    try:
        office_id = int(payload.get('office_id'))
    except (TypeError, ValueError):
        return api.create_response(request, {'detail': 'office_id required'},
                                   status=400)
    office = Office.objects.filter(pk=office_id).first()
    if office is None:
        return api.create_response(request, {'detail': 'Unknown office'},
                                   status=404)
    active = bool(payload.get('active', True))
    if office.is_protected and not request.user.is_superuser:
        return api.create_response(
            request, {'detail': 'Only a superuser can change this office.'},
            status=403)
    if active and not u.is_active:
        return api.create_response(
            request, {'detail': 'This account is deactivated.'}, status=400)

    assignment, created = OfficeAssignment.objects.get_or_create(
        user=u, office=office,
        defaults={'display_label': str(payload.get('display_label') or '')[:120]})
    if not created and 'display_label' in payload:
        assignment.display_label = str(payload['display_label'] or '')[:120]
        assignment.save(update_fields=['display_label'])
    if assignment.is_active != active:
        assignment.is_active = active
        assignment.save(update_fields=['is_active'])

    still_active = u.office_assignments.filter(is_active=True).exists()
    desired_kind = 'exco' if still_active else 'student'
    if getattr(u, 'kind', 'student') != desired_kind:
        # Never silently demote a tutor/alumni to student on detach; only the
        # exco marker is derived from offices.
        if still_active or getattr(u, 'kind', '') == 'exco':
            u.kind = desired_kind
            u.save(update_fields=['kind'])

    from django.core.cache import cache
    cache.delete(f'namets:workspace:{u.pk}')
    cache.delete(f'namets:dashboard:{u.pk}')
    cache.delete('namets:admin:roles')

    return {'saved': True, 'member': _member_card(u),
            'office': {'id': office.id, 'active': active,
                       'assignment_id': assignment.id}}


# ---------------------------------------------------------------------------
# Data centre: Excel export / preview / duplicate-safe import + job history
# ---------------------------------------------------------------------------
def _can_use_datahub(user):
    """Superusers, staff, and office holders trusted with member changes."""
    if not getattr(user, 'is_authenticated', False):
        return False
    return bool(user.is_superuser or user.is_staff or _can_assign_offices(user))


@api.get('/admin/data/datasets', response=dict, auth=AUTH)
def data_datasets(request):
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.datahub import DATASETS
    items = []
    for key, ds in DATASETS.items():
        try:
            total = ds['count']()
        except Exception:  # noqa: BLE001 - a missing table must not break the page
            total = 0
        items.append({'key': key, 'label': ds['label'],
                      'description': ds['description'], 'total': total,
                      'importable': ds['importable']})
    return {'datasets': items}


@api.get('/admin/data/export/preview', response=dict, auth=AUTH)
def data_export_preview(request, dataset: str = 'members', sample: int = 10):
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.datahub import DataError, export_preview
    try:
        return export_preview(dataset, max(1, min(int(sample or 10), 25)))
    except DataError as exc:
        return api.create_response(request, {'detail': str(exc)}, status=400)


@api.post('/admin/data/export', response=dict, auth=AUTH)
def data_export_start(request):
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.datahub import DataError, get_dataset
    from core.models import DataJob
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        payload = {}
    key = str(payload.get('dataset') or '')
    try:
        dataset = get_dataset(key)
    except DataError as exc:
        return api.create_response(request, {'detail': str(exc)}, status=400)
    job = DataJob.objects.create(
        kind=DataJob.EXPORT, dataset=key, status=DataJob.SUCCEEDED,
        created_by=request.user, finished_at=datetime.now(timezone.utc),
        rows_total=dataset['count'](),
        message=f'{dataset["label"]} spreadsheet ready.',
        options={'columns': [c[1] for c in dataset['columns']]},
    )
    data = job.as_dict()
    data['download_url'] = f'/api/v1/admin/data/export/{job.id}/download'
    return data


@api.get('/admin/data/export/{job_id}/download', auth=AUTH)
def data_export_download(request, job_id: int):
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.datahub import DataError, get_dataset, workbook_bytes
    from core.models import DataJob
    from django.http import HttpResponse
    job = DataJob.objects.filter(pk=job_id, kind=DataJob.EXPORT).first()
    if job is None or job.status != DataJob.SUCCEEDED:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    try:
        dataset = get_dataset(job.dataset)
        content = workbook_bytes(job.dataset)
    except DataError as exc:
        return api.create_response(request, {'detail': str(exc)}, status=400)
    stamp = datetime.now().strftime('%Y%m%d-%H%M')
    name = f"namets-{job.dataset.replace('_', '-')}-{stamp}.xlsx"
    response = HttpResponse(
        content,
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    response['Content-Disposition'] = f'attachment; filename="{name}"'
    response['Cache-Control'] = 'private, no-store'
    return response


@api.get('/admin/data/jobs', response=dict, auth=AUTH)
def data_jobs(request, limit: int = 25):
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.models import DataJob
    qs = DataJob.objects.select_related('created_by').order_by(
        '-created_at', '-id')[:max(1, min(int(limit or 25), 100))]
    items = []
    for job in qs:
        item = job.as_dict()
        if job.kind == DataJob.EXPORT and job.status == DataJob.SUCCEEDED:
            item['download_url'] = f'/api/v1/admin/data/export/{job.id}/download'
        items.append(item)
    return {'results': items}


@api.post('/admin/data/import/preview', response=dict, auth=AUTH)
def data_import_preview(request):
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.datahub import DataError, get_dataset, preview_import
    from core.models import DataJob
    key = str(request.POST.get('dataset') or '')
    uploaded = request.FILES.get('file')
    if uploaded is None:
        return api.create_response(request, {'detail': 'Choose a file first.'},
                                   status=400)
    if uploaded.size > 8 * 1024 * 1024:
        return api.create_response(
            request, {'detail': 'The file is larger than 8 MB.'}, status=400)
    try:
        get_dataset(key)
        preview = preview_import(uploaded, key)
    except DataError as exc:
        return api.create_response(request, {'detail': str(exc)}, status=400)

    # preview_import read the file to the end; rewind before storing it.
    try:
        uploaded.seek(0)
    except (AttributeError, OSError):
        pass
    job = DataJob.objects.create(
        kind=DataJob.IMPORT, dataset=key, status=DataJob.READY,
        created_by=request.user, original_filename=(uploaded.name or '')[:255],
        upload=uploaded, rows_total=preview['rows_total'], preview=preview,
        message='Review the preview, then confirm the import.',
    )
    return {'job': job.as_dict(), 'preview': preview}


@api.post('/admin/data/import/{job_id}/confirm', response=dict, auth=AUTH)
def data_import_confirm(request, job_id: int):
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.datahub import DataError, apply_import
    from core.models import DataJob
    job = DataJob.objects.filter(pk=job_id, kind=DataJob.IMPORT,
                                 status=DataJob.READY).first()
    if job is None:
        return api.create_response(request, {'detail': 'This import is no longer waiting.'},
                                   status=404)
    try:
        payload = json.loads(request.body or '{}')
    except ValueError:
        payload = {}
    mode = str(payload.get('mode') or 'merge')
    if mode not in ('merge', 'skip'):
        return api.create_response(request, {'detail': 'Unknown import mode.'},
                                   status=400)
    if not job.upload:
        return api.create_response(
            request, {'detail': 'The uploaded file is gone; upload it again.'},
            status=400)

    job.status = DataJob.RUNNING
    job.save(update_fields=['status'])
    try:
        with job.upload.open('rb') as fh:
            result = apply_import(fh, job.dataset, mode=mode)
    except DataError as exc:
        job.status = DataJob.FAILED
        job.message = str(exc)
        job.finished_at = datetime.now(timezone.utc)
        job.save(update_fields=['status', 'message', 'finished_at'])
        return api.create_response(request, {'detail': str(exc)}, status=400)
    except Exception as exc:  # noqa: BLE001 - mark the job and explain
        job.status = DataJob.FAILED
        job.message = f'Import failed: {exc}'
        job.finished_at = datetime.now(timezone.utc)
        job.save(update_fields=['status', 'message', 'finished_at'])
        return api.create_response(request, {'detail': job.message}, status=500)

    job.status = DataJob.SUCCEEDED
    job.rows_total = result['total']
    job.rows_inserted = result['inserted']
    job.rows_updated = result['updated']
    job.rows_skipped = result['skipped']
    job.rows_failed = result['failed']
    job.result = result
    job.finished_at = datetime.now(timezone.utc)
    job.message = (
        f"{result['inserted']} added, {result['updated']} updated, "
        f"{result['skipped']} skipped, {result['failed']} failed.")
    # The workbook contains personal data: remove it once applied.
    try:
        job.upload.delete(save=False)
    except Exception:  # noqa: BLE001
        pass
    job.upload = ''
    job.save()
    return {'job': job.as_dict(), 'result': result}


@api.post('/admin/data/import/{job_id}/cancel', response=dict, auth=AUTH)
def data_import_cancel(request, job_id: int):
    if not _can_use_datahub(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.models import DataJob
    job = DataJob.objects.filter(pk=job_id, kind=DataJob.IMPORT,
                                 status=DataJob.READY).first()
    if job is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    try:
        job.upload.delete(save=False)
    except Exception:  # noqa: BLE001
        pass
    job.upload = ''
    job.status = DataJob.CANCELLED
    job.finished_at = datetime.now(timezone.utc)
    job.message = 'Cancelled before applying.'
    job.save()
    return {'cancelled': True, 'job': job.as_dict()}


# ---------------------------------------------------------------------------
# Exco studio: executives, Islam Center content, roles, site settings
# ---------------------------------------------------------------------------
def _json_payload(request):
    try:
        return json.loads(request.body or '{}')
    except ValueError:
        return None


def _exec_admin_dict(x):
    return {
        'id': x.pk, 'name': x.name, 'role': x.role, 'slug': x.slug,
        'photo': _media(x.photo, width=400), 'year_id': x.year_id,
        'year': x.year.year_label if x.year_id else '',
        'bio': x.bio, 'manifesto': x.manifesto,
        'contributions': x.contributions,
        'contribution_summary': x.contribution_summary,
        'display_order': x.display_order, 'is_active': x.is_active,
    }


@api.get('/admin/community/executives', response=dict, auth=AUTH)
def admin_community_executives(request):
    if not _can_manage_community(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.core.cache import cache
    from community.models import Executive, ExecutiveYear
    cached = cache.get('namets:admin:executives')
    if cached is not None:
        return cached
    from django.db.models import Count as DjCount
    years = [{
        'id': y.pk, 'year_label': y.year_label, 'description': y.description,
        'display_order': y.display_order, 'is_active': y.is_active,
        'count': y.exec_count,
    } for y in ExecutiveYear.objects.annotate(exec_count=DjCount('executives'))
           .order_by('display_order', '-year_label')]
    rows = (Executive.objects.select_related('year')
            .order_by('year__display_order', 'display_order', 'name'))
    payload = {'years': years, 'results': [_exec_admin_dict(x) for x in rows]}
    cache.set('namets:admin:executives', payload, 90)
    return payload


@api.post('/admin/community/executive/save', response=dict, auth=AUTH)
def admin_community_executive_save(request):
    """Create/update one executive, including their public manifesto.

    Multipart so the portrait can be replaced in the same request; everything
    else is optional and only supplied fields are changed.
    """
    if not _can_manage_community(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from community.models import Executive, ExecutiveYear
    data = request.POST if request.POST else (_json_payload(request) or {})
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid payload'}, status=400)
    pk = str(data.get('id') or '').strip()
    obj = Executive.objects.filter(pk=pk).first() if pk.isdigit() else None
    if pk and obj is None:
        return api.create_response(request, {'detail': 'Executive not found'}, status=404)
    if obj is None:
        obj = Executive()
    name = str(data.get('name') or '').strip()
    role = str(data.get('role') or '').strip()
    if name:
        obj.name = name
    if role:
        obj.role = role
    if not obj.name or not obj.role:
        return api.create_response(request, {'detail': 'Name and role are required.'}, status=400)

    year_label = str(data.get('year_label') or '').strip()
    year_id = str(data.get('year_id') or '').strip()
    if year_id.isdigit():
        year = ExecutiveYear.objects.filter(pk=year_id).first()
        if year is None:
            return api.create_response(request, {'detail': 'Unknown executive year.'}, status=400)
    elif year_label:
        year, _ = ExecutiveYear.objects.get_or_create(
            year_label=year_label,
            defaults={'display_order': ExecutiveYear.objects.count()})
    else:
        year = obj.year if obj.year_id else ExecutiveYear.objects.order_by('display_order').first()
        if year is None:
            year, _ = ExecutiveYear.objects.get_or_create(
                year_label='Current', defaults={'display_order': 0})
    obj.year = year

    for field in ('bio', 'manifesto', 'contributions', 'contribution_summary'):
        if field in data:
            setattr(obj, field, str(data.get(field) or ''))
    for field in ('display_order',):
        if field in data:
            try:
                setattr(obj, field, int(data.get(field) or 0))
            except (TypeError, ValueError):
                pass
    if 'is_active' in data:
        obj.is_active = str(data.get('is_active')).lower() in ('1', 'true', 'yes', 'on')
    photo = request.FILES.get('photo')
    if photo is not None:
        obj.photo = photo
    if str(data.get('remove_photo')).lower() in ('1', 'true', 'on'):
        obj.photo = None
    obj.save()
    if obj.is_active:
        from core.supabase_cache import queue_refresh
        queue_refresh(['executives'])
    from django.core.cache import cache
    cache.delete('namets:admin:executives')
    return {'saved': True, 'executive': _exec_admin_dict(obj)}


@api.post('/admin/community/executive/{pk}/delete', response=dict, auth=AUTH)
def admin_community_executive_delete(request, pk: int, restore: bool = False):
    if not _can_manage_community(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from community.models import Executive
    obj = Executive.objects.filter(pk=pk).first()
    if obj is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    obj.is_active = restore
    obj.save(update_fields=['is_active'])
    from core.supabase_cache import queue_refresh
    queue_refresh(['executives'])
    from django.core.cache import cache
    cache.delete('namets:admin:executives')
    return {'archived': not restore}


@api.post('/admin/community/year/save', response=dict, auth=AUTH)
def admin_community_year_save(request):
    if not _can_manage_community(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from community.models import ExecutiveYear
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    pk = str(data.get('id') or '').strip()
    year = ExecutiveYear.objects.filter(pk=pk).first() if pk.isdigit() else None
    if pk and year is None:
        return api.create_response(request, {'detail': 'Year not found'}, status=404)
    if year is None:
        year = ExecutiveYear()
    label = str(data.get('year_label') or '').strip()
    if label:
        year.year_label = label
    if not year.year_label:
        return api.create_response(request, {'detail': 'Year label is required.'}, status=400)
    if 'description' in data:
        year.description = str(data.get('description') or '')
    if 'display_order' in data:
        try:
            year.display_order = int(data.get('display_order') or 0)
        except (TypeError, ValueError):
            pass
    if 'is_active' in data:
        year.is_active = bool(data.get('is_active'))
    year.save()
    from core.supabase_cache import queue_refresh
    queue_refresh(['executives'])
    from django.core.cache import cache
    cache.delete('namets:admin:executives')
    return {'saved': True, 'year': {
        'id': year.pk, 'year_label': year.year_label,
        'description': year.description, 'display_order': year.display_order,
        'is_active': year.is_active, 'count': year.executives.count(),
    }}


# ---- Islam Center studio ---------------------------------------------------
def _admin_unit_dict(u, with_blocks=True):
    data = {
        'id': u.pk, 'slug': u.slug, 'title': u.title, 'summary': u.summary,
        'body_md': u.body_md, 'content_type': u.content_type,
        'language': u.language, 'order': u.order,
        'est_minutes': u.est_minutes, 'is_published': u.is_published,
        'quiz': None,
    }
    quiz = u.quizzes.order_by('-id').first()
    if quiz:
        data['quiz'] = {
            'id': quiz.pk, 'title': quiz.title, 'pass_mark': quiz.pass_mark,
            'time_limit_minutes': quiz.time_limit_minutes,
            'is_assessed': quiz.is_assessed, 'is_published': quiz.is_published,
            'questions': [{
                'id': q.pk, 'text': q.text, 'options': q.options,
                'correct_index': q.correct_index, 'explanation': q.explanation,
                'difficulty': q.difficulty, 'order': q.order,
            } for q in quiz.questions.order_by('order', 'id')],
        }
    if with_blocks:
        data['blocks'] = [{
            'id': b.pk, 'kind': b.kind, 'order': b.order,
            'payload': b.payload or {}, 'source_id': b.source_id,
            'media_id': b.media_id,
        } for b in u.blocks.select_related('media')]
    from islamcenter.api import serialise_video
    data['videos'] = [serialise_video(v, admin=True) for v in u.videos.all()]
    return data


@api.get('/admin/islam/overview', response=dict, auth=AUTH)
def admin_islam_overview(request):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.core.cache import cache
    from islamcenter.models import (
        Certificate, Dua, Enrollment, Hadith, IslamEditor, IslamModule,
        IslamUnit, IslamVideo, LearningPath, QuranAyah, QuranSurah, UnitProgress,
    )
    cached = cache.get('namets:admin:islam-overview')
    if cached is not None:
        return cached
    from django.db.models import Count as DjCount, Q as DjQ
    module_rows = (IslamModule.objects
                   .annotate(
                       unit_count=DjCount('units', distinct=True),
                       published_units=DjCount(
                           'units', filter=DjQ(units__is_published=True), distinct=True),
                       quiz_count=DjCount('quizzes', distinct=True))
                   .order_by('order', 'title'))
    modules = [{
        'id': m.pk, 'slug': m.slug, 'title': m.title, 'subtitle': m.subtitle,
        'kind': m.kind, 'description_md': m.description_md,
        'icon': m.icon, 'accent': m.accent, 'audience': m.audience,
        'requires_auth': m.requires_auth, 'enabled': m.enabled,
        'order': m.order, 'est_minutes': m.est_minutes,
        'version': m.version, 'published_at': _dt(m.published_at),
        'unit_count': m.unit_count,
        'published_units': m.published_units,
        'quiz_count': m.quiz_count,
    } for m in module_rows]
    paths = [{
        'id': p.pk, 'slug': p.slug, 'title': p.title, 'level': p.level,
        'audience': p.audience, 'est_weeks': p.est_weeks,
        'is_published': p.is_published, 'order': p.order,
        'module_count': p.path_module_count,
    } for p in LearningPath.objects
           .annotate(path_module_count=DjCount('modules', distinct=True))
           .order_by('order', 'title')]
    editors = [{
        'id': e.pk, 'user': e.user.get_full_name() or e.user.email,
        'email': e.user.email, 'role': e.role,
        'module': e.module.slug if e.module_id else '',
    } for e in IslamEditor.objects.select_related('user', 'module')[:100]]
    unit_counts = IslamUnit.objects.aggregate(
        total=DjCount('id'),
        published=DjCount('id', filter=DjQ(is_published=True)))
    payload = {
        'modules': modules, 'paths': paths, 'editors': editors,
        'counts': {
            'modules': len(modules), 'paths': len(paths),
            'units': unit_counts['total'],
            'published_units': unit_counts['published'],
            'learners': UnitProgress.objects.values('user').distinct().count(),
            'enrollments': Enrollment.objects.count(),
            'certificates_pending': Certificate.objects.filter(status='pending').count(),
            'surahs': QuranSurah.objects.count(), 'ayahs': QuranAyah.objects.count(),
            'hadith': Hadith.objects.count(), 'duas': Dua.objects.count(),
            'videos': IslamVideo.objects.count(),
        },
    }
    cache.set('namets:admin:islam-overview', payload, 90)
    return payload


@api.post('/admin/islam/module/save', response=dict, auth=AUTH)
def admin_islam_module_save(request):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.utils import timezone as dj_timezone
    from islamcenter.models import IslamAuditLog, IslamModule
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    pk = str(data.get('id') or '').strip()
    m = IslamModule.objects.filter(pk=pk).first() if pk.isdigit() else None
    if m is None:
        m = IslamModule()
    slug = str(data.get('slug') or '').strip().lower()
    if slug:
        if not slug.replace('-', '').replace('_', '').isalnum():
            return api.create_response(request, {'detail': 'Slug may only use letters, numbers, - and _.'}, status=400)
        clash = IslamModule.objects.filter(slug=slug)
        if m.pk:
            clash = clash.exclude(pk=m.pk)
        if clash.exists():
            return api.create_response(request, {'detail': 'That slug is already used by another module.'}, status=400)
        m.slug = slug
    if not m.slug:
        return api.create_response(request, {'detail': 'Slug is required.'}, status=400)
    for field in ('title', 'subtitle', 'kind', 'description_md', 'icon', 'accent',
                  'audience', 'version', 'changelog'):
        if field in data:
            setattr(m, field, str(data.get(field) or ''))
    for field in ('order', 'est_minutes'):
        if field in data:
            try:
                setattr(m, field, max(0, int(data.get(field) or 0)))
            except (TypeError, ValueError):
                pass
    for field in ('requires_auth', 'enabled'):
        if field in data:
            setattr(m, field, bool(data.get(field)))
    if not m.title:
        return api.create_response(request, {'detail': 'Title is required.'}, status=400)
    if m.enabled and m.published_at is None:
        m.published_at = dj_timezone.now()
    if not m.enabled:
        m.published_at = None
    m.save()
    IslamAuditLog.objects.create(
        user=request.user, action='save', model='IslamModule',
        object_id=str(m.pk), after={'slug': m.slug, 'title': m.title})
    from core.supabase_cache import queue_refresh
    queue_refresh(['islam-modules', 'islam-stats', 'islam-paths',
                   f'islam-module-{m.slug}'])
    from django.core.cache import cache
    cache.delete('namets:admin:islam-overview')
    return {'saved': True, 'slug': m.slug, 'id': m.pk}


@api.get('/admin/islam/module/{slug}', response=dict, auth=AUTH)
def admin_islam_module(request, slug: str):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from islamcenter.models import IslamModule, IslamSource
    m = IslamModule.objects.filter(slug=slug).first()
    if m is None:
        return api.create_response(request, {'detail': 'Module not found'}, status=404)
    units = m.units.order_by('order', 'title')
    return {
        'module': {
            'id': m.pk, 'slug': m.slug, 'title': m.title, 'subtitle': m.subtitle,
            'kind': m.kind, 'description_md': m.description_md,
            'icon': m.icon, 'accent': m.accent, 'audience': m.audience,
            'requires_auth': m.requires_auth, 'enabled': m.enabled,
            'order': m.order, 'est_minutes': m.est_minutes,
            'version': m.version, 'changelog': m.changelog,
            'published_at': _dt(m.published_at),
        },
        'units': [_admin_unit_dict(u) for u in units],
        'sources': [{
            'id': s.pk, 'kind': s.kind, 'citation': s.citation,
            'grade': s.grade, 'publisher': s.publisher,
        } for s in IslamSource.objects.order_by('kind', 'citation')[:400]],
    }


@api.post('/admin/islam/unit/save', response=dict, auth=AUTH)
def admin_islam_unit_save(request):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.db import transaction
    from django.utils import timezone as dj_timezone
    from islamcenter.models import (
        IslamAuditLog, IslamBlock, IslamModule, IslamQuestion, IslamQuiz, IslamUnit,
    )
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    module_slug = str(data.get('module') or '').strip()
    module = IslamModule.objects.filter(slug=module_slug).first()
    if module is None:
        return api.create_response(request, {'detail': 'Module not found.'}, status=404)
    unit = None
    if str(data.get('id') or '').strip().isdigit():
        unit = IslamUnit.objects.filter(pk=int(data['id']), module=module).first()
    if unit is None:
        slug = str(data.get('slug') or '').strip().lower()
        unit = IslamUnit.objects.filter(module=module, slug=slug, language='en').first()
    if unit is None:
        unit = IslamUnit(module=module, language='en')
    slug = str(data.get('slug') or '').strip().lower()
    if slug:
        if not slug.replace('-', '').replace('_', '').isalnum():
            return api.create_response(request, {'detail': 'Lesson slug may only use letters, numbers, - and _.'}, status=400)
        unit.slug = slug
    if not unit.slug:
        return api.create_response(request, {'detail': 'Lesson slug is required.'}, status=400)
    for field in ('title', 'summary', 'body_md', 'content_type', 'language'):
        if field in data:
            setattr(unit, field, str(data.get(field) or ''))
    for field in ('order', 'est_minutes'):
        if field in data:
            try:
                setattr(unit, field, max(0, int(data.get(field) or 0)))
            except (TypeError, ValueError):
                pass
    if 'is_published' in data:
        unit.is_published = bool(data.get('is_published'))
    if not unit.title:
        return api.create_response(request, {'detail': 'Lesson title is required.'}, status=400)
    if unit.is_published and unit.published_at is None:
        unit.published_at = dj_timezone.now()
    with transaction.atomic():
        unit.save()
        if isinstance(data.get('blocks'), list):
            unit.blocks.all().delete()
            for index, block in enumerate(data['blocks']):
                if not isinstance(block, dict):
                    continue
                media_id = block.get('media_id')
                IslamBlock.objects.create(
                    unit=unit, kind=str(block.get('kind') or 'markdown'),
                    order=int(block.get('order') or index),
                    payload=block.get('payload') or {},
                    source_id=block.get('source_id') or None,
                    media_id=media_id if str(media_id or '').isdigit() else None,
                )
        quiz_data = data.get('quiz')
        if isinstance(quiz_data, dict):
            quiz = unit.quizzes.order_by('-id').first() or IslamQuiz(unit=unit)
            quiz.title = str(quiz_data.get('title') or unit.title)
            quiz.pass_mark = max(1, min(100, int(quiz_data.get('pass_mark') or 80)))
            quiz.time_limit_minutes = max(0, int(quiz_data.get('time_limit_minutes') or 0))
            quiz.is_assessed = bool(quiz_data.get('is_assessed'))
            quiz.is_published = bool(quiz_data.get('is_published'))
            quiz.module = module
            quiz.unit = unit
            quiz.save()
            quiz.questions.all().delete()
            for index, q in enumerate(quiz_data.get('questions') or []):
                if not isinstance(q, dict):
                    continue
                options = q.get('options') or []
                if not isinstance(options, list) or len(options) < 2:
                    continue
                IslamQuestion.objects.create(
                    quiz=quiz, text=str(q.get('text') or ''),
                    options=[str(o) for o in options],
                    correct_index=max(0, min(len(options) - 1, int(q.get('correct_index') or 0))),
                    explanation=str(q.get('explanation') or ''),
                    difficulty=str(q.get('difficulty') or 'medium'),
                    order=index,
                )
        elif 'quiz' in data and unit.quizzes.exists():
            unit.quizzes.all().delete()
    IslamAuditLog.objects.create(
        user=request.user, action='save', model='IslamUnit',
        object_id=str(unit.pk), after={'slug': unit.slug, 'title': unit.title})
    from core.supabase_cache import queue_refresh
    queue_refresh(['islam-modules', 'islam-module-' + module.slug,
                   'islam-unit-' + module.slug + '-' + unit.slug, 'islam-stats'])
    from django.core.cache import cache
    cache.delete('namets:admin:islam-overview')
    return {'saved': True, 'unit': _admin_unit_dict(unit)}


def _admin_video_payload():
    from islamcenter.api import serialise_video
    from islamcenter.models import IslamUnit, IslamVideo
    videos = (IslamVideo.objects.select_related('unit', 'unit__module', 'created_by')
              .order_by('kind', 'order', 'id'))
    units = (IslamUnit.objects.select_related('module')
             .filter(content_type__in=['lesson', 'reading', 'practice', 'article'])
             .order_by('module__order', 'module__title', 'order', 'title'))
    cats = (IslamVideo.objects.exclude(category='')
            .values_list('category', flat=True).distinct())
    return {
        'results': [serialise_video(v, admin=True) for v in videos],
        'categories': sorted({*cats, 'Getting started', 'Study Hub', 'Quran', 'Account'},
                             key=lambda s: s.lower()),
        'units': [{
            'id': u.pk, 'slug': u.slug, 'title': u.title,
            'module_slug': u.module.slug, 'module_title': u.module.title,
        } for u in units],
    }


@api.get('/admin/islam/videos', response=dict, auth=AUTH)
def admin_islam_videos(request):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    return _admin_video_payload()


@api.post('/admin/islam/videos/save', response=dict, auth=AUTH)
def admin_islam_video_save(request):
    """Create or update a tutorial/lesson video (multipart, thumbnail required on create)."""
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.utils.text import slugify
    from islamcenter.api import video_provider_for
    from islamcenter.models import IslamAuditLog, IslamUnit, IslamVideo

    ct = (request.META.get('CONTENT_TYPE') or '').lower()
    if 'multipart/form-data' in ct or 'application/x-www-form-urlencoded' in ct:
        data = request.POST
    else:
        parsed = _json_payload(request)
        if parsed is None:
            return api.create_response(request, {'detail': 'Invalid request body.'}, status=400)
        data = parsed

    def val(key, default=''):
        if hasattr(data, 'get'):
            v = data.get(key)
            return default if v is None else v
        return default

    pk = str(val('id') or '').strip()
    video = IslamVideo.objects.filter(pk=pk).first() if pk.isdigit() else None
    if pk and video is None:
        return api.create_response(request, {'detail': 'Video not found.'}, status=404)
    if video is None:
        video = IslamVideo()

    kind = str(val('kind', video.kind or 'tutorial') or 'tutorial').strip().lower()
    if kind not in (IslamVideo.KIND_TUTORIAL, IslamVideo.KIND_LESSON):
        kind = IslamVideo.KIND_TUTORIAL
    title = str(val('title', video.title or '') or '').strip()[:220]
    if not title:
        return api.create_response(request, {'detail': 'A title is required.'}, status=400)
    url = str(val('url', video.url or '') or '').strip()[:800]
    if not url:
        return api.create_response(request, {'detail': 'A video link is required.'}, status=400)
    if not url.lower().startswith(('https://', 'http://')):
        return api.create_response(
            request, {'detail': 'Use a full https:// link (YouTube, Google Drive, Cloudinary, Telegram or WhatsApp).'}, status=400)
    upload = request.FILES.get('thumbnail') or request.FILES.get('image') or request.FILES.get('file')
    if video.pk is None or not video.thumbnail:
        if upload is None:
            return api.create_response(request, {'detail': 'A thumbnail image is required.'}, status=400)
    if upload is not None:
        if upload.size > 8 * 1024 * 1024:
            return api.create_response(request, {'detail': 'The thumbnail must be 8 MB or smaller.'}, status=400)
        raw = upload.read()
        if not raw:
            return api.create_response(request, {'detail': 'That thumbnail file is empty.'}, status=400)
        ctype = _sniff_image(raw)
        if not ctype:
            return api.create_response(
                request, {'detail': 'Upload a JPG, PNG, GIF or WebP thumbnail.'}, status=400)
        video.thumbnail = raw
        video.thumbnail_content_type = ctype
        video.thumbnail_filename = (upload.name or 'thumbnail.jpg')[:255]

    video.kind = kind
    video.title = title
    video.description = str(val('description', video.description or '') or '').strip()[:4000]
    video.category = (str(val('category', video.category or 'Getting started') or '').strip()[:80]
                      or 'Getting started')
    raw_labels = val('labels', video.labels or [])
    if isinstance(raw_labels, str):
        raw_labels = raw_labels.split(',')
    if isinstance(raw_labels, list):
        seen, labels = set(), []
        for item in raw_labels:
            text = str(item or '').strip()[:40]
            if text and text.lower() not in seen:
                seen.add(text.lower())
                labels.append(text)
        video.labels = labels[:12]
    video.url = url
    video.provider = video_provider_for(url)
    video.duration_label = str(val('duration_label', video.duration_label or '') or '').strip()[:32]
    try:
        video.order = max(0, int(val('order', video.order or 0) or 0))
    except (TypeError, ValueError):
        video.order = 0
    video.is_published = str(val('is_published', '1' if video.is_published else '0')).strip().lower() not in (
        '0', 'false', 'no', 'off', '')
    video.is_featured = str(val('is_featured', '1' if video.is_featured else '0')).strip().lower() in (
        '1', 'true', 'yes', 'on')
    if kind == IslamVideo.KIND_LESSON:
        unit_raw = str(val('unit_id', video.unit_id or '') or '').strip()
        video.unit = IslamUnit.objects.filter(pk=unit_raw).first() if unit_raw.isdigit() else None
        sec_raw = str(val('section_index', '' if video.section_index is None else video.section_index) or '').strip()
        if sec_raw == '':
            video.section_index = None
        elif sec_raw.isdigit():
            # Accept either zero-based index or a 1-based "Section 03" label.
            video.section_index = max(0, int(sec_raw) - 1) if str(val('section_one_based', '') or '') == '1' else int(sec_raw)
        video.section_title = str(val('section_title', video.section_title or '') or '').strip()[:220]
    else:
        video.unit = None
        video.section_index = None
        video.section_title = ''
    if not video.slug:
        base = slugify(title)[:160] or 'video'
        slug, n = base, 1
        while IslamVideo.objects.filter(slug=slug).exclude(pk=video.pk).exists():
            n += 1
            slug = f'{base}-{n}'[:180]
        video.slug = slug
    video.created_by = video.created_by or request.user
    video.save()
    IslamAuditLog.objects.create(
        user=request.user, action='save', model='IslamVideo',
        object_id=str(video.pk), after={'title': video.title, 'kind': video.kind, 'slug': video.slug})
    from django.core.cache import cache as dj_cache
    dj_cache.delete('namets:admin:islam-overview')
    from islamcenter.api import serialise_video
    return {'saved': True, 'video': serialise_video(
        IslamVideo.objects.select_related('unit', 'unit__module', 'created_by').get(pk=video.pk), admin=True)}


@api.post('/admin/islam/videos/{pk}/delete', response=dict, auth=AUTH)
def admin_islam_video_delete(request, pk: int):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from islamcenter.models import IslamAuditLog, IslamVideo
    video = IslamVideo.objects.filter(pk=pk).first()
    if video is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    title = video.title
    video.delete()
    IslamAuditLog.objects.create(
        user=request.user, action='delete', model='IslamVideo',
        object_id=str(pk), after={'title': title})
    from django.core.cache import cache as dj_cache
    dj_cache.delete('namets:admin:islam-overview')
    return {'deleted': True}


@api.post('/admin/islam/unit/{pk}/delete', response=dict, auth=AUTH)
def admin_islam_unit_delete(request, pk: int):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from islamcenter.models import IslamUnit
    unit = IslamUnit.objects.select_related('module').filter(pk=pk).first()
    if unit is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    module_slug, unit_slug = unit.module.slug, unit.slug
    unit.delete()
    from core.supabase_cache import queue_refresh
    queue_refresh(['islam-modules', 'islam-module-' + module_slug,
                   'islam-unit-' + module_slug + '-' + unit_slug])
    from django.core.cache import cache
    cache.delete('namets:admin:islam-overview')
    return {'deleted': True}


@api.get('/admin/islam/memorization', response=dict, auth=AUTH)
def admin_islam_memorization(request):
    """All active memorization plans, so permitted excos can spot and
    encourage students who are learning (and pause to help if stuck)."""
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from islamcenter.models import MemorizationPlan
    from islamcenter.models import MemorizationAttempt
    validated = {}
    for uid, snum, anum in (MemorizationAttempt.objects.filter(passed=True)
                            .values_list('user_id', 'surah_number', 'ayah_number').distinct()):
        validated.setdefault((uid, snum), set()).add(anum)
    rows = (MemorizationPlan.objects.filter(is_active=True)
            .select_related('user').order_by('-updated_at')[:200])
    out = []
    for plan in rows:
        done = plan.completed_set()
        total = plan.total_verses or 1
        nxt = next((n for n in range(1, total + 1) if n not in done), None)
        out.append({
            'id': plan.pk, 'user_id': plan.user_id,
            'name': plan.user.get_full_name() or plan.user.email,
            'email': plan.user.email,
            'surah': plan.surah_number, 'surah_name': plan.surah_name,
            'pace': plan.pace, 'chunk_size': plan.chunk_size,
            'total_verses': plan.total_verses, 'total_days': plan.total_days,
            'completed_ayahs': len(done),
            'pct': round(len(done) * 100 / total),
            'next_ayah': nxt,
            'remind_time': plan.remind_time,
            'validated_ayahs': len(validated.get((plan.user_id, plan.surah_number), set())),
            'updated_at': _dt(plan.updated_at),
        })
    return {'results': out}


@api.get('/admin/islam/learners', response=dict, auth=AUTH)
def admin_islam_learners(request, q: str = ''):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.contrib.auth import get_user_model
    from django.db.models import Q as DQ
    from islamcenter.models import Certificate, UnitProgress
    User = get_user_model()
    qs = User.objects.filter(
        DQ(islam_unit_progress__isnull=False) |
        DQ(islam_enrollments__isnull=False) |
        DQ(islam_certificates__isnull=False)
    ).distinct().order_by('first_name', 'last_name')
    q = (q or '').strip()
    if q:
        qs = qs.filter(
            DQ(email__icontains=q) | DQ(first_name__icontains=q) |
            DQ(last_name__icontains=q) | DQ(matric_number__icontains=q))
    rows = []
    for u in qs[:100]:
        done = UnitProgress.objects.filter(user=u, status='completed').count()
        started = UnitProgress.objects.filter(user=u).count()
        level = getattr(u, 'islam_level', None)
        streak = getattr(u, 'islam_streak', None)
        certs = Certificate.objects.filter(user=u)
        rows.append({
            'id': u.pk, 'name': u.get_full_name() or u.email,
            'email': u.email, 'matric_number': getattr(u, 'matric_number', ''),
            'completed': done, 'started': started,
            'xp': getattr(level, 'xp_total', 0),
            'level': getattr(level, 'level', 1),
            'streak': getattr(streak, 'current', 0),
            'certificates': certs.count(),
            'certificates_pending': certs.filter(status='pending').count(),
        })
    return {'results': rows}


@api.get('/admin/islam/certificates', response=dict, auth=AUTH)
def admin_islam_certificates(request, status: str = '', kind: str = '',
                             level: str = '', q: str = '', requested: str = '',
                             published: str = ''):
    from django.db.models import Prefetch, Q as DjQ
    from islamcenter import certificates as certs
    from islamcenter.models import Certificate, CertificateApproval
    if not _can_manage_certificates(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    qs = (Certificate.objects.select_related('user', 'user__department',
                                             'module', 'path')
          .prefetch_related(Prefetch(
              'approvals',
              queryset=CertificateApproval.objects.select_related('approver'))))
    status = (status or '').strip().lower()
    if status in dict(Certificate.STATUS_CHOICES):
        qs = qs.filter(status=status)
    kind = (kind or '').strip().lower()
    if kind in ('study', 'studyhub', 'study_hub'):
        # Group every Study Hub certificate (module, path and final) so the
        # "Study Hub" admin filter matches what staff expect to see.
        qs = qs.exclude(kind=Certificate.KIND_AWARD)
    elif kind in dict(Certificate.KIND_CHOICES):
        qs = qs.filter(kind=kind)
    level = str(level or '').strip()
    if level.isdigit():
        qs = qs.filter(metadata__study_level=int(level))
    q = (q or '').strip()
    if q:
        qs = qs.filter(
            DjQ(number__icontains=q) | DjQ(user__email__icontains=q) |
            DjQ(user__first_name__icontains=q) |
            DjQ(user__last_name__icontains=q) |
            DjQ(user__matric_number__icontains=q) |
            DjQ(metadata__award_title__icontains=q) |
            DjQ(metadata__group_label__icontains=q) |
            DjQ(metadata__reason__icontains=q))
    if str(requested or '').strip().lower() in ('1', 'true', 'yes'):
        qs = qs.filter(requested_at__isnull=False)
    published = (published or '').strip().lower()
    if published in ('1', 'true', 'yes', 'published'):
        qs = qs.filter(is_published=True)
    elif published in ('0', 'false', 'no', 'unpublished'):
        qs = qs.filter(is_published=False)
    rows = [certs.serialize_certificate(c, admin=True, include_signatories=True,
                                         actor=request.user)
            for c in qs.order_by('-created_at', '-id')[:200]]
    return {
        'results': rows,
        'count': len(rows),
        'signatory_status': certs.signatory_status(),
        'design': certs.get_active_design(),
        'roles': certs.roles_for_user(request.user),
        'can_manage': certs.can_manage_certificates(request.user),
        'can_design': certs.can_design_certificate(request.user),
        'can_publish': certs.can_publish_certificates(request.user),
        'is_ict_officer': certs.is_ict_officer(request.user),
    }


@api.get('/admin/islam/certificate-learners', response=dict, auth=AUTH)
def admin_islam_certificate_learners(request, q: str = ''):
    """Learner lookup for the admin 'Award certificate' flow."""
    from django.contrib.auth import get_user_model
    from django.db.models import Q as DjQ
    from islamcenter import certificates as certs
    from islamcenter.models import Certificate, IslamQuizAttempt
    if not certs.can_manage_certificates(request.user):
        return api.create_response(
            request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    q = (q or '').strip()
    User = get_user_model()
    qs = (User.objects.filter(is_active=True)
          .exclude(DjQ(is_staff=True) | DjQ(is_superuser=True))
          .select_related('department').order_by('first_name', 'last_name', 'email'))
    for token in (q.split()[:5] if q else []):
        qs = qs.filter(
            DjQ(first_name__icontains=token) |
            DjQ(middle_name__icontains=token) |
            DjQ(last_name__icontains=token) |
            DjQ(email__icontains=token) |
            DjQ(matric_number__icontains=token))
    users = list(qs[:25])
    if not users:
        return {'results': []}
    ids = [u.pk for u in users]

    passed_map = {pk: set() for pk in ids}
    attempts = (IslamQuizAttempt.objects.filter(user_id__in=ids, passed=True)
                .select_related('quiz', 'quiz__module'))
    for attempt in attempts:
        quiz = attempt.quiz
        if not quiz:
            continue
        title = (quiz.title or '').lower()
        slug = ((quiz.module.slug if quiz.module_id else '') or '').lower()
        for lvl in range(1, 7):
            if (f'level {lvl} exam' in title or
                    (slug == f'study-level-{lvl}' and 'exam' in title)):
                passed_map[attempt.user_id].add(lvl)

    cert_map = {pk: [] for pk in ids}
    cert_rows = (Certificate.objects.filter(user_id__in=ids)
                 .select_related('user', 'user__department', 'module', 'path')
                 .order_by('-created_at', '-id'))
    for cert in cert_rows:
        lvl = certs.certificate_level(cert)
        if not lvl:
            continue
        cert_map[cert.user_id].append({
            'id': cert.pk,
            'number': cert.number,
            'status': cert.status,
            'level': lvl,
            'level_title': certs.level_title(lvl),
            'requested': cert.requested_at is not None,
            'requested_at': cert.requested_at.isoformat() if cert.requested_at else None,
            'ready_to_download': certs.is_download_ready(cert),
            'created_at': cert.created_at.isoformat() if cert.created_at else None,
        })

    rows = []
    for u in users:
        rows.append({
            'id': u.pk,
            'name': (u.get_full_name() or '').strip() or u.email,
            'email': u.email,
            'matric_number': getattr(u, 'matric_number', '') or '',
            'department': u.department.name if u.department_id else '',
            'kind': getattr(u, 'kind', ''),
            'passed_levels': sorted(passed_map.get(u.pk, set())),
            'certificates': cert_map.get(u.pk, []),
        })
    return {'results': rows}


@api.post('/admin/islam/certificates/award', response=dict, auth=AUTH)
def admin_islam_certificate_award(request):
    from django.core.cache import cache
    """Manually award a Study Hub certificate; still requires dual sign-off."""
    from django.contrib.auth import get_user_model
    from islamcenter import certificates as certs
    if not certs.can_manage_certificates(request.user):
        return api.create_response(
            request, {'detail': 'You do not have permission to award certificates.',
                      'code': 'forbidden'}, status=403)
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(
            request, {'detail': 'Invalid JSON body.'}, status=400)
    try:
        user_id = int(data.get('user_id') or 0)
    except (TypeError, ValueError):
        user_id = 0
    if user_id <= 0:
        return api.create_response(
            request, {'detail': 'Choose a learner to award.', 'code': 'invalid_user'},
            status=400)
    User = get_user_model()
    learner = User.objects.filter(pk=user_id).first()
    if learner is None:
        return api.create_response(
            request, {'detail': 'Learner not found.', 'code': 'learner_not_found'},
            status=404)
    confirm = data.get('confirm_override')
    if isinstance(confirm, str):
        confirm = confirm.strip().lower() in ('1', 'true', 'yes', 'on')
    try:
        cert = certs.award_level_certificate(
            request.user, learner, data.get('level'),
            note=data.get('note') or '', confirm_override=bool(confirm))
    except certs.CertificateError as exc:
        return api.create_response(
            request, {'detail': exc.message, 'code': exc.code}, status=exc.status)
    cache.delete('namets:admin:islam-overview')
    return {
        'saved': True,
        'certificate': certs.serialize_certificate(
            cert, admin=True, include_signatories=True),
        'signatory_status': certs.signatory_status(),
    }


@api.get('/admin/islam/certificate/{pk}', response=dict, auth=AUTH)
def admin_islam_certificate_detail(request, pk: int):
    from islamcenter import certificates as certs
    from islamcenter.models import Certificate
    if not _can_manage_certificates(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    cert = (Certificate.objects.select_related('user', 'user__department',
                                               'module', 'path')
            .prefetch_related('approvals__approver').filter(pk=pk).first())
    if cert is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {
        'certificate': certs.serialize_certificate(
            cert, admin=True, include_signatories=True),
        'signatory_status': certs.signatory_status(),
        'roles': certs.roles_for_user(request.user),
    }


def _admin_certificate_pdf(request, pk, *, inline, require_ready):
    from islamcenter import certificates as certs
    from islamcenter.documents import render_certificate_pdf
    from islamcenter.models import Certificate
    if not _can_manage_certificates(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    cert = (Certificate.objects.select_related('user', 'user__department',
                                               'module', 'path')
            .prefetch_related('approvals__approver').filter(pk=pk).first())
    if cert is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    ready = certs.is_download_ready(cert)
    if require_ready and not ready:
        return api.create_response(request, {
            'detail': ('This certificate cannot be downloaded until both the '
                       'Wakeel and the Secretary General have approved it.'),
            'code': 'not_ready',
        }, status=409)
    try:
        pdf = render_certificate_pdf(cert, preview=not ready)
    except Exception:
        return api.create_response(
            request, {'detail': 'Could not render the certificate PDF.'}, status=500)
    filename = f'{cert.number}-certificate.pdf'
    response = HttpResponse(pdf, content_type='application/pdf')
    disposition = 'inline' if inline else 'attachment'
    response['Content-Disposition'] = f'{disposition}; filename="{filename}"'
    response['Content-Length'] = str(len(pdf))
    response['Cache-Control'] = 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


@api.get('/admin/islam/certificate/{pk}/preview', auth=AUTH)
def admin_islam_certificate_preview(request, pk: int):
    return _admin_certificate_pdf(request, pk, inline=True, require_ready=False)


@api.get('/admin/islam/certificate/{pk}/download', auth=AUTH)
def admin_islam_certificate_download(request, pk: int):
    return _admin_certificate_pdf(request, pk, inline=False, require_ready=True)


@api.post('/admin/islam/certificate/{pk}/decide', response=dict, auth=AUTH)
def admin_islam_certificate_decide(request, pk: int):
    from django.core.cache import cache
    from islamcenter import certificates as certs
    from islamcenter.models import Certificate
    if not _can_manage_certificates(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    cert = (Certificate.objects.select_related('user', 'user__department',
                                               'module', 'path')
            .filter(pk=pk).first())
    if cert is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    try:
        cert = certs.decide_certificate(
            cert, request.user, data.get('decision'),
            role=data.get('role') or '', note=data.get('note') or '')
    except certs.CertificateError as exc:
        return api.create_response(
            request, {'detail': exc.message, 'code': exc.code}, status=exc.status)
    cert = (Certificate.objects.select_related('user', 'user__department',
                                               'module', 'path')
            .prefetch_related('approvals__approver').get(pk=cert.pk))
    cache.delete('namets:admin:islam-overview')
    return {
        'saved': True, 'status': cert.status,
        'certificate': certs.serialize_certificate(
            cert, admin=True, include_signatories=True),
        'signatory_status': certs.signatory_status(),
    }


# ---------------------------------------------------------------------------
# Certificate design canvas (admin editable; issued certificates snapshot)
# ---------------------------------------------------------------------------
@api.get('/admin/islam/certificate-design', response=dict, auth=AUTH)
def admin_certificate_design(request):
    from islamcenter import certificates as certs
    if not _can_manage_certificates(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    return {
        'design': certs.get_active_design(),
        'defaults': certs.DEFAULT_DESIGN,
        'enums': {key: sorted(values) for key, values in certs.DESIGN_ENUMS.items()},
        'template_fields': sorted(certs.TEMPLATE_FIELDS),
        'templates': certs.template_catalog(),
        'signatory_status': certs.signatory_status(),
        'signatories': certs.build_signatories_preview(),
        'can_design': certs.can_design_certificate(request.user),
        'can_manage': certs.can_manage_certificates(request.user),
    }


@api.post('/admin/islam/certificate-design/save', response=dict, auth=AUTH)
def admin_certificate_design_save(request):
    from django.core.cache import cache
    from islamcenter import certificates as certs
    if not certs.can_design_certificate(request.user):
        return api.create_response(request, {
            'detail': 'You do not have permission to change the certificate design.'},
            status=403)
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    raw = data.get('config', data)
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except ValueError:
            return api.create_response(
                request, {'detail': 'Invalid design JSON.', 'errors': {}}, status=400)
    try:
        cleaned = certs.save_active_design(request.user, raw)
    except certs.DesignValidationError as exc:
        return api.create_response(request, {
            'detail': 'Please fix the highlighted design fields.',
            'errors': exc.errors,
        }, status=400)
    cache.delete('namets:admin:islam-overview')
    return {
        'saved': True,
        'design': cleaned,
        'signatory_status': certs.signatory_status(),
        'signatories': certs.build_signatories_preview(),
    }


@api.post('/admin/islam/certificate-design/reset', response=dict, auth=AUTH)
def admin_certificate_design_reset(request):
    from django.core.cache import cache
    from islamcenter import certificates as certs
    if not certs.can_design_certificate(request.user):
        return api.create_response(request, {
            'detail': 'You do not have permission to change the certificate design.'},
            status=403)
    design = certs.reset_active_design(request.user)
    cache.delete('namets:admin:islam-overview')
    return {
        'saved': True,
        'design': design,
        'signatory_status': certs.signatory_status(),
        'signatories': certs.build_signatories_preview(),
    }


@api.post('/admin/islam/certificate-design/preview', auth=AUTH)
def admin_certificate_design_preview(request):
    from islamcenter import certificates as certs
    from islamcenter.documents import render_certificate_preview_pdf
    if not (_can_manage_certificates(request.user)
            or certs.can_design_certificate(request.user)):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    data = _json_payload(request)
    if data is None:
        data = {}
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    raw = data.get('config', data)
    learner_name = data.get('learner_name') or data.get('sample_name') or None
    try:
        pdf = render_certificate_preview_pdf(
            raw if isinstance(raw, dict) else {}, learner_name=learner_name)
    except certs.DesignValidationError as exc:
        return api.create_response(request, {
            'detail': 'Please fix the highlighted design fields before previewing.',
            'errors': exc.errors,
        }, status=400)
    except Exception:
        return api.create_response(
            request, {'detail': 'Could not render the design preview.'}, status=500)
    response = HttpResponse(pdf, content_type='application/pdf')
    response['Content-Disposition'] = 'inline; filename="certificate-design-preview.pdf"'
    response['Content-Length'] = str(len(pdf))
    response['Cache-Control'] = 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


# ---------------------------------------------------------------------------
# Expanded certificate system — named canvas designs, batch awards, publish
# ---------------------------------------------------------------------------
def _award_error(request, exc):
    return api.create_response(
        request, {'detail': exc.message, 'code': exc.code}, status=exc.status)


def _cert_pdf_response(pdf, filename, *, inline=True, extra=None):
    response = HttpResponse(pdf, content_type='application/pdf')
    response['Content-Disposition'] = (
        f'{"inline" if inline else "attachment"}; filename="{filename}"')
    response['Content-Length'] = str(len(pdf))
    response['Cache-Control'] = 'public, max-age=60' if extra == 'public' else 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


@api.get('/certificates/published', response=dict, auth=None)
def public_published_certificates(request, limit: int = 0, page: int = 0,
                                  page_size: int = 0, q: str = '',
                                  search: str = '', category: str = ''):
    """Public showcase: only approved certificates published by the ICT Officer.

    Backwards compatible: `limit` returns a capped list; `page` + `page_size`
    enable the dedicated Awards page (with server-side search/category filters).
    """
    from islamcenter import awards
    query = (q or search or '').strip()
    if limit and not page_size:
        page_size = limit
    if not page_size:
        page_size = 60 if limit and not page else 12
    return awards.published_certificates_page(
        page=max(1, int(page or 1)),
        page_size=max(1, min(int(page_size), 60)),
        query=query, category=(category or '').strip(),
        viewer=_cbt_detect_user(request))


@api.get('/certificates/published/{number}/preview', auth=None)
def public_published_certificate_preview(request, number: str):
    from islamcenter import awards
    from islamcenter.models import Certificate
    from islamcenter.documents import render_certificate_pdf
    cert = (Certificate.objects.select_related('user', 'user__department', 'module', 'path')
            .prefetch_related('approvals__approver')
            .filter(number=number, status=Certificate.STATUS_APPROVED,
                    is_published=True).first())
    if cert is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    try:
        pdf = render_certificate_pdf(cert)
    except Exception:
        return api.create_response(
            request, {'detail': 'Could not render the certificate PDF.'}, status=500)
    return _cert_pdf_response(pdf, f'{cert.number}-certificate.pdf', inline=True, extra='public')


@api.get('/certificates/published/{number}/download', auth=None)
def public_published_certificate_download(request, number: str):
    """Download a published certificate PDF.

    Restricted to the certificate owner, ICT Head/Officer and super admins.
    Previews stay public; downloads are private and never cached publicly.
    """
    from islamcenter import certificates as certs
    from islamcenter.models import Certificate
    from islamcenter.documents import render_certificate_pdf
    cert = (Certificate.objects.select_related('user', 'user__department', 'module', 'path')
            .prefetch_related('approvals__approver')
            .filter(number=number, status=Certificate.STATUS_APPROVED,
                    is_published=True).first())
    if cert is None:
        response = api.create_response(request, {'detail': 'Not found'}, status=404)
        response['Cache-Control'] = 'private, no-store'
        return response
    user = _cbt_detect_user(request)
    allowed = bool(
        user and getattr(user, 'is_authenticated', False) and (
            cert.user_id == user.pk
            or certs.is_ict_officer(user)
            or getattr(user, 'is_superuser', False)
        )
    )
    if not allowed:
        response = api.create_response(request, {
            'detail': 'Only the certificate owner, ICT Head/Officer or a super admin can download this certificate.',
            'code': 'forbidden',
        }, status=403)
        response['Cache-Control'] = 'private, no-store'
        return response
    try:
        pdf = render_certificate_pdf(cert)
    except Exception:
        return api.create_response(
            request, {'detail': 'Could not render the certificate PDF.'}, status=500)
    return _cert_pdf_response(pdf, f'{cert.number}-certificate.pdf', inline=False)


@api.get('/certificates/mine', response=dict, auth=AUTH)
def my_certificates(request):
    from islamcenter import awards
    return awards.owner_certificates(request.user)


def _owned_certificate_pdf(request, pk: int, inline: bool):
    from islamcenter import awards
    from islamcenter import certificates as certs
    from islamcenter.documents import render_certificate_pdf
    cert = awards.owned_certificate(request.user, pk)
    if cert is None:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    ready = certs.is_download_ready(cert)
    if not inline and not ready:
        return api.create_response(request, {
            'detail': 'This certificate is not ready to download yet.',
            'code': 'not_ready',
        }, status=409)
    try:
        pdf = render_certificate_pdf(cert, preview=not ready)
    except Exception:
        return api.create_response(
            request, {'detail': 'Could not render the certificate PDF.'}, status=500)
    return _cert_pdf_response(pdf, f'{cert.number}-certificate.pdf', inline=inline)


@api.get('/certificates/{pk}/preview', auth=AUTH)
def my_certificate_preview(request, pk: int):
    return _owned_certificate_pdf(request, pk, True)


@api.get('/certificates/{pk}/download', auth=AUTH)
def my_certificate_download(request, pk: int):
    """Owner download — unlimited, any number of times once issued."""
    return _owned_certificate_pdf(request, pk, False)


@api.get('/admin/islam/certificate-studio', response=dict, auth=AUTH)
def admin_certificate_studio(request):
    from islamcenter import awards
    from islamcenter import certificates as certs
    from islamcenter import canvas as canvas_lib
    if not certs.can_access_certificate_studio(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    awards.ensure_default_designs()
    designs = awards.list_designs()
    default_row = awards.default_studio_design(designs)
    return {
        'designs': designs,
        'design': default_row['config'] if default_row else certs.get_active_design(),
        'design_id': default_row['id'] if default_row else None,
        'default_design_id': default_row['id'] if default_row else None,
        'default_design_name': default_row['name'] if default_row else '',
        'default_is_saved': bool(default_row and default_row.get('is_site_default')),
        'can_set_default': bool(request.user.is_superuser),
        'defaults': certs.DEFAULT_DESIGN,
        'user_name': (request.user.get_full_name() or request.user.email or request.user.username or '').strip(),
        'enums': {key: sorted(values) for key, values in certs.DESIGN_ENUMS.items()},
        'tokens': list(canvas_lib.TOKENS),
        'sample_tokens': canvas_lib.SAMPLE_TOKENS,
        'canvas_sizes': {k: list(v) for k, v in canvas_lib.CANVAS_SIZES.items()},
        'layer_types': list(canvas_lib.LAYER_TYPES),
        'fonts': list(canvas_lib.FONTS),
        'seal_styles': list(canvas_lib.SEAL_STYLES),
        'languages': [{'value': code, 'label': label}
                      for code, label in certs.LANGUAGES.items()],
        'translations': certs.DESIGN_TRANSLATIONS,
        'localized_english': certs.translatable_english_fields(),
        'groups': awards.group_catalog(),
        'categories': [{'value': k, 'label': v} for k, v in certs.AWARD_CATEGORY_CHOICES],
        'signatory_status': certs.signatory_status(),
        'signatories': certs.build_signatories_preview(),
        'roles': certs.roles_for_user(request.user),
        'can_manage': certs.can_manage_certificates(request.user),
        'can_design': certs.can_design_certificate(request.user),
        'can_publish': certs.can_publish_certificates(request.user),
        'is_ict_officer': certs.is_ict_officer(request.user),
        'image_assets': _certificate_image_assets(),
    }


def _certificate_image_assets():
    from django.templatetags.static import static as static_url
    return {
        'logo': static_url('images/logo/namets-mark-transparent.png'),
        'mark': static_url('images/logo/namets-mark-transparent.png'),
        'mssn': static_url('images/logo/mssn-mark.png'),
        'seal': static_url('images/logo/namets-seal-transparent.png'),
        'watermark': static_url('images/logo/namets-watermark-transparent.png'),
    }


@api.get('/admin/islam/certificate-designs', response=dict, auth=AUTH)
def admin_certificate_designs_list(request):
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not certs.can_access_certificate_studio(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    return {'designs': awards.list_designs()}


@api.post('/admin/islam/certificate-designs/preview', auth=AUTH)
def admin_certificate_canvas_preview(request):
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not certs.can_access_certificate_studio(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    data = _json_payload(request)
    if not isinstance(data, dict):
        data = {}
    raw = data.get('config', data)
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except ValueError:
            raw = {}
    if not isinstance(raw, dict):
        raw = {}
    recipient = None
    recipient_id = data.get('recipient_id') or data.get('user_id')
    if recipient_id not in (None, '', 0, '0'):
        from django.contrib.auth import get_user_model
        try:
            recipient = get_user_model().objects.filter(pk=int(recipient_id)).first()
        except (TypeError, ValueError):
            recipient = None
    learner_name = data.get('learner_name') or data.get('sample_name') or None
    try:
        pdf = awards.render_design_preview(
            raw, recipient=recipient, learner_name=learner_name)
    except certs.DesignValidationError as exc:
        return api.create_response(request, {
            'detail': 'Please fix the highlighted design fields before previewing.',
            'errors': exc.errors,
        }, status=400)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    except Exception:
        return api.create_response(
            request, {'detail': 'Could not render the design preview.'}, status=500)
    download = bool(data.get('download'))
    filename = str(data.get('filename') or 'namets-certificate-design.pdf').replace('"', '')
    if not filename.lower().endswith('.pdf'):
        filename += '.pdf'
    return _cert_pdf_response(pdf, filename, inline=not download)


@api.get('/admin/islam/certificate-designs/{pk}', response=dict, auth=AUTH)
def admin_certificate_design_get(request, pk: int):
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not certs.can_access_certificate_studio(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    row = awards.get_design(pk)
    if row is None:
        return api.create_response(request, {'detail': 'Design not found.'}, status=404)
    return {'design': awards.design_brief(row)}


@api.post('/admin/islam/certificate-designs', response=dict, auth=AUTH)
def admin_certificate_design_create(request):
    from islamcenter import awards
    from islamcenter import certificates as certs
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    try:
        row = awards.create_named_design(request.user, data)
    except certs.DesignValidationError as exc:
        return api.create_response(request, {
            'detail': 'Please fix the highlighted design fields.',
            'errors': exc.errors,
        }, status=400)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    return {
        'saved': True,
        'design': awards.design_brief(row),
        'designs': awards.list_designs(),
    }


@api.post('/admin/islam/certificate-designs/{pk}', response=dict, auth=AUTH)
def admin_certificate_design_update(request, pk: int):
    from islamcenter import awards
    from islamcenter import certificates as certs
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    try:
        row = awards.update_named_design(request.user, pk, data)
    except certs.DesignValidationError as exc:
        return api.create_response(request, {
            'detail': 'Please fix the highlighted design fields.',
            'errors': exc.errors,
        }, status=400)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    return {
        'saved': True,
        'design': awards.design_brief(row),
        'designs': awards.list_designs(),
    }


@api.post('/admin/islam/certificate-designs/{pk}/duplicate', response=dict, auth=AUTH)
def admin_certificate_design_duplicate(request, pk: int):
    """Save as a new named design — the original row is never touched."""
    from islamcenter import awards
    from islamcenter import certificates as certs
    from islamcenter.models import CertificateCanvasDesign
    if not certs.can_design_certificate(request.user):
        return api.create_response(request, {
            'detail': 'You do not have permission to create certificate designs.'}, status=403)
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    source = awards.get_design(pk)
    config = data.get('config')
    if not isinstance(config, dict) or not (config.get('canvas') or config.get('paper_color')):
        config = dict(source.config or {}) if source is not None else {}
    payload = {
        'name': data.get('name') or (f"{(source.name if source else 'Certificate')} copy"),
        'description': data.get('description', source.description if source else ''),
        'config': config,
    }
    try:
        row = awards.create_named_design(request.user, payload)
    except certs.DesignValidationError as exc:
        return api.create_response(request, {
            'detail': 'Please fix the highlighted design fields.',
            'errors': exc.errors,
        }, status=400)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    return {
        'saved': True,
        'design': awards.design_brief(row),
        'designs': awards.list_designs(),
        'source_id': pk,
    }


@api.post('/admin/islam/certificate-designs/{pk}/delete', response=dict, auth=AUTH)
def admin_certificate_design_delete(request, pk: int):
    from islamcenter import awards
    from islamcenter import certificates as certs
    try:
        result = awards.delete_named_design(request.user, pk)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    return {**result, 'designs': awards.list_designs()}


@api.post('/admin/islam/certificate-designs/{pk}/set-default', response=dict, auth=AUTH)
def admin_certificate_design_set_default(request, pk: int):
    """Super admin only: persist this template as the studio default."""
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not getattr(request.user, 'is_superuser', False):
        return api.create_response(request, {
            'detail': 'Only a super admin can choose the default certificate template.',
            'code': 'forbidden',
        }, status=403)
    try:
        row = awards.set_site_default_design(request.user, pk)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    designs = awards.list_designs()
    return {
        'saved': True,
        'design': awards.design_brief(row),
        'designs': designs,
        'default_design_id': row.pk,
        'default_design_name': row.name,
    }


@api.get('/admin/islam/certificate-recipients/groups', response=dict, auth=AUTH)
def admin_certificate_recipient_groups(request):
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not certs.can_access_certificate_studio(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    return {'groups': awards.group_catalog(),
            'categories': [{'value': k, 'label': v}
                           for k, v in certs.AWARD_CATEGORY_CHOICES]}


@api.get('/admin/islam/certificate-recipients', response=dict, auth=AUTH)
def admin_certificate_recipients(request, group: str = 'members', q: str = '',
                                 limit: int = 300):
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not certs.can_access_certificate_studio(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    try:
        return awards.group_recipients(group, q, limit)
    except Exception:
        return {'group': group, 'group_label': group.title(), 'count': 0, 'results': []}


@api.post('/admin/islam/certificate-awards/generate', response=dict, auth=AUTH)
def admin_certificate_awards_generate(request):
    from django.core.cache import cache
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not _can_manage_certificates(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    try:
        result = awards.create_batch_awards(request.user, data)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    cache.delete('namets:admin:islam-overview')
    return {'saved': True, **result}


@api.post('/admin/islam/certificate-awards/verify', response=dict, auth=AUTH)
def admin_certificate_awards_verify(request):
    from django.core.cache import cache
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not _can_manage_certificates(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    try:
        result = awards.verify_certificates(
            request.user, data.get('ids') or data.get('id') and [data.get('id')] or [],
            data.get('decision') or data.get('action'), data.get('note') or '')
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    cache.delete('namets:admin:islam-overview')
    return {'saved': True, **result}


@api.post('/admin/islam/certificate-awards/publish', response=dict, auth=AUTH)
def admin_certificate_awards_publish(request):
    from django.core.cache import cache
    from islamcenter import awards
    from islamcenter import certificates as certs
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    if not certs.can_publish_certificates(request.user):
        return api.create_response(request, {
            'detail': 'Only the ICT Officer or an authorised certificate publisher can publish certificates.',
            'code': 'forbidden',
        }, status=403)
    ids = data.get('ids')
    if ids is None and data.get('id') not in (None, ''):
        ids = [data.get('id')]
    published = data.get('published', True)
    try:
        result = awards.publish_certificates(request.user, ids, published)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    cache.delete('namets:admin:islam-overview')
    return {'saved': True, **result}


@api.post('/admin/islam/certificate-awards/export', auth=AUTH)
def admin_certificate_awards_export(request):
    from islamcenter import awards
    from islamcenter import certificates as certs
    if not _can_manage_certificates(request.user):
        return api.create_response(request, {'detail': 'Forbidden', 'code': 'forbidden'}, status=403)
    data = _json_payload(request)
    if not isinstance(data, dict):
        return api.create_response(request, {'detail': 'Invalid JSON body.'}, status=400)
    ids = data.get('ids')
    if ids is None and data.get('id') not in (None, ''):
        ids = [data.get('id')]
    fmt = str(data.get('format') or 'pdf').strip().lower()
    try:
        blob, content_type, filename = awards.export_certificates(
            request.user, ids, fmt)
    except certs.CertificateError as exc:
        return _award_error(request, exc)
    response = HttpResponse(blob, content_type=content_type)
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    response['Content-Length'] = str(len(blob))
    response['Cache-Control'] = 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


@api.get('/admin/roles', response=dict, auth=AUTH)
def admin_roles(request):
    if not _can_assign_offices(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.core.cache import cache
    from accounts.models import Office, OfficeAssignment
    cached = cache.get('namets:admin:roles')
    if cached is not None:
        return cached
    from django.contrib.auth import get_user_model
    User = get_user_model()
    from django.contrib.auth.models import Permission
    from django.db.models import Count as DjCount, Prefetch, Q as DjQ
    offices = []
    office_rows = (Office.objects.select_related('linked_group')
                   .prefetch_related(
                       Prefetch('permissions',
                                queryset=Permission.objects.select_related('content_type')),
                       Prefetch('linked_group__permissions',
                                queryset=Permission.objects.select_related('content_type')))
                   .annotate(active_holders=DjCount(
                       'officeassignment', filter=DjQ(officeassignment__is_active=True)))
                   .order_by('-is_protected', 'name'))
    holders_by_office = {}
    for a in OfficeAssignment.objects.filter(is_active=True).select_related('user'):
        holders_by_office.setdefault(a.office_id, []).append(a)
    for office in office_rows:
        holders = holders_by_office.get(office.pk, [])[:20]
        # Effective rights: the office's own permissions plus its linked
        # group's — assignment signals add holders to that group, and
        # has_perm() honours both. Reporting only the M2M understated them.
        effective = {f'{p.content_type.app_label}.{p.codename}'
                     for p in office.permissions.all()}
        if office.linked_group_id:
            effective |= {f'{p.content_type.app_label}.{p.codename}'
                          for p in office.linked_group.permissions.all()}
        offices.append({
            'id': office.pk, 'name': office.name, 'icon': office.icon_fa,
            'description': office.description, 'duties': office.duties,
            'is_protected': office.is_protected,
            'is_custom_dashboard': office.is_custom_dashboard,
            'can_manage_all_offices': office.can_manage_all_offices,
            'rank': int(office.rank or 0),
            # app.codename (not the human-readable name) so the studio can
            # group rights by app and derive which sections an office unlocks.
            'permissions': sorted(effective),
            'holders': [{
                'id': a.user_id, 'name': a.user.get_full_name() or a.user.email,
                'email': a.user.email,
                'label': a.display_label or office.name,
            } for a in holders],
            'holder_count': office.active_holders,
        })
    payload = {
        'offices': offices,
        'totals': {
            'offices': len(offices),
            'holders': OfficeAssignment.objects.filter(is_active=True).count(),
            'members': User.objects.count(),
            'exco': User.objects.filter(kind='exco').count(),
        },
    }
    cache.set('namets:admin:roles', payload, 90)
    return payload


# ---- organization settings ------------------------------------------------
SITE_SETTING_FIELDS = (
    'default_theme', 'default_accent', 'default_accent_custom',
    'default_gold', 'default_gold_custom',
    'default_density', 'default_motion',
    'default_layout', 'site_name', 'site_tagline', 'support_email',
    'islamic_pattern', 'show_bismillah',
    'tutor_applications_open', 'membership_applications_open',
    'islamiyya_registration_open', 'tutor_evaluations_open',
    'watermark_enabled', 'browser_notifications_enabled',
    'watermark_opacity', 'print_motto', 'print_footer',
    'hero_style', 'hero_glass_headline', 'hero_glass_text',
    'loader_enabled', 'loader_style', 'loader_speed',
    'loader_adaptive', 'loader_fast_ms', 'loader_slow_ms',
    'loader_fast_seconds', 'loader_slow_seconds',
)


@api.get('/admin/settings/site', response=dict, auth=AUTH)
def admin_site_settings(request):
    if not _can_manage_site_settings(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.models import SiteSettings
    st = SiteSettings.objects.first() or SiteSettings()
    data = {}
    for field in SITE_SETTING_FIELDS:
        value = getattr(st, field, None)
        data[field] = bool(value) if isinstance(value, bool) else value
    return {'settings': data}


@api.post('/admin/settings/site', response=dict, auth=AUTH)
def admin_site_settings_save(request):
    if not _can_manage_site_settings(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from core.models import SiteSettings
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    st = SiteSettings.objects.first() or SiteSettings()
    bool_fields = {
        'islamic_pattern', 'show_bismillah', 'tutor_applications_open',
        'membership_applications_open', 'islamiyya_registration_open',
        'tutor_evaluations_open', 'watermark_enabled',
        'browser_notifications_enabled', 'loader_enabled', 'loader_adaptive',
    }
    for field in SITE_SETTING_FIELDS:
        if field not in data:
            continue
        value = data.get(field)
        if field in bool_fields:
            setattr(st, field, bool(value))
        elif field == 'watermark_opacity':
            try:
                setattr(st, field, max(3, min(30, int(value or 8))))
            except (TypeError, ValueError):
                pass
        elif field == 'default_theme' and value in ('auto', 'light', 'dark'):
            st.default_theme = value
        elif field == 'default_accent' and value in ACCENT_PRESETS:
            st.default_accent = value
        elif field == 'default_accent_custom':
            st.default_accent_custom = _clean_hex(value)
        elif field == 'default_gold' and value in GOLD_PRESETS:
            st.default_gold = value
        elif field == 'default_gold_custom':
            st.default_gold_custom = _clean_hex(value)
        elif field == 'default_density' and value in ('comfortable', 'compact', 'roomy'):
            st.default_density = value
        elif field == 'default_motion' and value in ('on', 'off'):
            st.default_motion = value
        elif field == 'default_layout' and value in ('rail', 'wide', 'compact'):
            st.default_layout = value
        elif field == 'hero_style' and value in ('slides', 'glass'):
            st.hero_style = value
        elif field == 'loader_style' and value in dict(SiteSettings.LOADER_CHOICES):
            st.loader_style = value
        elif field == 'loader_speed':
            try:
                st.loader_speed = max(50, min(200, int(value or 100)))
            except (TypeError, ValueError):
                pass
        elif field == 'loader_fast_ms':
            try:
                st.loader_fast_ms = max(20, min(5000, int(value or 150)))
            except (TypeError, ValueError):
                pass
        elif field == 'loader_slow_ms':
            try:
                st.loader_slow_ms = max(60, min(10000, int(value or 600)))
            except (TypeError, ValueError):
                pass
        elif field in ('loader_fast_seconds', 'loader_slow_seconds'):
            try:
                setattr(st, field, max(0.9, min(6.0, round(float(value), 2))))
            except (TypeError, ValueError):
                pass
        elif isinstance(value, str):
            setattr(st, field, value.strip()[:600])
    try:
        if st.loader_slow_ms <= st.loader_fast_ms + 40:
            st.loader_slow_ms = min(10000, st.loader_fast_ms + 200)
    except Exception:
        pass
    if not st.pk:
        st.save()
    else:
        st.save()
    from core.supabase_cache import queue_refresh
    queue_refresh(['home', 'about', 'contact', 'mosque'])
    # Appearance defaults changed: drop cached workspace/dashboard snapshots
    # so open studios pick up the new defaults on the next load.
    try:
        from django.contrib.auth import get_user_model
        from core.models import SiteSettings  # noqa: F401
        from django.core.cache import cache
        for uid in get_user_model().objects.filter(is_active=True).values_list('id', flat=True)[:5000]:
            cache.delete(f'namets:workspace:{uid}')
            cache.delete(f'namets:dashboard:{uid}')
    except Exception:
        pass
    return {'saved': True, 'settings': {
        field: getattr(st, field) for field in SITE_SETTING_FIELDS
    }}


@api.post('/admin/islam/path/save', response=dict, auth=AUTH)
def admin_islam_path_save(request):
    if not _can_manage_islam(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from islamcenter.models import LearningPath
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    pk = str(data.get('id') or '').strip()
    path = LearningPath.objects.filter(pk=pk).first() if pk.isdigit() else None
    if path is None:
        path = LearningPath()
    for field in ('slug', 'title', 'level', 'audience', 'description_md'):
        if field in data:
            setattr(path, field, str(data.get(field) or '').strip())
    if 'est_weeks' in data:
        try:
            path.est_weeks = max(1, int(data.get('est_weeks') or 1))
        except (TypeError, ValueError):
            pass
    if 'order' in data:
        try:
            path.order = max(0, int(data.get('order') or 0))
        except (TypeError, ValueError):
            pass
    if 'is_published' in data:
        path.is_published = bool(data.get('is_published'))
    if not path.slug or not path.title:
        return api.create_response(request, {'detail': 'Slug and title are required.'}, status=400)
    path.save()
    from core.supabase_cache import queue_refresh
    queue_refresh(['islam-paths', 'islam-stats'])
    from django.core.cache import cache
    cache.delete('namets:admin:islam-overview')
    return {'saved': True, 'path': {
        'id': path.pk, 'slug': path.slug, 'title': path.title,
        'level': path.level, 'audience': path.audience,
        'est_weeks': path.est_weeks, 'is_published': path.is_published,
        'order': path.order, 'module_count': path.modules.count(),
    }}


# ---------------------------------------------------------------------------
# Memo routing policy & rank rules (Settings hub → Memo routing)
# ---------------------------------------------------------------------------
def _office_brief_rows():
    from accounts.models import Office
    return [
        {'id': o.pk, 'name': o.name, 'rank': int(o.rank or 0),
         'icon': o.icon_fa, 'is_protected': o.is_protected}
        for o in Office.objects.order_by('-rank', 'name')
    ]


def _audit_admin(user, action, model, target_id, label, changes=None):
    try:
        from governance.models import AuditLog
        AuditLog.objects.create(
            user=user if getattr(user, 'pk', None) else None,
            action=action, target_model=model, target_id=target_id,
            object_repr=(label or '')[:300], changes=changes or {})
    except Exception:
        pass


def _memo_policy_payload():
    from memos.models import MemoPolicy, MemoRouteRule
    policy = MemoPolicy.current()
    rules = [r.as_dict() for r in
             MemoRouteRule.objects.select_related('sender_office', 'recipient_office')
             .order_by('priority', 'id')]
    return {
        'policy': policy.as_dict(),
        'rules': rules,
        'offices': _office_brief_rows(),
        'kinds': [
            {'value': 'internal', 'label': 'Internal memos'},
            {'value': 'external', 'label': 'External memos'},
            {'value': 'both', 'label': 'Both kinds'},
        ],
        'can_manage': True,
    }


@api.get('/admin/memo-policy', response=dict, auth=AUTH)
def admin_memo_policy_get(request):
    if not _can_manage_memo_policy(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    return _memo_policy_payload()


@api.post('/admin/memo-policy', response=dict, auth=AUTH)
def admin_memo_policy_save(request):
    if not _can_manage_memo_policy(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from memos.models import MemoPolicy
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    policy = MemoPolicy.current()
    fields = ('allow_exco_internal', 'allow_exco_external',
              'allow_office_internal', 'allow_office_external')
    before = {f: getattr(policy, f) for f in fields}
    for field in fields:
        if field in data:
            setattr(policy, field, bool(data.get(field)))
    policy.updated_by = request.user
    policy.save()
    _audit_admin(request.user, 'update', 'MemoPolicy', policy.pk,
                 'Memo sending policy', {
                     'before': before,
                     'after': {f: getattr(policy, f) for f in fields},
                 })
    # Sender permissions travel inside /memos/meta (uncached) and the studio
    # profile cache; clear stale workspace profile entries.
    try:
        from django.core.cache import cache
        from django.contrib.auth import get_user_model
        for uid in get_user_model().objects.filter(is_active=True).values_list('id', flat=True)[:5000]:
            cache.delete(f'namets:workspace:{uid}')
    except Exception:
        pass
    return {'saved': True, **_memo_policy_payload()}


@api.post('/admin/memo-rules', response=dict, auth=AUTH)
def admin_memo_rule_save(request):
    if not _can_manage_memo_policy(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from memos.models import MemoRouteRule
    from accounts.models import Office
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    rule_id = str(data.get('id') or '').strip()
    rule = MemoRouteRule.objects.filter(pk=int(rule_id)).first() if rule_id.isdigit() else None
    created = rule is None
    if rule is None:
        rule = MemoRouteRule()
    label = str(data.get('label', rule.label if not created else '') or '').strip()
    if not label:
        return api.create_response(request, {'detail': 'Give the rule a short label.'}, status=400)
    kind = str(data.get('kind', rule.kind if not created else 'internal') or 'internal').strip().lower()
    if kind not in dict(MemoRouteRule.KIND_CHOICES):
        return api.create_response(request, {'detail': 'Choose internal, external or both kinds.'}, status=400)

    def _office_from(raw, current):
        if raw in (None, ''):
            return None
        try:
            oid = int(raw)
        except (TypeError, ValueError):
            raise ValueError('Choose a valid office.')
        if oid == 0:
            return None
        office = Office.objects.filter(pk=oid).first()
        if office is None:
            raise ValueError('The selected office no longer exists.')
        return office

    try:
        sender_office = _office_from(
            data.get('sender_office', rule.sender_office_id if not created else None),
            rule.sender_office)
        recipient_office = _office_from(
            data.get('recipient_office', rule.recipient_office_id if not created else None),
            rule.recipient_office)
    except ValueError as exc:
        return api.create_response(request, {'detail': str(exc)}, status=400)
    if sender_office and recipient_office and sender_office.pk == recipient_office.pk:
        return api.create_response(
            request, {'detail': 'Sender and recipient offices must be different for a scoped rule.'},
            status=400)

    def _int_field(key, default, lo=0, hi=999):
        raw = data.get(key, default if not created else default)
        try:
            return max(lo, min(hi, int(raw if raw not in (None, '') else default)))
        except (TypeError, ValueError):
            return default

    rule.label = label[:140]
    rule.kind = kind
    rule.sender_office = sender_office
    rule.sender_min_rank = _int_field('sender_min_rank', 0)
    rule.recipient_office = recipient_office
    rule.recipient_min_rank = _int_field('recipient_min_rank', 0)
    rule.allow = bool(data.get('allow', True if created else rule.allow))
    rule.is_active = bool(data.get('is_active', True if created else rule.is_active))
    rule.priority = _int_field('priority', 10)
    if created:
        rule.created_by = request.user
    rule.save()
    _audit_admin(request.user, 'create' if created else 'update',
                 'MemoRouteRule', rule.pk, rule.label, {
                     'kind': rule.kind, 'sender_office': rule.sender_office_id,
                     'sender_min_rank': rule.sender_min_rank,
                     'recipient_office': rule.recipient_office_id,
                     'recipient_min_rank': rule.recipient_min_rank,
                     'allow': rule.allow, 'is_active': rule.is_active,
                     'priority': rule.priority,
                 })
    from memos.services import invalidate_memo_caches
    try:
        from django.contrib.auth import get_user_model
        invalidate_memo_caches(list(get_user_model().objects.filter(
            is_active=True, kind='exco')[:500]))
    except Exception:
        pass
    return {'saved': True, 'created': created, 'rule': rule.as_dict(),
            **_memo_policy_payload()}


@api.post('/admin/memo-rules/{int:rule_id}/delete', response=dict, auth=AUTH)
def admin_memo_rule_delete(request, rule_id: int):
    if not _can_manage_memo_policy(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from memos.models import MemoRouteRule
    rule = MemoRouteRule.objects.filter(pk=rule_id).first()
    if rule is None:
        return api.create_response(request, {'detail': 'Rule not found.'}, status=404)
    label = rule.label
    rule.delete()
    _audit_admin(request.user, 'delete', 'MemoRouteRule', rule_id, label)
    return {'deleted': True, **_memo_policy_payload()}


@api.post('/admin/roles/rank', response=dict, auth=AUTH)
def admin_office_rank_save(request):
    if not _can_assign_offices(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from accounts.models import Office
    from django.core.cache import cache
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    office_id = str(data.get('office_id') or data.get('id') or '').strip()
    office = Office.objects.filter(pk=int(office_id)).first() if office_id.isdigit() else None
    if office is None:
        return api.create_response(request, {'detail': 'Office not found.'}, status=404)
    try:
        rank = max(0, min(99, int(data.get('rank') or 0)))
    except (TypeError, ValueError):
        return api.create_response(request, {'detail': 'Rank must be a number from 0 to 99.'}, status=400)
    before = int(office.rank or 0)
    office.rank = rank
    office.save(update_fields=['rank'])
    cache.delete('namets:admin:roles')
    _audit_admin(request.user, 'update', 'Office', office.pk, office.name, {
        'rank': {'from': before, 'to': rank}})
    return {'saved': True, 'office': {
        'id': office.pk, 'name': office.name, 'rank': rank}}


# ---------------------------------------------------------------------------
# ICT Support / complaints inbox (staff, ICT officers and admins)
# ---------------------------------------------------------------------------
@api.get('/admin/support', response=dict, auth=AUTH)
def admin_support_list(request, status: str = '', q: str = ''):
    if not _can_manage_support(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.db.models import Count
    from ict.models import SupportRequest
    from ict.services import support_request_dict
    qs = SupportRequest.objects.select_related('handled_by').all()
    status = (status or '').strip().lower()
    valid_statuses = {key for key, _ in SupportRequest.STATUS_CHOICES}
    if status and status in valid_statuses:
        qs = qs.filter(status=status)
    query = (q or '').strip()
    if query:
        qs = qs.filter(
            Q(email__icontains=query) | Q(full_name__icontains=query) |
            Q(identifier__icontains=query) | Q(subject__icontains=query) |
            Q(details__icontains=query) | Q(admin_notes__icontains=query))
    raw_counts = dict(SupportRequest.objects.values_list('status').annotate(n=Count('pk')))
    counts = {'all': sum(raw_counts.values())}
    for key in valid_statuses:
        counts[key] = raw_counts.get(key, 0)
    return {
        'results': [support_request_dict(obj) for obj in qs[:200]],
        'counts': counts,
        'status_choices': [
            {'value': key, 'label': label} for key, label in SupportRequest.STATUS_CHOICES],
    }


@api.post('/admin/support/{request_id}/update', response=dict, auth=AUTH)
def admin_support_update(request, request_id: int):
    if not _can_manage_support(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from ict.models import SupportRequest
    from ict.services import support_request_dict
    obj = SupportRequest.objects.filter(pk=request_id).first()
    if obj is None:
        return api.create_response(request, {'detail': 'Support request not found.'}, status=404)
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    valid_statuses = {key for key, _ in SupportRequest.STATUS_CHOICES}
    if 'status' in data:
        new_status = str(data.get('status') or '').strip().lower()
        if new_status not in valid_statuses:
            return api.create_response(request, {'detail': 'Choose a valid status.'}, status=400)
        obj.status = new_status
        if new_status in ('resolved', 'closed'):
            from django.utils import timezone as _tz
            obj.resolved_at = obj.resolved_at or _tz.now()
        else:
            obj.resolved_at = None
    if 'admin_notes' in data:
        obj.admin_notes = str(data.get('admin_notes') or '').strip()[:6000]
    note = str(data.get('append_note') or '').strip()[:1000]
    if note:
        from django.utils import timezone as _tz
        stamp = _tz.localtime().strftime('%d %b %Y, %H:%M')
        line = f'[{stamp}] {note}'
        obj.admin_notes = f'{obj.admin_notes}\n{line}'.strip() if obj.admin_notes else line
    obj.handled_by = request.user
    obj.save()
    _audit_admin(request.user, 'update', 'SupportRequest', obj.pk, str(obj), {
        'status': obj.status, 'notified': False})
    return {'saved': True, 'request': support_request_dict(obj)}


@api.post('/admin/support/{request_id}/notify', response=dict, auth=AUTH)
def admin_support_notify(request, request_id: int):
    if not _can_manage_support(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.utils import timezone as _tz
    from ict.models import SupportRequest
    from ict.services import send_support_update_email, support_request_dict
    obj = SupportRequest.objects.filter(pk=request_id).first()
    if obj is None:
        return api.create_response(request, {'detail': 'Support request not found.'}, status=404)
    data = _json_payload(request) or {}
    subject = str(data.get('subject') or '').strip()[:200]
    message = str(data.get('message') or '').strip()[:4000]
    try:
        sent = send_support_update_email(obj, subject, message)
    except Exception:
        sent = False
    if not sent:
        return api.create_response(request, {
            'detail': 'The notification email could not be sent right now. Please try again.'}, status=502)
    obj.notified_at = _tz.now()
    if obj.status == 'open':
        obj.status = 'in_review'
    obj.handled_by = request.user
    obj.save(update_fields=['notified_at', 'status', 'handled_by', 'updated_at'])
    _audit_admin(request.user, 'update', 'SupportRequest', obj.pk, str(obj), {
        'notification_sent': True, 'subject': subject or 'Support update'})
    return {'sent': True, 'request': support_request_dict(obj)}


@api.post('/admin/support/{request_id}/reset-password', response=dict, auth=AUTH)
def admin_support_reset_password(request, request_id: int):
    if not _can_manage_support(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.contrib.auth import get_user_model
    from django.utils import timezone as _tz
    from ict.models import SupportRequest
    from ict.services import send_password_reset_email, support_request_dict
    obj = SupportRequest.objects.filter(pk=request_id).first()
    if obj is None:
        return api.create_response(request, {'detail': 'Support request not found.'}, status=404)
    user = get_user_model().objects.filter(email__iexact=obj.email).first()
    if user is None:
        return api.create_response(request, {
            'detail': f'No NAMETS account is registered with {obj.email}.'}, status=404)
    try:
        sent = send_password_reset_email(user)
    except Exception:
        sent = False
    if not sent:
        return api.create_response(request, {
            'detail': 'The password reset email could not be sent right now. Please try again.'}, status=502)
    obj.notified_at = _tz.now()
    if obj.status == 'open':
        obj.status = 'in_review'
    obj.handled_by = request.user
    obj.save(update_fields=['notified_at', 'status', 'handled_by', 'updated_at'])
    _audit_admin(request.user, 'update', 'SupportRequest', obj.pk, str(obj), {
        'password_reset_email': True, 'target_user_id': user.pk})
    return {'sent': True, 'detail': f'Password reset email sent to {obj.email}.',
            'request': support_request_dict(obj)}


@api.post('/admin/support/{request_id}/verify-email', response=dict, auth=AUTH)
def admin_support_verify_email(request, request_id: int):
    if not _can_manage_support(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from django.contrib.auth import get_user_model
    from django.utils import timezone as _tz
    from ict.models import SupportRequest
    from ict.services import send_verification_approved_email, support_request_dict
    obj = SupportRequest.objects.filter(pk=request_id).first()
    if obj is None:
        return api.create_response(request, {'detail': 'Support request not found.'}, status=404)
    user = get_user_model().objects.filter(email__iexact=obj.email).first()
    if user is None:
        return api.create_response(request, {
            'detail': f'No NAMETS account is registered with {obj.email}.'}, status=404)
    if not getattr(user, 'email_verified', False):
        user.email_verified = True
        user.save(update_fields=['email_verified'])
    try:
        sent = send_verification_approved_email(user)
    except Exception:
        sent = False
    if sent:
        obj.notified_at = _tz.now()
    obj.status = 'resolved'
    obj.resolved_at = obj.resolved_at or _tz.now()
    obj.handled_by = request.user
    obj.save(update_fields=['notified_at', 'status', 'resolved_at', 'handled_by', 'updated_at'])
    _audit_admin(request.user, 'update', 'SupportRequest', obj.pk, str(obj), {
        'email_verified': True, 'notification_sent': sent, 'target_user_id': user.pk})
    return {
        'verified': True, 'sent': bool(sent),
        'detail': ('Email verified and confirmation sent to ' + obj.email + '.') if sent
                  else 'Email verified, but the confirmation email could not be sent.',
        'request': support_request_dict(obj),
    }


# ---------------------------------------------------------------------------
# Mosque showcase: info, cover photo & slideshow photos (DB-backed)
# ---------------------------------------------------------------------------
def _mosque_photo_dict(photo):
    return {
        'id': photo.pk,
        'kind': photo.kind,
        'kind_label': photo.get_kind_display(),
        'caption': photo.caption or '',
        'order': photo.order,
        'is_active': photo.is_active,
        'url': photo.url,
        'filename': photo.filename or '',
        'content_type': photo.content_type or '',
        'size': photo.size,
        'created_at': photo.created_at.isoformat() if photo.created_at else None,
        'uploaded_by': (
            (photo.uploaded_by.get_full_name() or '').strip() or photo.uploaded_by.email
        ) if photo.uploaded_by_id else '',
    }


def _mosque_admin_payload():
    from communications.models import MosqueInfo, MosquePhoto, MosqueRule
    m = MosqueInfo.objects.first()
    photos = [_mosque_photo_dict(p) for p in
              MosquePhoto.objects.select_related('uploaded_by').defer('image')
              .order_by('kind', 'order', '-created_at', '-pk')]
    brief = _mosque_public_brief()
    return {
        'info': {
            'location': m.location if m else '',
            'description': m.description if m else '',
            'imam_name': m.imam_name if m else '',
            'imam_phone': m.imam_phone if m else '',
            'imam_email': m.imam_email if m else '',
            'chairman_name': m.chairman_name if m else '',
            'chairman_phone': m.chairman_phone if m else '',
            'chairman_email': m.chairman_email if m else '',
            'contact_email': m.contact_email if m else '',
            'contact_phone': m.contact_phone if m else '',
        },
        'photos': photos,
        'cover': next((p for p in photos if p['kind'] == 'cover' and p['is_active']), None),
        'slides': [p for p in photos if p['kind'] == 'slide'],
        'public': brief,
        'rules': [
            {'id': r.pk, 'title': r.title, 'content': r.content, 'is_active': r.is_active}
            for r in MosqueRule.objects.order_by('id')
        ],
    }


def _sniff_image(data, fallback=''):
    if data[:3] == b'\xff\xd8\xff':
        return 'image/jpeg'
    if data[:8] == b'\x89PNG\r\n\x1a\n':
        return 'image/png'
    if data[:6] in (b'GIF87a', b'GIF89a'):
        return 'image/gif'
    if len(data) >= 12 and data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'image/webp'
    return ''


@api.get('/admin/mosque', response=dict, auth=AUTH)
def admin_mosque_get(request):
    if not _can_manage_mosque(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    return {'can_manage': True, **_mosque_admin_payload()}


@api.post('/admin/mosque/info', response=dict, auth=AUTH)
def admin_mosque_info_save(request):
    if not _can_manage_mosque(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from communications.models import MosqueInfo
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    info = MosqueInfo.objects.first() or MosqueInfo()
    info_fields = (
        'location', 'description', 'imam_name', 'imam_phone', 'imam_email',
        'chairman_name', 'chairman_phone', 'chairman_email',
        'contact_email', 'contact_phone')
    before = {f: getattr(info, f, '') for f in info_fields}
    for field, limit in (
        ('location', 200), ('description', 3000), ('imam_name', 120),
        ('imam_phone', 40), ('imam_email', 254),
        ('chairman_name', 120), ('chairman_phone', 40), ('chairman_email', 254),
        ('contact_email', 254), ('contact_phone', 40),
    ):
        if field in data:
            setattr(info, field, str(data.get(field) or '').strip()[:limit])
    info.save()
    _audit_admin(request.user, 'update', 'MosqueInfo', info.pk, 'Mosque information', {
        'before': before,
        'after': {f: getattr(info, f, '') for f in before},
    })
    from core.supabase_cache import queue_refresh
    queue_refresh(['home', 'about', 'contact', 'mosque'])
    return {'saved': True, **_mosque_admin_payload()}


@api.post('/admin/mosque/photos', response=dict, auth=AUTH)
def admin_mosque_photo_upload(request):
    if not _can_manage_mosque(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from communications.models import MosquePhoto
    upload = request.FILES.get('image') or request.FILES.get('photo') or request.FILES.get('file')
    if upload is None:
        return api.create_response(request, {'detail': 'Choose an image to upload.'}, status=400)
    if upload.size > 12 * 1024 * 1024:
        return api.create_response(request, {'detail': 'Images must be 12 MB or smaller.'}, status=400)
    data = upload.read()
    if not data:
        return api.create_response(request, {'detail': 'That image file is empty.'}, status=400)
    ctype = _sniff_image(data)
    if not ctype:
        return api.create_response(
            request, {'detail': 'Upload a JPG, PNG, GIF or WebP image.'}, status=400)
    kind = str(request.POST.get('kind') or MosquePhoto.KIND_SLIDE).strip().lower()
    if kind not in (MosquePhoto.KIND_COVER, MosquePhoto.KIND_SLIDE):
        kind = MosquePhoto.KIND_SLIDE
    caption = str(request.POST.get('caption') or '').strip()[:200]
    try:
        order = max(0, min(999, int(request.POST.get('order') or 0)))
    except (TypeError, ValueError):
        order = 0
    is_active = str(request.POST.get('is_active') or '1').strip().lower() not in (
        '0', 'false', 'no', 'off')
    if kind == MosquePhoto.KIND_COVER and is_active:
        MosquePhoto.objects.filter(kind=MosquePhoto.KIND_COVER, is_active=True).update(is_active=False)
    photo = MosquePhoto.objects.create(
        image=data, filename=(upload.name or 'mosque.jpg')[:255],
        content_type=ctype, size=len(data), caption=caption, kind=kind,
        order=order, is_active=is_active, uploaded_by=request.user)
    _audit_admin(request.user, 'create', 'MosquePhoto', photo.pk,
                 f'Mosque {kind} photo', {
                     'kind': kind, 'filename': photo.filename,
                     'size': photo.size, 'caption': caption})
    from core.supabase_cache import queue_refresh
    queue_refresh(['home', 'mosque'])
    return {'saved': True, 'photo': _mosque_photo_dict(photo),
            **_mosque_admin_payload()}


@api.post('/admin/mosque/photos/{int:photo_id}', response=dict, auth=AUTH)
def admin_mosque_photo_update(request, photo_id: int):
    if not _can_manage_mosque(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from communications.models import MosquePhoto
    photo = MosquePhoto.objects.filter(pk=photo_id).first()
    if photo is None:
        return api.create_response(request, {'detail': 'Photo not found.'}, status=404)
    data = _json_payload(request)
    if data is None:
        return api.create_response(request, {'detail': 'Invalid JSON'}, status=400)
    changes = {}
    if 'caption' in data:
        photo.caption = str(data.get('caption') or '').strip()[:200]
        changes['caption'] = photo.caption
    if 'order' in data:
        try:
            photo.order = max(0, min(999, int(data.get('order') or 0)))
        except (TypeError, ValueError):
            pass
        changes['order'] = photo.order
    if 'is_active' in data:
        photo.is_active = bool(data.get('is_active'))
        changes['is_active'] = photo.is_active
    if 'kind' in data and data.get('kind') in (MosquePhoto.KIND_COVER, MosquePhoto.KIND_SLIDE):
        new_kind = data.get('kind')
        if new_kind == MosquePhoto.KIND_COVER and photo.is_active:
            MosquePhoto.objects.filter(
                kind=MosquePhoto.KIND_COVER, is_active=True
            ).exclude(pk=photo.pk).update(is_active=False)
        photo.kind = new_kind
        changes['kind'] = new_kind
    photo.save()
    _audit_admin(request.user, 'update', 'MosquePhoto', photo.pk,
                 f'Mosque {photo.kind} photo', changes)
    from core.supabase_cache import queue_refresh
    queue_refresh(['home', 'mosque'])
    return {'saved': True, 'photo': _mosque_photo_dict(photo),
            **_mosque_admin_payload()}


@api.post('/admin/mosque/photos/{int:photo_id}/delete', response=dict, auth=AUTH)
def admin_mosque_photo_delete(request, photo_id: int):
    if not _can_manage_mosque(request.user):
        return api.create_response(request, {'detail': 'Forbidden'}, status=403)
    from communications.models import MosquePhoto
    photo = MosquePhoto.objects.filter(pk=photo_id).first()
    if photo is None:
        return api.create_response(request, {'detail': 'Photo not found.'}, status=404)
    label = f'Mosque {photo.kind} photo'
    photo.delete()
    _audit_admin(request.user, 'delete', 'MosquePhoto', photo_id, label)
    from core.supabase_cache import queue_refresh
    queue_refresh(['home', 'mosque'])
    return {'deleted': True, **_mosque_admin_payload()}
