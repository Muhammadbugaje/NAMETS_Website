"""Phase 3 — Django Ninja API v1 tests (D2/C1: Django stays the brain).

Security contract locked here:
  - /me, /results, /notifications, /cbt/* require an authenticated session (401/403 otherwise).
  - CBT question payloads NEVER contain `correct_option` or `explanation` (A-005
    answer-key rule — this is the API-side twin of the CI HTML scan).
  - Announcement content is sanitised server-side (S-05 defense-in-depth for
    API consumers that render raw).
"""
import json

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

    def test_subscription_can_be_managed_from_dashboard(self):
        from communications.models import Subscriber
        self.assertIsNone(self.c.get('/api/v1/dashboard').json()['subscription'])

        # Unverified accounts cannot subscribe (Site Settings gate) until verified.
        r = self.c.post('/api/v1/dashboard/subscription',
                        data=json.dumps({'action': 'subscribe'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 403, r.content[:300])
        self.user.email_verified = True
        self.user.save(update_fields=['email_verified'])

        r = self.c.post('/api/v1/dashboard/subscription',
                        data=json.dumps({'action': 'subscribe'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        sub = Subscriber.objects.get(email='dash@b.co')
        self.assertTrue(sub.is_active)
        self.assertTrue(sub.is_verified)

        r = self.c.post('/api/v1/dashboard/subscription',
                        data=json.dumps({'action': 'update',
                                        'notify_events': False}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200)
        sub.refresh_from_db()
        self.assertFalse(sub.notify_events)
        self.assertTrue(sub.notify_announcements)

        r = self.c.post('/api/v1/dashboard/subscription',
                        data=json.dumps({'action': 'unsubscribe'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200)
        sub.refresh_from_db()
        self.assertFalse(sub.is_active)

        # A different account can never touch this address.
        other = User.objects.create_user(email='other2@b.co', password='x')
        c2 = Client(); c2.force_login(other)
        r = c2.post('/api/v1/dashboard/subscription',
                    data=json.dumps({'action': 'unsubscribe'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 404)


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


class DataCentreApiTests(TestCase):
    """D1–D3: export preview/workbook, duplicate-safe import, job history."""

    def setUp(self):
        from accounts.models import Department
        self.admin = User.objects.create_superuser(
            email='data-admin@b.co', password='x', first_name='Data')
        self.department = Department.objects.create(name='Computer Engineering',
                                                    code='CPE')
        self.existing = User.objects.create_user(
            email='old@b.co', password='x', first_name='Old',
            last_name='Member', kind='student')
        self.c = Client()
        self.c.force_login(self.admin)

    def _csv(self, text):
        from django.core.files.uploadedfile import SimpleUploadedFile
        return SimpleUploadedFile('members.csv', text.encode('utf-8'),
                                  content_type='text/csv')

    def _preview_import(self, text, dataset='members'):
        return self.c.post('/api/v1/admin/data/import/preview',
                           {'dataset': dataset, 'file': self._csv(text)})

    def test_regular_member_cannot_open_data_centre(self):
        student = User.objects.create_user(email='plain@b.co', password='x')
        c = Client(); c.force_login(student)
        self.assertEqual(c.get('/api/v1/admin/data/datasets').status_code, 403)
        self.assertEqual(c.get('/api/v1/admin/data/jobs').status_code, 403)

    def test_export_preview_job_and_workbook_download(self):
        r = self.c.get('/api/v1/admin/data/export/preview',
                       {'dataset': 'members'})
        self.assertEqual(r.status_code, 200, r.content[:300])
        body = r.json()
        self.assertGreaterEqual(body['total'], 2)
        self.assertIn('Email', [c['label'] for c in body['columns']])

        r = self.c.post('/api/v1/admin/data/export',
                        data=json.dumps({'dataset': 'members'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        job = r.json()
        self.assertEqual(job['status'], 'succeeded')
        self.assertGreaterEqual(job['rows_total'], 2)

        r = self.c.get(f'/api/v1/admin/data/export/{job["id"]}/download')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.content.startswith(b'PK'))
        self.assertIn('spreadsheetml', r['Content-Type'])
        self.assertIn('attachment', r['Content-Disposition'])

        r = self.c.get('/api/v1/admin/data/jobs')
        self.assertEqual(r.status_code, 200)
        ids = [j['id'] for j in r.json()['results']]
        self.assertIn(job['id'], ids)

    def test_import_preview_detects_new_update_duplicates_and_errors(self):
        csv_text = (
            'email,first_name,last_name,matric_number,department_code\n'
            'old@b.co,New,Name,CPE/21/100,CPE\n'
            'fresh@b.co,Fresh,Person,CPE/21/101,cpe\n'
            'fresh@b.co,Duplicate,Person,CPE/21/102,CPE\n'
            'not-an-email,Bad,Row,,\n'
        )
        r = self._preview_import(csv_text)
        self.assertEqual(r.status_code, 200, r.content[:500])
        preview = r.json()['preview']
        self.assertEqual(preview['counts']['new'], 1)
        self.assertEqual(preview['counts']['update'], 1)
        self.assertEqual(preview['counts']['duplicate'], 1)
        self.assertEqual(preview['counts']['error'], 1)
        self.assertEqual(preview['rows_total'], 4)

        job_id = r.json()['job']['id']
        r = self.c.post(f'/api/v1/admin/data/import/{job_id}/confirm',
                        data=json.dumps({'mode': 'merge'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:500])
        job = r.json()['job']
        self.assertEqual(job['status'], 'succeeded')
        self.assertEqual(job['rows_inserted'], 1)
        self.assertEqual(job['rows_updated'], 1)
        self.assertEqual(job['rows_skipped'], 1)
        self.assertEqual(job['rows_failed'], 1)

        self.existing.refresh_from_db()
        self.assertEqual(self.existing.first_name, 'New')
        self.assertEqual(self.existing.department_id, self.department.id)
        created = User.objects.get(email='fresh@b.co')
        self.assertEqual(created.kind, 'student')
        self.assertEqual(created.matric_number, 'CPE/21/101')

    def test_import_skip_mode_leaves_existing_rows(self):
        csv_text = 'email,first_name\nold@b.co,Changed\nnew@b.co,Added\n'
        r = self._preview_import(csv_text)
        self.assertEqual(r.status_code, 200, r.content[:300])
        job_id = r.json()['job']['id']
        r = self.c.post(f'/api/v1/admin/data/import/{job_id}/confirm',
                        data=json.dumps({'mode': 'skip'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        self.existing.refresh_from_db()
        self.assertEqual(self.existing.first_name, 'Old')
        self.assertTrue(User.objects.filter(email='new@b.co').exists())

    def test_missing_required_column_is_rejected(self):
        r = self._preview_import('first_name,last_name\nA,B\n')
        self.assertEqual(r.status_code, 400)
        self.assertIn('Missing required column', r.json()['detail'])

    def test_import_can_be_cancelled_without_changes(self):
        r = self._preview_import('email,first_name\nold@b.co,Changed\n')
        job_id = r.json()['job']['id']
        r = self.c.post(f'/api/v1/admin/data/import/{job_id}/cancel')
        self.assertEqual(r.status_code, 200)
        self.existing.refresh_from_db()
        self.assertEqual(self.existing.first_name, 'Old')

    def test_events_import_matches_on_slug(self):
        csv_text = (
            'slug,title,start_datetime,end_datetime,location,is_active\n'
            'halaqa-2027,Weekly Halaqa,2027-01-08 17:00,2027-01-08 19:00,Main Hall,yes\n'
        )
        r = self._preview_import(csv_text, dataset='events')
        self.assertEqual(r.status_code, 200, r.content[:400])
        job_id = r.json()['job']['id']
        r = self.c.post(f'/api/v1/admin/data/import/{job_id}/confirm',
                        data=json.dumps({'mode': 'merge'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:400])
        from events.models import Event
        event = Event.objects.get(slug='halaqa-2027')
        self.assertEqual(event.location, 'Main Hall')
        self.assertTrue(event.is_active)


class NativeAuthTests(TestCase):
    """NAMETS-native email registration: instant dashboard token while
    unverified, with gated subscription until the verification link."""

    def test_register_token_reaches_dashboard_unverified(self):
        r = self.client.post('/api/v1/auth/register',
                             data=json.dumps({'name': 'New Student',
                                              'email': 'newbie@b.co',
                                              'password': 'Correct-horse-9',
                                              'terms': True}),
                             content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        token = r.json()['token']
        dash = self.client.get('/api/v1/dashboard',
                               HTTP_AUTHORIZATION=f'Bearer {token}')
        self.assertEqual(dash.status_code, 200, dash.content[:300])
        profile = dash.json()['profile']
        self.assertFalse(profile['email_verified'])
        self.assertFalse(profile['permissions']['subscribe'])
        self.assertTrue(profile['permissions']['ask'])

        sub = self.client.post('/api/v1/dashboard/subscription',
                               data=json.dumps({'action': 'subscribe'}),
                               content_type='application/json',
                               HTTP_AUTHORIZATION=f'Bearer {token}')
        self.assertEqual(sub.status_code, 403)

    def test_register_requires_terms_consent(self):
        r = self.client.post('/api/v1/auth/register',
                             data=json.dumps({'name': 'No Consent',
                                              'email': 'noconsent@b.co',
                                              'password': 'Correct-horse-9'}),
                             content_type='application/json')
        self.assertEqual(r.status_code, 400, r.content[:300])
        self.assertFalse(User.objects.filter(email__iexact='noconsent@b.co').exists())

    def test_register_rejects_existing_account(self):
        r = self.client.post('/api/v1/auth/register',
                             data=json.dumps({'name': 'New Student',
                                              'email': 'twice@b.co',
                                              'password': 'Correct-horse-9',
                                              'terms': True}),
                             content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        r2 = self.client.post('/api/v1/auth/register',
                              data=json.dumps({'name': 'New Student',
                                               'email': 'twice@b.co',
                                               'password': 'Correct-horse-9',
                                               'terms': True}),
                              content_type='application/json')
        self.assertEqual(r2.status_code, 400)

    def test_native_login_issues_token(self):
        self.client.post('/api/v1/auth/register',
                         data=json.dumps({'name': 'New Student',
                                          'email': 'loginme@b.co',
                                          'password': 'Correct-horse-9',
                                          'terms': True}),
                         content_type='application/json')
        r = self.client.post('/api/v1/auth/login',
                             data=json.dumps({'email': 'loginme@b.co',
                                              'password': 'Correct-horse-9'}),
                             content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        self.assertIn('token', r.json())


class NotificationLinkTests(TestCase):
    """Notifications carry a link so the bell/page can take the user
    straight to the item they relate to."""

    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username='notiflink', email='notiflink@b.co', password='Correct-horse-9')

    def _make(self, ntype, admin_link=''):
        from namets_notifications.models import Notification
        return Notification.objects.create(
            recipient=self.user, notification_type=ntype,
            title='T', message='M', admin_link=admin_link)

    def test_event_notification_links_to_events(self):
        self._make('event')
        self.client.force_login(self.user)
        r = self.client.get('/api/v1/notifications?limit=5')
        self.assertEqual(r.status_code, 200, r.content[:300])
        self.assertEqual(r.json()['results'][0]['link'], '/events')

    def test_admin_link_dashboard_normalized(self):
        self._make('general', admin_link='/dashboard/inbox/')
        self.client.force_login(self.user)
        r = self.client.get('/api/v1/notifications?limit=5')
        self.assertEqual(r.json()['results'][0]['link'], '/dashboard')

    def test_unknown_type_falls_back_to_notifications_page(self):
        self._make('general')
        self.client.force_login(self.user)
        r = self.client.get('/api/v1/notifications?limit=5')
        self.assertEqual(r.json()['results'][0]['link'], '/notifications')


class PublicCbtFlowTests(TestCase):
    """The TypeScript public exam: start -> begin -> autosave -> submit,
    graded server-side; answer keys never appear before submission."""

    def setUp(self):
        self.c = Client()
        SiteSettings.objects.create(cbt_enabled=True)
        self.course = CBTCourse.objects.create(
            name='Fiqh Basics', slug='fiqh-basics', icon='📘')
        for i in range(6):
            QuestionBank.objects.create(
                course=self.course, question_text=f'Question {i + 1}?',
                option_a='Right', option_b='Wrong B', option_c='Wrong C', option_d='Wrong D',
                correct_option='a', difficulty='easy', topic='Salah', is_active=True)

    def _start(self):
        return self.c.post('/api/v1/cbt/start', data=json.dumps({
            'course': 'fiqh-basics', 'difficulty': 'mixed', 'num_questions': 5,
            'student_name': 'Test Student', 'student_email': 'test@example.com',
        }), content_type='application/json')

    def test_full_flow_grades_and_saves_attempt(self):
        r = self._start()
        self.assertEqual(r.status_code, 200, r.content[:300])
        payload = r.json()
        key = payload['session_key']
        self.assertEqual(len(payload['questions']), 5)
        self.assertIsNone(payload['started_at'])
        blob = json.dumps(payload)
        self.assertNotIn('correct_option', blob)
        self.assertNotIn('explanation', blob)

        r = self.c.post(f'/api/v1/cbt/{key}/begin', data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 200)
        begun = r.json()
        self.assertIsNotNone(begun['started_at'])
        self.assertGreater(begun['time_limit_seconds'], 0)

        first = begun['questions'][0]
        r = self.c.post(f'/api/v1/cbt/{key}/answers', data=json.dumps({
            'answers': {str(first['id']): 'a'}, 'flagged': [first['id']],
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['answered'], 1)

        state = self.c.get(f'/api/v1/cbt/{key}/state')
        self.assertEqual(state.status_code, 200)
        saved = {q['id']: q for q in state.json()['questions']}[first['id']]
        self.assertEqual(saved['saved_answer'], 'a')
        self.assertTrue(saved['flagged'])

        answers = {str(q['id']): 'a' for q in begun['questions']}
        r = self.c.post(f'/api/v1/cbt/{key}/submit', data=json.dumps({
            'answers': answers, 'flagged': [first['id']],
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        result = r.json()
        self.assertEqual(result['score'], result['total'])
        self.assertEqual(result['percentage'], 100.0)
        self.assertEqual(len(result['review']), 5)
        self.assertEqual(result['review'][0]['correct_option'], 'a')

        from academics.models import CBTAttempt
        self.assertEqual(CBTAttempt.objects.count(), 1)

        # Session is consumed by submission.
        self.assertEqual(self.c.get(f'/api/v1/cbt/{key}/state').status_code, 404)

    def test_tab_switch_warning_at_threshold(self):
        key = self._start().json()['session_key']
        self.c.post(f'/api/v1/cbt/{key}/begin', data='{}', content_type='application/json')
        flags = []
        for _ in range(3):
            r = self.c.post(f'/api/v1/cbt/{key}/tab-switch', data='{}', content_type='application/json')
            flags.append(r.json()['should_warn'])
        self.assertEqual(flags, [False, False, True])

    def test_start_validation_and_disabled(self):
        r = self.c.post('/api/v1/cbt/start', data=json.dumps({
            'course': 'fiqh-basics', 'num_questions': 5,
            'student_name': '', 'student_email': 'not-an-email',
        }), content_type='application/json')
        self.assertEqual(r.status_code, 400)

        SiteSettings.objects.update(cbt_enabled=False)
        self.assertEqual(self._start().status_code, 403)


class TutorHostedCbtTests(TestCase):
    """Tutor ownership, hosted tests, eligibility, monitor (EE-Hub adaptation)."""

    def setUp(self):
        self.c = Client()
        SiteSettings.objects.create(cbt_enabled=True)
        self.admin = User.objects.create_user(email='admin@example.com', password='pw123456')
        self.admin.is_superuser = True
        self.admin.save()
        self.tutor_user = User.objects.create_user(email='tutor@example.com', password='pw123456', email_verified=True)
        self.tutor_user.matric_number = 'TUT001'
        self.tutor_user.save()
        self.other_user = User.objects.create_user(email='other@example.com', password='pw123456')
        self.other_user.matric_number = 'STU001'
        self.other_user.save()
        self.course = CBTCourse.objects.create(name='MTH101', slug='MATH101', icon='🧠')
        self.other_course = CBTCourse.objects.create(name='CHM101', slug='Chem101', icon='🧪')
        for i in range(6):
            QuestionBank.objects.create(
                course=self.course, question_text=f'Owning question {i + 1}?',
                option_a='Right', option_b='Wrong B', option_c='Wrong C', option_d='Wrong D',
                correct_option='a', difficulty='easy', topic='Limits', is_active=True)
        QuestionBank.objects.create(
            course=self.other_course, question_text='Other course question?',
            option_a='Right', option_b='Wrong B', option_c='Wrong C', option_d='Wrong D',
            correct_option='a', difficulty='easy', topic='Acids', is_active=True)
        from academics.models import Course, Tutor
        self.general = Course.objects.create(name='MATH-101', slug='math-101', description='x', is_active=True)
        self.course.course = self.general
        self.course.save(update_fields=['course'])
        tutor = Tutor.objects.create(name='Tutor One', email='tutor@example.com')
        tutor.courses.add(self.general)

    def _login(self, user):
        self.c.force_login(user)

    def test_tutor_sees_only_own_course(self):
        self._login(self.tutor_user)
        r = self.c.get('/api/v1/tutor/cbt/courses')
        self.assertEqual(r.status_code, 200, r.content[:200])
        names = [c['name'] for c in r.json()['results']]
        self.assertIn('MTH101', names)
        self.assertNotIn('CHM101', names)

    def test_tutor_cannot_touch_foreign_course(self):
        self._login(self.tutor_user)
        r = self.c.get(f'/api/v1/tutor/cbt/questions?course={self.other_course.id}')
        self.assertEqual(r.status_code, 403)
        # Nor manage another course's hosted test
        code = 'ZZTEST'
        from academics.models import HostedCBTTest
        hosted = HostedCBTTest.objects.create(
            title='Foreign test', course=self.other_course, access_code=code,
            created_by=self.admin, num_questions=5)
        r = self.c.post(f'/api/v1/tutor/cbt/hosted/{hosted.id}/status',
                        data=json.dumps({'status': 'closed'}), content_type='application/json')
        self.assertEqual(r.status_code, 403)

    def test_hosted_flow_eligibility_and_monitor(self):
        self._login(self.tutor_user)
        r = self.c.post('/api/v1/tutor/cbt/hosted', data=json.dumps({
            'title': 'Class Test 1', 'course_id': self.course.id,
            'difficulty': 'mixed', 'num_questions': 5, 'duration_minutes': 5,
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        hosted = r.json()['test']
        code = hosted['access_code']
        self.assertTrue(code)

        r = self.c.post(f"/api/v1/tutor/cbt/hosted/{hosted['id']}/eligibility/manual",
                        data=json.dumps({'reg_number': 'stu001', 'full_name': 'Stu One',
                                         'school': 'Engineering'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:200])
        self.assertEqual(r.json()['eligible_count'], 1)

        r = self.c.post(f"/api/v1/tutor/cbt/hosted/{hosted['id']}/status",
                        data=json.dumps({'status': 'live'}), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])

        self.c.logout()
        # Lookup: eligible reg passes, stranger reg does not
        info = self.c.get(f'/api/v1/cbt/hosted/lookup?code={code}&reg=STU001').json()
        self.assertTrue(info['open'])
        self.assertTrue(info['eligible'])
        bad = self.c.get(f'/api/v1/cbt/hosted/lookup?code={code}&reg=NOPE99').json()
        self.assertFalse(bad['eligible'])

        # Start as the student (anonymous + hosted code), begin, answer, monitor sees it
        r = self.c.post('/api/v1/cbt/start', data=json.dumps({
            'course': 'ignored', 'num_questions': 5, 'student_name': 'Stu One',
            'student_email': 'stu@example.com', 'hosted_code': code, 'reg_number': 'STU001',
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        payload = r.json()
        self.assertIsNotNone(payload.get('hosted'))
        key = payload['session_key']

        # Wrong reg cannot start
        r2 = self.c.post('/api/v1/cbt/start', data=json.dumps({
            'course': 'ignored', 'num_questions': 5, 'student_name': 'Bad',
            'student_email': 'bad@example.com', 'hosted_code': code, 'reg_number': 'NOPE99',
        }), content_type='application/json')
        self.assertEqual(r2.status_code, 403)

        self.c.post(f'/api/v1/cbt/{key}/begin', data='{}', content_type='application/json')
        first_q = payload['questions'][0]
        self.c.post(f'/api/v1/cbt/{key}/answers', data=json.dumps({
            'answers': {str(first_q['id']): 'a'}, 'flagged': [], 'current_question': 2,
        }), content_type='application/json')

        self._login(self.tutor_user)
        mon = self.c.get(f"/api/v1/tutor/cbt/hosted/{hosted['id']}/monitor")
        self.assertEqual(mon.status_code, 200, mon.content[:300])
        rows = mon.json()['rows']
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['reg_number'], 'STU001')
        self.assertEqual(rows[0]['status'], 'live')
        self.assertEqual(rows[0]['answered'], 1)
        self.assertEqual(rows[0]['current_question'], 2)
        self.assertEqual(rows[0]['school'], 'Engineering')
        self.assertEqual(mon.json()['counts']['live'], 1)

    def test_import_preview_validation_and_confirm(self):
        import io
        from django.core.files.uploadedfile import SimpleUploadedFile
        self._login(self.tutor_user)
        csv_text = (
            'Question,Option A,Option B,Option C,Option D,Correct,Difficulty,Topic\n'
            'What is 2 + 2?,3,4,5,6,B,easy,Maths\n'
            'Broken row,Only one,,,A,easy,Maths\n'
        )
        upload = SimpleUploadedFile('q.csv', csv_text.encode('utf-8'), content_type='text/csv')
        r = self.c.post('/api/v1/tutor/cbt/import/preview',
                        data={'course_id': str(self.course.id), 'file': upload})
        self.assertEqual(r.status_code, 200, r.content[:400])
        data = r.json()
        self.assertEqual(data['summary']['valid'], 1)
        self.assertEqual(data['summary']['invalid'], 1)
        valid_row = [x for x in data['rows'] if x['valid']][0]
        self.assertEqual(valid_row['correct'], 'b')

        before = QuestionBank.objects.filter(course=self.course).count()
        r = self.c.post('/api/v1/tutor/cbt/import/confirm',
                        data=json.dumps({'preview_key': data['preview_key']}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        self.assertEqual(r.json()['created'], 1)
        self.assertEqual(QuestionBank.objects.filter(course=self.course).count(), before + 1)

    def test_import_foreign_course_forbidden(self):
        import io
        from django.core.files.uploadedfile import SimpleUploadedFile
        self._login(self.tutor_user)
        upload = SimpleUploadedFile('q.csv', b'Question,Option A,Option B,Correct\nQ?,A,B,A\n',
                                    content_type='text/csv')
        r = self.c.post('/api/v1/tutor/cbt/import/preview',
                        data={'course_id': str(self.other_course.id), 'file': upload})
        self.assertEqual(r.status_code, 403)


class HomePayloadTests(TestCase):
    """Homepage selectors and mosque leader contact fields."""

    def test_home_patrons_limited_ordered_and_active(self):
        from community.models import Patron
        p1 = Patron.objects.create(name='First Patron', designation='A', hierarchy_order=1)
        p2 = Patron.objects.create(name='Second Patron', designation='B', hierarchy_order=2)
        p3 = Patron.objects.create(name='Third Patron', designation='C', hierarchy_order=3)
        Patron.objects.create(name='Fourth Patron', designation='D', hierarchy_order=4)
        Patron.objects.create(name='Hidden Patron', designation='E', hierarchy_order=0,
                              is_active=False)
        data = Client().get('/api/v1/home').json()
        names = [p['name'] for p in data['featured_patrons']]
        self.assertEqual(names, [p1.name, p2.name, p3.name])
        self.assertEqual(data['featured_patron']['name'], p1.name)

    def test_home_shows_six_executives_of_the_newest_session(self):
        from community.models import Executive, ExecutiveYear
        new = ExecutiveYear.objects.create(year_label='2030/2031', display_order=0)
        old = ExecutiveYear.objects.create(year_label='2029/2030', display_order=1)
        empty = ExecutiveYear.objects.create(year_label='2031/2032', display_order=0)
        Executive.objects.create(name='Before', role='Amir', year=old)
        Executive.objects.create(name='Hidden', role='Amir', year=empty, is_active=False)
        for i in range(8):
            Executive.objects.create(name=f'Person {i}', role='Member', year=new, display_order=i,
                                     photo='executives/x' if i == 7 else None)
        data = Client().get('/api/v1/home').json()
        self.assertEqual(data['executive_session'], '2030/2031')
        names = [x['name'] for x in data['newest_executives']]
        self.assertEqual(names, ['Person 7', 'Person 0', 'Person 1', 'Person 2', 'Person 3', 'Person 4'])

    def test_home_gallery_groups_by_category(self):
        from gallery.models import Gallery, GalleryImage
        from django.utils import timezone
        c1 = Gallery.objects.create(title='Community Day', category='community',
                                    date=timezone.localdate())
        c2 = Gallery.objects.create(title='Islamiyya Class', category='islamiyya',
                                    date=timezone.localdate())
        for i in range(2):
            GalleryImage.objects.create(gallery=c1, image=f'gallery/c{i}', caption=f'C{i}')
        GalleryImage.objects.create(gallery=c2, image='gallery/i0', caption='I0')
        Gallery.objects.create(title='Empty gallery', category='events')
        data = Client().get('/api/v1/home').json()
        groups = {g['category']: g for g in data['gallery_categories']}
        self.assertIn('community', groups)
        self.assertIn('islamiyya', groups)
        self.assertEqual(len(groups['community']['images']), 2)
        self.assertEqual(groups['islamiyya']['label'], 'Islamiyya')
        self.assertEqual(data['recent_gallery_images'][0]['caption'], 'I0')

    def test_home_includes_mosque_leadership_and_admin_can_save(self):
        from communications.models import MosqueInfo
        from core.models import SiteSettings
        staff = User.objects.create_user(
            email='mosque-admin@namets.test', password='StrongPass123!', is_staff=True)
        MosqueInfo.objects.create(location='Engineering Mosque',
                                  contact_email='mosque@abu.edu.ng')
        c = Client()
        c.force_login(staff)
        payload = {
            'location': 'Engineering Mosque, ABU',
            'description': 'Masjid al-Engineering',
            'imam_name': 'Ustaz Ibrahim Musa',
            'imam_phone': '+2348011112222',
            'imam_email': 'imam@abu.edu.ng',
            'chairman_name': 'Alhaji Sani Bello',
            'chairman_phone': '+2348033334444',
            'chairman_email': 'chairman@abu.edu.ng',
            'contact_email': 'office@abu.edu.ng',
            'contact_phone': '+2348055556666',
        }
        r = c.post('/api/v1/admin/mosque/info', data=json.dumps(payload),
                   content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['saved'])
        info = r.json()['info']
        self.assertEqual(info['imam_name'], 'Ustaz Ibrahim Musa')
        self.assertEqual(info['imam_phone'], '+2348011112222')
        self.assertEqual(info['imam_email'], 'imam@abu.edu.ng')
        self.assertEqual(info['chairman_name'], 'Alhaji Sani Bello')
        self.assertEqual(info['chairman_phone'], '+2348033334444')
        self.assertEqual(info['chairman_email'], 'chairman@abu.edu.ng')

        brief = Client().get('/api/v1/mosque').json()
        church = brief.get('info', brief)
        self.assertEqual(church['imam_name'], 'Ustaz Ibrahim Musa')
        self.assertEqual(church['chairman_name'], 'Alhaji Sani Bello')
        home = Client().get('/api/v1/home').json()['mosque']
        self.assertEqual(home['imam_email'], 'imam@abu.edu.ng')
        self.assertEqual(home['chairman_phone'], '+2348033334444')
        self.assertEqual(home['contact_email'], 'office@abu.edu.ng')

    def test_home_certificate_preview_capped_at_six_while_awards_lists_all(self):
        from django.utils import timezone
        from islamcenter.models import Certificate
        owner = User.objects.create_user(
            email='cert-cap@namets.test', password='StrongPass123!')
        for i in range(9):
            Certificate.objects.create(
                user=owner, kind=Certificate.KIND_AWARD,
                number=f'NAMETS-AWD-CAP{i:02d}',
                status=Certificate.STATUS_APPROVED, is_published=True,
                published_at=timezone.now(),
                metadata={'award_category': 'appreciation',
                          'award_title': f'Certificate {i}'})
        home = Client().get('/api/v1/home').json()
        self.assertEqual(len(home['published_certificates']), 6)
        awards = Client().get(
            '/api/v1/certificates/published?page=1&page_size=12').json()
        self.assertEqual(awards['total'], 9)
        self.assertEqual(len(awards['results']), 9)


class TimetableEndpointTests(TestCase):
    def test_timetable_groups_active_entries_by_type_and_level(self):
        from datetime import time
        from academics.models import TimetableEntry
        TimetableEntry.objects.create(
            day=1, time_start=time(8, 0), time_end=time(10, 0),
            course_name='MATH 105', venue='Wolfson',
            entry_type='tutorial', level='level1')
        TimetableEntry.objects.create(
            day=3, time_start=time(8, 0), time_end=time(10, 0),
            course_name='CVEN 201', venue='KT',
            entry_type='tutorial', level='level2')
        TimetableEntry.objects.create(
            day=6, time_start=time(4, 0), time_end=time(6, 0),
            course_name='Quran', venue='Engine Mosque',
            entry_type='islamiyya', level='level1')
        TimetableEntry.objects.create(
            day=2, time_start=time(9, 0), time_end=time(11, 0),
            course_name='Inactive Course', venue='Old Hall',
            entry_type='tutorial', level='level1', is_active=False)

        r = Client().get('/api/v1/timetables')
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertEqual([x['course_name'] for x in data['tutorial']['level1']],
                         ['MATH 105'])
        self.assertEqual([x['course_name'] for x in data['tutorial']['level2']],
                         ['CVEN 201'])
        self.assertEqual([x['course_name'] for x in data['islamiyya']],
                         ['Quran'])
        row = data['tutorial']['level1'][0]
        self.assertEqual(row['day_display'], 'Monday')
        self.assertEqual(row['time_start'], '08:00')
        self.assertEqual(row['time_end'], '10:00')
        self.assertEqual(row['venue'], 'Wolfson')


class ForgotPasswordFlowTests(TestCase):
    def test_forgot_password_sends_reset_for_known_email(self):
        from unittest import mock
        User.objects.create_user(email='known@namets.test', password='StrongPass123!')
        c = Client()
        with mock.patch('ict.services.send_password_reset_email', return_value=True) as send:
            r = c.post('/api/v1/auth/forgot-password',
                       data=json.dumps({'email': 'known@namets.test'}),
                       content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {'ok': True})
        send.assert_called_once()

    def test_forgot_password_enumeration_safe_and_error_safe(self):
        from unittest import mock
        c = Client()
        with mock.patch('ict.services.send_password_reset_email') as send:
            r = c.post('/api/v1/auth/forgot-password',
                       data=json.dumps({'email': 'nobody@namets.test'}),
                       content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {'ok': True})
        send.assert_not_called()

        User.objects.create_user(email='known2@namets.test', password='StrongPass123!')
        with mock.patch('ict.services.send_password_reset_email',
                        side_effect=RuntimeError('smtp down')):
            r = c.post('/api/v1/auth/forgot-password',
                       data=json.dumps({'email': 'known2@namets.test'}),
                       content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {'ok': True})
