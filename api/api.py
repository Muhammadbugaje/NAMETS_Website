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
from core.supabase_auth import SupabaseJWTAuth

from academics.models import CBTCourse, Course, QuestionBank, Result
from communications.models import Announcement
from core.security import clean_html
from events.models import Event
from namets_notifications.models import Notification

from . import schemas

# Phase 5: session auth for the Django-rendered pages, Supabase JWT for the SPA.
AUTH = [django_auth, SupabaseJWTAuth()]

api = NinjaAPI(
    title='NAMETS API',
    version='v1',
    description='NAMETS hybrid backend API. Public reads are open; profile, results and CBT require a session.',
    docs_url='/docs',
)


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
    page['results'] = [
        schemas.EventOut.model_validate(e).model_dump() for e in page['results']
    ]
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
            'content': clean_html(a.content or ''),
        }
        for a in page['results']
    ]
    return page


# ---------------------------------------------------------------------------
# Authenticated
# ---------------------------------------------------------------------------
@api.get('/me', response=schemas.MeOut, auth=AUTH)
def me(request):
    u = request.user
    unread = Notification.objects.filter(recipient=u, is_read=False).count()
    return {
        'id': u.id, 'email': u.email,
        'full_name': u.get_full_name() or u.username,
        'is_staff': u.is_staff,
        'unread_notifications': unread,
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


@api.get('/notifications', response=dict, auth=AUTH)
def notifications(request, limit: int = 20, offset: int = 0):
    qs = Notification.objects.filter(recipient=request.user).order_by('-created_at')
    page = _page(qs, request, limit, offset)
    page['results'] = [
        {
            'id': n.id, 'title': n.title, 'message': n.message,
            'notification_type': n.notification_type, 'is_read': n.is_read,
            'created_at': n.created_at,
        }
        for n in page['results']
    ]
    page['unread_count'] = Notification.objects.filter(
        recipient=request.user, is_read=False
    ).count()
    return page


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
