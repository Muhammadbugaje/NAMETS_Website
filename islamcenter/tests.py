import json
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
        self.assertEqual(units.count(), 34)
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
