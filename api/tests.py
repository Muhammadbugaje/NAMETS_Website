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


class ProfileApiTests(TestCase):
    """A1: the signed-in member completes their own profile; nothing else."""

    def setUp(self):
        from accounts.models import Department
        self.c = Client()
        self.dept = Department.objects.create(name='Computer Engineering', code='CPE')
        self.user = User.objects.create_user(
            email='member@b.co', password='x', first_name='Amina', last_name='Bello')
        self.c.force_login(self.user)

    def test_profile_lists_missing_fields(self):
        r = self.c.get('/api/v1/profile')
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertFalse(body['profile']['complete'])
        self.assertEqual(
            set(body['profile']['missing']),
            {'Department', 'Level', 'Gender', 'Matric number', 'Phone number'})
        self.assertIn('CPE', [d['code'] for d in body['departments']])

    def test_profile_update_completes(self):
        r = self.c.post('/api/v1/profile', data={
            'department_id': self.dept.id, 'level': '300', 'gender': 'female',
            'matric_number': 'CPE/22/001', 'phone_number': '+2348012345678',
        }, content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        body = r.json()['profile']
        self.assertTrue(body['complete'])
        self.assertEqual(body['department']['code'], 'CPE')
        self.user.refresh_from_db()
        self.assertEqual(self.user.level, '300')
        self.assertEqual(self.user.gender, 'female')
        self.assertGreater(self.user.profile_completion_percentage, 0)

    def test_profile_rejects_unknown_department(self):
        r = self.c.post('/api/v1/profile',
                        data={'department_id': 99999},
                        content_type='application/json')
        self.assertEqual(r.status_code, 400)

    def test_profile_rejects_bad_level_and_gender(self):
        self.assertEqual(self.c.post('/api/v1/profile', data={'level': '999'},
                                     content_type='application/json').status_code, 400)
        self.assertEqual(self.c.post('/api/v1/profile', data={'gender': 'x'},
                                     content_type='application/json').status_code, 400)

    def test_profile_cannot_escalate_privileges(self):
        self.c.post('/api/v1/profile', data={
            'kind': 'exco', 'is_staff': True, 'is_superuser': True}, content_type='application/json')
        self.user.refresh_from_db()
        self.assertEqual(self.user.kind, 'student')
        self.assertFalse(self.user.is_staff)
        self.assertFalse(self.user.is_superuser)


class MemberDashboardApiTests(TestCase):
    """B1/B2/B9: one payload for everything that concerns the member."""

    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone
        from events.models import Event
        from namets_notifications.models import Notification

        self.c = Client()
        self.user = User.objects.create_user(
            email='dash@b.co', password='x', first_name='Sadiq', last_name='Ali')
        self.c.force_login(self.user)
        self.event = Event.objects.create(
            title='Halaqa', slug='halaqa',
            start_datetime=timezone.now() + timedelta(days=2),
            end_datetime=timezone.now() + timedelta(days=2, hours=2),
            location='Main Hall')
        Notification.objects.create(
            recipient=self.user, title='Welcome', message='Salam',
            notification_type='general')
        Notification.objects.create(
            recipient=self.user, title='Read already', message='Old',
            notification_type='event', is_read=True)
        other = User.objects.create_user(email='other@b.co', password='x')
        Notification.objects.create(
            recipient=other, title='Not mine', message='Private')

    def test_dashboard_payload_includes_notifications(self):
        r = self.c.get('/api/v1/dashboard')
        self.assertEqual(r.status_code, 200, r.content[:300])
        body = r.json()
        for key in ('profile', 'subscription', 'notifications', 'pinned_events',
                    'cbt_attempts', 'tutorials', 'class_reminders',
                    'exam_results', 'competition_results', 'purchases',
                    'applications', 'questions'):
            self.assertIn(key, body)
        titles = [n['title'] for n in body['notifications']['items']]
        self.assertIn('Welcome', titles)
        self.assertNotIn('Not mine', titles)
        self.assertEqual(body['notifications']['unread'], 1)

    def test_pin_endpoint_toggles(self):
        first = self.c.post(f'/api/v1/dashboard/pin/{self.event.id}')
        self.assertEqual(first.status_code, 200, first.content[:300])
        self.assertTrue(first.json()['pinned'])
        body = self.c.get('/api/v1/dashboard').json()
        self.assertEqual([e['event_id'] for e in body['pinned_events']],
                         [self.event.id])

        second = self.c.post(f'/api/v1/dashboard/pin/{self.event.id}')
        self.assertFalse(second.json()['pinned'])
        body = self.c.get('/api/v1/dashboard').json()
        self.assertEqual(body['pinned_events'], [])

    def test_dashboard_requires_auth(self):
        self.assertEqual(Client().get('/api/v1/dashboard').status_code, 401)


class OfficeAdminApiTests(TestCase):
    """A3/D7: admins promote an EXISTING member; no account is recreated."""

    def setUp(self):
        from accounts.models import Office
        self.admin = User.objects.create_superuser(
            email='admin@b.co', password='x', first_name='Admin')
        self.member = User.objects.create_user(
            email='candidate@b.co', password='x',
            first_name='Halima', last_name='Sani', matric_number='CPE/21/009')
        self.office = Office.objects.create(name='Welfare Officer')
        self.protected = Office.objects.create(
            name='ICT Head', is_protected=True)
        self.c = Client()
        self.c.force_login(self.admin)

    def test_regular_member_cannot_administer(self):
        self.c.force_login(self.member)
        self.assertEqual(self.c.get('/api/v1/admin/members').status_code, 403)
        r = self.c.post(f'/api/v1/admin/members/{self.member.id}/office',
                        data={'office_id': self.office.id},
                        content_type='application/json')
        self.assertEqual(r.status_code, 403)

    def test_search_finds_existing_member_by_matric_and_email(self):
        for q in ('CPE/21/009', 'candidate@b.co', 'Halima'):
            r = self.c.get('/api/v1/admin/members', {'q': q})
            self.assertEqual(r.status_code, 200)
            emails = [m['email'] for m in r.json()['results']]
            self.assertIn('candidate@b.co', emails, q)

    def test_grant_office_promotes_without_new_account(self):
        before = User.objects.count()
        r = self.c.post(f'/api/v1/admin/members/{self.member.id}/office',
                        data={'office_id': self.office.id, 'active': True},
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        self.member.refresh_from_db()
        self.assertEqual(self.member.kind, 'exco')
        self.assertTrue(self.member.office_assignments.filter(
            office=self.office, is_active=True).exists())
        self.assertEqual(User.objects.count(), before, 'no duplicate account')

    def test_detach_last_office_returns_to_student(self):
        self.c.post(f'/api/v1/admin/members/{self.member.id}/office',
                    data={'office_id': self.office.id},
                    content_type='application/json')
        r = self.c.post(f'/api/v1/admin/members/{self.member.id}/office',
                        data={'office_id': self.office.id, 'active': False},
                        content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.member.refresh_from_db()
        self.assertEqual(self.member.kind, 'student')
        self.assertFalse(self.member.office_assignments.filter(
            office=self.office, is_active=True).exists())

    def test_protected_office_needs_superuser(self):
        staff = User.objects.create_user(
            email='staff@b.co', password='x', is_staff=True)
        from accounts.models import Permission
        # staff without the change permission is not an office admin at all
        self.c.force_login(staff)
        r = self.c.post(f'/api/v1/admin/members/{self.member.id}/office',
                        data={'office_id': self.protected.id},
                        content_type='application/json')
        self.assertEqual(r.status_code, 403)

    def test_unknown_office_rejected(self):
        r = self.c.post(f'/api/v1/admin/members/{self.member.id}/office',
                        data={'office_id': 99999},
                        content_type='application/json')
        self.assertEqual(r.status_code, 404)
