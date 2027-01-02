import json
from datetime import timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from academics.models import IslamiyyaRegistration
from communications.models import Announcement
from namets_notifications import push


class NotificationDashboardTests(TestCase):
    def setUp(self):
        self.admin = get_user_model().objects.create_superuser(
            email='oversight@namets.test', password='ProofPass#2026')
        for idx, status in enumerate(['pending', 'paid', 'waived', 'refunded']):
            IslamiyyaRegistration.objects.create(
                name=f'Student {idx}',
                registration_number=f'REG-{idx}',
                email=f'student{idx}@namets.test',
                phone='08000000000',
                payment_status=status,
            )

    def test_dashboard_renders_and_counts_unverified_registrations(self):
        self.client.force_login(self.admin)
        response = self.client.get('/my_dashboard/')
        self.assertEqual(response.status_code, 200)
        # Pending + refunded are not verified; paid + waived are verified.
        self.assertEqual(response.context['stats']['islamiyya_unverified'], 2)

    def test_inbox_renders(self):
        self.client.force_login(self.admin)
        response = self.client.get('/my_dashboard/inbox/')
        self.assertEqual(response.status_code, 200)


class PhoneNotificationTests(TestCase):
    """Firebase is never called for real here: its two addresses are answered by the test."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric import rsa
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048).private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()).decode()
        cls.account = json.dumps({'project_id': 'namets-test', 'client_email': 'push@namets.test', 'private_key': key})

    def _save(self, env, **more):
        sent = []

        def post(url, **kw):
            sent.append((url, kw))
            answer = mock.Mock(status_code=200)
            answer.json.return_value = {'access_token': 'pass', 'expires_in': 3600}
            return answer

        push._pass.update({'for': None, 'until': 0.0})
        with mock.patch.dict('os.environ', env), mock.patch('namets_notifications.push.requests.post', post):
            with self.captureOnCommitCallbacks(execute=True):
                Announcement.objects.create(title='Ramadan timetable', slug='ramadan-timetable', **more)
        return [kw['json']['message'] for url, kw in sent if 'messages:send' in url]

    def test_an_announcement_reaches_the_topic(self):
        (m,) = self._save({'FIREBASE_SERVICE_ACCOUNT': self.account})
        self.assertEqual(m['topic'], 'announcements')
        self.assertEqual(m['notification']['title'], 'Ramadan timetable')
        self.assertEqual(m['data']['path'], '/app/announcements/ramadan-timetable')

    def test_nothing_is_sent_without_a_key_or_with_a_broken_one(self):
        self.assertEqual(self._save({'FIREBASE_SERVICE_ACCOUNT': ''}), [])
        Announcement.objects.all().delete()
        self.assertEqual(self._save({'FIREBASE_SERVICE_ACCOUNT': '{"project_id": "x"}'}), [])

    def test_hidden_and_later_announcements_are_not_sent(self):
        env = {'FIREBASE_SERVICE_ACCOUNT': self.account}
        self.assertEqual(self._save(env, is_active=False), [])
        Announcement.objects.all().delete()
        self.assertEqual(self._save(env, publish_at=timezone.now() + timedelta(days=1)), [])

    def test_the_executives_can_silence_it(self):
        from core.models import SiteSettings
        site = SiteSettings.objects.first() or SiteSettings()
        site.browser_notifications_enabled = False
        site.save()
        self.assertEqual(self._save({'FIREBASE_SERVICE_ACCOUNT': self.account}), [])
