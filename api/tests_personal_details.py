"""Names, registration numbers, marks and claimers' contacts need a sign-in."""
from datetime import date

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase

from academics.models import Course, Evaluation, Result
from lostfound.models import Item

SECRETS = ('Zainab Testcase', 'U22EE9999', '87.50', 'Kabir Claimer', '08099998888')


class PersonalDetailsTests(TestCase):
    def setUp(self):
        cache.clear()
        course = Course.objects.create(name='Circuits', slug='circuits')
        self.exam = Evaluation.objects.create(
            course=course, title='Mid-term', date=date(2026, 5, 1), total_marks=100)
        Result.objects.create(
            evaluation=self.exam, student_name='Zainab Testcase',
            registration_number='U22EE9999', marks_obtained='87.50', grade='A')
        self.item = Item.objects.create(
            title='Blue cap', description='Found in the mosque', status='claimed',
            claimed_by_name='Kabir Claimer', claimed_by_contact='08099998888')
        self.private = (f'/api/v1/exams/{self.exam.pk}/results',
                        f'/api/v1/lostfound/{self.item.pk}/claim')
        self.public = (f'/api/v1/exams/{self.exam.pk}', f'/api/v1/lostfound/{self.item.pk}',
                       '/api/v1/exams', '/api/v1/lostfound', '/api/v1/home')
        self.pages = (f'/academics/exams/{self.exam.pk}/', f'/lostfound/{self.item.pk}/')

    def sign_in(self):
        self.client.force_login(get_user_model().objects.create_user(
            email='member@example.com', password='pw123456'))

    def assertClean(self, url):
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200, url)
        for secret in SECRETS:
            self.assertNotIn(secret, response.content.decode(), url)

    def test_visitors_never_get_them(self):
        for url in self.public + self.pages:
            self.assertClean(url)
        for url in self.private:
            self.assertEqual(self.client.get(url).status_code, 401, url)

    def test_searching_does_not_reveal_who_sat_the_exam(self):
        url = f'/api/v1/exams/{self.exam.pk}?student='
        self.assertEqual(self.client.get(url + 'Zainab').json(), self.client.get(url + 'Nobody').json())

    def test_members_see_them_and_nothing_keeps_a_copy(self):
        self.sign_in()
        results, claim = (self.client.get(url) for url in self.private)
        self.assertEqual(results.json()['results'][0]['student_name'], 'Zainab Testcase')
        self.assertEqual(claim.json()['claimed_by_contact'], '08099998888')
        for response in (results, claim):
            self.assertIn('no-store', response['Cache-Control'])
            self.assertFalse(response.has_header('X-Namets-Shared'))
        self.assertContains(self.client.get(self.pages[0]), 'Zainab Testcase')
        self.assertContains(self.client.get(self.pages[1]), 'Kabir Claimer')
        # The shared public answer stays clean even when a member asked first.
        for url in self.public:
            self.assertClean(url)
        self.client.logout()
        for url in self.private:
            self.assertEqual(self.client.get(url).status_code, 401, url)
