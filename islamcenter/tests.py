import json
from datetime import date
from unittest import mock
from django.contrib.auth import get_user_model
from django.test import Client, TestCase

User = get_user_model()

from .hadith_text import hadith_parts
from .models import Hadith, HadithChapter, HadithCollection


class HadithTextSplitTests(TestCase):
    def test_quoted_matn_and_narrator(self):
        parts = hadith_parts(
            'حَدَّثَنَا الْحُمَيْدِيُّ، قَالَ حَدَّثَنَا سُفْيَانُ، قَالَ سَمِعْتُ عُمَرَ بْنَ الْخَطَّابِ يَقُولُ: '
            'سَمِعْتُ رَسُولَ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ يَقُولُ: " إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ "',
            'Narrated \'Umar bin Al-Khattab: I heard Allah\'s Messenger (ﷺ) saying, '
            '"The reward of deeds depends upon the intentions."')
        self.assertEqual(parts['matn_ar'], 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ')
        self.assertIn('حَدَّثَنَا الْحُمَيْدِيُّ', parts['isnad_ar'])
        self.assertEqual(parts['matn_en'], 'The reward of deeds depends upon the intentions.')
        self.assertEqual(parts['narrator'], 'Umar bin Al-Khattab')

    def test_no_quote_falls_back_to_whole_text(self):
        parts = hadith_parts('قال عبد الله بن عمر سمعت رسول الله يقول كذا', '')
        self.assertEqual(parts['matn_ar'], 'قال عبد الله بن عمر سمعت رسول الله يقول كذا')
        self.assertEqual(parts['isnad_ar'], '')


class HadithDetailNeighboursTests(TestCase):
    def setUp(self):
        self.c = Client()
        col = HadithCollection.objects.create(slug='test-col', name_en='Test Collection')
        ch = HadithChapter.objects.create(collection=col, number=1, title_en='Chap One', title_ar='باب')
        for n in (1, 3, 4):
            Hadith.objects.create(
                collection=col, chapter=ch, number_in_book=n,
                arabic=f'حَدَّثَنَا فُلَانٌ، عَنْ فُلَانٍ قَالَ: "حديث رقم {n} طويل بما يكفي للاقتباس هنا"',
                translation=f'Narrated Abu Test: "Translation number {n} with enough length."',
                is_publishable=True)

    def test_prev_next_skip_gaps(self):
        first = self.c.get('/api/v1/islam/hadith/collections/test-col/1').json()
        self.assertIsNone(first['prev_number'])
        self.assertEqual(first['next_number'], 3)
        self.assertIn('حديث رقم 1', first['matn_ar'])
        self.assertEqual(first['narrator'], 'Abu Test')
        self.assertEqual(first['chapter_number'], 1)

        third = self.c.get('/api/v1/islam/hadith/collections/test-col/3').json()
        self.assertEqual(third['prev_number'], 1)
        self.assertEqual(third['next_number'], 4)


class StudyHubPlacementExamTests(TestCase):
    """Guide §18: placement ladder + level exam certificate (idempotent)."""

    def setUp(self):
        self.c = Client()
        self.user = User.objects.create_user(email='learner@example.com', password='pw123456')
        from .models import IslamModule, IslamQuiz, IslamQuestion, IslamUnit
        module = IslamModule.objects.create(
            slug='study-level-1', title='Level 1: Foundations', kind='learning', order=1)
        IslamUnit.objects.create(
            module=module, slug='level-1-exam', title='Level 1 Exam',
            content_type='quiz', is_published=True, order=99)
        placement = IslamQuiz.objects.create(title='Study Hub Placement Test', is_published=True)
        IslamQuestion.objects.create(
            quiz=placement, text='Pick the right letter?',
            options=['A', 'B'], correct_index=1, difficulty='level3', order=0)
        exam = IslamQuiz.objects.create(
            module=module, title='Level 1 Exam — Foundations', pass_mark=80,
            is_assessed=True, is_published=True)
        for i in range(20):
            IslamQuestion.objects.create(
                quiz=exam, text=f'Exam Q{i + 1}?', options=['Right', 'Wrong'],
                correct_index=0, difficulty='easy', order=i)

    def test_placement_answer_ladder(self):
        self.c.force_login(self.user)
        q = self.c.get('/api/v1/islam/placement/questions?level=3').json()['question']
        r = self.c.post('/api/v1/islam/placement/answer', data=json.dumps(
            {'question_id': q['id'], 'answer': 1, 'level': 3}), content_type='application/json')
        self.assertTrue(r.json()['correct'])
        self.assertEqual(r.json()['next_level'], 4)
        r2 = self.c.post('/api/v1/islam/placement/answer', data=json.dumps(
            {'question_id': q['id'], 'answer': 0, 'level': 3}), content_type='application/json')
        self.assertFalse(r2.json()['correct'])
        self.assertEqual(r2.json()['next_level'], 2)

    def test_level_exam_pass_awards_certificate_once(self):
        self.c.force_login(self.user)
        answers = [0] * 18 + [1, 1]
        r = self.c.post('/api/v1/islam/studyhub/level-exam/1/submit',
                        data=json.dumps({'answers': answers}), content_type='application/json')
        data = r.json()
        self.assertEqual(r.status_code, 200, data)
        self.assertEqual(data['score'], 18)
        self.assertTrue(data['passed'])
        self.assertIsNotNone(data['certificate'])
        self.assertIn('NAMETS-L1-', data['certificate']['number'])
        # Second pass reuses the same certificate (no duplicates).
        r2 = self.c.post('/api/v1/islam/studyhub/level-exam/1/submit',
                         data=json.dumps({'answers': answers}), content_type='application/json')
        self.assertEqual(r2.json()['certificate']['id'], data['certificate']['id'])
        from .models import Certificate
        self.assertEqual(Certificate.objects.filter(user=self.user).count(), 1)

    def test_level_exam_fail_no_certificate(self):
        self.c.force_login(self.user)
        r = self.c.post('/api/v1/islam/studyhub/level-exam/1/submit',
                        data=json.dumps({'answers': [1] * 20}), content_type='application/json')
        self.assertFalse(r.json()['passed'])
        self.assertIsNone(r.json()['certificate'])


class LessonQuizGradingTests(TestCase):
    """Practice checks pass at 65% and grade in the order served to the SPA."""

    def setUp(self):
        self.c = Client()
        self.user = User.objects.create_user(email='quizzer@example.com', password='pw123456')
        from .models import IslamModule, IslamQuestion, IslamQuiz, IslamUnit
        self.module = IslamModule.objects.create(
            slug='quiz-level', title='Quiz Level', kind='learning', order=1)
        self.unit = IslamUnit.objects.create(
            module=self.module, slug='chapter-one', title='Chapter One',
            content_type='lesson', is_published=True, order=1)
        self.quiz = IslamQuiz.objects.create(
            unit=self.unit, title='Check: chapter one', pass_mark=80, is_published=True)
        for i, correct in enumerate([1, 2, 3, 0, 2]):
            IslamQuestion.objects.create(
                quiz=self.quiz, text=f'Question {i}?', options=['A', 'B', 'C', 'D'],
                correct_index=correct, order=i)
        self.c.force_login(self.user)

    def _questions(self):
        return list(self.quiz.questions.order_by('order', 'id'))

    def test_submit_grades_answers_in_served_order(self):
        served = list(reversed(self._questions()))
        body = {
            'answers': [q.correct_index for q in served],
            'question_ids': [q.pk for q in served],
        }
        r = self.c.post(f'/api/v1/islam/quiz/{self.quiz.pk}/submit',
                        data=json.dumps(body), content_type='application/json')
        data = r.json()
        self.assertEqual(r.status_code, 200, data)
        self.assertEqual(data['score'], 5)
        self.assertEqual(data['percentage'], 100.0)
        self.assertTrue(data['passed'])
        self.assertEqual(data['pass_mark'], 65)

    def test_practice_check_passes_at_65_percent(self):
        from .models import IslamQuestion
        self.quiz.questions.all().delete()
        for i in range(20):
            IslamQuestion.objects.create(
                quiz=self.quiz, text=f'Q{i}', options=['Right', 'Wrong'],
                correct_index=0, order=i)
        ids = [q.pk for q in self.quiz.questions.order_by('order', 'id')]
        answers = [0] * 13 + [1] * 7  # 13/20 = 65%
        r = self.c.post(f'/api/v1/islam/quiz/{self.quiz.pk}/submit',
                        data=json.dumps({'answers': answers, 'question_ids': ids}),
                        content_type='application/json')
        data = r.json()
        self.assertEqual(data['percentage'], 65.0)
        self.assertTrue(data['passed'])
        self.assertEqual(data['pass_mark'], 65)

    def test_level_exam_serves_full_bank_and_keeps_80_percent(self):
        from .models import IslamQuestion, IslamUnit
        exam_unit = IslamUnit.objects.create(
            module=self.module, slug='level-1-exam', title='Level 1 Exam',
            content_type='quiz', is_published=True, order=99)
        exam = self.quiz
        exam.unit = exam_unit
        exam.title = 'Level 1 Exam — Foundations'
        exam.pass_mark = 80
        exam.save(update_fields=['unit', 'title', 'pass_mark'])
        exam.questions.all().delete()
        for i in range(20):
            IslamQuestion.objects.create(
                quiz=exam, text=f'Exam Q{i}', options=['Right', 'Wrong'],
                correct_index=0, order=i)
        start = self.c.get('/api/v1/islam/quiz/start/quiz-level/level-1-exam').json()
        self.assertEqual(start['question_count'], 20)
        self.assertEqual(start['pass_mark'], 80)
        ids = start['question_ids']
        # 15/20 = 75% must not pass a level exam.
        r = self.c.post(f'/api/v1/islam/quiz/{exam.pk}/submit',
                        data=json.dumps({'answers': [0] * 15 + [1] * 5, 'question_ids': ids}),
                        content_type='application/json')
        self.assertFalse(r.json()['passed'])
        self.assertEqual(r.json()['pass_mark'], 80)
        # 16/20 = 80% passes.
        r2 = self.c.post(f'/api/v1/islam/quiz/{exam.pk}/submit',
                         data=json.dumps({'answers': [0] * 16 + [1] * 4, 'question_ids': ids}),
                         content_type='application/json')
        self.assertTrue(r2.json()['passed'])


class PlaybackPositionTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='qa-playback', email='qa-playback@namets.org', password='Correct-horse-9')
        self.c = Client()
        self.c.force_login(self.user)

    def test_round_trip_position(self):
        body = {
            'medium': 'study',
            'key': 'study-level-1/m01-what-is-islam',
            'position': {'chunk': 17, 'section': 'lesson-sec-2', 'seconds': 42.5},
        }
        r = self.c.post('/api/v1/islam/playback/position',
                        data=json.dumps(body), content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['saved'])
        got = self.c.get('/api/v1/islam/playback/position',
                         {'medium': 'study', 'key': body['key']}).json()
        self.assertEqual(got['position']['position']['chunk'], 17)
        self.assertEqual(got['position']['position']['section'], 'lesson-sec-2')

    def test_upsert_keeps_one_row(self):
        from .models import PlaybackPosition
        for chunk in (2, 9):
            self.c.post('/api/v1/islam/playback/position',
                        data=json.dumps({
                            'medium': 'hadith', 'key': 'bukhari:1',
                            'position': {'chunk': chunk},
                        }), content_type='application/json')
        self.assertEqual(PlaybackPosition.objects.filter(
            user=self.user, medium='hadith', key='bukhari:1').count(), 1)
        row = PlaybackPosition.objects.get(user=self.user, medium='hadith', key='bukhari:1')
        self.assertEqual(row.position['chunk'], 9)

    def test_rejects_unknown_medium(self):
        r = self.c.post('/api/v1/islam/playback/position',
                        data=json.dumps({'medium': 'nope', 'key': 'x', 'position': {}}),
                        content_type='application/json')
        self.assertEqual(r.json().get('error'), 'invalid_medium_or_key')

    def test_requires_auth(self):
        anon = Client()
        r = anon.get('/api/v1/islam/playback/position', {'medium': 'study', 'key': 'x'})
        self.assertIn(r.status_code, (401, 403))


class LessonPackRenderTests(TestCase):
    """Authored packs must render as clean lesson bodies."""

    def test_every_pack_renders_clean_markdown(self):
        from .lesson_packs import PACKS, render_body

        self.assertGreater(len(PACKS), 0)
        for title, pack in PACKS.items():
            body = render_body(1, title, pack)
            with self.subTest(title=title):
                # Escaped newlines inside authored strings must not reach
                # Markdown as visible backslash-n.
                self.assertNotIn('\\n', body)
                # These blocks are model fields rendered separately by the
                # reader; a second copy in the body would duplicate them.
                self.assertNotIn('## What you will be able to do', body)
                self.assertNotIn('## Key terms', body)
                self.assertIn('### Start here', body)

    def test_quiz_items_carry_section_and_six_items(self):
        from .lesson_packs import PACKS, quiz_items

        for title, pack in PACKS.items():
            with self.subTest(title=title):
                self.assertEqual(len(pack['quiz']), 6)
                items = quiz_items(title, pack)
                self.assertEqual(len(items), 6)
                self.assertTrue(all(item['section'] for item in items))


class SeedStudyHubLevelTests(TestCase):
    """The seeder can rebuild one level without touching the others."""

    def test_level_option_only_seeds_that_level(self):
        from io import StringIO
        from django.core.management import call_command
        from .models import IslamModule, IslamQuiz, IslamUnit

        call_command('seed_study_hub', level=2, stdout=StringIO())

        self.assertTrue(IslamModule.objects.filter(slug='study-level-2').exists())
        self.assertFalse(IslamModule.objects.filter(slug='study-level-1').exists())
        self.assertFalse(IslamModule.objects.filter(slug='study-level-3').exists())
        self.assertFalse(IslamQuiz.objects.filter(title__icontains='placement').exists())
        units = IslamUnit.objects.filter(
            module__slug='study-level-2', content_type=IslamUnit.TYPE_LESSON)
        self.assertEqual(units.count(), 35)
        authored = [u for u in units if u.objectives]
        self.assertGreater(len(authored), 0)

    def test_pack_difficulty_labels_fit_question_model(self):
        """Descriptive authored labels must not overflow difficulty (8 chars)."""
        from io import StringIO
        from django.core.management import call_command
        from .models import IslamQuestion

        call_command('seed_study_hub', level=3, stdout=StringIO())

        allowed = dict(IslamQuestion.DIFFICULTY_CHOICES)
        questions = IslamQuestion.objects.filter(
            quiz__module__slug='study-level-3')
        self.assertGreater(questions.count(), 0)
        for q in questions:
            self.assertLessEqual(len(q.difficulty), 8)
            self.assertIn(q.difficulty, allowed)


# ---------------------------------------------------------------------------
# Study Hub certificates — request, dual sign-off, PDF, design canvas
# ---------------------------------------------------------------------------
def make_signature_data_url():
    import base64
    import io
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (260, 90), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.line((20, 62, 72, 24, 126, 64, 184, 26, 236, 54),
              fill=(15, 50, 110), width=7, joint='curve')
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()


def make_signature_png_bytes():
    import base64
    return base64.b64decode(make_signature_data_url().split(',', 1)[1])


class CertificateWorkflowTests(TestCase):
    def setUp(self):
        from accounts.models import Office, OfficeAssignment
        from .models import IslamModule, IslamQuestion, IslamQuiz
        self.c = Client()
        self.learner = User.objects.create_user(
            email='cert-learner@example.com', password='pw123456',
            first_name='Amina', last_name='Bello Yusuf')
        self.other = User.objects.create_user(
            email='cert-other@example.com', password='pw123456',
            first_name='Other', last_name='Learner')
        self.wakeel = User.objects.create_user(
            email='cert-wakeel@example.com', password='pw123456',
            first_name='Yusuf', last_name='Bello', kind='exco')
        self.sg = User.objects.create_user(
            email='cert-sg@example.com', password='pw123456',
            first_name='Maryam', last_name='Sani', kind='exco')
        self.admin = User.objects.create_user(
            email='cert-admin@example.com', password='pw123456',
            is_staff=True)
        self.wakeel_office = Office.objects.create(name='Wakeel')
        self.sg_office = Office.objects.create(name='Secretary General')
        OfficeAssignment.objects.create(user=self.wakeel, office=self.wakeel_office)
        OfficeAssignment.objects.create(user=self.sg, office=self.sg_office)
        module = IslamModule.objects.create(
            slug='study-level-1', title='Level 1: Foundations',
            kind='learning', order=1)
        exam = IslamQuiz.objects.create(
            module=module, title='Level 1 Exam — Foundations', pass_mark=80,
            is_assessed=True, is_published=True)
        for i in range(20):
            IslamQuestion.objects.create(
                quiz=exam, text=f'Exam Q{i}', options=['Right', 'Wrong'],
                correct_index=0, difficulty='easy', order=i)

    def _pass_exam(self, answers=None):
        self.c.force_login(self.learner)
        r = self.c.post(
            '/api/v1/islam/studyhub/level-exam/1/submit',
            data=json.dumps({'answers': answers or [0] * 20}),
            content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        data = r.json()
        self.assertTrue(data['passed'])
        return data['certificate']

    def _give_signature(self, user):
        cl = Client()
        cl.force_login(user)
        r = cl.post(
            '/api/v1/profile/signature/draw',
            data=json.dumps({'data_url': make_signature_data_url(),
                             'ink': 'navy'}),
            content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        r = cl.post('/api/v1/profile/signature/accept',
                    data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)

    def _decide(self, user, cert_id, decision, role=None, note=''):
        cl = Client()
        cl.force_login(user)
        body = {'decision': decision, 'note': note}
        if role:
            body['role'] = role
        return cl.post(
            f'/api/v1/admin/islam/certificate/{cert_id}/decide',
            data=json.dumps(body), content_type='application/json')

    def test_full_request_dual_approval_and_download_flow(self):
        from .models import Certificate
        cert_info = self._pass_exam()
        self.assertEqual(cert_info['status'], 'pending')
        self.assertFalse(cert_info['requested'])
        cert = Certificate.objects.get(pk=cert_info['id'])
        self.assertEqual(cert.status, Certificate.STATUS_PENDING)
        self.assertIsNone(cert.requested_at)
        self.assertIsNone(cert.issued_at)
        self.assertIn('NAMETS-L1-', cert.number)

        # Learner eligibility panel exposes the level and can_request.
        self.c.force_login(self.learner)
        shelf = self.c.get('/api/v1/islam/certificates').json()
        level1 = next(x for x in shelf['levels'] if x['level'] == 1)
        self.assertTrue(level1['exam_passed'])
        self.assertTrue(level1['can_request'])
        self.assertFalse(level1['requested'])
        self.assertEqual(level1['certificate']['id'], cert.pk)
        self.assertIn('design', shelf)
        progress = self.c.get('/api/v1/islam/progress').json()
        self.assertEqual(progress['certificates'][0]['id'], cert.pk)

        # No download before request and approvals.
        r = self.c.get(f'/api/v1/islam/certificates/{cert.pk}/download')
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()['code'], 'not_ready')

        # Request is explicit and idempotent.
        r = self.c.post('/api/v1/islam/certificates/request',
                        data=json.dumps({'level': 1}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()['certificate']['requested'])
        r2 = self.c.post('/api/v1/islam/certificates/request',
                         data=json.dumps({'certificate_id': cert.pk}),
                         content_type='application/json')
        self.assertEqual(r2.status_code, 200, r2.content)
        cert.refresh_from_db()
        self.assertIsNotNone(cert.requested_at)
        self.assertEqual(cert.status, 'pending')

        # Acting before a signature is on file gives a friendly error.
        r = self._decide(self.wakeel, cert.pk, 'approve')
        self.assertEqual(r.status_code, 400, r.content)
        self.assertEqual(r.json()['code'], 'signature_required')
        self.assertIn('Profile → Signature', r.json()['detail'])

        self._give_signature(self.wakeel)
        self._give_signature(self.sg)

        # Staff admin who holds neither office cannot approve.
        r = self._decide(self.admin, cert.pk, 'approve')
        self.assertEqual(r.status_code, 403, r.content)

        # First sign-off keeps it pending.
        r = self._decide(self.wakeel, cert.pk, 'approve', note='Well done')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['status'], 'pending')
        approval = r.json()['certificate']['approvals']
        self.assertEqual(approval['wakeel']['decision'], 'approved')
        self.assertTrue(approval['wakeel']['has_signature'])
        self.assertIsNone(approval['secretary_general']['decision'])
        r = self.c.get(f'/api/v1/islam/certificates/{cert.pk}/download')
        self.assertEqual(r.status_code, 409)

        # Second sign-off issues and freezes the snapshot.
        r = self._decide(self.sg, cert.pk, 'approve')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['status'], 'approved')
        cert.refresh_from_db()
        self.assertEqual(cert.status, Certificate.STATUS_APPROVED)
        self.assertIsNotNone(cert.issued_at)
        self.assertIsNotNone(cert.approved_at)
        self.assertEqual(cert.approved_by_id, self.sg.pk)
        snap = cert.design_snapshot
        self.assertEqual(snap['learner']['name'], 'Amina Bello Yusuf')
        self.assertEqual(snap['level'], 1)
        for role in ('wakeel', 'secretary_general'):
            self.assertTrue(snap['signatories'][role]['signature_png'])
            self.assertTrue(snap['signatories'][role]['signature_sha256'])
        self.assertEqual(
            snap['signatories']['wakeel']['name'], 'Yusuf Bello')
        self.assertEqual(
            snap['signatories']['secretary_general']['name'], 'Maryam Sani')

        # Learner can now preview/download; the PDF is a real PDF.
        r = self.c.get(f'/api/v1/islam/certificates/{cert.pk}/preview')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r['Content-Type'], 'application/pdf')
        self.assertTrue(bytes(r.content).startswith(b'%PDF'))
        self.assertIn('inline', r['Content-Disposition'])
        r = self.c.get(f'/api/v1/islam/certificates/{cert.pk}/download')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(bytes(r.content).startswith(b'%PDF'))
        self.assertGreater(len(r.content), 3000)
        self.assertIn('attachment', r['Content-Disposition'])
        self.assertIn(cert.number, r['Content-Disposition'])
        self.assertEqual(r['Cache-Control'], 'private, no-store')

        # Another learner cannot access it.
        other = Client()
        other.force_login(self.other)
        self.assertEqual(other.get(
            f'/api/v1/islam/certificates/{cert.pk}').status_code, 404)
        self.assertEqual(other.get(
            f'/api/v1/islam/certificates/{cert.pk}/download').status_code, 404)

        # Admin queue exposes approvals, signatory readiness and filters.
        admin = Client()
        admin.force_login(self.admin)
        listing = admin.get('/api/v1/admin/islam/certificates',
                            {'status': 'approved', 'level': '1', 'q': 'Amina'}).json()
        self.assertEqual(listing['count'], 1)
        row = listing['results'][0]
        self.assertEqual(row['owner']['email'], 'cert-learner@example.com')
        self.assertEqual(row['approvals']['wakeel']['decision'], 'approved')
        self.assertEqual(row['approvals']['secretary_general']['decision'], 'approved')
        self.assertTrue(listing['signatory_status']['wakeel']['has_signature'])
        self.assertTrue(listing['signatory_status']['secretary_general']['has_signature'])
        self.assertTrue(listing['can_design'])
        detail = admin.get(f'/api/v1/admin/islam/certificate/{cert.pk}').json()
        self.assertEqual(detail['certificate']['status'], 'approved')
        preview = admin.get(f'/api/v1/admin/islam/certificate/{cert.pk}/preview')
        self.assertEqual(preview.status_code, 200)
        self.assertTrue(bytes(preview.content).startswith(b'%PDF'))
        download = admin.get(f'/api/v1/admin/islam/certificate/{cert.pk}/download')
        self.assertEqual(download.status_code, 200)

        # Editing the active design later never rewrites an issued certificate.
        old_design = dict(cert.design_snapshot['design'])
        r = admin.post('/api/v1/admin/islam/certificate-design/save',
                       data=json.dumps({'config': {
                           'title': 'A New Title',
                           'orientation': 'portrait',
                           'border_style': 'geometric',
                       }}), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        cert.refresh_from_db()
        self.assertEqual(cert.design_snapshot['design']['title'],
                         old_design['title'])
        self.assertEqual(cert.design_snapshot['design']['orientation'],
                         old_design['orientation'])
        self.assertEqual(self.c.get(
            f'/api/v1/islam/certificates/{cert.pk}/download').status_code, 200)

    def test_request_requires_passed_exam_and_approval_requires_request(self):
        self.c.force_login(self.learner)
        r = self.c.post('/api/v1/islam/certificates/request',
                        data=json.dumps({'level': 2}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()['code'], 'not_eligible')
        shelf = self.c.get('/api/v1/islam/certificates').json()
        level2 = next(x for x in shelf['levels'] if x['level'] == 2)
        self.assertFalse(level2['exam_passed'])
        self.assertFalse(level2['can_request'])

        # Passing the exam creates a pending certificate that is not in the
        # review queue until the learner explicitly requests it.
        cert = self._pass_exam()
        self._give_signature(self.wakeel)
        r = self._decide(self.wakeel, cert['id'], 'approve')
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()['code'], 'not_requested')

    def test_reject_close_and_revoke_flow(self):
        from django.utils import timezone
        from .models import Certificate, CertificateReview
        cert = self._pass_exam()
        self.c.force_login(self.learner)
        self.c.post('/api/v1/islam/certificates/request',
                    data=json.dumps({'level': 1}),
                    content_type='application/json')

        admin = Client()
        admin.force_login(self.admin)
        r = self._decide(self.admin, cert['id'], 'reject',
                         note='Incomplete details')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['status'], 'rejected')
        self.assertTrue(CertificateReview.objects.filter(
            certificate_id=cert['id'], decision='rejected').exists())
        self.assertEqual(self._decide(
            self.admin, cert['id'], 'approve').status_code, 409)
        r = self.c.post('/api/v1/islam/certificates/request',
                        data=json.dumps({'level': 1}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()['code'], 'closed')

        # A fresh pending certificate goes through both offices, then revoke.
        cert2 = Certificate.objects.create(
            user=self.learner, kind=Certificate.KIND_PATH,
            number='NAMETS-L2-REVOKE01', status=Certificate.STATUS_PENDING,
            score=88.0, requested_at=timezone.now(),
            metadata={'study_level': 2, 'label': 'Level 2 course completion'})
        self._give_signature(self.wakeel)
        self._give_signature(self.sg)
        self.assertEqual(self._decide(
            self.wakeel, cert2.pk, 'approve').status_code, 200)
        self.assertEqual(self._decide(
            self.sg, cert2.pk, 'approve').status_code, 200)
        cert2.refresh_from_db()
        self.assertEqual(cert2.status, 'approved')
        # Admin can revoke an issued certificate.
        r = self._decide(self.admin, cert2.pk, 'revoke', note='Issued in error')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['status'], 'revoked')
        self.assertEqual(self.c.get(
            f'/api/v1/islam/certificates/{cert2.pk}/download').status_code, 409)

    def test_dual_office_holder_must_choose_role(self):
        from accounts.models import OfficeAssignment
        from django.utils import timezone
        from .models import Certificate
        OfficeAssignment.objects.create(user=self.wakeel, office=self.sg_office)
        self._give_signature(self.wakeel)
        cert = Certificate.objects.create(
            user=self.learner, kind=Certificate.KIND_PATH,
            number='NAMETS-L3-DUAL001', status=Certificate.STATUS_PENDING,
            requested_at=timezone.now(), metadata={'study_level': 3})
        r = self._decide(self.wakeel, cert.pk, 'approve')
        self.assertEqual(r.status_code, 400, r.content)
        self.assertEqual(r.json()['code'], 'role_required')
        r = self._decide(self.wakeel, cert.pk, 'approve', role='wakeel')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['status'], 'pending')
        r = self._decide(self.wakeel, cert.pk, 'approve', role='secretary_general')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['status'], 'approved')

    def test_design_canvas_validation_preview_and_permissions(self):
        design_url = '/api/v1/admin/islam/certificate-design'
        self.c.force_login(self.learner)
        self.assertEqual(self.c.get(design_url).status_code, 403)

        wc = Client()
        wc.force_login(self.wakeel)
        # Office holders can read the design for reviewing, not save it.
        self.assertEqual(wc.get(design_url).status_code, 200)
        self.assertEqual(wc.post(design_url + '/save', data=json.dumps(
            {'config': {'title': 'Nope'}}),
            content_type='application/json').status_code, 403)

        ac = Client()
        ac.force_login(self.admin)
        data = ac.get(design_url).json()
        self.assertEqual(data['design']['title'], 'Certificate of Achievement')
        self.assertIn('orientation', data['enums'])
        self.assertIn('name', data['template_fields'])

        r = ac.post(design_url + '/save', data=json.dumps({'config': {
            'paper_color': 'red',
            'body_template': 'No learner placeholder here',
            'orientation': 'sideways',
        }}), content_type='application/json')
        self.assertEqual(r.status_code, 400)
        errors = r.json()['errors']
        self.assertIn('paper_color', errors)
        self.assertIn('body_template', errors)
        self.assertIn('orientation', errors)

        r = ac.post(design_url + '/preview', data=json.dumps({'config': {
            'title': 'Broken', 'gold_color': 'not-a-colour',
        }}), content_type='application/json')
        self.assertEqual(r.status_code, 400)
        self.assertIn('gold_color', r.json()['errors'])

        new_design = {
            'title': 'Certificate of Excellence',
            'orientation': 'portrait',
            'border_style': 'geometric',
            'paper_color': '#fffaf0',
            'ink_color': '#102a22',
            'muted_color': '#54645c',
            'accent_color': '#0b4f35',
            'gold_color': '#c19a49',
            'signature_style': 'underline',
            'arabic_line': 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
            'body_template': ('This certifies that {name} completed '
                              '{level_title} on {date}.'),
            'show_qr': False,
            'show_logo': True,
            'logo_position': 'top-left',
        }
        r = ac.post(design_url + '/save', data=json.dumps({'config': new_design}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['design']['title'], 'Certificate of Excellence')
        self.assertEqual(r.json()['design']['orientation'], 'portrait')

        got = ac.get(design_url).json()
        self.assertEqual(got['design']['show_qr'], False)
        self.assertEqual(got['design']['signature_style'], 'underline')
        self.assertEqual(got['design']['accent_color'], '#0b4f35')

        preview = ac.post(design_url + '/preview', data=json.dumps({
            'config': new_design, 'learner_name': 'Sample Learner',
        }), content_type='application/json')
        self.assertEqual(preview.status_code, 200, preview.content[:300])
        self.assertEqual(preview['Content-Type'], 'application/pdf')
        self.assertTrue(bytes(preview.content).startswith(b'%PDF'))
        self.assertGreater(len(preview.content), 3000)

        r = ac.post(design_url + '/reset', data='{}',
                    content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['design']['title'], 'Certificate of Achievement')
        self.assertEqual(ac.get(design_url).json()['design']['paper_color'],
                         '#fbf7ec')

    def test_admin_award_certificate_search_override_and_guards(self):
        from .models import Certificate, IslamAuditLog
        ac = Client()
        ac.force_login(self.admin)

        def award(body):
            return ac.post('/api/v1/admin/islam/certificates/award',
                           data=json.dumps(body),
                           content_type='application/json')

        # Learners cannot use the award lookup or award endpoint.
        self.c.force_login(self.learner)
        self.assertEqual(self.c.get(
            '/api/v1/admin/islam/certificate-learners?q=Amina').status_code, 403)
        self.assertEqual(self.c.post(
            '/api/v1/admin/islam/certificates/award',
            data=json.dumps({'user_id': self.other.pk, 'level': 1}),
            content_type='application/json').status_code, 403)

        # Search by name/email and later matric returns eligibility + certs.
        r = ac.get('/api/v1/admin/islam/certificate-learners?q=Amina')
        self.assertEqual(r.status_code, 200, r.content)
        rows = r.json()['results']
        self.assertEqual(len(rows), 1)
        row = rows[0]
        self.assertEqual(row['id'], self.learner.pk)
        self.assertEqual(row['passed_levels'], [])
        self.assertEqual(row['certificates'], [])
        self.learner.matric_number = 'NAM/2026/001'
        self.learner.save(update_fields=['matric_number'])
        r = ac.get('/api/v1/admin/islam/certificate-learners?q=NAM')
        self.assertEqual([x['id'] for x in r.json()['results']],
                         [self.learner.pk])

        # Override is required when the level exam has not been passed.
        r = award({'user_id': self.other.pk, 'level': 2, 'note': ''})
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()['code'], 'override_required')
        r = award({'user_id': self.other.pk, 'level': 2, 'note': '',
                   'confirm_override': True})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()['code'], 'override_reason_required')
        r = award({'user_id': self.other.pk, 'level': 2,
                   'note': 'Transfer credit verified',
                   'confirm_override': True})
        self.assertEqual(r.status_code, 200, r.content)
        cert = r.json()['certificate']
        self.assertEqual(cert['status'], 'pending')
        self.assertTrue(cert['requested'])
        self.assertFalse(cert['ready_to_download'])
        self.assertIsNone(cert['approvals']['wakeel']['decision'])
        self.assertIsNone(cert['approvals']['secretary_general']['decision'])
        self.assertTrue(cert['metadata']['exam_override'])
        self.assertEqual(cert['metadata']['override_reason'],
                         'Transfer credit verified')
        self.assertTrue(cert['metadata']['manually_awarded'])
        self.assertTrue(IslamAuditLog.objects.filter(
            action='certificate_award', object_id=str(cert['id']),
            user=self.admin).exists())

        # It enters the requested review queue, still needing both sign-offs.
        listing = ac.get(
            '/api/v1/admin/islam/certificates?requested=1&level=2').json()
        self.assertTrue(any(x['id'] == cert['id'] for x in listing['results']))
        r = award({'user_id': self.other.pk, 'level': 2, 'note': 'again',
                   'confirm_override': True})
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()['code'], 'already_pending')

        # Passed learner: the exam-created pending certificate is queued.
        cert_passed = self._pass_exam()
        self.assertFalse(cert_passed['requested'])
        r = ac.get('/api/v1/admin/islam/certificate-learners?q=cert-learner')
        row = r.json()['results'][0]
        self.assertIn(1, row['passed_levels'])
        self.assertEqual(row['certificates'][0]['id'], cert_passed['id'])
        r = award({'user_id': self.learner.pk, 'level': 1,
                   'note': 'Queued by admin'})
        self.assertEqual(r.status_code, 200, r.content)
        queued = r.json()['certificate']
        self.assertEqual(queued['id'], cert_passed['id'])
        self.assertTrue(queued['requested'])
        self.assertEqual(queued['status'], 'pending')
        self.assertFalse(queued['metadata'].get('exam_override'))
        self.assertEqual(Certificate.objects.filter(
            user=self.learner, metadata__study_level=1).count(), 1)

        # Approved certificates cannot be awarded again.
        c = Certificate.objects.get(pk=cert_passed['id'])
        c.status = Certificate.STATUS_APPROVED
        c.save(update_fields=['status'])
        r = award({'user_id': self.learner.pk, 'level': 1, 'note': 'again'})
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()['code'], 'already_issued')

        # Bad inputs.
        self.assertEqual(award({'user_id': self.other.pk, 'level': 9}).status_code, 400)
        self.assertEqual(award({'user_id': 999999, 'level': 1}).status_code, 404)

    def test_certificate_list_exposes_safe_decide_options_for_awards_and_study(self):
        from django.utils import timezone
        from .models import Certificate
        # An award pending verification is decidable by a certificate manager
        # through the one-step award endpoint and never offers dual sign-off.
        award = Certificate.objects.create(
            user=self.learner, kind=Certificate.KIND_AWARD,
            number='NAMETS-AWD-OPT001', status=Certificate.STATUS_PENDING,
            metadata={'award_title': 'Certificate of Appreciation'})
        ac = Client()
        ac.force_login(self.admin)
        rows = ac.get('/api/v1/admin/islam/certificates?kind=award').json()['results']
        row = next(x for x in rows if x['id'] == award.pk)
        self.assertTrue(row['is_award'])
        self.assertTrue(row['can_decide'])
        self.assertEqual(row['decision_options'], ['approved', 'rejected'])
        self.assertEqual(row['sign_roles'], [])
        # The dual sign-off endpoint refuses awards, so the UI must never send
        # them there; the award verify endpoint succeeds and then offers revoke.
        self.assertIn(self._decide(self.wakeel, award.pk, 'approve').status_code, (400, 403))
        r = ac.post('/api/v1/admin/islam/certificate-awards/verify',
                    data=json.dumps({'ids': [award.pk], 'decision': 'approved', 'note': 'ok'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['updated'], 1)
        rows = ac.get('/api/v1/admin/islam/certificates?kind=award').json()['results']
        row = next(x for x in rows if x['id'] == award.pk)
        self.assertEqual(row['status'], 'approved')
        self.assertEqual(row['decision_options'], ['revoked'])
        self.assertTrue(row['can_decide'])

        # Study certificates need a learner request and a Wakeel / SG role for
        # approval; managers without a signing office only see reject.
        study = Certificate.objects.create(
            user=self.learner, kind=Certificate.KIND_PATH,
            number='NAMETS-L4-OPT001', status=Certificate.STATUS_PENDING,
            requested_at=timezone.now(), metadata={'study_level': 4})
        rows = ac.get('/api/v1/admin/islam/certificates?kind=path').json()['results']
        row = next(x for x in rows if x['id'] == study.pk)
        self.assertEqual(row['decision_options'], ['rejected'])
        self.assertTrue(row['can_decide'])
        wc = Client()
        wc.force_login(self.wakeel)
        rows = wc.get('/api/v1/admin/islam/certificates?kind=path').json()['results']
        row = next(x for x in rows if x['id'] == study.pk)
        self.assertEqual(row['decision_options'], ['approved', 'rejected'])
        self.assertEqual(row['sign_roles'], ['wakeel'])
        # The "Study Hub" group filter includes Study Hub kinds (module/path/
        # final) but never awards; the concrete kind still narrows further.
        grouped = ac.get('/api/v1/admin/islam/certificates?kind=study').json()['results']
        ids = {x['id'] for x in grouped}
        self.assertIn(study.pk, ids)
        self.assertNotIn(award.pk, ids)
        self.assertTrue(all(not x['is_award'] for x in grouped))
        self.assertEqual(
            {x['id'] for x in ac.get('/api/v1/admin/islam/certificates?kind=path').json()['results']},
            {study.pk})

    def test_signature_profile_lifecycle_and_capabilities(self):
        from accounts import signatures
        from django.core.cache import cache
        self.c.force_login(self.learner)
        self.assertEqual(self.c.get('/api/v1/profile/signature').status_code, 403)
        prof = self.c.get('/api/v1/profile').json()['profile']
        self.assertFalse(prof['can_use_signature'])
        self.assertFalse(prof['can_use_memos'])

        wc = Client()
        wc.force_login(self.wakeel)
        prof = wc.get('/api/v1/profile').json()['profile']
        self.assertTrue(prof['can_use_signature'])
        self.assertTrue(prof['can_use_memos'])
        self.assertEqual(prof['signature_roles'], ['wakeel'])
        self.assertFalse(prof['has_active_signature'])

        # Warm workspace cache, then change signature; cache is invalidated.
        ws = wc.get('/api/v1/workspace/profile').json()['profile']
        self.assertFalse(ws['has_active_signature'])
        self.assertIn('can_use_memos', ws)

        r = wc.post('/api/v1/profile/signature/upload', data=json.dumps({
            'data': 'data:image/png;base64,' + __import__('base64').b64encode(
                make_signature_png_bytes()).decode(),
            'filename': 'sig.png',
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        state = r.json()['state']
        self.assertIsNone(state['active'])
        self.assertIsNotNone(state['pending'])
        self.assertTrue(state['pending']['preview'].startswith(
            'data:image/png;base64,'))

        # Uploading again replaces the pending signature, never the active one.
        r = wc.post('/api/v1/profile/signature/discard', data='{}',
                    content_type='application/json')
        self.assertTrue(r.json()['discarded'])
        self.assertIsNone(signatures.pending_for(self.wakeel))

        r = wc.post('/api/v1/profile/signature/upload', data=json.dumps({
            'data_url': make_signature_data_url(),
        }), content_type='application/json')
        self.assertEqual(r.status_code, 200)
        pending_id = r.json()['state']['pending']['id']
        r = wc.post('/api/v1/profile/signature/accept', data='{}',
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        active = r.json()['state']['active']
        self.assertEqual(active['id'], pending_id)
        self.assertIsNone(r.json()['state']['pending'])
        ws = wc.get('/api/v1/workspace/profile').json()['profile']
        self.assertTrue(ws['has_active_signature'])

        # New upload + accept retires the old signature.
        r = wc.post('/api/v1/profile/signature/draw', data=json.dumps({
            'data_url': make_signature_data_url(), 'ink': 'green',
        }), content_type='application/json')
        new_pending = r.json()['state']['pending']['id']
        r = wc.post('/api/v1/profile/signature/accept', data='{}',
                    content_type='application/json')
        self.assertEqual(r.json()['state']['active']['id'], new_pending)
        from accounts.models import ExcoSignature
        old = ExcoSignature.objects.get(pk=active['id'])
        self.assertFalse(old.is_active)
        self.assertIsNotNone(old.retired_at)
        self.assertEqual(ExcoSignature.objects.filter(
            user=self.wakeel, is_active=True).count(), 1)

        r = wc.post('/api/v1/profile/signature/remove', data='{}',
                    content_type='application/json')
        self.assertTrue(r.json()['removed'])
        self.assertIsNone(r.json()['state']['active'])
        ws = wc.get('/api/v1/workspace/profile').json()['profile']
        self.assertFalse(ws['has_active_signature'])

        # Invalid images are rejected with a friendly message.
        r = wc.post('/api/v1/profile/signature/draw', data=json.dumps({
            'data_url': 'data:image/png;base64,bm90IGFuIGltYWdl',
        }), content_type='application/json')
        self.assertEqual(r.status_code, 400)
        self.assertIn('detail', r.json())


# ---------------------------------------------------------------------------
# Expanded certificate studio — named canvases, profile groups, publish
# ---------------------------------------------------------------------------
class CertificateAwardsStudioTests(TestCase):
    def setUp(self):
        from django.contrib.auth.models import Permission
        from accounts.models import Office, OfficeAssignment
        from academics.models import (Course, IslamiyyaRegistration, Tutor,
                                      TutorialEnrollment)
        from .models import CertificateCanvasDesign, CertificateDesign
        self.c = Client()

        self.department = __import__('accounts.models', fromlist=['Department']).Department.objects.create(
            name='Islamic Studies', code='ISL')
        self.learner = User.objects.create_user(
            email='aw-learner@example.com', password='pw123456',
            first_name='Amina', last_name='Bello', matric_number='IS/001',
            level='300', kind='student')
        self.learner.department = self.department
        self.learner.save(update_fields=['department'])
        self.exec_user = User.objects.create_user(
            email='aw-exec@example.com', password='pw123456',
            first_name='Bello', last_name='Sani', kind='exco')
        self.tutor_user = User.objects.create_user(
            email='aw-tutor@example.com', password='pw123456',
            first_name='Kabir', last_name='Musa', kind='tutor')
        self.volunteer = User.objects.create_user(
            email='aw-volunteer@example.com', password='pw123456',
            first_name='Zainab', last_name='Ali', kind='student')
        self.alumni = User.objects.create_user(
            email='aw-alumni@example.com', password='pw123456',
            first_name='Sadiq', last_name='Umar', kind='alumni', is_alumni=True)

        self.manager = User.objects.create_user(
            email='aw-manager@example.com', password='pw123456')
        manage_perm = Permission.objects.get(
            content_type__app_label='islamcenter', codename='change_islammodule')
        self.manager.user_permissions.add(manage_perm)
        self.plain = User.objects.create_user(
            email='aw-plain@example.com', password='pw123456')

        self.ict_office = Office.objects.create(name='ICT Head')
        self.ict_user = User.objects.create_user(
            email='aw-ict@example.com', password='pw123456')
        OfficeAssignment.objects.create(user=self.ict_user, office=self.ict_office)
        self.pub_perm_user = User.objects.create_user(
            email='aw-pubperm@example.com', password='pw123456')
        pub_perm = Permission.objects.get(
            content_type__app_label='islamcenter', codename='publish_certificate')
        self.pub_perm_user.user_permissions.add(pub_perm)

        # Recipient wiring from live profile/programme data.
        self.wakeel_office = Office.objects.create(name='Wakeel')
        OfficeAssignment.objects.create(user=self.exec_user, office=self.wakeel_office)
        self.tutorial_tutor = Tutor.objects.create(
            name='Kabir Musa', email=self.tutor_user.email)
        self.tut_course = Course.objects.create(
            name='Tajweed Basics', slug='tajweed-basics',
            description='Tajweed', course_type='tutorial')
        self.tut_course.tutors.add(self.tutorial_tutor)
        TutorialEnrollment.objects.create(user=self.learner, course=self.tut_course)
        self.islam_tutor = Tutor.objects.create(
            name='Zainab Ali', email=self.volunteer.email)
        self.islam_course = Course.objects.create(
            name='Islamiyya Beginners', slug='islamiyya-beginners',
            description='Islamiyya', course_type='islamiyya')
        self.islam_course.tutors.add(self.islam_tutor)
        IslamiyyaRegistration.objects.create(
            name='Zainab Ali', registration_number='ISL-1',
            email=self.volunteer.email, phone='08000000000')

        self.learner.signature = None
        self.assertEqual(CertificateCanvasDesign.objects.count(), 0)
        self.assertEqual(CertificateDesign.objects.count(), 0)

    # ---- helpers -------------------------------------------------------
    def _client_for(self, user):
        cl = Client()
        cl.force_login(user)
        self.assertTrue(cl.login(email=user.email, password='pw123456')
                        or cl.session.get('_auth_user_id'))
        return cl

    def _canvas_config(self, title='Certificate of Appreciation'):
        from . import canvas as canvas_lib
        from . import certificates as certs
        base = {**certs.DEFAULT_DESIGN,
                'title': title,
                'subtitle': 'NAMETS Executive Council',
                'paper_color': '#fbf7ec',
                'accent_color': '#0f5132',
                'gold_color': '#b28a3f',
                'ink_color': '#17352b'}
        base['canvas'] = canvas_lib.synthesize_layers(base, award=True)
        base['version'] = 2
        return base

    def _create_design(self, client, name, config=None, description=''):
        return client.post(
            '/api/v1/admin/islam/certificate-designs',
            data=json.dumps({'name': name, 'description': description,
                             'config': config or self._canvas_config()}),
            content_type='application/json')

    # ---- named design canvas immutability -------------------------------
    def test_named_canvas_designs_save_as_new_never_overwrite_original(self):
        from .models import CertificateCanvasDesign
        cl = self._client_for(self.manager)

        # Built-in presets are seeded only on first studio access.
        boot = cl.get('/api/v1/admin/islam/certificate-studio')
        self.assertEqual(boot.status_code, 200, boot.content)
        boot_data = boot.json()
        self.assertGreaterEqual(len(boot_data['designs']), 1)
        self.assertTrue(boot_data['can_design'])
        self.assertTrue(boot_data['can_manage'])
        self.assertIn('name', boot_data['tokens'])
        self.assertIn('groups', boot_data)

        r = self._create_design(cl, 'Exco Gold V1', self._canvas_config('Exco Gold'))
        self.assertEqual(r.status_code, 200, r.content)
        created = r.json()['design']
        self.assertEqual(created['name'], 'Exco Gold V1')
        layers = created['config']['canvas']['layers']
        self.assertTrue(layers)
        original_layers = json.dumps(layers)
        text_idx = next(i for i, ln in enumerate(layers)
                        if ln.get('type') in ('text', 'token'))

        # Duplicate as a new named design with an edited title layer.
        edited = self._canvas_config('Exco Gold — Edited')
        edited['canvas']['layers'][text_idx]['text'] = 'Edited headline layer'
        r = cl.post(
            f"/api/v1/admin/islam/certificate-designs/{created['id']}/duplicate",
            data=json.dumps({'name': 'Exco Platinum V2', 'config': edited}),
            content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        dup = r.json()['design']
        self.assertNotEqual(dup['id'], created['id'])
        self.assertEqual(dup['name'], 'Exco Platinum V2')
        self.assertEqual(dup['config']['canvas']['layers'][text_idx]['text'],
                         'Edited headline layer')

        # The original row is untouched.
        orig = CertificateCanvasDesign.objects.get(pk=created['id'])
        self.assertEqual(orig.name, 'Exco Gold V1')
        self.assertEqual(json.dumps(orig.config['canvas']['layers']), original_layers)

        # Duplicate names are rejected instead of overwriting.
        r = self._create_design(cl, 'Exco Gold V1')
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()['code'], 'name_taken')
        self.assertEqual(CertificateCanvasDesign.objects.filter(
            name__iexact='Exco Gold V1').count(), 1)

        # Editing a chosen design updates only that row.
        r = cl.post(
            f"/api/v1/admin/islam/certificate-designs/{dup['id']}",
            data=json.dumps({'name': 'Exco Platinum V2',
                             'config': {**edited, 'title': 'Updated Platinum'}}),
            content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(CertificateCanvasDesign.objects.get(
            pk=dup['id']).config['title'], 'Updated Platinum')
        self.assertEqual(CertificateCanvasDesign.objects.get(
            pk=created['id']).config['title'], 'Exco Gold')

        # Built-in presets are protected from deletion; custom ones can go.
        preset = CertificateCanvasDesign.objects.filter(is_default=True).first()
        self.assertIsNotNone(preset)
        r = cl.post(f'/api/v1/admin/islam/certificate-designs/{preset.pk}/delete',
                    data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 409)
        r = cl.post(f"/api/v1/admin/islam/certificate-designs/{dup['id']}/delete",
                    data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertFalse(CertificateCanvasDesign.objects.filter(pk=dup['id']).exists())

        # Invalid layers are rejected.
        bad = self._canvas_config()
        bad['canvas']['layers'][0]['type'] = 'hologram'
        r = self._create_design(cl, 'Broken Design', bad)
        self.assertEqual(r.status_code, 400)

        # Non-managers cannot create, edit, delete or open the studio.
        lc = self._client_for(self.learner)
        self.assertEqual(lc.get('/api/v1/admin/islam/certificate-studio').status_code, 403)
        self.assertEqual(self._create_design(lc, 'Nope').status_code, 403)
        self.assertEqual(lc.post(
            f"/api/v1/admin/islam/certificate-designs/{created['id']}/delete",
            data='{}', content_type='application/json').status_code, 403)

    def test_canvas_design_preview_pdf_and_recipient_preview(self):
        cl = self._client_for(self.manager)
        boot = cl.get('/api/v1/admin/islam/certificate-studio').json()
        design_id = boot['design_id']
        r = cl.post('/api/v1/admin/islam/certificate-designs/preview',
                    data=json.dumps({'config': boot['design'], 'download': True}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r['Content-Type'], 'application/pdf')
        self.assertTrue(bytes(r.content).startswith(b'%PDF'))
        self.assertIn('attachment', r['Content-Disposition'])

        r = cl.post('/api/v1/admin/islam/certificate-designs/preview',
                    data=json.dumps({'config': self._canvas_config(),
                                     'recipient_id': self.learner.pk}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(bytes(r.content).startswith(b'%PDF'))

    # ---- recipient groups and batch generation --------------------------
    def test_profile_groups_catalog_and_recipient_lookup(self):
        cl = self._client_for(self.manager)
        groups = cl.get('/api/v1/admin/islam/certificate-recipients/groups')
        self.assertEqual(groups.status_code, 200, groups.content)
        by_key = {g['key']: g for g in groups.json()['groups']}
        for key in ('executives', 'office_holders', 'tutors', 'islam_volunteers',
                    'members', 'tutorial_students', 'islamiyya_students', 'alumni'):
            self.assertIn(key, by_key)
        self.assertGreaterEqual(by_key['tutors']['count'], 2)
        self.assertGreaterEqual(by_key['islam_volunteers']['count'], 1)
        self.assertEqual(by_key['tutorial_students']['count'], 1)
        self.assertEqual(by_key['islamiyya_students']['count'], 1)
        self.assertEqual(by_key['alumni']['count'], 1)
        self.assertGreaterEqual(by_key['members']['count'], 4)
        self.assertGreaterEqual(by_key['executives']['count'], 1)

        r = cl.get('/api/v1/admin/islam/certificate-recipients?group=tutors')
        self.assertEqual(r.status_code, 200, r.content)
        rows = r.json()['results']
        self.assertGreaterEqual(len(rows), 2)
        kabir = next(x for x in rows if x['email'] == self.tutor_user.email)
        self.assertEqual(kabir['name'], 'Kabir Musa')
        self.assertEqual(kabir['tokens']['kind'], 'Tutor')

        r = cl.get('/api/v1/admin/islam/certificate-recipients?group=members&q=Amina')
        self.assertEqual([x['name'] for x in r.json()['results']], ['Amina Bello'])

        self.assertEqual(
            self._client_for(self.learner).get(
                '/api/v1/admin/islam/certificate-recipients/groups').status_code, 403)

    def test_batch_generate_verify_and_recipient_profile_certificates(self):
        from .models import Certificate
        cl = self._client_for(self.manager)
        boot = cl.get('/api/v1/admin/islam/certificate-studio').json()
        r = self._create_design(cl, 'Executives Appreciation', self._canvas_config())
        design = r.json()['design']

        # Generate for every executive profile from stored design.
        r = cl.post('/api/v1/admin/islam/certificate-awards/generate',
                    data=json.dumps({
                        'group': 'executives', 'design_id': design['id'],
                        'category': 'appreciation',
                        'title': 'Certificate of Appreciation',
                        'reason': 'For exemplary service to NAMETS executives.',
                    }),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        data = r.json()
        self.assertEqual(data['created'], 2)
        self.assertEqual(data['group'], 'executives')
        self.assertEqual(data['design_name'], 'Executives Appreciation')
        cert_row = next(x for x in data['certificates']
                        if x['owner']['email'] == self.exec_user.email)
        self.assertEqual(cert_row['kind'], 'award')
        self.assertEqual(cert_row['status'], 'pending')
        self.assertTrue(cert_row['is_award'])
        cert = Certificate.objects.get(pk=cert_row['id'])
        self.assertEqual(cert.metadata['award_title'], 'Certificate of Appreciation')
        self.assertEqual(cert.metadata['recipient']['name'], 'Bello Sani')
        self.assertEqual(cert.metadata['design_config']['canvas'],
                         design['config']['canvas'])

        # Re-running the same batch skips existing recipients.
        r = cl.post('/api/v1/admin/islam/certificate-awards/generate',
                    data=json.dumps({'group': 'executives', 'design_id': design['id'],
                                     'category': 'appreciation',
                                     'title': 'Certificate of Appreciation'}),
                    content_type='application/json')
        self.assertEqual(r.json()['created'], 0)
        self.assertEqual(r.json()['skipped'], 2)

        # Generate via live unsaved canvas config + custom IDs for members.
        live = self._canvas_config('Volunteer Spotlight')
        live_text_idx = next(i for i, ln in enumerate(live['canvas']['layers'])
                             if ln.get('type') in ('text', 'token'))
        live['canvas']['layers'][live_text_idx]['text'] = 'Live unsaved canvas'
        r = cl.post('/api/v1/admin/islam/certificate-awards/generate',
                    data=json.dumps({
                        'group': 'custom',
                        'user_ids': [self.learner.pk, self.volunteer.pk],
                        'config': live, 'design_name': 'Live Canvas Draft',
                        'category': 'volunteer',
                        'title': 'Certificate of Volunteer Service',
                        'reason': 'Outstanding Islam Center volunteering.',
                    }),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        batch = r.json()
        self.assertEqual(batch['created'], 2)
        self.assertEqual(batch['group_label'], 'Selected recipients')
        live_ids = [c['id'] for c in batch['certificates']]

        # Pending certificate shows on the owner's profile, cannot download yet.
        lc = self._client_for(self.learner)
        profile = lc.get('/api/v1/profile').json()
        certs_info = profile['certificates']
        self.assertIn('count', certs_info)
        pending_item = next(x for x in certs_info['items']
                            if x['id'] in live_ids)
        self.assertEqual(pending_item['status'], 'pending')
        self.assertFalse(pending_item['ready_to_download'])
        self.assertEqual(lc.get(
            f"/api/v1/certificates/{pending_item['id']}/download").status_code, 409)
        preview = lc.get(f"/api/v1/certificates/{pending_item['id']}/preview")
        self.assertEqual(preview.status_code, 200)
        self.assertTrue(bytes(preview.content).startswith(b'%PDF'))

        # Owner cannot view someone else's certificate.
        other_cl = self._client_for(self.exec_user)
        self.assertEqual(other_cl.get(
            f"/api/v1/certificates/{pending_item['id']}/preview").status_code, 404)

        # Verify / approve the batch as manager.
        r = cl.post('/api/v1/admin/islam/certificate-awards/verify',
                    data=json.dumps({'ids': live_ids, 'decision': 'approve',
                                     'note': 'Verified against profile records.'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['updated'], 2)
        cert = Certificate.objects.get(pk=pending_item['id'])
        self.assertEqual(cert.status, Certificate.STATUS_APPROVED)
        self.assertIsNotNone(cert.issued_at)
        snap = cert.design_snapshot
        self.assertEqual(snap['learner']['name'], 'Amina Bello')
        self.assertEqual(snap['award']['title'], 'Certificate of Volunteer Service')
        self.assertEqual(snap['design']['title'], 'Volunteer Spotlight')
        self.assertEqual(snap['design']['canvas']['layers'][live_text_idx]['text'],
                         'Live unsaved canvas')
        self.assertTrue(snap['verify_url'])

        # Profile now counts the certificate as approved & downloadable.
        profile = lc.get('/api/v1/profile').json()
        self.assertGreaterEqual(profile['certificates']['count'], 1)
        ready_item = next(x for x in profile['certificates']['items']
                          if x['id'] == pending_item['id'])
        self.assertTrue(ready_item['ready_to_download'])
        self.assertTrue(ready_item['download_url'])

        # Unlimited downloads and previews once issued.
        for _ in range(3):
            dl = lc.get(ready_item['download_url'])
            self.assertEqual(dl.status_code, 200)
            self.assertEqual(dl['Content-Type'], 'application/pdf')
            self.assertIn('attachment', dl['Content-Disposition'])
            self.assertTrue(bytes(dl.content).startswith(b'%PDF'))
        r = lc.get('/api/v1/certificates/mine')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['count'], 1)

        # Reject and revoke transitions on separate generated awards.
        r = cl.post('/api/v1/admin/islam/certificate-awards/generate',
                    data=json.dumps({'user_ids': [self.alumni.pk],
                                     'group': 'custom', 'design_id': design['id'],
                                     'category': 'appreciation',
                                     'title': 'Certificate of Appreciation'}),
                    content_type='application/json')
        reject_id = r.json()['certificates'][0]['id']
        r = cl.post('/api/v1/admin/islam/certificate-awards/verify',
                    data=json.dumps({'ids': [reject_id], 'decision': 'reject',
                                     'note': 'Duplicate request'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(Certificate.objects.get(pk=reject_id).status,
                         Certificate.STATUS_REJECTED)
        r = cl.post('/api/v1/admin/islam/certificate-awards/verify',
                    data=json.dumps({'ids': [pending_item['id']], 'decision': 'revoke',
                                     'note': 'Policy update'}),
                    content_type='application/json')
        self.assertEqual(Certificate.objects.get(pk=pending_item['id']).status,
                         Certificate.STATUS_REVOKED)
        self.assertFalse(Certificate.objects.get(
            pk=pending_item['id']).is_published)

        # Plain member cannot generate or verify.
        plain = self._client_for(self.plain)
        self.assertEqual(plain.post('/api/v1/admin/islam/certificate-awards/generate',
                                    data=json.dumps({'group': 'members'}),
                                    content_type='application/json').status_code, 403)
        self.assertEqual(plain.post('/api/v1/admin/islam/certificate-awards/verify',
                                    data=json.dumps({'ids': [reject_id],
                                                     'decision': 'approve'}),
                                    content_type='application/json').status_code, 403)

    def test_award_approval_locks_without_nullable_outer_join(self):
        """Award approval must not select nullable relations under FOR UPDATE.

        Regression: ``select_for_update().select_related('user__department')``
        crashed on PostgreSQL with "FOR UPDATE cannot be applied to the
        nullable side of an outer join", breaking certificate approval in
        production while SQLite tests stayed green.
        """
        from unittest.mock import patch
        from django.db.models import QuerySet
        from .models import Certificate

        award = Certificate.objects.create(
            user=self.learner, kind=Certificate.KIND_AWARD,
            number='NAMETS-AWD-LOCK001', status=Certificate.STATUS_PENDING,
            metadata={'award_title': 'Certificate of Appreciation'})
        cl = self._client_for(self.manager)

        captured = {}
        original = QuerySet.select_related

        def spy(qs, *args, **kwargs):
            if (qs.model._meta.label == 'islamcenter.Certificate'
                    and qs.query.select_for_update):
                captured.setdefault('args', []).append(args)
            return original(qs, *args, **kwargs)

        with patch.object(QuerySet, 'select_related', spy):
            r = cl.post('/api/v1/admin/islam/certificate-awards/verify',
                        data=json.dumps({'ids': [award.pk],
                                         'decision': 'approve', 'note': 'ok'}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['updated'], 1)
        award.refresh_from_db()
        self.assertEqual(award.status, Certificate.STATUS_APPROVED)

        # The known-bad nullable join must not appear; only the non-null
        # certificate owner relation is safe to select under the lock.
        self.assertTrue(captured.get('args'))
        for args in captured['args']:
            self.assertNotIn('user__department', args)
            self.assertIn('user', args)

    # ---- publish flow / public surfaces ----------------------------------
    def test_publish_permission_public_home_and_profile_visibility(self):
        from .models import Certificate
        cl = self._client_for(self.manager)
        boot = cl.get('/api/v1/admin/islam/certificate-studio').json()
        r = cl.post('/api/v1/admin/islam/certificate-awards/generate',
                    data=json.dumps({'user_ids': [self.learner.pk],
                                     'group': 'custom',
                                     'design_id': boot['design_id'],
                                     'category': 'service',
                                     'title': 'Certificate of Service',
                                     'reason': 'Supporting the ICT team.'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        cert_id = r.json()['certificates'][0]['id']
        cert = Certificate.objects.get(pk=cert_id)

        # Pending/unapproved cannot be published, even by ICT.
        ict_cl = self._client_for(self.ict_user)
        r = ict_cl.post('/api/v1/admin/islam/certificate-awards/publish',
                        data=json.dumps({'ids': [cert_id], 'published': True}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['updated'], 0)
        self.assertEqual(r.json()['skipped'], 1)
        self.assertEqual(r.json()['skipped_rows'][0]['id'], cert_id)
        cert.refresh_from_db()
        self.assertFalse(cert.is_published)

        # Approve, then manager (without publish permission) is refused.
        cl.post('/api/v1/admin/islam/certificate-awards/verify',
                data=json.dumps({'ids': [cert_id], 'decision': 'approve',
                                 'note': 'OK'}), content_type='application/json')
        r = cl.post('/api/v1/admin/islam/certificate-awards/publish',
                    data=json.dumps({'ids': [cert_id], 'published': True}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()['code'], 'forbidden')
        cert.refresh_from_db()
        self.assertFalse(cert.is_published)

        # Not in public lists before publishing.
        pub = self.c.get('/api/v1/certificates/published').json()
        self.assertNotIn(cert.number, [x['number'] for x in pub['results']])
        home = self.c.get('/api/v1/home').json()
        self.assertNotIn(cert.number, [x['number'] for x in home['published_certificates']])
        self.assertEqual(self.c.get(
            f'/api/v1/certificates/published/{cert.number}/preview').status_code, 404)

        # Authorised publisher via explicit permission can publish.
        pub_cl = self._client_for(self.pub_perm_user)
        r = pub_cl.post('/api/v1/admin/islam/certificate-awards/publish',
                        data=json.dumps({'ids': [cert_id], 'published': True}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['updated'], 1)
        cert.refresh_from_db()
        self.assertTrue(cert.is_published)
        self.assertEqual(cert.published_by_id, self.pub_perm_user.pk)
        self.assertIsNotNone(cert.published_at)

        # ICT Head office holder can edit the publish state too.
        r = ict_cl.post('/api/v1/admin/islam/certificate-awards/publish',
                        data=json.dumps({'ids': [cert_id], 'published': True}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['updated'], 1)

        # Now visible on public lists and homepage with preview.
        pub = self.c.get('/api/v1/certificates/published').json()
        row = next(x for x in pub['results'] if x['number'] == cert.number)
        self.assertEqual(row['name'], 'Amina Bello')
        self.assertEqual(row['title'], 'Certificate of Service')
        self.assertTrue(row['preview_url'].startswith('/api/v1/certificates/published/'))
        self.assertFalse(row['can_download'])
        home = self.c.get('/api/v1/home').json()
        self.assertIn(cert.number, [x['number'] for x in home['published_certificates']])
        prev = self.c.get(f'/api/v1/certificates/published/{cert.number}/preview')
        self.assertEqual(prev.status_code, 200)
        self.assertTrue(bytes(prev.content).startswith(b'%PDF'))
        self.assertIn('public', prev['Cache-Control'])

        # Downloads are gated: anonymous and unrelated members are refused.
        dl_url = f'/api/v1/certificates/published/{cert.number}/download'
        anon = self.c.get(dl_url)
        self.assertEqual(anon.status_code, 403)
        self.assertEqual(anon.json().get('code'), 'forbidden')
        self.assertNotIn('public', self.c.get(dl_url).get('Cache-Control', ''))
        other = self._client_for(self.plain)
        self.assertEqual(other.get(dl_url).status_code, 403)

        # The owner, ICT Head/Officer and a super admin can download.
        lc = self._client_for(self.learner)
        owner_dl = lc.get(dl_url)
        self.assertEqual(owner_dl.status_code, 200)
        self.assertIn('attachment', owner_dl['Content-Disposition'])
        self.assertEqual(owner_dl['Cache-Control'], 'private, no-store')
        ict_dl = ict_cl.get(dl_url)
        self.assertEqual(ict_dl.status_code, 200)
        self.assertIn('attachment', ict_dl['Content-Disposition'])
        boss = User.objects.create_superuser(
            email='aw-boss@example.com', password='pw123456')
        boss_cl = self._client_for(boss)
        boss_dl = boss_cl.get(dl_url)
        self.assertEqual(boss_dl.status_code, 200)
        self.assertIn('attachment', boss_dl['Content-Disposition'])
        # Signed-in owners also see can_download on the listing.
        lc_pub = lc.get('/api/v1/certificates/published').json()
        owner_row = next(x for x in lc_pub['results'] if x['number'] == cert.number)
        self.assertTrue(owner_row['can_download'])

        # Profile marks the certificate as published.
        profile = lc.get('/api/v1/profile').json()
        item = next(x for x in profile['certificates']['items'] if x['id'] == cert_id)
        self.assertTrue(item['is_published'])
        self.assertEqual(profile['certificates']['published_count'], 1)

        # Unpublish removes it from every public surface.
        r = ict_cl.post('/api/v1/admin/islam/certificate-awards/publish',
                        data=json.dumps({'ids': [cert_id], 'published': False}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        cert.refresh_from_db()
        self.assertFalse(cert.is_published)
        pub = self.c.get('/api/v1/certificates/published').json()
        self.assertNotIn(cert.number, [x['number'] for x in pub['results']])
        self.assertEqual(self.c.get(
            f'/api/v1/certificates/published/{cert.number}/preview').status_code, 404)

    def test_public_published_certificates_pagination_filters_and_search(self):
        from .models import Certificate
        cl = self._client_for(self.manager)
        boot = cl.get('/api/v1/admin/islam/certificate-studio').json()
        rows = []
        for idx, (category, title) in enumerate([
            ('service', 'Certificate of Service'),
            ('leadership', 'Certificate of Leadership'),
            ('excellence', 'Certificate of Excellence'),
        ]):
            r = cl.post('/api/v1/admin/islam/certificate-awards/generate',
                        data=json.dumps({'user_ids': [self.learner.pk],
                                         'group': 'custom',
                                         'design_id': boot['design_id'],
                                         'category': category,
                                         'title': title,
                                         'reason': f'Programme {idx}'}),
                        content_type='application/json')
            self.assertEqual(r.status_code, 200, r.content)
            rows.append(r.json()['certificates'][0])
        ids = [row['id'] for row in rows]
        cl.post('/api/v1/admin/islam/certificate-awards/verify',
                data=json.dumps({'ids': ids, 'decision': 'approve'}),
                content_type='application/json')
        ict_cl = self._client_for(self.ict_user)
        r = ict_cl.post('/api/v1/admin/islam/certificate-awards/publish',
                        data=json.dumps({'ids': ids, 'published': True}),
                        content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()['updated'], 3)

        page1 = self.c.get('/api/v1/certificates/published?page=1&page_size=2').json()
        self.assertEqual(len(page1['results']), 2)
        self.assertEqual(page1['total'], 3)
        self.assertEqual(page1['pages'], 2)
        self.assertTrue(page1['has_next'])
        self.assertFalse(page1['has_previous'])
        page2 = self.c.get('/api/v1/certificates/published?page=2&page_size=2').json()
        self.assertEqual(len(page2['results']), 1)
        self.assertEqual(page2['page'], 2)
        self.assertTrue(page2['has_previous'])

        service = self.c.get('/api/v1/certificates/published?category=service').json()
        self.assertGreaterEqual(service['total'], 1)
        self.assertTrue(all(r['category'] == 'service' for r in service['results']))

        found = self.c.get('/api/v1/certificates/published?q=Leadership').json()
        self.assertEqual(found['total'], 1)
        self.assertEqual(found['results'][0]['title'], 'Certificate of Leadership')

        # Existing `limit` compatibility shape.
        limited = self.c.get('/api/v1/certificates/published?limit=1').json()
        self.assertEqual(len(limited['results']), 1)
        self.assertIn('count', limited)

    def test_bulk_export_pdf_zip_csv_and_permissions(self):
        cl = self._client_for(self.manager)
        boot = cl.get('/api/v1/admin/islam/certificate-studio').json()
        r = cl.post('/api/v1/admin/islam/certificate-awards/generate',
                    data=json.dumps({'group': 'members', 'design_id': boot['design_id'],
                                     'category': 'participation',
                                     'title': 'Certificate of Participation',
                                     'reason': 'Ramadan programme.'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        ids = [c['id'] for c in r.json()['certificates']]
        self.assertGreaterEqual(len(ids), 3)
        cl.post('/api/v1/admin/islam/certificate-awards/verify',
                data=json.dumps({'ids': ids, 'decision': 'approve'}),
                content_type='application/json')

        r = cl.post('/api/v1/admin/islam/certificate-awards/export',
                    data=json.dumps({'ids': ids, 'format': 'pdf'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r['Content-Type'], 'application/pdf')
        self.assertTrue(bytes(r.content).startswith(b'%PDF'))
        self.assertIn('attachment', r['Content-Disposition'])

        r = cl.post('/api/v1/admin/islam/certificate-awards/export',
                    data=json.dumps({'ids': ids, 'format': 'zip'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r['Content-Type'], 'application/zip')
        self.assertTrue(bytes(r.content).startswith(b'PK'))
        import io, zipfile
        with zipfile.ZipFile(io.BytesIO(bytes(r.content))) as zf:
            names = zf.namelist()
            self.assertEqual(len(names), len(ids))
            self.assertTrue(all(n.endswith('.pdf') for n in names))

        r = cl.post('/api/v1/admin/islam/certificate-awards/export',
                    data=json.dumps({'ids': ids, 'format': 'csv'}),
                    content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIn('text/csv', r['Content-Type'])
        self.assertIn(b'Amina Bello', bytes(r.content))

        r = self._client_for(self.plain).post(
            '/api/v1/admin/islam/certificate-awards/export',
            data=json.dumps({'ids': ids, 'format': 'pdf'}),
            content_type='application/json')
        self.assertEqual(r.status_code, 403)


# ---------------------------------------------------------------------------
# Certificate design overhaul — frames, transparent crests, MSSN, site default
# ---------------------------------------------------------------------------
class CertificateDesignOverhaulTests(TestCase):
    def setUp(self):
        from django.contrib.auth.models import Permission
        self.manager = User.objects.create_user(
            email='ov-manager@example.com', password='pw123456')
        perm = Permission.objects.get(
            content_type__app_label='islamcenter', codename='change_islammodule')
        self.manager.user_permissions.add(perm)
        self.owner = User.objects.create_superuser(
            email='ov-owner@example.com', password='pw123456')
        self.plain = User.objects.create_user(
            email='ov-plain@example.com', password='pw123456')

    def _client_for(self, user):
        cl = Client()
        cl.force_login(user)
        return cl

    def _config(self, **overrides):
        from . import canvas as canvas_lib
        from . import certificates as certs
        base = {**certs.DEFAULT_DESIGN, **overrides}
        base.setdefault('paper_color', '#fbf7ec')
        base['canvas'] = canvas_lib.synthesize_layers(base, award=True)
        base['version'] = 2
        return base

    def test_all_nine_frames_are_valid_and_render(self):
        from . import certificates as certs
        styles = certs.DESIGN_ENUMS['border_style']
        self.assertEqual(set(styles), {
            'ornate', 'double', 'geometric', 'minimal', 'art_deco',
            'laurel', 'guilloche', 'arabesque', 'editorial',
        })
        preset_styles = {
            (t['design'].get('border_style') or 'ornate')
            for t in certs.CERTIFICATE_TEMPLATES
        }
        self.assertEqual(preset_styles, set(styles))
        from . import canvas as canvas_lib
        for preset in certs.CERTIFICATE_TEMPLATES:
            base = {**certs.DEFAULT_DESIGN, **preset['design'],
                    'template': preset['id']}
            base['title'] = preset.get('design', {}).get('title') or 'Certificate of Appreciation'
            base['canvas'] = canvas_lib.synthesize_layers(base, award=True)
            base['version'] = 2
            _cleaned, preset_errors = certs.validate_design(base)
            self.assertEqual(preset_errors, {}, preset['id'])
        cleaned, errors = certs.validate_design({
            'border_style': 'laurel', 'mssn_logo': 'side-left',
            'watermark_position': 'right', 'watermark_asset': 'mssn',
            'watermark_size': 320, 'logo_position': 'top-left',
        })
        self.assertEqual(errors, {})
        self.assertEqual(cleaned['border_style'], 'laurel')
        self.assertEqual(cleaned['watermark_size'], 320)
        _bad, bad_errors = certs.validate_design({
            'border_style': 'zigzag', 'mssn_logo': 'everywhere',
            'watermark_position': 'corner', 'watermark_size': 999,
        })
        for key in ('border_style', 'mssn_logo', 'watermark_position', 'watermark_size'):
            self.assertIn(key, bad_errors)

        cl = self._client_for(self.manager)
        for style in sorted(styles):
            cfg = self._config(
                border_style=style,
                mssn_logo='side-left' if style in ('ornate', 'laurel') else 'none',
                watermark_position='right' if style == 'guilloche' else 'none',
            )
            r = cl.post('/api/v1/admin/islam/certificate-designs/preview',
                        data=json.dumps({'config': cfg}),
                        content_type='application/json')
            self.assertEqual(r.status_code, 200, (style, r.content[:300]))
            self.assertTrue(bytes(r.content).startswith(b'%PDF'))

    def test_transparent_assets_and_round_seal_layers(self):
        import io
        from PIL import Image
        from . import canvas as canvas_lib
        from . import documents
        self.assertEqual(documents._ASSET_FILES['logo'], 'namets-mark-transparent.png')
        self.assertEqual(documents._ASSET_FILES['mssn'], 'mssn-mark.png')
        self.assertEqual(documents._ASSET_FILES['seal'], 'namets-seal-transparent.png')
        self.assertEqual(documents._ASSET_FILES['watermark'], 'namets-watermark-transparent.png')
        for asset in ('logo', 'mssn', 'seal', 'watermark'):
            raw = documents._asset_bytes(asset)
            self.assertTrue(raw, asset)
            img = Image.open(io.BytesIO(raw))
            self.assertEqual(img.mode, 'RGBA', asset)
            alpha_min = img.getchannel('A').getextrema()[0]
            self.assertLess(alpha_min, 16, f'{asset} should contain transparency')

        # The captioned round seal is an editable seal layer, not a stray
        # corner watermark; hiding it removes it from the stack.
        from . import certificates as certs
        design = {**certs.DEFAULT_DESIGN, 'show_seal': True,
                  'watermark_position': 'none', 'logo_position': 'top-center'}
        layers = canvas_lib.synthesize_layers(design, award=True)['layers']
        seals = [l for l in layers if l.get('type') == 'seal']
        self.assertEqual(len(seals), 1)
        self.assertEqual(seals[0].get('text'), 'NAMETS')
        self.assertEqual(seals[0].get('subtext'), 'OFFICIAL SEAL')
        self.assertFalse(any(l.get('id') == 'watermark' for l in layers))
        hidden = canvas_lib.synthesize_layers({**design, 'show_seal': False}, award=True)['layers']
        self.assertFalse(any(l.get('type') == 'seal' for l in hidden))

        # Legacy logo-as-watermark option still produces a low-opacity crest.
        wm_design = {**design, 'logo_position': 'watermark'}
        wm_layers = canvas_lib.synthesize_layers(wm_design, award=True)['layers']
        wm = next(l for l in wm_layers if l.get('id') == 'watermark')
        self.assertEqual(wm.get('asset'), 'watermark')
        self.assertLessEqual(wm.get('opacity'), 0.12)
        self.assertEqual(wm.get('placement'), 'watermark-center')

    def test_mssn_lockup_side_and_watermark_layers_stay_in_bounds(self):
        from . import canvas as canvas_lib
        from . import certificates as certs
        for orientation in ('landscape', 'portrait'):
            W, H = canvas_lib.CANVAS_SIZES[orientation]
            for logo_pos, mssn_pos in (
                ('top-center', 'beside'), ('top-left', 'beside'),
                ('top-right', 'beside'), ('top-left', 'top-right'),
                ('top-left', 'side-left'), ('top-left', 'side-right'),
            ):
                design = {**certs.DEFAULT_DESIGN, 'orientation': orientation,
                          'logo_position': logo_pos, 'mssn_logo': mssn_pos,
                          'show_logo': True, 'watermark_position': 'none'}
                layers = canvas_lib.synthesize_layers(design, award=True)['layers']
                by_asset = {}
                for layer in layers:
                    self.assertGreaterEqual(layer['x'], 0, (orientation, logo_pos, mssn_pos))
                    self.assertGreaterEqual(layer['y'], 0, (orientation, logo_pos, mssn_pos))
                    self.assertLessEqual(layer['x'] + layer['w'], W + 0.5,
                                         (orientation, logo_pos, mssn_pos, layer['id']))
                    self.assertLessEqual(layer['y'] + layer['h'], H + 0.5,
                                         (orientation, logo_pos, mssn_pos, layer['id']))
                    if layer.get('asset'):
                        by_asset[layer['asset']] = layer
                self.assertIn('mssn', by_asset, (orientation, logo_pos, mssn_pos))
                self.assertIn('logo', by_asset, (orientation, logo_pos, mssn_pos))
                logo, mssn = by_asset['logo'], by_asset['mssn']
                # Crests never overlap one another (lockup has a gap; side /
                # opposite-corner placements are far apart).
                overlap_x = min(logo['x'] + logo['w'], mssn['x'] + mssn['w']) - max(logo['x'], mssn['x'])
                overlap_y = min(logo['y'] + logo['h'], mssn['y'] + mssn['h']) - max(logo['y'], mssn['y'])
                self.assertFalse(overlap_x > 0.5 and overlap_y > 0.5,
                                 (orientation, logo_pos, mssn_pos))

        for position, placement in (
            ('left', 'watermark-left'), ('right', 'watermark-right'),
            ('top-center', 'watermark-top'), ('center', 'watermark-center'),
        ):
            design = {**certs.DEFAULT_DESIGN, 'orientation': 'landscape',
                      'logo_position': 'top-left', 'mssn_logo': 'none',
                      'watermark_position': position,
                      'watermark_asset': 'mssn', 'watermark_size': 300}
            layers = canvas_lib.synthesize_layers(design, award=True)['layers']
            wm = next(l for l in layers if l.get('id') == 'watermark')
            self.assertEqual(wm['asset'], 'mssn')
            self.assertEqual(wm['placement'], placement)
            self.assertEqual(wm['w'], 300)
            self.assertEqual(wm['h'], 300)
            self.assertLessEqual(wm['opacity'], 0.2)
            self.assertGreaterEqual(wm['x'], 0)
            self.assertLessEqual(wm['x'] + wm['w'], 1123.5)

    def test_content_layers_never_overlap_across_presets_and_placements(self):
        """Core text, token, signature, QR and seal lanes stay disjoint.

        Only the faint background watermark is allowed to sit behind content.
        """
        from . import canvas as canvas_lib
        from . import certificates as certs

        def overlaps(a, b):
            dx = min(a['x'] + a['w'], b['x'] + b['w']) - max(a['x'], b['x'])
            dy = min(a['y'] + a['h'], b['y'] + b['h']) - max(a['y'], b['y'])
            return dx > 0.5 and dy > 0.5

        combos = (
            ('top-center', 'beside'), ('top-center', 'none'),
            ('top-left', 'beside'), ('top-left', 'top-right'),
            ('top-left', 'side-left'), ('top-left', 'side-right'),
            ('top-right', 'beside'), ('top-right', 'none'),
        )
        for orientation in ('landscape', 'portrait'):
            W, H = canvas_lib.CANVAS_SIZES[orientation]
            for preset in certs.CERTIFICATE_TEMPLATES:
                for logo_pos, mssn_pos in combos:
                    design = {**certs.DEFAULT_DESIGN, **preset['design'],
                              'orientation': orientation, 'template': preset['id'],
                              'logo_position': logo_pos, 'mssn_logo': mssn_pos,
                              'show_logo': True, 'watermark_position': 'none'}
                    layers = canvas_lib.synthesize_layers(design, award=True)['layers']
                    content = [
                        l for l in layers
                        if l['type'] != 'shape'
                        and not (l['type'] == 'image' and str(l.get('placement') or '').startswith('watermark'))
                    ]
                    ctx = (orientation, preset['id'], logo_pos, mssn_pos)
                    for layer in content:
                        self.assertGreaterEqual(layer['x'], 0, (ctx, layer['id']))
                        self.assertGreaterEqual(layer['y'], 0, (ctx, layer['id']))
                        self.assertLessEqual(layer['x'] + layer['w'], W + 0.5, (ctx, layer['id']))
                        self.assertLessEqual(layer['y'] + layer['h'], H + 0.5, (ctx, layer['id']))
                    for i in range(len(content)):
                        for j in range(i + 1, len(content)):
                            self.assertFalse(
                                overlaps(content[i], content[j]),
                                (ctx, content[i]['id'], content[j]['id']))

    def test_super_admin_site_default_persists_and_is_protected(self):
        from . import awards
        from .models import CertificateCanvasDesign
        manager = self._client_for(self.manager)
        owner = self._client_for(self.owner)
        # First studio access seeds the built-in presets.
        self.assertEqual(manager.get('/api/v1/admin/islam/certificate-studio').status_code, 200)

        r = manager.post('/api/v1/admin/islam/certificate-designs',
                         data=json.dumps({'name': 'Gold Honours',
                                          'description': 'Pinned template',
                                          'config': self._config()}),
                         content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        design = r.json()['design']
        design_id = design['id']

        # Designers cannot pin the default; only a super admin can.
        r = manager.post(
            f'/api/v1/admin/islam/certificate-designs/{design_id}/set-default',
            data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 403)

        r = owner.post(
            f'/api/v1/admin/islam/certificate-designs/{design_id}/set-default',
            data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        body = r.json()
        self.assertEqual(body['default_design_id'], design_id)
        self.assertEqual(body['default_design_name'], 'Gold Honours')
        self.assertTrue(body['design']['is_site_default'])
        flagged = [d for d in body['designs'] if d.get('is_site_default')]
        self.assertEqual([d['id'] for d in flagged], [design_id])

        # A fresh studio boot opens on the saved default and flags it as saved.
        boot = manager.get('/api/v1/admin/islam/certificate-studio').json()
        self.assertEqual(boot['default_design_id'], design_id)
        self.assertEqual(boot['default_design_name'], 'Gold Honours')
        self.assertTrue(boot['default_is_saved'])
        self.assertFalse(boot['can_set_default'])
        self.assertTrue(owner.get('/api/v1/admin/islam/certificate-studio').json()['can_set_default'])

        # The custom default stays editable, but cannot be deleted while pinned.
        cfg = self._config(title='Certificate of Service')
        r = manager.post(f'/api/v1/admin/islam/certificate-designs/{design_id}',
                         data=json.dumps({'name': 'Gold Honours',
                                          'config': cfg}),
                         content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        r = manager.post(
            f'/api/v1/admin/islam/certificate-designs/{design_id}/delete',
            data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 409)
        self.assertTrue(CertificateCanvasDesign.objects.get(pk=design_id).is_site_default)

        # Pinning another design moves the flag and the boot default.
        other = next(d for d in awards.list_designs()
                     if d['is_default'] and d['id'] != design_id)
        r = owner.post(
            f"/api/v1/admin/islam/certificate-designs/{other['id']}/set-default",
            data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertFalse(CertificateCanvasDesign.objects.get(pk=design_id).is_site_default)
        self.assertTrue(CertificateCanvasDesign.objects.get(pk=other['id']).is_site_default)
        boot = manager.get('/api/v1/admin/islam/certificate-studio').json()
        self.assertEqual(boot['default_design_id'], other['id'])
        self.assertEqual(boot['default_design_name'], other['name'])

        # Plain users cannot touch the design endpoints at all.
        r = self._client_for(self.plain).post(
            f'/api/v1/admin/islam/certificate-designs/{design_id}/set-default',
            data='{}', content_type='application/json')
        self.assertEqual(r.status_code, 403)


# ---------------------------------------------------------------------------
# Smart shared Verse of the Day + Hijri themes
# ---------------------------------------------------------------------------
class VotdThemeTests(TestCase):
    @staticmethod
    def _hijri(month, day):
        return {
            'gregorian': '2026-12-25', 'weekday': 'Friday',
            'day': day, 'month': month, 'year': 1448,
            'month_name': 'Rajab', 'month_ar': 'رَجَب',
            'formatted': f'{day} Rajab 1448 AH', 'short': f'{day} Rajab 1448',
            'source': 'aladhan',
        }

    def _theme(self, month, day, on):
        from .api import _votd_theme
        return _votd_theme(self._hijri(month, day), on)

    def test_ramadan_laylat_al_qadr_and_eids(self):
        # Saturday 21 Mar 2026 is not a Friday.
        sat = date(2026, 3, 21)
        cases = [
            ((9, 10), 'ramadan'),
            ((9, 27), 'laylat_al_qadr'),
            ((10, 1), 'eid_fitr'),
            ((12, 10), 'eid_adha'),
            ((12, 11), 'tashreeq'),
            ((12, 9), 'arafah'),
            ((12, 3), 'dhul_hijjah'),
            ((1, 10), 'ashura'),
            ((1, 9), 'tasua'),
            ((1, 15), 'muharram'),
            ((8, 4), 'shaban'),
            ((7, 4), 'rajab'),
            ((11, 4), 'dhul_qadah'),
            ((4, 14), 'white_days'),
        ]
        for (m, d), expected in cases:
            with self.subTest(month=m, day=d):
                theme, occasion = self._theme(m, d, sat)
                self.assertEqual(theme['key'], expected)
                self.assertIsNone(occasion)
                self.assertTrue(theme['hadith']['text'])
                self.assertTrue(theme['hadith']['source'])

    def test_monday_thursday_and_daily(self):
        monday = date(2026, 12, 28)
        wednesday = date(2026, 12, 30)
        t, _ = self._theme(4, 4, monday)
        self.assertEqual(t['key'], 'monday_thursday')
        t, _ = self._theme(4, 4, wednesday)
        self.assertEqual(t['key'], 'daily')

    def test_friday_leads_with_al_kahf_and_prompt(self):
        friday = date(2026, 12, 25)
        t, occ = self._theme(7, 15, friday)
        self.assertEqual(t['key'], 'friday')
        self.assertIsNone(occ)
        self.assertEqual(t['accent'], 'gold')
        self.assertIn('10', t['prompt']['title'])
        self.assertEqual(t['prompt']['url'], '/islam/quran/18')
        self.assertIn('Dajjal', t['prompt']['text'])
        self.assertIn('Sahih Muslim', t['prompt']['hadith_source'])

    def test_friday_keeps_the_occasion_for_major_days(self):
        friday = date(2026, 12, 25)
        t, occ = self._theme(10, 1, friday)
        self.assertEqual(t['key'], 'friday')
        self.assertEqual(occ['key'], 'eid_fitr')
        t, occ = self._theme(9, 1, friday)
        self.assertEqual(t['key'], 'friday')
        self.assertEqual(occ['key'], 'ramadan')

    def test_build_votd_friday_uses_kahf_verse_and_hijri(self):
        from django.core.cache import cache
        from .api import build_votd
        cache.clear()
        friday = date(2026, 12, 25)
        with mock.patch('core.hijri.hijri_for', return_value=self._hijri(7, 16)):
            out = build_votd(friday, 0)
        self.assertTrue(out['is_friday'])
        self.assertEqual(out['theme']['key'], 'friday')
        self.assertEqual(out['verse']['surah'], 18)
        self.assertTrue(1 <= out['verse']['ayah'] <= 10)
        self.assertIn('10', out['theme']['prompt']['title'])
        self.assertEqual(out['theme']['prompt']['url'], '/islam/quran/18')
        self.assertEqual(out['hijri']['formatted'], '16 Rajab 1448 AH')
        self.assertEqual(out['slot_key'], '2026-12-25:0')

    def test_build_votd_rotates_between_12h_slots(self):
        from django.core.cache import cache
        from .api import build_votd
        cache.clear()
        day = date(2026, 12, 29)
        hijri = self._hijri(7, 20)
        hijri['weekday'] = 'Tuesday'
        with mock.patch('core.hijri.hijri_for', return_value=hijri):
            morning = build_votd(day, 0)
            evening = build_votd(day, 1)
        self.assertEqual(morning['slot_key'], '2026-12-29:0')
        self.assertEqual(evening['slot_key'], '2026-12-29:1')
        self.assertEqual(morning['changes_at'], '2026-12-29T12:00:00')
        self.assertEqual(evening['changes_at'], '2026-12-30T00:00:00')
        self.assertNotEqual(morning['verse']['reference'], evening['verse']['reference'])
        self.assertEqual(morning['theme']['key'], evening['theme']['key'])


class VotdEndpointTests(TestCase):
    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.client = Client()

    def test_endpoint_is_shared_cached_and_has_cache_headers(self):
        from . import api as islam_api
        real_build = islam_api.build_votd
        with mock.patch('core.hijri._fetch_aladhan', return_value=(1448, 7, 20)), \
                mock.patch.object(islam_api, 'build_votd', side_effect=real_build) as build:
            first = self.client.get('/api/v1/islam/votd')
            second = self.client.get('/api/v1/islam/votd')
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(build.call_count, 1)
        body = first.json()
        for key in ('date', 'slot', 'slot_key', 'changes_at', 'weekday',
                    'is_friday', 'hijri', 'theme', 'occasion', 'verse'):
            self.assertIn(key, body)
        self.assertTrue(body['hijri']['formatted'].endswith('AH'))
        self.assertIn('public', first['Cache-Control'])
        self.assertIn('max-age=', first['Cache-Control'])
        self.assertEqual(first.json(), second.json())


class ExtraLessonTests(TestCase):
    def test_one_lesson_can_be_written_on_its_own(self):
        from io import StringIO
        from django.core.management import call_command
        from .models import IslamQuiz, IslamUnit
        call_command('seed_study_hub', level=4, lesson=['Tajweed basics'], stdout=StringIO())
        lessons = IslamUnit.objects.filter(content_type=IslamUnit.TYPE_LESSON)
        self.assertEqual([u.title for u in lessons], ['Tajweed basics'])
        self.assertIn('قُطْبُ جَدٍّ', lessons[0].body_md)
        self.assertEqual(IslamQuiz.objects.get(title__icontains='Level 4 exam').questions.count(), 20)

    def test_new_lesson_quizzes_are_well_formed(self):
        from .lesson_packs.extra import PACKS
        for title, pack in PACKS.items():
            places = set()
            for q in pack['quiz']:
                self.assertEqual(len(set(q['options'])), 4, title)
                places.add(q['correct_index'])
                self.assertIn(q['section'], [b[0] for b in pack['beats']] + ['What this asks of you', 'Practise this week'])
            self.assertGreater(len(places), 1, title)
