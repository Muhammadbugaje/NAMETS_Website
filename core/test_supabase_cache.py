"""Supabase content-cache key mapping + sync behaviour (no network)."""
from unittest.mock import patch

from django.test import SimpleTestCase, override_settings

from core import supabase_cache as sc


class CacheKeyMappingTests(SimpleTestCase):
    def test_list_paths(self):
        self.assertEqual(sc.cache_key_for_path('/api/v1/courses'), 'courses')
        self.assertEqual(sc.cache_key_for_path('/api/v1/home'), 'home')
        self.assertEqual(sc.cache_key_for_path('/api/v1/prayer-times'), 'prayer-times')

    def test_events_when_variants(self):
        self.assertEqual(sc.cache_key_for_path('/api/v1/events?when=upcoming'), 'events-upcoming')
        self.assertEqual(sc.cache_key_for_path('/api/v1/events?when=past'), 'events-past')

    def test_detail_paths(self):
        self.assertEqual(sc.cache_key_for_path('/api/v1/events/halaqa-2027'), 'event-halaqa-2027')
        self.assertEqual(sc.cache_key_for_path('/api/v1/announcements/tesla'), 'announcement-tesla')
        self.assertEqual(sc.cache_key_for_path('/api/v1/courses/chem-101'), 'course-chem-101')

    def test_search_variants_not_cached(self):
        self.assertIsNone(sc.cache_key_for_path('/api/v1/resources?q=exam'))
        self.assertEqual(sc.cache_key_for_path('/api/v1/resources?q='), 'resources')
        self.assertIsNone(sc.cache_key_for_path('/api/v1/exams?course=chem-101'))

    def test_private_paths_not_cached(self):
        for path in ('/api/v1/dashboard', '/api/v1/me', '/api/v1/auth/login',
                     '/api/v1/notifications', '/api/v1/results', '/api/v1/admin/data'):
            # dashboard/me/notifications/results/admin have no LIST_PATHS entry
            self.assertIsNone(sc.cache_key_for_path(path), path)


@override_settings(SUPABASE_URL='https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY='')
class SyncDryRunTests(SimpleTestCase):
    def test_sync_all_dry_runs_without_service_key(self):
        keys, dry = sc.sync_all()
        self.assertTrue(dry)
        self.assertIn('courses', keys)
        self.assertIn('prayer-times', keys)

    def test_upsert_returns_false_without_service_key(self):
        self.assertFalse(sc.upsert('home', {'ok': True}))

    def test_maybe_schedule_refresh_noops_without_service_key(self):
        # Should not raise and should not schedule (returns None quickly).
        self.assertIsNone(sc.maybe_schedule_refresh('/api/v1/courses'))
