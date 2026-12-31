"""Work Desk API — tasks, assignments, progress, CSV export/import.

Mounted at ``/api/v1/tasks``. Exco members, staff and active office holders
can run the desk (create, assign, edit, import/export); every signed-in user
can read tasks assigned to them or to their office.
"""

from __future__ import annotations

import csv
import io
import json
import secrets
from datetime import datetime, time, timedelta
from urllib.parse import quote

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.db.models import Count, OuterRef, Prefetch, Q, Subquery
from django.http import HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from ninja import Router
from ninja.security import django_auth

from core.supabase_auth import DjangoTokenAuth, SupabaseJWTAuth
from accounts.models import Office, OfficeAssignment
from .models import AuditLog, Task
from .visibility import (
    actor_scope,
    active_office_ids,
    assignable_office_ids,
    assignable_offices_qs,
    assignable_user_ids,
    assignable_users_qs,
    can_act,
    can_assign_to_office,
    can_assign_to_user,
    can_delete,
    can_manage_all,
    can_see,
    can_use_workdesk,
    managed_office_ids,
    visible_qs,
)

User = get_user_model()
router = Router(tags=['tasks'])
AUTH = [django_auth, SupabaseJWTAuth(), DjangoTokenAuth()]

MAX_IMPORT_ROWS = 500
MAX_PROOF_BYTES = 10 * 1024 * 1024
IMPORT_CACHE_TTL = 60 * 30

STATUS_VALUES = [c[0] for c in Task.STATUS_CHOICES]
PRIORITY_VALUES = [c[0] for c in Task.PRIORITY_CHOICES]
CATEGORY_VALUES = [c[0] for c in Task.CATEGORY_CHOICES]


def _err(request, message, status=400, code=''):
    from api.api import api
    return api.create_response(
        request, {'detail': message, **({'code': code} if code else {})}, status=status)


def _iso(value):
    return timezone.localtime(value).isoformat() if value else None


def _auth_ok(user):
    return bool(user and getattr(user, 'is_authenticated', False)
                and getattr(user, 'is_active', True))


def _can_manage_all(user):
    """Exco members and staff see and administer every task in the desk."""
    return can_manage_all(user)


def _is_manager(user):
    """Anyone who may use the desk tools: Exco/staff or an active office holder."""
    return can_use_workdesk(user)


def _office_ids(user):
    return active_office_ids(user)


def _can_see(user, task):
    return can_see(user, task)


def _can_act(user, task, scope=None):
    return can_act(user, task, scope=scope)


def _office_prefetch(prefix=''):
    """Prefetch a user's active offices once instead of querying per task."""
    return Prefetch(
        prefix + 'office_assignments',
        queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
        to_attr='active_office_assignments',
    )


def _task_prefetches():
    return [
        Prefetch(
            'assigned_to__office_assignments',
            queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
            to_attr='active_office_assignments'),
        Prefetch(
            'assigned_by__office_assignments',
            queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
            to_attr='active_office_assignments'),
        Prefetch(
            'completed_by__office_assignments',
            queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
            to_attr='active_office_assignments'),
    ]


def _user_brief(user):
    if not user:
        return None
    rows = getattr(user, 'active_office_assignments', None)
    if rows is None:
        rows = list(user.office_assignments.filter(is_active=True).select_related('office'))
    offices = [a.display_label or a.office.name for a in rows]
    return {
        'id': user.pk,
        'name': (user.get_full_name() or '').strip() or user.email,
        'email': user.email,
        'kind': getattr(user, 'kind', 'student'),
        'offices': offices,
    }


def _serialize(task, user=None, scope=None):
    # Pass one `scope` for a whole list, or each row looks up the user's offices.
    assignee = task.assigned_to
    may_act = bool(user and _can_act(user, task, scope))
    return {
        'id': task.pk,
        'client_id': task.client_id or '',
        'title': task.title,
        'description': task.description or '',
        'assigned_to': _user_brief(assignee),
        'assigned_office': ({
            'id': task.assigned_office_id,
            'name': task.assigned_office.name,
            'rank': task.assigned_office.rank,
        } if task.assigned_office_id else None),
        'assigned_by': _user_brief(task.assigned_by),
        'assignee_label': (
            ((assignee.get_full_name() or '').strip() or assignee.email)
            if assignee else (task.assigned_office.name if task.assigned_office_id else '—')),
        'deadline': _iso(task.deadline),
        'is_overdue': task.is_overdue,
        'priority': task.priority,
        'priority_label': task.get_priority_display(),
        'priority_color': task.priority_color,
        'category': task.category,
        'category_label': task.get_category_display(),
        'status': task.status,
        'status_label': task.get_status_display(),
        'status_color': task.status_color,
        'progress': task.progress,
        'has_proof': bool(task.completion_proof),
        'proof_url': f'/api/v1/tasks/{task.pk}/proof' if task.completion_proof else '',
        'completed_at': _iso(task.completed_at),
        'completed_by': _user_brief(task.completed_by),
        'created_at': _iso(task.created_at),
        'updated_at': _iso(task.updated_at),
        'can_edit': may_act,
        'can_complete': may_act and task.status in ('pending', 'in_progress'),
        'can_delete': bool(user and can_delete(user, task)),
    }


def _parse_deadline(value):
    if value in (None, ''):
        return None
    text = str(value).strip()
    if not text:
        return None
    dt = parse_datetime(text)
    if dt is None:
        d = parse_date(text)
        if d is None:
            raise ValueError('Deadline must be an ISO date or date-time.')
        dt = datetime.combine(d, time(23, 59))
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())
    return dt


def _json_body(request):
    if request.content_type and request.content_type.startswith('multipart/form-data'):
        return {k: request.POST.get(k) for k in request.POST.keys()}
    try:
        data = json.loads(request.body or '{}')
        return data if isinstance(data, dict) else None
    except ValueError:
        return None


def _truthy(value):
    if isinstance(value, bool):
        return value
    return str(value or '').strip().lower() in ('1', 'true', 'yes', 'on')


def _clean_task_fields(data, task=None, actor=None):
    errors = {}
    title = str(data.get('title', task.title if task else '') or '').strip()
    if not title:
        errors['title'] = 'Give the task a title.'
    if len(title) > 200:
        errors['title'] = 'Keep the title under 200 characters.'
    description = str(data.get('description', task.description if task else '') or '').strip()

    # Assignment: one of user or office.
    raw_user = data.get('assigned_to', data.get('assigned_to_id', ''))
    raw_office = data.get('assigned_office', data.get('assigned_office_id', ''))
    previous_to = task.assigned_to if task is not None else None
    previous_office = task.assigned_office if task is not None else None
    if task is not None and 'assigned_to' not in data and 'assigned_to_id' not in data \
            and 'assigned_office' not in data and 'assigned_office_id' not in data:
        assigned_to = task.assigned_to
        assigned_office = task.assigned_office
    else:
        assigned_to = None
        assigned_office = None
        if raw_user not in (None, '', 0, '0'):
            try:
                uid = int(raw_user)
            except (TypeError, ValueError):
                errors['assigned_to'] = 'Choose a valid person.'
                uid = 0
            if uid:
                assigned_to = User.objects.filter(pk=uid, is_active=True).first()
                if assigned_to is None:
                    errors['assigned_to'] = 'That person could not be found.'
                elif (
                    actor is not None
                    and assigned_to != previous_to
                    and not can_assign_to_user(actor, assigned_to)
                ):
                    errors['assigned_to'] = 'You cannot assign tasks to that member.'
        if raw_office not in (None, '', 0, '0'):
            try:
                oid = int(raw_office)
            except (TypeError, ValueError):
                errors['assigned_office'] = 'Choose a valid office.'
                oid = 0
            if oid:
                assigned_office = Office.objects.filter(pk=oid).first()
                if assigned_office is None:
                    errors['assigned_office'] = 'That office could not be found.'
                elif (
                    actor is not None
                    and assigned_office != previous_office
                    and not can_assign_to_office(actor, assigned_office)
                ):
                    errors['assigned_office'] = 'You cannot assign tasks to that office.'
        if assigned_to and assigned_office:
            errors['assigned_to'] = 'Assign to a person OR an office, not both.'
        elif not assigned_to and not assigned_office and 'assigned_to' not in errors \
                and 'assigned_office' not in errors:
            errors['assigned_to'] = 'Assign the task to a person or an office.'

    deadline = task.deadline if task else None
    if 'deadline' in data:
        try:
            deadline = _parse_deadline(data.get('deadline'))
        except ValueError as exc:
            errors['deadline'] = str(exc)

    priority = str(data.get('priority', task.priority if task else 'medium') or 'medium').strip()
    if priority not in PRIORITY_VALUES:
        errors['priority'] = 'Choose low, medium, high or urgent priority.'
        priority = 'medium'
    category = str(data.get('category', task.category if task else 'general') or 'general').strip()
    if category not in CATEGORY_VALUES:
        errors['category'] = 'Choose a valid category.'
        category = 'general'
    status = str(data.get('status', task.status if task else 'pending') or 'pending').strip()
    if status not in STATUS_VALUES:
        errors['status'] = 'Choose a valid status.'
        status = 'pending'

    raw_progress = data.get('progress', task.progress if task else 0)
    try:
        progress = int(raw_progress if raw_progress not in (None, '') else 0)
    except (TypeError, ValueError):
        progress = 0
    progress = max(0, min(100, progress))
    if status == 'completed':
        progress = 100

    if errors:
        first = next(iter(errors.values()))
        err = ValueError(first)
        err.errors = errors  # type: ignore[attr-defined]
        raise err
    return {
        'title': title[:200],
        'description': description,
        'assigned_to': assigned_to,
        'assigned_office': assigned_office,
        'deadline': deadline,
        'priority': priority,
        'category': category,
        'status': status,
        'progress': progress,
    }


def _notify(user, title, message, link):
    if not user or not getattr(user, 'pk', None):
        return
    if not getattr(user, 'is_active', True):
        return
    try:
        from namets_notifications.models import Notification
        Notification.objects.create(
            recipient=user, notification_type='task',
            title=title[:255], message=message[:2000], admin_link=link[:500])
    except Exception:
        pass


def _notify_assignees(task, actor, title, message):
    if task.assigned_to_id:
        if task.assigned_to_id != getattr(actor, 'pk', None):
            _notify(task.assigned_to, title, message, f'/dashboard/tasks/?task={task.pk}')
        return
    if task.assigned_office_id:
        uids = (User.objects.filter(
            office_assignments__office_id=task.assigned_office_id,
            office_assignments__is_active=True, is_active=True)
            .exclude(pk=getattr(actor, 'pk', None)).distinct()
            .values_list('pk', flat=True)[:60])
        for uid in uids:
            _notify(User(pk=uid), title, message, f'/dashboard/tasks/?task={task.pk}')


def _audit(user, action, task, changes=None):
    try:
        AuditLog.objects.create(
            user=user if getattr(user, 'pk', None) else None,
            action=action, target_model='Task', target_id=task.pk,
            object_repr=(task.title or '')[:300], changes=changes or {})
    except Exception:
        pass


def _filtered_queryset(request, *, ignore_scope=False):
    user = request.user
    qs = (Task.objects.select_related(
        'assigned_to', 'assigned_office', 'assigned_by', 'completed_by')
        .prefetch_related(*_task_prefetches()).all())
    qs = visible_qs(user, qs)
    status = str(request.GET.get('status') or '').strip().lower()
    priority = str(request.GET.get('priority') or '').strip().lower()
    category = str(request.GET.get('category') or '').strip().lower()
    scope = str(request.GET.get('scope') or 'all').strip().lower()
    assignee = str(request.GET.get('assignee') or '').strip()
    office = str(request.GET.get('office') or '').strip()
    q = str(request.GET.get('q') or '').strip()
    if status in STATUS_VALUES:
        qs = qs.filter(status=status)
    if priority in PRIORITY_VALUES:
        qs = qs.filter(priority=priority)
    if category in CATEGORY_VALUES:
        qs = qs.filter(category=category)
    if scope == 'mine':
        qs = qs.filter(
            Q(assigned_to=user)
            | Q(assigned_office_id__in=managed_office_ids(user)))
    elif scope == 'created':
        qs = qs.filter(assigned_by=user)
    elif scope == 'overdue':
        qs = qs.filter(
            status__in=('pending', 'in_progress'),
            deadline__isnull=False, deadline__lt=timezone.now())
    if assignee.isdigit() and _can_manage_all(user):
        qs = qs.filter(assigned_to_id=int(assignee))
    if office.isdigit() and _can_manage_all(user):
        qs = qs.filter(assigned_office_id=int(office))
    if q:
        qs = qs.filter(
            Q(title__icontains=q) | Q(description__icontains=q) |
            Q(assigned_to__first_name__icontains=q) |
            Q(assigned_to__last_name__icontains=q) |
            Q(assigned_to__email__icontains=q) |
            Q(assigned_office__name__icontains=q))
    sort = str(request.GET.get('sort') or 'smart').strip().lower()
    if sort == 'deadline':
        qs = qs.order_by('deadline', '-priority', '-created_at')
    elif sort == 'priority':
        qs = qs.order_by('-priority', 'deadline', '-created_at')
    elif sort == 'newest':
        qs = qs.order_by('-created_at', '-id')
    elif sort == 'updated':
        qs = qs.order_by('-updated_at', '-id')
    else:
        qs = qs.order_by('status', 'deadline', '-priority', '-created_at')
    return qs.distinct()


def _visible_base(user):
    return visible_qs(user)


def _stats(user):
    base = _visible_base(user)
    rows = base.aggregate(
        total=Count('id'),
        pending=Count('id', filter=Q(status='pending')),
        in_progress=Count('id', filter=Q(status='in_progress')),
        completed=Count('id', filter=Q(status='completed')),
        cancelled=Count('id', filter=Q(status='cancelled')),
        overdue=Count('id', filter=Q(
            status__in=('pending', 'in_progress'),
            deadline__isnull=False, deadline__lt=timezone.now())),
        urgent=Count('id', filter=Q(
            priority='urgent', status__in=('pending', 'in_progress'))),
    )
    return rows


def _options():
    return {
        'statuses': [{'value': v, 'label': l} for v, l in Task.STATUS_CHOICES],
        'priorities': [{'value': v, 'label': l} for v, l in Task.PRIORITY_CHOICES],
        'categories': [{'value': v, 'label': l} for v, l in Task.CATEGORY_CHOICES],
    }


def _meta_payload(user, stats=None):
    if can_manage_all(user):
        office_qs = Office.objects.order_by('-rank', 'name')
    elif can_use_workdesk(user):
        office_qs = assignable_offices_qs(user).order_by('-rank', 'name')
    else:
        office_qs = Office.objects.none()
    offices = [
        {'id': o.pk, 'name': o.name, 'rank': o.rank}
        for o in office_qs
    ]
    return {
        'stats': stats if stats is not None else _stats(user),
        'can_manage': _is_manager(user),
        'is_manager': _can_manage_all(user),
        'can_manage_all': _can_manage_all(user),
        'offices': offices,
        **_options(),
    }


@router.get('/meta', auth=AUTH)
@router.get('/meta/', auth=AUTH)
def task_meta(request):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    return _meta_payload(request.user)


@router.get('/people', auth=AUTH)
def task_people(request, q: str = ''):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    if not _is_manager(request.user):
        return _err(request, 'Only Exco members and office holders can assign tasks.', 403)
    qs = assignable_users_qs(request.user, exclude_self=True)
    text = (q or '').strip()
    if text:
        qs = qs.filter(
            Q(first_name__icontains=text) | Q(last_name__icontains=text) |
            Q(email__icontains=text) | Q(matric_number__icontains=text))
    qs = qs.prefetch_related(_office_prefetch()).order_by(
        '-kind', 'first_name', 'last_name', 'email')[:40]
    return {'results': [_user_brief(u) for u in qs]}


@router.get('', auth=AUTH)
@router.get('/', auth=AUTH)
def task_list(request):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    try:
        limit = max(1, min(int(request.GET.get('limit') or 200), 500))
    except (TypeError, ValueError):
        limit = 200
    qs = _filtered_queryset(request)[:limit]
    scope = actor_scope(request.user)
    rows = [_serialize(t, request.user, scope) for t in qs]
    stats = _stats(request.user)
    meta = _meta_payload(request.user, stats=stats)
    return {
        'results': rows,
        'count': len(rows),
        'stats': stats,
        'can_manage': meta['can_manage'],
        'is_manager': meta['is_manager'],
        'can_manage_all': meta['can_manage_all'],
        'meta': meta,
    }


@router.post('', auth=AUTH)
@router.post('/', auth=AUTH)
def task_save(request):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    data = _json_body(request)
    if data is None:
        return _err(request, 'Invalid request body.', 400, 'invalid_json')
    task_id = str(data.get('id') or '').strip()
    client_id = str(data.get('client_id') or '').strip()[:64]
    existing = Task.objects.filter(pk=int(task_id)).first() if task_id.isdigit() else None
    if existing is None and client_id:
        # Safe retry of a create whose response was lost: return the task the
        # first attempt already saved instead of making a duplicate.
        prior = (Task.objects.select_related(
            'assigned_to', 'assigned_office', 'assigned_by', 'completed_by')
            .filter(assigned_by=request.user, client_id=client_id).first())
        if prior is not None:
            return {'saved': True, 'created': False, 'retried': True,
                    'task': _serialize(prior, request.user)}
    if existing is not None:
        if not can_act(request.user, existing):
            return _err(request, 'You do not have permission to edit this task.', 403)
    else:
        if not _is_manager(request.user):
            return _err(request, 'Only Exco members and office holders can create tasks.', 403)
    try:
        fields = _clean_task_fields(data, task=existing, actor=request.user)
    except ValueError as exc:
        return _err(request, str(exc), 400, 'validation')
    now = timezone.now()
    with transaction.atomic():
        if existing is None:
            try:
                with transaction.atomic():
                    task = Task.objects.create(
                        **fields, assigned_by=request.user, client_id=client_id,
                        completed_at=now if fields['status'] == 'completed' else None,
                        completed_by=request.user if fields['status'] == 'completed' else None,
                    )
            except IntegrityError:
                if not client_id:
                    raise
                prior = (Task.objects.select_related(
                    'assigned_to', 'assigned_office', 'assigned_by', 'completed_by')
                    .filter(assigned_by=request.user, client_id=client_id).first())
                if prior is None:
                    raise
                return {'saved': True, 'created': False, 'retried': True,
                        'task': _serialize(prior, request.user)}
            _audit(request.user, 'create', task, {
                'kind': 'task', 'assigned_to': task.assigned_to_id,
                'assigned_office': task.assigned_office_id,
                'priority': task.priority, 'status': task.status,
                'deadline': _iso(task.deadline),
            })
            actor_name = (request.user.get_full_name() or '').strip() or request.user.email
            due = f" · due {timezone.localtime(task.deadline).strftime('%d %b %Y')}" \
                if task.deadline else ''
            _notify_assignees(
                task, request.user, f'New task — {task.title}',
                f'{actor_name} assigned this {task.get_priority_display().lower()} priority task{ due}. '
                f'Open the Work Desk to update its progress.')
            return {'saved': True, 'created': True, 'task': _serialize(task, request.user)}

        before = {
            'status': existing.status, 'progress': existing.progress,
            'assigned_to': existing.assigned_to_id,
            'assigned_office': existing.assigned_office_id,
            'priority': existing.priority, 'deadline': _iso(existing.deadline),
        }
        old_assignee = existing.assigned_to_id
        old_office = existing.assigned_office_id
        for key, value in fields.items():
            setattr(existing, key, value)
        if existing.status == 'completed':
            if not existing.completed_at:
                existing.completed_at = now
                existing.completed_by = request.user
            existing.progress = 100
        elif existing.status in ('pending', 'in_progress'):
            existing.completed_at = None
            existing.completed_by = None
        existing.save()
        _audit(request.user, 'update', existing, {
            'before': before,
            'after': {
                'status': existing.status, 'progress': existing.progress,
                'assigned_to': existing.assigned_to_id,
                'assigned_office': existing.assigned_office_id,
                'priority': existing.priority, 'deadline': _iso(existing.deadline),
            },
        })
        if existing.assigned_to_id != old_assignee or existing.assigned_office_id != old_office:
            _notify_assignees(
                existing, request.user, f'Task assigned — {existing.title}',
                'A task was assigned or reassigned to you in the Work Desk.')
        return {'saved': True, 'created': False, 'task': _serialize(existing, request.user)}


@router.post('/{int:task_id}/status', auth=AUTH)
def task_status(request, task_id: int):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    task = Task.objects.select_related('assigned_to', 'assigned_office', 'assigned_by').filter(pk=task_id).first()
    if task is None:
        return _err(request, 'Task not found.', 404, 'not_found')
    if not _can_act(request.user, task):
        return _err(request, 'You do not have permission to update this task.', 403)
    data = _json_body(request)
    if data is None:
        return _err(request, 'Invalid request body.', 400, 'invalid_json')
    changes = {}
    status = data.get('status')
    if status not in (None, ''):
        status = str(status).strip().lower()
        if status not in STATUS_VALUES:
            return _err(request, 'Choose a valid status.', 400, 'validation')
        if task.status != status:
            changes['status'] = {'from': task.status, 'to': status}
            task.status = status
    if 'progress' in data and data.get('progress') not in (None, ''):
        try:
            progress = max(0, min(100, int(data.get('progress'))))
        except (TypeError, ValueError):
            return _err(request, 'Progress must be a number from 0 to 100.', 400, 'validation')
        if task.progress != progress:
            changes['progress'] = {'from': task.progress, 'to': progress}
            task.progress = progress
    note = str(data.get('note') or '').strip()[:1000]
    if note:
        changes['note'] = note
    now = timezone.now()
    if task.status == 'completed':
        if task.progress < 100:
            task.progress = 100
        if not task.completed_at:
            task.completed_at = now
            task.completed_by = request.user
    elif task.status in ('pending', 'in_progress', 'cancelled'):
        task.completed_at = None
        task.completed_by = None
    if not changes:
        return {'saved': True, 'task': _serialize(task, request.user)}
    task.save()
    _audit(request.user, 'update', task, changes)
    actor_name = (request.user.get_full_name() or '').strip() or request.user.email
    if 'status' in changes and task.status == 'completed':
        if task.assigned_by_id and task.assigned_by_id != request.user.pk:
            _notify(
                task.assigned_by, f'Task completed — {task.title}',
                f'{actor_name} marked this task completed.', f'/dashboard/tasks/?task={task.pk}')
    elif task.assigned_to_id and task.assigned_to_id != request.user.pk and 'status' in changes:
        _notify(
            task.assigned_to, f'Task updated — {task.title}',
            f'{actor_name} changed the status to {task.get_status_display()}.',
            f'/dashboard/tasks/?task={task.pk}')
    elif task.assigned_office_id and 'status' in changes:
        _notify_assignees(
            task, request.user, f'Task updated — {task.title}',
            f'{actor_name} changed the status to {task.get_status_display()}.')
    return {'saved': True, 'task': _serialize(task, request.user)}


@router.post('/{int:task_id}/delete', auth=AUTH)
def task_delete(request, task_id: int):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    task = Task.objects.filter(pk=task_id).first()
    if task is None:
        return _err(request, 'Task not found.', 404, 'not_found')
    if not can_delete(request.user, task):
        return _err(request, 'You do not have permission to delete this task.', 403)
    title = task.title
    _audit(request.user, 'delete', task, {'title': title, 'status': task.status})
    task.delete()
    return {'deleted': True, 'id': task_id}


@router.post('/{int:task_id}/proof', auth=AUTH)
def task_proof_upload(request, task_id: int):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    task = Task.objects.filter(pk=task_id).first()
    if task is None:
        return _err(request, 'Task not found.', 404, 'not_found')
    if not _can_act(request.user, task):
        return _err(request, 'You do not have permission to add proof to this task.', 403)
    upload = request.FILES.get('proof') or request.FILES.get('file')
    if upload is None:
        return _err(request, 'Choose a proof file to upload.', 400, 'validation')
    if upload.size > MAX_PROOF_BYTES:
        return _err(request, 'Proof files must be 10 MB or smaller.', 400, 'validation')
    task.completion_proof = upload
    task.save(update_fields=['completion_proof', 'updated_at'])
    _audit(request.user, 'update', task, {
        'proof': {'filename': upload.name, 'size': upload.size}})
    return {'saved': True, 'task': _serialize(task, request.user)}


@router.get('/{int:task_id}/proof', auth=AUTH)
def task_proof_download(request, task_id: int):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    task = Task.objects.filter(pk=task_id).first()
    if task is None:
        return _err(request, 'Task not found.', 404, 'not_found')
    if not _can_see(request.user, task):
        return _err(request, 'You do not have access to this proof.', 403)
    if not task.completion_proof:
        return _err(request, 'Proof not found.', 404, 'not_found')
    try:
        with task.completion_proof.open('rb') as fh:
            data = fh.read()
    except (FileNotFoundError, OSError):
        return _err(request, 'Proof file is missing.', 404, 'not_found')
    filename = task.completion_proof.name.rsplit('/', 1)[-1]
    response = HttpResponse(data, content_type='application/octet-stream')
    response['Content-Disposition'] = f"attachment; filename*=UTF-8''{quote(filename)}"
    response['Cache-Control'] = 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


def _export_rows(request):
    qs = _filtered_queryset(request)[:5000]
    return qs


def _csv_response(filename, headers, rows):
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(headers)
    for row in rows:
        writer.writerow(row)
    data = '\ufeff' + buf.getvalue()
    response = HttpResponse(data.encode('utf-8'), content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    response['Cache-Control'] = 'private, no-store'
    return response


@router.get('/export', auth=AUTH)
@router.get('/export/', auth=AUTH)
def task_export(request):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    qs = _export_rows(request)
    headers = [
        'id', 'title', 'description', 'assigned_to_name', 'assigned_to_email',
        'assigned_office', 'assigned_by', 'deadline', 'priority', 'category',
        'status', 'progress', 'overdue', 'completed_at', 'created_at',
    ]
    rows = []
    for t in qs:
        rows.append([
            t.pk, t.title, t.description or '',
            ((t.assigned_to.get_full_name() or '').strip() or t.assigned_to.email)
            if t.assigned_to_id else '',
            t.assigned_to.email if t.assigned_to_id else '',
            t.assigned_office.name if t.assigned_office_id else '',
            ((t.assigned_by.get_full_name() or '').strip() or t.assigned_by.email)
            if t.assigned_by_id else '',
            _iso(t.deadline) or '', t.priority, t.category, t.status,
            t.progress, 'yes' if t.is_overdue else 'no',
            _iso(t.completed_at) or '', _iso(t.created_at) or '',
        ])
    _audit(request.user, 'bulk_export', Task(pk=0, title='Tasks export'), {
        'task': 'tasks_export', 'rows': len(rows),
        'filters': {k: request.GET.get(k, '') for k in (
            'status', 'priority', 'category', 'scope', 'q', 'sort')},
    })
    stamp = timezone.localtime().strftime('%Y%m%d-%H%M')
    return _csv_response(f'namets-tasks-{stamp}.csv', headers, rows)


IMPORT_HEADERS = [
    'title', 'description', 'assigned_to_email', 'assigned_office',
    'deadline', 'priority', 'category', 'status', 'progress',
]


@router.get('/import/template', auth=AUTH)
def task_import_template(request):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    rows = [[
        'Prepare Shura briefing', 'Summarise the agenda for members',
        'secretary@example.com', '', '2026-12-31', 'high', 'meeting', 'pending', '0',
    ], [
        'Update mosque gallery', 'Curate the new photographs',
        '', 'Secretary General', '2026-12-28', 'medium', 'content', 'in_progress', '40',
    ]]
    return _csv_response('namets-tasks-import-template.csv', IMPORT_HEADERS, rows)


def _parse_csv_file(uploaded, actor=None):
    raw = uploaded.read()
    for encoding in ('utf-8-sig', 'utf-8', 'latin-1'):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise ValueError('The file could not be read as text. Save it as CSV first.')
    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise ValueError('The CSV has no header row.')
    header_map = {(h or '').strip().lower(): h for h in reader.fieldnames if h}
    if 'title' not in header_map:
        raise ValueError('The CSV needs a "title" column.')
    rows = []
    errors = []
    user_qs = (assignable_users_qs(actor) if actor is not None
               else User.objects.filter(is_active=True))
    office_qs = (assignable_offices_qs(actor) if actor is not None
                 else Office.objects.all())
    users_by_email = {
        (u.email or '').strip().lower(): u
        for u in user_qs.exclude(email='')
    }
    offices_by_name = {
        o.name.strip().lower(): o for o in office_qs
    }
    for index, raw_row in enumerate(reader, start=2):
        if len(rows) + len(errors) >= MAX_IMPORT_ROWS:
            break
        row = {(k or '').strip().lower(): (v or '').strip() for k, v in raw_row.items() if k}
        if not any(row.values()):
            continue
        problems = []
        title = row.get('title', '')
        if not title:
            problems.append('title is required')
        email = row.get('assigned_to_email', '').lower()
        office_name = row.get('assigned_office', '').lower()
        assignee = users_by_email.get(email) if email else None
        office = offices_by_name.get(office_name) if office_name else None
        if email and not assignee:
            problems.append(f'unknown member email "{row.get("assigned_to_email")}"')
        if office_name and not office:
            problems.append(f'unknown office "{row.get("assigned_office")}"')
        if not email and not office_name:
            problems.append('set assigned_to_email or assigned_office')
        if assignee and office:
            problems.append('use either assigned_to_email or assigned_office, not both')
        priority = (row.get('priority') or 'medium').lower()
        if priority not in PRIORITY_VALUES:
            problems.append(f'unknown priority "{priority}"')
        category = (row.get('category') or 'general').lower()
        if category not in CATEGORY_VALUES:
            problems.append(f'unknown category "{category}"')
        status = (row.get('status') or 'pending').lower()
        if status not in STATUS_VALUES:
            problems.append(f'unknown status "{status}"')
        deadline = None
        if row.get('deadline'):
            try:
                deadline = _parse_deadline(row['deadline'])
            except ValueError:
                problems.append('deadline must be an ISO date such as 2026-12-31')
        try:
            progress = max(0, min(100, int(row.get('progress') or 0)))
        except ValueError:
            problems.append('progress must be a number 0-100')
            progress = 0
        if problems:
            errors.append({
                'row': index, 'title': title or '(untitled)',
                'errors': problems,
            })
            continue
        rows.append({
            'row': index, 'title': title[:200],
            'description': (row.get('description') or '')[:4000],
            'assigned_to_id': assignee.pk if assignee else None,
            'assigned_to_name': ((assignee.get_full_name() or '').strip() or assignee.email)
            if assignee else '',
            'assigned_office_id': office.pk if office else None,
            'assigned_office_name': office.name if office else '',
            'deadline': _iso(deadline) if deadline else '',
            'priority': priority, 'category': category, 'status': status,
            'progress': 100 if status == 'completed' else progress,
        })
    return rows, errors


@router.post('/import/preview', auth=AUTH)
def task_import_preview(request):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    if not _is_manager(request.user):
        return _err(request, 'Only Exco members and office holders can import tasks.', 403)
    upload = request.FILES.get('file')
    if upload is None:
        return _err(request, 'Choose a CSV file first.', 400, 'validation')
    if upload.size > 4 * 1024 * 1024:
        return _err(request, 'The CSV file must be 4 MB or smaller.', 400, 'validation')
    try:
        rows, errors = _parse_csv_file(upload, actor=request.user)
    except ValueError as exc:
        return _err(request, str(exc), 400, 'validation')
    token = secrets.token_hex(12)
    cache.set(f'namets:tasks:import:{request.user.pk}:{token}',
              {'rows': rows, 'filename': upload.name}, IMPORT_CACHE_TTL)
    return {
        'saved': True,
        'token': token,
        'preview': {
            'rows_total': len(rows) + len(errors),
            'valid': len(rows),
            'invalid': len(errors),
            'rows': rows[:80],
            'errors': errors[:80],
            'headers': IMPORT_HEADERS,
        },
    }


@router.post('/import/confirm', auth=AUTH)
def task_import_confirm(request):
    if not _auth_ok(request.user):
        return _err(request, 'Sign in to use the Work Desk.', 401, 'unauthorised')
    if not _is_manager(request.user):
        return _err(request, 'Only Exco members and office holders can import tasks.', 403)
    data = _json_body(request)
    if data is None:
        return _err(request, 'Invalid request body.', 400, 'invalid_json')
    token = str(data.get('token') or '').strip()
    mode = str(data.get('mode') or 'merge').strip().lower()
    key = f'namets:tasks:import:{request.user.pk}:{token}'
    staged = cache.get(key)
    if not staged or not token:
        return _err(request, 'This import preview has expired. Upload the file again.', 404, 'expired')
    rows = staged.get('rows') or []
    if not rows:
        return _err(request, 'The preview has no valid rows to import.', 400, 'validation')
    users = {u.pk: u for u in assignable_users_qs(request.user).filter(
        pk__in=[r['assigned_to_id'] for r in rows if r.get('assigned_to_id')])}
    offices = {o.pk: o for o in assignable_offices_qs(request.user).filter(
        pk__in=[r['assigned_office_id'] for r in rows if r.get('assigned_office_id')])}
    now = timezone.now()
    inserted = skipped = failed = 0
    errors = []
    created_tasks = []
    with transaction.atomic():
        for row in rows:
            try:
                if mode == 'skip':
                    duplicate = Task.objects.filter(
                        title=row['title'],
                        assigned_to_id=row.get('assigned_to_id'),
                        assigned_office_id=row.get('assigned_office_id'),
                    ).exists()
                    if duplicate:
                        skipped += 1
                        continue
                assignee = users.get(row.get('assigned_to_id'))
                office = offices.get(row.get('assigned_office_id'))
                if not assignee and not office:
                    failed += 1
                    errors.append({'row': row.get('row'), 'title': row['title'],
                                   'error': 'assignee no longer exists'})
                    continue
                task = Task.objects.create(
                    title=row['title'], description=row.get('description', ''),
                    assigned_to=assignee, assigned_office=office,
                    assigned_by=request.user,
                    deadline=_parse_deadline(row.get('deadline')) if row.get('deadline') else None,
                    priority=row.get('priority', 'medium'),
                    category=row.get('category', 'general'),
                    status=row.get('status', 'pending'),
                    progress=row.get('progress', 0),
                    completed_at=now if row.get('status') == 'completed' else None,
                    completed_by=request.user if row.get('status') == 'completed' else None,
                )
                inserted += 1
                created_tasks.append(task)
            except Exception as exc:  # noqa: BLE001 - report per-row issues
                failed += 1
                errors.append({'row': row.get('row'), 'title': row.get('title', ''),
                               'error': str(exc)})
    cache.delete(key)
    _audit(request.user, 'bulk_import', Task(pk=0, title='Tasks import'), {
        'task': 'tasks_import', 'filename': staged.get('filename', ''),
        'mode': mode, 'inserted': inserted, 'skipped': skipped, 'failed': failed,
    })
    for task in created_tasks[:200]:
        _notify_assignees(
            task, request.user, f'New task — {task.title}',
            'A task was assigned to you by bulk import in the Work Desk.')
    return {
        'saved': True,
        'result': {
            'total': len(rows), 'inserted': inserted, 'skipped': skipped,
            'failed': failed, 'errors': errors[:50],
        },
    }
