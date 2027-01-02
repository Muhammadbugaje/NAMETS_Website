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
        SiteSettings.objects.create(loader_enabled=True, loader_style='dawn', loader_speed=140)
        r = self.client.get('/app/')
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, '"style": "dawn"')
        self.assertContains(r, '"speed": 140')
        self.assertContains(r, '"enabled": true')


class PageMetaTests(TestCase):
    """Search engines and chat previews see a name and summary for each page."""

    def setUp(self):
        from django.core.cache import cache
        cache.clear()

    def test_each_page_has_its_own_title_and_summary(self):
        home = self.client.get('/app/').content.decode()
        quran = self.client.get('/app/islam/quran').content.decode()
        self.assertIn('<title>The Quran | NAMETS</title>', quran)
        self.assertNotIn('<title>The Quran', home)
        for page in (home, quran):
            self.assertIn('<meta name="description"', page)
            self.assertIn('og:image', page)

    def test_event_link_shows_the_event_and_a_hidden_notice_does_not(self):
        from datetime import timedelta
        from django.utils import timezone
        from communications.models import Announcement
        from events.models import Event
        now = timezone.now()
        Event.objects.create(title='Career "night" & talk', slug='career', description='<p>Bring <b>friends</b></p>',
                             start_datetime=now, end_datetime=now, location='Hall')
        page = self.client.get('/app/events/career').content.decode()
        self.assertIn('<title>Career &quot;night&quot; &amp; talk | NAMETS</title>', page)
        self.assertIn('content="Bring friends"', page)
        Announcement.objects.create(title='Not out yet', slug='later', content='secret',
                                    publish_at=now + timedelta(days=2), is_active=True)
        page = self.client.get('/app/announcements/later').content.decode()
        self.assertNotIn('Not out yet', page)
        self.assertNotIn('secret', page)

    def test_private_and_unknown_pages_are_not_listed(self):
        self.assertContains(self.client.get('/app/profile'), 'content="noindex"')
        self.assertNotContains(self.client.get('/app/events'), 'content="noindex"')

    def test_robots_and_sitemap(self):
        self.assertContains(self.client.get('/robots.txt'), '/sitemap.xml')
        r = self.client.get('/sitemap.xml')
        self.assertEqual(r['Content-Type'], 'application/xml; charset=utf-8')
        self.assertContains(r, '/app/islam/prophets</loc>')
        import xml.etree.ElementTree as tree
        tree.fromstring(r.content)


class AdminPagesOpenTests(TestCase):
    """Every Django admin list and add page must open, with a record of its own to show where we have one."""

    def test_lists_and_forms_open(self):
        from django.contrib import admin
        from django.contrib.auth import get_user_model
        from django.urls import reverse
        from academics.models import BookCategory, IslamiyyaSettings
        BookCategory.objects.create(name='Fiqh')
        IslamiyyaSettings.objects.get_or_create(pk=1)
        boss = get_user_model().objects.create_superuser(email='boss@example.com', password='x-Pass-12345')
        self.client.force_login(boss)
        bad = []
        for model, page in admin.site._registry.items():
            base = f'admin:{model._meta.app_label}_{model._meta.model_name}_'
            for kind in ('changelist', 'add'):
                try:
                    code = self.client.get(reverse(base + kind)).status_code
                except Exception as e:  # the test client raises what the page raised
                    code = repr(e)[:160]
                if code not in (200, 302) and not (kind == 'add' and code == 403):
                    bad.append((base + kind, code))
        self.assertEqual(bad, [])
