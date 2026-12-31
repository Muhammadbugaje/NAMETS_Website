"""Phase 7: SPA shell tests."""
from django.test import TestCase, override_settings


class SPAShellTests(TestCase):
    def test_app_shell_renders(self):
        r = self.client.get('/app/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'id="root"')
        self.assertRegex(r.content.decode(), r'<script type="module" src="/static/spa/chunk-app-[\w-]+\.js"')

    def test_client_side_deep_link_renders_shell(self):
        r = self.client.get('/app/profile')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'id="root"')

    @override_settings(SUPABASE_URL='https://demo.supabase.co',
                       SUPABASE_ANON_KEY='anon-key')
    def test_config_injected(self):
        r = self.client.get('/app/')
        self.assertContains(r, 'https://demo.supabase.co')
        self.assertContains(r, 'supabaseAnonKey')
        self.assertContains(r, 'anon')

    def test_built_assets_exist(self):
        import os
        import re
        from django.conf import settings
        for path in ('/app/', '/app/events/some-event', '/app/islam/quran/2'):
            html = self.client.get(path).content.decode()
            files = re.findall(r'"/static/spa/([^"]+\.(?:js|css))"', html)
            self.assertGreater(len(files), 3)
            for name in files:
                self.assertTrue(os.path.exists(
                    os.path.join(settings.BASE_DIR, 'static', 'spa', name)), name)

    def test_shell_names_the_files_of_the_page_asked_for(self):
        quran = self.client.get('/app/islam/quran/2').content.decode()
        self.assertIn('/chunk-Quran-', quran)
        self.assertIn('/chunk-IslamShell-', quran)
        self.assertNotIn('/chunk-Quran-', self.client.get('/app/events').content.decode())

    def test_shell_needs_no_database_once_warm(self):
        self.client.get('/app/')
        with self.assertNumQueries(0):
            self.client.get('/app/events')

    def test_loader_config_injected_from_site_settings(self):
        from core.models import SiteSettings
        SiteSettings.objects.create(loader_enabled=True, loader_style='sweep', loader_speed=140)
        r = self.client.get('/app/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, '"style": "sweep"')
        self.assertContains(r, '"speed": 140')
        self.assertContains(r, '"enabled": true')
