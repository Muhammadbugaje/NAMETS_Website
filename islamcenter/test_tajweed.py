"""The tajweed course, its exam and certificate, and the weekly leaderboard."""
import json
import pathlib
from datetime import timedelta
from unittest import mock

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import SimpleTestCase, TestCase
from django.utils import timezone

from islamcenter import certificates as certs
from islamcenter.models import Certificate, TajweedExam, TajweedMistake, TajweedProgress, UserLevel, XPTransaction
from islamcenter.tajweed import api, course

ROOT = '/api/v1/islam/tajweed'
UNITS = [u['slug'] for s in course.SECTIONS for u in s['units']]


def answer(q):
    return [g[0] for g in q['a']] if q['k'] == 'tap' else q['a']


class CourseTests(SimpleTestCase):
    def test_the_letters_page_has_everything_for_every_letter(self):
        page = course.alphabet()
        letters = {x['t']: x for x in page['letters']}
        self.assertEqual(len(letters), 29)
        self.assertEqual(sorted(c for g in page['groups'] for c in g['letters']), sorted(letters))
        sounds = pathlib.Path(settings.BASE_DIR) / 'static/audio/letters'
        for c, x in letters.items():
            self.assertTrue(x['how'] and x['shape'] and x['mixed'] and x['zone'] in page['zones'], c)
            self.assertTrue(set(x['mixed']) <= set(letters), c)
            for kind in 'n' if c == 'ا' else 'naiu':
                self.assertGreater((sounds / f"{x['code']}-{kind}.mp3").stat().st_size, 1000, c)
            if c == 'ا':
                continue
            self.assertTrue(all(x['places'].values()), c)
            self.assertTrue(x['marks']['a'] and x['marks']['u'] and x['marks']['o'], c)
            self.assertIn(c, x['places']['m']['t'].replace('أ', 'ء').replace('إ', 'ء').replace('ؤ', 'ء').replace('ئ', 'ء').replace('ىٰ', 'ي'), c)
        self.assertEqual(set(page['traits']['sun']['letters']) | set(page['traits']['moon']['letters']), set(letters) - {'ا'})

    def test_every_lesson_builds_with_valid_answers(self):
        for key in course.path():
            _, hearts, exercises = course.build(key, 3)
            self.assertGreaterEqual(len(exercises), 3, key)
            self.assertIn(hearts, (3, 5))
            for e in exercises:
                if e['k'] == 'pick':
                    self.assertTrue(0 <= e['a'] < len(e['options']), key)
                    self.assertEqual(len({json.dumps(o, sort_keys=True) for o in e['options']}), len(e['options']), key)
                if e['k'] == 'sort':
                    self.assertEqual(len(e['a']), len(e['items']), key)
                if e['k'] in api.GRADED:
                    self.assertTrue(course.right(e, answer(e)), key)

    def test_the_same_seed_gives_the_same_lesson(self):
        self.assertEqual(course.build('throat/1', 4), course.build('throat/1', 4))

    def test_the_exam_has_forty_questions_and_hides_its_answers(self):
        qs = course.exam(99)
        self.assertEqual(len(qs), course.EXAM_LENGTH)
        for q in qs:
            shown = course.hide_answers(q)
            self.assertNotIn('a', shown)
            self.assertNotIn('why', shown)


class TajweedTests(TestCase):
    def setUp(self):
        cache.clear()
        U = get_user_model()
        self.user = U.objects.create_user(email='learner@example.com', password='pass12345', first_name='Maryam', last_name='Yusuf')
        self.other = U.objects.create_user(email='other@example.com', password='pass12345', first_name='Umar', last_name='Bello')
        self.client.force_login(self.user)

    def send(self, path, body=None):
        return self.client.post(ROOT + path, json.dumps(body or {}), content_type='application/json')

    def do(self, key, mistakes=(), slow=True):
        r = self.send('/start', {'key': key, 'seed': 0})
        self.assertEqual(r.status_code, 200, r.content)
        later = timezone.now() + timedelta(minutes=5)
        body = {'ticket': r.json()['ticket'], 'mistakes': list(mistakes)}
        if not slow:
            return self.send('/finish', body)
        with mock.patch.object(api.timezone, 'now', return_value=later):
            return self.send('/finish', body)

    def graded(self, key):
        return [i for i, e in enumerate(course.build(key, 0)[2]) if e['k'] in api.GRADED]

    def clear_all(self):
        TajweedProgress.objects.bulk_create([TajweedProgress(user=self.user, lesson=f'{u}/test', stars=2) for u in UNITS])

    def test_lessons_open_in_order(self):
        first = course.path()[0]
        slug = first.split('/')[0]
        self.assertEqual(self.send('/start', {'key': f'{slug}/2'}).status_code, 403)
        self.assertEqual(self.send('/start', {'key': f'{UNITS[1]}/1'}).status_code, 403)
        self.assertEqual(self.do(first).json()['stars'], 3)
        self.assertEqual(self.send('/start', {'key': f'{slug}/2'}).status_code, 200)
        self.assertEqual(self.send('/start', {'key': 'nothing/1'}).status_code, 404)

    def test_a_ticket_works_once_and_only_for_its_owner(self):
        ticket = self.send('/start', {'key': course.path()[0]}).json()['ticket']
        self.client.force_login(self.other)
        self.assertEqual(self.send('/finish', {'ticket': ticket}).status_code, 400)
        self.client.force_login(self.user)
        self.assertEqual(self.send('/finish', {'ticket': ticket}).status_code, 200)
        self.assertEqual(self.send('/finish', {'ticket': ticket}).status_code, 400)

    def test_rushed_lessons_earn_nothing(self):
        self.assertEqual(self.do(course.path()[0], slow=False).json()['xp'], 0)

    def test_repeats_earn_a_little_and_then_stop(self):
        key = course.path()[0]
        self.assertEqual(self.do(key).json()['xp'], 15)
        got = [self.do(key).json()['xp'] for _ in range(8)]
        self.assertEqual(got, [5] * 6 + [0] * 2)

    def test_a_failed_test_does_not_open_the_next_unit(self):
        key = f'{UNITS[0]}/test'
        r = self.do(key, self.graded(key)[:3]).json()
        self.assertFalse(r['passed'])
        self.assertFalse(TajweedProgress.objects.filter(lesson=key).exists())
        self.assertTrue(self.do(key, self.graded(key)[:2]).json()['passed'])
        self.assertEqual(self.send('/start', {'key': f'{UNITS[1]}/1'}).status_code, 200)

    def test_mistakes_come_back_for_review(self):
        key = course.path()[0]
        self.do(key, self.graded(key)[:2])
        rows = self.client.get(f'{ROOT}/review').json()['exercises']
        self.assertEqual(len(rows), 2)
        ticket = self.send('/start', {'key': 'review'}).json()['ticket']
        r = self.send('/finish', {'ticket': ticket, 'fixed': [rows[0]['id']]}).json()
        self.assertEqual(r['left'], 1)
        self.assertEqual(TajweedMistake.objects.count(), 1)

    def test_exam_is_closed_until_every_unit_is_done(self):
        self.assertEqual(self.send('/exam/start').status_code, 403)

    def test_passing_the_exam_asks_for_a_certificate(self):
        self.clear_all()
        start = self.send('/exam/start').json()
        self.assertNotIn('"a":', json.dumps(start['questions']))
        self.assertEqual(self.send('/exam/start').json()['id'], start['id'])
        row = TajweedExam.objects.get(pk=start['id'])
        r = self.send('/exam/submit', {'id': row.pk, 'answers': [answer(q) for q in course.exam(row.seed)]}).json()
        self.assertEqual(r['percent'], 100)
        self.assertTrue(r['certificate']['number'].startswith('NAMETS-TJ-'))
        cert = Certificate.objects.get(pk=r['certificate']['id'])
        self.assertEqual(certs.certificate_level(cert), certs.TAJWEED_LEVEL)
        self.assertNotEqual(cert.status, 'approved')
        self.assertEqual(self.client.get(f'/api/v1/islam/certificates/{cert.pk}/download').status_code // 100, 4)
        self.assertEqual(self.send('/exam/submit', {'id': row.pk, 'answers': []}).status_code, 409)
        self.assertEqual(self.client.get(f'{ROOT}/me').json()['certificate']['number'], cert.number)
        from islamcenter.documents import render_certificate_pdf
        self.assertTrue(bytes(render_certificate_pdf(cert)).startswith(b'%PDF'))

    def test_a_failed_exam_gives_no_certificate_and_three_tries_a_day(self):
        self.clear_all()
        for _ in range(3):
            pk = self.send('/exam/start').json()['id']
            r = self.send('/exam/submit', {'id': pk, 'answers': []}).json()
            self.assertFalse(r['passed'])
        self.assertFalse(Certificate.objects.exists())
        self.assertEqual(self.send('/exam/start').status_code, 429)

    def xp(self, user, amount, days=0):
        t = XPTransaction.objects.create(user=user, amount=amount, reason='tajweed')
        XPTransaction.objects.filter(pk=t.pk).update(created_at=api._week_start() - timedelta(days=days) if days else timezone.now())

    def test_leaderboard_order_winner_and_opting_out(self):
        self.xp(self.user, 50)
        self.xp(self.other, 80)
        self.xp(self.user, 30, days=3)
        self.xp(self.other, 20, days=3)
        b = self.client.get(f'{ROOT}/board').json()
        self.assertEqual([r['name'] for r in b['rows']], ['Umar B.', 'Maryam Y.'])
        self.assertEqual(b['me']['rank'], 2)
        self.assertTrue(b['winner']['me'])
        self.assertNotIn('example.com', json.dumps(b))
        self.client.logout()
        self.assertEqual(self.client.get(f'{ROOT}/winner').json()['winner']['name'], 'Maryam')
        self.assertEqual(self.client.get(f'{ROOT}/board').status_code, 401)
        self.client.force_login(self.user)
        self.send('/board/listed', {'listed': False})
        self.assertFalse(UserLevel.objects.get(user=self.user).on_leaderboard)
        b = self.client.get(f'{ROOT}/board').json()
        self.assertEqual([r['name'] for r in b['rows']], ['Umar B.'])
        self.assertEqual(b['winner']['name'], 'Umar B.')

    def test_learning_again_does_not_repeat_xp(self):
        from islamcenter.api import _award_xp
        self.assertEqual(_award_xp(self.user, 10, 'tajweed', 'tajweed', 'x'), 10)
        self.assertEqual(_award_xp(self.user, 10, 'tajweed', 'tajweed', 'x'), 0)
        self.assertEqual(sum(XPTransaction.objects.values_list('amount', flat=True)), 10)
