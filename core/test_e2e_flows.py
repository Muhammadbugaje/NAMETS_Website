"""End-to-end flow tests for accounts, email verification, password reset,
password change, profile completion, support tickets and the public showcase.

All outbound email is mocked (test settings also blank provider credentials),
so these tests never touch Brevo/Gmail or the production database.
"""
import json
import re
from datetime import timedelta
from io import StringIO
from unittest import mock

from django.core.management import call_command

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from accounts.models import Department
from communications.models import Announcement, MosqueInfo, MosquePhoto
from community.models import Answer, Question
from events.models import Event, EventCategory
from ict.models import SupportRequest
from lostfound.models import Item

User = get_user_model()

PUBLIC_ORIGIN = 'https://namets.example.org'


def _post_json(client, url, payload, **extra):
    return client.post(url, data=json.dumps(payload),
                       content_type='application/json', **extra)


@override_settings(PUBLIC_SITE_URL=PUBLIC_ORIGIN,
                   SITE_URL=PUBLIC_ORIGIN,
                   SUPABASE_SERVICE_ROLE_KEY='')
class AccountLifecycleE2ETests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()

    def _register(self, email='e2e.student@namets.test',
                  name='Amina Bello', password='Correct-horse-9'):
        r = _post_json(self.client, '/api/v1/auth/register', {
            'name': name, 'email': email, 'password': password, 'terms': True,
        })
        self.assertEqual(r.status_code, 200, r.content[:400])
        return r.json()['token']

    def _auth(self, token):
        return {'HTTP_AUTHORIZATION': f'Bearer {token}'}

    def test_register_verify_login_profile_and_password_change(self):
        # 1. Register — account exists, unverified, token works immediately.
        token = self._register()
        user = User.objects.get(email='e2e.student@namets.test')
        self.assertFalse(user.email_verified)
        self.assertEqual(user.first_name, 'Amina')
        self.assertEqual(user.last_name, 'Bello')

        dash = self.client.get('/api/v1/dashboard', **self._auth(token))
        self.assertEqual(dash.status_code, 200, dash.content[:400])
        self.assertFalse(dash.json()['profile']['email_verified'])
        self.assertFalse(dash.json()['profile']['permissions']['subscribe'])

        # 2. Send verification — emailed link points at the public origin.
        with mock.patch('api.api._send_account_email', return_value=True) as send:
            r = self.client.post('/api/v1/auth/send-verification', data='{}',
                                 content_type='application/json', **self._auth(token))
        self.assertEqual(r.status_code, 200, r.content[:400])
        self.assertEqual(r.json(), {'ok': True, 'sent': True})
        send.assert_called_once()
        link = send.call_args.args[5]
        self.assertTrue(link.startswith(f'{PUBLIC_ORIGIN}/accounts/verify-email/'), link)
        self.assertNotIn('onrender.com', link)
        self.assertNotIn('localhost', link)
        match = re.search(r'/accounts/verify-email/([^/]+)/([^/]+)/$', link)
        self.assertIsNotNone(match, link)
        uid, verify_token = match.groups()

        # 3. Clicking the emailed link verifies the account and redirects to SPA.
        r = self.client.get(f'/accounts/verify-email/{uid}/{verify_token}/')
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], f'{PUBLIC_ORIGIN}/app/dashboard?verified=1')
        user.refresh_from_db()
        self.assertTrue(user.email_verified)
        dash = self.client.get('/api/v1/dashboard', **self._auth(token))
        self.assertTrue(dash.json()['profile']['email_verified'])
        self.assertTrue(dash.json()['profile']['permissions']['subscribe'])

        # 4. Login with email/password issues a working token; wrong password fails.
        r = _post_json(self.client, '/api/v1/auth/login',
                       {'email': 'e2e.student@namets.test',
                        'password': 'Correct-horse-9'})
        self.assertEqual(r.status_code, 200, r.content[:400])
        self.assertTrue(r.json()['user']['email_verified'])
        login_token = r.json()['token']
        wrong = _post_json(self.client, '/api/v1/auth/login',
                           {'email': 'e2e.student@namets.test',
                            'password': 'WrongPass-123'})
        self.assertEqual(wrong.status_code, 401)

        # 5. Profile completion through the API.
        dept = Department.objects.create(name='Computer Engineering', code='CPE')
        before = self.client.get('/api/v1/profile', **self._auth(login_token)).json()
        self.assertFalse(before['profile']['complete'])
        r = _post_json(self.client, '/api/v1/profile', {
            'department_id': dept.id, 'level': '300', 'gender': 'female',
            'matric_number': 'CPE/22/001', 'phone_number': '+2348012345678',
        }, **self._auth(login_token))
        self.assertEqual(r.status_code, 200, r.content[:400])
        profile = r.json()['profile']
        self.assertTrue(profile['complete'])
        self.assertEqual(profile['department']['code'], 'CPE')

        # 6. Change password (authenticated, current password required).
        self.assertEqual(
            _post_json(self.client, '/api/v1/auth/change-password',
                       {'current_password': 'Correct-horse-9',
                        'new_password': 'Fresh-pass-456'}).status_code, 401)
        bad = _post_json(self.client, '/api/v1/auth/change-password',
                         {'current_password': 'nope', 'new_password': 'Fresh-pass-456'},
                         **self._auth(login_token))
        self.assertEqual(bad.status_code, 400)
        weak = _post_json(self.client, '/api/v1/auth/change-password',
                          {'current_password': 'Correct-horse-9', 'new_password': '123'},
                          **self._auth(login_token))
        self.assertEqual(weak.status_code, 400)
        ok = _post_json(self.client, '/api/v1/auth/change-password',
                        {'current_password': 'Correct-horse-9',
                         'new_password': 'Fresh-pass-456'},
                        **self._auth(login_token))
        self.assertEqual(ok.status_code, 200, ok.content[:400])
        self.assertEqual(ok.json(), {'ok': True})
        old_login = _post_json(self.client, '/api/v1/auth/login',
                               {'email': 'e2e.student@namets.test',
                                'password': 'Correct-horse-9'})
        self.assertEqual(old_login.status_code, 401)
        new_login = _post_json(self.client, '/api/v1/auth/login',
                               {'email': 'e2e.student@namets.test',
                                'password': 'Fresh-pass-456'})
        self.assertEqual(new_login.status_code, 200)
        user.refresh_from_db()
        self.assertFalse(user.must_change_password)

    def test_verification_rejects_bad_token_and_requires_auth_to_send(self):
        token = self._register(email='badverify@namets.test')
        r = self.client.post('/api/v1/auth/send-verification', data='{}',
                             content_type='application/json')
        self.assertEqual(r.status_code, 401)
        user = User.objects.get(email='badverify@namets.test')
        from django.utils.encoding import force_str
        from django.utils.http import urlsafe_base64_encode
        uid = urlsafe_base64_encode(force_str(user.pk).encode())
        r = self.client.get(f'/accounts/verify-email/{uid}/not-a-token/')
        self.assertEqual(r.status_code, 302)
        self.assertTrue(r['Location'].endswith('/app/login?verify=invalid'))
        user.refresh_from_db()
        self.assertFalse(user.email_verified)

        with mock.patch('api.api._send_account_email', return_value=False):
            r = self.client.post('/api/v1/auth/send-verification', data='{}',
                                 content_type='application/json',
                                 **self._auth(token))
        self.assertEqual(r.status_code, 502)

    def test_forgot_password_reset_end_to_end(self):
        self._register(email='forgot@namets.test', password='Old-pass-123')
        captured = {}

        def fake_send(subject, text, recipients, **kwargs):
            captured['subject'] = subject
            captured['text'] = text
            captured['html'] = kwargs.get('html_message', '')
            captured['recipients'] = recipients
            captured['category'] = kwargs.get('category')
            return True

        with mock.patch('core.email_utils.send_email_with_fallback',
                        side_effect=fake_send):
            r = _post_json(self.client, '/api/v1/auth/forgot-password',
                           {'email': 'forgot@namets.test'})
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['ok'])
        self.assertEqual(captured['recipients'], ['forgot@namets.test'])
        self.assertIn(f'{PUBLIC_ORIGIN}/app/reset-password?uid=', captured['html'])
        self.assertNotIn('localhost', captured['html'])
        match = re.search(
            r'/app/reset-password\?uid=([^&"\s]+)&(?:amp;)?token=([^"\s<]+)',
            captured['html'])
        self.assertIsNotNone(match, captured['html'][:500])
        uid, reset_token = match.group(1), match.group(2).replace('&amp;', '&')

        # Unknown addresses stay enumeration-safe and send nothing.
        with mock.patch('core.email_utils.send_email_with_fallback') as send:
            r = _post_json(self.client, '/api/v1/auth/forgot-password',
                           {'email': 'nobody@namets.test'})
        self.assertEqual(r.status_code, 200)
        send.assert_not_called()

        # Password too short / bad token rejected.
        self.assertEqual(_post_json(self.client, '/api/v1/auth/reset-password',
                                    {'uid': uid, 'token': reset_token,
                                     'password': 'short'}).status_code, 400)
        self.assertEqual(_post_json(self.client, '/api/v1/auth/reset-password',
                                    {'uid': uid, 'token': 'bad-token',
                                     'password': 'New-pass-456'}).status_code, 400)

        r = _post_json(self.client, '/api/v1/auth/reset-password',
                       {'uid': uid, 'token': reset_token,
                        'password': 'New-pass-456'})
        self.assertEqual(r.status_code, 200, r.content[:400])
        self.assertEqual(r.json(), {'ok': True})
        user = User.objects.get(email='forgot@namets.test')
        self.assertTrue(user.email_verified)
        self.assertEqual(_post_json(self.client, '/api/v1/auth/login',
                                    {'email': 'forgot@namets.test',
                                     'password': 'Old-pass-123'}).status_code, 401)
        self.assertEqual(_post_json(self.client, '/api/v1/auth/login',
                                    {'email': 'forgot@namets.test',
                                     'password': 'New-pass-456'}).status_code, 200)
        # The reset token cannot be replayed after a successful reset.
        self.assertEqual(_post_json(self.client, '/api/v1/auth/reset-password',
                                    {'uid': uid, 'token': reset_token,
                                     'password': 'Another-pass-789'}).status_code, 400)

    def test_django_password_change_page_for_logged_in_user(self):
        self.client.force_login(
            User.objects.create_user(email='pagechange@namets.test',
                                     password='Old-pass-123'))
        r = self.client.post('/accounts/change-password/', {
            'new_password': 'New-pass-456', 'confirm_password': 'New-pass-456'})
        self.assertEqual(r.status_code, 302)
        user = User.objects.get(email='pagechange@namets.test')
        self.assertTrue(user.check_password('New-pass-456'))

    def test_support_submission_and_exco_queue_flow(self):
        r = _post_json(self.client, '/api/v1/support', {
            'email': 'student@namets.test', 'full_name': 'Aisha Bello',
            'identifier': 'U25CP1024', 'category': 'email_verification',
            'subject': 'Verification email missing',
            'details': 'Please resend my verification email.',
        })
        self.assertEqual(r.status_code, 200, r.content[:400])
        ticket = r.json()['request']['ticket']
        self.assertTrue(ticket.startswith('NAMETS-SR-'))
        req = SupportRequest.objects.get(pk=r.json()['request']['id'])
        self.assertEqual(req.status, 'open')

        # Members cannot reach the Exco support queue.
        member = User.objects.create_user(email='member@namets.test',
                                          password='Member-pass-123')
        self.client.force_login(member)
        self.assertEqual(self.client.get('/api/v1/admin/support').status_code, 403)

        # Support staff see the ticket, can triage it and email the requester.
        staff = User.objects.create_user(email='support@namets.test',
                                         password='Staff-pass-123', is_staff=True)
        self.client.force_login(staff)
        listing = self.client.get('/api/v1/admin/support')
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.json()['counts']['open'], 1)
        self.assertEqual(listing.json()['results'][0]['ticket'], ticket)

        r = self.client.post(
            f'/api/v1/admin/support/{req.pk}/update',
            data=json.dumps({'status': 'in_review',
                             'append_note': 'Resend requested'}),
            content_type='application/json')
        self.assertEqual(r.status_code, 200)
        req.refresh_from_db()
        self.assertEqual(req.status, 'in_review')
        self.assertEqual(req.handled_by, staff)

        with mock.patch('ict.services.send_support_update_email',
                        return_value=True) as notify:
            r = self.client.post(
                f'/api/v1/admin/support/{req.pk}/notify',
                data=json.dumps({'subject': 'Working on it',
                                 'message': 'We are checking your account.'}),
                content_type='application/json')
        self.assertEqual(r.status_code, 200)
        notify.assert_called_once()
        req.refresh_from_db()
        self.assertIsNotNone(req.notified_at)

        # The support queue is available in the Django Exco dashboard too.
        self.assertEqual(self.client.get('/ict/support/').status_code, 200)


class PublicShowcaseE2ETests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()

    def test_public_content_feeds_serve_showcase_payloads(self):
        now = timezone.now()
        for cat in ('general', 'ramadan', 'taaleem', 'sale'):
            Announcement.objects.create(
                title=f'{cat.title()} update', slug=f'{cat}-update',
                category=cat, content='<p>Details</p>', is_active=True,
                publish_at=now - timedelta(hours=1),
                expire_at=now + timedelta(days=30))
        cat = EventCategory.objects.create(name='Academics', slug='academics')
        Event.objects.create(
            title='Upcoming Workshop', slug='upcoming-workshop', category=cat,
            start_datetime=now + timedelta(days=10),
            end_datetime=now + timedelta(days=10, hours=2),
            location='Engineering Hall', is_active=True)
        Item.objects.create(title='Found Calculator', description='Near lab',
                            status='found', category='electronics')
        Item.objects.create(title='Lost Textbook', description='Library',
                            status='lost', category='books')
        q = Question.objects.create(name='Aisha', question_text='When is Ta’aleem?',
                                    category='Ta’aleem', is_public=True)
        Answer.objects.create(question=q, answer_text='Every Saturday evening.')

        r = self.client.get('/api/v1/announcements')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(
            {a['category'] for a in r.json()['results']},
            {'general', 'ramadan', 'taaleem', 'sale'})

        r = self.client.get('/api/v1/events')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['results'][0]['title'], 'Upcoming Workshop')

        r = self.client.get('/api/v1/lostfound')
        self.assertEqual(r.status_code, 200)
        self.assertEqual({i['status'] for i in r.json()['results']},
                         {'lost', 'found'})

        r = self.client.get('/api/v1/questions')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['results'][0]['answer'],
                         'Every Saturday evening.')

        home = self.client.get('/api/v1/home')
        self.assertEqual(home.status_code, 200)
        data = home.json()
        self.assertEqual(data['upcoming_events'][0]['title'], 'Upcoming Workshop')
        self.assertEqual(len(data['pinned_announcements']), 0)
        self.assertIn('mosque', data)

    def test_mosque_photos_cover_slideshow_and_image_endpoint(self):
        MosqueInfo.objects.create(location='Faculty of Engineering Mosque')
        webp = b'RIFF\x10\x00\x00\x00WEBPVP8L\x04\x00\x00\x00\x2f\x00\x00\x00'
        cover = MosquePhoto.objects.create(
            image=webp, filename='cover.webp', content_type='image/webp',
            size=len(webp), kind=MosquePhoto.KIND_COVER, order=0, caption='Cover')
        slide = MosquePhoto.objects.create(
            image=webp, filename='slide.webp', content_type='image/webp',
            size=len(webp), kind=MosquePhoto.KIND_SLIDE, order=0, caption='Slide')

        brief = self.client.get('/api/v1/mosque').json()
        self.assertTrue(brief['has_custom_cover'])
        self.assertEqual(brief['cover_url'], f'/api/v1/mosque/photos/{cover.pk}')
        self.assertEqual(brief['photos'][0]['url'], f'/api/v1/mosque/photos/{slide.pk}')
        self.assertEqual(brief['slideshow'], brief['photos'])
        home = self.client.get('/api/v1/home').json()['mosque']
        self.assertEqual(home['photos'], brief['photos'])

        img = self.client.get(f'/api/v1/mosque/photos/{cover.pk}')
        self.assertEqual(img.status_code, 200)
        self.assertEqual(img['Content-Type'], 'image/webp')
        self.assertEqual(img.content, webp)
        etag = img['ETag']
        cached = self.client.get(f'/api/v1/mosque/photos/{cover.pk}',
                                 HTTP_IF_NONE_MATCH=etag)
        self.assertEqual(cached.status_code, 304)
        self.assertEqual(self.client.get('/api/v1/mosque/photos/999999').status_code, 404)

    def test_published_award_flow_reaches_public_endpoints(self):
        from islamcenter import awards
        from islamcenter.models import CertificateCanvasDesign, Certificate

        admin = User.objects.create_superuser(
            email='exco@namets.test', password='Admin-pass-123')
        recipient = User.objects.create_user(
            email='recipient@namets.test', password='Member-pass-123',
            first_name='Muktar', last_name='Bugaje', email_verified=True)
        awards.ensure_default_designs()
        design = CertificateCanvasDesign.objects.order_by('pk').first()

        result = awards.create_batch_awards(admin, {
            'group': 'custom', 'user_ids': [recipient.pk],
            'design_id': design.pk, 'category': 'service',
            'title': 'Certificate of Service',
            'reason': 'For dedicated service.',
        })
        cert = Certificate.objects.get(pk=result['certificates'][0]['id'])
        self.assertEqual(cert.status, Certificate.STATUS_PENDING)

        # Pending certificates never appear publicly.
        self.assertEqual(
            self.client.get('/api/v1/certificates/published').json()['count'], 0)

        awards.verify_certificates(admin, [cert.pk], 'approve')
        # Approved but unpublished stays private.
        self.assertEqual(
            self.client.get('/api/v1/certificates/published').json()['count'], 0)

        awards.publish_certificates(admin, [cert.pk], True)
        public = self.client.get('/api/v1/certificates/published').json()
        self.assertEqual(public['count'], 1)
        self.assertEqual(public['results'][0]['name'], 'Muktar Bugaje')
        self.assertEqual(public['results'][0]['category_label'], 'Service')
        self.assertEqual(public['results'][0]['award_title'],
                         'Certificate of Service')
        home = self.client.get('/api/v1/home').json()
        self.assertEqual(len(home['published_certificates']), 1)
        self.assertEqual(home['published_certificates'][0]['number'], cert.number)


class SeedShowcaseCommandTests(TestCase):
    def test_dry_run_rolls_back_every_database_change(self):
        User.objects.create_superuser(
            email='seed.admin@namets.test', password='Admin-pass-123')
        out = StringIO()
        call_command('seed_showcase', '--dry-run', '--cleanup-junk', stdout=out)
        report = out.getvalue()
        self.assertIn('Dry run only', report)
        self.assertIn('would announcements created: 8', report)
        self.assertIn('would events created: 10', report)
        self.assertIn('would support requests created: 6', report)
        self.assertEqual(Announcement.objects.count(), 0)
        self.assertEqual(Event.objects.count(), 0)
        self.assertEqual(Item.objects.count(), 0)
        self.assertEqual(Question.objects.count(), 0)
        self.assertEqual(Answer.objects.count(), 0)
        self.assertEqual(SupportRequest.objects.count(), 0)
        self.assertEqual(MosquePhoto.objects.count(), 0)
        self.assertEqual(MosqueInfo.objects.count(), 0)
