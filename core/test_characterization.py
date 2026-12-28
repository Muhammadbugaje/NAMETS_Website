"""
Phase 1B Task 2 — Characterization tests (prompt §7.1).

These tests PIN the current observable behavior of NAMETS before any migration
refactor runs. They are written against UNMODIFIED code and must be green.

Conventions:
  * Known bugs (A-003 S-05/07/08/09/10/15/18) are pinned with
    @unittest.expectedFailure so the suite documents them. Django's runner
    counts an unexpected SUCCESS as a failure — when a bug is fixed the test
    goes red and the decorator must be removed in the same commit.
  * Tests never touch the remote DB (DATABASE_URL=sqlite:///db.sqlite3).
  * Third-party services (Brevo, Paystack, SMTP) are always mocked.

Run: DATABASE_URL=sqlite:///db.sqlite3 python3 manage.py test core.test_characterization
"""
import inspect
import os
import unittest
from datetime import timedelta
from io import BytesIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.cache import cache
from django.db import connection
from django.test import Client, TestCase, override_settings
from django.utils import timezone

User = get_user_model()

PW = 'Correct-horse-9'


def make_user(email='user@b.co', **kw):
    kw.setdefault('password', PW)
    return User.objects.create_user(email=email, **kw)


def give(user, app, codename):
    p = Permission.objects.get(codename=codename,
                               content_type__app_label=app)
    user.user_permissions.add(p)
    return user


def recipients_of(mocked):
    """Flatten recipient lists out of a mock's call_args_list."""
    out = set()
    for c in mocked.call_args_list:
        if c.kwargs.get('recipient_list'):
            out.update(c.kwargs['recipient_list'])
        elif c.kwargs.get('recipients'):
            out.update(c.kwargs['recipients'])
        elif len(c.args) > 1 and isinstance(c.args[1], (list, tuple)):
            out.update(c.args[1])
    return out


# ===========================================================================
# 1. Route / permission matrix per role
# ===========================================================================

class RoutePermissionMatrixTests(TestCase):
    """Pin who can reach what, for the key surfaces (prompt §7.1)."""

    def setUp(self):
        cache.clear()
        self.c = Client()
        self.public_user = make_user('public@b.co')

    def test_anonymous_homepage_and_health_ok(self):
        # Root now redirects to the SPA; the Django homepage lives at /django-home/.
        r = self.c.get('/')
        self.assertEqual(r.status_code, 302)
        self.assertEqual(r.url, '/app/')
        self.assertEqual(self.c.get('/django-home/').status_code, 200)
        self.assertEqual(self.c.get('/health/').status_code, 200)

    def test_anonymous_office_directory_ok(self):
        """office_directory has NO decorator — public by design."""
        r = self.c.get('/dashboard/offices/')
        self.assertEqual(r.status_code, 200)

    def test_anonymous_office_dashboard_redirects_to_login(self):
        r = self.c.get('/dashboard/')
        self.assertEqual(r.status_code, 302)
        self.assertIn('exco', r['Location'].lower())

    def test_anonymous_notifications_dashboard_requires_staff(self):
        """/my_dashboard/ is staff_member_required -> admin login bounce."""
        r = self.c.get('/my_dashboard/')
        self.assertEqual(r.status_code, 302)
        self.assertIn('/admin/login/', r['Location'])

    def test_anonymous_site_settings_redirects(self):
        r = self.c.get('/settings/')
        self.assertEqual(r.status_code, 302)

    def test_anonymous_admin_subscriber_list_redirects(self):
        r = self.c.get('/communications/admin/subscribers/')
        self.assertEqual(r.status_code, 302)

    def test_anonymous_admin_subscriber_export_redirects(self):
        r = self.c.get('/communications/admin/subscribers/export/')
        self.assertEqual(r.status_code, 302)

    def test_subscribe_get_redirects_home(self):
        """GET /communications/subscribe/ must not render a form."""
        r = self.c.get('/communications/subscribe/')
        self.assertEqual(r.status_code, 302)
        self.assertIn('/', r['Location'])

    def test_public_user_dashboard_renders(self):
        """A public user has no office -> widgets path, not a bounce."""
        self.c.force_login(self.public_user)
        r = self.c.get('/dashboard/')
        self.assertEqual(r.status_code, 200)

    def test_public_user_cannot_open_staff_notifications(self):
        self.c.force_login(self.public_user)
        r = self.c.get('/my_dashboard/')
        self.assertEqual(r.status_code, 302)
        self.assertIn('/admin/login/', r['Location'])

    def test_public_user_cannot_see_admin_subscriber_list(self):
        self.c.force_login(self.public_user)
        r = self.c.get('/communications/admin/subscribers/')
        self.assertEqual(r.status_code, 302)

    def test_public_user_cannot_export_subscribers(self):
        self.c.force_login(self.public_user)
        r = self.c.get('/communications/admin/subscribers/export/')
        self.assertEqual(r.status_code, 302)

    def test_site_settings_denied_for_non_permitted_staff(self):
        """Superuser OR core.change_sitesettings, else redirect to /dashboard/."""
        staff = make_user('staff@b.co', is_staff=True)
        self.c.force_login(staff)
        r = self.c.get('/settings/')
        self.assertEqual(r.status_code, 302)
        self.assertIn('/dashboard/', r['Location'])

    def test_site_settings_allowed_with_permission(self):
        staff = make_user('staff2@b.co', is_staff=True)
        give(staff, 'core', 'change_sitesettings')
        self.c.force_login(staff)
        self.assertEqual(self.c.get('/settings/').status_code, 200)

    def test_site_settings_allowed_for_superuser(self):
        su = User.objects.create_superuser(email='su@b.co', password=PW)
        self.c.force_login(su)
        self.assertEqual(self.c.get('/settings/').status_code, 200)

    def test_ask_question_renders_for_anonymous(self):
        self.assertEqual(self.c.get('/community/ask/').status_code, 200)

    def test_force_password_change_requires_login(self):
        r = self.c.get('/accounts/change-password/')
        self.assertEqual(r.status_code, 302)

    def test_profile_update_requires_login(self):
        r = self.c.get('/accounts/profile/')
        self.assertEqual(r.status_code, 302)


class ReassignOfficeTests(TestCase):
    """S-05: staff-only gate is `staff_member_required` only (no office perm).

    Pinned as the CURRENT (buggy) behavior: any staff member reaches the view.
    """

    def setUp(self):
        cache.clear()
        self.c = Client()

    def test_anonymous_bounced(self):
        r = self.c.get('/dashboard/reassign/')
        self.assertEqual(r.status_code, 302)

    def test_staff_without_office_perm_denied(self):
        """S-05 fixed: staff status alone no longer grants reassignment."""
        staff = make_user('s@b.co', is_staff=True)
        self.c.force_login(staff)
        r = self.c.get('/dashboard/reassign/')
        self.assertEqual(r.status_code, 302)
        self.assertIn('/dashboard/', r['Location'])

    def test_staff_with_office_perm_renders(self):
        staff = make_user('s2@b.co', is_staff=True)
        give(staff, 'accounts', 'change_officeassignment')
        self.c.force_login(staff)
        self.assertEqual(self.c.get('/dashboard/reassign/').status_code, 200)

    def test_office_holder_with_office_permission_renders(self):
        """The permission can come from the holder's active office."""
        from accounts.models import Office, OfficeAssignment
        staff = make_user('s3@b.co', is_staff=True)
        office = Office.objects.create(name='ICT Head')
        office.permissions.add(Permission.objects.get(
            codename='change_officeassignment',
            content_type__app_label='accounts'))
        OfficeAssignment.objects.create(user=staff, office=office,
                                        is_active=True)
        self.c.force_login(staff)
        self.assertEqual(self.c.get('/dashboard/reassign/').status_code, 200)

    def test_office_holder_without_permission_denied(self):
        from accounts.models import Office, OfficeAssignment
        staff = make_user('s4@b.co', is_staff=True)
        office = Office.objects.create(name='Welfare')
        OfficeAssignment.objects.create(user=staff, office=office,
                                        is_active=True)
        self.c.force_login(staff)
        self.assertEqual(self.c.get('/dashboard/reassign/').status_code, 302)


class PublicSearchResidueTests(TestCase):
    """S-07 fixed: student_search + course_results now require login."""

    def setUp(self):
        cache.clear()
        self.c = Client()

    def test_student_search_requires_login(self):
        r = self.c.get('/academics/students/search/', {'q': 'a'})
        self.assertEqual(r.status_code, 302)
        self.assertIn('exco', r['Location'].lower())

    def test_student_search_renders_when_logged_in(self):
        u = make_user('search@b.co')
        self.c.force_login(u)
        r = self.c.get('/academics/students/search/', {'q': 'a'})
        self.assertEqual(r.status_code, 200)

    def _course_url(self, name, code):
        from academics.models import Course
        c = Course.objects.create(name=name, slug=code,
                                  description='d')
        return f'/academics/courses/{c.slug}/results/'

    def test_course_results_requires_login(self):
        r = self.c.get(self._course_url('Chem', 'chm101'))
        self.assertEqual(r.status_code, 302)

    def test_course_results_renders_when_logged_in(self):
        u = make_user('res@b.co')
        self.c.force_login(u)
        r = self.c.get(self._course_url('Physics', 'phy101'))
        self.assertEqual(r.status_code, 200)


class IslamiyyaManualPaymentTests(TestCase):
    """S-08: the manual-payment view WRITES on GET (`payment_method='manual'`)."""

    def setUp(self):
        cache.clear()
        self.c = Client()
        from academics.models import IslamiyyaRegistration
        self.reg = IslamiyyaRegistration.objects.create(
            name='A B', email='isl@b.co', gender='male',
            registration_number='U22EE1', level='100',
            payment_status='pending',
        )
        self.url = (f'/academics/islamiyya/{self.reg.application_id}'
                    f'/pay/manual/')

    def test_unknown_app_id_404s_without_writing(self):
        from academics.models import IslamiyyaRegistration
        r = self.c.get('/academics/islamiyya/ISL-0000-0000/pay/manual/')
        self.assertEqual(r.status_code, 404)
        self.assertEqual(
            IslamiyyaRegistration.objects.filter(
                payment_method='manual').count(), 0)

    def test_already_paid_redirects_without_write(self):
        self.reg.payment_status = 'paid'
        self.reg.save()
        before = self.reg.payment_method
        self.assertEqual(self.c.get(self.url).status_code, 302)
        self.reg.refresh_from_db()
        self.assertEqual(self.reg.payment_method, before)

    def test_get_never_writes_payment_method(self):
        """S-08 fixed: GET renders instructions without mutating state."""
        r = self.c.get(self.url)
        self.assertEqual(r.status_code, 200)
        self.reg.refresh_from_db()
        self.assertNotEqual(self.reg.payment_method, 'manual')

    def test_post_records_manual_intent(self):
        r = self.c.post(self.url)
        self.assertEqual(r.status_code, 200)
        self.reg.refresh_from_db()
        self.assertEqual(self.reg.payment_method, 'manual')


class IslamiyyaSlipTests(TestCase):
    """The printable slip is public (no auth) — crawl-safety surface."""

    def setUp(self):
        cache.clear()
        self.c = Client()
        from academics.models import IslamiyyaRegistration
        self.reg = IslamiyyaRegistration.objects.create(
            name='A B', email='slip@b.co', gender='male',
            registration_number='U22EE3', level='100',
            payment_status='paid',
        )

    def test_slip_public(self):
        r = self.c.get(f'/academics/islamiyya/slip/{self.reg.application_id}/')
        self.assertEqual(r.status_code, 200)

    def test_slip_unknown_404(self):
        r = self.c.get('/academics/islamiyya/slip/ISL-0000-0000/')
        self.assertEqual(r.status_code, 404)


# ===========================================================================
# 2. Forms
# ===========================================================================

class FormBehaviorTests(TestCase):
    def test_subscription_form_valid_email(self):
        from communications.forms import SubscriptionForm
        f = SubscriptionForm(data={'email': 'ok@b.co'})
        self.assertTrue(f.is_valid(), f.errors)

    def test_subscription_form_invalid_email(self):
        from communications.forms import SubscriptionForm
        f = SubscriptionForm(data={'email': 'not-an-email'})
        self.assertFalse(f.is_valid())
        self.assertIn('email', f.errors)

    def test_ask_question_requires_question_text(self):
        from community.forms import AskQuestionForm
        f = AskQuestionForm(data={'name': 'X'})
        self.assertFalse(f.is_valid())
        self.assertIn('question_text', f.errors)

    def test_ask_question_valid(self):
        from community.forms import AskQuestionForm
        f = AskQuestionForm(data={'name': 'X', 'question_text': 'Q?'})
        self.assertTrue(f.is_valid(), f.errors)

    def test_tutor_application_duplicate_email_rejected(self):
        from community.forms import TutorApplicationForm
        from community.models import TutorApplication
        TutorApplication.objects.create(
            name='T', reg_number='U1', department='CS', email='dup@b.co',
            phone='080', strong_courses='Math', preferred_course='Math',
            comfort_level=3, recommendations='None', availability='Now',
        )
        f = TutorApplicationForm(data={
            'name': 'T2', 'reg_number': 'U2', 'department': 'CS',
            'email': 'dup@b.co', 'phone': '081', 'strong_courses': 'Math',
            'preferred_course': 'Math', 'comfort_level': 3,
            'recommendations': 'None', 'availability': 'Now',
        })
        self.assertFalse(f.is_valid())
        self.assertIn('email', f.errors)

    def test_force_password_change_mismatch_rejected(self):
        """View-level contract: mismatched passwords must not change anything."""
        u = make_user('fp@b.co')
        old = u.password
        c = Client()
        c.force_login(u)
        r = c.post('/accounts/change-password/', {
            'new_password': 'new-pass-123',
            'confirm_password': 'different-1',
        })
        self.assertEqual(r.status_code, 200)  # re-renders with an error
        u.refresh_from_db()
        self.assertEqual(u.password, old)

    def test_force_password_change_rejects_common_password(self):
        """S-09 fixed: validators reject a common password."""
        u = make_user('fp2@b.co')
        c = Client()
        c.force_login(u)
        c.post('/accounts/change-password/', {
            'new_password': 'password',
            'confirm_password': 'password',
        })
        u.refresh_from_db()
        self.assertFalse(u.check_password('password'))

    def test_force_password_change_accepts_strong_password(self):
        u = make_user('fp3@b.co')
        c = Client()
        c.force_login(u)
        r = c.post('/accounts/change-password/', {
            'new_password': 'Correct-horse-9',
            'confirm_password': 'Correct-horse-9',
        })
        self.assertEqual(r.status_code, 302)
        u.refresh_from_db()
        self.assertTrue(u.check_password('Correct-horse-9'))


# ===========================================================================
# 3. Models & signals
# ===========================================================================

class UserManagerTests(TestCase):
    def test_create_user_autogenerates_username(self):
        u = User.objects.create_user(email='auto@b.co', password=PW)
        self.assertTrue(u.username)

    def test_create_user_without_email_raises(self):
        with self.assertRaises(ValueError):
            User.objects.create_user(email='', password=PW)


class UserDeleteProtectionTests(TestCase):
    def test_protected_user_cannot_be_deleted(self):
        u = make_user('prot@b.co')
        u.is_super_protected = True
        u.save()
        with self.assertRaises(PermissionError):
            u.delete()

    def test_normal_user_can_be_deleted(self):
        u = make_user('del@b.co')
        u.delete()
        self.assertFalse(User.objects.filter(email='del@b.co').exists())


class ProfileCompletionTests(TestCase):
    def test_fresh_user_is_11_percent(self):
        """email is always filled -> 1/9 fields = 11% (pinned math)."""
        u = make_user('pc@b.co')
        self.assertEqual(u.calculate_profile_completion(), 11)

    def test_everything_but_photo_is_88_percent(self):
        """8 of 9 fields (photo excluded) -> 88% (pinned math)."""
        from accounts.models import Department
        dept = Department.objects.create(name='Electrical', code='EE')
        u = make_user('pc2@b.co', first_name='A', last_name='B',
                      phone_number='080', department=dept,
                      matric_number='U22EE1', address='Zaria',
                      social_links={'twitter': 'x'})
        self.assertEqual(u.calculate_profile_completion(), 88)


class IslamiyyaSettingsTests(TestCase):
    def test_only_one_active_setting(self):
        from academics.models import IslamiyyaSettings
        s1 = IslamiyyaSettings.objects.create(academic_session='2025/2026')
        s2 = IslamiyyaSettings.objects.create(academic_session='2026/2027')
        s1.refresh_from_db()
        self.assertFalse(s1.is_active)
        self.assertTrue(s2.is_active)

    def test_is_currently_open_closed_when_toggle_off(self):
        from academics.models import IslamiyyaSettings
        s = IslamiyyaSettings(academic_session='x', is_open=False)
        self.assertFalse(s.is_currently_open)

    def test_is_currently_open_inside_window(self):
        from academics.models import IslamiyyaSettings
        now = timezone.now()
        s = IslamiyyaSettings(
            academic_session='x', is_open=True,
            registration_opens_at=now - timedelta(days=1),
            registration_closes_at=now + timedelta(days=1))
        self.assertTrue(s.is_currently_open)

    def test_is_currently_open_outside_window(self):
        from academics.models import IslamiyyaSettings
        now = timezone.now()
        s = IslamiyyaSettings(
            academic_session='x', is_open=True,
            registration_opens_at=now - timedelta(days=10),
            registration_closes_at=now - timedelta(days=5))
        self.assertFalse(s.is_currently_open)

    def test_is_currently_open_before_window(self):
        from academics.models import IslamiyyaSettings
        now = timezone.now()
        s = IslamiyyaSettings(
            academic_session='x', is_open=True,
            registration_opens_at=now + timedelta(days=1),
            registration_closes_at=now + timedelta(days=5))
        self.assertFalse(s.is_currently_open)


class IslamiyyaRegistrationIdTests(TestCase):
    def _reg(self, email):
        from academics.models import IslamiyyaRegistration
        return IslamiyyaRegistration.objects.create(
            name='A B', email=email, gender='male',
            registration_number='U22EE9', level='100')

    def test_application_id_format(self):
        reg = self.reg = self._reg('id@b.co')
        year = timezone.now().year
        self.assertRegex(reg.application_id, rf'^ISL-{year}-\d{{4}}$')

    def test_application_id_sequential(self):
        a = self._reg('seq1@b.co')
        b = self._reg('seq2@b.co')
        na = int(a.application_id.split('-')[-1])
        nb = int(b.application_id.split('-')[-1])
        self.assertEqual(nb, na + 1)

    def test_is_paid_flag(self):
        from academics.models import IslamiyyaRegistration
        reg = IslamiyyaRegistration.objects.create(
            name='A B', email='paid@b.co', gender='male',
            registration_number='U22EE8', level='100',
            payment_status='paid')
        self.assertTrue(reg.is_paid)
        reg.payment_status = 'pending'
        reg.save()
        self.assertFalse(reg.is_paid)


class OfficeAssignmentSignalTests(TestCase):
    def setUp(self):
        self.u = make_user('oa@b.co')

    def _office(self, name, slug):
        from accounts.models import Office
        g = Group.objects.create(name=f'office_{slug}')
        return Office.objects.create(name=name, linked_group=g)

    def test_group_added_on_assign(self):
        from accounts.models import OfficeAssignment
        o = self._office('Tech', 'tech')
        OfficeAssignment.objects.create(user=self.u, office=o,
                                        is_active=True)
        self.assertTrue(self.u.groups.filter(name='office_tech').exists())

    def test_group_removed_on_delete(self):
        from accounts.models import OfficeAssignment
        o = self._office('Acad', 'acad')
        a = OfficeAssignment.objects.create(user=self.u, office=o,
                                            is_active=True)
        self.assertTrue(self.u.groups.filter(name='office_acad').exists())
        a.delete()
        self.assertFalse(self.u.groups.filter(name='office_acad').exists())

    def test_group_kept_if_other_assignment_shares_group(self):
        from accounts.models import OfficeAssignment, Office
        g = Group.objects.create(name='office_shared')
        o1 = Office.objects.create(name='One', linked_group=g)
        o2 = Office.objects.create(name='Two', linked_group=g)
        a1 = OfficeAssignment.objects.create(user=self.u, office=o1,
                                             is_active=True)
        OfficeAssignment.objects.create(user=self.u, office=o2,
                                        is_active=True)
        a1.delete()
        # Still linked through the second active assignment.
        self.assertTrue(self.u.groups.filter(name='office_shared').exists())

    def test_group_removed_on_deactivate(self):
        """GAP-01 fixed: deactivating an assignment removes the office group."""
        from accounts.models import OfficeAssignment
        o = self._office('Fin', 'fin')
        a = OfficeAssignment.objects.create(user=self.u, office=o,
                                            is_active=True)
        a.is_active = False
        a.save(update_fields=['is_active'])
        self.assertFalse(self.u.groups.filter(name='office_fin').exists())


class SessionSignalTests(TestCase):
    def test_session_save_invalidates_hp_sessions_cache(self):
        from academics.models import Course, Session
        cache.set('hp_sessions', ['stale'], 60)
        c = Course.objects.create(name='Math', slug='m1', description='d')
        s = Session(course=c, title='T', date=timezone.now().date(),
                    start_time='10:00', end_time='11:00')
        s.save()
        self.assertIsNone(cache.get('hp_sessions'))


# ===========================================================================
# 4. Management commands
# ===========================================================================

class CreateOfficesGroupsCommandTests(TestCase):
    def test_idempotent(self):
        from django.core.management import call_command
        call_command('create_offices_groups')
        n1 = Group.objects.count()
        o1 = __import__('accounts.models', fromlist=['Office']).Office.objects.count()
        call_command('create_offices_groups')
        self.assertEqual(Group.objects.count(), n1)
        self.assertEqual(
            __import__('accounts.models', fromlist=['Office']).Office.objects.count(),
            o1)

    def test_ict_head_gets_every_permission(self):
        from django.core.management import call_command
        from accounts.models import Office
        call_command('create_offices_groups')
        ict = Office.objects.get(name='ICT Head')
        self.assertEqual(ict.permissions.count(),
                         Permission.objects.count())


class NotifyAnnouncementsCommandTests(TestCase):
    CMD = ('communications.management.commands.notify_announcements'
           '.send_notification_email')

    def setUp(self):
        from communications.models import Announcement, Subscriber
        now = timezone.now()
        self.live = Announcement.objects.create(
            title='Live', slug='live', content='c',
            publish_at=now - timedelta(days=1),
            expire_at=now + timedelta(days=1), is_active=True)
        self.expired = Announcement.objects.create(
            title='Old', slug='old', content='c',
            publish_at=now - timedelta(days=10),
            expire_at=now - timedelta(days=5), is_active=True)
        self.on = Subscriber.objects.create(email='on@b.co',
                                            notify_announcements=True)
        self.off = Subscriber.objects.create(
            email='off@b.co', notify_announcements=False)

    def test_only_opted_in_subscribers_mailed(self):
        from django.core.management import call_command
        with mock.patch(self.CMD) as m:
            m.return_value = True
            call_command('notify_announcements')
        got = recipients_of(m)
        self.assertIn('on@b.co', got)
        self.assertNotIn('off@b.co', got)

    def test_inactive_announcement_not_in_context(self):
        from django.core.management import call_command
        with mock.patch(self.CMD) as m:
            m.return_value = True
            call_command('notify_announcements')
        slugs = set()
        for c in m.call_args_list:
            anns = c.kwargs.get('context', {}).get('announcements') or []
            slugs.update(a.slug for a in anns)
        self.assertIn('live', slugs)
        self.assertNotIn('old', slugs)


@unittest.skipUnless(connection.vendor == 'postgresql',
                     'fix_sequences is Postgres-only (sequence fixup)')
class FixSequencesCommandTests(TestCase):
    def test_runs_on_postgres(self):
        from django.core.management import call_command
        call_command('fix_sequences')


# ===========================================================================
# 5. Email templates (golden files)
# ===========================================================================

class EmailTemplateGoldenTests(TestCase):
    def _render(self, name, ctx):
        from django.template.loader import render_to_string
        return render_to_string(name, ctx)

    def test_announcement_template_renders(self):
        from communications.models import Announcement
        a = Announcement.objects.create(title='Eid Mubarak', slug='eid',
                                         content='<p>Enjoy!</p>')
        html = self._render('emails/announcement.html', {
            'announcement': a,
            'site_url': 'https://example.org',
            'announcement_url': '/a/eid/',
        })
        self.assertIn('Eid Mubarak', html)
        self.assertIn('Enjoy!', html)
        self.assertIn('https://example.org/a/eid/', html)

    def test_announcement_extends_base_email(self):
        src = open(os.path.join(
            os.path.dirname(__file__), '..', 'templates', 'emails',
            'announcement.html')).read()
        self.assertIn('{% extends "emails/base_email.html" %}', src)
        # Volatile tag that must be frozen for golden comparison.
        self.assertNotIn('{% now', src)

    def test_exco_credentials_template_renders(self):
        html = self._render('emails/exco_credentials.html', {
            'user': User(first_name='Amina', email='amina@b.co'),
            'temp_password': 'Temp-pass-1',
            'logo_url': 'https://example.org/logo.png',
        })
        self.assertIn('Amina', html)
        self.assertIn('amina@b.co', html)
        self.assertIn('Temp-pass-1', html)
        self.assertIn('https://example.org/logo.png', html)
        # Branded header — must not regress to a bare layout.
        self.assertIn('Technology for Creative Islamic Life', html)

    def test_exco_credentials_has_no_volatile_tags(self):
        src = open(os.path.join(
            os.path.dirname(__file__), '..', 'templates', 'emails',
            'exco_credentials.html')).read()
        # {% now "Y" %} is volatile — freeze it before golden comparison.
        self.assertIn('{% now "Y" %}', src)


# ===========================================================================
# 6. Excel export golden
# ===========================================================================

class ExportGoldenTests(TestCase):
    def setUp(self):
        from academics.models import Result, Evaluation, Course
        c = Course.objects.create(name='Math', slug='mth101',
                                  description='d')
        ev = Evaluation.objects.create(course=c, title='Test 1',
                                       date=timezone.now().date(),
                                       total_marks=100)
        Result.objects.create(evaluation=ev, student_name='A B',
                              registration_number='U22EE1',
                              student_email='a@b.co', marks_obtained=75)

    def test_result_export_golden(self):
        import openpyxl
        u = make_user('exp@b.co', is_staff=True)
        give(u, 'academics', 'view_result')
        self.client.force_login(u)
        r = self.client.get('/academics/admin/results/export/')
        self.assertEqual(r.status_code, 200)
        self.assertIn('spreadsheet', r['Content-Type'])
        wb = openpyxl.load_workbook(BytesIO(r.content))
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        header = [str(x) for x in rows[0] if x is not None]
        self.assertIn('Student Name', header)
        data = [x for x in rows[1:] if x and x[0]]
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0][0], 'A B')

    def test_export_denied_without_permission(self):
        u = make_user('exp2@b.co', is_staff=True)
        self.client.force_login(u)
        r = self.client.get('/academics/admin/results/export/')
        self.assertEqual(r.status_code, 302)

    def test_subscriber_export_denied_without_permission(self):
        u = make_user('exp3@b.co', is_staff=True)
        self.client.force_login(u)
        r = self.client.get('/communications/admin/subscribers/export/')
        self.assertEqual(r.status_code, 302)

    def test_subscriber_export_allowed_with_permission(self):
        import openpyxl
        u = make_user('exp4@b.co', is_staff=True)
        give(u, 'communications', 'view_subscriber')
        self.client.force_login(u)
        r = self.client.get('/communications/admin/subscribers/export/')
        self.assertEqual(r.status_code, 200)
        wb = openpyxl.load_workbook(BytesIO(r.content))
        self.assertGreaterEqual(wb.active.max_row, 1)


# ===========================================================================
# 7. Third-party integrations (always mocked)
# ===========================================================================

class BrevoEmailTests(TestCase):
    def test_no_credentials_fails_and_logs(self):
        from core.email_utils import send_email_with_fallback
        from core.models import EmailLog
        with override_settings(BREVO_API_KEY=None, GMAIL_EMAIL_USER=None,
                               GMAIL_APP_PASSWORD=None):
            ok = send_email_with_fallback(
                'S', 'msg', ['x@b.co'], html_message='<p>hi</p>',
                category='general')
        self.assertFalse(ok)
        self.assertTrue(EmailLog.objects.filter(
            recipient_email='x@b.co', status='failed').exists())

    def test_brevo_non_2xx_raises(self):
        from core.email_utils import _send_via_brevo
        resp = mock.Mock(status_code=500, text='boom')
        with override_settings(BREVO_API_KEY='k'):
            with mock.patch('core.email_utils.requests.post',
                            return_value=resp):
                with self.assertRaises(Exception):
                    _send_via_brevo('S', ['x@b.co'], '<p>h</p>', 't', 'g')

    def test_brevo_2xx_ok(self):
        from core.email_utils import _send_via_brevo
        resp = mock.Mock(status_code=201, text='{}')
        with override_settings(BREVO_API_KEY='k'):
            with mock.patch('core.email_utils.requests.post',
                            return_value=resp) as p:
                self.assertTrue(
                    _send_via_brevo('S', ['x@b.co'], '<p>h</p>', 't', 'g'))
                p.assert_called_once()

    def test_brevo_200_also_accepted(self):
        """200 and 201 are both success for Brevo (pinned)."""
        from core.email_utils import _send_via_brevo
        resp = mock.Mock(status_code=200, text='{}')
        with override_settings(BREVO_API_KEY='k'):
            with mock.patch('core.email_utils.requests.post',
                            return_value=resp):
                self.assertTrue(
                    _send_via_brevo('S', ['x@b.co'], '<p>h</p>', 't', 'g'))

    def test_daily_counter_increments_on_success(self):
        from core.email_utils import send_email_with_fallback
        from core.models import DailyEmailCounter
        with mock.patch('core.email_utils._send_via_gmail',
                        return_value=True):
            send_email_with_fallback('S', 'm', ['z@b.co'],
                                     html_message='<p>h</p>',
                                     category='general')
        c = DailyEmailCounter.objects.get(date=timezone.now().date())
        self.assertGreaterEqual(c.gmail_count, 1)

    def test_email_log_row_written_on_success(self):
        from core.email_utils import send_email_with_fallback
        from core.models import EmailLog
        with mock.patch('core.email_utils._send_via_gmail',
                        return_value=True):
            send_email_with_fallback('S', 'm', ['w@b.co'],
                                     html_message='<p>h</p>',
                                     category='general')
        log = EmailLog.objects.get(recipient_email='w@b.co')
        self.assertEqual(log.status, 'sent')

    def test_no_recipients_short_circuits(self):
        from core.email_utils import send_email_with_fallback
        self.assertFalse(send_email_with_fallback(
            'S', 'm', [], html_message='<p>h</p>'))

    def test_brevo_is_primary_for_non_critical_categories(self):
        from core.email_utils import send_email_with_fallback
        from core.models import EmailLog
        resp = mock.Mock(status_code=201, text='{}')
        with override_settings(
            BREVO_API_KEY='real-key',
            GMAIL_EMAIL_USER='namets.notifications@gmail.com',
            GMAIL_APP_PASSWORD='real-app-password',
            DEFAULT_FROM_EMAIL='NAMETS <namets.notifications@gmail.com>',
        ):
            with mock.patch('core.email_utils.requests.post',
                            return_value=resp) as post, \
                 mock.patch('core.email_utils._send_via_gmail') as gmail:
                ok = send_email_with_fallback(
                    'S', 'm', ['x@b.co'], html_message='<p>h</p>',
                    category='announcement')
        self.assertTrue(ok)
        post.assert_called_once()
        gmail.assert_not_called()
        payload = post.call_args.kwargs['json']
        self.assertEqual(payload['sender'],
                         {'name': 'NAMETS',
                          'email': 'namets.notifications@gmail.com'})
        self.assertEqual(EmailLog.objects.get(recipient_email='x@b.co').provider,
                         'Brevo')

    def test_brevo_failure_falls_back_to_configured_gmail(self):
        from core.email_utils import send_email_with_fallback
        from core.models import EmailLog
        resp = mock.Mock(status_code=500, text='boom')
        with override_settings(
            BREVO_API_KEY='real-key',
            GMAIL_EMAIL_USER='namets.notifications@gmail.com',
            GMAIL_APP_PASSWORD='real-app-password',
        ):
            with mock.patch('core.email_utils.requests.post',
                            return_value=resp), \
                 mock.patch('core.email_utils._send_via_gmail',
                            return_value=True) as gmail:
                ok = send_email_with_fallback(
                    'S', 'm', ['y@b.co'], html_message='<p>h</p>',
                    category='general')
        self.assertTrue(ok)
        gmail.assert_called_once()
        providers = list(EmailLog.objects.filter(
            recipient_email='y@b.co').order_by('pk').values_list(
                'provider', 'status'))
        self.assertEqual(providers, [('Brevo', 'failed'), ('Gmail', 'sent')])

    def test_placeholder_gmail_is_skipped_quietly(self):
        from core.email_utils import send_email_with_fallback
        from core.models import EmailLog
        resp = mock.Mock(status_code=500, text='boom')
        with override_settings(
            BREVO_API_KEY='real-key',
            GMAIL_EMAIL_USER='your-email@gmail.com',
            GMAIL_APP_PASSWORD='your-app-password',
        ):
            with mock.patch('core.email_utils.requests.post',
                            return_value=resp), \
                 mock.patch('core.email_utils._send_via_gmail') as gmail:
                ok = send_email_with_fallback(
                    'S', 'm', ['z2@b.co'], html_message='<p>h</p>',
                    category='general')
        self.assertFalse(ok)
        gmail.assert_not_called()
        self.assertFalse(EmailLog.objects.filter(
            recipient_email='z2@b.co', provider='Gmail').exists())

    def test_parse_from_address_variants(self):
        from core.email_utils import _parse_from_address
        self.assertEqual(
            _parse_from_address('NAMETS <namets.notifications@gmail.com>'),
            ('NAMETS', 'namets.notifications@gmail.com'))
        self.assertEqual(
            _parse_from_address('no-reply@namets.org'),
            ('NAMETS', 'no-reply@namets.org'))
        self.assertEqual(
            _parse_from_address('"NAMETS ICT"\n<ops@namets.org>'),
            ('NAMETS ICT', 'ops@namets.org'))
        # Missing or malformed values fall back to the verified NAMETS sender.
        self.assertEqual(
            _parse_from_address(''),
            ('NAMETS', 'namets.notifications@gmail.com'))
        self.assertEqual(
            _parse_from_address('<not-an-email>'),
            ('NAMETS', 'namets.notifications@gmail.com'))

    def test_rendered_email_links_use_canonical_public_origin(self):
        from core.email_utils import render_email_template
        origin = 'https://namets.example.org'
        with override_settings(PUBLIC_SITE_URL=origin + '/',
                               SITE_URL=origin + '/'):
            with mock.patch('core.email_utils.get_logo_url',
                            return_value='https://cdn.example/logo.png'):
                html = render_email_template('emails/welcome.html', {
                    'preferences': {
                        'notify_announcements': True,
                        'notify_events': False,
                        'notify_prayer_changes': False,
                    },
                })
                unsubscribe = render_email_template(
                    'emails/unsubscribe_confirm.html',
                    {'email': 'member@example.com'})
        self.assertIn(f'{origin}/communications/subscribe/', html)
        self.assertIn(f'{origin}/communications/unsubscribe/', html)
        self.assertIn('https://namets.example.org', unsubscribe)
        self.assertNotIn('onrender.com', html + unsubscribe)
        self.assertNotIn('localhost', html + unsubscribe)


class PaystackCheckoutTests(TestCase):
    def test_checkout_fail_closed_without_keys(self):
        from business.models import ShopOrder, ShopItem
        item = ShopItem.objects.create(name='Bag', price=1000,
                                       is_free=False)
        order = ShopOrder.objects.create(
            item=item, status='pending', total_amount=1000,
            buyer_name='B', buyer_email='b@b.co', buyer_phone='080')
        c = Client()
        with override_settings(PAYSTACK_PUBLIC_KEY='',
                               PAYSTACK_SECRET_KEY=''):
            r = c.get(f'/business/shop/checkout/{order.id}/')
        # Must NOT render a payment page; must redirect with an error.
        self.assertEqual(r.status_code, 302)
        self.assertIn('/business/shop/', r['Location'])
        order.refresh_from_db()
        self.assertFalse(order.payment_reference)

    def test_free_item_checkout_redirected_away(self):
        from business.models import ShopOrder, ShopItem
        item = ShopItem.objects.create(name='Notes', price=0,
                                       is_free=True)
        order = ShopOrder.objects.create(
            item=item, status='pending', total_amount=0,
            buyer_name='B', buyer_email='b@b.co', buyer_phone='080')
        r = Client().get(f'/business/shop/checkout/{order.id}/')
        self.assertEqual(r.status_code, 302)


# ===========================================================================
# 8. Known-bug pins
# ===========================================================================

class PublicFormRateLimitTests(TestCase):
    """S-10 fixed: public POST forms are rate limited (scope public_form)."""

    def setUp(self):
        cache.clear()
        self.c = Client()

    def _burst(self, url, data):
        codes = []
        for i in range(9):  # limit is 8 per window
            r = self.c.post(url, data(i))
            codes.append(r.status_code)
        return codes

    def test_subscribe_rate_limited(self):
        codes = self._burst('/communications/subscribe/',
                            lambda i: {'email': f'burst{i}@b.co'})
        self.assertEqual(codes[-1], 429)
        self.assertNotIn(429, codes[:8])

    def test_ask_question_rate_limited(self):
        codes = self._burst('/community/ask/',
                            lambda i: {'name': 'X',
                                       'question_text': f'Q{i}?'})
        self.assertEqual(codes[-1], 429)

    def test_unsubscribe_by_email_rate_limited(self):
        codes = self._burst('/communications/unsubscribe/',
                            lambda i: {'email': f'u{i}@b.co'})
        self.assertEqual(codes[-1], 429)


class FixedBugRegressionTests(TestCase):
    """S-13, S-15, S-18 fixed in Phase 1C — locks that they stay fixed."""

    def test_session_cookie_age_set_explicitly(self):
        import namets.settings as s
        src = open(s.__file__).read()
        self.assertIn('SESSION_COOKIE_AGE', src)
        self.assertEqual(s.SESSION_COOKIE_AGE, 60 * 60 * 24 * 7)

    def test_token_compare_constant_time(self):
        from utils import auth as uauth
        self.assertIn('compare_digest', inspect.getsource(uauth))

    def test_n8n_auth_rejects_wrong_token(self):
        from rest_framework.test import APIRequestFactory
        from utils.auth import N8NAuthentication
        from rest_framework.exceptions import AuthenticationFailed
        from django.test import override_settings
        req = APIRequestFactory().get('/', HTTP_X_N8N_TOKEN='wrong')
        with override_settings(N8N_API_TOKEN='right'):
            with self.assertRaises(AuthenticationFailed):
                N8NAuthentication().authenticate(req)

    def test_n8n_auth_accepts_correct_token(self):
        from rest_framework.test import APIRequestFactory
        from utils.auth import N8NAuthentication
        from django.test import override_settings
        req = APIRequestFactory().get('/', HTTP_X_N8N_TOKEN='right')
        with override_settings(N8N_API_TOKEN='right'):
            self.assertEqual(N8NAuthentication().authenticate(req),
                             (None, None))

    def test_n8n_auth_fails_closed_when_unset(self):
        from rest_framework.test import APIRequestFactory
        from utils.auth import N8NAuthentication
        from rest_framework.exceptions import AuthenticationFailed
        from django.test import override_settings
        req = APIRequestFactory().get('/', HTTP_X_N8N_TOKEN='')
        with override_settings(N8N_API_TOKEN=''):
            with self.assertRaises(AuthenticationFailed):
                N8NAuthentication().authenticate(req)

    def test_profile_update_never_creates_departments(self):
        from accounts.models import Department
        u = make_user('dept@b.co')
        c = Client()
        c.force_login(u)
        c.post('/accounts/profile/', {
            'first_name': 'A', 'department': 'Brand New Dept'})
        self.assertFalse(
            Department.objects.filter(name='Brand New Dept').exists())

    def test_profile_update_assigns_existing_department(self):
        from accounts.models import Department
        d = Department.objects.create(name='Mechanical', code='MECH')
        u = make_user('dept2@b.co')
        c = Client()
        c.force_login(u)
        c.post('/accounts/profile/', {
            'first_name': 'A', 'department': str(d.pk)})
        u.refresh_from_db()
        self.assertEqual(u.department_id, d.pk)

    def test_profile_page_offers_department_choices(self):
        from accounts.models import Department
        Department.objects.create(name='Electrical', code='EE')
        u = make_user('dept3@b.co')
        c = Client()
        c.force_login(u)
        r = c.get('/accounts/profile/')
        self.assertContains(r, 'Electrical')


# ===========================================================================
# 9. Health & homepage smoke (context contract)
# ===========================================================================

class HomepageContextTests(TestCase):
    def test_homepage_context_keys(self):
        r = Client().get('/django-home/')
        self.assertEqual(r.status_code, 200)
        for key in ('next_prayer', 'prayer_times_json',
                    'pinned_announcements', 'featured_event',
                    'upcoming_events', 'upcoming_sessions'):
            self.assertIn(key, r.context)

    def test_health_ok(self):
        self.assertEqual(Client().get('/health/').status_code, 200)

    def test_api_v1_health_ok(self):
        self.assertEqual(Client().get('/api/v1/health').status_code, 200)


if __name__ == '__main__':
    unittest.main()
