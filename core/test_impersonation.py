"""Regression tests for superuser impersonation and its read-only guard."""
import json
from pathlib import Path
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from django.contrib.messages import get_messages
from django.contrib.staticfiles import finders
from django.core.cache import cache
from django.http import HttpResponse
from django.test import Client, RequestFactory, TestCase
from django.urls import reverse

from accounts.models import Department, Office, OfficeAssignment
from governance.models import AuditLog, Task

from .impersonation import IMPERSONATE_SESSION_KEY
from .middleware import ImpersonationMiddleware

User = get_user_model()


class ImpersonationFixture:
    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_superuser(
            email='imp-admin@example.com', password='pw123456',
            first_name='Admin', last_name='Root')
        self.admin2 = User.objects.create_superuser(
            email='imp-admin2@example.com', password='pw123456',
            first_name='Second', last_name='Admin')
        self.bob = User.objects.create_user(
            email='bob@example.com', password='pw123456',
            first_name='Bob', last_name='Target', kind='student',
            matric_number='MAT-777')
        self.alice = User.objects.create_user(
            email='alice@example.com', password='pw123456',
            first_name='Alice', last_name='Tutor', kind='tutor')
        self.inactive = User.objects.create_user(
            email='inactive-imp@example.com', password='pw123456',
            first_name='Inactive', last_name='Target', is_active=False)
        self.staff = User.objects.create_user(
            email='staff-imp@example.com', password='pw123456',
            first_name='Staff', last_name='Person', is_staff=True)

        self.dept_cs = Department.objects.create(name='Computer Science', code='CSC')
        self.dept_law = Department.objects.create(name='Law', code='LAW')
        self.office_a = Office.objects.create(name='Office A', rank=4)
        self.office_b = Office.objects.create(name='Office B', rank=3)

        self.bob.department = self.dept_cs
        self.bob.save(update_fields=['department'])
        self.alice.department = self.dept_law
        self.alice.save(update_fields=['department'])
        OfficeAssignment.objects.create(
            user=self.bob, office=self.office_a, is_active=True)
        OfficeAssignment.objects.create(
            user=self.bob, office=self.office_b, is_active=False)
        OfficeAssignment.objects.create(
            user=self.alice, office=self.office_b, is_active=False)

    def login(self, user):
        self.client.force_login(user)
        return self.client

    def start_impersonation(self, target):
        r = self.client.post(
            reverse('core:impersonate_start', args=[target.pk]))
        self.assertEqual(r.status_code, 302, r.content[:500])
        self.assertEqual(int(self.client.session[IMPERSONATE_SESSION_KEY]), target.pk)
        return r


class ImpersonationPickerTests(ImpersonationFixture, TestCase):
    def test_picker_requires_login_and_superuser(self):
        pick_url = reverse('core:impersonate_pick')
        self.client.logout()
        r = self.client.get(pick_url)
        self.assertEqual(r.status_code, 302)
        self.assertIn(settings.LOGIN_URL, r['Location'])

        for user in (self.alice, self.staff):
            with self.subTest(user=user.email):
                self.login(user)
                r = self.client.get(pick_url)
                self.assertEqual(r.status_code, 403)
                self.client.logout()

        self.login(self.admin)
        r = self.client.get(pick_url)
        self.assertEqual(r.status_code, 200, r.content[:500])
        listed = {u.pk for u in r.context['page'].object_list}
        self.assertIn(self.bob.pk, listed)
        self.assertIn(self.alice.pk, listed)
        self.assertIn(self.admin2.pk, listed)
        self.assertNotIn(self.admin.pk, listed)  # never offer self
        self.assertNotIn(self.inactive.pk, listed)
        self.assertEqual(
            r.context['total_users'],
            User.objects.filter(is_active=True).exclude(pk=self.admin.pk).count(),
        )
        self.assertContains(r, 'csrfmiddlewaretoken')
        self.assertContains(
            r, reverse('core:impersonate_start', args=[self.bob.pk]))
        # Only the active assignment is offered/summarised for bob.
        bob_row = next(u for u in r.context['page'].object_list if u.pk == self.bob.pk)
        self.assertEqual(
            [a.office_id for a in bob_row.active_assignments],
            [self.office_a.pk],
        )

    def test_picker_search_and_filters(self):
        self.login(self.admin)
        pick_url = reverse('core:impersonate_pick')

        def listed(query):
            r = self.client.get(pick_url + query)
            self.assertEqual(r.status_code, 200, r.content[:500])
            return r, {u.pk for u in r.context['page'].object_list}

        _, pks = listed('?q=Bob')
        self.assertEqual(pks, {self.bob.pk})
        for query in ('?q=bob@example.com', '?q=MAT-777', '?q=Target'):
            _, pks = listed(query)
            self.assertEqual(pks, {self.bob.pk}, query)
        r, pks = listed('?q=zzz-no-match')
        self.assertEqual(pks, set())
        self.assertContains(r, 'Nobody matches')

        # Own account is never offered even when it matches the search.
        _, pks = listed('?q=imp-admin%40example.com')
        self.assertEqual(pks, set())

        _, pks = listed('?kind=tutor')
        self.assertEqual(pks, {self.alice.pk})
        r, pks = listed('?kind=not-a-kind')
        self.assertEqual(r.context['kind'], '')
        self.assertEqual(
            pks,
            set(User.objects.filter(is_active=True).exclude(pk=self.admin.pk)
                .values_list('pk', flat=True)),
        )

        _, pks = listed(f'?department={self.dept_cs.pk}')
        self.assertEqual(pks, {self.bob.pk})
        r, _ = listed('?department=not-a-number')
        self.assertEqual(r.context['department'], '')

        _, pks = listed(f'?office={self.office_a.pk}')
        self.assertEqual(pks, {self.bob.pk})
        # Inactive assignment does not match the active-office filter.
        _, pks = listed(f'?office={self.office_b.pk}')
        self.assertEqual(pks, set())
        r, _ = listed('?office=invalid')
        self.assertEqual(r.context['office'], '')

    def test_picker_paginates_25_per_page(self):
        self.login(self.admin)
        pick_url = reverse('core:impersonate_pick')
        for index in range(27):
            User.objects.create_user(
                email=f'pager{index:02d}@example.com', password='pw123456',
                first_name=f'Pager{index:02d}', last_name='Person')
        expected_total = User.objects.filter(
            is_active=True).exclude(pk=self.admin.pk).count()
        self.assertGreater(expected_total, 27)
        r = self.client.get(pick_url)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.context['total_users'], expected_total)
        self.assertEqual(len(r.context['page'].object_list), 25)
        self.assertTrue(r.context['is_paginated'])
        self.assertContains(r, '?page=2')

        r = self.client.get(pick_url + '?page=2')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(
            len(r.context['page'].object_list), expected_total - 25)
        self.assertEqual(r.context['page'].number, 2)

        # Out-of-range page falls back to the last page.
        r = self.client.get(pick_url + '?page=99')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.context['page'].number, 2)

        # Query is preserved in pagination links.
        r = self.client.get(pick_url + '?q=Pager&page=1')
        self.assertContains(r, 'q=Pager')

    def test_picker_and_start_denied_while_impersonating(self):
        self.login(self.admin)
        self.start_impersonation(self.bob)
        r = self.client.get(reverse('core:impersonate_pick'))
        self.assertEqual(r.status_code, 403)
        r = self.client.post(
            reverse('core:impersonate_start', args=[self.alice.pk]))
        self.assertEqual(r.status_code, 403)
        self.assertEqual(int(self.client.session[IMPERSONATE_SESSION_KEY]), self.bob.pk)

        # Even when the impersonated target is a superuser, a nested
        # impersonation is blocked.
        session = self.client.session
        session.pop(IMPERSONATE_SESSION_KEY)
        session[IMPERSONATE_SESSION_KEY] = self.admin2.pk
        session.save()
        r = self.client.post(
            reverse('core:impersonate_start', args=[self.bob.pk]))
        self.assertEqual(r.status_code, 403)
        self.assertEqual(int(self.client.session[IMPERSONATE_SESSION_KEY]), self.admin2.pk)


class ImpersonationStartStopTests(ImpersonationFixture, TestCase):
    def test_start_requires_post_superuser_active_target_and_not_self(self):
        start_bob = reverse('core:impersonate_start', args=[self.bob.pk])

        # Anonymous -> login redirect.
        self.client.logout()
        r = self.client.post(start_bob)
        self.assertEqual(r.status_code, 302)
        self.assertIn(settings.LOGIN_URL, r['Location'])
        self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)

        # Non-superuser accounts (regular and staff) are denied.
        for user in (self.alice, self.staff):
            with self.subTest(user=user.email):
                self.login(user)
                r = self.client.post(start_bob)
                self.assertEqual(r.status_code, 403)
                self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)

        self.login(self.admin)
        # GET is not allowed for state changes.
        r = self.client.get(start_bob)
        self.assertEqual(r.status_code, 405)

        # Inactive targets are rejected with 404.
        r = self.client.post(
            reverse('core:impersonate_start', args=[self.inactive.pk]))
        self.assertEqual(r.status_code, 404)
        self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)

        # Starting as self redirects back with an error and no session key.
        r = self.client.post(
            reverse('core:impersonate_start', args=[self.admin.pk]))
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('core:impersonate_pick'))
        self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)
        msgs = [str(m) for m in get_messages(r.wsgi_request)]
        self.assertTrue(any('already yourself' in m for m in msgs), msgs)
        self.assertFalse(AuditLog.objects.filter(action='other').exists())

        # Valid start redirects to the dashboard, stores the target and audits.
        r = self.client.post(start_bob)
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('dashboards:dashboard'))
        self.assertEqual(int(self.client.session[IMPERSONATE_SESSION_KEY]), self.bob.pk)
        audit = AuditLog.objects.get(action='other')
        self.assertEqual(audit.user_id, self.admin.pk)
        self.assertEqual(audit.target_model, 'User')
        self.assertEqual(audit.target_id, self.bob.pk)
        self.assertIn('start', audit.object_repr.lower())
        self.assertIn('Bob Target', audit.object_repr)
        self.assertEqual(audit.changes['event'], 'start')
        self.assertEqual(audit.changes['target_user_id'], self.bob.pk)
        self.assertEqual(audit.changes['target_email'], self.bob.email)
        self.assertEqual(audit.changes['actor_user_id'], self.admin.pk)
        self.assertEqual(audit.changes['actor_email'], self.admin.email)

    def test_start_from_nested_impersonation_is_denied(self):
        self.login(self.admin)
        self.start_impersonation(self.bob)
        r = self.client.post(
            reverse('core:impersonate_start', args=[self.alice.pk]))
        self.assertEqual(r.status_code, 403)
        self.assertEqual(int(self.client.session[IMPERSONATE_SESSION_KEY]), self.bob.pk)

    def test_stop_restores_admin_and_audits(self):
        self.login(self.admin)
        self.start_impersonation(self.bob)
        AuditLog.objects.filter(action='other').delete()

        # While acting as bob the API sees bob, not the superuser.
        r = self.client.get('/api/v1/tasks/meta')
        self.assertEqual(r.status_code, 200, r.content)
        body = r.json()
        self.assertFalse(body['can_manage_all'])
        self.assertFalse(body['is_manager'])
        self.assertTrue(body['can_manage'])  # bob holds an active office

        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.wsgi_request.user.pk, self.bob.pk)
        self.assertEqual(r.wsgi_request.impersonator.pk, self.admin.pk)

        r = self.client.post(reverse('core:impersonate_stop'))
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('dashboards:dashboard'))
        self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)
        audit = AuditLog.objects.get(action='other')
        self.assertEqual(audit.user_id, self.admin.pk)
        self.assertEqual(audit.target_id, self.bob.pk)
        self.assertEqual(audit.changes['event'], 'stop')
        self.assertEqual(audit.changes['actor_user_id'], self.admin.pk)
        self.assertEqual(audit.changes['target_email'], self.bob.email)

        # Admin identity is back.
        r = self.client.get('/api/v1/tasks/meta')
        self.assertEqual(r.status_code, 200)
        body = r.json()
        self.assertTrue(body['can_manage_all'])
        self.assertTrue(body['is_manager'])

    def test_stop_without_impersonation_is_harmless(self):
        self.login(self.admin)
        r = self.client.post(reverse('core:impersonate_stop'))
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('dashboards:dashboard'))
        self.assertFalse(AuditLog.objects.filter(action='other').exists())

        self.login(self.alice)
        r = self.client.post(reverse('core:impersonate_stop'))
        self.assertEqual(r.status_code, 302)
        self.assertFalse(AuditLog.objects.filter(action='other').exists())

        r = self.client.get(reverse('core:impersonate_stop'))
        self.assertEqual(r.status_code, 405)

    def test_impersonation_audit_failure_never_breaks_flow(self):
        self.login(self.admin)
        with patch('core.impersonation_views.AuditLog.objects.create',
                   side_effect=RuntimeError('audit down')):
            r = self.client.post(
                reverse('core:impersonate_start', args=[self.bob.pk]))
            self.assertEqual(r.status_code, 302)
            self.assertEqual(r['Location'], reverse('dashboards:dashboard'))
            self.assertEqual(
                int(self.client.session[IMPERSONATE_SESSION_KEY]), self.bob.pk)
        with patch('core.impersonation_views.AuditLog.objects.create',
                   side_effect=RuntimeError('audit down')):
            r = self.client.post(reverse('core:impersonate_stop'))
            self.assertEqual(r.status_code, 302)
            self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)


class ImpersonationMiddlewareTests(ImpersonationFixture, TestCase):
    def _make_request(self, method, path, user, target_id=None, include_key=True):
        factory = RequestFactory()
        request = getattr(factory, method.lower())(path)
        request.user = user
        request.session = {}
        if include_key:
            request.session[IMPERSONATE_SESSION_KEY] = target_id
        return request

    def _run(self, request):
        seen = {}

        def downstream(req):
            seen['user'] = req.user
            seen['impersonator'] = req.impersonator
            seen['is_impersonating'] = req.is_impersonating
            seen['called'] = True
            return HttpResponse('downstream-ok')

        response = ImpersonationMiddleware(downstream)(request)
        return response, seen

    def test_middleware_swaps_user_for_valid_superuser_session(self):
        request = self._make_request(
            'GET', '/dashboard/', self.admin, self.bob.pk)
        response, seen = self._run(request)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(seen['called'])
        self.assertEqual(seen['user'], self.bob)
        self.assertEqual(seen['impersonator'], self.admin)
        self.assertTrue(seen['is_impersonating'])
        self.assertEqual(request.session.get(IMPERSONATE_SESSION_KEY), self.bob.pk)

    def test_middleware_clears_stale_or_unauthorized_sessions(self):
        inactive_super = User.objects.create_superuser(
            email='inactive-super@example.com', password='pw123456')
        inactive_super.is_active = False
        cases = [
            ('missing target', self.admin, 999999),
            ('inactive target', self.admin, self.inactive.pk),
            ('self target', self.admin, self.admin.pk),
            ('malformed target', self.admin, 'not-an-id'),
            ('non-superuser actor', self.alice, self.bob.pk),
            ('staff non-superuser actor', self.staff, self.bob.pk),
            ('anonymous actor', AnonymousUser(), self.bob.pk),
            ('inactive superuser actor', inactive_super, self.bob.pk),
        ]
        for label, actor, target_id in cases:
            with self.subTest(case=label):
                request = self._make_request(
                    'GET', '/dashboard/', actor, target_id)
                response, seen = self._run(request)
                self.assertEqual(response.status_code, 200)
                self.assertTrue(seen['called'])
                self.assertIs(seen['user'], actor)
                self.assertIsNone(seen['impersonator'])
                self.assertFalse(seen['is_impersonating'])
                self.assertNotIn(IMPERSONATE_SESSION_KEY, request.session)

    def test_middleware_no_session_leaves_user_alone(self):
        request = self._make_request(
            'GET', '/dashboard/', self.admin, include_key=False)
        response, seen = self._run(request)
        self.assertEqual(response.status_code, 200)
        self.assertIs(seen['user'], self.admin)
        self.assertIsNone(seen['impersonator'])
        self.assertFalse(seen['is_impersonating'])

    def test_read_only_guard_blocks_writes_and_allows_safe_and_stop_paths(self):
        # Safe methods always pass through.
        for method in ('GET', 'HEAD', 'OPTIONS'):
            with self.subTest(method=method):
                request = self._make_request(
                    method, '/api/v1/tasks', self.admin, self.bob.pk)
                response, seen = self._run(request)
                self.assertEqual(response.status_code, 200)
                self.assertTrue(seen['called'])

        # Blocked API write returns JSON 403 with the read-only code.
        request = self._make_request(
            'POST', '/api/v1/tasks', self.admin, self.bob.pk)
        response, seen = self._run(request)
        self.assertEqual(response.status_code, 403)
        self.assertIn('application/json', response['Content-Type'])
        payload = json.loads(response.content)
        self.assertEqual(payload['code'], 'read_only')
        self.assertIn('read-only', payload['detail'].lower())
        self.assertNotIn('called', seen)

        # Blocked legacy write returns HTML 403.
        request = self._make_request(
            'POST', '/governance/tasks/1/delete/', self.admin, self.bob.pk)
        response, seen = self._run(request)
        self.assertEqual(response.status_code, 403)
        self.assertIn('text/html', response['Content-Type'])
        self.assertIn(b'Impersonation is read-only', response.content)
        self.assertNotIn('called', seen)

        for method in ('PUT', 'PATCH', 'DELETE'):
            with self.subTest(method=method):
                request = self._make_request(
                    method, '/api/v1/tasks/1', self.admin, self.bob.pk)
                response, seen = self._run(request)
                self.assertEqual(response.status_code, 403)
                self.assertNotIn('called', seen)

        # Stopping impersonation and logging out remain allowed writes.
        for path in (
            reverse('core:impersonate_stop'),
            reverse('accounts:logout'),
            '/admin/logout/',
        ):
            with self.subTest(path=path):
                request = self._make_request(
                    'POST', path, self.admin, self.bob.pk)
                response, seen = self._run(request)
                self.assertEqual(response.status_code, 200)
                self.assertTrue(seen.get('called'))

        # Without an impersonation session, writes are not blocked.
        request = self._make_request(
            'POST', '/api/v1/tasks', self.admin, include_key=False)
        response, seen = self._run(request)
        self.assertEqual(response.status_code, 200)
        self.assertTrue(seen.get('called'))

    def test_read_only_guard_blocks_writes_during_real_request(self):
        self.login(self.admin)
        self.start_impersonation(self.bob)
        r = self.client.get('/api/v1/tasks/meta')
        self.assertEqual(r.status_code, 200)
        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200)

        before = Task.objects.count()
        r = self.client.post(
            '/api/v1/tasks',
            data=json.dumps({'title': 'Blocked task',
                             'assigned_to': self.alice.pk}),
            content_type='application/json',
        )
        self.assertEqual(r.status_code, 403, r.content)
        self.assertEqual(r.json()['code'], 'read_only')
        self.assertEqual(Task.objects.count(), before)

        task = Task.objects.create(
            title='Protected from impersonated deletion',
            assigned_to=self.alice, assigned_by=self.admin)
        r = self.client.post(
            reverse('governance:task_delete', args=[task.pk]))
        self.assertEqual(r.status_code, 403)
        self.assertIn(b'Impersonation is read-only', r.content)
        self.assertTrue(Task.objects.filter(pk=task.pk).exists())

        # Stopping is allowed and restores write access.
        r = self.client.post(reverse('core:impersonate_stop'))
        self.assertEqual(r.status_code, 302)
        self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)
        r = self.client.post(
            '/api/v1/tasks',
            data=json.dumps({'title': 'Allowed after stop',
                             'assigned_to': self.alice.pk}),
            content_type='application/json',
        )
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(Task.objects.filter(title='Allowed after stop').exists())

    def test_middleware_is_registered_after_authentication(self):
        middleware = list(settings.MIDDLEWARE)
        auth_index = middleware.index(
            'django.contrib.auth.middleware.AuthenticationMiddleware')
        imp_index = middleware.index(
            'core.middleware.ImpersonationMiddleware')
        messages_index = middleware.index(
            'django.contrib.messages.middleware.MessageMiddleware')
        self.assertEqual(imp_index, auth_index + 1)
        self.assertLess(imp_index, messages_index)

    def test_stale_session_is_cleared_on_real_request(self):
        self.login(self.admin)
        for stale_value in (999999, self.inactive.pk, self.admin.pk, 'garbage'):
            with self.subTest(value=stale_value):
                session = self.client.session
                session[IMPERSONATE_SESSION_KEY] = stale_value
                session.save()
                r = self.client.get(reverse('dashboards:dashboard'))
                self.assertEqual(r.status_code, 200)
                self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)
                self.assertEqual(r.wsgi_request.user.pk, self.admin.pk)
                self.assertNotContains(r, 'id="impersonation-banner"')

        # Non-superuser with a forged session key keeps their own account.
        self.login(self.alice)
        session = self.client.session
        session[IMPERSONATE_SESSION_KEY] = self.bob.pk
        session.save()
        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200)
        self.assertNotIn(IMPERSONATE_SESSION_KEY, self.client.session)
        self.assertEqual(r.wsgi_request.user.pk, self.alice.pk)
        self.assertNotContains(r, 'id="impersonation-banner"')


class ImpersonationUiTests(ImpersonationFixture, TestCase):
    def test_banner_shell_entries_and_assets(self):
        # Superuser sees the picker entry in shell/sidebar, never the banner.
        self.login(self.admin)
        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200, r.content[:500])
        html = r.content.decode('utf-8')
        self.assertIn(reverse('core:impersonate_pick'), html)
        self.assertIn('Act as another user', html)
        self.assertNotIn('id="impersonation-banner"', html)
        self.assertNotIn('<body class="impersonating">', html)
        self.assertIn('/static/css/impersonation.css', html)
        self.assertIn('/static/js/impersonation.js', html)

        # Ordinary members get neither picker entry nor banner.
        self.login(self.alice)
        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200)
        html = r.content.decode('utf-8')
        self.assertNotIn(reverse('core:impersonate_pick'), html)
        self.assertNotIn('Act as another user', html)
        self.assertNotIn('id="impersonation-banner"', html)

        # During impersonation the amber banner, collapse toggle and return
        # actions replace the picker entry in every shell.
        self.login(self.admin)
        self.start_impersonation(self.bob)
        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200, r.content[:500])
        html = r.content.decode('utf-8')
        self.assertEqual(r.wsgi_request.user.pk, self.bob.pk)
        self.assertEqual(r.wsgi_request.impersonator.pk, self.admin.pk)
        self.assertTrue(r.wsgi_request.is_impersonating)
        self.assertIn('<body class="impersonating">', html)
        self.assertIn('id="impersonation-banner"', html)
        self.assertIn('data-impersonation-toggle', html)
        self.assertIn('class="impersonation-banner', html)
        self.assertIn('Acting as', html)
        self.assertIn('Bob Target', html)
        self.assertIn('Return to Admin Root', html)
        self.assertIn('Return to my account', html)
        self.assertIn('impersonation-return', html)
        self.assertIn('class="imp-toggle"', html)
        self.assertIn(reverse('core:impersonate_stop'), html)
        self.assertNotIn('Act as another user', html)
        self.assertNotIn(f'href="{reverse("core:impersonate_pick")}"', html)
        self.assertIn('/static/css/impersonation.css', html)
        self.assertIn('/static/js/impersonation.js', html)

    def test_impersonation_assets_exist_with_expected_behaviour(self):
        css_path = finders.find('css/impersonation.css')
        js_path = finders.find('js/impersonation.js')
        self.assertIsNotNone(css_path)
        self.assertIsNotNone(js_path)
        css = Path(css_path).read_text(encoding='utf-8')
        js = Path(js_path).read_text(encoding='utf-8')
        self.assertIn('.impersonation-banner', css)
        self.assertIn('.impersonation-banner.is-collapsed', css)
        self.assertIn('.impersonation-banner .imp-tag', css)
        self.assertIn('namets:imp-collapsed', js)
        self.assertIn('data-impersonation-toggle', js)
        self.assertIn('aria-expanded', js)
        self.assertIn('localStorage', js)
        self.assertIn('is-collapsed', js)

    def test_user_list_act_as_actions_are_superuser_only_and_targeted(self):
        start_bob = reverse('core:impersonate_start', args=[self.bob.pk])
        start_inactive = reverse('core:impersonate_start', args=[self.inactive.pk])
        start_self = reverse('core:impersonate_start', args=[self.admin.pk])

        # Non-superusers cannot open user management at all.
        self.login(self.alice)
        r = self.client.get(reverse('governance:user_list'))
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('governance:dashboard'))

        self.login(self.admin)
        r = self.client.get(reverse('governance:user_list'))
        self.assertEqual(r.status_code, 200, r.content[:500])
        html = r.content.decode('utf-8')
        self.assertIn(start_bob, html)
        self.assertIn('class="action-btn actas"', html)
        self.assertIn('aria-label="Act as Bob Target"', html)
        self.assertIn('title="Act as Bob Target"', html)
        self.assertNotIn(start_inactive, html)
        self.assertNotIn(start_self, html)
        self.assertIn('csrfmiddlewaretoken', html)

        # While impersonating a superuser, the user_list "Act as" controls are
        # hidden (the banner remains the only return path).
        self.start_impersonation(self.admin2)
        r = self.client.get(reverse('governance:user_list'))
        self.assertEqual(r.status_code, 200, r.content[:500])
        html = r.content.decode('utf-8')
        self.assertNotIn('class="action-btn actas"', html)
        self.assertNotIn(start_bob, html)
        self.assertIn('id="impersonation-banner"', html)
        self.assertIn(reverse('core:impersonate_stop'), html)

        # While impersonating a non-superuser, user management is denied.
        self.client.logout()
        self.login(self.admin)
        self.start_impersonation(self.bob)
        r = self.client.get(reverse('governance:user_list'))
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('governance:dashboard'))
