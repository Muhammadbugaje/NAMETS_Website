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
import json

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, SimpleTestCase, TestCase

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

    def test_only_the_loader_preview_may_be_framed_by_us(self):
        csp = 'Content-Security-Policy-Report-Only'
        preview = Client().get('/app/loader-preview?style=cube&speed=100')
        self.assertEqual(preview['X-Frame-Options'], 'SAMEORIGIN')
        self.assertIn("frame-ancestors 'self'", preview[csp])
        for path in ('/app/', '/app/dashboard', '/app/loader-preview/x'):
            r = Client().get(path)
            self.assertEqual(r['X-Frame-Options'], 'DENY', path)
            self.assertIn("frame-ancestors 'none'", r[csp], path)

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
        # S-07 (Phase 1C): search now requires login.
        from django.contrib.auth import get_user_model
        u = get_user_model().objects.create_user(
            email='search@b.co', password='Correct-horse-9')
        c = Client()
        c.force_login(u)
        r = c.get('/academics/students/search/', {'q': 'a'})
        self.assertEqual(r.status_code, 200)

    def test_student_search_redirects_anonymous(self):
        r = Client().get('/academics/students/search/', {'q': 'a'})
        self.assertEqual(r.status_code, 302)


class LoginLockoutTests(TestCase):
    """A-05 S-03: brute-force protection on the sign-in POST (dual IP + account scope)."""

    def setUp(self):
        cache.clear()
        User.objects.create_user(email='a@b.co', password='Correct-horse-9')
        self.c = Client()
        self.url = '/accounts/namets-exco/'

    def test_lockout_after_failures(self):
        for _ in range(5):
            self.c.post(self.url, {'email': 'a@b.co', 'password': 'wrong'}, REMOTE_ADDR='9.9.9.9')
        r = self.c.post(self.url, {'email': 'a@b.co', 'password': 'Correct-horse-9'}, REMOTE_ADDR='9.9.9.9')
        self.assertEqual(r.status_code, 429, 'correct password must still be locked out after 5 failures')

    def test_lockout_is_per_account_across_ips(self):
        for _ in range(5):
            self.c.post(self.url, {'email': 'a@b.co', 'password': 'wrong'}, REMOTE_ADDR='1.1.1.1')
        r = self.c.post(self.url, {'email': 'a@b.co', 'password': 'Correct-horse-9'}, REMOTE_ADDR='2.2.2.2')
        self.assertEqual(r.status_code, 429, 'rotating IPs must not reset an account lockout')

    def test_other_accounts_unaffected(self):
        for _ in range(5):
            self.c.post(self.url, {'email': 'a@b.co', 'password': 'wrong'}, REMOTE_ADDR='4.4.4.4')
        r = self.c.post(self.url, {'email': 'other@b.co', 'password': 'whatever'}, REMOTE_ADDR='5.5.5.5')
        self.assertNotEqual(r.status_code, 429, 'a lockout must not become a global denial of service')

    def test_successful_login_resets_counters(self):
        for _ in range(3):
            self.c.post(self.url, {'email': 'a@b.co', 'password': 'wrong'}, REMOTE_ADDR='6.6.6.6')
        ok = self.c.post(self.url, {'email': 'a@b.co', 'password': 'Correct-horse-9'}, REMOTE_ADDR='6.6.6.6')
        self.assertIn(ok.status_code, (302, 303))
        self.c.logout()
        # counters were reset: 3 more failures are allowed before lockout
        for _ in range(3):
            self.c.post(self.url, {'email': 'a@b.co', 'password': 'wrong'}, REMOTE_ADDR='6.6.6.6')
        r = self.c.post(self.url, {'email': 'a@b.co', 'password': 'wrong'}, REMOTE_ADDR='6.6.6.6')
        self.assertEqual(r.status_code, 200, 'post-login bucket should have been reset')


class ResultsPrivacyTests(TestCase):
    """A-05 S-06: results require login (D7: any signed-in public user may view; anon may not)."""

    def setUp(self):
        self.c = Client()

    def test_all_results_requires_login(self):
        r = self.c.get('/academics/results/')
        self.assertEqual(r.status_code, 302, 'anonymous results listing must redirect to login')
        self.assertIn('exco', r['Location'].lower())
        self.assertIn('next=', r['Location'])

    def test_logged_in_public_user_can_view_results(self):
        u = User.objects.create_user(email='public@b.co', password='Correct-horse-9')
        self.c.force_login(u)
        r = self.c.get('/academics/results/')
        self.assertEqual(r.status_code, 200)


class EscalationGateTests(TestCase):
    """A-05 S-04: exco/staff surfaces reject anonymous AND non-staff users.

    These are regression locks — the views were audited in this session and are
    correctly gated (decorator or in-view office checks); the tests keep them so.
    """

    STAFF_URLS = ('/dashboard/reassign/', '/my_dashboard/', '/my_dashboard/inbox/')

    def setUp(self):
        self.c = Client()
        self.public = User.objects.create_user(email='public@b.co', password='Correct-horse-9')

    def _assert_bounced_to_admin_login(self, r, label):
        self.assertEqual(r.status_code, 302, f'{label}: expected redirect, got {r.status_code}')
        self.assertIn('/admin/login/', r['Location'], f'{label}: must bounce to admin login')

    def test_staff_views_reject_anonymous(self):
        for url in self.STAFF_URLS:
            self._assert_bounced_to_admin_login(self.c.get(url), f'anon {url}')

    def test_staff_views_reject_public_users(self):
        """D7: a default public account must never reach exco surfaces."""
        self.c.force_login(self.public)
        for url in self.STAFF_URLS:
            self._assert_bounced_to_admin_login(self.c.get(url), f'public {url}')

    def test_manage_permissions_requires_holding_an_office(self):
        self.c.force_login(self.public)
        r = self.c.get('/dashboard/manage-permissions/')
        self.assertEqual(r.status_code, 302)
        self.assertIn('/dashboard/', r['Location'], 'no office -> bounced to own dashboard')

    def test_switch_office_rejects_foreign_assignment(self):
        from accounts.models import Office, OfficeAssignment
        other = User.objects.create_user(email='other@b.co', password='Correct-horse-9')
        office = Office.objects.create(name='Test Office')
        assignment = OfficeAssignment.objects.create(user=other, office=office)
        self.c.force_login(self.public)
        r = self.c.get(f'/dashboard/switch/{assignment.id}/')
        self.assertEqual(r.status_code, 404, 'must not switch into an office you do not hold')


class StoredXssTests(TestCase):
    """A-05 S-05: rich-text sinks strip scripts (stored XSS) — CSP report-only backs this up."""

    def test_clean_html_preserves_legit_rich_text(self):
        """Sanitisation must not eat CKEditor markup (style, colspan, h1, links)."""
        from core.security import clean_html
        html = ('<h1>Title</h1><p style="color:red">Hi <strong>there</strong></p>'
                '<table><tr><td colspan="2">x</td></tr></table>'
                '<a href="https://example.com">link</a><ul><li>a</li></ul>')
        out = clean_html(html)
        for frag in ('<h1>', 'style="color:red', 'color:red', '<strong>', 'colspan="2"',
                     'href="https://example.com"', '<li>'):
            self.assertIn(frag, out, f'legit markup lost: {frag}')

    def test_clean_html_strips_weapons(self):
        from core.security import clean_html
        out = clean_html('<p onclick="x()">Hi</p><script>alert(1)</script>'
                         '<img src=x onerror=alert(1)><iframe src="https://evil.example"></iframe>'
                         '<a href="javascript:alert(1)">x</a>')
        for bad in ('<script', 'onclick', 'onerror', '<iframe', 'javascript:'):
            self.assertNotIn(bad, out, f'weapon survived: {bad}')

    def test_stored_announcement_script_is_inert(self):
        from communications.models import Announcement
        Announcement.objects.create(
            title='T', slug='t',
            content='<p>Safe</p><script>alert(1)</script><img src=x onerror=alert(2)>',
        )
        r = Client().get('/communications/announcements/t/')
        self.assertEqual(r.status_code, 200)
        body = r.content.decode()
        self.assertIn('Safe', body)
        self.assertNotIn('<script>alert(1)</script>', body, 'stored script must not render')
        self.assertNotIn('onerror=alert(2)', body, 'handler must not render')

    def test_reflected_query_is_escaped(self):
        r = Client().get('/academics/students/search/', {'q': '"><script>alert(1)</script>'})
        body = r.content.decode()
        self.assertNotIn('<script>alert(1)</script>', body, 'reflected input must be escaped')

    def test_json_safe_blocks_script_breakout(self):
        """JSON embedded in <script> must not allow a `</script>` breakout."""
        from core.templatetags.security_extras import json_safe
        out = str(json_safe('{"q":"</script><script>alert(1)</script>"}'))
        self.assertNotIn('</script', out)
        self.assertNotIn('<script', out)
        self.assertIn('\\u003c', out)
        # still valid JSON after unescaping by the JS parser
        import json as _json
        self.assertEqual(_json.loads(out.replace('\\u003c', '<').replace('\\u003e', '>').replace('\\u0026', '&'))['q'],
                         '</script><script>alert(1)</script>')


class SettingsHardeningTests(SimpleTestCase):
    """A-04 K3 — S-02/S-08: env-driven hosts, production HTTPS block, no secrets in tree.

    Runs `import namets.settings` in a subprocess with controlled env vars so
    the module-level guards are exercised exactly as a production boot would.
    """

    def _run_settings(self, env_overrides, script="import namets.settings"):
        import os
        import subprocess
        import sys
        env = dict(os.environ)
        env.update(env_overrides)
        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        return subprocess.run(
            [sys.executable, '-c', script],
            cwd=repo_root, env=env, capture_output=True, text=True, timeout=60,
        )

    PROD_SCRIPT = (
        "import namets.settings as s; "
        "assert s.ALLOWED_HOSTS == ['example.com', 'namets-web.muhammad-iliyasu2348.workers.dev'], s.ALLOWED_HOSTS; "
        "assert 'https://namets-web.muhammad-iliyasu2348.workers.dev' in s.CSRF_TRUSTED_ORIGINS, s.CSRF_TRUSTED_ORIGINS; "
        "assert s.SESSION_COOKIE_SECURE and s.CSRF_COOKIE_SECURE, 'secure cookies'; "
        "assert s.SECURE_SSL_REDIRECT, 'ssl redirect'; "
        "assert s.SECURE_HSTS_SECONDS == 31536000, s.SECURE_HSTS_SECONDS; "
        "assert s.X_FRAME_OPTIONS == 'DENY', s.X_FRAME_OPTIONS; "
        "assert s.PASSWORD_HASHERS[0].endswith('Argon2PasswordHasher'), s.PASSWORD_HASHERS; "
        "assert s.SECURE_PROXY_SSL_HEADER == ('HTTP_X_FORWARDED_PROTO', 'https'); "
        "print('PROD_OK')"
    )

    def test_production_boot_has_full_https_block(self):
        r = self._run_settings({
            'DEBUG': 'False',
            'ALLOWED_HOSTS': 'example.com',
            'SECURE_SSL_REDIRECT': 'True',
            'SESSION_COOKIE_SECURE': 'True',
            'CSRF_COOKIE_SECURE': 'True',
        }, script=self.PROD_SCRIPT)
        self.assertEqual(r.returncode, 0, f"stdout={r.stdout}\nstderr={r.stderr}")
        self.assertIn('PROD_OK', r.stdout)

    def test_production_rejects_wildcard_hosts(self):
        r = self._run_settings({'DEBUG': 'False', 'ALLOWED_HOSTS': '*'})
        self.assertNotEqual(r.returncode, 0, 'wildcard hosts must abort a production boot')
        self.assertIn('ALLOWED_HOSTS', r.stderr)

    def test_live_site_never_runs_in_debug(self):
        r = self._run_settings({'DEBUG': 'True', 'RENDER': 'true', 'ALLOWED_HOSTS': 'example.com', 'SECRET_KEY': 'x' * 50},
                               script="import namets.settings as s; assert s.DEBUG is False; print('OFF')")
        self.assertIn('OFF', r.stdout, r.stderr)

    def test_debug_allows_wildcard_hosts(self):
        r = self._run_settings({'DEBUG': 'True', 'ALLOWED_HOSTS': '*'})
        self.assertEqual(r.returncode, 0, f"local dev must still boot: {r.stderr}")

    def test_production_requires_secret_key(self):
        r = self._run_settings({
            'DEBUG': 'False',
            'ALLOWED_HOSTS': 'example.com',
            'SECRET_KEY': '',  # explicit empty beats .env (dotenv does not override)
        })
        self.assertNotEqual(r.returncode, 0, 'production boot without SECRET_KEY must abort')
        self.assertIn('SECRET_KEY', r.stderr)

    def test_no_hardcoded_secrets_in_settings(self):
        """S-08: settings.py must carry no literal secrets (env only).

        Markers below are non-secret fragments (prefixes/filenames); the actual
        secret VALUES are asserted via env-equality in
        test_dynamic_secrets_come_from_env so no key material lives in this file.
        """
        import os
        repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(repo_root, 'namets', 'settings.py'), encoding='utf-8') as fh:
            src = fh.read()
        for marker, label in [
            ('eyJhbGciOiJIUzI1NiIs', 'n8n JWT literal'),
            ('sk_test_', 'paystack secret key literal'),
            ('pk_test_', 'paystack public key literal'),
            ('fallback-dev-key', 'weak SECRET_KEY fallback'),
            ('django-insecure', 'committed SECRET_KEY'),
        ]:
            self.assertNotIn(marker, src, f'hard-coded {label} found in settings.py')

    def test_dynamic_secrets_come_from_env(self):
        """The real secret values must equal the environment — i.e. settings.py
        contributes nothing of its own (regression guard for S-08)."""
        import os
        from django.conf import settings
        self.assertEqual(settings.N8N_API_TOKEN, os.environ.get('N8N_API_TOKEN', ''))
        self.assertEqual(settings.WEBHOOK_SECRET, os.environ.get('WEBHOOK_SECRET', ''))
        self.assertEqual(settings.PAYSTACK_SECRET_KEY, os.environ.get('PAYSTACK_SECRET_KEY', ''))
        self.assertEqual(settings.PAYSTACK_PUBLIC_KEY, os.environ.get('PAYSTACK_PUBLIC_KEY', ''))


class TokenApiCsrfExemptTests(TestCase):
    """Regression: Bearer-token API POSTs must not die with
    'CSRF check Failed' (the Profile page bug). Token auth uses no
    ambient credentials, so CSRF does not apply to it."""

    def test_profile_post_with_bearer_token_no_cookie(self):
        self.client = Client(enforce_csrf_checks=True)
        r = self.client.post('/api/v1/auth/register',
                             data=json.dumps({'name': 'Csrf Tester',
                                              'email': 'csrf.tester@b.co',
                                              'password': 'Correct-horse-9',
                                              'terms': True}),
                             content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:300])
        token = r.json()['token']
        r2 = self.client.post('/api/v1/profile',
                              data=json.dumps({'first_name': 'Csrf'}),
                              content_type='application/json',
                              HTTP_AUTHORIZATION=f'Bearer {token}')
        self.assertEqual(r2.status_code, 200, r2.content[:300])
        self.assertNotIn(b'CSRF', r2.content)
