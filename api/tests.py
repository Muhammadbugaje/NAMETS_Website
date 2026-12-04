"""Phase 3 — Django Ninja API v1 tests (D2/C1: Django stays the brain).

Security contract locked here:
  - /me, /results, /notifications, /cbt/* require an authenticated session (401/403 otherwise).
  - CBT question payloads NEVER contain `correct_option` or `explanation` (A-005
    answer-key rule — this is the API-side twin of the CI HTML scan).
  - Announcement content is sanitised server-side (S-05 defense-in-depth for
    API consumers that render raw).
"""
from django.test import Client, TestCase

from academics.models import CBTCourse, Course, QuestionBank
from communications.models import Announcement
from core.models import SiteSettings
from django.contrib.auth import get_user_model

User = get_user_model()


class ApiSmokeTests(TestCase):
    def setUp(self):
        self.c = Client()

    def test_health_is_public(self):
        r = self.c.get('/api/v1/health')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['status'], 'ok')

    def test_openapi_schema_served(self):
        r = self.c.get('/api/v1/openapi.json')
        self.assertEqual(r.status_code, 200)
        paths = r.json()['paths']
        self.assertIn('/api/v1/health', paths)
        self.assertIn('/api/v1/courses', paths)

    def test_courses_list_public(self):
        Course.objects.create(name='Tajweed', slug='tajweed', description='x', is_active=True)
        Course.objects.create(name='Hidden', slug='hidden', description='x', is_active=False)
        r = self.c.get('/api/v1/courses')
        self.assertEqual(r.status_code, 200)
        names = [c['name'] for c in r.json()['results']]
        self.assertIn('Tajweed', names)
        self.assertNotIn('Hidden', names)

    def test_events_list_public(self):
        from django.utils import timezone
        from datetime import timedelta
        from events.models import Event
        now = timezone.now()
        Event.objects.create(
            title='Eid Program', slug='eid-program', location='Hall',
            start_datetime=now + timedelta(days=5), end_datetime=now + timedelta(days=5, hours=3),
            is_active=True,
        )
        r = self.c.get('/api/v1/events')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['results'][0]['title'], 'Eid Program')


class ApiAuthTests(TestCase):
    def setUp(self):
        self.c = Client()
        self.user = User.objects.create_user(email='s@b.co', password='Correct-horse-9')

    def test_me_requires_auth(self):
        r = self.c.get('/api/v1/me')
        self.assertIn(r.status_code, (401, 403), 'anonymous must not read profile')

    def test_me_returns_profile_when_logged_in(self):
        self.c.force_login(self.user)
        r = self.c.get('/api/v1/me')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['email'], 's@b.co')

    def test_results_requires_auth(self):
        r = self.c.get('/api/v1/results')
        self.assertIn(r.status_code, (401, 403))

    def test_notifications_requires_auth(self):
        r = self.c.get('/api/v1/notifications')
        self.assertIn(r.status_code, (401, 403))


class ApiCbtAnswerKeyTests(TestCase):
    """A-005: the API must never leak correct answers or explanations."""

    def setUp(self):
        self.c = Client()
        self.user = User.objects.create_user(email='c@b.co', password='Correct-horse-9')
        self.course = CBTCourse.objects.create(name='Wudu 101', slug='wudu-101', is_active=True)
        QuestionBank.objects.create(
            course=self.course, question_text='How many times?',
            option_a='3', option_b='4', option_c='5', option_d='7',
            correct_option='b', explanation='The answer is four.',
            is_active=True,
        )

    def test_questions_payload_has_no_answer_key(self):
        self.c.force_login(self.user)
        r = self.c.get('/api/v1/cbt/questions', {'course': 'wudu-101'})
        self.assertEqual(r.status_code, 200)
        raw = r.content.decode()
        self.assertNotIn('correct_option', raw, 'answer key leaked to API')
        self.assertNotIn('The answer is four.', raw, 'explanation leaked to API')
        item = r.json()['results'][0]
        self.assertEqual(item['question_text'], 'How many times?')
        self.assertIn('option_a', item)

    def test_cbt_courses_requires_auth(self):
        r = self.c.get('/api/v1/cbt/courses')
        self.assertIn(r.status_code, (401, 403))


class ApiContentSafetyTests(TestCase):
    def setUp(self):
        self.c = Client()

    def test_announcement_content_sanitised(self):
        Announcement.objects.create(
            title='Notice', slug='notice',
            content='<p>Join us</p><script>alert(1)</script>',
        )
        r = self.c.get('/api/v1/announcements')
        self.assertEqual(r.status_code, 200)
        raw = r.content.decode()
        self.assertNotIn('<script>alert(1)</script>', raw)
        self.assertIn('Join us', raw)
