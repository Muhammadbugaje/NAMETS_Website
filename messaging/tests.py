import base64
import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

from namets_notifications.models import Notification
from .models import Conversation, Message, MessageAttachment

User = get_user_model()


class MessagingApiTests(TestCase):
    def setUp(self):
        self.alice = User.objects.create_user(
            email='alice@example.com', password='pw123456',
            first_name='Alice', last_name='Bello', kind='exco')
        self.bob = User.objects.create_user(
            email='bob@example.com', password='pw123456',
            first_name='Bob', last_name='Sani', kind='exco')
        self.carol = User.objects.create_user(
            email='carol@example.com', password='pw123456',
            first_name='Carol', last_name='Musa', kind='student')

    def _client(self, user):
        cl = Client()
        cl.force_login(user)
        return cl

    def _post(self, client, url, payload):
        return client.post(url, data=json.dumps(payload),
                           content_type='application/json')

    def test_direct_thread_send_unread_notification_and_attachment(self):
        a = self._client(self.alice)
        r = self._post(a, '/api/v1/messages/threads',
                       {'kind': 'direct', 'user_id': self.bob.pk})
        self.assertEqual(r.status_code, 200, r.content)
        data = r.json()
        self.assertTrue(data['created'])
        tid = data['thread']['id']
        self.assertEqual(data['thread']['title'], 'Bob Sani')

        b = self._client(self.bob)
        r = self._post(b, f'/api/v1/messages/threads/{tid}/messages', {
            'body': 'Assalamu alaikum Alice',
            'attachments': [{
                'filename': 'agenda.txt',
                'data_url': 'data:text/plain;base64,' +
                            base64.b64encode(b'Shura agenda').decode(),
            }],
        })
        self.assertEqual(r.status_code, 200, r.content)
        msg = r.json()['message']
        self.assertEqual(msg['sender']['id'], self.bob.pk)
        self.assertEqual(len(msg['attachments']), 1)
        att_id = msg['attachments'][0]['id']
        self.assertTrue(MessageAttachment.objects.filter(pk=att_id).exists())
        self.assertTrue(Notification.objects.filter(
            recipient=self.alice, notification_type='message').exists())

        # Alice sees one unread and the full message with attachment.
        self.assertEqual(a.get('/api/v1/messages/unread-count').json()['unread'], 1)
        listing = a.get('/api/v1/messages/threads').json()
        self.assertEqual(listing['unread'], 1)
        self.assertEqual(listing['results'][0]['title'], 'Bob Sani')
        detail = a.get(f'/api/v1/messages/threads/{tid}').json()
        self.assertEqual(len(detail['messages']), 1)
        self.assertEqual(detail['messages'][0]['body'], 'Assalamu alaikum Alice')
        self.assertEqual(a.get('/api/v1/messages/unread-count').json()['unread'], 0)

        # Download allowed for participant, denied for outsider.
        dl = a.get(f'/api/v1/messages/attachments/{att_id}')
        self.assertEqual(dl.status_code, 200)
        self.assertEqual(b''.join(dl.streaming_content) if dl.streaming else dl.content,
                         b'Shura agenda')
        c = self._client(self.carol)
        self.assertEqual(c.get(f'/api/v1/messages/attachments/{att_id}').status_code, 403)
        self.assertEqual(c.get(f'/api/v1/messages/threads/{tid}').status_code, 404)

    def test_group_thread_requires_participants_and_contacts_search(self):
        a = self._client(self.alice)
        r = self._post(a, '/api/v1/messages/threads', {
            'kind': 'group', 'subject': 'Media team',
            'participant_ids': [self.bob.pk, self.carol.pk],
        })
        self.assertEqual(r.status_code, 200, r.content)
        thread = r.json()['thread']
        self.assertEqual(thread['kind'], 'group')
        self.assertEqual(thread['subject'], 'Media team')
        self.assertEqual(len(thread['participants']), 3)
        self.assertTrue(Conversation.objects.filter(pk=thread['id']).exists())

        r = self._post(a, '/api/v1/messages/threads', {
            'kind': 'group', 'participant_ids': []})
        self.assertEqual(r.status_code, 400)
        r = self._post(a, '/api/v1/messages/threads', {
            'kind': 'direct', 'user_id': self.alice.pk})
        self.assertEqual(r.status_code, 400)

        contacts = a.get('/api/v1/messages/contacts?q=Bob').json()['results']
        self.assertEqual([c['id'] for c in contacts], [self.bob.pk])

    def test_authentication_required(self):
        anon = Client()
        self.assertEqual(anon.get('/api/v1/messages/threads').status_code, 401)
        self.assertEqual(anon.get('/api/v1/messages/unread-count').status_code, 401)
