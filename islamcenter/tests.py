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
