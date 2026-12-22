import json
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase
from django.utils import timezone

from accounts.models import Office, OfficeAssignment
from communications.models import MosqueInfo, MosquePhoto

User = get_user_model()

PNG_BYTES = b'\x89PNG\r\n\x1a\n' + b'\x00' * 128


class MemoPolicyAdminTests(TestCase):
    def setUp(self):
        cache.clear()
        self.office_a = Office.objects.create(name='Office A', rank=8)
        self.office_b = Office.objects.create(name='Office B', rank=3)
        self.office_c = Office.objects.create(name='Office C', rank=1)
        self.admin = User.objects.create_user(
            email='policy-admin@example.com', password='pw123456',
            first_name='Aisha', last_name='Admin', is_staff=True)
        self.sender = User.objects.create_user(
            email='policy-sender@example.com', password='pw123456',
            first_name='Sadiq', last_name='Bello', kind='exco')
        self.target_b = User.objects.create_user(
            email='target-b@example.com', password='pw123456',
            first_name='Halima', last_name='Musa', kind='exco')
        self.target_c = User.objects.create_user(
            email='target-c@example.com', password='pw123456',
            first_name='Yusuf', last_name='Ibrahim', kind='exco')
        OfficeAssignment.objects.create(user=self.sender, office=self.office_a)
        OfficeAssignment.objects.create(user=self.target_b, office=self.office_b)
        OfficeAssignment.objects.create(user=self.target_c, office=self.office_c)

    def _client(self, user):
        cl = Client()
        cl.force_login(user)
        return cl

    def _post(self, client, url, payload):
        return client.post(url, data=json.dumps(payload),
                           content_type='application/json')

    def _external(self, **extra):
        payload = {
            'kind': 'external', 'subject': 'Partnership request',
            'body': 'We write to request a partnership.',
            'priority': 'normal',
            'external_recipients': [{
                'organisation': 'Ahmadu Bello University',
                'name': 'The Registrar', 'email': 'registrar@example.com',
            }],
        }
        payload.update(extra)
        return payload

    def _internal(self, targets):
        return {
            'kind': 'internal', 'subject': 'Internal notice',
            'body': 'Please note the schedule.', 'priority': 'normal',
            'visibility': 'selected', 'target_user_ids': targets,
        }

    def test_policy_controls_external_sending_and_meta_permissions(self):
        admin = self._client(self.admin)
        sender = self._client(self.sender)
        self.assertEqual(sender.get('/api/v1/admin/memo-policy').status_code, 403)

        meta = sender.get('/api/v1/memos/meta').json()
        self.assertTrue(meta['permissions']['can_send_internal'])
        self.assertTrue(meta['permissions']['can_send_external'])
        r = self._post(sender, '/api/v1/memos', self._external())
        self.assertEqual(r.status_code, 200, r.content)

        r = self._post(admin, '/api/v1/admin/memo-policy', {
            'allow_exco_external': False, 'allow_office_external': False,
            'allow_exco_internal': True, 'allow_office_internal': True,
        })
        self.assertEqual(r.status_code, 200, r.content)
        self.assertFalse(r.json()['policy']['allow_exco_external'])
        self.assertFalse(r.json()['policy']['allow_office_external'])

        meta = sender.get('/api/v1/memos/meta').json()
        self.assertTrue(meta['permissions']['can_send_internal'])
        self.assertFalse(meta['permissions']['can_send_external'])
        self.assertIn('not permitted', meta['permissions']['external_reason'].lower())
        r = self._post(sender, '/api/v1/memos', self._external())
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()['code'], 'kind_forbidden')

    def test_rank_office_route_rules_allow_only_matching_recipients(self):
        admin = self._client(self.admin)
        # Rank can be changed from the roles studio; admin roles exposes it.
        r = self._post(admin, '/api/v1/admin/roles/rank', {
            'office_id': self.office_a.pk, 'rank': 12})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['office']['rank'], 12)
        roles = admin.get('/api/v1/admin/roles').json()
        row = next(o for o in roles['offices'] if o['id'] == self.office_a.pk)
        self.assertEqual(row['rank'], 12)
        self.office_a.refresh_from_db()
        self.assertEqual(self.office_a.rank, 12)

        self.assertEqual(self._post(self._client(self.sender),
                                    '/api/v1/admin/roles/rank',
                                    {'office_id': self.office_a.pk, 'rank': 1}).status_code, 403)

        # Scope internal memos from Office A to Office B only.
        r = self._post(admin, '/api/v1/admin/memo-rules', {
            'label': 'Office A may memo Office B only',
            'kind': 'internal',
            'sender_office': self.office_a.pk,
            'sender_min_rank': 0,
            'recipient_office': self.office_b.pk,
            'recipient_min_rank': 0,
            'allow': True, 'is_active': True, 'priority': 5,
        })
        self.assertEqual(r.status_code, 200, r.content)
        rule = r.json()['rule']
        self.assertTrue(rule['is_blanket'] is False)
        self.assertEqual(rule['recipient_office_name'], 'Office B')

        sender = self._client(self.sender)
        r = self._post(sender, '/api/v1/memos', self._internal([self.target_b.pk]))
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        self.assertEqual(memo['status'], 'draft')

        r = self._post(sender, '/api/v1/memos', self._internal([self.target_c.pk]))
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()['code'], 'recipient_forbidden')

        # Recipient picker only offers allowed Exco members.
        options = sender.get('/api/v1/memos/recipients?kind=internal').json()['results']
        ids = [o['id'] for o in options]
        self.assertIn(self.target_b.pk, ids)
        self.assertNotIn(self.target_c.pk, ids)

        # A blanket deny for external memos overrides the default allow.
        r = self._post(admin, '/api/v1/admin/memo-rules', {
            'label': 'Office A external pause', 'kind': 'external',
            'sender_office': self.office_a.pk, 'allow': False, 'priority': 1,
            'is_active': True,
        })
        self.assertEqual(r.status_code, 200, r.content)
        deny_rule = r.json()['rule']
        r = self._post(sender, '/api/v1/memos', self._external())
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()['code'], 'kind_forbidden')
        self.assertIn('Office A external pause', r.json()['detail'])

        # Deleting the deny rule restores external sending.
        r = self._post(admin, f'/api/v1/admin/memo-rules/{deny_rule["id"]}/delete', {})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(len(r.json()['rules']), 1)
        r = self._post(sender, '/api/v1/memos', self._external())
        self.assertEqual(r.status_code, 200, r.content)

        # Invalid rule payloads are rejected, and non-admins cannot edit rules.
        self.assertEqual(self._post(admin, '/api/v1/admin/memo-rules', {
            'label': '', 'kind': 'internal'}).status_code, 400)
        self.assertEqual(self._post(admin, '/api/v1/admin/memo-rules', {
            'label': 'Bad kind', 'kind': 'carrier-pigeon'}).status_code, 400)
        self.assertEqual(self._post(sender, '/api/v1/admin/memo-rules', {
            'label': 'Nope', 'kind': 'internal'}).status_code, 403)

    def test_rank_condition_blocks_lower_rank_senders(self):
        admin = self._client(self.admin)
        r = self._post(admin, '/api/v1/admin/memo-rules', {
            'label': 'Only senior office A may memo B',
            'kind': 'internal', 'sender_office': self.office_a.pk,
            'sender_min_rank': 20, 'recipient_office': self.office_b.pk,
            'allow': True, 'is_active': True})
        self.assertEqual(r.status_code, 200, r.content)
        sender = self._client(self.sender)
        # Office A rank is 8, below the rule's 20, so the rule does not match.
        r = self._post(sender, '/api/v1/memos', self._internal([self.target_b.pk]))
        self.assertEqual(r.status_code, 200, r.content)


class MosqueAdminTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email='mosque-admin@example.com', password='pw123456',
            first_name='Aisha', last_name='Admin', is_staff=True)
        self.member = User.objects.create_user(
            email='mosque-member@example.com', password='pw123456',
            first_name='Musa', last_name='Member', kind='student')

    def _client(self, user):
        cl = Client()
        cl.force_login(user)
        return cl

    def _upload(self, client, *, kind='slide', caption='', order=0):
        upload = SimpleUploadedFile('mosque.png', PNG_BYTES, content_type='image/png')
        return client.post('/api/v1/admin/mosque/photos', {
            'image': upload, 'kind': kind, 'caption': caption, 'order': str(order),
        })

    def test_cover_slideshow_public_feed_and_admin_crud(self):
        member = self._client(self.member)
        admin = self._client(self.admin)
        self.assertEqual(member.get('/api/v1/admin/mosque').status_code, 403)
        self.assertEqual(self._upload(member).status_code, 403)

        r = admin.get('/api/v1/admin/mosque')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIn('info', r.json())

        r = self._upload(admin, kind='cover', caption='Main prayer hall')
        self.assertEqual(r.status_code, 200, r.content)
        cover = r.json()['photo']
        self.assertEqual(cover['kind'], 'cover')
        self.assertEqual(cover['caption'], 'Main prayer hall')
        self.assertEqual(cover['content_type'], 'image/png')

        r = self._upload(admin, kind='slide', caption='Exterior', order=2)
        self.assertEqual(r.status_code, 200, r.content)
        slide1 = r.json()['photo']
        r = self._upload(admin, kind='slide', caption='Library', order=1)
        slide2 = r.json()['photo']

        public = self._client(self.member).get('/api/v1/mosque')
        self.assertEqual(public.status_code, 200)
        data = public.json()
        self.assertEqual(data['cover_url'], cover['url'])
        self.assertTrue(data['has_custom_cover'])
        self.assertEqual([p['caption'] for p in data['photos']], ['Library', 'Exterior'])
        self.assertEqual(data['url'], '/mosque')

        home = self._client(self.member).get('/api/v1/home')
        self.assertEqual(home.status_code, 200)
        mosque = home.json()['mosque']
        self.assertEqual(mosque['cover_url'], cover['url'])
        self.assertEqual(len(mosque['photos']), 2)

        img = self._client(self.member).get(cover['url'])
        self.assertEqual(img.status_code, 200)
        self.assertEqual(img['Content-Type'], 'image/png')
        self.assertEqual(b''.join(img.streaming_content) if img.streaming else img.content,
                         PNG_BYTES)

        # Reorder, deactivate and caption update flow through the admin API.
        r = self._post_json(admin, f'/api/v1/admin/mosque/photos/{slide1["id"]}', {
            'caption': 'Exterior courtyard', 'order': 0, 'is_active': True})
        self.assertEqual(r.status_code, 200, r.content)
        data = self._client(self.member).get('/api/v1/mosque').json()
        self.assertEqual([p['caption'] for p in data['photos']],
                         ['Exterior courtyard', 'Library'])
        self.assertEqual(self._post_json(
            admin, f'/api/v1/admin/mosque/photos/{slide2["id"]}',
            {'is_active': False}).status_code, 200)
        data = self._client(self.member).get('/api/v1/mosque').json()
        self.assertEqual([p['caption'] for p in data['photos']], ['Exterior courtyard'])

        # A new cover replaces the active cover, and delete removes a photo.
        r = self._upload(admin, kind='cover', caption='New cover')
        new_cover = r.json()['photo']
        old = MosquePhoto.objects.get(pk=cover['id'])
        self.assertFalse(old.is_active)
        self.assertEqual(r.json()['cover']['id'], new_cover['id'])
        r = self._post_json(admin, f'/api/v1/admin/mosque/photos/{new_cover["id"]}/delete', {})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertFalse(MosquePhoto.objects.filter(pk=new_cover['id']).exists())

        # Info form saves to MosqueInfo and appears in the public payload.
        r = self._post_json(admin, '/api/v1/admin/mosque/info', {
            'location': 'Main Campus, Zaria', 'imam_name': 'Imam Umar',
            'description': 'The campus mosque.', 'contact_email': 'mosque@example.com',
            'contact_phone': '08000000000'})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['info']['imam_name'], 'Imam Umar')
        self.assertEqual(self._client(self.member).get('/api/v1/mosque').json()['imam_name'],
                         'Imam Umar')

        # Non-image upload is rejected.
        bad = SimpleUploadedFile('evil.svg', b'<svg onload=alert(1)></svg>',
                                 content_type='image/svg+xml')
        r = admin.post('/api/v1/admin/mosque/photos', {'image': bad, 'kind': 'slide'})
        self.assertEqual(r.status_code, 400)

    def _post_json(self, client, url, payload):
        return client.post(url, data=json.dumps(payload),
                           content_type='application/json')


class CertificateTemplateTests(TestCase):
    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_user(
            email='cert-admin@example.com', password='pw123456',
            first_name='Aisha', last_name='Admin', is_staff=True)

    def test_catalog_has_ten_valid_templates_and_saved_template_previews(self):
        from islamcenter import certificates as certs
        admin = Client()
        admin.force_login(self.admin)
        r = admin.get('/api/v1/admin/islam/certificate-design')
        self.assertEqual(r.status_code, 200, r.content)
        data = r.json()
        templates = data['templates']
        self.assertEqual(len(templates), len(certs.CERTIFICATE_TEMPLATES))
        self.assertGreaterEqual(len(templates), 22)
        ids = {t['id'] for t in templates}
        self.assertEqual(len(ids), len(templates))
        self.assertIn('midnight_gold', ids)
        self.assertIn('template', data['enums'])
        for template in templates:
            _cleaned, errors = certs.validate_design(template['design'])
            self.assertEqual(errors, {}, template['id'])

        chosen = next(t for t in templates if t['id'] == 'royal_navy')
        r = admin.post('/api/v1/admin/islam/certificate-design/save',
                       data=json.dumps({'config': chosen['design']}),
                       content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        saved = r.json()['design']
        self.assertEqual(saved['template'], 'royal_navy')
        self.assertEqual(saved['border_style'], 'guilloche')
        self.assertEqual(saved['accent_color'], '#1e3a5f')

        r = admin.post('/api/v1/admin/islam/certificate-design/preview',
                       data=json.dumps({'config': chosen['design']}),
                       content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content[:200])
        self.assertEqual(r['Content-Type'], 'application/pdf')
        self.assertTrue(r.content.startswith(b'%PDF'))

        r = admin.post('/api/v1/admin/islam/certificate-design/reset', data='{}',
                       content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['design']['template'], 'classic')
