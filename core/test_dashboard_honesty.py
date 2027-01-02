"""The dashboard must say what happened: no failure message for work that was
saved, and no success message for work that was not."""
import io
from datetime import timedelta
from unittest.mock import patch

import openpyxl
from django.contrib.messages import get_messages
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone

from academics.models import CompetitionResult
from accounts.models import User
from communications.models import Announcement
from community.models import Executive, ExecutiveYear, MembershipApplication, Skill
from core.cache_signals import delete_many, save_many
from core.models import EmailLog

AJAX = {'HTTP_X_REQUESTED_WITH': 'XMLHttpRequest', 'HTTP_ACCEPT': 'application/json'}


def sheet(*rows):
    book = openpyxl.Workbook()
    for row in rows:
        book.active.append(row)
    out = io.BytesIO()
    book.save(out)
    return SimpleUploadedFile('sheet.xlsx', out.getvalue())


class DashboardHonestyTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(email='honest@namets.test', password='StrongPass123!')
        self.client.force_login(self.admin)

    def said(self, response):
        return ' '.join(str(m) for m in get_messages(response.wsgi_request))

    def notice(self, **more):
        fields = dict(title='Notice', slug='notice', category='general', content='x', is_active=True,
                      publish_at=timezone.now() - timedelta(days=1))
        return Announcement.objects.create(**{**fields, **more})

    def test_state_can_be_read_back_after_a_lost_answer(self):
        row = self.notice()
        url = '/communications/admin/announcements/'
        self.assertIs(self.client.get(url, {'state': row.pk}, **AJAX).json()['is_active'], True)
        Announcement.objects.filter(pk=row.pk).update(is_active=False)
        self.assertIs(self.client.get(url, {'state': row.pk}, **AJAX).json()['is_active'], False)
        row.delete()
        self.assertEqual(self.client.get(url, {'state': 999999}, **AJAX).status_code, 200)

    def test_bulk_helpers_count_what_was_chosen(self):
        for name in ('a', 'b', 'c'):
            Skill.objects.create(name=name)
        self.assertEqual(save_many(Skill.objects.filter(name__in='ab'), is_active=False), 2)
        self.assertEqual(Skill.objects.filter(is_active=False).count(), 2)
        self.assertEqual(save_many(Skill.objects.none(), is_active=False), 0)
        self.assertEqual(delete_many(Skill.objects.filter(name__in='ab')), 2)
        self.assertEqual(Skill.objects.count(), 1)

    def test_changing_nothing_is_not_called_a_success(self):
        done = self.client.post('/community/admin/skills/', {'bulk_action': 'activate', 'selected_ids': ['999999']})
        self.assertIn('Nothing changed', self.said(done))

    def test_reading_a_page_never_changes_anything(self):
        other = User.objects.create_user(email='member@namets.test', password='StrongPass123!')
        self.assertEqual(self.client.get(f'/ict/users/{other.pk}/toggle-status/').status_code, 405)
        self.assertEqual(self.client.get(f'/ict/users/{other.pk}/resend-credentials/').status_code, 405)
        other.refresh_from_db()
        self.assertTrue(other.is_active)

    def test_password_is_kept_when_the_email_does_not_go_out(self):
        other = User.objects.create_user(email='member@namets.test', password='StrongPass123!')
        with patch('ict.views.send_templated_email', return_value=False):
            done = self.client.post(f'/ict/users/{other.pk}/resend-credentials/')
        other.refresh_from_db()
        self.assertTrue(other.check_password('StrongPass123!'))
        self.assertIn('did not go out', self.said(done))
        with patch('ict.views.send_templated_email', return_value=True):
            self.client.post(f'/ict/users/{other.pk}/resend-credentials/')
        other.refresh_from_db()
        self.assertFalse(other.check_password('StrongPass123!'))

    def test_failed_email_is_really_sent_again(self):
        kept = EmailLog.objects.create(recipient_email='a@b.test', subject='Hi', status='failed', body='<p>Hi</p>')
        bare = EmailLog.objects.create(recipient_email='c@d.test', subject='Old', status='failed')
        with patch('ict.views.send_mail', return_value=True) as send:
            self.client.post(f'/ict/email-logs/resend/{bare.pk}/')
            send.assert_not_called()
            self.client.post(f'/ict/email-logs/resend/{kept.pk}/')
            send.assert_called_once()
        self.assertFalse(EmailLog.objects.filter(pk=kept.pk).exists())
        self.assertTrue(EmailLog.objects.filter(pk=bare.pk).exists())

    @override_settings(BREVO_API_KEY='k')
    def test_each_recipient_gets_their_own_copy(self):
        from core.email_utils import _send_via_brevo
        with patch('core.email_utils.requests.post') as post:
            post.return_value.status_code = 201
            post.return_value.json.return_value = {}
            _send_via_brevo('S', ['a@b.test', 'c@d.test'], '<p>x</p>', 'x', 'general')
        sent = post.call_args.kwargs['json']
        self.assertNotIn('to', sent)
        self.assertEqual([v['to'] for v in sent['messageVersions']], [[{'email': 'a@b.test'}], [{'email': 'c@d.test'}]])

    def test_recording_a_nomination_does_not_crash_after_saving(self):
        page = self.client.get('/governance/nominations/create/')
        fields = {'nominated_name': 'Musa', 'reason': 'Kind', 'nominated_email': 'musa@b.test', 'nominated_phone': '08031234567'}
        for name, field in page.context['form'].fields.items():
            if field.required and name not in fields:
                choices = [c for c in getattr(field, 'choices', []) if c[0]]
                fields[name] = choices[0][0] if choices else 'Musa'
        done = self.client.post('/governance/nominations/create/', fields)
        self.assertEqual(done.status_code, 302, getattr(done, 'context', None) and done.context['form'].errors)
        self.assertIn('recorded', self.said(done))

    def test_an_application_can_be_edited_under_its_own_email(self):
        from community.forms import MembershipApplicationForm
        row = MembershipApplication(pk=7, email='own@b.test')
        row.save()
        form = MembershipApplicationForm(instance=row)
        form.cleaned_data = {'email': 'own@b.test'}
        self.assertEqual(form.clean_email(), 'own@b.test')

    def test_wrong_spreadsheet_is_explained(self):
        junk = SimpleUploadedFile('people.csv', b'name,email\nA,b@c.test\n')
        done = self.client.post('/academics/admin/competition/upload/', {'excel_file': junk})
        self.assertIn('not an Excel', self.said(done))
        junk.seek(0)
        done = self.client.post('/importers/exco/upload/', {'excel_file': junk})
        self.assertEqual(done.status_code, 302)
        self.assertIn('not an Excel', self.said(done))

    def test_skipped_spreadsheet_rows_are_named(self):
        book = sheet(['Event', 'Category', 'Position', 'Name', 'Department', 'Points', 'Year', 'Order'],
                     ['Quiz', '', 'first', 'Musa', '', 5, '2026', 1],
                     ['Quiz', '', 'second', 'Zainab', '', 'many', '2026', 2])
        done = self.client.post('/academics/admin/competition/upload/', {'excel_file': book})
        said = self.said(done)
        self.assertIn('1 result(s) imported', said)
        self.assertIn('Row 3', said)
        self.assertEqual(CompetitionResult.objects.count(), 1)

    def test_results_importer_without_an_exam_does_not_loop(self):
        self.assertRedirects(self.client.get('/importers/results/upload/'), '/academics/admin/evaluations/',
                             fetch_redirect_response=False)

    def test_refused_photo_keeps_the_person_out_of_a_crash(self):
        from cloudinary.exceptions import Error
        from django.test import RequestFactory
        from core.middleware import UploadErrorMiddleware
        guard = UploadErrorMiddleware(lambda r: None)
        with self.assertLogs('core.middleware', 'ERROR'):
            page = guard.process_exception(RequestFactory().post('/gallery/admin/create/'), Error('too big'))
        self.assertEqual(page.status_code, 502)
        self.assertIn(b'nothing was saved', page.content)
        self.assertIsNone(guard.process_exception(RequestFactory().post('/x/'), ValueError()))

    def test_archived_executive_can_be_restored(self):
        row = Executive.objects.create(name='Musa', role='PRO', year=ExecutiveYear.objects.create(year_label='2030/2031'))
        url = f'/api/v1/admin/community/executive/{row.pk}/delete'
        for query, active in (('', False), ('?restore=true', True)):
            self.assertEqual(self.client.post(url + query).status_code, 200)
            row.refresh_from_db()
            self.assertIs(row.is_active, active)

    def test_every_dashboard_tile_can_count(self):
        from business import widgets
        from core.dashboard_widgets import DashboardWidget
        tiles = [w for w in vars(widgets).values()
                 if isinstance(w, type) and issubclass(w, DashboardWidget) and w is not DashboardWidget]
        self.assertGreater(len(tiles), 5)
        for tile in tiles:
            tile().get_count()
