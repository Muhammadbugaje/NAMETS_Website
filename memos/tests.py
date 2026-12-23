import base64
import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.utils import timezone

from accounts.models import Office, OfficeAssignment
from .models import Memo, MemoApproval, MemoAttachment, MemoRecipient

User = get_user_model()


def make_signature_data_url():
    import io
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (250, 90), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.line((18, 62, 68, 24, 122, 64, 180, 26, 232, 54),
              fill=(15, 50, 110), width=7, joint='curve')
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()


class MemoWorkflowTests(TestCase):
    def setUp(self):
        self.wakeel_office = Office.objects.create(name='Wakeel')
        self.sg_office = Office.objects.create(name='Secretary General')
        self.sender = User.objects.create_user(
            email='memo-sender@example.com', password='pw123456',
            first_name='Sadiq', last_name='Abubakar', kind='exco')
        self.wakeel = User.objects.create_user(
            email='memo-wakeel@example.com', password='pw123456',
            first_name='Yusuf', last_name='Bello', kind='exco')
        self.sg = User.objects.create_user(
            email='memo-sg@example.com', password='pw123456',
            first_name='Maryam', last_name='Sani', kind='exco')
        self.recipient = User.objects.create_user(
            email='memo-recipient@example.com', password='pw123456',
            first_name='Halima', last_name='Musa', kind='exco')
        self.admin = User.objects.create_user(
            email='memo-admin@example.com', password='pw123456',
            first_name='Aisha', last_name='Admin', is_staff=True)
        self.learner = User.objects.create_user(
            email='memo-learner@example.com', password='pw123456',
            first_name='Musa', last_name='Learner', kind='student')
        OfficeAssignment.objects.create(user=self.wakeel, office=self.wakeel_office)
        OfficeAssignment.objects.create(user=self.sg, office=self.sg_office)

    def _client(self, user):
        cl = Client()
        cl.force_login(user)
        return cl

    def _create(self, user, payload):
        cl = self._client(user)
        return cl.post('/api/v1/memos', data=json.dumps(payload),
                       content_type='application/json')

    def _act(self, user, memo_id, decision, note='', role=None):
        cl = self._client(user)
        body = {'decision': decision, 'note': note}
        if role:
            body['role'] = role
        return cl.post(f'/api/v1/memos/{memo_id}/decision',
                       data=json.dumps(body), content_type='application/json')

    def _give_signature(self, user):
        cl = self._client(user)
        r = cl.post('/api/v1/profile/signature/draw', data=json.dumps({
            'data_url': make_signature_data_url(), 'ink': 'navy',
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        r = cl.post('/api/v1/profile/signature/accept', data='{}',
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)

    def _internal_payload(self, **overrides):
        payload = {
            'kind': 'internal',
            'subject': 'Monthly Exco meeting',
            'body': 'Assalamu alaikum,\n\nThe monthly meeting holds on Friday.',
            'priority': 'high',
            'visibility': 'selected',
            'target_user_ids': [self.recipient.pk],
            'requires_acknowledgment': True,
        }
        payload.update(overrides)
        return payload

    def _external_payload(self, **overrides):
        payload = {
            'kind': 'external',
            'subject': 'Request for collaboration',
            'body': 'Dear Registrar,\n\nWe write to request a joint programme.',
            'priority': 'urgent',
            'external_recipients': [{
                'organisation': 'Ahmadu Bello University',
                'name': 'The Registrar',
                'email': 'registrar@example.com',
                'address': 'Main Campus, Zaria',
            }],
        }
        payload.update(overrides)
        return payload

    def _submit(self, user, memo_id):
        return self._client(user).post(
            f'/api/v1/memos/{memo_id}/submit', data='{}',
            content_type='application/json')

    def test_internal_memo_submit_signoff_inbox_ack_and_exports(self):
        r = self._create(self.sender, self._internal_payload())
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        year = timezone.localdate().year
        self.assertRegex(memo['reference'], rf'^MEMO-{year}-\d{{5}}$')
        self.assertEqual(memo['reference'], f'MEMO-{year}-00001')
        self.assertEqual(memo['status'], 'draft')
        self.assertEqual(memo['audience_label'], 'Halima Musa')
        self.assertEqual(memo['required_roles'], ['secretary_general'])
        self.assertTrue(memo['can_submit'])
        mid = memo['id']

        # Drafts are private to the sender and admins.
        rc = self._client(self.recipient)
        self.assertEqual(rc.get(f'/api/v1/memos/{mid}').status_code, 403)
        self.assertEqual(self._client(self.admin).get(
            f'/api/v1/memos/{mid}').status_code, 200)

        r = self._submit(self.sender, mid)
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        self.assertEqual(memo['status'], 'awaiting')
        self.assertIsNotNone(memo['submitted_at'])
        self.assertIn('secretary_general', memo['approval_holders'])
        self.assertIsNone(
            memo['approval_status']['secretary_general']['decision'])
        # Addressed recipients still cannot read a memo that is not issued.
        self.assertEqual(rc.get(f'/api/v1/memos/{mid}').status_code, 403)

        # The Wakeel is not a required approver for an SG-sent? No — sender
        # is not SG, so this internal memo needs the Secretary General only.
        self.assertEqual(self._act(self.wakeel, mid, 'approve').status_code, 403)
        self.assertEqual(self._act(self.recipient, mid, 'approve').status_code, 403)

        # Internal approvals need no signature.
        r = self._act(self.sg, mid, 'approve', note='Approved for circulation')
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        self.assertEqual(memo['status'], 'published')
        self.assertIsNotNone(memo['published_at'])
        self.assertEqual(len(memo['approvals']), 1)
        row = Memo.objects.get(pk=mid)
        self.assertEqual(row.issue_snapshot['status'], 'published')
        self.assertEqual(row.issue_snapshot['watermark'], '')
        self.assertEqual(
            row.issue_snapshot['signatories'][0]['role'], 'secretary_general')
        self.assertTrue(MemoRecipient.objects.filter(
            memo=row, user=self.recipient).exists())

        # Inbox, read, acknowledge and archive.
        inbox = rc.get('/api/v1/memos', {'box': 'inbox'}).json()
        self.assertEqual(inbox['counts']['inbox_unread'], 1)
        self.assertEqual(inbox['results'][0]['id'], mid)
        self.assertTrue(inbox['results'][0]['can_acknowledge'])
        detail = rc.get(f'/api/v1/memos/{mid}').json()['memo']
        self.assertIn('monthly meeting', detail['body'].lower())
        self.assertTrue(detail['is_recipient'])
        r = rc.post(f'/api/v1/memos/{mid}/read', data='{}',
                    content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(
            rc.get('/api/v1/memos', {'box': 'inbox'}).json()['counts']['inbox_unread'], 0)
        r = rc.post(f'/api/v1/memos/{mid}/acknowledge', data='{}',
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIsNotNone(r.json()['memo']['recipient_state']['acknowledged_at'])
        self.assertFalse(r.json()['memo']['can_acknowledge'])
        r = rc.post(f'/api/v1/memos/{mid}/archive', data=json.dumps({'archived': True}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(
            rc.get('/api/v1/memos', {'box': 'inbox'}).json()['results'], [])
        archived = rc.get('/api/v1/memos', {'box': 'inbox', 'archived': '1'}).json()
        self.assertEqual([m['id'] for m in archived['results']], [mid])
        rc.post(f'/api/v1/memos/{mid}/archive', data=json.dumps({'archived': False}),
                content_type='application/json')

        # Exports are real PDF and DOCX files.
        pdf = rc.get(f'/api/v1/memos/{mid}/pdf')
        self.assertEqual(pdf.status_code, 200)
        self.assertEqual(pdf['Content-Type'], 'application/pdf')
        self.assertTrue(bytes(pdf.content).startswith(b'%PDF'))
        self.assertGreater(len(pdf.content), 3000)
        docx = self._client(self.sender).get(f'/api/v1/memos/{mid}/docx')
        self.assertEqual(docx.status_code, 200)
        self.assertIn('wordprocessingml', docx['Content-Type'])
        self.assertTrue(bytes(docx.content).startswith(b'PK'))
        doc_any = rc.get(f'/api/v1/memos/{mid}/document/docx')
        self.assertEqual(doc_any.status_code, 200)
        self.assertEqual(rc.get(f'/api/v1/memos/{mid}/document/txt').status_code, 400)

        # Outsiders and learners have no access.
        outsider = self._client(self.admin)
        self.assertEqual(outsider.get(f'/api/v1/memos/{mid}').status_code, 200)
        lc = self._client(self.learner)
        self.assertEqual(lc.get('/api/v1/memos').status_code, 403)
        self.assertEqual(lc.get(f'/api/v1/memos/{mid}').status_code, 403)

    def test_external_memo_requires_both_signatories_and_signatures(self):
        self._give_signature(self.wakeel)
        r = self._create(self.sender, self._external_payload())
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        mid = memo['id']
        self.assertEqual(memo['kind'], 'external')
        self.assertEqual(memo['required_roles'], ['wakeel', 'secretary_general'])
        self.assertIn('Ahmadu Bello University', memo['audience_label'])
        self.assertEqual(memo['external_recipients'][0]['organisation'],
                         'Ahmadu Bello University')

        self.assertEqual(self._submit(self.sender, mid).status_code, 200)

        # Secretary General has no signature: friendly error.
        r = self._act(self.sg, mid, 'approve')
        self.assertEqual(r.status_code, 400, r.content)
        self.assertEqual(r.json()['code'], 'signature_required')
        self.assertIn('Profile → Signature', r.json()['detail'])

        # Wakeel signs first (signature exists), still awaiting SG.
        r = self._act(self.wakeel, mid, 'approve', note='Recommended')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'awaiting')
        self.assertEqual(
            r.json()['memo']['approval_status']['wakeel']['decision'], 'approved')
        self.assertTrue(
            r.json()['memo']['approval_status']['wakeel']['has_signature'])

        # External memo is confidential: a random Exco member cannot view it.
        self.assertEqual(self._client(self.recipient).get(
            f'/api/v1/memos/{mid}').status_code, 403)

        self._give_signature(self.sg)
        r = self._act(self.sg, mid, 'approve', note='Approved for dispatch')
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        self.assertEqual(memo['status'], 'published')
        row = Memo.objects.get(pk=mid)
        self.assertEqual(MemoRecipient.objects.filter(memo=row).count(), 0)
        self.assertEqual(len(row.issue_snapshot['signatories']), 2)
        for sig in row.issue_snapshot['signatories']:
            self.assertTrue(sig['signature_png'])
            self.assertTrue(sig['signature_sha256'])
        self.assertEqual(
            row.issue_snapshot['recipients']['external'][0]['organisation'],
            'Ahmadu Bello University')
        approvals = list(row.approvals.filter(round=1).order_by('id'))
        self.assertEqual([a.role for a in approvals], ['wakeel', 'secretary_general'])
        self.assertTrue(all(a.signature_data and a.signature_sha256 for a in approvals))

        first_snap = dict(row.issue_snapshot)
        # Changing the signer's active signature later never alters the issued
        # memo snapshot.
        self._give_signature(self.wakeel)
        row.refresh_from_db()
        self.assertEqual(row.issue_snapshot, first_snap)
        pdf = self._client(self.sender).get(f'/api/v1/memos/{mid}/pdf')
        self.assertEqual(pdf.status_code, 200)
        self.assertTrue(bytes(pdf.content).startswith(b'%PDF'))
        docx = self._client(self.sender).get(f'/api/v1/memos/{mid}/docx')
        self.assertEqual(docx.status_code, 200)
        self.assertTrue(bytes(docx.content).startswith(b'PK'))

    def test_internal_memo_from_secretary_general_needs_wakeel(self):
        r = self._create(self.sg, self._internal_payload(
            subject='From the Secretary General'))
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        mid = memo['id']
        self.assertEqual(memo['required_roles'], ['wakeel'])
        self.assertEqual(self._submit(self.sg, mid).status_code, 200)
        self.assertEqual(self._act(self.sg, mid, 'approve').status_code, 403)
        r = self._act(self.wakeel, mid, 'approve')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'published')
        self.assertEqual(
            Memo.objects.get(pk=mid).issue_snapshot['signatories'][0]['role'],
            'wakeel')

    def test_return_resubmit_starts_new_approval_round(self):
        self._give_signature(self.wakeel)
        self._give_signature(self.sg)
        r = self._create(self.sender, self._external_payload())
        mid = r.json()['memo']['id']
        self.assertEqual(self._submit(self.sender, mid).status_code, 200)
        self.assertEqual(self._act(self.wakeel, mid, 'approve').status_code, 200)
        r = self._act(self.sg, mid, 'return', note='Correct the date')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'returned')
        self.assertIsNotNone(r.json()['memo']['returned_at'])

        rc = self._client(self.sender)
        detail = rc.get(f'/api/v1/memos/{mid}').json()['memo']
        self.assertTrue(detail['can_edit'])
        self.assertTrue(detail['can_submit'])
        r = rc.post(f'/api/v1/memos/{mid}', data=json.dumps({
            'subject': 'Request for collaboration (revised)',
            'body': 'Dear Registrar,\n\nThe corrected date is 12 March.',
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'returned')
        r = self._submit(self.sender, mid)
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        self.assertEqual(memo['status'], 'awaiting')
        self.assertEqual(memo['revision'], 2)
        self.assertEqual(memo['resubmitted_count'], 1)
        self.assertTrue(memo['can_edit'] is False)
        # Round 1 wakeel approval no longer counts.
        self.assertIsNone(memo['approval_status']['wakeel']['decision'])
        # Wakeel must approve again; one approval on revision 2 is not enough.
        r = self._act(self.wakeel, mid, 'approve')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'awaiting')
        r = self._act(self.sg, mid, 'approve')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'published')
        row = Memo.objects.get(pk=mid)
        self.assertEqual(row.approvals.filter(round=1).count(), 2)
        self.assertEqual(row.approvals.filter(round=2).count(), 2)
        self.assertEqual(row.issue_snapshot['revision'], 2)

    def test_reject_cancel_and_validation(self):
        r = self._create(self.sender, self._internal_payload())
        mid = r.json()['memo']['id']
        self.assertEqual(self._submit(self.sender, mid).status_code, 200)
        r = self._act(self.sg, mid, 'reject', note='Not appropriate')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'rejected')
        # Rejected is terminal; cannot resubmit, edit or cancel.
        self.assertEqual(self._submit(self.sender, mid).status_code, 409)
        self.assertEqual(self._client(self.sender).post(
            f'/api/v1/memos/{mid}', data=json.dumps({'subject': 'x'}),
            content_type='application/json').status_code, 409)
        self.assertEqual(self._client(self.sender).post(
            f'/api/v1/memos/{mid}/cancel', data='{}',
            content_type='application/json').status_code, 409)

        # Cancel a draft; approvals then fail cleanly.
        r = self._create(self.sender, self._internal_payload(subject='Draft to cancel'))
        mid2 = r.json()['memo']['id']
        r = self._client(self.sender).post(
            f'/api/v1/memos/{mid2}/cancel', data='{}',
            content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'cancelled')
        self.assertEqual(self._submit(self.sender, mid2).status_code, 409)
        self.assertEqual(self._act(self.sg, mid2, 'approve').status_code, 409)

        # Validation errors.
        self.assertEqual(self._client(self.learner).post(
            '/api/v1/memos', data=json.dumps(self._internal_payload()),
            content_type='application/json').status_code, 403)
        r = self._create(self.sender, {'kind': 'internal', 'subject': '',
                                       'body': ''})
        self.assertEqual(r.status_code, 400)
        r = self._create(self.sender, {'kind': 'internal', 'subject': 'x',
                                       'body': 'y', 'priority': 'impossible'})
        self.assertEqual(r.status_code, 400)
        r = self._create(self.sender, self._internal_payload(
            subject='No recipients', visibility='selected', target_user_ids=[]))
        self.assertEqual(r.status_code, 200)
        mid3 = r.json()['memo']['id']
        r = self._submit(self.sender, mid3)
        self.assertEqual(r.status_code, 400)
        r = self._create(self.sender, self._external_payload(
            subject='No external org', external_recipients=[]))
        self.assertEqual(r.status_code, 200)
        mid4 = r.json()['memo']['id']
        self.assertEqual(self._submit(self.sender, mid4).status_code, 400)

        # Non-senders cannot edit, cancel or submit.
        self.assertEqual(self._client(self.recipient).post(
            f'/api/v1/memos/{mid3}', data=json.dumps({'subject': 'hijack'}),
            content_type='application/json').status_code, 403)
        self.assertEqual(self._client(self.recipient).post(
            f'/api/v1/memos/{mid3}/cancel', data='{}',
            content_type='application/json').status_code, 403)
        self.assertEqual(self._submit(self.recipient, mid3).status_code, 403)

    def test_all_exco_visibility_and_attachments(self):
        # Draft with an attachment.
        r = self._create(self.sender, self._internal_payload(
            subject='All Exco notice', visibility='all_exco',
            target_user_ids=[]))
        self.assertEqual(r.status_code, 200, r.content)
        mid = r.json()['memo']['id']
        sc = self._client(self.sender)
        file_bytes = b'%PDF-1.4 fake attachment body'
        r = sc.post(f'/api/v1/memos/{mid}/attachments', data=json.dumps({
            'filename': 'notice.pdf', 'content_type': 'application/pdf',
            'data': base64.b64encode(file_bytes).decode(),
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        att_id = r.json()['attachment']['id']
        self.assertEqual(r.json()['memo']['attachments'][0]['filename'], 'notice.pdf')
        r = self._client(self.recipient).get(
            f'/api/v1/memos/{mid}/attachments/{att_id}')
        self.assertEqual(r.status_code, 403)
        r = sc.get(f'/api/v1/memos/{mid}/attachments/{att_id}')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(bytes(r.content), file_bytes)
        # Bad attachment payloads.
        self.assertEqual(sc.post(f'/api/v1/memos/{mid}/attachments', data=json.dumps({
            'filename': 'bad.pdf', 'data': '!!!not-base64!!!',
        }), content_type='application/json').status_code, 400)
        self.assertEqual(sc.post(f'/api/v1/memos/{mid}/attachments', data=json.dumps({
            'filename': 'empty.pdf', 'data': '',
        }), content_type='application/json').status_code, 400)

        self.assertEqual(self._submit(self.sender, mid).status_code, 200)
        self.assertEqual(self._act(self.sg, mid, 'approve').status_code, 200)
        # Published all_exco memo is visible to every Exco member.
        r = self._client(self.recipient).get(f'/api/v1/memos/{mid}')
        self.assertEqual(r.status_code, 200)
        memo = r.json()['memo']
        self.assertEqual(memo['audience_label'], 'All Exco members')
        self.assertEqual(memo['attachments'][0]['filename'], 'notice.pdf')
        self.assertTrue(memo['is_recipient'])
        r = self._client(self.recipient).get(
            f'/api/v1/memos/{mid}/attachments/{att_id}')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(bytes(r.content), file_bytes)
        # Issued snapshot keeps the attachment metadata.
        self.assertEqual(
            Memo.objects.get(pk=mid).issue_snapshot['attachments'][0]['filename'],
            'notice.pdf')
        # Learner is still excluded.
        self.assertEqual(self._client(self.learner).get(
            f'/api/v1/memos/{mid}').status_code, 403)

    def test_reference_allocation_listing_and_meta(self):
        r1 = self._create(self.sender, self._internal_payload(subject='First memo'))
        r2 = self._create(self.sender, self._internal_payload(subject='Second memo'))
        ref1 = r1.json()['memo']['reference']
        ref2 = r2.json()['memo']['reference']
        self.assertNotEqual(ref1, ref2)
        self.assertTrue(ref1.endswith('00001'))
        self.assertTrue(ref2.endswith('00002'))
        self.assertEqual(Memo.objects.filter(reference=ref1).count(), 1)
        sc = self._client(self.sender)
        listing = sc.get('/api/v1/memos', {'box': 'sent'}).json()
        self.assertEqual(len(listing['results']), 2)
        filtered = sc.get('/api/v1/memos', {'box': 'sent', 'q': 'Second'}).json()
        self.assertEqual([m['subject'] for m in filtered['results']], ['Second memo'])
        meta = sc.get('/api/v1/memos/meta').json()
        self.assertEqual(meta['counts']['drafts'], 2)
        self.assertIn('wakeel', meta['signatories'])
        options = sc.get('/api/v1/memos/recipients', {'q': 'Halima'}).json()
        self.assertTrue(any(u['email'] == 'memo-recipient@example.com'
                            for u in options['results']))
        # Draft watermark context: PDF for an unissued memo still renders with
        # a warning banner.
        pdf = sc.get(f'/api/v1/memos/{r1.json()["memo"]["id"]}/pdf')
        self.assertEqual(pdf.status_code, 200)
        self.assertTrue(bytes(pdf.content).startswith(b'%PDF'))
        self.assertGreater(len(pdf.content), 2000)
        docx = sc.get(f'/api/v1/memos/{r1.json()["memo"]["id"]}/docx')
        self.assertEqual(docx.status_code, 200)
        self.assertTrue(bytes(docx.content).startswith(b'PK'))

    def test_atomic_memo_save_submit_attachments_and_idempotent_retry(self):
        import base64 as b64
        pdf = b'%PDF-1.4 atomic compose attachment'
        payload = self._internal_payload(
            client_id='compose-atomic-001',
            submit=True,
            attachments=[
                {'filename': 'brief.pdf', 'content_type': 'application/pdf',
                 'data': 'data:application/pdf;base64,' + b64.b64encode(pdf).decode()},
                # Duplicate filenames inside the same request are ignored.
                {'filename': 'brief.pdf', 'content_type': 'application/pdf',
                 'data': 'data:application/pdf;base64,' + b64.b64encode(pdf).decode()},
            ])
        r = self._create(self.sender, payload)
        self.assertEqual(r.status_code, 200, r.content)
        body = r.json()
        self.assertTrue(body['created'])
        memo = body['memo']
        self.assertEqual(memo['status'], 'awaiting')
        self.assertEqual(memo['client_id'], 'compose-atomic-001')
        self.assertEqual([a['filename'] for a in memo['attachments']], ['brief.pdf'])
        mid = memo['id']
        self.assertEqual(Memo.objects.filter(sender=self.sender).count(), 1)

        # A retried request (lost response) returns the same memo; no duplicate
        # memo, no duplicate attachment, and it does not re-submit.
        r = self._create(self.sender, payload)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertFalse(r.json()['created'])
        self.assertEqual(r.json()['memo']['id'], mid)
        self.assertEqual(r.json()['memo']['status'], 'awaiting')
        self.assertEqual(Memo.objects.filter(sender=self.sender).count(), 1)
        self.assertEqual(MemoAttachment.objects.filter(memo_id=mid).count(), 1)

        # Returned memos can be edited + re-attached + resubmitted in one go.
        r = self._act(self.sg, mid, 'return', note='Add the appendix too')
        self.assertEqual(r.status_code, 200, r.content)
        revised = self._internal_payload(
            subject='Monthly Exco meeting (revised)',
            body='Updated body with appendix.', submit=True,
            attachments=[{'filename': 'appendix.txt', 'content_type': 'text/plain',
                          'data': b64.b64encode(b'appendix').decode()}])
        r = self._client(self.sender).post(
            f'/api/v1/memos/{mid}', data=json.dumps(revised),
            content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        memo = r.json()['memo']
        self.assertEqual(memo['status'], 'awaiting')
        self.assertEqual(memo['revision'], 2)
        self.assertEqual([a['filename'] for a in memo['attachments']],
                         ['brief.pdf', 'appendix.txt'])
        # Retrying the same returned-memo save & submit is a no-op.
        r = self._client(self.sender).post(
            f'/api/v1/memos/{mid}', data=json.dumps(revised),
            content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['revision'], 2)
        self.assertEqual(MemoAttachment.objects.filter(memo_id=mid).count(), 2)
        r = self._act(self.sg, mid, 'approve')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'published')

    def test_vacant_signatory_office_admin_fallback_is_scoped(self):
        # With the Secretary General office occupied, a staff admin who holds
        # no office cannot approve.
        r = self._create(self.sender, self._internal_payload(subject='Occupied office'))
        mid = r.json()['memo']['id']
        self.assertEqual(self._submit(self.sender, mid).status_code, 200)
        self.assertEqual(self._act(self.admin, mid, 'approve').status_code, 403)
        self.assertEqual(self._act(self.sg, mid, 'approve').status_code, 200)

        # Now vacate the Secretary General office: fallback admins may cover it.
        OfficeAssignment.objects.filter(office=self.sg_office).delete()
        self.sender._memo_roles_cache = None
        r = self._create(self.sender, self._internal_payload(subject='Vacant SG office'))
        self.assertEqual(r.status_code, 200, r.content)
        mid = r.json()['memo']['id']
        self.assertEqual(self._submit(self.sender, mid).status_code, 200)
        detail = self._client(self.admin).get(f'/api/v1/memos/{mid}').json()['memo']
        self.assertEqual(detail['my_roles'], ['secretary_general'])
        self.assertTrue(detail['can_approve'])
        approvals = self._client(self.admin).get('/api/v1/memos', {'box': 'approvals'}).json()
        self.assertIn(mid, [m['id'] for m in approvals['results']])
        r = self._act(self.admin, mid, 'approve')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['memo']['status'], 'published')
        approval = MemoApproval.objects.get(memo_id=mid, role='secretary_general')
        self.assertEqual(approval.approver_id, self.admin.pk)

        # Vacant external offices still require an active profile signature for
        # external sign-off, and the admin must choose which office they act as.
        OfficeAssignment.objects.filter(office=self.wakeel_office).delete()
        r = self._create(self.sender, self._external_payload(subject='Vacant external'))
        mid = r.json()['memo']['id']
        self.assertEqual(self._submit(self.sender, mid).status_code, 200)
        r = self._act(self.admin, mid, 'approve', role='wakeel')
        self.assertEqual(r.status_code, 400, r.content)
        self.assertEqual(r.json()['code'], 'signature_required')
        self._give_signature(self.admin)
        r = self._act(self.admin, mid, 'approve')
        self.assertEqual(r.status_code, 400, r.content)
        self.assertEqual(r.json()['code'], 'role_required')
        self.assertEqual(self._act(self.admin, mid, 'approve', role='wakeel').status_code, 200)
        self.assertEqual(self._act(self.admin, mid, 'approve', role='secretary_general').status_code, 200)
        self.assertEqual(Memo.objects.get(pk=mid).status, Memo.STATUS_PUBLISHED)
