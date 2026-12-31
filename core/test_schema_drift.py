"""BUG-DRIFT-01 regression lock.

The live Aiven DB carries 19 columns that the cherry-picked repo had dropped:
  * accounts_user: email_verified, kind, last_seen_at, level, prefs
  * core_sitesettings: 14 branding/hero columns
Phase 1C restored them. This test makes sure nobody removes them again, and
that the migrations that add them stay present.
"""
from django.test import TestCase

from accounts.models import User
from core.models import SiteSettings


class RestoredSchemaTests(TestCase):
    USER_FIELDS = ('email_verified', 'kind', 'last_seen_at', 'level', 'prefs')
    SITESETTINGS_FIELDS = (
        'logo', 'watermark_enabled', 'watermark_opacity', 'print_motto',
        'print_footer', 'default_theme', 'default_accent', 'islamic_pattern',
        'show_bismillah', 'hero_style', 'hero_glass_headline',
        'hero_glass_text', 'hero_image_a', 'hero_image_b',
        'loader_enabled', 'loader_style', 'loader_speed',
        'loader_adaptive', 'loader_fast_ms', 'loader_slow_ms',
        'loader_fast_seconds', 'loader_slow_seconds',
    )

    def test_user_has_live_db_columns(self):
        names = {f.name for f in User._meta.get_fields()}
        missing = set(self.USER_FIELDS) - names
        self.assertEqual(missing, set(),
                         f'BUG-DRIFT-01 regression: User lost {missing}')

    def test_sitesettings_has_live_db_columns(self):
        names = {f.name for f in SiteSettings._meta.get_fields()}
        missing = set(self.SITESETTINGS_FIELDS) - names
        self.assertEqual(missing, set(),
                         f'BUG-DRIFT-01 regression: SiteSettings lost {missing}')

    def test_kind_defaults_and_choices(self):
        u = User(email='kind@b.co')
        self.assertEqual(u.kind, 'student')
        choices = dict(User.KIND_CHOICES)
        self.assertIn('exco', choices)

    def test_prefs_roundtrips_json(self):
        u = User.objects.create_user(email='prefs@b.co', password='x')
        u.prefs = {'theme': 'dark', 'accent': 'gold'}
        u.save()
        u.refresh_from_db()
        self.assertEqual(u.prefs['theme'], 'dark')

    def test_drift_migrations_exist(self):
        import os
        base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        acc = os.listdir(os.path.join(base, 'accounts', 'migrations'))
        core = os.listdir(os.path.join(base, 'core', 'migrations'))
        self.assertTrue(any(m.startswith('0006') and m.endswith('.py')
                            for m in acc), acc)
        self.assertTrue(any(m.startswith('0015') and m.endswith('.py')
                            for m in core), core)
