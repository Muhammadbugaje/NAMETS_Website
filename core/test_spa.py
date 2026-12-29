"""Phase 7: SPA shell tests."""
from django.test import TestCase, override_settings


class SPAShellTests(TestCase):
    def test_app_shell_renders(self):
        r = self.client.get('/app/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, 'id="root"')
        self.assertContains(r, 'static/spa/app.js')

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
        from django.conf import settings
        base = os.path.join(settings.BASE_DIR, 'static', 'spa')
        self.assertTrue(os.path.exists(os.path.join(base, 'app.js')))
        self.assertTrue(os.path.exists(os.path.join(base, 'app.css')))

    def test_loader_config_injected_from_site_settings(self):
        from core.models import SiteSettings
        SiteSettings.objects.create(loader_enabled=True, loader_style='sweep', loader_speed=140)
        r = self.client.get('/app/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, '"style": "sweep"')
        self.assertContains(r, '"speed": 140')
        self.assertContains(r, '"enabled": true')
