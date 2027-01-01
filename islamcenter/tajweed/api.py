"""Tajweed course, its exam, and the weekly leaderboard for all Study Hub learning.

The lessons are public and the same for everyone, so they are cached. What a
learner has done needs an account.
"""
import random
from datetime import datetime, time, timedelta

from django.core import signing
from django.core.cache import cache
from django.db.models import Count, Max, Sum
from django.db.models.functions import TruncWeek
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError
from ninja.security import django_auth

from core.supabase_auth import DjangoTokenAuth, SupabaseJWTAuth

from ..models import Certificate, Streak, TajweedExam, TajweedMistake, TajweedProgress, UserLevel, XPTransaction
from . import course

router = Router(tags=['tajweed'])
AUTH = [django_auth, SupabaseJWTAuth(), DjangoTokenAuth()]
SEEDS = 20
SALT = 'tajweed-lesson'
REPEATS_A_DAY = 6
EXAMS_A_DAY = 3
GRADED = ('pick', 'tap', 'sort', 'build', 'mouth')


# ---------------------------------------------------------------- the course
@router.get('', auth=None)
def outline(request):
    return {'sections': course.outline(), 'lessons': len(course.path()),
            'zones': {k: {'title': t, 'arabic': a, 'text': x} for k, (t, a, x) in course.ZONES.items()},
            'exam': {'questions': course.EXAM_LENGTH, 'pass': course.EXAM_PASS}}


@router.get('/letters', auth=None)
def letters(request):
    return course.alphabet()


@router.get('/lesson', auth=None)
def lesson(request, key: str, seed: int = 0):
    if not course.exists(key) or not 0 <= seed < SEEDS:
        raise HttpError(404, 'There is no such lesson.')
    title, hearts, exercises = course.build(key, seed)
    return {'key': key, 'seed': seed, 'title': title, 'hearts': hearts, 'exercises': exercises}


def _done(user):
    return dict(TajweedProgress.objects.filter(user=user).values_list('lesson', 'stars'))


def _cleared(done):
    """Units that are finished: the unit test passed, or a later section test."""
    units, upto = set(), -1
    for i, s in enumerate(course.SECTIONS):
        if f"{s['slug']}/jump" in done:
            upto = i
    for i, s in enumerate(course.SECTIONS):
        for u in s['units']:
            if i <= upto or f"{u['slug']}/test" in done:
                units.add(u['slug'])
    return units


def _open(key, done, cleared):
    slug, _, n = key.partition('/')
    if n == 'jump' or slug in cleared:
        return True
    order = [u['slug'] for s in course.SECTIONS for u in s['units']]
    i = order.index(slug)
    if i and order[i - 1] not in cleared:
        return False
    return n in ('1', 'test') or f'{slug}/{int(n) - 1}' in done


def _week_start(day=None):
    day = day or timezone.localdate()
    return timezone.make_aware(datetime.combine(day - timedelta(days=day.weekday()), time.min))


@router.get('/me', auth=AUTH)
def me(request):
    user, done = request.user, _done(request.user)
    cleared = _cleared(done)
    exams = list(TajweedExam.objects.filter(user=user, score__isnull=False).values_list('score', 'total', 'passed'))
    streak = Streak.objects.filter(user=user).first()
    today = timezone.localdate()
    week = XPTransaction.objects.filter(user=user, created_at__gte=_week_start()).aggregate(x=Sum('amount'))['x'] or 0
    cert = Certificate.objects.filter(user=user, metadata__study_level=7).order_by('-id').first()
    total = sum(len(s['units']) for s in course.SECTIONS)
    return {
        'done': done, 'cleared': sorted(cleared), 'mistakes': TajweedMistake.objects.filter(user=user).count(), 'week_xp': week,
        'streak': streak.current if streak and streak.last_active_date and streak.last_active_date >= today - timedelta(days=1) else 0,
        'today': bool(streak and streak.last_active_date == today),
        'exam': {'open': len(cleared) == total, 'passed': any(p for *_, p in exams), 'best': max((round(a * 100 / b) for a, b, _ in exams if b), default=None)},
        'certificate': {'id': cert.pk, 'number': cert.number, 'status': cert.status} if cert else None,
    }


class KeyIn(Schema):
    key: str
    seed: int = 0


@router.post('/start', auth=AUTH)
def start(request, data: KeyIn):
    if data.key != 'review':
        if not course.exists(data.key) or not 0 <= data.seed < SEEDS:
            raise HttpError(404, 'There is no such lesson.')
        done = _done(request.user)
        if not _open(data.key, done, _cleared(done)):
            raise HttpError(403, 'Finish the lesson before this one first.')
    return {'ticket': signing.dumps([request.user.pk, data.key, data.seed, random.getrandbits(40), int(timezone.now().timestamp())], salt=SALT)}


class FinishIn(Schema):
    ticket: str
    mistakes: list[int] = []
    fixed: list[int] = []


@router.post('/finish', auth=AUTH)
def finish(request, data: FinishIn):
    from ..api import _award_xp
    user = request.user
    try:
        pk, key, seed, nonce, began = signing.loads(data.ticket, salt=SALT, max_age=6 * 3600)
    except signing.BadSignature:
        raise HttpError(400, 'This lesson was open too long. Start it again to save it.')
    if pk != user.pk or not cache.add(f'tajweed:ticket:{nonce}', 1, 6 * 3600):
        raise HttpError(400, 'This lesson is already saved.')

    if key == 'review':
        fixed = TajweedMistake.objects.filter(user=user, pk__in=data.fixed[:50])
        n = fixed.count()
        fixed.delete()
        xp = _practice_xp(user, _award_xp) if n else 0
        return {'xp': xp, 'stars': 0, 'passed': True, 'left': TajweedMistake.objects.filter(user=user).count(), **_streak(user)}

    hearts, exercises = course.build(key, seed)[1:]
    rushed = timezone.now().timestamp() - began < len(exercises)     # nobody reads and answers this fast
    wrong = sorted({i for i in data.mistakes if 0 <= i < len(exercises) and exercises[i]['k'] in GRADED})
    for i in wrong[:20]:
        TajweedMistake.objects.get_or_create(user=user, lesson=key, seed=seed, index=i)
    kind = key.partition('/')[2]
    if kind in ('test', 'jump') and len(wrong) >= hearts:
        return {'xp': 0, 'stars': 0, 'passed': False, 'left': TajweedMistake.objects.filter(user=user).count(), **_streak(user)}

    stars = 3 if not wrong else 2 if len(wrong) <= 2 else 1
    row, new = TajweedProgress.objects.get_or_create(user=user, lesson=key, defaults={'stars': stars})
    if not new:
        row.stars, row.times = max(row.stars, stars), row.times + 1
        row.save(update_fields=['stars', 'times', 'last_done'])
    if rushed:
        return {'xp': 0, 'stars': stars, 'passed': True, 'new': new, 'left': TajweedMistake.objects.filter(user=user).count(), **_streak(user)}
    base = {'test': 20, 'jump': 30}.get(kind, 10)
    xp = _award_xp(user, base + (5 if stars == 3 else 0), 'tajweed', 'tajweed', key) if new else _practice_xp(user, _award_xp)
    return {'xp': xp, 'stars': stars, 'passed': True, 'new': new, 'left': TajweedMistake.objects.filter(user=user).count(), **_streak(user)}


def _practice_xp(user, award):
    """A little XP for going over old lessons, a few times a day."""
    day = timezone.localdate().isoformat()
    n = XPTransaction.objects.filter(user=user, ref_type='tajweed-practice', ref_id__startswith=day).count()
    return award(user, 5, 'tajweed', 'tajweed-practice', f'{day}:{n}') if n < REPEATS_A_DAY else award(user, 0, 'tajweed')


def _streak(user):
    s = Streak.objects.filter(user=user).first()
    return {'streak': s.current if s else 0}


@router.get('/review', auth=AUTH)
def review(request):
    """Up to twelve exercises the learner got wrong before."""
    out = []
    for m in TajweedMistake.objects.filter(user=request.user)[:30]:
        try:
            ex = course.build(m.lesson, m.seed)[2][m.index] if course.exists(m.lesson) else None
        except IndexError:
            ex = None
        if not ex or ex['k'] not in GRADED:
            m.delete()          # the course changed since
            continue
        out.append({**ex, 'id': m.pk})
        if len(out) == 12:
            break
    return {'key': 'review', 'seed': 0, 'title': 'Put your mistakes right', 'hearts': 0, 'exercises': out}


# ---------------------------------------------------------------- the exam
@router.post('/exam/start', auth=AUTH)
def exam_start(request):
    user, now = request.user, timezone.now()
    if len(_cleared(_done(user))) < sum(len(s['units']) for s in course.SECTIONS):
        raise HttpError(403, 'Pass every unit test, or the section tests, to open the exam.')
    row = TajweedExam.objects.filter(user=user, score__isnull=True, started_at__gte=now - timedelta(minutes=90)).first()
    if row is None:
        if TajweedExam.objects.filter(user=user, started_at__gte=now - timedelta(days=1)).count() >= EXAMS_A_DAY:
            raise HttpError(429, 'You can take the exam three times a day. Review your mistakes and come back tomorrow.')
        row = TajweedExam.objects.create(user=user, seed=random.randrange(1, 2_000_000_000), total=course.EXAM_LENGTH)
    return {'id': row.pk, 'questions': [course.hide_answers(x) for x in course.exam(row.seed)]}


class ExamIn(Schema):
    id: int
    answers: list


@router.post('/exam/submit', auth=AUTH)
def exam_submit(request, data: ExamIn):
    from .. import certificates as certs
    from ..api import _award_xp
    user = request.user
    row = TajweedExam.objects.filter(pk=data.id, user=user).first()
    if row is None:
        raise HttpError(404, 'That exam was not found.')
    now = timezone.now()
    if row.score is not None or not TajweedExam.objects.filter(pk=row.pk, finished_at=None).update(finished_at=now):
        raise HttpError(409, 'This exam has already been marked.')
    questions = course.exam(row.seed)
    given = (data.answers + [None] * len(questions))[:len(questions)]
    marks = [course.right(q, g) for q, g in zip(questions, given)]
    row.score, row.total, row.finished_at = sum(marks), len(questions), now
    row.passed = row.score * 100 >= course.EXAM_PASS * row.total
    row.save(update_fields=['score', 'total', 'passed', 'finished_at'])
    cert = None
    if row.passed:
        _award_xp(user, 100, 'tajweed', 'tajweed', 'exam')
        certs.issue_level_certificate_pending(user, certs.TAJWEED_LEVEL, score=round(row.score * 100 / row.total, 1))
        try:
            c = certs.request_certificate(user, certs.TAJWEED_LEVEL)
            cert = {'id': c.pk, 'number': c.number, 'status': c.status}
        except certs.CertificateError:
            pass
    return {'score': row.score, 'total': row.total, 'percent': round(row.score * 100 / row.total), 'passed': row.passed, 'certificate': cert,
            'review': [{**q, 'given': g, 'right': ok} for q, g, ok in zip(questions, given, marks)]}


# ---------------------------------------------------------------- the leaderboard
def _listed(since, until=None):
    rows = XPTransaction.objects.filter(created_at__gte=since, amount__gt=0, user__is_active=True).exclude(user__islam_level__on_leaderboard=False)
    return rows.filter(created_at__lt=until) if until else rows


def _name(first, last, email=''):
    """First name and one initial, never an email address."""
    first, last = (first or '').strip().title(), (last or '').strip()
    return f'{first} {last[0].upper()}.' if first and last else first or 'A learner'


WHO = ('user_id', 'user__first_name', 'user__last_name')


def _past_winners():
    """The learner with the most XP in each of the last eight full weeks."""
    this_week = _week_start()
    key = f'tajweed:winners:{this_week:%Y%m%d}'
    found = cache.get(key)
    if found is None:
        tz = timezone.get_current_timezone()
        rows = (_listed(this_week - timedelta(weeks=8), this_week).annotate(week=TruncWeek('created_at', tzinfo=tz))
                .values('week', *WHO).annotate(xp=Sum('amount'), last=Max('created_at')).order_by('-week', '-xp', 'last'))
        found, seen = [], set()
        for r in rows:
            if r['week'] not in seen:
                seen.add(r['week'])
                found.append({'week': r['week'].date().isoformat(), 'user': r['user_id'], 'name': _name(r['user__first_name'], r['user__last_name']), 'xp': r['xp']})
        cache.set(key, found, 1800)
        if found and found[0]['week'] == (this_week - timedelta(weeks=1)).date().isoformat():
            _congratulate(found[0])
    return found


def _congratulate(winner):
    from namets_notifications.models import Notification
    title = f"You led the learners in the week of {winner['week']}"
    if not Notification.objects.filter(recipient_id=winner['user'], title=title).exists():
        Notification.objects.create(recipient_id=winner['user'], notification_type='general', title=title,
                                    message=f"You earned {winner['xp']} XP, more than anyone else in the Study Hub. May Allah increase you in knowledge.",
                                    admin_link='/app/islam/leaderboard')


@router.get('/winner', auth=None)
def winner(request):
    """Last week's first place, by first name only: this one is public."""
    week = (_week_start() - timedelta(weeks=1)).date().isoformat()
    top = next((w for w in _past_winners() if w['week'] == week), None)
    return {'winner': {'name': top['name'].split(' ')[0] if top['name'] != 'A learner' else top['name'], 'xp': top['xp'], 'week': week} if top else None}


@router.get('/board', auth=AUTH)
def board(request):
    user, since = request.user, _week_start()
    rows = (_listed(since).values(*WHO, 'user__department__name').annotate(xp=Sum('amount'), last=Max('created_at'), n=Count('id')).order_by('-xp', 'last'))
    table, mine = [], None
    for rank, r in enumerate(rows, 1):
        line = {'rank': rank, 'name': _name(r['user__first_name'], r['user__last_name']), 'department': r['user__department__name'] or '', 'xp': r['xp'], 'me': r['user_id'] == user.pk}
        if line['me']:
            mine = line
        if rank <= 50:
            table.append(line)
    level = UserLevel.objects.filter(user=user).first()
    past = [{**{k: v for k, v in w.items() if k != 'user'}, 'me': w['user'] == user.pk} for w in _past_winners()]
    last = (since - timedelta(weeks=1)).date().isoformat()
    return {'week': since.date().isoformat(), 'ends': (since + timedelta(weeks=1)).isoformat(), 'rows': table, 'me': mine, 'learners': rank if table else 0,
            'listed': level.on_leaderboard if level else True, 'winner': next((w for w in past if w['week'] == last), None), 'past': past}


class ListedIn(Schema):
    listed: bool


@router.post('/board/listed', auth=AUTH)
def set_listed(request, data: ListedIn):
    row, _ = UserLevel.objects.get_or_create(user=request.user)
    row.on_leaderboard = data.listed
    row.save(update_fields=['on_leaderboard', 'updated_at'])
    cache.delete(f'tajweed:winners:{_week_start():%Y%m%d}')
    return {'listed': row.on_leaderboard}
