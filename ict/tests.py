from datetime import timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.utils import timezone

from accounts.models import Office, OfficeAssignment
from ict.models import SupportRequest
from ict.services import can_manage_support, support_request_dict

User = get_user_model()


class SupportAccessTests(TestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            email='staff@namets.test', password='StrongPass123!', is_staff=True)
        self.member = User.objects.create_user(
            email='member@namets.test', password='StrongPass123!')
        self.ict_user = User.objects.create_user(
            email='ict@namets.test', password='StrongPass123!')
        self.office = Office.objects.create(name='ICT Officer')
        OfficeAssignment.objects.create(user=self.ict_user, office=self.office)

    def test_access_helpers(self):
        self.assertTrue(can_manage_support(self.staff))
        self.assertTrue(can_manage_support(self.ict_user))
        self.assertFalse(can_manage_support(self.member))
        self.assertFalse(can_manage_support(None))

    def test_public_support_submission_valid_and_invalid(self):
        c = Client()
        bad = c.post('/api/v1/support', data='{}', content_type='application/json')
        self.assertEqual(bad.status_code, 400)
        bad_email = c.post(
            '/api/v1/support',
            data='{"email":"not-an-email","details":"Help me"}',
            content_type='application/json')
        self.assertEqual(bad_email.status_code, 400)
        no_details = c.post(
            '/api/v1/support',
            data='{"email":"student@abu.edu.ng"}',
            content_type='application/json')
        self.assertEqual(no_details.status_code, 400)

        ok = c.post(
            '/api/v1/support',
            data=('{"email":"student@abu.edu.ng","full_name":"Aisha Bello",'
                  '"identifier":"U20MB1234","category":"password_reset",'
                  '"subject":"Cannot sign in","details":"Reset my password please"}'),
            content_type='application/json')
        self.assertEqual(ok.status_code, 200)
        body = ok.json()
        self.assertTrue(body['ok'])
        self.assertEqual(body['request']['email'], 'student@abu.edu.ng')
        self.assertEqual(body['request']['category'], 'password_reset')
        self.assertTrue(body['request']['ticket'].startswith('NAMETS-SR-'))
        self.assertEqual(SupportRequest.objects.count(), 1)

    def test_admin_support_list_requires_support_role(self):
        SupportRequest.objects.create(
            email='student@abu.edu.ng', full_name='Aisha Bello',
            identifier='U20MB1234', category='technical', subject='Broken page')
        c = Client()
        self.assertEqual(c.get('/api/v1/admin/support').status_code, 401)
        c.force_login(self.member)
        self.assertEqual(c.get('/api/v1/admin/support').status_code, 403)
        c.force_login(self.staff)
        r = c.get('/api/v1/admin/support')
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertEqual(len(data['results']), 1)
        self.assertEqual(data['counts']['all'], 1)
        self.assertEqual(data['counts']['open'], 1)
        c.force_login(self.ict_user)
        self.assertEqual(c.get('/api/v1/admin/support').status_code, 200)

    def test_admin_support_update_and_actions(self):
        student = User.objects.create_user(
            email='student@abu.edu.ng', password='StrongPass123!',
            email_verified=False)
        req = SupportRequest.objects.create(
            email=student.email, full_name='Aisha Bello',
            identifier='U20MB1234', category='password_reset',
            subject='Cannot sign in', details='Please help')
        c = Client()
        c.force_login(self.staff)

        r = c.post(
            f'/api/v1/admin/support/{req.pk}/update',
            data='{"status":"in_review","append_note":"Contacted department"}',
            content_type='application/json')
        self.assertEqual(r.status_code, 200)
        req.refresh_from_db()
        self.assertEqual(req.status, 'in_review')
        self.assertIn('Contacted department', req.admin_notes)
        self.assertEqual(req.handled_by, self.staff)

        bad = c.post(
            f'/api/v1/admin/support/{req.pk}/update',
            data='{"status":"bogus"}', content_type='application/json')
        self.assertEqual(bad.status_code, 400)

        with mock.patch('ict.services.send_support_update_email', return_value=True):
            r = c.post(
                f'/api/v1/admin/support/{req.pk}/notify',
                data='{"subject":"Update","message":"We are on it"}',
                content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['sent'])
        req.refresh_from_db()
        self.assertIsNotNone(req.notified_at)

        with mock.patch('ict.services.send_password_reset_email',
                        return_value=False):
            r = c.post(f'/api/v1/admin/support/{req.pk}/reset-password')
        self.assertEqual(r.status_code, 502)

        with mock.patch('ict.services.send_password_reset_email',
                        return_value=True):
            r = c.post(f'/api/v1/admin/support/{req.pk}/reset-password')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['sent'])

        with mock.patch('ict.services.send_verification_approved_email',
                        return_value=True):
            r = c.post(f'/api/v1/admin/support/{req.pk}/verify-email')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['verified'])
        self.assertTrue(r.json()['sent'])
        student.refresh_from_db()
        self.assertTrue(student.email_verified)
        req.refresh_from_db()
        self.assertEqual(req.status, 'resolved')
        self.assertIsNotNone(req.resolved_at)

        c.force_login(self.member)
        self.assertEqual(
            c.post(f'/api/v1/admin/support/{req.pk}/reset-password').status_code, 403)

    def test_django_support_dashboard_and_actions(self):
        req = SupportRequest.objects.create(
            email='student@abu.edu.ng', identifier='U20MB1234',
            category='email_verification', subject='Verify me', details='x')
        c = Client()
        c.force_login(self.member)
        r = c.get('/ict/support/')
        self.assertEqual(r.status_code, 302)

        c.force_login(self.staff)
        r = c.get('/ict/support/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'Verify me')

        r = c.post(f'/ict/support/{req.pk}/update/', {
            'status': 'in_review', 'admin_notes': 'Working on it'})
        self.assertEqual(r.status_code, 302)
        req.refresh_from_db()
        self.assertEqual(req.status, 'in_review')
        self.assertEqual(req.admin_notes, 'Working on it')

        with mock.patch('ict.services.send_support_update_email',
                        return_value=True):
            r = c.post(f'/ict/support/{req.pk}/action/', {
                'action': 'notify', 'subject': 'Hi', 'message': 'On it'})
        self.assertEqual(r.status_code, 302)
        req.refresh_from_db()
        self.assertIsNotNone(req.notified_at)

    def test_support_dict_matches_user(self):
        student = User.objects.create_user(
            email='student@abu.edu.ng', password='StrongPass123!',
            email_verified=True)
        obj = SupportRequest.objects.create(
            email=student.email, identifier='U20MB1234')
        data = support_request_dict(obj)
        self.assertEqual(data['matched_user']['id'], student.pk)
        self.assertTrue(data['matched_user']['email_verified'])
        self.assertEqual(data['ticket'], f'NAMETS-SR-{obj.pk:05d}')
