"""Regression tests for centralized task visibility and assignment scope.

Covers the shared rules in ``governance.visibility`` across the Work Desk API,
legacy governance views, TaskForm, dashboards, search, CSV import/export,
proofs and notifications.
"""
import csv
import io
import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser, Permission
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from accounts.models import Committee, Department, Office, OfficeAssignment
from dashboards.views import (
    _build_home_overview,
    _get_office_task_stats,
    _get_office_tasks,
    _office_member_ids,
)
from governance.forms import TaskForm, _is_high_privilege
from governance.models import Task
from governance.visibility import (
    active_member_ids_for_offices,
    active_office_ids,
    actor_scope,
    assignable_office_ids,
    assignable_offices_qs,
    assignable_user_ids,
    assignable_users_qs,
    can_act,
    can_assign_to_office,
    can_assign_to_user,
    can_delete,
    can_manage_all,
    can_see,
    can_use_workdesk,
    managed_office_ids,
    visible_qs,
)
from namets_notifications.models import Notification

User = get_user_model()


def grant_task_perms(user, *actions):
    """Grant governance task permissions (short action or full codename)."""
    codenames = [
        action if '_' in action else f'{action}_task' for action in actions
    ]
    perms = Permission.objects.filter(
        content_type__app_label='governance', codename__in=codenames)
    user.user_permissions.add(*perms)
    return user


class FullVisibilityFixture:
    """Rich office hierarchy, users and tasks used by unit + API tests."""

    def setUp(self):
        self.committee = Committee.objects.create(name='Academic Committee')
        self.other_committee = Committee.objects.create(name='Welfare Committee')
        self.department = Department.objects.create(name='Computer Science', code='CSC')

        self.office_low = Office.objects.create(name='Welfare Office', rank=2)
        self.office_mid = Office.objects.create(
            name='Academics Office', rank=5,
            committee=self.committee, head_of_committee=True)
        self.office_peer = Office.objects.create(name='Sports Office', rank=5)
        self.office_high = Office.objects.create(name='Secretary General', rank=9)
        self.office_protected = Office.objects.create(
            name='ICT Office', rank=0, is_protected=True)
        self.office_committee_high = Office.objects.create(
            name='Curriculum Office', rank=10, committee=self.committee)
        self.office_other_high = Office.objects.create(
            name='Finance Office', rank=10, committee=self.other_committee)
        self.office_headless = Office.objects.create(
            name='Headless Committee', rank=1,
            head_of_committee=True, committee=None)
        self.office_all_offices = Office.objects.create(
            name='General Office', rank=1, can_manage_all_offices=True)

        self.superuser = User.objects.create_superuser(
            email='super@example.com', password='pw123456',
            first_name='Super', last_name='Root')
        self.staff = User.objects.create_user(
            email='staff@example.com', password='pw123456',
            first_name='Staff', last_name='User', is_staff=True)
        self.exco = User.objects.create_user(
            email='exco@example.com', password='pw123456',
            first_name='Exco', last_name='Member', kind='exco')
        self.holder = User.objects.create_user(
            email='holder@example.com', password='pw123456',
            first_name='Hadi', last_name='Holder', kind='student')
        self.high_holder = User.objects.create_user(
            email='high@example.com', password='pw123456',
            first_name='Hauwa', last_name='High', kind='student')
        self.protected_holder = User.objects.create_user(
            email='ict@example.com', password='pw123456',
            first_name='Ibrahim', last_name='ICT', kind='student')
        self.member_mid = User.objects.create_user(
            email='midmember@example.com', password='pw123456',
            first_name='Muna', last_name='Mid', kind='student')
        self.member_low = User.objects.create_user(
            email='low@example.com', password='pw123456',
            first_name='Lami', last_name='Low', kind='student')
        self.member_peer = User.objects.create_user(
            email='peer@example.com', password='pw123456',
            first_name='Polo', last_name='Peer', kind='student')
        self.peer_holder = User.objects.create_user(
            email='peerholder@example.com', password='pw123456',
            first_name='Pate', last_name='Peerholder', kind='student')
        self.outsider = User.objects.create_user(
            email='outsider@example.com', password='pw123456',
            first_name='Ola', last_name='Outsider', kind='student')
        self.inactive_user = User.objects.create_user(
            email='inactive@example.com', password='pw123456',
            first_name='Idris', last_name='Inactive', is_active=False)
        self.inactive_member_mid = User.objects.create_user(
            email='inactivemid@example.com', password='pw123456',
            first_name='Ini', last_name='MidInactive', is_active=False)
        self.inactive_assignment_user = User.objects.create_user(
            email='inactiveassign@example.com', password='pw123456',
            first_name='Ayo', last_name='Former', kind='student')

        OfficeAssignment.objects.create(user=self.holder, office=self.office_mid)
        OfficeAssignment.objects.create(user=self.high_holder, office=self.office_high)
        OfficeAssignment.objects.create(
            user=self.protected_holder, office=self.office_protected)
        OfficeAssignment.objects.create(user=self.member_mid, office=self.office_mid)
        OfficeAssignment.objects.create(user=self.member_low, office=self.office_low)
        OfficeAssignment.objects.create(user=self.member_peer, office=self.office_peer)
        OfficeAssignment.objects.create(user=self.peer_holder, office=self.office_peer)
        OfficeAssignment.objects.create(
            user=self.inactive_member_mid, office=self.office_mid, is_active=True)
        OfficeAssignment.objects.create(
            user=self.inactive_assignment_user, office=self.office_mid, is_active=False)

        self.task_mid_office = self._task(
            'Zebra Mid Office Task', assigned_office=self.office_mid,
            assigned_by=self.exco)
        self.task_mid_person = self._task(
            'Zebra Mid Person Task', assigned_to=self.member_mid,
            assigned_by=self.exco)
        self.task_low_office = self._task(
            'Zebra Low Office Task', assigned_office=self.office_low,
            assigned_by=self.exco)
        self.task_low_person = self._task(
            'Zebra Low Person Task', assigned_to=self.member_low,
            assigned_by=self.exco)
        self.task_peer_office = self._task(
            'Zebra Peer Office Task', assigned_office=self.office_peer,
            assigned_by=self.exco)
        self.task_peer_person = self._task(
            'Zebra Peer Person Task', assigned_to=self.member_peer,
            assigned_by=self.exco)
        self.task_outsider_created = self._task(
            'Zebra Outsider Created', assigned_to=self.member_peer,
            assigned_by=self.outsider)
        self.task_outsider_completed = self._task(
            'Zebra Outsider Completed', assigned_to=self.member_peer,
            assigned_by=self.exco, status='completed',
            completed_by=self.outsider)
        self.task_inactive_member = self._task(
            'Zebra Inactive Member', assigned_to=self.inactive_member_mid,
            assigned_by=self.exco)
        self.task_inactive_assignment = self._task(
            'Zebra Inactive Assignment', assigned_to=self.inactive_assignment_user,
            assigned_by=self.exco)
        self.task_holder_created = self._task(
            'Zebra Holder Created', assigned_to=self.member_peer,
            assigned_by=self.holder)
        self.task_holder_assigned = self._task(
            'Zebra Holder Assigned', assigned_to=self.holder,
            assigned_by=self.exco)

    @staticmethod
    def _task(title, **kwargs):
        kwargs.setdefault('priority', 'medium')
        kwargs.setdefault('category', 'general')
        kwargs.setdefault('status', 'pending')
        return Task.objects.create(title=title, **kwargs)

    @staticmethod
    def _ids(*tasks):
        return {task.pk for task in tasks}


class VisibilityRuleTests(FullVisibilityFixture, TestCase):
    """Unit tests for governance.visibility and Office.can_manage."""

    def test_global_override_for_superuser_staff_and_exco(self):
        for user in (self.superuser, self.staff, self.exco):
            with self.subTest(user=user.email):
                self.assertTrue(can_manage_all(user))
                self.assertTrue(can_use_workdesk(user))
                self.assertEqual(visible_qs(user).count(), Task.objects.count())
                self.assertTrue(can_see(user, self.task_mid_office))
                self.assertTrue(can_see(user, self.task_inactive_member))
                self.assertTrue(can_act(user, self.task_peer_office))
                self.assertTrue(can_delete(user, self.task_mid_office))

    def test_non_manager_and_anonymous_users_get_nothing(self):
        for user in (None, AnonymousUser(), self.outsider):
            with self.subTest(user=user):
                self.assertFalse(can_manage_all(user))
                self.assertFalse(can_use_workdesk(user))
        self.assertEqual(visible_qs(AnonymousUser()).count(), 0)
        self.assertEqual(visible_qs(None).count(), 0)
        # Outsiders still see their involved tasks.
        self.assertEqual(
            set(visible_qs(self.outsider).values_list('pk', flat=True)),
            self._ids(self.task_outsider_created, self.task_outsider_completed),
        )
        self.assertFalse(can_see(self.outsider, self.task_mid_office))
        self.assertFalse(can_act(self.outsider, self.task_peer_office))

    def test_inactive_account_and_inactive_office_assignment_grant_nothing(self):
        self.assertFalse(can_manage_all(self.inactive_member_mid))
        self.assertFalse(can_use_workdesk(self.inactive_member_mid))
        self.assertEqual(active_office_ids(self.inactive_member_mid), [])
        self.assertEqual(managed_office_ids(self.inactive_member_mid), [])
        self.assertEqual(visible_qs(self.inactive_member_mid).count(), 0)
        self.assertFalse(can_see(self.inactive_member_mid, self.task_mid_person))

        # Active account, but its only office assignment is inactive.
        self.assertFalse(can_manage_all(self.inactive_assignment_user))
        self.assertFalse(can_use_workdesk(self.inactive_assignment_user))
        self.assertEqual(active_office_ids(self.inactive_assignment_user), [])
        self.assertEqual(managed_office_ids(self.inactive_assignment_user), [])
        self.assertEqual(assignable_office_ids(self.inactive_assignment_user), [])
        self.assertEqual(assignable_user_ids(self.inactive_assignment_user), [])
        self.assertEqual(
            set(visible_qs(self.inactive_assignment_user).values_list('pk', flat=True)),
            {self.task_inactive_assignment.pk},
        )
        self.assertFalse(can_see(self.inactive_assignment_user, self.task_mid_office))

        self.staff.is_active = False
        self.staff.save(update_fields=['is_active'])
        self.assertFalse(can_manage_all(self.staff))
        self.assertEqual(visible_qs(self.staff).count(), 0)

    def test_office_holder_sees_office_and_managed_office_tasks(self):
        visible = set(visible_qs(self.holder).values_list('pk', flat=True))
        expected = self._ids(
            self.task_mid_office,
            self.task_mid_person,
            self.task_low_office,
            self.task_low_person,
            self.task_holder_created,
            self.task_holder_assigned,
        )
        self.assertEqual(visible, expected)
        for task in (self.task_mid_office, self.task_mid_person,
                     self.task_low_office, self.task_low_person,
                     self.task_holder_created, self.task_holder_assigned):
            self.assertTrue(can_see(self.holder, task))
        for task in (self.task_peer_office, self.task_peer_person,
                     self.task_outsider_created, self.task_outsider_completed,
                     self.task_inactive_member, self.task_inactive_assignment):
            self.assertFalse(can_see(self.holder, task))

        managed = set(managed_office_ids(self.holder))
        self.assertEqual(
            managed,
            {self.office_mid.pk, self.office_low.pk,
             self.office_committee_high.pk, self.office_headless.pk,
             self.office_all_offices.pk},
        )
        self.assertNotIn(self.office_peer.pk, managed)
        self.assertNotIn(self.office_protected.pk, managed)

    def test_higher_rank_and_protected_office_scope(self):
        high_visible = set(
            visible_qs(self.high_holder).values_list('pk', flat=True))
        for task in (self.task_mid_office, self.task_mid_person,
                     self.task_low_office, self.task_low_person,
                     self.task_peer_office, self.task_peer_person,
                     self.task_outsider_created, self.task_outsider_completed,
                     self.task_holder_created, self.task_holder_assigned):
            self.assertIn(task.pk, high_visible)
        # Inactive accounts and inactive office assignments stay invisible.
        self.assertNotIn(self.task_inactive_member.pk, high_visible)
        self.assertNotIn(self.task_inactive_assignment.pk, high_visible)

        protected_visible = set(
            visible_qs(self.protected_holder).values_list('pk', flat=True))
        self.assertIn(self.task_mid_office.pk, protected_visible)
        self.assertIn(self.task_peer_office.pk, protected_visible)
        self.assertIn(self.task_peer_person.pk, protected_visible)
        self.assertNotIn(self.task_inactive_member.pk, protected_visible)
        self.assertNotIn(self.task_inactive_assignment.pk, protected_visible)

    def test_involved_users_always_see_their_tasks(self):
        # assigned_to involvement
        self.assertTrue(can_see(self.member_low, self.task_low_person))
        self.assertIn(
            self.task_low_person.pk,
            set(visible_qs(self.member_low).values_list('pk', flat=True)),
        )
        # assigned_by involvement even without office membership
        self.assertTrue(can_see(self.outsider, self.task_outsider_created))
        # completed_by involvement even without office membership
        self.assertTrue(can_see(self.outsider, self.task_outsider_completed))
        self.assertTrue(can_act(self.outsider, self.task_outsider_completed))

    def test_office_can_manage_hierarchy_protected_committee_and_rank(self):
        mid = self.office_mid
        self.assertTrue(self.office_protected.can_manage(mid))
        self.assertTrue(self.office_protected.can_manage(self.office_protected))
        self.assertFalse(mid.can_manage(self.office_protected))
        self.assertFalse(mid.can_manage(self.office_peer))  # equal rank, no committee
        self.assertFalse(mid.can_manage(self.office_high))  # higher rank
        self.assertTrue(self.office_high.can_manage(mid))  # senior manages junior
        self.assertTrue(mid.can_manage(self.office_low))
        self.assertFalse(self.office_low.can_manage(mid))
        # Committee head manages same-committee offices even at a higher rank.
        self.assertTrue(mid.can_manage(self.office_committee_high))
        self.assertFalse(mid.can_manage(self.office_other_high))
        # head_of_committee without a committee must not match committee-less offices.
        self.assertFalse(self.office_headless.can_manage(self.office_peer))
        self.assertFalse(self.office_headless.can_manage(mid))
        # can_manage_all_offices shortcut works regardless of rank.
        self.assertTrue(self.office_all_offices.can_manage(self.office_high))
        self.assertTrue(self.office_all_offices.can_manage(self.office_peer))
        self.assertFalse(mid.can_manage(None))

    def test_task_for_user_delegates_to_central_visibility(self):
        self.assertEqual(
            set(Task.for_user(self.holder, include_office=True).values_list('pk', flat=True)),
            set(visible_qs(self.holder).values_list('pk', flat=True)),
        )
        # include_office=False is involvement-only, except global overrides.
        involvement = set(
            Task.for_user(self.holder, include_office=False).values_list('pk', flat=True))
        self.assertEqual(
            involvement,
            self._ids(self.task_holder_created, self.task_holder_assigned),
        )
        self.assertEqual(
            set(Task.for_user(self.outsider, include_office=False).values_list('pk', flat=True)),
            self._ids(self.task_outsider_created, self.task_outsider_completed),
        )
        self.assertEqual(
            Task.for_user(self.exco, include_office=False).count(),
            Task.objects.count(),
        )
        self.assertEqual(Task.for_user(self.inactive_user, include_office=True).count(), 0)
        self.assertEqual(Task.for_user(AnonymousUser(), include_office=True).count(), 0)

    def test_can_delete_matrix(self):
        # Creators can delete their own tasks; visibility alone is not enough.
        self.assertTrue(can_delete(self.outsider, self.task_outsider_created))
        self.assertTrue(can_delete(self.holder, self.task_holder_created))
        self.assertFalse(can_delete(self.holder, self.task_mid_office))
        self.assertFalse(can_delete(self.holder, self.task_low_office))
        # Global managers can delete anything.
        for user in (self.superuser, self.staff, self.exco):
            self.assertTrue(can_delete(user, self.task_mid_office))
        self.assertFalse(can_delete(self.inactive_user, self.task_mid_office))
        self.assertFalse(can_delete(self.outsider, None))

    def test_assignable_scope_helpers(self):
        all_active_users = set(
            User.objects.filter(is_active=True).values_list('pk', flat=True))
        all_offices = set(Office.objects.values_list('pk', flat=True))

        for user in (self.superuser, self.staff, self.exco):
            with self.subTest(user=user.email):
                self.assertEqual(set(assignable_office_ids(user)), all_offices)
                self.assertEqual(set(assignable_user_ids(user)), all_active_users)
                self.assertEqual(
                    set(assignable_offices_qs(user).values_list('pk', flat=True)),
                    all_offices,
                )
                self.assertTrue(can_assign_to_user(user, self.outsider))
                self.assertTrue(can_assign_to_office(user, self.office_protected))

        expected_offices = {
            self.office_mid.pk, self.office_low.pk,
            self.office_committee_high.pk, self.office_headless.pk,
            self.office_all_offices.pk,
        }
        self.assertEqual(set(assignable_office_ids(self.holder)), expected_offices)
        self.assertEqual(
            set(assignable_offices_qs(self.holder).values_list('pk', flat=True)),
            expected_offices,
        )
        expected_users = {
            self.holder.pk, self.member_mid.pk, self.member_low.pk,
        }
        self.assertEqual(set(assignable_user_ids(self.holder)), expected_users)
        self.assertEqual(
            set(assignable_users_qs(self.holder).values_list('pk', flat=True)),
            expected_users,
        )
        self.assertEqual(
            set(assignable_users_qs(self.holder, exclude_self=True)
                .values_list('pk', flat=True)),
            {self.member_mid.pk, self.member_low.pk},
        )
        self.assertTrue(can_assign_to_user(self.holder, self.member_low))
        self.assertTrue(can_assign_to_office(self.holder, self.office_low))
        self.assertTrue(can_assign_to_office(self.holder, self.office_committee_high))
        for target in (self.member_peer, self.outsider,
                       self.inactive_member_mid, self.inactive_assignment_user):
            self.assertFalse(
                can_assign_to_user(self.holder, target),
                f'holder must not assign to {target.email}',
            )
        for office in (self.office_peer, self.office_high,
                       self.office_protected, self.office_other_high):
            self.assertFalse(
                can_assign_to_office(self.holder, office),
                f'holder must not assign to {office.name}',
            )
        self.assertFalse(can_assign_to_user(self.holder, None))
        self.assertFalse(can_assign_to_office(self.holder, None))

        # Plain members / inactive accounts cannot assign anyone.
        for user in (self.outsider, self.inactive_assignment_user,
                     self.inactive_user, None):
            self.assertEqual(assignable_office_ids(user), [])
            self.assertEqual(assignable_user_ids(user), [])
            self.assertFalse(can_assign_to_user(user, self.member_low))
            self.assertFalse(can_assign_to_office(user, self.office_low))

        # Inactive targets are never assignable, even for global managers.
        self.assertFalse(can_assign_to_user(self.exco, self.inactive_user))

    def test_actor_scope_and_active_members(self):
        scope = actor_scope(self.holder)
        self.assertTrue(scope.active)
        self.assertFalse(scope.manage_all)
        self.assertEqual(set(scope.active_office_ids), {self.office_mid.pk})
        self.assertNotIn(self.inactive_member_mid.pk, scope.member_ids)
        self.assertNotIn(self.inactive_assignment_user.pk, scope.member_ids)
        self.assertIn(self.member_mid.pk, scope.member_ids)
        self.assertIn(self.member_low.pk, scope.member_ids)

        inactive_scope = actor_scope(self.inactive_user)
        self.assertFalse(inactive_scope.active)
        members = set(active_member_ids_for_offices([self.office_mid.pk]))
        self.assertEqual(members, {self.holder.pk, self.member_mid.pk})


class WorkDeskVisibilityApiTests(FullVisibilityFixture, TestCase):
    """Work Desk API scoping, action guards, import/export and search."""

    def setUp(self):
        super().setUp()
        cache.clear()

    def tearDown(self):
        cache.clear()
        super().tearDown()

    def _client(self, user):
        client = Client()
        client.force_login(user)
        return client

    def _post_json(self, client, url, payload):
        return client.post(url, data=json.dumps(payload),
                           content_type='application/json')

    def _list(self, user, query=''):
        path = '/api/v1/tasks' + (f'?{query}' if query else '')
        return self._client(user).get(path)

    def test_task_list_and_meta_use_visible_scope(self):
        # Exco/global manager sees everything.
        r = self._list(self.exco)
        self.assertEqual(r.status_code, 200, r.content)
        body = r.json()
        self.assertEqual(body['count'], Task.objects.count())
        self.assertTrue(body['can_manage'])
        self.assertTrue(body['is_manager'])
        self.assertTrue(body['can_manage_all'])
        self.assertEqual(body['stats']['total'], Task.objects.count())
        self.assertEqual(
            {o['id'] for o in body['meta']['offices']},
            set(Office.objects.values_list('pk', flat=True)),
        )
        self.assertTrue(body['results'][0]['can_delete'])

        # Office holder: mid office + managed low office tasks and members.
        r = self._list(self.holder)
        self.assertEqual(r.status_code, 200, r.content)
        body = r.json()
        result_ids = {row['id'] for row in body['results']}
        expected = self._ids(
            self.task_mid_office, self.task_mid_person,
            self.task_low_office, self.task_low_person,
            self.task_holder_created, self.task_holder_assigned,
        )
        self.assertEqual(result_ids, expected)
        self.assertEqual(body['count'], len(expected))
        self.assertEqual(body['stats']['total'], len(expected))
        self.assertTrue(body['can_manage'])
        self.assertFalse(body['is_manager'])
        self.assertFalse(body['can_manage_all'])
        self.assertFalse(body['meta']['can_manage_all'])
        self.assertEqual(
            {o['id'] for o in body['meta']['offices']},
            {self.office_mid.pk, self.office_low.pk,
             self.office_committee_high.pk, self.office_headless.pk,
             self.office_all_offices.pk},
        )
        by_id = {row['id']: row for row in body['results']}
        self.assertTrue(by_id[self.task_mid_office.pk]['can_edit'])
        self.assertTrue(by_id[self.task_mid_office.pk]['can_complete'])
        self.assertFalse(by_id[self.task_mid_office.pk]['can_delete'])
        self.assertTrue(by_id[self.task_holder_created.pk]['can_delete'])

        # Non-office member only sees involved tasks.
        r = self._list(self.outsider)
        body = r.json()
        self.assertEqual(
            {row['id'] for row in body['results']},
            self._ids(self.task_outsider_created, self.task_outsider_completed),
        )
        self.assertFalse(body['can_manage'])
        self.assertFalse(body['is_manager'])
        self.assertFalse(body['can_manage_all'])
        self.assertEqual(body['meta']['offices'], [])
        self.assertEqual(body['stats']['total'], 2)

        # Global overrides share the same view.
        for user in (self.superuser, self.staff):
            body = self._list(user).json()
            self.assertEqual(body['count'], Task.objects.count())
            self.assertTrue(body['can_manage'])
            self.assertTrue(body['can_manage_all'])

    def test_direct_object_endpoints_enforce_visibility(self):
        task = self.task_mid_office
        proof_bytes = b'\x89PNG\r\n\x1a\n' + b'0' * 64

        def proof_file():
            return SimpleUploadedFile(
                'proof.png', proof_bytes, content_type='image/png')

        outsider = self._client(self.outsider)
        holder = self._client(self.holder)

        # Outsider cannot read or act on an invisible mid-office task.
        self.assertEqual(
            self._post_json(outsider, f'/api/v1/tasks/{task.pk}/status',
                            {'status': 'in_progress'}).status_code,
            403,
        )
        self.assertEqual(
            outsider.post(f'/api/v1/tasks/{task.pk}/proof',
                          {'proof': proof_file()}).status_code,
            403,
        )
        self.assertEqual(
            outsider.post(f'/api/v1/tasks/{task.pk}/delete').status_code, 403)
        self.assertEqual(
            self._post_json(outsider, '/api/v1/tasks', {
                'id': task.pk, 'title': 'Hijacked',
                'assigned_office': self.office_mid.pk,
            }).status_code,
            403,
        )
        task.refresh_from_db()
        self.assertEqual(task.title, 'Zebra Mid Office Task')
        self.assertEqual(task.status, 'pending')

        # Missing task ids return 404, not 403, on direct endpoints.
        self.assertEqual(
            self._post_json(outsider, '/api/v1/tasks/999999/status',
                            {'status': 'completed'}).status_code,
            404,
        )
        self.assertEqual(
            outsider.post('/api/v1/tasks/999999/delete').status_code, 404)
        self.assertEqual(outsider.get('/api/v1/tasks/999999/proof').status_code, 404)
        r = outsider.post('/api/v1/tasks/999999/proof', {'proof': proof_file()})
        self.assertEqual(r.status_code, 404)

        # Holder can act on the mid-office task (and upload proof) but not
        # delete it because they are not the creator.
        r = holder.post(f'/api/v1/tasks/{task.pk}/proof', {'proof': proof_file()})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()['task']['has_proof'])
        r = self._post_json(holder, f'/api/v1/tasks/{task.pk}/status',
                            {'status': 'in_progress', 'progress': 25})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['task']['status'], 'in_progress')
        self.assertEqual(r.json()['task']['progress'], 25)
        self.assertEqual(
            holder.post(f'/api/v1/tasks/{task.pk}/delete').status_code, 403)

        # Outsider still cannot download the proof.
        self.assertEqual(
            outsider.get(f'/api/v1/tasks/{task.pk}/proof').status_code, 403)
        dl = holder.get(f'/api/v1/tasks/{task.pk}/proof')
        self.assertEqual(dl.status_code, 200)
        self.assertEqual(dl.content, proof_bytes)

        # completed_by involvement grants visibility + action + proof download.
        Task.objects.filter(pk=task.pk).update(completed_by=self.outsider)
        self.assertEqual(
            self._list(self.outsider).json()['count'], 3)
        self.assertEqual(
            outsider.get(f'/api/v1/tasks/{task.pk}/proof').status_code, 200)
        r = self._post_json(outsider, f'/api/v1/tasks/{task.pk}/status',
                            {'status': 'completed'})
        self.assertEqual(r.status_code, 200, r.content)

        # Creator can delete their own task even outside office management.
        r = self._post_json(
            self._client(self.holder), '/api/v1/tasks',
            {'title': 'Holder own task', 'assigned_to': self.member_peer.pk})
        # member_peer is not assignable for holder; use a managed member instead.
        self.assertEqual(r.status_code, 400)
        r = self._post_json(
            holder, '/api/v1/tasks',
            {'title': 'Holder own task', 'assigned_to': self.member_low.pk})
        self.assertEqual(r.status_code, 200, r.content)
        own_id = r.json()['task']['id']
        self.assertTrue(r.json()['task']['can_delete'])
        self.assertEqual(holder.post(f'/api/v1/tasks/{own_id}/delete').status_code, 200)
        self.assertFalse(Task.objects.filter(pk=own_id).exists())

        # Global manager can delete tasks created by someone else.
        manager = self._client(self.exco)
        self.assertEqual(
            manager.post(f'/api/v1/tasks/{self.task_peer_office.pk}/delete').status_code,
            200,
        )

    def test_assignment_scope_and_validation(self):
        holder = self._client(self.holder)
        people = holder.get('/api/v1/tasks/people')
        self.assertEqual(people.status_code, 200, people.content)
        self.assertEqual(
            {row['email'] for row in people.json()['results']},
            {self.member_mid.email, self.member_low.email},
        )
        self.assertEqual(
            [row['email'] for row in
             holder.get('/api/v1/tasks/people?q=low').json()['results']],
            [self.member_low.email],
        )
        self.assertEqual(
            holder.get('/api/v1/tasks/people?q=peer').json()['results'], [])

        before = Task.objects.count()
        for payload, expected_message in (
            ({'title': 'Bad person', 'assigned_to': self.outsider.pk},
             'cannot assign'),
            ({'title': 'Bad member', 'assigned_to': self.inactive_assignment_user.pk},
             'cannot assign'),
            ({'title': 'Inactive target', 'assigned_to': self.inactive_user.pk},
             'could not be found'),
            ({'title': 'Bad person office', 'assigned_to': self.member_peer.pk},
             'cannot assign'),
            ({'title': 'Bad office', 'assigned_office': self.office_peer.pk},
             'cannot assign'),
            ({'title': 'Protected office', 'assigned_office': self.office_protected.pk},
             'cannot assign'),
        ):
            with self.subTest(payload=payload):
                r = self._post_json(holder, '/api/v1/tasks', payload)
                self.assertEqual(r.status_code, 400, r.content)
                self.assertIn(expected_message, r.json()['detail'].lower())
        self.assertEqual(Task.objects.count(), before)

        # Allowed targets: active members / manageable offices.
        r = self._post_json(holder, '/api/v1/tasks', {
            'title': 'Holder creates for low member',
            'assigned_to': self.member_low.pk,
        })
        self.assertEqual(r.status_code, 200, r.content)
        created_id = r.json()['task']['id']
        self.assertEqual(r.json()['task']['assigned_by']['id'], self.holder.pk)
        self.assertEqual(r.json()['task']['assigned_to']['id'], self.member_low.pk)

        r = self._post_json(holder, '/api/v1/tasks', {
            'title': 'Holder creates for low office',
            'assigned_office': self.office_low.pk,
        })
        self.assertEqual(r.status_code, 200, r.content)

        # Editing an existing assignment unchanged is permitted, even for a
        # member outside the holder's assignable scope.
        task = self.task_mid_person
        r = self._post_json(holder, '/api/v1/tasks', {
            'id': task.pk, 'title': 'Renamed by holder',
            'assigned_to': self.member_mid.pk,
        })
        self.assertEqual(r.status_code, 200, r.content)
        task.refresh_from_db()
        self.assertEqual(task.title, 'Renamed by holder')

        # Reassigning it to someone outside scope is rejected.
        r = self._post_json(holder, '/api/v1/tasks', {
            'id': task.pk, 'title': 'Should not persist',
            'assigned_to': self.member_peer.pk,
        })
        self.assertEqual(r.status_code, 400, r.content)
        self.assertIn('cannot assign', r.json()['detail'].lower())
        task.refresh_from_db()
        self.assertEqual(task.title, 'Renamed by holder')
        self.assertEqual(task.assigned_to_id, self.member_mid.pk)

        # Updating an office task without changing assignment is allowed;
        # switching to an unmanageable office is rejected.
        office_task = self.task_mid_office
        r = self._post_json(holder, '/api/v1/tasks', {
            'id': office_task.pk, 'title': 'Office task renamed',
        })
        self.assertEqual(r.status_code, 200, r.content)
        r = self._post_json(holder, '/api/v1/tasks', {
            'id': office_task.pk, 'title': 'Office switch attempt',
            'assigned_office': self.office_peer.pk,
        })
        self.assertEqual(r.status_code, 400, r.content)
        office_task.refresh_from_db()
        self.assertEqual(office_task.assigned_office_id, self.office_mid.pk)
        self.assertEqual(office_task.title, 'Office task renamed')

        # Global manager keeps the full active-user / office scope.
        manager = self._client(self.exco)
        r = self._post_json(manager, '/api/v1/tasks', {
            'title': 'Manager assigns outsider', 'assigned_to': self.outsider.pk})
        self.assertEqual(r.status_code, 200, r.content)
        r = self._post_json(manager, '/api/v1/tasks', {
            'title': 'Manager assigns peer office',
            'assigned_office': self.office_peer.pk})
        self.assertEqual(r.status_code, 200, r.content)
        r = self._post_json(manager, '/api/v1/tasks', {
            'title': 'Manager assigns inactive',
            'assigned_to': self.inactive_user.pk})
        self.assertEqual(r.status_code, 400, r.content)

    def test_export_is_scoped_to_visible_tasks(self):
        def titles(response):
            rows = list(csv.reader(io.StringIO(response.content.decode('utf-8-sig'))))
            self.assertEqual(rows[0][:3], ['id', 'title', 'description'])
            return {row[1] for row in rows[1:]}

        holder = self._client(self.holder)
        r = holder.get('/api/v1/tasks/export')
        self.assertEqual(r.status_code, 200)
        self.assertIn('text/csv', r['Content-Type'])
        self.assertEqual(titles(r), {
            'Zebra Mid Office Task', 'Zebra Mid Person Task',
            'Zebra Low Office Task', 'Zebra Low Person Task',
            'Zebra Holder Created', 'Zebra Holder Assigned',
        })
        # Office filter is only honoured for global managers, so a holder
        # cannot probe unmanaged offices through the export endpoint.
        r = holder.get(f'/api/v1/tasks/export?office={self.office_peer.pk}')
        self.assertEqual(titles(r), titles(holder.get('/api/v1/tasks/export')))
        # Scope=mine uses visible office/task scope.
        r = holder.get('/api/v1/tasks/export?scope=mine')
        self.assertEqual(titles(r), {
            'Zebra Mid Office Task', 'Zebra Low Office Task',
            'Zebra Holder Assigned',
        })

        outsider = self._client(self.outsider)
        self.assertEqual(titles(outsider.get('/api/v1/tasks/export')), {
            'Zebra Outsider Created', 'Zebra Outsider Completed',
        })
        self.assertEqual(
            titles(outsider.get('/api/v1/tasks/export?scope=created')),
            {'Zebra Outsider Created'},
        )

        manager = self._client(self.exco)
        r = manager.get('/api/v1/tasks/export')
        self.assertEqual(
            titles(r),
            set(Task.objects.values_list('title', flat=True)),
        )
        r = manager.get(f'/api/v1/tasks/export?office={self.office_peer.pk}')
        self.assertEqual(titles(r), {'Zebra Peer Office Task'})

    def test_import_preview_and_confirm_respect_assignable_scope(self):
        header = (
            'title,description,assigned_to_email,assigned_office,deadline,'
            'priority,category,status,progress\n'
        )
        csv_text = header + ''.join([
            f'Valid Low Member,From CSV,{self.member_low.email},,2027-02-01,high,meeting,pending,0\n',
            f'Valid Low Office,From CSV,,{self.office_low.name},2027-02-02,medium,content,pending,0\n',
            f'Forbidden Peer Member,From CSV,{self.member_peer.email},,,low,general,pending,0\n',
            f'Forbidden Outsider,From CSV,{self.outsider.email},,,low,general,pending,0\n',
            f'Forbidden Peer Office,From CSV,,{self.office_peer.name},,low,general,pending,0\n',
            'Unknown Member,From CSV,ghost@example.com,,,low,general,pending,0\n',
        ])
        holder = self._client(self.holder)
        upload = SimpleUploadedFile(
            'tasks.csv', csv_text.encode(), content_type='text/csv')
        r = holder.post('/api/v1/tasks/import/preview', {'file': upload})
        self.assertEqual(r.status_code, 200, r.content)
        preview = r.json()['preview']
        self.assertEqual(preview['rows_total'], 6)
        self.assertEqual(preview['valid'], 2)
        self.assertEqual(preview['invalid'], 4)
        token = r.json()['token']

        before = Task.objects.count()
        r = self._post_json(holder, '/api/v1/tasks/import/confirm',
                            {'token': token, 'mode': 'skip'})
        self.assertEqual(r.status_code, 200, r.content)
        result = r.json()['result']
        self.assertEqual(result['inserted'], 2)
        self.assertEqual(result['failed'], 0)
        self.assertEqual(Task.objects.count(), before + 2)
        self.assertTrue(Task.objects.filter(
            title='Valid Low Member', assigned_to=self.member_low,
            assigned_by=self.holder).exists())
        self.assertTrue(Task.objects.filter(
            title='Valid Low Office', assigned_office=self.office_low,
            assigned_by=self.holder).exists())
        self.assertFalse(Task.objects.filter(
            title__startswith='Forbidden').exists())

        # Global manager can import rows for peer office / member and outsider.
        manager = self._client(self.exco)
        upload = SimpleUploadedFile(
            'tasks.csv', csv_text.encode(), content_type='text/csv')
        r = manager.post('/api/v1/tasks/import/preview', {'file': upload})
        self.assertEqual(r.status_code, 200, r.content)
        preview = r.json()['preview']
        self.assertEqual(preview['rows_total'], 6)
        self.assertEqual(preview['valid'], 5)
        self.assertEqual(preview['invalid'], 1)

        # Confirm re-validates the assignee against the actor's current scope
        # even if the staged rows were tampered with or the user went inactive.
        temp_target = User.objects.create_user(
            email='temptarget@example.com', password='pw123456',
            first_name='Temp', last_name='Target', kind='student')
        OfficeAssignment.objects.create(
            user=temp_target, office=self.office_low, is_active=True)
        upload = SimpleUploadedFile(
            'tasks.csv',
            (header + f'Temp Row,From CSV,{temp_target.email},,,low,general,pending,0\n').encode(),
            content_type='text/csv',
        )
        r = holder.post('/api/v1/tasks/import/preview', {'file': upload})
        self.assertEqual(r.status_code, 200, r.content)
        temp_token = r.json()['token']
        temp_target.is_active = False
        temp_target.save(update_fields=['is_active'])
        r = self._post_json(holder, '/api/v1/tasks/import/confirm',
                            {'token': temp_token, 'mode': 'skip'})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['result']['inserted'], 0)
        self.assertEqual(r.json()['result']['failed'], 1)
        self.assertFalse(Task.objects.filter(title='Temp Row').exists())

        tampered_token = 'tampered-token'
        cache.set(
            f'namets:tasks:import:{self.holder.pk}:{tampered_token}',
            {'filename': 'tampered.csv', 'rows': [
                {'row': 2, 'title': 'Tampered Person',
                 'description': '', 'assigned_to_id': self.member_peer.pk,
                 'assigned_office_id': None, 'deadline': '',
                 'priority': 'medium', 'category': 'general',
                 'status': 'pending', 'progress': 0},
                {'row': 3, 'title': 'Tampered Office',
                 'description': '', 'assigned_to_id': None,
                 'assigned_office_id': self.office_peer.pk, 'deadline': '',
                 'priority': 'medium', 'category': 'general',
                 'status': 'pending', 'progress': 0},
            ]},
        )
        r = self._post_json(holder, '/api/v1/tasks/import/confirm',
                            {'token': tampered_token, 'mode': 'skip'})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['result']['inserted'], 0)
        self.assertEqual(r.json()['result']['failed'], 2)
        self.assertFalse(
            Task.objects.filter(title__startswith='Tampered').exists())

    def test_global_search_respects_task_visibility(self):
        def task_titles(user):
            r = self._client(user).get('/api/v1/search?q=Zebra&limit=10')
            self.assertEqual(r.status_code, 200, r.content)
            body = r.json()
            items = []
            for group in body['groups']:
                if group['key'] == 'tasks':
                    items = [item['title'] for item in group['items']]
            return set(items)

        holder_titles = task_titles(self.holder)
        self.assertIn('Zebra Mid Office Task', holder_titles)
        self.assertIn('Zebra Mid Person Task', holder_titles)
        self.assertIn('Zebra Low Office Task', holder_titles)
        self.assertIn('Zebra Low Person Task', holder_titles)
        self.assertNotIn('Zebra Peer Office Task', holder_titles)
        self.assertNotIn('Zebra Peer Person Task', holder_titles)
        self.assertNotIn('Zebra Outsider Created', holder_titles)
        self.assertNotIn('Zebra Inactive Member', holder_titles)

        outsider_titles = task_titles(self.outsider)
        self.assertEqual(
            outsider_titles,
            {'Zebra Outsider Created', 'Zebra Outsider Completed'},
        )

        manager_titles = task_titles(self.exco)
        expected_manager = set(
            Task.objects.filter(title__icontains='Zebra')
            .order_by('-updated_at', '-id')
            .values_list('title', flat=True)[:10]
        )
        self.assertEqual(manager_titles, expected_manager)
        self.assertIn('Zebra Inactive Member', manager_titles)


class TaskNotificationVisibilityTests(TestCase):
    """Notification helpers must skip inactive accounts/inactive assignments."""

    def setUp(self):
        self.office = Office.objects.create(name='Notify Office', rank=3)
        self.manager = User.objects.create_user(
            email='notif-manager@example.com', password='pw123456',
            first_name='Notify', last_name='Manager', kind='exco')
        self.active_one = User.objects.create_user(
            email='active-one@example.com', password='pw123456',
            first_name='Active', last_name='One', kind='student')
        self.active_two = User.objects.create_user(
            email='active-two@example.com', password='pw123456',
            first_name='Active', last_name='Two', kind='student')
        self.inactive_user = User.objects.create_user(
            email='inactive-user@example.com', password='pw123456',
            first_name='Inactive', last_name='User', is_active=False)
        self.inactive_account = User.objects.create_user(
            email='inactive-account@example.com', password='pw123456',
            first_name='Inactive', last_name='Account', is_active=False)
        self.inactive_assignment = User.objects.create_user(
            email='inactive-assignment@example.com', password='pw123456',
            first_name='Inactive', last_name='Assignment', kind='student')

        OfficeAssignment.objects.create(user=self.active_one, office=self.office)
        OfficeAssignment.objects.create(user=self.active_two, office=self.office)
        OfficeAssignment.objects.create(user=self.inactive_user, office=self.office)
        OfficeAssignment.objects.create(user=self.inactive_account, office=self.office)
        OfficeAssignment.objects.create(
            user=self.inactive_assignment, office=self.office, is_active=False)

    def _recipients(self):
        return set(Notification.objects.values_list('recipient__email', flat=True))

    def test_single_notify_helpers_skip_inactive_users(self):
        from governance.views import _notify as legacy_notify
        from governance.api import _notify as api_notify

        api_notify(self.inactive_user, 'T', 'M', '/x')
        legacy_notify(self.inactive_user, 'task', 'T', 'M', '/x')
        self.assertEqual(Notification.objects.count(), 0)

        api_notify(self.active_one, 'T', 'M', '/x')
        self.assertEqual(self._recipients(), {self.active_one.email})
        Notification.objects.all().delete()
        legacy_notify(self.active_one, 'task', 'T', 'M', '/x')
        self.assertEqual(self._recipients(), {self.active_one.email})

    def test_office_notifications_skip_inactive_and_inactive_assignments(self):
        from governance.views import _notify_office
        from governance.api import _notify_assignees

        _notify_office(self.office, 'task', 'Office Alert', 'Body', '/x')
        self.assertEqual(
            self._recipients(),
            {self.active_one.email, self.active_two.email},
        )

        Notification.objects.all().delete()
        task = Task.objects.create(
            title='Office task', assigned_office=self.office,
            assigned_by=self.manager)
        _notify_assignees(task, self.manager, 'Office task', 'Body')
        self.assertEqual(
            self._recipients(),
            {self.active_one.email, self.active_two.email},
        )

        # The actor is excluded from office fan-out.
        Notification.objects.all().delete()
        _notify_assignees(task, self.active_one, 'Office task', 'Body')
        self.assertEqual(self._recipients(), {self.active_two.email})

        # Person notifications skip inactive recipients and respect actor.
        Notification.objects.all().delete()
        inactive_task = Task.objects.create(
            title='Inactive person task', assigned_to=self.inactive_user,
            assigned_by=self.manager)
        _notify_assignees(inactive_task, self.manager, 'Task', 'Body')
        self.assertEqual(Notification.objects.count(), 0)

        person_task = Task.objects.create(
            title='Person task', assigned_to=self.active_one,
            assigned_by=self.manager)
        _notify_assignees(person_task, self.manager, 'Task', 'Body')
        self.assertEqual(self._recipients(), {self.active_one.email})
        Notification.objects.all().delete()
        _notify_assignees(person_task, self.active_one, 'Task', 'Body')
        self.assertEqual(Notification.objects.count(), 0)

    def test_api_creation_and_updates_notify_only_active_recipients(self):
        client = Client()
        client.force_login(self.manager)
        payload = {
            'title': 'API office notification task',
            'assigned_office': self.office.pk,
        }
        r = client.post('/api/v1/tasks', data=json.dumps(payload),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(
            self._recipients(),
            {self.active_one.email, self.active_two.email},
        )

        # Deactivating an assignee stops subsequent status notifications.
        Notification.objects.all().delete()
        r = client.post('/api/v1/tasks', data=json.dumps({
            'title': 'API person notification task',
            'assigned_to': self.active_one.pk,
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        task_id = r.json()['task']['id']
        self.assertEqual(self._recipients(), {self.active_one.email})
        self.active_one.is_active = False
        self.active_one.save(update_fields=['is_active'])
        Notification.objects.all().delete()
        r = client.post(f'/api/v1/tasks/{task_id}/status', data=json.dumps({
            'status': 'in_progress',
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(Notification.objects.count(), 0)


class SmallOfficeFixture:
    """Minimal office hierarchy for legacy views/forms/dashboard tests."""

    def setUp(self):
        self.office_mid = Office.objects.create(name='Academics Office', rank=5)
        self.office_low = Office.objects.create(name='Welfare Office', rank=2)
        self.office_peer = Office.objects.create(name='Sports Office', rank=5)
        self.office_protected = Office.objects.create(
            name='ICT Office', rank=0, is_protected=True)
        self.manager = User.objects.create_user(
            email='legacy-manager@example.com', password='pw123456',
            first_name='Legacy', last_name='Manager', kind='exco')
        self.holder = User.objects.create_user(
            email='legacy-holder@example.com', password='pw123456',
            first_name='Legacy', last_name='Holder', kind='student')
        self.member_mid = User.objects.create_user(
            email='legacy-mid@example.com', password='pw123456',
            first_name='Mid', last_name='Member', kind='student')
        self.member_low = User.objects.create_user(
            email='legacy-low@example.com', password='pw123456',
            first_name='Low', last_name='Member', kind='student')
        self.member_peer = User.objects.create_user(
            email='legacy-peer@example.com', password='pw123456',
            first_name='Peer', last_name='Member', kind='student')
        self.outsider = User.objects.create_user(
            email='legacy-outsider@example.com', password='pw123456',
            first_name='Out', last_name='Sider', kind='student')
        OfficeAssignment.objects.create(user=self.holder, office=self.office_mid)
        OfficeAssignment.objects.create(user=self.member_mid, office=self.office_mid)
        OfficeAssignment.objects.create(user=self.member_low, office=self.office_low)
        OfficeAssignment.objects.create(user=self.member_peer, office=self.office_peer)


class LegacyTaskViewTests(SmallOfficeFixture, TestCase):
    def setUp(self):
        super().setUp()
        self.task_mid_office = Task.objects.create(
            title='Visible Mid Office Task', assigned_office=self.office_mid,
            assigned_by=self.manager)
        self.task_mid_person = Task.objects.create(
            title='Visible Mid Person Task', assigned_to=self.member_mid,
            assigned_by=self.manager)
        self.task_peer_office = Task.objects.create(
            title='Hidden Peer Office Task', assigned_office=self.office_peer,
            assigned_by=self.manager)
        self.task_out_created = Task.objects.create(
            title='Outsider Created Task', assigned_to=self.member_peer,
            assigned_by=self.outsider)

    def _login(self, user):
        self.client.force_login(user)
        return self.client

    def test_task_list_and_detail_are_visibility_scoped(self):
        grant_task_perms(self.holder, 'view_task')
        grant_task_perms(self.outsider, 'view_task')

        client = self._login(self.holder)
        r = client.get(reverse('governance:task_list'))
        self.assertEqual(r.status_code, 200, r.content[:500])
        titles = [task.title for task in r.context['tasks']]
        self.assertEqual(
            set(titles),
            {'Visible Mid Office Task', 'Visible Mid Person Task'},
        )
        self.assertContains(r, 'Visible Mid Office Task')
        self.assertNotContains(r, 'Hidden Peer Office Task')
        self.assertNotContains(r, 'Outsider Created Task')

        client = self._login(self.outsider)
        r = client.get(reverse('governance:task_list'))
        self.assertEqual(r.status_code, 200)
        self.assertEqual(
            [task.title for task in r.context['tasks']],
            ['Outsider Created Task'],
        )
        self.assertNotContains(r, 'Visible Mid Office Task')

        # No permission -> bounced to the dashboard.
        plain = User.objects.create_user(
            email='legacy-plain@example.com', password='pw123456')
        r = self._login(plain).get(reverse('governance:task_list'))
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('dashboards:dashboard'))

        # Direct detail URL must not reveal invisible tasks.
        client = self._login(self.holder)
        r = client.get(reverse('governance:task_detail', args=[self.task_mid_office.pk]))
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.context['can_edit'])
        self.assertTrue(r.context['can_complete'])
        self.assertFalse(r.context['can_delete'])
        r = client.get(reverse('governance:task_detail', args=[self.task_peer_office.pk]))
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('governance:task_list'))

        client = self._login(self.outsider)
        r = client.get(reverse('governance:task_detail', args=[self.task_out_created.pk]))
        self.assertEqual(r.status_code, 200)
        r = client.get(reverse('governance:task_detail', args=[self.task_mid_office.pk]))
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r['Location'], reverse('governance:task_list'))

    def test_task_edit_and_complete_enforce_permissions_and_scope(self):
        grant_task_perms(self.holder, 'view_task', 'change_task')
        grant_task_perms(self.outsider, 'view_task', 'change_task')

        # Office holder edits a visible task, unchanged office assignment.
        r = self._login(self.holder).post(
            reverse('governance:task_edit', args=[self.task_mid_office.pk]), {
                'title': 'Edited Mid Office Task',
                'description': '',
                'priority': 'medium',
                'deadline': '',
                'assigned_to': '',
                'assigned_office': str(self.office_mid.pk),
            })
        self.assertEqual(r.status_code, 302, r.content[:500])
        self.task_mid_office.refresh_from_db()
        self.assertEqual(self.task_mid_office.title, 'Edited Mid Office Task')

        # Visible via office scope is not enough when the permission is absent.
        view_only = User.objects.create_user(
            email='legacy-viewonly@example.com', password='pw123456')
        OfficeAssignment.objects.create(user=view_only, office=self.office_mid)
        grant_task_perms(view_only, 'view_task')
        r = self._login(view_only).post(
            reverse('governance:task_edit', args=[self.task_mid_office.pk]), {
                'title': 'View-only edit',
                'description': '', 'priority': 'medium', 'deadline': '',
                'assigned_to': '', 'assigned_office': str(self.office_mid.pk),
            })
        self.assertEqual(r.status_code, 302)
        self.task_mid_office.refresh_from_db()
        self.assertEqual(self.task_mid_office.title, 'Edited Mid Office Task')

        # Invisible task -> bounced before the form is processed.
        r = self._login(self.holder).post(
            reverse('governance:task_edit', args=[self.task_peer_office.pk]), {
                'title': 'Should Not Edit',
                'description': '', 'priority': 'medium', 'deadline': '',
                'assigned_to': '', 'assigned_office': str(self.office_peer.pk),
            })
        self.assertEqual(r.status_code, 302)
        self.task_peer_office.refresh_from_db()
        self.assertEqual(self.task_peer_office.title, 'Hidden Peer Office Task')

        # Outsider with change permission cannot edit invisible tasks.
        r = self._login(self.outsider).post(
            reverse('governance:task_edit', args=[self.task_mid_office.pk]), {
                'title': 'Outsider Hack',
                'description': '', 'priority': 'medium', 'deadline': '',
                'assigned_to': '', 'assigned_office': str(self.office_mid.pk),
            })
        self.assertEqual(r.status_code, 302)
        self.task_mid_office.refresh_from_db()
        self.assertEqual(self.task_mid_office.title, 'Edited Mid Office Task')

        # Creator can edit their own task even without office membership.
        r = self._login(self.outsider).post(
            reverse('governance:task_edit', args=[self.task_out_created.pk]), {
                'title': 'Creator Edited Task',
                'description': '', 'priority': 'medium', 'deadline': '',
                'assigned_to': str(self.member_peer.pk), 'assigned_office': '',
            })
        self.assertEqual(r.status_code, 302, r.content[:500])
        self.task_out_created.refresh_from_db()
        self.assertEqual(self.task_out_created.title, 'Creator Edited Task')

        # Completion respects the same visibility rule.
        peer_task = Task.objects.create(
            title='Peer Completion Target', assigned_office=self.office_peer,
            assigned_by=self.manager)
        r = self._login(self.outsider).post(
            reverse('governance:task_mark_complete', args=[peer_task.pk]))
        self.assertEqual(r.status_code, 302)
        peer_task.refresh_from_db()
        self.assertEqual(peer_task.status, 'pending')

        r = self._login(self.holder).post(
            reverse('governance:task_mark_complete', args=[self.task_mid_office.pk]))
        self.assertEqual(r.status_code, 302)
        self.task_mid_office.refresh_from_db()
        self.assertEqual(self.task_mid_office.status, 'completed')
        self.assertEqual(self.task_mid_office.completed_by_id, self.holder.pk)

        # An assignee can complete an involved task without extra permissions.
        plain_assignee = User.objects.create_user(
            email='legacy-assignee@example.com', password='pw123456')
        assigned_task = Task.objects.create(
            title='Assigned Completion Target', assigned_to=plain_assignee,
            assigned_by=self.manager)
        r = self._login(plain_assignee).post(
            reverse('governance:task_mark_complete', args=[assigned_task.pk]))
        self.assertEqual(r.status_code, 302)
        assigned_task.refresh_from_db()
        self.assertEqual(assigned_task.status, 'completed')
        self.assertEqual(assigned_task.completed_by_id, plain_assignee.pk)

    def test_task_delete_and_bulk_actions_are_visibility_scoped(self):
        grant_task_perms(self.holder, 'view_task', 'change_task', 'delete_task')
        grant_task_perms(self.outsider, 'view_task', 'change_task', 'delete_task')
        grant_task_perms(self.manager, 'view_task', 'change_task', 'delete_task')

        # Visible but not the creator -> cannot delete.
        r = self._login(self.holder).post(
            reverse('governance:task_delete', args=[self.task_mid_office.pk]))
        self.assertEqual(r.status_code, 302)
        self.assertTrue(Task.objects.filter(pk=self.task_mid_office.pk).exists())
        # Creator can delete their own task.
        r = self._login(self.outsider).post(
            reverse('governance:task_delete', args=[self.task_out_created.pk]))
        self.assertEqual(r.status_code, 302)
        self.assertFalse(Task.objects.filter(pk=self.task_out_created.pk).exists())
        # Global manager can delete an invisible task.
        r = self._login(self.manager).post(
            reverse('governance:task_delete', args=[self.task_peer_office.pk]))
        self.assertEqual(r.status_code, 302)
        self.assertFalse(Task.objects.filter(pk=self.task_peer_office.pk).exists())

        bulk_mid = Task.objects.create(
            title='Bulk Mid Task', assigned_office=self.office_mid,
            assigned_by=self.manager)
        bulk_peer = Task.objects.create(
            title='Bulk Peer Task', assigned_office=self.office_peer,
            assigned_by=self.manager)
        bulk_own = Task.objects.create(
            title='Bulk Own Task', assigned_to=self.member_peer,
            assigned_by=self.outsider)

        client = self._login(self.holder)
        r = client.post(reverse('governance:task_bulk_action'), {
            'bulk_action': 'cancel',
            'selected_ids': [str(bulk_mid.pk), str(bulk_peer.pk)],
        })
        self.assertEqual(r.status_code, 302)
        bulk_mid.refresh_from_db()
        bulk_peer.refresh_from_db()
        self.assertEqual(bulk_mid.status, 'cancelled')
        self.assertEqual(bulk_peer.status, 'pending')

        # Invisible tasks are ignored even when explicitly selected.
        client.post(reverse('governance:task_bulk_action'), {
            'bulk_action': 'in_progress', 'selected_ids': [str(bulk_peer.pk)]})
        bulk_peer.refresh_from_db()
        self.assertEqual(bulk_peer.status, 'pending')

        # Bulk delete requires creator (or global manager) per task.
        client.post(reverse('governance:task_bulk_action'), {
            'bulk_action': 'delete',
            'selected_ids': [str(bulk_mid.pk), str(bulk_peer.pk)],
        })
        self.assertTrue(Task.objects.filter(pk=bulk_mid.pk).exists())
        self.assertTrue(Task.objects.filter(pk=bulk_peer.pk).exists())

        client = self._login(self.outsider)
        r = client.post(reverse('governance:task_bulk_action'), {
            'bulk_action': 'delete',
            'selected_ids': [str(bulk_own.pk), str(bulk_mid.pk)],
        })
        self.assertEqual(r.status_code, 302)
        self.assertFalse(Task.objects.filter(pk=bulk_own.pk).exists())
        self.assertTrue(Task.objects.filter(pk=bulk_mid.pk).exists())

        # Global manager bulk-cancels both visible tasks.
        client = self._login(self.manager)
        client.post(reverse('governance:task_bulk_action'), {
            'bulk_action': 'cancel',
            'selected_ids': [str(bulk_mid.pk), str(bulk_peer.pk)],
        })
        bulk_peer.refresh_from_db()
        self.assertEqual(bulk_peer.status, 'cancelled')


class LegacyTaskFormScopeTests(SmallOfficeFixture, TestCase):
    def setUp(self):
        super().setUp()
        self.outsider2 = User.objects.create_user(
            email='legacy-outsider2@example.com', password='pw123456')
        self.inactive_holder = User.objects.create_user(
            email='legacy-inactive@example.com', password='pw123456',
            is_active=False)
        OfficeAssignment.objects.create(
            user=self.inactive_holder, office=self.office_low, is_active=True)
        self.staff = User.objects.create_user(
            email='legacy-staff@example.com', password='pw123456',
            is_staff=True)
        self.superuser = User.objects.create_superuser(
            email='legacy-super@example.com', password='pw123456')

    def _data(self, **overrides):
        data = {
            'title': 'Form Task',
            'description': 'Description',
            'priority': 'medium',
            'deadline': '',
            'assigned_to': '',
            'assigned_office': '',
        }
        data.update(overrides)
        return data

    def test_office_holder_form_scope_matches_visibility(self):
        form = TaskForm(user=self.holder)
        self.assertEqual(
            set(form.fields['assigned_to'].queryset.values_list('pk', flat=True)),
            {self.holder.pk, self.member_mid.pk, self.member_low.pk},
        )
        self.assertEqual(
            set(form.fields['assigned_office'].queryset.values_list('pk', flat=True)),
            {self.office_mid.pk, self.office_low.pk},
        )

        invalid_people = [
            self.outsider, self.member_peer, self.outsider2,
            self.inactive_holder,
        ]
        for target in invalid_people:
            with self.subTest(target=target.email):
                form = TaskForm(user=self.holder, data=self._data(
                    assigned_to=str(target.pk)))
                self.assertFalse(form.is_valid())
                self.assertIn('assigned_to', form.errors)

        for office in (self.office_peer, self.office_protected):
            with self.subTest(office=office.name):
                form = TaskForm(user=self.holder, data=self._data(
                    assigned_office=str(office.pk)))
                self.assertFalse(form.is_valid())
                self.assertIn('assigned_office', form.errors)

        valid_person = TaskForm(user=self.holder, data=self._data(
            assigned_to=str(self.member_low.pk)))
        self.assertTrue(valid_person.is_valid(), valid_person.errors)

        valid_office = TaskForm(user=self.holder, data=self._data(
            assigned_office=str(self.office_low.pk)))
        self.assertTrue(valid_office.is_valid(), valid_office.errors)

        both = TaskForm(user=self.holder, data=self._data(
            assigned_to=str(self.member_low.pk),
            assigned_office=str(self.office_low.pk)))
        self.assertFalse(both.is_valid())
        neither = TaskForm(user=self.holder, data=self._data())
        self.assertFalse(neither.is_valid())

    def test_existing_assignment_remains_editable(self):
        task = Task.objects.create(
            title='Existing Person Task', assigned_by=self.holder,
            assigned_to=self.outsider, priority='medium')
        form = TaskForm(user=self.holder, instance=task, data=self._data(
            title='Existing Person Task Renamed',
            assigned_to=str(self.outsider.pk)))
        self.assertIn(
            self.outsider.pk,
            set(form.fields['assigned_to'].queryset.values_list('pk', flat=True)),
        )
        self.assertTrue(form.is_valid(), form.errors)
        saved = form.save()
        saved.refresh_from_db()
        self.assertEqual(saved.title, 'Existing Person Task Renamed')
        self.assertEqual(saved.assigned_to_id, self.outsider.pk)

        # Switching to a different out-of-scope member is rejected.
        form = TaskForm(user=self.holder, instance=task, data=self._data(
            title='Switch Attempt', assigned_to=str(self.outsider2.pk)))
        self.assertFalse(form.is_valid())
        self.assertIn('assigned_to', form.errors)

        office_task = Task.objects.create(
            title='Existing Office Task', assigned_by=self.holder,
            assigned_office=self.office_peer, priority='medium')
        form = TaskForm(user=self.holder, instance=office_task, data=self._data(
            title='Existing Office Task Renamed',
            assigned_office=str(self.office_peer.pk)))
        self.assertIn(
            self.office_peer.pk,
            set(form.fields['assigned_office'].queryset.values_list('pk', flat=True)),
        )
        self.assertTrue(form.is_valid(), form.errors)
        saved = form.save()
        saved.refresh_from_db()
        self.assertEqual(saved.title, 'Existing Office Task Renamed')
        self.assertEqual(saved.assigned_office_id, self.office_peer.pk)

        form = TaskForm(user=self.holder, instance=office_task, data=self._data(
            title='Protected Switch Attempt',
            assigned_office=str(self.office_protected.pk)))
        self.assertFalse(form.is_valid())
        self.assertIn('assigned_office', form.errors)

    def test_global_manager_form_scope_and_legacy_helper(self):
        form = TaskForm(user=self.manager)
        person_ids = set(form.fields['assigned_to'].queryset.values_list('pk', flat=True))
        self.assertIn(self.outsider.pk, person_ids)
        self.assertIn(self.member_peer.pk, person_ids)
        self.assertNotIn(self.inactive_holder.pk, person_ids)
        office_ids = set(form.fields['assigned_office'].queryset.values_list('pk', flat=True))
        self.assertEqual(
            office_ids,
            set(Office.objects.values_list('pk', flat=True)),
        )
        valid_person = TaskForm(user=self.manager, data=self._data(
            assigned_to=str(self.outsider.pk)))
        self.assertTrue(valid_person.is_valid(), valid_person.errors)
        valid_office = TaskForm(user=self.manager, data=self._data(
            assigned_office=str(self.office_peer.pk)))
        self.assertTrue(valid_office.is_valid(), valid_office.errors)

        self.assertTrue(_is_high_privilege(self.manager))
        self.assertTrue(_is_high_privilege(self.staff))
        self.assertTrue(_is_high_privilege(self.superuser))
        self.assertFalse(_is_high_privilege(self.holder))
        self.assertFalse(_is_high_privilege(self.outsider))
        self.assertFalse(_is_high_privilege(None))
        self.assertFalse(_is_high_privilege(AnonymousUser()))


class DashboardTaskScopeTests(SmallOfficeFixture, TestCase):
    def setUp(self):
        super().setUp()
        self.inactive_member = User.objects.create_user(
            email='dash-inactive@example.com', password='pw123456',
            first_name='Dash', last_name='Inactive', is_active=False)
        OfficeAssignment.objects.create(
            user=self.inactive_member, office=self.office_mid, is_active=True)
        self.inactive_assignment_user = User.objects.create_user(
            email='dash-former@example.com', password='pw123456',
            first_name='Dash', last_name='Former')
        OfficeAssignment.objects.create(
            user=self.inactive_assignment_user, office=self.office_mid,
            is_active=False)
        tomorrow = timezone.now() + timedelta(days=1)
        yesterday = timezone.now() - timedelta(days=1)
        self.task_mid_office = Task.objects.create(
            title='Dash Mid Office', assigned_office=self.office_mid,
            assigned_by=self.manager, deadline=tomorrow)
        self.task_mid_person = Task.objects.create(
            title='Dash Mid Person', assigned_to=self.member_mid,
            assigned_by=self.manager, status='in_progress',
            deadline=yesterday)
        self.task_low_office = Task.objects.create(
            title='Dash Low Office', assigned_office=self.office_low,
            assigned_by=self.manager)
        self.task_peer_office = Task.objects.create(
            title='Dash Peer Office', assigned_office=self.office_peer,
            assigned_by=self.manager)
        self.task_inactive_account = Task.objects.create(
            title='Dash Inactive Account', assigned_to=self.inactive_member,
            assigned_by=self.manager)
        self.task_inactive_assignment = Task.objects.create(
            title='Dash Inactive Assignment',
            assigned_to=self.inactive_assignment_user,
            assigned_by=self.manager)

    def test_office_member_and_stats_scope(self):
        self.assertEqual(
            set(_office_member_ids(self.office_mid)),
            {self.holder.pk, self.member_mid.pk},
        )

        stats = _get_office_task_stats(self.office_mid, user=self.holder)
        self.assertEqual(stats, {
            'total': 2, 'open': 2, 'overdue': 1,
            'completed': 0, 'cancelled': 0,
        })
        self.assertEqual(
            _get_office_task_stats(self.office_mid, user=None)['total'], 2)
        self.assertEqual(
            _get_office_task_stats(self.office_mid, user=self.manager)['total'], 2)
        self.assertEqual(
            _get_office_task_stats(self.office_mid, user=self.member_mid)['total'], 2)
        # An unrelated user never sees the office task stats.
        self.assertEqual(
            _get_office_task_stats(self.office_mid, user=self.outsider),
            {'total': 0, 'open': 0, 'overdue': 0, 'completed': 0, 'cancelled': 0},
        )

        titles = {
            task.title for task in
            _get_office_tasks(self.office_mid, user=self.holder)
        }
        self.assertEqual(titles, {'Dash Mid Office', 'Dash Mid Person'})
        self.assertEqual(_get_office_tasks(self.office_mid, user=self.outsider), [])
        self.assertEqual(
            {task.title for task in _get_office_tasks(self.office_mid, user=None)},
            {'Dash Mid Office', 'Dash Mid Person'},
        )
        self.assertEqual(
            len(_get_office_tasks(self.office_mid, limit=1, user=self.holder)), 1)

        # The rendered office dashboard uses the same scoped list/stats.
        self.client.force_login(self.holder)
        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200, r.content[:500])
        self.assertEqual(r.context['office'].pk, self.office_mid.pk)
        self.assertEqual(r.context['office_task_stats']['total'], 2)
        self.assertEqual(
            {task.title for task in r.context['office_tasks']},
            {'Dash Mid Office', 'Dash Mid Person'},
        )
        self.assertContains(r, 'Dash Mid Office')
        self.assertContains(r, 'Dash Mid Person')
        self.assertNotContains(r, 'Dash Inactive Account')
        self.assertNotContains(r, 'Dash Inactive Assignment')
        self.assertNotContains(r, 'Dash Peer Office')

    def test_inactive_assignment_falls_back_to_home_scope(self):
        OfficeAssignment.objects.filter(
            user=self.holder, office=self.office_mid).update(is_active=False)
        self.client.force_login(self.holder)
        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200, r.content[:500])
        self.assertIsNone(r.context['office'])
        self.assertNotIn('office_task_stats', r.context)
        self.assertNotContains(r, 'Dash Mid Office')
        # Home task chart only counts involved tasks (none for this holder).
        charts = {chart['key']: chart for chart in r.context['charts']}
        self.assertEqual(charts['my_tasks']['data'], [0, 0, 0, 0])

        # Unrelated users also see zero tasks on the home overview.
        self.client.force_login(self.outsider)
        r = self.client.get(reverse('dashboards:dashboard'))
        self.assertEqual(r.status_code, 200)
        overview = _build_home_overview(r.wsgi_request)
        self.assertEqual(overview['charts'][0]['key'], 'my_tasks')
        self.assertEqual(overview['charts'][0]['data'], [0, 0, 0, 0])
        self.assertNotContains(r, 'Dash Mid Office')
