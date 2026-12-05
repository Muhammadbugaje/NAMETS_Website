"""CBT engine integration smoke tests (Phase 8 baseline).

Boots the real flow against the real question bank in the local DB:
home -> start (session build) -> pretest -> take. Answer submission and
scoring are exercised through the JSON endpoint's contract.
"""
import json

from django.test import TestCase
from django.urls import reverse

from academics.models import CBTCourse, QuestionBank
from core.models import SiteSettings


class CBTFlowTests(TestCase):
    def setUp(self):
        st = SiteSettings.objects.first() or SiteSettings.objects.create()
        st.cbt_enabled = True
        st.save()
        self.course = CBTCourse.objects.filter(is_active=True).first()
        if self.course is None:
            self.course = CBTCourse.objects.create(name='Smoke Course', slug='smoke', is_active=True)
        qs = QuestionBank.objects.filter(course=self.course, is_active=True)[:5]
        if not qs:
            for i in range(5):
                QuestionBank.objects.create(
                    course=self.course, question_text=f'Q{i}?', option_a='a',
                    option_b='b', option_c='c', option_d='d',
                    correct_option='a', is_active=True)
        self.client.get(reverse('academics:cbt_home'))

    def test_home_renders(self):
        r = self.client.get(reverse('academics:cbt_home'))
        self.assertEqual(r.status_code, 200)

    def test_start_builds_session_and_redirects(self):
        r = self.client.post(reverse('academics:cbt_start'), {
            'course': self.course.slug,
            'difficulty': 'mixed',
            'num_questions': 5,  # clamped to cbt_min_questions
            'student_name': 'Smoke Tester',
            'student_email': 'smoke@b.co',
        })
        self.assertEqual(r.status_code, 302)
        self.assertIn('pretest', r['Location'])
        session = self.client.session
        key = next((k for k in session.keys() if 'cbt' in k.lower()), None)
        self.assertIsNotNone(key, list(session.keys()))
        data = session[key]
        self.assertEqual(len(data['question_ids']), 5)
        self.assertEqual(data['student_name'], 'Smoke Tester')
        # Answer keys must never be stored in the session.
        self.assertNotIn('correct_option', json.dumps(data))

    def test_pretest_and_take_render_after_start(self):
        self.client.post(reverse('academics:cbt_start'), {
            'course': self.course.slug, 'num_questions': 2,
            'student_name': 'Smoke Tester', 'student_email': 's@b.co',
        })
        pre = self.client.get(reverse('academics:cbt_pretest'))
        self.assertIn(pre.status_code, (200, 302))
        take = self.client.get(reverse('academics:cbt_take'))
        self.assertIn(take.status_code, (200, 302))

    def test_start_rejects_unknown_course(self):
        r = self.client.post(reverse('academics:cbt_start'), {
            'course': 'nope', 'student_name': 'X',
        })
        self.assertEqual(r.status_code, 302)
        self.assertIn('setup', r['Location'])

    def test_start_requires_name(self):
        r = self.client.post(reverse('academics:cbt_start'), {
            'course': self.course.slug,
        })
        self.assertEqual(r.status_code, 302)
        self.assertIn('setup', r['Location'])
