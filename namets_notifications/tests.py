from django.contrib.auth import get_user_model
from django.test import TestCase

from academics.models import IslamiyyaRegistration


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
