"""A-04 K2 — security tests ported from the fork (core/test_security.py).

Portable subset only: every test below targets something that exists in THIS
repo. Fork-only tests were deliberately NOT ported and are tracked instead:
  - LoginTests.test_lockout_after_failures -> written in A-05 (S-03, needs the
    rate_limit decorator wired onto accounts.views.portal_entry first)
  - PublicResultsTests.test_all_results_requires_login -> A-05 (S-06: the view
    is currently public; test-first fix lands there)
  - PublicShellTests (SiteSettings.hero_style glass hero) -> fork-only model
    field, deferred with CP1 design inputs (amendment A-006)
  - DataHubTests / BrandingTests (data hub, export, core.branding) -> fork-only
    features not present in this repo (D3: those apps were dropped)
  - test_default_logo_in_pages (namets-logo.svg) -> main repo uses a different
    logo asset
"""
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase

from core.security import clean_html, rate_check, validate_upload
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile

User = get_user_model()


class SanitiserTests(TestCase):
    def test_script_and_handlers_removed(self):
        out = clean_html('<p onclick="x()">Hi</p><script>alert(1)</script><img src=x onerror=alert(1)>')
        self.assertNotIn('<script', out)
        self.assertNotIn('onclick', out)
        self.assertNotIn('onerror', out)
        self.assertIn('Hi', out)

    def test_javascript_url_removed(self):
        self.assertNotIn('javascript:', clean_html('<a href="javascript:alert(1)">x</a>'))

    def test_linkify_adds_noreferrer(self):
        out = clean_html('<p>see https://example.com</p>')
        self.assertIn('rel="noopener noreferrer nofollow"', out)


class RateLimitTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_blocks_after_limit(self):
        for _ in range(5):
            self.assertTrue(rate_check('login', 'ip:1.1.1.1')[0])
        self.assertFalse(rate_check('login', 'ip:1.1.1.1')[0])
        # a different identity is unaffected
        self.assertTrue(rate_check('login', 'ip:2.2.2.2')[0])

    def test_window_resets(self):
        for _ in range(5):
            rate_check('login', 'ip:3.3.3.3')
        self.assertFalse(rate_check('login', 'ip:3.3.3.3')[0])
        cache.clear()
        self.assertTrue(rate_check('login', 'ip:3.3.3.3')[0])


class UploadValidationTests(TestCase):
    def _upload(self, name, data):
        return SimpleUploadedFile(name, data)

    def test_rejects_wrong_extension(self):
        with self.assertRaises(ValidationError):
            validate_upload(self._upload('evil.exe', b'MZ\x90\x00'), {'pdf', 'png'})

    def test_rejects_extension_content_mismatch(self):
        # claims .png but is actually a PDF
        with self.assertRaises(ValidationError):
            validate_upload(self._upload('fake.png', b'%PDF-1.7 not a png'), {'png'})

    def test_rejects_oversize(self):
        with self.assertRaises(ValidationError):
            validate_upload(self._upload('big.pdf', b'%PDF' + b'0' * 64), {'pdf'}, max_mb=0)

    def test_accepts_matching_magic_bytes(self):
        f = self._upload('ok.png', b'\x89PNG\r\n\x1a\n' + b'0' * 16)
        self.assertEqual(validate_upload(f, {'png'}).name, 'ok.png')


class HeadersTests(TestCase):
    def test_csp_report_only_header_present(self):
        r = Client().get('/')
        self.assertIn(r.status_code, (200, 302), 'homepage should render or redirect, not error')
        self.assertTrue(
            r.has_header('Content-Security-Policy-Report-Only') or r.has_header('Content-Security-Policy'),
            'security middleware must set a CSP header',
        )
        # staged rollout: enforce only when CSP_ENFORCE=true (default report-only)
        self.assertTrue(r.has_header('Content-Security-Policy-Report-Only'))

    def test_clickjacking_header_is_deny(self):
        r = Client().get('/')
        self.assertEqual(r['X-Frame-Options'], 'DENY')

    def test_permissions_policy_and_nosniff(self):
        r = Client().get('/')
        self.assertTrue(r.has_header('Permissions-Policy'))
        self.assertEqual(r['X-Content-Type-Options'], 'nosniff')


class LoginTests(TestCase):
    def setUp(self):
        cache.clear()
        self.u = User.objects.create_user(email='a@b.co', password='Correct-horse-9')
        self.c = Client()
        self.url = '/accounts/namets-exco/'

    def test_open_redirect_blocked(self):
        """portal_entry must never bounce to an attacker-supplied `next`."""
        r = self.c.post(self.url, {
            'email': 'a@b.co', 'password': 'Correct-horse-9',
            'next': 'https://evil.example/',
        })
        self.assertIn(r.status_code, (302, 303))
        self.assertNotIn('evil.example', r.get('Location', ''))

    def test_bad_credentials_not_logged_in(self):
        r = self.c.post(self.url, {'email': 'a@b.co', 'password': 'wrong'}, REMOTE_ADDR='9.9.9.9')
        self.assertEqual(r.status_code, 200)  # re-renders form with error
        self.assertNotIn('_auth_user_id', self.c.session)


class PublicSearchSmokeTests(TestCase):
    def test_student_search_page_renders(self):
        r = Client().get('/academics/students/search/', {'q': 'a'})
        self.assertEqual(r.status_code, 200)
