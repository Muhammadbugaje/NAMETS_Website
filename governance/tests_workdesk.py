import csv
import io
import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.utils import timezone

from accounts.models import Office, OfficeAssignment
from namets_notifications.models import Notification
from .models import AuditLog, Task

User = get_user_model()


class WorkDeskApiTests(TestCase):
    def setUp(self):
        self.sg_office = Office.objects.create(name='Secretary General')
        self.pro_office = Office.objects.create(name='PRO')
        self.manager = User.objects.create_user(
            email='manager@example.com', password='pw123456',
            first_name='Maryam', last_name='Sani', kind='exco')
        self.member = User.objects.create_user(
            email='member@example.com', password='pw123456',
            first_name='Sadiq', last_name='Bello', kind='exco')
        self.office_member = User.objects.create_user(
            email='pro@example.com', password='pw123456',
            first_name='Halima', last_name='Musa', kind='student')
        self.student = User.objects.create_user(
            email='student@example.com', password='pw123456',
            first_name='Musa', last_name='Learner', kind='student')
        OfficeAssignment.objects.create(user=self.office_member, office=self.pro_office)

    def _client(self, user):
        cl = Client()
        cl.force_login(user)
        return cl

    def _post(self, client, url, payload):
        return client.post(url, data=json.dumps(payload),
                           content_type='application/json')

    def test_create_scoped_listing_and_progress_flow(self):
        m = self._client(self.manager)
        due = (timezone.now() + timedelta(days=3)).isoformat()
        r = self._post(m, '/api/v1/tasks', {
            'title': 'Prepare Shura briefing',
            'description': 'Summarise the agenda',
            'assigned_to': self.member.pk,
            'deadline': due,
            'priority': 'high',
            'category': 'meeting',
        })
        self.assertEqual(r.status_code, 200, r.content)
        task = r.json()['task']
        self.assertEqual(task['status'], 'pending')
        self.assertEqual(task['assignee_label'], 'Sadiq Bello')
        self.assertEqual(task['assigned_by']['id'], self.manager.pk)
        self.assertEqual(task['priority_label'], 'High')
        self.assertEqual(task['category_label'], 'Meeting / Shura')
        self.assertTrue(Notification.objects.filter(
            recipient=self.member, notification_type='task').exists())
        self.assertTrue(AuditLog.objects.filter(
            action='create', target_model='Task', target_id=task['id']).exists())

        # Assigned member sees it, another member also sees all tasks (exco),
        # while an unrelated student sees none.
        self.assertEqual(len(self._client(self.member).get('/api/v1/tasks').json()['results']), 1)
        s = self._client(self.student)
        self.assertEqual(s.get('/api/v1/tasks').json()['results'], [])
        self.assertEqual(s.get('/api/v1/tasks/meta').json()['can_manage'], False)

        # Assignee updates status and progress.
        c = self._client(self.member)
        r = self._post(c, f'/api/v1/tasks/{task["id"]}/status',
                       {'status': 'in_progress', 'progress': 40, 'note': 'Drafting'})
        self.assertEqual(r.status_code, 200, r.content)
        updated = r.json()['task']
        self.assertEqual(updated['status'], 'in_progress')
        self.assertEqual(updated['progress'], 40)
        r = self._post(c, f'/api/v1/tasks/{task["id"]}/status', {'status': 'completed'})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['task']['progress'], 100)
        self.assertIsNotNone(r.json()['task']['completed_at'])
        self.assertTrue(Task.objects.get(pk=task['id']).is_overdue is False)

        # Filters and overdue stats.
        self.assertEqual(len(m.get('/api/v1/tasks?status=completed').json()['results']), 1)
        self.assertEqual(m.get('/api/v1/tasks?status=pending').json()['results'], [])
        self.assertEqual(m.get('/api/v1/tasks?q=briefing').json()['count'], 1)
        self.assertEqual(m.get('/api/v1/tasks?category=finance').json()['count'], 0)

    def test_office_assignment_validation_and_proof_upload(self):
        m = self._client(self.manager)
        # Both person and office is rejected.
        r = self._post(m, '/api/v1/tasks', {
            'title': 'Bad', 'assigned_to': self.member.pk,
            'assigned_office': self.pro_office.pk})
        self.assertEqual(r.status_code, 400)
        # Neither is rejected.
        r = self._post(m, '/api/v1/tasks', {'title': 'Nobody'})
        self.assertEqual(r.status_code, 400)
        # Student cannot create.
        r = self._post(self._client(self.student), '/api/v1/tasks', {
            'title': 'Nope', 'assigned_to': self.member.pk})
        self.assertEqual(r.status_code, 403)

        # Office task is visible to office holders and can be completed by them.
        r = self._post(m, '/api/v1/tasks', {
            'title': 'Design flyer', 'assigned_office': self.pro_office.pk,
            'priority': 'urgent', 'category': 'content'})
        self.assertEqual(r.status_code, 200, r.content)
        task = r.json()['task']
        self.assertEqual(task['assigned_office']['name'], 'PRO')
        pro = self._client(self.office_member)
        self.assertEqual(len(pro.get('/api/v1/tasks').json()['results']), 1)
        proof = SimpleUploadedFile('proof.png', b'\x89PNG\r\n\x1a\n' + b'0' * 64,
                                   content_type='image/png')
        r = pro.post(f'/api/v1/tasks/{task["id"]}/proof',
                     {'proof': proof}, format='multipart')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()['task']['has_proof'])
        dl = m.get(f'/api/v1/tasks/{task["id"]}/proof')
        self.assertEqual(dl.status_code, 200)
        self.assertEqual(dl.content, b'\x89PNG\r\n\x1a\n' + b'0' * 64)
        self.assertEqual(self._client(self.student).get(
            f'/api/v1/tasks/{task["id"]}/proof').status_code, 403)

        # Delete guard: creator/manager can delete.
        self.assertEqual(pro.post(f'/api/v1/tasks/{task["id"]}/delete').status_code, 403)
        self.assertEqual(m.post(f'/api/v1/tasks/{task["id"]}/delete').status_code, 200)
        self.assertFalse(Task.objects.filter(pk=task['id']).exists())

    def test_edit_update_and_validation(self):
        m = self._client(self.manager)
        r = self._post(m, '/api/v1/tasks', {
            'title': 'First title', 'assigned_to': self.member.pk})
        tid = r.json()['task']['id']
        r = self._post(m, '/api/v1/tasks', {
            'id': tid, 'title': 'Updated title', 'assigned_to': self.member.pk,
            'priority': 'low', 'deadline': 'not-a-date'})
        self.assertEqual(r.status_code, 400)
        r = self._post(m, '/api/v1/tasks', {
            'id': tid, 'title': 'Updated title', 'assigned_to': self.member.pk,
            'priority': 'low', 'deadline': '2027-01-15'})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['task']['title'], 'Updated title')
        self.assertEqual(r.json()['task']['priority'], 'low')
        self.assertIn('2027-01-15', r.json()['task']['deadline'])
        self.assertEqual(m.get('/api/v1/tasks/meta').json()['stats']['total'], 1)
        self.assertEqual(len(m.get('/api/v1/tasks/people?q=member').json()['results']), 1)
        self.assertEqual(len(m.get('/api/v1/tasks/meta').json()['offices']), 2)

    def test_export_and_csv_import_preview_confirm(self):
        m = self._client(self.manager)
        self._post(m, '/api/v1/tasks', {
            'title': 'Existing task', 'assigned_to': self.member.pk})
        r = m.get('/api/v1/tasks/export')
        self.assertEqual(r.status_code, 200)
        self.assertIn('text/csv', r['Content-Type'])
        rows = list(csv.reader(io.StringIO(r.content.decode('utf-8-sig'))))
        self.assertEqual(rows[0][:3], ['id', 'title', 'description'])
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[1][1], 'Existing task')
        self.assertTrue(AuditLog.objects.filter(action='bulk_export').exists())

        csv_text = (
            'title,description,assigned_to_email,assigned_office,deadline,priority,category,status,progress\n'
            'Imported one,From CSV,member@example.com,,2027-02-01,high,meeting,pending,0\n'
            'Imported office,,,PRO,2027-02-03,low,content,pending,10\n'
            'Broken row,,unknown@example.com,,not-a-date,weird,,,\n'
        ).encode()
        up = SimpleUploadedFile('tasks.csv', csv_text, content_type='text/csv')
        r = m.post('/api/v1/tasks/import/preview', {'file': up}, format='multipart')
        self.assertEqual(r.status_code, 200, r.content)
        preview = r.json()['preview']
        self.assertEqual(preview['rows_total'], 3)
        self.assertEqual(preview['valid'], 2)
        self.assertEqual(preview['invalid'], 1)
        token = r.json()['token']

        r = self._post(m, '/api/v1/tasks/import/confirm', {'token': token, 'mode': 'skip'})
        self.assertEqual(r.status_code, 200, r.content)
        result = r.json()['result']
        self.assertEqual(result['inserted'], 2)
        self.assertEqual(result['failed'], 0)
        self.assertEqual(Task.objects.count(), 3)
        self.assertTrue(Task.objects.filter(title='Imported office',
                                            assigned_office=self.pro_office).exists())
        self.assertTrue(AuditLog.objects.filter(action='bulk_import').exists())

        # Re-using the token fails once the preview was consumed.
        self.assertEqual(self._post(m, '/api/v1/tasks/import/confirm', {
            'token': token, 'mode': 'skip'}).status_code, 404)

        # A non-manager cannot import.
        s = self._client(self.student)
        up2 = SimpleUploadedFile('tasks.csv', csv_text, content_type='text/csv')
        self.assertEqual(s.post('/api/v1/tasks/import/preview', {'file': up2},
                                format='multipart').status_code, 403)
        # Template endpoint returns the expected header row.
        tpl = m.get('/api/v1/tasks/import/template')
        self.assertEqual(tpl.status_code, 200)
        self.assertIn('assigned_to_email', tpl.content.decode('utf-8-sig'))
