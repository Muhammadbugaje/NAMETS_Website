"""Route regressions found by tools/route_smoke.py (2026-12-04).

These three routes were live 500s on an empty database:
  - /events/upcoming/  -> TemplateDoesNotExist (template never existed, even in fork)
  - /events/past/      -> TemplateDoesNotExist (same)
  - /academics/courses/<slug>/evaluate/ -> NoReverseMatch: evaluation_closed.html
    reversed 'course_detail' with slug='' whenever the course wasn't in context
    (the view short-circuits to the closed page BEFORE loading the course).
"""
from django.test import Client, TestCase

from academics.models import Course


class EventsUpcomingPastTests(TestCase):
    def setUp(self):
        self.c = Client()

    def test_upcoming_events_page_renders(self):
        r = self.c.get('/events/upcoming/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'Upcoming Events')

    def test_past_events_page_renders(self):
        r = self.c.get('/events/past/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'Past Events')

    def test_upcoming_page_lists_events(self):
        from django.utils import timezone
        from events.models import Event
        from datetime import timedelta
        now = timezone.now()
        Event.objects.create(
            title='Test Event', slug='test-event',
            start_datetime=now + timedelta(days=30), end_datetime=now + timedelta(days=30, hours=2),
            location='Main Hall', is_active=True,
        )
        r = self.c.get('/events/upcoming/')
        self.assertContains(r, 'Test Event')


class EvaluationClosedTests(TestCase):
    """Empty DB = no SiteSettings = evaluations closed (the default production state)."""

    def setUp(self):
        self.c = Client()
        Course.objects.create(name='Algebra', slug='algebra', description='x', is_active=True)

    def test_closed_page_renders_without_course_in_context(self):
        r = self.c.get('/academics/courses/algebra/evaluate/')
        self.assertEqual(r.status_code, 200, 'evaluation_closed must not 500')
        self.assertContains(r, 'Evaluations Closed')
        # course IS available here (view loaded it? no — closed check runs first
        # when SiteSettings is missing; template must fall back to course list)
        self.assertContains(r, 'Browse Courses')

    def test_closed_page_links_back_when_course_reachable(self):
        """Even the no-SiteSettings path must never reverse with slug=''."""
        from core.models import SiteSettings
        SiteSettings.objects.create(tutor_evaluations_open=False)
        r = self.c.get('/academics/courses/algebra/evaluate/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'Evaluations Closed')
