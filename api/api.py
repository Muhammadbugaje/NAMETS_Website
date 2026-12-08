import json
"""Phase 3 — NAMETS API v1 (Django Ninja). Django stays the brain (C1/D2).

Conventions:
- Versioned at /api/v1/; OpenAPI auto-generated (/api/v1/openapi.json, /docs).
- Session auth (django_auth) + Supabase JWT/JWKS (AUTH) for the SPA.
- Read-heavy MVP: courses, events, announcements public; profile, results,
  notifications, CBT behind auth. CBT payloads exclude answer keys (A-005).
"""
from datetime import datetime, timezone

from django.db import connection
from django.db.models import Count, Q
from ninja import NinjaAPI
from ninja.security import django_auth
from core.supabase_auth import SupabaseJWTAuth, DjangoTokenAuth, issue_django_token

from academics.models import CBTCourse, Course, QuestionBank, Result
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
        data['image'] = _media(e.image)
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
            'image': _media(a.image),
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
            'primary_text': s.primary_button_text,
            'primary_url': s.primary_button_url,
            'secondary_text': s.secondary_button_text,
            'secondary_url': s.secondary_button_url,
        }
        for s in HeroSlide.active()[:5]
    ]

    featured = get_featured_events().first()
    from community.selectors import get_featured_patron  # same helper the homepage uses
    from communications.selectors import get_active_donation_campaigns
    from gallery.selectors import get_recent_gallery_images
    patron = get_featured_patron()
    campaigns = list(get_active_donation_campaigns()[:1])
    gallery_images = list(get_recent_gallery_images(8))
    return {
        'hero_slides': slides,
        'prayer': prayer,
        'pinned_announcements': [
            {'id': a.id, 'title': a.title, 'slug': a.slug,
             'category': a.category, 'image': _media(a.image),
             'content': clean_html(a.content or '')}
            for a in get_pinned_announcements()[:3]
        ],
        'featured_event': (
            {'id': featured.id, 'title': featured.title,
             'slug': featured.slug, 'start_datetime': featured.start_datetime,
             'location': featured.location} if featured else None),
        'upcoming_events': [
            {'id': e.id, 'title': e.title, 'slug': e.slug,
             'start_datetime': e.start_datetime, 'location': e.location}
            for e in get_upcoming_events()[:3]
        ],
        'upcoming_sessions': [
            {'id': x.id, 'title': x.title, 'course': x.course.name,
             'date': x.date, 'start_time': x.start_time, 'location': x.location}
            for x in get_upcoming_sessions()[:5]
        ],
        'recent_lost_found': [
            {'id': i.id, 'title': i.title, 
             'description': i.description, 'image': _media(i.image),
             'status': i.status,
             'status_display': i.get_status_display()}
            for i in get_recent_unclaimed(limit=1)
        ],
        'featured_patron': (
            {'id': patron.pk, 'name': patron.name,
             'designation': patron.designation, 'bio': patron.bio,
             'image': _media(patron.image)} if patron else None),
        'active_campaigns': [
            {'id': c.pk, 'title': c.title, 'description': c.description,
             'goal_amount': str(c.goal_amount)} for c in campaigns],
        'recent_gallery_images': [
            {'id': g.pk, 'image': _media(g.image), 'caption': g.caption or '',
             'gallery': g.gallery.title, 'gallery_id': g.gallery_id} for g in gallery_images],
    }


def _media(field):
    """URL for an ImageField/CloudinaryField value ('' when empty)."""
    try:
        return field.url if field else ''
    except Exception:
        return ''


@api.get('/announcements/{slug}', response=dict, auth=None)
def announcement_detail(request, slug):
    a = Announcement.objects.filter(slug=slug, is_active=True).first()
    if not a:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {
        'id': a.id, 'title': a.title, 'slug': a.slug, 'category': a.category,
        'publish_at': a.publish_at, 'image': _media(a.image),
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
        'location': e.location, 'image': _media(e.image),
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
                    'photo': _media(t.photo)} for t in c.tutors.all()],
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


@api.get('/exams/{exam_id}', response=dict, auth=None)
def exam_detail_api(request, exam_id: int, student: str = ''):
    from academics.models import Evaluation
    ev = (Evaluation.objects.filter(pk=exam_id, is_active=True)
          .select_related('course').first())
    if not ev:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    results = ev.results.all().order_by('student_name')
    if student:
        results = results.filter(student_name__icontains=student)
    return {
        'id': ev.id, 'title': ev.title, 'description': ev.description,
        'date': ev.date, 'total_marks': str(ev.total_marks),
        'course_name': ev.course.name, 'course_slug': ev.course.slug,
        'results': [{
            'id': r.id, 'student_name': r.student_name,
            'registration_number': r.registration_number,
            'marks_obtained': str(r.marks_obtained), 'grade': r.grade,
            'remarks': r.remarks,
        } for r in results[:500]],
    }


@api.get('/patrons', response=dict, auth=None)
def patrons(request):
    from community.models import Patron
    qs = Patron.objects.filter(is_active=True).order_by('hierarchy_order', 'name')
    return {'results': [
        {'id': x.pk, 'name': x.name, 'slug': x.slug,
         'designation': x.designation, 'bio': x.bio,
         'image': _media(x.image)} for x in qs]}


@api.get('/executives', response=dict, auth=None)
def executives(request):
    from community.models import Executive, ExecutiveYear
    qs = (Executive.objects.filter(is_active=True).select_related('year')
          .order_by('year__display_order', 'display_order', 'name'))
    years = [y.year_label for y in ExecutiveYear.objects.filter(is_active=True).order_by('display_order')]
    return {'results': [
        {'id': x.pk, 'name': x.name, 'role': x.role,
         'slug': getattr(x, 'slug', '') or '',
         'photo': _media(x.photo),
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
         'photo': _media(x.photo), 'github_link': x.github_link,
         'linkedin_link': x.linkedin_link} for x in qs]}


@api.get('/contributors', response=dict, auth=None)
def contributors(request):
    from community.models import WebsiteContributor
    qs = WebsiteContributor.objects.filter(is_active=True).order_by('display_order', 'name')
    return {'results': [
        {'id': x.pk, 'name': x.name, 'role': x.role, 'contribution': x.contribution,
         'bio': x.bio, 'photo': _media(x.photo),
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
             'photo': _media(x.photo), 'github_link': x.github_link,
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
    qs = Gallery.objects.all().order_by('-date', '-created_at')
    out = []
    for g in qs:
        out.append({
            'id': g.pk, 'title': g.title, 'description': g.description,
            'date': g.date, 'cover_image': _media(g.cover_image),
            'images': [
                {'id': i.pk, 'image': _media(i.image), 'caption': i.caption}
                for i in g.images.all().order_by('order', 'id')],
        })
    return {'results': out}


@api.get('/lostfound', response=dict, auth=None)
def lostfound(request):
    from lostfound.models import Item
    qs = Item.objects.filter(is_active=True).order_by('-reported_at')[:200]
    return {'results': [
        {'id': x.pk, 'title': x.title, 'description': x.description,
         'image': _media(x.image), 'status': x.status, 'category': x.category,
         'reported_at': x.reported_at} for x in qs]}


@api.get('/mosque', response=dict, auth=None)
def mosque(request):
    from communications.models import MosqueInfo, MosqueRule
    from core.models import HeroSlide
    m = MosqueInfo.objects.first()
    hero = HeroSlide.active().first()
    payload = {
        'location': m.location if m else '',
        'description': m.description if m else '',
        'imam_name': m.imam_name if m else '',
        'contact_email': m.contact_email if m else '',
        'contact_phone': m.contact_phone if m else '',
        'photo': _media(m.photo) if m and getattr(m, 'photo', None) else (hero.desktop_url if hero else ''),
        'rules': [
            {'id': r.pk, 'title': r.title, 'content': r.content}
            for r in MosqueRule.objects.filter(is_active=True)
        ],
    }
    return payload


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
         'image': _media(a.image), 'published_at': a.published_at}
        for a in qs]}


@api.get('/magazines', response=dict, auth=None)
def magazines(request):
    from communications.models import MagazineIssue
    qs = MagazineIssue.objects.filter(is_active=True).order_by('-published_date')
    return {'results': [
        {'id': m.pk, 'title': m.title, 'slug': m.slug,
         'description': m.description, 'cover_image': _media(m.cover_image),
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
    return {
        'enabled': True,
        'courses': [{'id': c.pk, 'name': c.name, 'slug': getattr(c, 'slug', ''),
                     'description': getattr(c, 'description', ''),
                     'icon': getattr(c, 'icon', '') or '📘',
                     'questions': c.q_total} for c in courses],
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
                'cover': getattr(b, 'cover_url', '') or _media(getattr(b, 'cover_image', None)),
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
                'image': _media(getattr(x, 'image', None)),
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
             'image': _media(getattr(b, 'image', None))}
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
            'image': _media(i.image), 'status': i.status,
            'status_display': i.get_status_display(), 'category': i.category,
            'category_display': i.get_category_display(),
            'reported_at': i.reported_at,
            'claimed_by_name': i.claimed_by_name,
            'claimed_by_contact': i.claimed_by_contact,
            'claimed_at': i.claimed_at}


@api.get('/library/{book_id}', response=dict, auth=None)
def library_detail(request, book_id: int):
    from academics.models import Book
    b = Book.objects.filter(pk=book_id).first()
    if not b:
        return api.create_response(request, {'detail': 'Not found'}, status=404)
    return {'id': b.pk, 'title': b.title, 'author': getattr(b, 'author', ''),
            'description': getattr(b, 'description', ''),
            'cover': _media(getattr(b, 'cover', None)),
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
            'image': _media(getattr(x, 'image', None)),
            'stock': x.available_quantity}


@api.get('/business/free-claims', response=dict, auth=None)
def free_claims(request):
    from business.models import ShopItem
    qs = ShopItem.objects.filter(is_active=True, is_public=True, is_free=True,
                                  available_quantity__gt=0).order_by('-created_at')
    return {'results': [
        {'id': x.pk, 'name': x.name, 'description': x.description,
         'image': _media(getattr(x, 'image', None)),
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
         'image': _media(getattr(x, 'image', None)),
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
            'image': _media(getattr(x, 'image', None)),
            'available': x.quantity_available}


@api.get('/business/forms', response=dict, auth=None)
def sellable_forms(request):
    from business.models import SellableForm
    qs = SellableForm.objects.filter(is_active=True, is_public=True).order_by('title')
    return {'results': [
        {'id': x.pk, 'title': x.title,
         'description': getattr(x, 'description', ''),
         'price': str(getattr(x, 'price', '')),
         'image': _media(getattr(x, 'image', None))} for x in qs]}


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
    user = _django_authenticate(request, username=email, password=password)
    if user is None:
        return api.create_response(request, {'detail': 'Invalid email or password.'}, status=401)
    return {'ok': True, 'token': issue_django_token(user),
            'user': {'email': user.email, 'full_name': user.get_full_name(),
                     'email_verified': bool(getattr(user, 'email_verified', False)
                                            or user.is_staff or user.is_superuser)}}


@api.post('/auth/send-verification', response=dict, auth=AUTH)
def send_verification(request):
    """Send the NAMETS verification email (Brevo -> Gmail) for the signed-in user."""
    from django.contrib.auth.tokens import PasswordResetTokenGenerator
    from django.utils.encoding import force_str
    from django.utils.http import urlsafe_base64_encode
    user = request.user
    if _is_verified_account(user):
        return {'ok': True, 'already_verified': True}
    token = PasswordResetTokenGenerator().make_token(user, salt='namets-email-verify')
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
    if email:
        from django.contrib.auth import get_user_model
        user = get_user_model().objects.filter(email__iexact=email).first()
        if user is not None:
            link = None
            service_key = (getattr(__import__('django.conf', fromlist=['settings']).settings,
                                   'SUPABASE_SERVICE_ROLE_KEY', '') or '')
            if service_key:
                try:
                    import requests as _rq
                    from django.conf import settings as _s
                    resp = _rq.post(
                        f"{_s.SUPABASE_URL.rstrip('/')}/auth/v1/admin/generate_link",
                        headers={'apikey': service_key, 'Authorization': f'Bearer {service_key}',
                                 'Content-Type': 'application/json'},
                        json={'type': 'recovery', 'email': email,
                              'options': {'redirect_to': f"{_public_origin()}/app/reset-password"}},
                        timeout=15,
                    )
                    if resp.ok:
                        link = (resp.json().get('properties') or {}).get('action_link')
                except Exception as exc:  # fall through to NAMETS link
                    logger.warning('Supabase generate_link failed: %s', exc)
            if not link:
                from django.contrib.auth.tokens import PasswordResetTokenGenerator
                from django.utils.encoding import force_str
                from django.utils.http import urlsafe_base64_encode
                token = PasswordResetTokenGenerator().make_token(user)
                uid = urlsafe_base64_encode(force_str(user.pk).encode())
                link = f"{_public_origin()}/app/reset-password?uid={uid}&token={token}"
            _send_account_email(
                user,
                'Reset your NAMETS password',
                'Reset your password',
                'Assalamu Alaikum. We received a request to reset your NAMETS password. '
                'Tap below to choose a new password. If you did not request this, ignore this email.',
                'Reset my password', link, category='reset',
            )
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
    return {'ok': True}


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
    u = request.user
    matches = Q()
    if getattr(u, 'matric_number', ''):
        matches |= Q(registration_number=u.matric_number)
    if u.email:
        matches |= Q(student_email=u.email)
    qs = (
        Result.objects.filter(matches)
        .select_related('evaluation__course')
        .order_by('-created_at')
    )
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
    """Where a notification should take the user (SPA route)."""
    raw = (getattr(n, 'admin_link', '') or '').strip()
    if raw:
        for prefix, target in (('/dashboard', '/dashboard'),
                               ('/accounts/namets-exco', '/accounts/namets-exco/')):
            if raw.startswith(prefix):
                return target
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
    unread = Notification.objects.filter(recipient=request.user, is_read=False).count()
    return {'ok': True, 'id': n.id, 'is_read': True, 'unread': unread}


@api.post('/notifications/read-all', response=dict, auth=AUTH)
def notifications_read_all(request):
    from django.utils import timezone
    Notification.objects.filter(recipient=request.user, is_read=False).update(
        is_read=True, read_at=timezone.now())
    return {'ok': True, 'unread': 0}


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
UI_DEFAULTS = {'theme': 'auto', 'accent': 'emerald', 'density': 'comfortable',
               'motion': 'on', 'layout': 'rail'}
UI_CHOICES = {
    'theme': ('auto', 'light', 'dark'),
    'accent': ('emerald', 'gold', 'sapphire', 'teal', 'violet', 'rose'),
    'density': ('comfortable', 'compact', 'roomy'),
    'motion': ('on', 'off'),
    'layout': ('rail', 'wide', 'compact'),
}


def _ui_prefs(u):
    from core.models import SiteSettings
    st = SiteSettings.objects.first()
    ui = dict(UI_DEFAULTS)
    if st is not None:
        ui['theme'] = getattr(st, 'default_theme', 'auto') or 'auto'
        ui['accent'] = getattr(st, 'default_accent', 'emerald') or 'emerald'
    saved = (getattr(u, 'prefs', None) or {}).get('ui') or {}
    for key, value in saved.items():
        if key in UI_CHOICES and value in UI_CHOICES[key]:
            ui[key] = value
    return ui
PROFILE_REQUIRED = (
    ('department', 'Department'), ('level', 'Level'), ('gender', 'Gender'),
    ('matric_number', 'Matric number'), ('phone_number', 'Phone number'),
)


def _profile_dict(u):
    missing = [label for field, label in PROFILE_REQUIRED
               if not getattr(u, field, None)]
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
    }


@api.get('/profile', response=dict, auth=AUTH)
def get_profile(request):
    from accounts.models import Department
    return {
        'profile': _profile_dict(request.user),
        'departments': list(Department.objects.order_by('name')
                            .values('id', 'name', 'code')),
        'levels': list(LEVELS),
        'genders': [{'value': 'male', 'label': 'Male'},
                    {'value': 'female', 'label': 'Female'}],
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


@api.get('/settings', response=dict, auth=AUTH)
def get_settings(request):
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
    if isinstance(payload.get('ui'), dict):
        ui = dict(prefs.get('ui', {}))
        for key in UI_CHOICES:
            if key in payload['ui']:
                value = str(payload['ui'][key])
                if value in UI_CHOICES[key]:
                    ui[key] = value
        prefs['ui'] = ui
    u.prefs = prefs
    u.save(update_fields=['prefs'])
    return {'saved': True, 'prefs': prefs, 'ui': _ui_prefs(u),
            'dashboard_sections': _dashboard_prefs(u)}
def _dt(v):
    return v.isoformat() if v else None


@api.get('/dashboard', response=dict, auth=AUTH)
def member_dashboard(request):
    from accounts.models import OfficeAssignment
    from academics.models import (CBTAttempt, CompetitionResult,
                                  IslamiyyaRegistration, Result)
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

    result_q = Q()
    if matric:
        result_q |= Q(registration_number__iexact=matric)
    if email:
        result_q |= Q(student_email__iexact=email)
    results = (Result.objects.filter(result_q).select_related('evaluation__course')
               .order_by('-created_at')[:50] if result_q else Result.objects.none())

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
    from django.conf import settings as dj_settings
    return (getattr(dj_settings, 'PUBLIC_SITE_URL', '') or '').rstrip('/')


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


def _can_assign_offices(user):
    """Same rule as the Django reassign screen (S-05).

    Superuser, a user holding accounts.change_officeassignment directly/via a
    group, or an exco whose active office grants that permission.
    """
    if not getattr(user, 'is_authenticated', False):
        return False
    if user.is_superuser or user.has_perm('accounts.change_officeassignment'):
        return True
    from accounts.models import OfficeAssignment
    return OfficeAssignment.objects.filter(
        user=user, is_active=True,
        office__permissions__codename='change_officeassignment',
        office__permissions__content_type__app_label='accounts',
    ).exists()


def _member_card(u):
    active = u.office_assignments.filter(is_active=True).select_related('office')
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
    qs = qs.prefetch_related('office_assignments__office')[:25]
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
