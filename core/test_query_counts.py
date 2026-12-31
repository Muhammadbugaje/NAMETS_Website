"""The numbers these pages show, and how few questions they ask to get them."""
from django.contrib.auth import get_user_model
from django.test import TestCase

from academics.models import CBTAttempt, CBTCourse, QuestionBank
from islamcenter import certificates
from islamcenter.models import IslamQuiz, IslamQuizAttempt


class CbtOverviewTests(TestCase):
    def test_questions_and_attempts_do_not_multiply_each_other(self):
        from types import SimpleNamespace

        from api.api import admin_cbt_overview
        course = CBTCourse.objects.create(name='Fiqh', slug='fiqh')
        for i in range(3):
            QuestionBank.objects.create(course=course, question_text=f'Q{i}', option_a='a', option_b='b',
                                        option_c='c', option_d='d', correct_option='A', is_active=i > 0)
        for _ in range(4):
            CBTAttempt.objects.create(course=course, score=1, total=2)
        boss = get_user_model().objects.create_superuser(email='boss@example.com', password='x')
        with self.assertNumQueries(4):
            data = admin_cbt_overview(SimpleNamespace(user=boss))
        row = data['courses'][0]
        self.assertEqual((row['questions'], row['questions_total'], row['attempts']), (2, 3, 4))
        self.assertEqual((data['stats']['questions'], data['stats']['active_questions'], data['stats']['attempts']), (3, 2, 4))


class PassedLevelsTests(TestCase):
    def test_agrees_with_the_single_level_check(self):
        user = get_user_model().objects.create_user(email='s@example.com', password='x')
        for title, passed in (('Level 2 exam', True), ('Level 3 exam', False), ('Level 4 quiz', True)):
            quiz = IslamQuiz.objects.create(title=title)
            IslamQuizAttempt.objects.create(user=user, quiz=quiz, passed=passed)
        with self.assertNumQueries(1):
            levels = certificates.passed_levels(user)
        self.assertEqual(levels, {2})
        self.assertEqual(levels, {n for n in range(1, 7) if certificates.has_passed_level(user, n)})
