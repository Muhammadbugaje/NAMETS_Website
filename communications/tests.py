from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone

from .models import Announcement

User = get_user_model()


@override_settings(ALLOWED_HOSTS=['testserver'])
class AnnouncementAdminListingTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email='exco-ann@namets.test', password='StrongPass123!')
        self.client.force_login(self.admin)
        self.list_url = '/communications/admin/announcements/'
        now = timezone.now()
        self.live = Announcement.objects.create(
            title='Live notice', slug='live-notice', category='general',
            content='Visible notice', is_active=True, publish_at=now - timedelta(days=2))
        self.hidden = Announcement.objects.create(
            title='Hidden notice', slug='hidden-notice', category='ramadan',
            content='Hidden notice', is_active=False, publish_at=now - timedelta(days=1))
        self.future = Announcement.objects.create(
            title='Future notice', slug='future-notice', category='taaleem',
            content='Scheduled notice', is_active=True, publish_at=now + timedelta(days=5))
        self.client.raise_request_exception = True

    def test_list_renders_filters_and_toggle_controls(self):
        r = self.client.get(self.list_url)
        self.assertEqual(r.status_code, 200)
        body = r.content.decode()
        self.assertIn('name="date_from"', body)
        self.assertIn('name="active"', body)
        self.assertIn('data-xl-select-all', body)
        self.assertIn('data-xl-bulk-form', body)
        self.assertIn('data-xl-toggle', body)
        self.assertIn('data-xl-delete', body)

    def test_filters_visibility_category_date_and_search(self):
        r = self.client.get(self.list_url, {'active': 'inactive'})
        self.assertContains(r, 'Hidden notice')
        self.assertNotContains(r, 'Live notice')

        r = self.client.get(self.list_url, {'category': 'taaleem'})
        self.assertContains(r, 'Future notice')
        self.assertNotContains(r, 'Live notice')

        today = timezone.localdate()
        yesterday = today - timedelta(days=1)
        r = self.client.get(self.list_url, {'date_from': yesterday.isoformat(), 'date_to': today.isoformat()})
        self.assertContains(r, 'Hidden notice')
        self.assertNotContains(r, 'Live notice')
        self.assertNotContains(r, 'Future notice')

        r = self.client.get(self.list_url, {'q': 'Visible'})
        self.assertContains(r, 'Live notice')
        self.assertNotContains(r, 'Hidden notice')

    def test_toggle_active_ajax(self):
        r = self.client.post(self.list_url, {
            'action': 'toggle', 'id': self.live.pk, 'is_active': 'false',
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        data = r.json()
        self.assertTrue(data['ok'])
        self.assertFalse(data['is_active'])
        self.live.refresh_from_db()
        self.assertFalse(self.live.is_active)

    def test_bulk_deactivate_and_activate(self):
        r = self.client.post(self.list_url, {
            'action': 'bulk', 'bulk_action': 'deactivate',
            'ids': [self.live.pk, self.future.pk],
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(sorted(r.json()['ids']), sorted([self.live.pk, self.future.pk]))
        self.assertFalse(Announcement.objects.get(pk=self.live.pk).is_active)
        self.assertFalse(Announcement.objects.get(pk=self.future.pk).is_active)

        r = self.client.post(self.list_url, {
            'action': 'bulk', 'bulk_action': 'activate', 'ids': f'{self.live.pk},{self.hidden.pk}',
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(Announcement.objects.get(pk=self.live.pk).is_active)
        self.assertTrue(Announcement.objects.get(pk=self.hidden.pk).is_active)

    def test_bulk_delete_ajax(self):
        r = self.client.post(self.list_url, {
            'action': 'bulk', 'bulk_action': 'delete', 'ids': [self.live.pk, self.hidden.pk],
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(sorted(r.json()['ids']), sorted([self.live.pk, self.hidden.pk]))
        self.assertFalse(Announcement.objects.filter(pk__in=[self.live.pk, self.hidden.pk]).exists())
        self.assertTrue(Announcement.objects.filter(pk=self.future.pk).exists())

    def test_delete_view_ajax_and_redirect_fallback(self):
        r = self.client.post(
            f'/communications/admin/announcements/{self.live.slug}/delete/',
            HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['ok'])
        self.assertFalse(Announcement.objects.filter(pk=self.live.pk).exists())

        r = self.client.post(f'/communications/admin/announcements/{self.hidden.slug}/delete/')
        self.assertEqual(r.status_code, 302)
        self.assertFalse(Announcement.objects.filter(pk=self.hidden.pk).exists())

    def test_member_without_permission_cannot_toggle(self):
        member = User.objects.create_user(
            email='member-ann@namets.test', password='StrongPass123!')
        self.client.force_login(member)
        r = self.client.post(self.list_url, {
            'action': 'toggle', 'id': self.live.pk, 'is_active': 'false',
        }, HTTP_X_REQUESTED_WITH='XMLHttpRequest')
        self.assertEqual(r.status_code, 403)
        self.assertFalse(r.json()['ok'])
        self.live.refresh_from_db()
        self.assertTrue(self.live.is_active)
