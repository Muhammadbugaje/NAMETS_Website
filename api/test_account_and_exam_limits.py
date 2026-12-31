"""Suspended accounts, password guessing and late exams: audit items 1.5, 1.7, 1.9."""
import json
from datetime import timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone

from academics.models import CBTCourse, QuestionBank
from core.models import SiteSettings
from core.supabase_auth import issue_django_token, user_for_claims


class JsonCase(TestCase):
    def setUp(self):
        cache.clear()

    def post(self, path, **data):
        return self.client.post(f'/api/v1{path}', json.dumps(data), content_type='application/json')


class SuspendedAccountTests(JsonCase):
    def setUp(self):
        super().setUp()
        self.user = get_user_model().objects.create_user(email='m@example.org', password='Right-pass-9')

    def profile(self, token):
        return self.client.get('/api/v1/workspace/profile',
                               headers={'authorization': f'Bearer {token}'}).status_code

    def test_token_stops_working_when_suspended_and_returns_after(self):
        token = issue_django_token(self.user)
        self.assertEqual(self.profile(token), 200)
        get_user_model().objects.filter(pk=self.user.pk).update(is_active=False)
        self.assertEqual(self.profile(token), 401)
        get_user_model().objects.filter(pk=self.user.pk).update(is_active=True)
        self.assertEqual(self.profile(token), 200)

    def test_google_sign_in_does_not_bypass_suspension(self):
        claims = {'email': 'M@example.org', 'email_verified': True,
                  'app_metadata': {'provider': 'google'}}
        self.assertEqual(user_for_claims(claims), self.user)
        get_user_model().objects.filter(pk=self.user.pk).update(is_active=False)
        self.assertIsNone(user_for_claims(claims))
        self.assertEqual(get_user_model().objects.count(), 1)


class PasswordGuessingTests(JsonCase):
    def setUp(self):
        super().setUp()
        for email in ('m@example.org', 'other@example.org'):
            get_user_model().objects.create_user(email=email, password='Right-pass-9')

    def login(self, password, email='m@example.org'):
        return self.post('/auth/login', email=email, password=password)

    def test_guessing_is_stopped_for_that_account_only(self):
        self.assertEqual({self.login(f'wrong-{i}').status_code for i in range(10)}, {401})
        blocked = self.login('Right-pass-9')
        self.assertEqual(blocked.status_code, 429)
        self.assertIn('Please wait 15 minutes', blocked.json()['detail'])
        self.assertTrue(blocked['Retry-After'])
        self.assertEqual(self.login('Right-pass-9', 'other@example.org').status_code, 200)

    def test_a_correct_password_clears_the_count(self):
        for _ in range(3):
            for i in range(6):
                self.login(f'wrong-{i}')
            self.assertEqual(self.login('Right-pass-9').status_code, 200)

    def test_reset_emails_are_limited_without_revealing_accounts(self):
        with mock.patch('ict.services.send_password_reset_email') as send:
            replies = [self.post('/auth/forgot-password', email='m@example.org') for _ in range(8)]
            ghost = self.post('/auth/forgot-password', email='nobody@example.org')
        self.assertEqual(send.call_count, 3)
        self.assertEqual({(r.status_code, r.content) for r in replies + [ghost]}, {(200, ghost.content)})


class LateExamTests(JsonCase):
    def setUp(self):
        super().setUp()
        SiteSettings.objects.create(cbt_enabled=True)
        course = CBTCourse.objects.create(name='Fiqh', slug='fiqh')
        for i in range(5):
            QuestionBank.objects.create(
                course=course, question_text=f'Question {i}?', option_a='Right', option_b='B',
                option_c='C', option_d='D', correct_option='a', difficulty='easy', is_active=True)
        self.start = self.post('/cbt/start', course='fiqh', num_questions=5,
                               student_name='S', student_email='s@example.org').json()
        self.key = self.start['session_key']
        self.all_right = {str(q['id']): 'a' for q in self.start['questions']}

    def begin(self):
        payload = self.post(f'/cbt/{self.key}/begin').json()
        self.limit = payload['time_limit_seconds']
        return payload

    def after(self, seconds):
        return mock.patch('academics.cbt_views.timezone.now',
                          return_value=timezone.now() + timedelta(seconds=seconds))

    def test_late_submission_scores_only_saved_answers(self):
        self.begin()
        first = next(iter(self.all_right))
        self.assertTrue(self.post(f'/cbt/{self.key}/answers', answers={first: 'a'}).json()['saved'])
        with self.after(self.limit + 20 * 60):
            self.assertEqual(
                self.post(f'/cbt/{self.key}/answers', answers=self.all_right).status_code, 403)
            result = self.post(f'/cbt/{self.key}/submit', answers=self.all_right).json()
        self.assertEqual((result['score'], result['total'], result['expired']), (1, 5, True))

    def test_auto_submit_at_time_up_still_counts(self):
        self.begin()
        with self.after(self.limit + 5):
            result = self.post(f'/cbt/{self.key}/submit', answers=self.all_right).json()
        self.assertEqual((result['score'], result['expired']), (5, False))

    def test_questions_and_submission_wait_for_the_timer(self):
        self.assertEqual({q['text'] for q in self.start['questions']}, {''})
        self.assertNotIn('Right', json.dumps(self.start))
        for action in ('answers', 'submit'):
            self.assertEqual(
                self.post(f'/cbt/{self.key}/{action}', answers=self.all_right).status_code, 409)
        self.assertIn('Question', self.begin()['questions'][0]['text'])
