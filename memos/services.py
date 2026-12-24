"""Exco memo workflow services.

Workflow
--------
draft -> (submit) -> awaiting -> (all required roles approve) -> published
                         |--> returned -> (sender edits + resubmits) -> awaiting
                         |--> rejected (terminal)
draft / awaiting / returned -> cancelled (sender)

Required sign-off:
  * internal memo: Secretary General, or Wakeel when the Secretary General
    is the sender;
  * external memo: both Wakeel and Secretary General, each signing with an
    active Exco profile signature (snapshot captured on MemoApproval).

Every decision is append-only. Returning a memo starts a new approval round
(``Memo.revision``) so earlier decisions do not pre-approve the revision.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
import mimetypes
import re
from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q
from django.utils import timezone

from .models import (
    Memo, MemoApproval, MemoAttachment, MemoPolicy, MemoRecipient, MemoRouteRule,
)

User = get_user_model()

ROLE_WAKEEL = MemoApproval.ROLE_WAKEEL
ROLE_SECRETARY_GENERAL = MemoApproval.ROLE_SECRETARY_GENERAL
ROLE_ORDER = [ROLE_WAKEEL, ROLE_SECRETARY_GENERAL]
ROLE_TITLES = {
    ROLE_WAKEEL: 'Wakeel',
    ROLE_SECRETARY_GENERAL: 'Secretary General',
}
ROLE_ALIASES = {
    'wakeel': ROLE_WAKEEL,
    'secretary_general': ROLE_SECRETARY_GENERAL,
    'secretary general': ROLE_SECRETARY_GENERAL,
}
MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
MAX_ATTACHMENTS_PER_MEMO = 10
MAX_EXTERNAL_RECIPIENTS = 25


class MemoError(Exception):
    def __init__(self, message, status=400, code=''):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _dt(value):
    return value.isoformat() if value else None


def _roles_for_user(user):
    if not user or not getattr(user, 'pk', None):
        return []
    cached = getattr(user, '_memo_roles_cache', None)
    if cached is not None:
        return cached
    from accounts import signatures
    held = set(signatures.user_office_roles(user))
    roles = [r for r in ROLE_ORDER if r in held]
    try:
        user._memo_roles_cache = roles
    except Exception:
        pass
    return roles


def _roles_for_memo_user(user, memo):
    """Roles a user may sign a specific memo as.

    Actual office holders always act as their office. When a required office
    is vacant (for example right after a handover), active administrators may
    sign as that vacant role so memos do not get stuck awaiting approval.
    """
    roles = list(_roles_for_user(user))
    if not _is_admin(user):
        return roles
    vacant = [r for r in required_roles(memo) if not _role_holders(r).exists()]
    return [r for r in ROLE_ORDER if r in roles or r in vacant]


def _active_office_names(user):
    rows = getattr(user, 'active_office_assignments', None)
    if rows is not None:
        return {(getattr(a.office, 'name', '') or '').strip().lower() for a in rows}
    return {(n or '').strip().lower() for n in
            user.office_assignments.filter(is_active=True)
            .values_list('office__name', flat=True)}


def _is_admin(user):
    return bool(user and (getattr(user, 'is_superuser', False) or
                          getattr(user, 'is_staff', False)))


def can_use_memos(user):
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    if _is_admin(user) or getattr(user, 'kind', '') == 'exco':
        return True
    return user.office_assignments.filter(is_active=True).exists()


def required_roles(memo):
    if memo.kind == Memo.KIND_EXTERNAL:
        return [ROLE_WAKEEL, ROLE_SECRETARY_GENERAL]
    sender = memo.sender
    if getattr(sender, 'active_office_assignments', None) is not None:
        holds_sg = 'secretary general' in _active_office_names(sender)
    else:
        from accounts import signatures
        holds_sg = signatures.user_holds_office(sender, 'Secretary General')
    if holds_sg:
        return [ROLE_WAKEEL]
    return [ROLE_SECRETARY_GENERAL]


def _office_prefetch(prefix=''):
    from accounts.models import OfficeAssignment
    return Prefetch(
        prefix + 'office_assignments',
        queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
        to_attr='active_office_assignments',
    )


def _memo_prefetches():
    return [
        'target_users', 'memo_recipients__user', 'attachments',
        'approvals__approver',
        _office_prefetch('sender__'),
        _office_prefetch('target_users__'),
        _office_prefetch('memo_recipients__user__'),
        _office_prefetch('approvals__approver__'),
    ]


def memo_queryset():
    return (Memo.objects.select_related('sender')
            .prefetch_related(*_memo_prefetches()))


def _role_holders(role):
    from accounts import signatures
    office = signatures.ROLE_OFFICE.get(role)
    if not office:
        return User.objects.none()
    return (User.objects.filter(
        is_active=True, office_assignments__is_active=True,
        office_assignments__office__name__iexact=office).distinct().order_by('pk'))


def _user_brief(user):
    if not user:
        return None
    rows = getattr(user, 'active_office_assignments', None)
    if rows is None and getattr(user, 'pk', None):
        rows = list(user.office_assignments.filter(is_active=True).select_related('office'))
    offices = [a.display_label or a.office.name for a in (rows or [])]
    return {
        'id': user.pk,
        'name': (user.get_full_name() or '').strip() or user.email,
        'email': user.email,
        'kind': getattr(user, 'kind', 'student'),
        'offices': offices,
        'title': ', '.join(offices) if offices else (
            'Exco Member' if getattr(user, 'kind', '') == 'exco' else 'Member'),
    }


def invalidate_memo_caches(user_ids=None):
    ids = set()
    if user_ids:
        for u in user_ids:
            if u is None:
                continue
            ids.add(getattr(u, 'pk', u))
    for pk in ids:
        if not pk:
            continue
        cache.delete(f'namets:dashboard:{pk}')
        cache.delete(f'namets:workspace:{pk}')
        cache.delete(f'namets:memos:{pk}')


def _audit(user, event, memo, **extra):
    try:
        from governance.models import AuditLog
        AuditLog.objects.create(
            user=user if getattr(user, 'pk', None) else None,
            action='other',
            target_model='Memo',
            target_id=memo.pk if getattr(memo, 'pk', None) else None,
            object_repr=f'{memo.reference} — {memo.subject}'[:300],
            changes={'event': event, **extra},
        )
    except Exception:
        pass


def _notify(user, title, message, link):
    try:
        from namets_notifications.models import Notification
        if not user or not getattr(user, 'pk', None):
            return
        Notification.objects.create(
            recipient=user, notification_type='governance',
            title=title[:255], message=message, admin_link=link,
        )
    except Exception:
        pass


def _current_approvals(memo):
    """Latest approval per role in the memo's current revision."""
    rows = list(memo.approvals.all()) if memo.pk else []
    rows = [r for r in rows if r.round == memo.revision]
    rows.sort(key=lambda r: (r.decided_at, r.pk))
    latest = {}
    for row in rows:
        latest[row.role] = row
    return latest


def _all_required_approved(memo, approvals=None, req=None):
    approvals = approvals if approvals is not None else _current_approvals(memo)
    req = req if req is not None else required_roles(memo)
    return all(
        approvals.get(role) and approvals[role].decision == MemoApproval.DECISION_APPROVED
        for role in req
    )


# ---------------------------------------------------------------------------
# Serialisation
# ---------------------------------------------------------------------------
def _approval_state(memo, current=None, req=None):
    req = req if req is not None else required_roles(memo)
    current = current if current is not None else _current_approvals(memo)
    state = {}
    for role in ROLE_ORDER:
        row = current.get(role)
        state[role] = {
            'role': role,
            'title': ROLE_TITLES[role],
            'required': role in req,
            'decision': row.decision if row else None,
            'approver_name': row.approver_name if row else '',
            'approver_title': row.approver_title if row else ROLE_TITLES[role],
            'note': row.note if row else '',
            'decided_at': _dt(row.decided_at) if row else None,
            'has_signature': bool(row and row.signature_data),
        }
    return state


def _serialize_attachment(att):
    return {
        'id': att.pk,
        'filename': att.filename,
        'content_type': att.content_type,
        'size': att.size,
        'created_at': _dt(att.created_at),
        'download_url': f'/api/v1/memos/{att.memo_id}/attachments/{att.pk}',
    }


def _external_recipients(raw):
    out = []
    if not isinstance(raw, list):
        return out
    for item in raw[:MAX_EXTERNAL_RECIPIENTS]:
        if not isinstance(item, dict):
            continue
        cleaned = {
            'organisation': str(item.get('organisation') or '').strip()[:160],
            'name': str(item.get('name') or '').strip()[:120],
            'email': str(item.get('email') or '').strip()[:120],
            'address': str(item.get('address') or '').strip()[:240],
        }
        if any(cleaned.values()):
            out.append(cleaned)
    return out


def serialize_memo(memo, user=None, detail=False):
    sender = memo.sender
    req = required_roles(memo)
    held = _roles_for_memo_user(user, memo) if user else []
    approvals = _current_approvals(memo)
    state = _approval_state(memo, current=approvals, req=req)
    recipient_rows = list(memo.memo_recipients.all())
    target_users = list(memo.target_users.all())
    attachments = list(memo.attachments.all())
    my_receipt = next((r for r in recipient_rows if user and r.user_id == user.pk), None)
    pending_roles = []
    if memo.status == Memo.STATUS_AWAITING:
        pending_roles = [
            r for r in held
            if r in req and not (approvals.get(r) and approvals[r].decision in (
                MemoApproval.DECISION_APPROVED,
                MemoApproval.DECISION_RETURNED,
                MemoApproval.DECISION_REJECTED))
        ]
    all_approved = _all_required_approved(memo, approvals=approvals, req=req)

    if memo.is_published and memo.is_external:
        internal_recipients = []
    elif memo.is_published and recipient_rows:
        internal_recipients = [_user_brief(r.user) for r in recipient_rows]
    elif memo.visibility == Memo.VISIBILITY_ALL_EXCO and not memo.is_external:
        internal_recipients = []  # described by audience label below
    else:
        internal_recipients = [_user_brief(u) for u in target_users]

    audience_label = ''
    if memo.is_external:
        orgs = [r.get('organisation') for r in (memo.external_recipients or [])
                if isinstance(r, dict) and r.get('organisation')]
        audience_label = '; '.join(orgs) if orgs else 'External recipients'
    elif memo.visibility == Memo.VISIBILITY_ALL_EXCO:
        audience_label = 'All Exco members'
    else:
        names = [u['name'] for u in internal_recipients]
        if len(names) > 4:
            audience_label = ', '.join(names[:4]) + f' +{len(names) - 4} more'
        else:
            audience_label = ', '.join(names) or 'Selected Exco members'

    data = {
        'id': memo.pk,
        'client_id': memo.client_id or '',
        'reference': memo.reference,
        'kind': memo.kind,
        'kind_label': memo.get_kind_display(),
        'subject': memo.subject,
        'body_preview': memo.body_preview,
        'priority': memo.priority,
        'priority_label': memo.get_priority_display(),
        'status': memo.status,
        'status_label': memo.get_status_display(),
        'visibility': memo.visibility,
        'audience_label': audience_label,
        'requires_acknowledgment': memo.requires_acknowledgment,
        'sender': _user_brief(sender),
        'target_users': [_user_brief(u) for u in target_users],
        'internal_recipients': internal_recipients,
        'external_recipients': memo.external_recipients if memo.is_external else [],
        'recipient_count': len(recipient_rows) if not memo.is_external else len(memo.external_recipients or []),
        'read_count': sum(1 for r in recipient_rows if r.read_at),
        'acknowledged_count': sum(1 for r in recipient_rows if r.acknowledged_at),
        'attachments': [_serialize_attachment(a) for a in attachments],
        'approvals': [
            {
                'id': row.pk,
                'role': row.role,
                'role_title': ROLE_TITLES.get(row.role, row.role),
                'decision': row.decision,
                'approver_name': row.approver_name,
                'approver_title': row.approver_title,
                'note': row.note,
                'round': row.round,
                'decided_at': _dt(row.decided_at),
                'has_signature': bool(row.signature_data),
            }
            for row in _current_approvals(memo).values()
        ],
        'approval_status': state,
        'required_roles': req,
        'my_roles': held,
        'pending_roles_for_me': pending_roles,
        'can_approve': bool(pending_roles),
        'can_edit': bool(user and user.pk == memo.sender_id and memo.is_editable),
        'can_submit': bool(user and user.pk == memo.sender_id and memo.is_editable),
        'can_cancel': bool(
            user and user.pk == memo.sender_id and
            memo.status in (Memo.STATUS_DRAFT, Memo.STATUS_AWAITING, Memo.STATUS_RETURNED)),
        'can_publish': bool(
            memo.status == Memo.STATUS_AWAITING and all_approved and
            (user and (user.pk == memo.sender_id or _is_admin(user)))),
        'can_export': bool(user and can_view_memo(user, memo)),
        'is_recipient': my_receipt is not None,
        'recipient_state': {
            'delivered_at': _dt(my_receipt.delivered_at) if my_receipt else None,
            'read_at': _dt(my_receipt.read_at) if my_receipt else None,
            'acknowledged_at': _dt(my_receipt.acknowledged_at) if my_receipt else None,
            'is_archived': bool(my_receipt.is_archived) if my_receipt else False,
        } if my_receipt else None,
        'can_acknowledge': bool(
            my_receipt and memo.status == Memo.STATUS_PUBLISHED and
            my_receipt.acknowledged_at is None),
        'submitted_at': _dt(memo.submitted_at),
        'published_at': _dt(memo.published_at),
        'returned_at': _dt(memo.returned_at),
        'rejected_at': _dt(memo.rejected_at),
        'cancelled_at': _dt(memo.cancelled_at),
        'resubmitted_count': memo.resubmitted_count,
        'revision': memo.revision,
        'created_at': _dt(memo.created_at),
        'updated_at': _dt(memo.updated_at),
    }
    if detail:
        data['body'] = memo.body
        data['approval_holders'] = {
            role: _holders_payload(role) for role in req
        }
    return data


def _holder_has_signature(user):
    cached = getattr(user, '_memo_has_signature', None)
    if cached is None:
        from accounts import signatures
        cached = signatures.active_for(user) is not None
        try:
            user._memo_has_signature = cached
        except Exception:
            pass
    return cached


def _holders_payload(role):
    holders = list(_role_holders(role))
    rows = [
        {
            'id': h.pk,
            'name': h.get_full_name() or h.email,
            'has_signature': _holder_has_signature(h),
        }
        for h in holders
    ]
    return {
        'role': role,
        'title': ROLE_TITLES[role],
        'holders': rows,
        'has_signature': any(r['has_signature'] for r in rows),
    }


# ---------------------------------------------------------------------------
# Visibility
# ---------------------------------------------------------------------------
def can_view_memo(user, memo):
    if not user or not getattr(user, 'pk', None):
        return False
    if _is_admin(user) or user.pk == memo.sender_id:
        return True
    if memo.memo_recipients.filter(user=user, hidden_at__isnull=True).exists():
        return True
    if memo.is_published and memo.kind == Memo.KIND_INTERNAL and \
            memo.visibility == Memo.VISIBILITY_ALL_EXCO and getattr(user, 'kind', '') == 'exco':
        return True
    held = set(_roles_for_memo_user(user, memo))
    req = set(required_roles(memo))
    if memo.status == Memo.STATUS_DRAFT:
        return False
    if held & req:
        return True
    return False


# ---------------------------------------------------------------------------
# Payload validation / create / update
# ---------------------------------------------------------------------------
def _clean_bool(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    text = str(value or '').strip().lower()
    return text in ('1', 'true', 'yes', 'on')


def _clean_memo_fields(data, memo=None):
    errors = {}
    existing_kind = memo.kind if memo else Memo.KIND_INTERNAL
    kind = str(data.get('kind', existing_kind) or existing_kind).strip().lower()
    if kind not in (Memo.KIND_INTERNAL, Memo.KIND_EXTERNAL):
        errors['kind'] = 'Choose internal or external memo.'
        kind = Memo.KIND_INTERNAL

    subject = str(data.get('subject', memo.subject if memo else '') or '').strip()
    if not subject:
        errors['subject'] = 'Subject is required.'
    if len(subject) > 255:
        errors['subject'] = 'Keep the subject under 255 characters.'

    body = str(data.get('body', memo.body if memo else '') or '').strip()
    if not body:
        errors['body'] = 'Memo body is required.'

    priority = str(data.get('priority', memo.priority if memo else Memo.PRIORITY_NORMAL)
                   or Memo.PRIORITY_NORMAL).strip().lower()
    if priority not in dict(Memo.PRIORITY_CHOICES):
        errors['priority'] = 'Choose normal, high or urgent priority.'
        priority = Memo.PRIORITY_NORMAL

    if kind == Memo.KIND_EXTERNAL:
        visibility = Memo.VISIBILITY_SELECTED
    else:
        visibility = str(data.get('visibility', memo.visibility if memo else Memo.VISIBILITY_SELECTED)
                         or Memo.VISIBILITY_SELECTED).strip().lower()
        if visibility not in dict(Memo.VISIBILITY_CHOICES):
            errors['visibility'] = 'Choose selected recipients or all Exco members.'
            visibility = Memo.VISIBILITY_SELECTED

    requires_ack = _clean_bool(data.get('requires_acknowledgment',
                                        memo.requires_acknowledgment if memo else False))

    external_recipients = []
    if kind == Memo.KIND_EXTERNAL:
        raw_ext = data.get('external_recipients')
        if raw_ext is None and memo is not None:
            raw_ext = memo.external_recipients
        if raw_ext is not None and not isinstance(raw_ext, list):
            errors['external_recipients'] = 'External recipients must be a list.'
        else:
            parsed = _external_recipients(raw_ext or [])
            if len(parsed) > MAX_EXTERNAL_RECIPIENTS:
                errors['external_recipients'] = (
                    f'Add at most {MAX_EXTERNAL_RECIPIENTS} external recipients.')
            for item in parsed:
                if not item.get('organisation'):
                    errors['external_recipients'] = (
                        'Every external recipient needs an organisation or institution.')
                    break
            external_recipients = [
                item for item in parsed if item.get('organisation')
            ]

    target_users = []
    if kind == Memo.KIND_INTERNAL and visibility == Memo.VISIBILITY_SELECTED:
        raw_ids = data.get('target_user_ids')
        if raw_ids is None:
            raw_ids = data.get('recipient_ids')
        if raw_ids is None and memo is not None:
            target_users = list(memo.target_users.all())
        else:
            if not isinstance(raw_ids, list):
                errors['target_user_ids'] = 'Recipients must be a list of user ids.'
                raw_ids = []
            ids = []
            for raw in raw_ids[:200]:
                try:
                    val = int(raw)
                except (TypeError, ValueError):
                    errors['target_user_ids'] = 'Recipients must be user ids.'
                    continue
                if val not in ids:
                    ids.append(val)
            found = list(User.objects.filter(pk__in=ids, is_active=True))
            if len(found) != len(ids):
                errors['target_user_ids'] = 'One or more selected recipients do not exist.'
            by_id = {u.pk: u for u in found}
            target_users = [by_id[i] for i in ids if i in by_id]
    elif memo is not None:
        target_users = []

    if errors:
        first = next(iter(errors.values()))
        raise MemoError(first, 400, 'validation')
    return {
        'kind': kind,
        'subject': subject,
        'body': body,
        'priority': priority,
        'visibility': visibility,
        'requires_acknowledgment': requires_ack,
        'external_recipients': external_recipients if kind == Memo.KIND_EXTERNAL else [],
        'target_users': target_users if kind == Memo.KIND_INTERNAL and
        visibility == Memo.VISIBILITY_SELECTED else [],
    }


def _next_reference(year=None):
    year = year or timezone.localdate().year
    prefix = f'MEMO-{year}-'
    last = (Memo.objects.filter(reference__startswith=prefix)
            .order_by('-reference').values_list('reference', flat=True).first())
    seq = 1
    if last:
        tail = last.rsplit('-', 1)[-1]
        if tail.isdigit():
            seq = int(tail) + 1
    return f'{prefix}{seq:05d}'


def find_by_client_id(user, client_id):
    """Return an existing memo for a retried form submission, if any."""
    cid = str(client_id or '').strip()[:64]
    if not cid or not user or not getattr(user, 'pk', None):
        return None
    return (Memo.objects.filter(sender=user, client_id=cid)
            .select_related('sender').first())


@transaction.atomic
def create_memo(user, data):
    fields = _clean_memo_fields(data)
    targets = fields.pop('target_users')
    assert_can_send(user, fields['kind'])
    assert_targets_allowed(user, fields['kind'], targets)
    client_id = str(data.get('client_id') or '').strip()[:64]
    if client_id:
        existing = find_by_client_id(user, client_id)
        if existing is not None:
            return existing
    memo = None
    last_err = None
    for _attempt in range(8):
        try:
            with transaction.atomic():
                memo = Memo.objects.create(
                    reference=_next_reference(), sender=user,
                    status=Memo.STATUS_DRAFT, client_id=client_id, **fields)
            break
        except IntegrityError as exc:
            if client_id:
                existing = find_by_client_id(user, client_id)
                if existing is not None:
                    return existing
            last_err = exc
            continue
    if memo is None:
        raise MemoError('Could not allocate a memo reference. Try again.', 500, 'reference') from last_err
    if targets:
        memo.target_users.set(targets)
    _audit(user, 'create', memo, kind=memo.kind)
    return memo


def update_memo(user, memo, data):
    if not user or user.pk != memo.sender_id:
        raise MemoError('Only the sender can edit this memo.', 403, 'forbidden')
    if not memo.is_editable:
        raise MemoError('Only draft or returned memos can be edited.', 409, 'not_editable')
    fields = _clean_memo_fields(data, memo=memo)
    targets = fields.pop('target_users')
    assert_can_send(user, fields['kind'])
    assert_targets_allowed(user, fields['kind'], targets)
    for key, value in fields.items():
        setattr(memo, key, value)
    memo.save()
    memo.target_users.set(targets)
    _audit(user, 'update', memo, revision=memo.revision)
    return memo


def cancel_memo(user, memo):
    if not user or user.pk != memo.sender_id:
        raise MemoError('Only the sender can cancel this memo.', 403, 'forbidden')
    if memo.status not in (Memo.STATUS_DRAFT, Memo.STATUS_AWAITING, Memo.STATUS_RETURNED):
        raise MemoError('Only an open memo can be cancelled.', 409, 'not_open')
    memo.status = Memo.STATUS_CANCELLED
    memo.cancelled_at = timezone.now()
    memo.save(update_fields=['status', 'cancelled_at', 'updated_at'])
    _audit(user, 'cancel', memo)
    invalidate_memo_caches([user])
    return memo


# ---------------------------------------------------------------------------
# Submit / approval / publish
# ---------------------------------------------------------------------------
def _validate_for_submit(memo):
    errors = []
    if not (memo.subject or '').strip():
        errors.append('Subject is required.')
    if not (memo.body or '').strip():
        errors.append('Memo body is required.')
    if memo.kind == Memo.KIND_EXTERNAL:
        ext = [r for r in (memo.external_recipients or [])
               if isinstance(r, dict) and (r.get('organisation') or '').strip()]
        if not ext:
            errors.append('Add at least one external organisation recipient.')
    else:
        if memo.visibility == Memo.VISIBILITY_SELECTED and memo.target_users.count() == 0:
            errors.append('Choose at least one Exco recipient.')
    if errors:
        raise MemoError(errors[0], 400, 'validation')


def _fallback_admins():
    """Active admins who can act when a signatory office has no holder."""
    supers = list(User.objects.filter(is_active=True, is_superuser=True).order_by('pk'))
    if supers:
        return supers
    return list(User.objects.filter(is_active=True, is_staff=True).order_by('pk')[:5])


def _notify_approvers(memo, exclude_user=None):
    notified = set()
    req = required_roles(memo)
    sender_name = memo.sender.get_full_name() or memo.sender.email
    for role in req:
        holders = list(_role_holders(role))
        if not holders:
            holders = _fallback_admins()
        for holder in holders:
            if exclude_user and holder.pk == exclude_user.pk:
                continue
            if holder.pk in notified:
                continue
            notified.add(holder.pk)
            _notify(
                holder,
                f'Memo awaiting your sign-off — {memo.reference}',
                f'{sender_name} submitted “{memo.subject}”. '
                f'It needs {ROLE_TITLES[role]} approval before it can be issued.',
                f'/dashboard/memos/{memo.pk}/',
            )


@transaction.atomic
def submit_memo(user, memo):
    memo = (Memo.objects.select_for_update().select_related('sender')
            .prefetch_related('target_users').get(pk=memo.pk))
    if user.pk != memo.sender_id:
        raise MemoError('Only the sender can submit this memo.', 403, 'forbidden')
    if memo.status not in (Memo.STATUS_DRAFT, Memo.STATUS_RETURNED):
        raise MemoError('This memo has already been submitted.', 409, 'not_editable')
    _validate_for_submit(memo)
    assert_can_send(user, memo.kind)
    if memo.kind == Memo.KIND_INTERNAL:
        if memo.visibility == Memo.VISIBILITY_SELECTED:
            targets = list(memo.target_users.all())
            assert_targets_allowed(user, memo.kind, targets)
            if not targets:
                raise MemoError('Choose at least one Exco recipient.', 400, 'validation')
        elif not _recipient_users_for(memo):
            raise MemoError('No Exco recipients match the current memo routing rules.',
                            400, 'validation')
    now = timezone.now()
    was_returned = memo.status == Memo.STATUS_RETURNED
    if was_returned:
        memo.resubmitted_count += 1
        memo.revision += 1
    memo.status = Memo.STATUS_AWAITING
    memo.submitted_at = now
    memo.submitted_by = user
    memo.returned_at = None
    memo.rejected_at = None
    memo.cancelled_at = None
    memo.save(update_fields=[
        'status', 'submitted_at', 'submitted_by', 'returned_at', 'rejected_at',
        'cancelled_at', 'revision', 'resubmitted_count', 'updated_at'])
    _audit(user, 'resubmit' if was_returned else 'submit', memo,
           revision=memo.revision,
           required_roles=required_roles(memo))
    _notify_approvers(memo, exclude_user=user)
    invalidate_memo_caches([user])
    return memo


@transaction.atomic
def decide_memo(user, memo, decision, role=None, note=''):
    memo = (Memo.objects.select_for_update().select_related('sender')
            .prefetch_related('approvals__approver', 'target_users').get(pk=memo.pk))
    if memo.status != Memo.STATUS_AWAITING:
        raise MemoError('This memo is not awaiting approval.', 409, 'not_awaiting')
    aliases = {
        'approve': MemoApproval.DECISION_APPROVED,
        'approved': MemoApproval.DECISION_APPROVED,
        'return': MemoApproval.DECISION_RETURNED,
        'returned': MemoApproval.DECISION_RETURNED,
        'reject': MemoApproval.DECISION_REJECTED,
        'rejected': MemoApproval.DECISION_REJECTED,
    }
    decision = str(decision or '').strip().lower()
    decision = aliases.get(decision, decision)
    if decision not in (MemoApproval.DECISION_APPROVED,
                        MemoApproval.DECISION_RETURNED,
                        MemoApproval.DECISION_REJECTED):
        raise MemoError('Choose approve, return or reject.', 400, 'invalid_decision')
    note = str(note or '').strip()[:2000]

    req = required_roles(memo)
    held = [r for r in _roles_for_memo_user(user, memo) if r in req]
    if not held:
        titles = ' and '.join(ROLE_TITLES[r] for r in req)
        raise MemoError(f'Only the {titles} can act on this memo.', 403, 'forbidden')

    requested = None
    if role:
        raw = str(role).strip().lower()
        requested = ROLE_ALIASES.get(raw)
        if requested not in held:
            raise MemoError('You do not hold that office, so you cannot sign as it.',
                            403, 'forbidden')

    current = _current_approvals(memo)
    def _acted(r):
        return current.get(r) is not None

    if requested:
        if _acted(requested):
            raise MemoError(f'{ROLE_TITLES[requested]} has already acted on this memo.',
                            409, 'already_acted')
        sign_role = requested
    else:
        pending = [r for r in held if not _acted(r)]
        if not pending:
            raise MemoError('You have already acted on this memo.', 409, 'already_acted')
        if len(pending) > 1:
            raise MemoError('You hold both offices — choose which office you are acting as.',
                            400, 'role_required')
        sign_role = pending[0]

    signature_b64 = ''
    signature_sha = ''
    if decision == MemoApproval.DECISION_APPROVED and memo.kind == Memo.KIND_EXTERNAL:
        from accounts import signatures
        try:
            sig = signatures.require_active_signature(user, 'external memo sign-off')
        except Exception as exc:
            msgs = getattr(exc, 'messages', None)
            raise MemoError(msgs[0] if msgs else str(exc), 400, 'signature_required')
        png = bytes(sig.image)
        signature_b64 = base64.b64encode(png).decode('ascii')
        signature_sha = hashlib.sha256(png).hexdigest()

    approval = MemoApproval.objects.create(
        memo=memo, role=sign_role, decision=decision, round=memo.revision,
        approver=user, approver_name=user.get_full_name() or user.email,
        approver_title=ROLE_TITLES[sign_role], note=note,
        signature_data=signature_b64, signature_sha256=signature_sha,
    )
    now = timezone.now()
    sender_name = memo.sender.get_full_name() or memo.sender.email
    if decision == MemoApproval.DECISION_APPROVED:
        # Refresh stored relation so _all_required_approved sees the new row.
        memo._prefetched_objects_cache.pop('approvals', None)
        if _all_required_approved(memo):
            _publish_locked(user, memo)
        else:
            memo.save(update_fields=['updated_at'])
        _audit(user, 'approve', memo, role=sign_role, round=memo.revision,
               signature_sha256=signature_sha)
    elif decision == MemoApproval.DECISION_RETURNED:
        memo.status = Memo.STATUS_RETURNED
        memo.returned_at = now
        memo.save(update_fields=['status', 'returned_at', 'updated_at'])
        _audit(user, 'return', memo, role=sign_role, round=memo.revision, note=note)
        _notify(
            memo.sender,
            f'Memo returned for revision — {memo.reference}',
            f'{ROLE_TITLES[sign_role]} returned “{memo.subject}” for revision.' +
            (f' Note: {note}' if note else ''),
            f'/dashboard/memos/{memo.pk}/',
        )
    else:
        memo.status = Memo.STATUS_REJECTED
        memo.rejected_at = now
        memo.save(update_fields=['status', 'rejected_at', 'updated_at'])
        _audit(user, 'reject', memo, role=sign_role, round=memo.revision, note=note)
        _notify(
            memo.sender,
            f'Memo rejected — {memo.reference}',
            f'{ROLE_TITLES[sign_role]} rejected “{memo.subject}”.' +
            (f' Note: {note}' if note else ''),
            f'/dashboard/memos/{memo.pk}/',
        )
    invalidate_memo_caches([user, memo.sender_id])
    return memo


# ---------------------------------------------------------------------------
# Memo routing policy (rank / office rules + external send permission)
# ---------------------------------------------------------------------------
def _active_office_map(user):
    if not user or not getattr(user, 'pk', None):
        return {}
    return {
        a.office_id: int(a.office.rank or 0)
        for a in user.office_assignments.filter(is_active=True).select_related('office')
    }


def _office_rank(office_map):
    return max(office_map.values()) if office_map else 0


def _sender_rules(user, kind):
    office_map = _active_office_map(user)
    rank = _office_rank(office_map)
    rules = (MemoRouteRule.objects.filter(is_active=True)
             .select_related('sender_office', 'recipient_office')
             .order_by('priority', 'id'))
    matched = []
    for rule in rules:
        if rule.kind not in (kind, MemoRouteRule.KIND_BOTH):
            continue
        if rule.sender_min_rank and rank < rule.sender_min_rank:
            continue
        if rule.sender_office_id and rule.sender_office_id not in office_map:
            continue
        matched.append(rule)
    return office_map, rank, matched


def _default_send_allowed(user, kind, policy):
    is_exco = getattr(user, 'kind', '') == 'exco'
    has_office = bool(_active_office_map(user))
    if kind == Memo.KIND_EXTERNAL:
        return bool((is_exco and policy.allow_exco_external) or
                    (has_office and policy.allow_office_external))
    return bool((is_exco and policy.allow_exco_internal) or
                (has_office and policy.allow_office_internal))


def _send_context(user, kind):
    """Evaluate the active policy and matching route rules for one sender."""
    policy = MemoPolicy.current()
    office_map, rank, rules = _sender_rules(user, kind)
    default_allowed = _default_send_allowed(user, kind, policy)
    blanket = next((r for r in rules if r.is_blanket), None)
    allow_scopes = [r for r in rules if r.allow and not r.is_blanket]
    deny_scopes = [r for r in rules if not r.allow and not r.is_blanket]
    if blanket is not None:
        allowed = bool(blanket.allow)
        reason = '' if allowed else f'Blocked by routing rule “{blanket.label}”.'
        restricted = allowed and bool(deny_scopes)
        mode = 'blanket_allow' if allowed else 'blanket_deny'
    elif allow_scopes:
        allowed = True
        reason = ''
        restricted = True
        mode = 'scoped_allow'
    else:
        allowed = default_allowed
        reason = ('' if allowed else
                  'Your role is not permitted to send this kind of memo.')
        restricted = allowed and bool(deny_scopes)
        mode = 'default'
    return {
        'allowed': allowed,
        'reason': reason,
        'mode': mode,
        'default_allowed': default_allowed,
        'restricted': restricted,
        'blanket': blanket,
        'allow_scopes': allow_scopes,
        'deny_scopes': deny_scopes,
        'office_map': office_map,
        'rank': rank,
        'policy': policy,
    }


def _recipient_matches_rule(rule, target_offices, target_rank):
    if rule.recipient_office_id and rule.recipient_office_id not in target_offices:
        return False
    if rule.recipient_min_rank and target_rank < rule.recipient_min_rank:
        return False
    return True


def _target_allowed(ctx, kind, target):
    if kind != Memo.KIND_INTERNAL or not ctx['restricted']:
        return True
    if not target or not getattr(target, 'pk', None):
        return False
    target_map = _active_office_map(target)
    target_rank = _office_rank(target_map)
    denied = any(
        _recipient_matches_rule(r, target_map, target_rank)
        for r in ctx['deny_scopes'])
    if denied:
        return False
    if ctx['mode'] == 'scoped_allow':
        return any(
            _recipient_matches_rule(r, target_map, target_rank)
            for r in ctx['allow_scopes'])
    return True


def assess_send_permission(user, kind):
    """Public dict with whether ``user`` may send ``kind`` and why."""
    if not user or not getattr(user, 'pk', None):
        return {'allowed': False, 'reason': 'Sign in to send memos.',
                'restricted': False, 'is_admin': False}
    if _is_admin(user):
        return {'allowed': True, 'reason': '', 'restricted': False,
                'is_admin': True, 'mode': 'admin'}
    if not can_use_memos(user):
        return {'allowed': False,
                'reason': 'The memo workspace is available to Exco members and office holders.',
                'restricted': False, 'is_admin': False, 'mode': 'none'}
    ctx = _send_context(user, kind)
    return {
        'allowed': ctx['allowed'],
        'reason': ctx['reason'],
        'restricted': ctx['restricted'],
        'is_admin': False,
        'mode': ctx['mode'],
        'default_allowed': ctx['default_allowed'],
        'matched_rules': len(ctx['allow_scopes']) + len(ctx['deny_scopes']) +
        (1 if ctx['blanket'] else 0),
    }


def can_send_kind(user, kind):
    return bool(assess_send_permission(user, kind)['allowed'])


def assert_can_send(user, kind):
    info = assess_send_permission(user, kind)
    if not info['allowed']:
        raise MemoError(info['reason'] or 'You are not permitted to send this kind of memo.',
                        403, 'kind_forbidden')


def memo_sender_permissions(user):
    """Permission summary for the memo form and settings screens."""
    policy = MemoPolicy.current()
    internal = assess_send_permission(user, Memo.KIND_INTERNAL)
    external = assess_send_permission(user, Memo.KIND_EXTERNAL)
    return {
        'can_send_internal': internal['allowed'],
        'internal_reason': internal.get('reason', ''),
        'internal_restricted': bool(internal.get('restricted')),
        'can_send_external': external['allowed'],
        'external_reason': external.get('reason', ''),
        'is_admin': bool(_is_admin(user)),
        'policy': {
            'allow_exco_internal': policy.allow_exco_internal,
            'allow_exco_external': policy.allow_exco_external,
            'allow_office_internal': policy.allow_office_internal,
            'allow_office_external': policy.allow_office_external,
        },
    }


def assert_targets_allowed(sender, kind, targets):
    if kind != Memo.KIND_INTERNAL or _is_admin(sender):
        return
    if not can_use_memos(sender):
        raise MemoError('The memo workspace is available to Exco members and office holders.',
                        403, 'forbidden')
    ctx = _send_context(sender, kind)
    if not ctx['allowed']:
        raise MemoError(ctx['reason'] or 'You are not permitted to send this kind of memo.',
                        403, 'kind_forbidden')
    if not ctx['restricted']:
        return
    for target in targets:
        if not _target_allowed(ctx, kind, target):
            name = ((target.get_full_name() or '').strip() or target.email)
            raise MemoError(
                f'Routing rules do not allow you to send this memo to {name}.',
                403, 'recipient_forbidden')


def filter_allowed_internal_recipients(sender, users):
    users = list(users)
    if _is_admin(sender):
        return users
    if not can_use_memos(sender):
        return []
    ctx = _send_context(sender, Memo.KIND_INTERNAL)
    if not ctx['allowed']:
        return []
    if not ctx['restricted']:
        return users
    return [u for u in users if _target_allowed(ctx, Memo.KIND_INTERNAL, u)]


def _recipient_users_for(memo):
    if memo.kind == Memo.KIND_EXTERNAL:
        return []
    if memo.visibility == Memo.VISIBILITY_ALL_EXCO:
        qs = User.objects.filter(is_active=True, kind='exco')
        qs = list(qs.exclude(pk=memo.sender_id).distinct().order_by('pk'))
        return filter_allowed_internal_recipients(memo.sender, qs)
    else:
        qs = memo.target_users.filter(is_active=True)
    return list(qs.exclude(pk=memo.sender_id).distinct().order_by('pk'))


@transaction.atomic
def _publish_locked(user, memo):
    req = required_roles(memo)
    current = _current_approvals(memo)
    missing = [
        ROLE_TITLES[r] for r in req
        if not (current.get(r) and current[r].decision == MemoApproval.DECISION_APPROVED)
    ]
    if missing:
        raise MemoError(
            'Waiting for approval from ' + ' and '.join(missing) + '.',
            409, 'not_approved')
    if memo.status == Memo.STATUS_PUBLISHED:
        return memo
    if memo.status != Memo.STATUS_AWAITING:
        raise MemoError('This memo cannot be published from its current state.',
                        409, 'not_publishable')
    recipients = _recipient_users_for(memo)
    now = timezone.now()
    rows = []
    for recipient in recipients:
        if not MemoRecipient.objects.filter(memo=memo, user=recipient).exists():
            rows.append(MemoRecipient(memo=memo, user=recipient, delivered_at=now))
    if rows:
        MemoRecipient.objects.bulk_create(rows, ignore_conflicts=True)

    memo.issue_snapshot = build_memo_context(
        memo, recipients=recipients, published_at=now,
        status_override=Memo.STATUS_PUBLISHED)
    memo.status = Memo.STATUS_PUBLISHED
    memo.published_at = now
    memo.published_by = user
    memo.save(update_fields=['status', 'published_at', 'published_by',
                             'issue_snapshot', 'updated_at'])
    preview = memo.body_preview
    kind_label = 'External memo' if memo.is_external else 'Internal memo'
    for recipient in recipients:
        _notify(
            recipient,
            f'{kind_label}: {memo.subject}',
            f'{memo.reference} from {memo.sender.get_full_name() or memo.sender.email}: {preview}',
            f'/dashboard/memos/{memo.pk}/',
        )
    _notify(
        memo.sender,
        f'Memo published — {memo.reference}',
        f'“{memo.subject}” has been approved and published.',
        f'/dashboard/memos/{memo.pk}/',
    )
    _audit(user, 'publish', memo, recipients=len(recipients),
           external=len(memo.external_recipients or []) if memo.is_external else 0,
           revision=memo.revision)
    invalidate_memo_caches([user, memo.sender_id] + recipients)
    return memo


def publish_memo(user, memo):
    memo = (Memo.objects.select_for_update().select_related('sender')
            .prefetch_related('approvals__approver', 'target_users', 'memo_recipients')
            .get(pk=memo.pk))
    if memo.status == Memo.STATUS_PUBLISHED:
        if user.pk == memo.sender_id or _is_admin(user) or can_view_memo(user, memo):
            return memo
        raise MemoError('Forbidden.', 403, 'forbidden')
    if user.pk != memo.sender_id and not _is_admin(user):
        raise MemoError('Only the sender can publish this memo.', 403, 'forbidden')
    return _publish_locked(user, memo)


# ---------------------------------------------------------------------------
# Recipient actions
# ---------------------------------------------------------------------------
def _recipient_row(user, memo):
    if not user or not getattr(user, 'pk', None):
        raise MemoError('Forbidden.', 403, 'forbidden')
    row = memo.memo_recipients.filter(user=user, hidden_at__isnull=True).first()
    if row is None:
        raise MemoError('Only an addressed recipient can do that.', 403, 'not_recipient')
    return row


def mark_read(user, memo):
    row = _recipient_row(user, memo)
    if row.read_at is None:
        row.read_at = timezone.now()
        row.save(update_fields=['read_at'])
        invalidate_memo_caches([user])
    return row


def acknowledge(user, memo):
    row = _recipient_row(user, memo)
    if memo.status != Memo.STATUS_PUBLISHED:
        raise MemoError('Only published memos can be acknowledged.', 409, 'not_published')
    now = timezone.now()
    fields = []
    if row.read_at is None:
        row.read_at = now
        fields.append('read_at')
    if row.acknowledged_at is None:
        row.acknowledged_at = now
        fields.append('acknowledged_at')
    if fields:
        row.save(update_fields=fields)
        _audit(user, 'acknowledge', memo)
        invalidate_memo_caches([user])
    return row


def set_archived(user, memo, archived=True):
    row = _recipient_row(user, memo)
    archived = bool(archived)
    if row.is_archived != archived:
        row.is_archived = archived
        row.save(update_fields=['is_archived'])
        _audit(user, 'archive' if archived else 'unarchive', memo)
        invalidate_memo_caches([user])
    return row


# ---------------------------------------------------------------------------
# Attachments (private DB bytes)
# ---------------------------------------------------------------------------
def add_attachment(user, memo, data):
    if not user or user.pk != memo.sender_id:
        raise MemoError('Only the sender can attach files to this memo.', 403, 'forbidden')
    if not memo.is_editable:
        raise MemoError('Attachments can only be added to draft or returned memos.',
                        409, 'not_editable')
    raw = data.get('data') if isinstance(data, dict) else None
    if raw is None and isinstance(data, dict):
        raw = data.get('content_base64')
    if not isinstance(raw, str) or not raw.strip():
        raise MemoError('Choose a file to attach.', 400, 'missing_file')
    text = raw.strip()
    if text.startswith('data:'):
        text = text.split(',', 1)[-1]
    try:
        payload = base64.b64decode(text, validate=True)
    except (binascii.Error, ValueError):
        raise MemoError('The attachment could not be decoded. Try uploading again.',
                        400, 'invalid_file')
    if not payload:
        raise MemoError('The chosen file is empty.', 400, 'empty_file')
    if len(payload) > MAX_ATTACHMENT_BYTES:
        raise MemoError('Each attachment must be 10 MB or smaller.', 400, 'too_large')
    existing = memo.attachments.count()
    if existing >= MAX_ATTACHMENTS_PER_MEMO:
        raise MemoError(f'A memo can hold at most {MAX_ATTACHMENTS_PER_MEMO} attachments.',
                        400, 'too_many')
    raw_name = str(data.get('filename') or '').strip() or 'attachment'
    filename = Path(raw_name.replace('\\', '/')).name
    filename = re.sub(r'[\x00-\x1f\x7f]+', '', filename).strip()[:200] or 'attachment'
    content_type = str(data.get('content_type') or '').strip()[:120]
    if not content_type:
        content_type = mimetypes.guess_type(filename)[0] or 'application/octet-stream'
    att = MemoAttachment.objects.create(
        memo=memo, uploaded_by=user, filename=filename,
        content_type=content_type, size=len(payload), data=payload)
    _audit(user, 'attachment_add', memo, filename=filename, size=len(payload))
    return att


def delete_attachment(user, memo, attachment):
    if not user or user.pk != memo.sender_id:
        raise MemoError('Only the sender can remove attachments.', 403, 'forbidden')
    if not memo.is_editable:
        raise MemoError('Attachments can only be removed from draft or returned memos.',
                        409, 'not_editable')
    filename = attachment.filename
    attachment.delete()
    _audit(user, 'attachment_remove', memo, filename=filename)


# ---------------------------------------------------------------------------
# Document context (published -> frozen issue_snapshot; else live)
# ---------------------------------------------------------------------------
STATUS_WATERMARKS = {
    Memo.STATUS_DRAFT: 'DRAFT',
    Memo.STATUS_AWAITING: 'AWAITING APPROVAL',
    Memo.STATUS_RETURNED: 'RETURNED FOR REVISION',
    Memo.STATUS_REJECTED: 'REJECTED',
    Memo.STATUS_CANCELLED: 'CANCELLED',
}


def build_memo_context(memo, recipients=None, published_at=None, status_override=None):
    req = required_roles(memo)
    current = _current_approvals(memo)
    sender = memo.sender
    sender_offices = [
        a.display_label or a.office.name
        for a in sender.office_assignments.filter(is_active=True).select_related('office')
    ]
    if recipients is None:
        if memo.pk and memo.status == Memo.STATUS_PUBLISHED:
            recipients = [r.user for r in memo.memo_recipients.select_related('user')]
        elif memo.kind == Memo.KIND_INTERNAL:
            recipients = _recipient_users_for(memo)
        else:
            recipients = []
    external = _external_recipients(memo.external_recipients) if memo.is_external else []
    if memo.is_external:
        orgs = [r['organisation'] for r in external if r.get('organisation')]
        recipients_label = '; '.join(orgs) if orgs else 'External recipient'
    elif memo.visibility == Memo.VISIBILITY_ALL_EXCO:
        recipients_label = 'All Exco members'
    else:
        names = [(u.get_full_name() or u.email) for u in recipients]
        recipients_label = ', '.join(names) if names else 'Selected Exco members'

    signatories = []
    for role in req:
        row = current.get(role)
        signatories.append({
            'role': role,
            'role_title': ROLE_TITLES[role],
            'decision': row.decision if row else None,
            'name': row.approver_name if row else '',
            'approver_title': row.approver_title if row else ROLE_TITLES[role],
            'note': row.note if row else '',
            'decided_at': _dt(row.decided_at) if row else None,
            'signature_png': row.signature_data if row else '',
            'signature_sha256': row.signature_sha256 if row else '',
        })

    published = published_at or memo.published_at
    date_value = published or memo.submitted_at or memo.created_at or timezone.now()
    status = status_override or memo.status
    return {
        'version': 1,
        'id': memo.pk,
        'client_id': memo.client_id or '',
        'reference': memo.reference,
        'kind': memo.kind,
        'kind_label': memo.get_kind_display(),
        'subject': memo.subject,
        'body': memo.body,
        'priority': memo.priority,
        'priority_label': memo.get_priority_display(),
        'status': status,
        'status_label': dict(Memo.STATUS_CHOICES).get(status, status),
        'watermark': STATUS_WATERMARKS.get(status, ''),
        'date': _dt(date_value),
        'published_at': _dt(published),
        'created_at': _dt(memo.created_at),
        'sender': {
            'id': sender.pk,
            'name': (sender.get_full_name() or '').strip() or sender.email,
            'email': sender.email,
            'offices': sender_offices,
            'title': ', '.join(sender_offices) if sender_offices else (
                'Exco Member' if getattr(sender, 'kind', '') == 'exco' else 'Member'),
        },
        'recipients': {
            'internal': [{
                'id': u.pk, 'name': (u.get_full_name() or '').strip() or u.email,
                'email': u.email,
            } for u in recipients],
            'external': external,
            'label': recipients_label,
        },
        'approvals_required': req,
        'signatories': signatories,
        'attachments': [{
            'filename': a.filename, 'size': a.size,
            'content_type': a.content_type,
        } for a in memo.attachments.all()],
        'revision': memo.revision,
    }


def memo_document_context(memo):
    if memo.status == Memo.STATUS_PUBLISHED and memo.issue_snapshot:
        return dict(memo.issue_snapshot)
    return build_memo_context(memo)


# ---------------------------------------------------------------------------
# Listing
# ---------------------------------------------------------------------------
def list_memos(user, *, box='inbox', kind='', status='', q='', archived=None):
    qs = memo_queryset()
    q = (q or '').strip()
    kind = (kind or '').strip().lower()
    status = (status or '').strip().lower()
    box = (box or 'inbox').strip().lower()
    if box not in ('inbox', 'sent', 'approvals', 'all'):
        box = 'inbox'

    if box == 'inbox':
        is_arch = bool(archived)
        qs = qs.filter(
            status=Memo.STATUS_PUBLISHED,
            memo_recipients__user=user,
            memo_recipients__hidden_at__isnull=True,
            memo_recipients__is_archived=is_arch,
        ).distinct()
    elif box == 'sent':
        qs = qs.filter(sender=user)
    elif box == 'approvals':
        from accounts.models import OfficeAssignment
        qs = (Memo.objects.filter(status=Memo.STATUS_AWAITING)
              .select_related('sender')
              .prefetch_related(
                  Prefetch(
                      'sender__office_assignments',
                      queryset=OfficeAssignment.objects.filter(is_active=True)
                      .select_related('office'),
                      to_attr='active_office_assignments',
                  ),
                  Prefetch(
                      'approvals',
                      queryset=MemoApproval.objects.only(
                          'id', 'memo_id', 'role', 'decision', 'round',
                          'decided_at', 'approver_name'),
                  ))
              .distinct())
    else:
        qs = qs.all()

    if kind in (Memo.KIND_INTERNAL, Memo.KIND_EXTERNAL):
        qs = qs.filter(kind=kind)
    if status in dict(Memo.STATUS_CHOICES):
        qs = qs.filter(status=status)
    if q:
        qs = qs.filter(Q(reference__icontains=q) | Q(subject__icontains=q) |
                       Q(body__icontains=q))

    qs = qs.order_by('-created_at', '-id')

    if box == 'approvals':
        user_roles = set(_roles_for_user(user))
        is_admin = _is_admin(user)
        if not user_roles and not is_admin:
            return []
        # Resolve holder availability lazily (at most once per role) instead
        # of issuing an EXISTS query for every awaiting memo when an admin
        # may cover a vacant signatory office.
        vacant = {}
        rows = []
        for memo in qs[:300]:
            req = set(required_roles(memo))
            if is_admin:
                for role in req:
                    if role not in vacant:
                        vacant[role] = not _role_holders(role).exists()
                needed = {r for r in req if r in user_roles or vacant.get(r)}
            else:
                needed = req & user_roles
            if not needed:
                continue
            current = _current_approvals(memo)
            if any(role not in current for role in needed):
                rows.append(memo)
                if len(rows) >= 200:
                    break
        return rows
    if box == 'all':
        rows = [m for m in qs[:400] if can_view_memo(user, m)]
        return rows[:200]
    return list(qs[:200])


def memo_counts(user, approvals_pending=None):
    from core.querystats import batch_queryset_counts
    inbox_qs = MemoRecipient.objects.filter(
        user=user, is_archived=False, memo__status=Memo.STATUS_PUBLISHED)
    # One UNION ALL query resolves the inbox total, unread and draft counts
    # instead of one aggregate + one COUNT round trip per request.
    counts = batch_queryset_counts({
        'inbox_total': inbox_qs,
        'inbox_unread': inbox_qs.filter(read_at__isnull=True),
        'drafts': Memo.objects.filter(
            sender=user, status__in=(Memo.STATUS_DRAFT, Memo.STATUS_RETURNED)),
    })
    inbox_unread = int(counts.get('inbox_unread', 0) or 0)
    inbox_total = int(counts.get('inbox_total', 0) or 0)
    drafts = int(counts.get('drafts', 0) or 0)
    if approvals_pending is None:
        approvals_pending = len(list_memos(user, box='approvals'))
    return {
        'inbox_unread': inbox_unread,
        'inbox_total': inbox_total,
        'approvals_pending': approvals_pending,
        'drafts': drafts,
    }
