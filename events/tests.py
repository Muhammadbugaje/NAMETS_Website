from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone

from .models import Event, EventCategory

User = get_user_model()


@override_settings(ALLOWED_HOSTS=['testserver'])
class EventAdminListingTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email='exco-evt@namets.test', password='StrongPass123!')
        self.client.force_login(self.admin)
        self.list_url = '/events/admin/'
        now = timezone.now()
        self.category = EventCategory.objects.create(name='Tech', slug='tech')
        self.upcoming = Event.objects.create(
            title='Upcoming summit', slug='upcoming-summit', category=self.category,
            description='Future event', location='Zaria',
            start_datetime=now + timedelta(days=4), end_datetime=now + timedelta(days=5),
            is_active=True)
        self.hidden = Event.objects.create(
            title='Hidden workshop', slug='hidden-workshop', category=self.category,
            description='Hidden event', location='Kaduna',
            start_datetime=now + timedelta(days=1), end_datetime=now + timedelta(days=2),
            is_active=False)
        self.past = Event.objects.create(
            title='Past meetup', slug='past-meetup', category=self.category,
            description='Old event', location='ABU',
            start_datetime=now - timedelta(days=10), end_datetime=now - timedelta(days=9),
            is_active=True)
        self.client.raise_request_exception = True

    def test_list_renders_filters_and_controls(self):
        r = self.client.get(self.list_url)
        self.assertEqual(r.status_code, 200)
        body = r.content.decode()
        self.assertIn('name="date_from"', body)
        self.assertIn('name="active"', body)
        self.assertIn('data-xl-select-all', body)
        self.assertIn('data-xl-bulk-form', body)
        self.assertIn('data-xl-toggle', body)
        self.assertIn('data-xl-delete', body)

    def test_filters_visibility_date_and_search(self):
        r = self.client.get(self.list_url, {'active': 'inactive'})
        self.assertContains(r, 'Hidden workshop')
        self.assertNotContains(r, 'Upcoming summit')

        today = timezone.localdate()
        r = self.client.get(self.list_url, {
            'date_from': today.isoformat(), 'date_to': (today + timedelta(days=3)).isoformat(),
        })
        self.assertContains(r, 'Hidden workshop')
        self.assertNotContains(r, 'Past meetup')
        self.assertNotContains(r, 'Upcoming summit')

        r = self.client.get(self.list_url, {'q': 'Kaduna'})
        self.assertContains(r, 'Hidden workshop')
        self.assertNotContains(r, 'Past meetup')

        r = self.client.get(self.list_url, {'status': 'past'})
        self.assertContains(r, 'Past meetup')
        self.assertNotContains(r, 'Upcoming summit')

    def test_toggle_active_ajax(self):
        r = self.client.post(self.list_url, {
            'action': 'toggle', 'id': self.upcoming.pk, 'is_active': 'false',
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.json()['is_active'])
        self.upcoming.refresh_from_db()
        self.assertFalse(self.upcoming.is_active)

    def test_bulk_actions_ajax(self):
        r = self.client.post(self.list_url, {
            'action': 'bulk', 'bulk_action': 'deactivate',
            'ids': [self.upcoming.pk, self.past.pk],
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(sorted(r.json()['ids']), sorted([self.upcoming.pk, self.past.pk]))
        self.assertFalse(Event.objects.get(pk=self.upcoming.pk).is_active)
        self.assertFalse(Event.objects.get(pk=self.past.pk).is_active)

        r = self.client.post(self.list_url, {
            'action': 'bulk', 'bulk_action': 'delete', 'ids': [self.upcoming.pk],
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        self.assertFalse(Event.objects.filter(pk=self.upcoming.pk).exists())
        self.assertTrue(Event.objects.filter(pk=self.past.pk).exists())

    def test_delete_view_ajax(self):
        r = self.client.post(
            f'/events/admin/{self.past.slug}/delete/',
            HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['ok'])
        self.assertFalse(Event.objects.filter(pk=self.past.pk).exists())

    def test_member_without_permission_cannot_toggle(self):
        member = User.objects.create_user(
            email='member-evt@namets.test', password='StrongPass123!')
        self.client.force_login(member)
        r = self.client.post(self.list_url, {
            'action': 'toggle', 'id': self.upcoming.pk, 'is_active': 'false',
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 403)
        self.upcoming.refresh_from_db()
        self.assertTrue(self.upcoming.is_active)
