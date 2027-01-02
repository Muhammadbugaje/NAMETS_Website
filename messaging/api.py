"""Messaging API — mounted at /api/v1/messages."""

from __future__ import annotations

import base64
import binascii
import json
from urllib.parse import quote

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, F, OuterRef, Prefetch, Q, Subquery
from django.http import HttpResponse
from django.utils import timezone
from ninja import Router

from accounts.models import OfficeAssignment
from core.supabase_auth import DjangoTokenAuth, SupabaseJWTAuth
from ninja.security import django_auth

from .models import Conversation, ConversationParticipant, Message, MessageAttachment

User = get_user_model()
router = Router(tags=['messages'])
AUTH = [django_auth, SupabaseJWTAuth(), DjangoTokenAuth()]

MAX_BODY_CHARS = 8000
MAX_ATTACHMENTS = 5
MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
MAX_TOTAL_ATTACHMENT_BYTES = 20 * 1024 * 1024


class MessageError(Exception):
    def __init__(self, message, status=400, code=''):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code


def _err(request, message, status=400, code=''):
    from api.api import api
    return api.create_response(
        request, {'detail': message, **({'code': code} if code else {})}, status=status)


def _iso(value):
    return value.isoformat() if value else None


def _can_use(user):
    return bool(user and getattr(user, 'is_authenticated', False) and getattr(user, 'is_active', True))


def _office_prefetch():
    """Prefetch active office assignments in one query instead of N+1."""
    return Prefetch(
        'office_assignments',
        queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
        to_attr='active_office_assignments',
    )


def _office_labels(user):
    rows = getattr(user, 'active_office_assignments', None)
    if rows is None:
        rows = list(user.office_assignments.filter(is_active=True).select_related('office'))
    return [a.display_label or a.office.name for a in rows]


def _user_brief(user):
    if not user:
        return None
    offices = _office_labels(user)
    name = (user.get_full_name() or '').strip() or user.email
    initials = ''.join(w[0] for w in name.split()[:2]).upper() or '?'
    return {
        'id': user.pk,
        'name': name,
        'email': user.email,
        'initials': initials,
        'kind': getattr(user, 'kind', 'student'),
        'offices': offices,
        'title': ', '.join(offices) if offices else (
            'Exco Member' if getattr(user, 'kind', '') == 'exco' else 'Member'),
    }


def _attachment_meta(att):
    return {
        'id': att.pk,
        'filename': att.filename,
        'content_type': att.content_type,
        'size': att.size,
        'download_url': f'/api/v1/messages/attachments/{att.pk}',
    }


def _serialize_message(message, user):
    return {
        'id': message.pk,
        'conversation': message.conversation_id,
        'sender': _user_brief(message.sender),
        'body': message.body,
        'is_mine': bool(user and message.sender_id == user.pk),
        'attachments': [_attachment_meta(a) for a in message.attachments.all()],
        'client_id': message.client_id or '',
        'created_at': _iso(message.created_at),
        'edited_at': _iso(message.edited_at),
    }


def _membership(thread, user):
    return ConversationParticipant.objects.filter(conversation=thread, user=user).first()


def _unread_annotation_filter(user):
    return (
        Q(conversation__messages__sender_id__isnull=False)
        & ~Q(conversation__messages__sender_id=user.pk)
        & (Q(last_read_at__isnull=True) |
           Q(conversation__messages__created_at__gt=F('last_read_at')))
    )


def _unread_map(user, thread_ids=None):
    """One aggregate query for thread unread counts.

    When ``thread_ids`` is omitted the map covers every conversation the user
    participates in (used by the dashboard for both its previews and total).
    """
    if thread_ids is not None and not thread_ids:
        return {}
    qs = ConversationParticipant.objects.filter(user=user)
    if thread_ids is not None:
        qs = qs.filter(conversation_id__in=thread_ids)
    rows = (qs
            .annotate(unread_total=Count(
                'conversation__messages', filter=_unread_annotation_filter(user)))
            .values_list('conversation_id', 'unread_total'))
    return {cid: int(total or 0) for cid, total in rows}


def _unread_for(thread, user):
    member = _membership(thread, user)
    if not member:
        return 0
    qs = thread.messages.exclude(sender=user)
    if member.last_read_at:
        qs = qs.filter(created_at__gt=member.last_read_at)
    return qs.count()


def _threads_with_relations(queryset):
    participant_qs = (ConversationParticipant.objects.select_related('user')
                      .prefetch_related(Prefetch(
                          'user__office_assignments',
                          queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
                          to_attr='active_office_assignments')))
    return queryset.prefetch_related(Prefetch('participants', queryset=participant_qs))


def _latest_messages(threads):
    """Fetch every thread's latest message in one query."""
    last_msg_id = Subquery(
        Message.objects.filter(conversation_id=OuterRef('pk'))
        .order_by('-created_at', '-id').values('id')[:1])
    ids = []
    for thread in threads:
        mid = getattr(thread, 'last_msg_id', None)
        if mid:
            ids.append(mid)
    if not ids:
        return {}
    rows = (Message.objects.filter(pk__in=ids).select_related('sender')
            .prefetch_related('attachments'))
    return {m.pk: m for m in rows}


_UNSET = object()


def _serialize_thread(thread, user, members=None, last=_UNSET, unread=None):
    parts = list(members if members is not None else thread.participants.all())
    users = [p.user for p in parts]
    # Users reached through select_related don't carry prefetched office attrs.
    for u in users:
        if not hasattr(u, 'active_office_assignments'):
            u.active_office_assignments = list(
                u.office_assignments.filter(is_active=True).select_related('office'))
    others = [u for u in users if u.pk != user.pk]
    if thread.kind == Conversation.KIND_DIRECT and others:
        title = (others[0].get_full_name() or '').strip() or others[0].email
        offices = _office_labels(others[0])
        small = ', '.join(offices) or (
            'Exco Member' if getattr(others[0], 'kind', '') == 'exco' else 'Member')
    else:
        title = thread.subject or ', '.join(
            ((u.get_full_name() or '').strip() or u.email).split()[0] for u in users[:4])
        small = f'{max(1, len(users))} participants'
    if last is _UNSET:
        last = (thread.messages.select_related('sender')
                .prefetch_related('attachments').order_by('-created_at', '-id').first())
    preview = ''
    if last:
        text = ' '.join((last.body or '').split())
        preview = text[:120] + ('…' if len(text) > 120 else '')
        if not preview and last.attachments.all():
            preview = '📎 Attachment'
    if unread is None:
        unread = _unread_for(thread, user)
    return {
        'id': thread.pk,
        'kind': thread.kind,
        'kind_label': thread.get_kind_display(),
        'subject': thread.subject,
        'title': title,
        'subtitle': small,
        'photo': (_user_brief(others[0]).get('photo') or '') if thread.kind == Conversation.KIND_DIRECT and others else '',
        'participants': [_user_brief(u) for u in users],
        'participant_ids': [u.pk for u in users],
        'last_message': {
            'id': last.pk,
            'body': preview,
            'sender_id': last.sender_id,
            'sender_name': ((last.sender.get_full_name() or '').strip() or last.sender.email),
            'created_at': _iso(last.created_at),
            'has_attachments': bool(last.attachments.all()),
        } if last else None,
        'unread_count': int(unread or 0),
        'last_message_at': _iso(thread.last_message_at),
        'created_at': _iso(thread.created_at),
        'updated_at': _iso(thread.updated_at),
        'is_muted': bool(next((p.is_muted for p in parts if p.user_id == user.pk), False)),
    }


def _get_thread(request, thread_id):
    thread = (Conversation.objects.filter(pk=thread_id, participants__user=request.user)
              .distinct().first())
    if thread is None:
        raise MessageError('Conversation not found.', 404, 'not_found')
    return thread


def _decode_data_url(raw, filename=''):
    if not isinstance(raw, str) or not raw.startswith('data:'):
        raise MessageError('Attachment data must be a data URL.', 400, 'validation')
    try:
        header, encoded = raw.split(',', 1)
    except ValueError as exc:
        raise MessageError('Attachment data is malformed.', 400, 'validation') from exc
    meta = header[5:].split(';')
    content_type = meta[0] or 'application/octet-stream'
    if ';base64' not in header:
        raise MessageError('Attachment data must be base64 encoded.', 400, 'validation')
    try:
        data = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise MessageError('Attachment could not be decoded.', 400, 'validation') from exc
    return filename or 'attachment', content_type[:120], data


def _collect_attachments(request):
    files = []
    if request.content_type and request.content_type.startswith('multipart/form-data'):
        uploads = request.FILES.getlist('attachments')
        for f in uploads[:MAX_ATTACHMENTS + 1]:
            f.seek(0)
            data = f.read()
            files.append((f.name[:255] or 'attachment', (f.content_type or 'application/octet-stream')[:120], data))
    return files


def _json_or_none(request):
    if request.content_type and request.content_type.startswith('multipart/form-data'):
        return {}
    try:
        data = json.loads(request.body or '{}')
        return data if isinstance(data, dict) else None
    except ValueError:
        return None


def _notify_message(thread, message, sender):
    """Best-effort inbox notification — never allowed to fail the send."""
    try:
        from namets_notifications.models import Notification
        name = (sender.get_full_name() or '').strip() or sender.email
        preview = ' '.join((message.body or '').split())[:160]
        if not preview:
            preview = '📎 Attachment'
        link = f'/dashboard/messages/?thread={thread.pk}'
        title = thread.subject or 'New message'
        recipient_ids = list(
            ConversationParticipant.objects.filter(conversation=thread)
            .exclude(user_id=sender.pk).exclude(is_muted=True)
            .values_list('user_id', flat=True))
        if not recipient_ids:
            return
        rows = [
            Notification(
                recipient_id=uid, notification_type='message',
                title=f'{name}: {title}'[:255],
                message=preview, admin_link=link[:500],
            )
            for uid in recipient_ids
        ]
        Notification.objects.bulk_create(rows)
    except Exception:
        # A notification hiccup must never make a saved message look failed.
        return


@router.get('/contacts', auth=AUTH)
def message_contacts(request, q: str = ''):
    if not _can_use(request.user):
        return _err(request, 'Sign in to search contacts.', 401, 'unauthorised')
    qs = (User.objects.filter(is_active=True).exclude(pk=request.user.pk)
          .prefetch_related(_office_prefetch()))
    text = (q or '').strip()
    if text:
        qs = qs.filter(
            Q(first_name__icontains=text) | Q(last_name__icontains=text) |
            Q(email__icontains=text) | Q(matric_number__icontains=text))
    qs = qs.order_by('-kind', 'first_name', 'last_name', 'email')[:40]
    return {'results': [_user_brief(u) for u in qs]}


@router.get('/unread-count', auth=AUTH)
def message_unread_count(request):
    if not _can_use(request.user):
        return _err(request, 'Sign in to use messaging.', 401, 'unauthorised')
    rows = (ConversationParticipant.objects.filter(user=request.user)
            .annotate(unread_total=Count(
                'conversation__messages', filter=_unread_annotation_filter(request.user)))
            .values_list('unread_total', flat=True))
    return {'unread': int(sum(rows or []))}


@router.get('/threads', auth=AUTH)
@router.get('/threads/', auth=AUTH)
def list_threads(request, q: str = ''):
    if not _can_use(request.user):
        return _err(request, 'Sign in to use messaging.', 401, 'unauthorised')
    last_msg_id = Subquery(
        Message.objects.filter(conversation_id=OuterRef('pk'))
        .order_by('-created_at', '-id').values('id')[:1])
    threads = list(
        _threads_with_relations(
            Conversation.objects.filter(participants__user=request.user).distinct()
            .annotate(last_msg_id=last_msg_id)
            .order_by('-last_message_at', '-updated_at', '-pk'))[:120])
    thread_ids = [t.pk for t in threads]
    last_map = _latest_messages(threads)
    unread_map = _unread_map(request.user, thread_ids)
    rows = []
    needle = (q or '').strip().lower()
    for thread in threads:
        members = list(thread.participants.all())
        last = last_map.get(getattr(thread, 'last_msg_id', None))
        data = _serialize_thread(
            thread, request.user, members=members, last=last,
            unread=unread_map.get(thread.pk, 0))
        if needle:
            haystack = ' '.join([
                data['title'], data['subtitle'],
                ' '.join(u['name'] + ' ' + u['email'] for u in data['participants']),
                (data['last_message'] or {}).get('body', ''),
            ]).lower()
            if needle not in haystack:
                continue
        rows.append(data)
    return {
        'results': rows,
        'unread': sum(r['unread_count'] for r in rows),
        'count': len(rows),
        'version': max(
            [int((r.get('last_message') or {}).get('id') or 0) for r in rows] + [0]),
    }


@router.post('/threads', auth=AUTH)
@router.post('/threads/', auth=AUTH)
def create_thread(request):
    if not _can_use(request.user):
        return _err(request, 'Sign in to use messaging.', 401, 'unauthorised')
    data = _json_or_none(request)
    if data is None:
        return _err(request, 'Invalid JSON body.', 400, 'invalid_json')
    kind = str(data.get('kind') or 'direct').strip().lower()
    if kind not in ('direct', 'group'):
        return _err(request, 'Choose a direct or group conversation.', 400, 'validation')
    user = request.user
    try:
        if kind == 'direct':
            try:
                other_id = int(data.get('user_id') or 0)
            except (TypeError, ValueError):
                raise MessageError('Choose someone to message.', 400, 'validation')
            if other_id == user.pk:
                raise MessageError('Choose someone other than yourself.', 400, 'validation')
            other = User.objects.filter(pk=other_id, is_active=True).first()
            if other is None:
                raise MessageError('That member could not be found.', 404, 'not_found')
            key = ':'.join(str(i) for i in sorted([user.pk, other.pk]))
            with transaction.atomic():
                thread = Conversation.objects.filter(
                    kind=Conversation.KIND_DIRECT, direct_key=key).first()
                if thread is None:
                    thread = Conversation.objects.create(
                        kind=Conversation.KIND_DIRECT, direct_key=key, created_by=user)
                for member in (user, other):
                    ConversationParticipant.objects.get_or_create(
                        conversation=thread, user=member)
            thread = _threads_with_relations(
                Conversation.objects.filter(pk=thread.pk)).first()
            return {'saved': True, 'created': True, 'thread': _serialize_thread(thread, user)}
        raw_ids = data.get('participant_ids')
        if not isinstance(raw_ids, list):
            raise MessageError('Choose at least one participant for a group.', 400, 'validation')
        ids = []
        for raw in raw_ids[:60]:
            try:
                val = int(raw)
            except (TypeError, ValueError):
                continue
            if val != user.pk and val not in ids:
                ids.append(val)
        if not ids:
            raise MessageError('Choose at least one participant for a group.', 400, 'validation')
        found = list(User.objects.filter(pk__in=ids, is_active=True))
        if len(found) != len(ids):
            raise MessageError('One or more participants could not be found.', 400, 'validation')
        subject = str(data.get('subject') or '').strip()[:180]
        with transaction.atomic():
            thread = Conversation.objects.create(
                kind=Conversation.KIND_GROUP, subject=subject, created_by=user)
            for member in [user, *found]:
                ConversationParticipant.objects.get_or_create(
                    conversation=thread, user=member)
        thread = _threads_with_relations(
            Conversation.objects.filter(pk=thread.pk)).first()
        return {'saved': True, 'created': True, 'thread': _serialize_thread(thread, user)}
    except MessageError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.get('/threads/{int:thread_id}', auth=AUTH)
def thread_detail(request, thread_id: int, after: int = 0):
    if not _can_use(request.user):
        return _err(request, 'Sign in to use messaging.', 401, 'unauthorised')
    try:
        thread = _get_thread(request, thread_id)
    except MessageError as exc:
        return _err(request, exc.message, exc.status, exc.code)
    now = timezone.now()
    ConversationParticipant.objects.filter(
        conversation=thread, user=request.user).update(last_read_at=now)
    thread = _threads_with_relations(Conversation.objects.filter(pk=thread.pk)).first()

    msg_prefetch = Prefetch(
        'sender__office_assignments',
        queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
        to_attr='active_office_assignments',
    )
    base = (thread.messages.select_related('sender')
            .prefetch_related('attachments', msg_prefetch))
    if after and after > 0:
        messages = list(base.filter(pk__gt=after).order_by('created_at', 'id')[:200])
    else:
        messages = list(base.order_by('created_at', 'id')[:400])

    latest_id = max([m.pk for m in messages] + [after or 0])
    last = None
    if messages:
        last = messages[-1]
    elif after and after > 0:
        last = (Message.objects.filter(pk=after).select_related('sender')
                .prefetch_related('attachments').first())
    thread_rows = list(thread.participants.all())
    unread_map = _unread_map(request.user, [thread.pk])
    return {
        'thread': _serialize_thread(
            thread, request.user, members=thread_rows, last=last,
            unread=unread_map.get(thread.pk, 0)),
        'messages': [_serialize_message(m, request.user) for m in messages],
        'latest_id': latest_id,
        'unchanged': bool(after and after > 0 and not messages),
    }


@router.post('/threads/{int:thread_id}/messages', auth=AUTH)
def send_message(request, thread_id: int):
    if not _can_use(request.user):
        return _err(request, 'Sign in to use messaging.', 401, 'unauthorised')
    try:
        thread = _get_thread(request, thread_id)
        data = _json_or_none(request)
        if data is None:
            raise MessageError('Invalid JSON body.', 400, 'invalid_json')
        body = str(data.get('body') or request.POST.get('body') or '').strip()
        client_id = str(data.get('client_id') or request.POST.get('client_id') or '').strip()[:80]
        if client_id and not all(ch.isalnum() or ch in '-_.:' for ch in client_id):
            client_id = ''

        def _serialized(pk):
            msg = (Message.objects.select_related('sender')
                   .prefetch_related('attachments', Prefetch(
                       'sender__office_assignments',
                       queryset=OfficeAssignment.objects.filter(is_active=True).select_related('office'),
                       to_attr='active_office_assignments'))
                   .get(pk=pk))
            return _serialize_message(msg, request.user)

        # Idempotent retry: if this client id already saved, return that
        # message instead of creating a duplicate.
        if client_id:
            existing = (Message.objects
                        .filter(conversation=thread, sender=request.user, client_id=client_id)
                        .values_list('pk', flat=True).first())
            if existing:
                return {'saved': True, 'duplicate': True, 'message': _serialized(existing)}

        if len(body) > MAX_BODY_CHARS:
            raise MessageError(f'Keep messages under {MAX_BODY_CHARS} characters.', 400, 'validation')
        if not body and not request.FILES and not data.get('attachments'):
            raise MessageError('Write a message or attach a file.', 400, 'validation')

        attachments = _collect_attachments(request)
        if isinstance(data.get('attachments'), list):
            for item in data['attachments'][:MAX_ATTACHMENTS]:
                if not isinstance(item, dict):
                    continue
                filename, ctype, raw_bytes = _decode_data_url(
                    item.get('data_url'), str(item.get('filename') or 'attachment'))
                attachments.append((filename[:255], ctype, raw_bytes))
        if len(attachments) > MAX_ATTACHMENTS:
            raise MessageError(f'Attach at most {MAX_ATTACHMENTS} files at a time.', 400, 'validation')
        total = 0
        for filename, ctype, raw_bytes in attachments:
            if not raw_bytes:
                raise MessageError('An attached file is empty.', 400, 'validation')
            if len(raw_bytes) > MAX_ATTACHMENT_BYTES:
                raise MessageError('Each attachment must be 10 MB or smaller.', 400, 'validation')
            total += len(raw_bytes)
        if total > MAX_TOTAL_ATTACHMENT_BYTES:
            raise MessageError('Attachments exceed the 20 MB message limit.', 400, 'validation')

        now = timezone.now()
        try:
            with transaction.atomic():
                message = Message.objects.create(
                    conversation=thread, sender=request.user, body=body,
                    client_id=client_id, created_at=now)
                MessageAttachment.objects.bulk_create([
                    MessageAttachment(
                        message=message, uploaded_by=request.user,
                        filename=filename or 'attachment',
                        content_type=ctype or 'application/octet-stream',
                        size=len(raw_bytes), data=raw_bytes)
                    for filename, ctype, raw_bytes in attachments
                ])
                Conversation.objects.filter(pk=thread.pk).update(
                    last_message_at=now, updated_at=now)
                ConversationParticipant.objects.filter(
                    conversation=thread, user=request.user).update(last_read_at=now)
        except Exception:
            # A concurrent retry with the same client id can race the unique
            # constraint — return the winner instead of surfacing an error.
            if client_id:
                existing = (Message.objects
                            .filter(conversation=thread, sender=request.user, client_id=client_id)
                            .values_list('pk', flat=True).first())
                if existing:
                    return {'saved': True, 'duplicate': True, 'message': _serialized(existing)}
            raise
        _notify_message(thread, message, request.user)
        return {'saved': True, 'message': _serialized(message.pk)}
    except MessageError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/threads/{int:thread_id}/read', auth=AUTH)
def mark_thread_read(request, thread_id: int):
    if not _can_use(request.user):
        return _err(request, 'Sign in to use messaging.', 401, 'unauthorised')
    try:
        thread = _get_thread(request, thread_id)
    except MessageError as exc:
        return _err(request, exc.message, exc.status, exc.code)
    ConversationParticipant.objects.filter(
        conversation=thread, user=request.user).update(last_read_at=timezone.now())
    return {'ok': True, 'unread': 0}


@router.get('/attachments/{int:attachment_id}', auth=AUTH)
def download_attachment(request, attachment_id: int):
    if not _can_use(request.user):
        return _err(request, 'Sign in to view attachments.', 401, 'unauthorised')
    att = (MessageAttachment.objects.select_related('message')
           .filter(pk=attachment_id).first())
    if att is None:
        return _err(request, 'Attachment not found.', 404, 'not_found')
    if not ConversationParticipant.objects.filter(
            conversation_id=att.message.conversation_id, user=request.user).exists():
        return _err(request, 'You do not have access to this attachment.', 403, 'forbidden')
    response = HttpResponse(bytes(att.data), content_type=att.content_type or 'application/octet-stream')
    response['Content-Disposition'] = f"attachment; filename*=UTF-8''{quote(att.filename)}"
    response['Content-Length'] = str(att.size or len(att.data))
    response['Cache-Control'] = 'private, no-store'
    response['X-Content-Type-Options'] = 'nosniff'
    return response
