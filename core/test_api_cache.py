"""The shared API cache: fast for everyone, never leaking, never stuck."""
from datetime import timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase

from business.models import ShopItem
from core import api_cache
from core.supabase_auth import issue_django_token
from islamcenter.models import (
    DuaCategory, QuranAyah, QuranEdition, QuranSurah, QuranTranslation, Streak,
)

SHOP = '/api/v1/business'


class ApiCacheTests(TestCase):
    def setUp(self):
        cache.clear()
        self.item = ShopItem.objects.create(
            name='Lab coat', price=5000, quantity_in_stock=3, available_quantity=3,
            is_active=True, is_public=True)
        api_cache.start_new_generation()

    def test_second_visitor_needs_no_database(self):
        first = self.client.get(SHOP)
        self.assertEqual(first['X-Namets-Api-Cache'], 'MISS')
        with self.assertNumQueries(0):
            second = Client().get(SHOP)
        self.assertEqual(second['X-Namets-Api-Cache'], 'HIT')
        self.assertEqual(first.content, second.content)
        self.assertEqual(second['Vary'], 'Accept-Encoding')

    def test_signed_in_members_share_it_too(self):
        user = get_user_model().objects.create_user(email='m@example.org', password='x')
        self.client.get(SHOP)
        with self.assertNumQueries(0):
            Client().get(SHOP, headers={'authorization': f'Bearer {issue_django_token(user)}'})

    def test_an_edit_shows_at_once(self):
        self.client.get(f'/api/v1/business/shop/{self.item.pk}')
        self.item.name = 'Safety boots'
        self.item.save()
        self.assertContains(self.client.get(f'/api/v1/business/shop/{self.item.pk}'), 'Safety boots')

    def test_ordinary_activity_does_not_empty_it(self):
        self.client.get(SHOP)
        get_user_model().objects.create_user(email='new@example.org', password='x')
        self.assertEqual(self.client.get(SHOP)['X-Namets-Api-Cache'], 'HIT')

    def test_an_aged_answer_is_rebuilt_by_one_request_only(self):
        self.client.get(SHOP)
        later = api_cache.time.time() + api_cache.FRESH_SECONDS + 1
        with mock.patch('core.api_cache.time.time', return_value=later):
            with mock.patch('core.api_cache.cache.add', return_value=False):
                self.assertEqual(self.client.get(SHOP)['X-Namets-Api-Cache'], 'HIT')
            self.assertEqual(self.client.get(SHOP)['X-Namets-Api-Cache'], 'MISS')

    def test_unchanged_answers_send_no_body(self):
        for encoding in ('gzip', ''):
            tag = Client(headers={'accept-encoding': encoding}).get(SHOP)['ETag']
            again = Client(headers={'accept-encoding': encoding}).get(
                SHOP, headers={'if-none-match': tag})
            self.assertEqual((again.status_code, again.content), (304, b''))

    def test_each_visitor_gets_their_own_form_cookie(self):
        self.client.get(SHOP)
        a, b = Client().get(SHOP), Client().get(SHOP)
        self.assertNotEqual(a.cookies['csrftoken'].value, b.cookies['csrftoken'].value)
        strict = Client(enforce_csrf_checks=True)
        token = strict.get(SHOP).cookies['csrftoken'].value
        r = strict.post('/business/lookup/', {
            'lookup_type': 'code', 'code': 'X', 'email': 'a@example.org',
            'csrfmiddlewaretoken': token})
        self.assertEqual(r.status_code, 200)

    def test_islam_center_is_rebuilt_once_a_day_or_after_an_edit(self):
        category = DuaCategory.objects.create(slug='night', title='Night')
        path = '/api/v1/islam/duas/categories'
        self.assertEqual(self.client.get(path)['X-Namets-Api-Cache'], 'MISS')
        # Edits elsewhere, and the clock within the day, do not touch it.
        self.item.save()
        later = api_cache.time.time() + api_cache.FRESH_SECONDS * 20
        with mock.patch('core.api_cache.time.time', return_value=later), self.assertNumQueries(0):
            self.assertEqual(Client().get(path)['X-Namets-Api-Cache'], 'HIT')
        tomorrow = api_cache.timezone.localdate() + timedelta(days=1)
        with mock.patch('core.api_cache.timezone.localdate', return_value=tomorrow):
            self.assertEqual(Client().get(path)['X-Namets-Api-Cache'], 'MISS')
            self.assertEqual(Client().get(path)['X-Namets-Api-Cache'], 'HIT')
            category.title = 'Night duas'
            category.save()
            self.assertContains(Client().get(path), 'Night duas')

    def test_learning_activity_leaves_the_islam_center_cached(self):
        path = '/api/v1/islam/duas/categories'
        self.client.get(path)
        user = get_user_model().objects.create_user(email='learner@example.org', password='x')
        Streak.objects.create(user=user)
        self.assertEqual(Client().get(path)['X-Namets-Api-Cache'], 'HIT')

    def test_personal_answers_are_never_shared_or_public(self):
        user = get_user_model().objects.create_superuser(email='s@example.org', password='x')
        headers = {'authorization': f'Bearer {issue_django_token(user)}'}
        for path in ('/tasks', '/tasks/people', '/tutor/cbt/courses', '/certificates/mine',
                     '/islam/certificates', '/dashboard', '/admin/members', '/messages/threads'):
            r = self.client.get(f'/api/v1{path}', headers=headers)
            self.assertEqual(r.status_code, 200, path)
            self.assertIn('private', r['Cache-Control'], path)
            self.assertFalse(r.has_header(api_cache.SHARED_HEADER), path)

    def test_answers_that_depend_on_the_caller_are_left_out(self):
        for path in ('/cbt/abc/state', '/cbt/hosted/lookup', '/islam/placement/questions',
                     '/certificates/published', '/health'):
            r = self.client.get(f'/api/v1{path}')
            self.assertFalse(r.has_header(api_cache.SHARED_HEADER), path)
            self.assertNotIn('public', r.get('Cache-Control', ''), path)

    def test_a_long_surah_takes_a_handful_of_queries(self):
        surah = QuranSurah.objects.create(number=2, name_ar='البقرة', name_en='The Cow',
                                          name_translit='Al-Baqarah', verses_count=40)
        edition = QuranEdition.objects.create(slug='en.saheeh', name='Saheeh', language='en')
        other = QuranEdition.objects.create(slug='ha.gumi', name='Gumi', language='ha')
        for n in range(1, 41):
            ayah = QuranAyah.objects.create(surah=surah, number=n, text_uthmani=f'آية {n}')
            for e in (edition, other):
                QuranTranslation.objects.create(ayah=ayah, edition=e, text=f'{e.slug} {n}')
        with self.assertNumQueries(4):
            data = self.client.get('/api/v1/islam/quran/surahs/2').json()
        self.assertEqual(len(data['ayahs']), 40)
        self.assertEqual([t['text'] for t in data['ayahs'][6]['translations']], ['en.saheeh 7'])
