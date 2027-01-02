"""Names, registration numbers, marks and claimers' contacts need a sign-in."""
import json
from datetime import date

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase

from academics.models import Course, Evaluation, Result, Tutor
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
            email='member@example.com', password='pw123456', matric_number='U22EE9999'))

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

    def member(self, email='member@example.com', **fields):
        return get_user_model().objects.create_user(email=email, password='pw123456', **fields)

    def names(self, user):
        self.client.force_login(user)
        rows = self.client.get(self.private[0]).json()['results']
        return [row['student_name'] for row in rows]

    def list_pages(self):
        return (self.pages[0], '/academics/courses/circuits/results/', '/academics/results/',
                '/academics/students/search/?q=U22EE9999')

    def test_a_member_sees_their_own_row_only(self):
        Result.objects.create(evaluation=self.exam, student_name='Musa Another',
                              registration_number='U22EE1111', marks_obtained='40', grade='D')
        owner = self.member(matric_number='u22ee9999')
        self.assertEqual(self.names(owner), ['Zainab Testcase'])
        for url in self.list_pages():
            page = self.client.get(url)
            self.assertContains(page, '87.50', msg_prefix=url)
            self.assertNotContains(page, 'Musa Another', msg_prefix=url)
        self.assertEqual(self.client.get('/api/v1/results').json()['count'], 1)

        stranger = self.member('stranger@example.com')
        self.assertEqual(self.names(stranger), [])
        for url in self.list_pages():
            self.assertNotContains(self.client.get(url), '87.50', msg_prefix=url)
        self.assertEqual(self.client.get('/api/v1/results').json()['count'], 0)

    def test_exco_superadmin_and_office_holders_see_everyone(self):
        from accounts.models import Office, OfficeAssignment
        from django.contrib.auth.models import Permission
        office = Office.objects.create(name='Results office')
        office.permissions.add(Permission.objects.get(
            codename='view_result', content_type__app_label='academics'))
        holder = self.member('holder@example.com')
        OfficeAssignment.objects.create(user=holder, office=office, is_active=True)
        for user in (holder, self.member('exco@example.com', kind='exco'),
                     self.member('boss@example.com', is_superuser=True)):
            self.assertEqual(self.names(user), ['Zainab Testcase'], user.email)

    def test_a_tutor_sees_their_own_course_and_no_other(self):
        other = Evaluation.objects.create(
            course=Course.objects.create(name='Drawing', slug='drawing'),
            title='Other exam', date=date(2026, 5, 1), total_marks=100)
        Result.objects.create(evaluation=other, student_name='Musa Another',
                              registration_number='U22EE1111', marks_obtained='40')
        Tutor.objects.create(name='T', email='tutor@example.com').courses.add(self.exam.course)
        tutor = self.member('tutor@example.com')
        # Anyone can sign up with this address: unconfirmed, it opens nothing.
        self.assertEqual(self.names(tutor), [])
        tutor.email_verified = True
        tutor.save()
        self.assertEqual(self.names(tutor), ['Zainab Testcase'])
        self.assertEqual(self.client.get(f'/api/v1/exams/{other.pk}/results').json()['results'], [])

    def test_an_unconfirmed_email_does_not_open_results(self):
        Result.objects.update(student_email='member@example.com')
        user = self.member()
        self.assertEqual(self.names(user), [])
        user.email_verified = True
        user.save()
        self.assertEqual(self.names(user), ['Zainab Testcase'])

    def set_matric(self, number):
        return self.client.post('/api/v1/profile', json.dumps({'matric_number': number}),
                                content_type='application/json')

    def test_matric_numbers_cannot_be_used_to_browse_results(self):
        Result.objects.create(evaluation=self.exam, student_name='Musa Another',
                              registration_number='U22EE1111', marks_obtained='40')
        user = self.member()
        self.client.force_login(user)
        self.assertEqual(self.set_matric('U22EE999').status_code, 200)   # a slip ...
        self.assertEqual(self.set_matric('U22EE9999').status_code, 200)  # ... can be put right
        self.assertEqual(self.set_matric('U22EE1111').status_code, 400)
        self.assertEqual(self.set_matric('').status_code, 400)
        self.assertEqual(self.set_matric('u22ee9999').status_code, 200)
        self.assertEqual(self.names(user), ['Zainab Testcase'])
        self.client.force_login(self.member('thief@example.com'))
        self.assertEqual(self.set_matric('U22EE9999').status_code, 400)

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
