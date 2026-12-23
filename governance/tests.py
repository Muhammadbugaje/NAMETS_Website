import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from accounts.models import Office, OfficeAssignment
from .models import Task

User = get_user_model()


class TaskApiTests(TestCase):
    def setUp(self):
        self.office = Office.objects.create(name='ICT', rank=2)
        self.manager = User.objects.create_user(
            email='task-manager@example.com', password='pw123456',
            first_name='Kabir', last_name='Manager', kind='exco')
        self.assignee = User.objects.create_user(
            email='task-assignee@example.com', password='pw123456',
            first_name='Amina', last_name='Member', kind='student')
        OfficeAssignment.objects.create(user=self.assignee, office=self.office)

    def _post(self, user, payload, path='/api/v1/tasks'):
        cl = self.client
        cl.force_login(user)
        return cl.post(path, data=json.dumps(payload),
                       content_type='application/json')

    def test_task_create_client_id_retry_and_office_assignment(self):
        deadline = (timezone.now() + timedelta(days=3)).isoformat()
        payload = {
            'client_id': 'task-cid-001',
            'title': 'Prepare ICT report',
            'description': 'Draft and review the report.',
            'assigned_to': self.assignee.pk,
            'assigned_office': '',
            'deadline': deadline,
            'priority': 'high',
            'category': 'content',
            'status': 'pending',
            'progress': 10,
        }
        r = self._post(self.manager, payload)
        self.assertEqual(r.status_code, 200, r.content)
        body = r.json()
        self.assertTrue(body['created'])
        task = body['task']
        self.assertEqual(task['title'], 'Prepare ICT report')
        self.assertEqual(task['client_id'], 'task-cid-001')
        self.assertEqual(task['assigned_to']['id'], self.assignee.pk)
        self.assertEqual(task['priority'], 'high')
        tid = task['id']

        # Safe retry after a lost response returns the same task.
        r = self._post(self.manager, payload)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()['retried'])
        self.assertFalse(r.json()['created'])
        self.assertEqual(r.json()['task']['id'], tid)
        self.assertEqual(Task.objects.count(), 1)

        # A different client id creates a separate office-wide task.
        r = self._post(self.manager, {
            'client_id': 'task-cid-002',
            'title': 'Office inventory',
            'assigned_office': self.office.pk,
            'priority': 'urgent',
            'category': 'logistics',
            'status': 'in_progress',
            'progress': 35,
            'deadline': deadline[:10],
        })
        self.assertEqual(r.status_code, 200, r.content)
        office_task = r.json()['task']
        self.assertEqual(office_task['assigned_office']['id'], self.office.pk)
        self.assertIsNone(office_task['assigned_to'])
        self.assertEqual(Task.objects.count(), 2)

    def test_task_create_validation_and_permissions(self):
        r = self._post(self.manager, {
            'title': 'Bad assignment',
            'assigned_to': self.assignee.pk,
            'assigned_office': self.office.pk,
        })
        self.assertEqual(r.status_code, 400)
        self.assertIn('not both', r.json()['detail'].lower())
        r = self._post(self.manager, {'title': ''})
        self.assertEqual(r.status_code, 400)
        # Plain members (without an Exco role or office) cannot create tasks.
        plain = User.objects.create_user(
            email='task-plain@example.com', password='pw123456',
            first_name='Plain', last_name='Member', kind='student')
        r = self._post(plain, {'title': 'Self assigned'})
        self.assertEqual(r.status_code, 403)
