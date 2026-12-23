"""Memo API endpoints — mounted at /api/v1/memos."""

from __future__ import annotations

import json
from urllib.parse import quote

from django.contrib.auth import get_user_model
from django.http import HttpResponse
from ninja import Router

from core.supabase_auth import DjangoTokenAuth, SupabaseJWTAuth
from ninja.security import django_auth

from . import services
from .documents import memo_docx_bytes, memo_pdf_bytes
from .models import Memo

User = get_user_model()
router = Router(tags=['memos'])
AUTH = [django_auth, SupabaseJWTAuth(), DjangoTokenAuth()]


def _err(request, message, status=400, code=''):
    return _ninja_api().create_response(
        request, {'detail': message, **({'code': code} if code else {})}, status=status)


def _ninja_api():
    from api.api import api
    return api


def _payload(request):
    try:
        data = json.loads(request.body or '{}')
        return data if isinstance(data, dict) else {}
    except ValueError:
        return None


def _require_user(request):
    if not services.can_use_memos(request.user):
        raise services.MemoError(
            'The memo workspace is available to Exco members and office holders.',
            403, 'forbidden')


def _get_memo(request, memo_id, *, need_view=True):
    memo = services.memo_queryset().filter(pk=memo_id).first()
    if memo is None:
        raise services.MemoError('Memo not found.', 404, 'not_found')
    if need_view and not services.can_view_memo(request.user, memo):
        raise services.MemoError('You do not have access to this memo.', 403, 'forbidden')
    return memo


def _memo_payload(memo, user):
    # Re-read with all relations so mutations (decisions, receipts, attachments)
    # are reflected accurately in the returned payload.
    memo = services.memo_queryset().get(pk=memo.pk)
    return services.serialize_memo(memo, user, detail=True)


def _signatory_readiness():
    from accounts import signatures
    out = {}
    admins = services._fallback_admins()
    for role, title, office in (
        (services.ROLE_WAKEEL, 'Wakeel', 'Wakeel'),
        (services.ROLE_SECRETARY_GENERAL, 'Secretary General', 'Secretary General'),
    ):
        holders = list(services._role_holders(role))
        holder_rows = []
        for h in holders:
            has_sig = signatures.active_for(h) is not None
            holder_rows.append({
                'id': h.pk,
                'name': h.get_full_name() or h.email,
                'email': h.email,
                'has_signature': has_sig,
            })
        has_signature = any(r['has_signature'] for r in holder_rows)
        if holders:
            message = ''
            if not has_signature:
                names = ', '.join(r['name'] for r in holder_rows)
                message = (f'{title} ({names}) has no signature on file. '
                           f'Add a signature in Profile so it can approve promptly.')
        elif admins:
            admin_names = ', '.join(
                (a.get_full_name() or a.email) for a in admins[:2])
            message = (f'No one holds the {title} office yet. '
                       f'An administrator ({admin_names}) can sign off until '
                       f'the office is assigned.')
        else:
            message = (f'No one holds the {title} office yet. Assign the office '
                       f'in Roles before submitting for approval.')
        out[role] = {
            'role': role,
            'title': title,
            'holders': holder_rows,
            'has_holder': bool(holders),
            'has_signature': has_signature,
            'admin_fallback': bool(admins) and not holders,
            'message': message,
        }
    return out


@router.get('', auth=AUTH)
@router.get('/', auth=AUTH)
def memo_list(request, box: str = 'inbox', kind: str = '', status: str = '',
               q: str = '', archived: str = ''):
    try:
        _require_user(request)
        rows = services.list_memos(
            request.user, box=box, kind=kind, status=status, q=q,
            archived=(archived.strip().lower() in ('1', 'true', 'yes')))
        counts = services.memo_counts(
            request.user,
            approvals_pending=(len(rows) if (box or '').strip().lower() == 'approvals' else None))
        return {
            'results': [services.serialize_memo(m, request.user) for m in rows],
            'counts': counts,
        }
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.get('/meta', auth=AUTH)
def memo_meta(request):
    try:
        _require_user(request)
        return {
            'counts': services.memo_counts(request.user),
            'signatories': _signatory_readiness(),
            'permissions': services.memo_sender_permissions(request.user),
        }
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.get('/recipients', auth=AUTH)
def memo_recipient_options(request, q: str = '', kind: str = 'internal'):
    try:
        _require_user(request)
        if (kind or 'internal').strip().lower() == 'external':
            return {'results': []}
        qs = (User.objects.filter(is_active=True).exclude(pk=request.user.pk)
              .prefetch_related(services._office_prefetch()))
        text = (q or '').strip()
        if text:
            from django.db.models import Q
            qs = qs.filter(
                Q(first_name__icontains=text) | Q(last_name__icontains=text) |
                Q(email__icontains=text) | Q(matric_number__icontains=text))
        qs = qs.order_by('-kind', 'first_name', 'last_name', 'email')[:120]
        allowed = services.filter_allowed_internal_recipients(request.user, qs)[:60]
        return {'results': [services._user_brief(u) for u in allowed]}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


def _wants_submit(data):
    value = data.get('submit')
    if isinstance(value, bool):
        return value
    return str(value or '').strip().lower() in ('1', 'true', 'yes', 'on')


def _apply_memo_extras(user, memo, data):
    """Attach inline files and optionally submit, as one atomic form action.

    Mirrors the NBTE compose form: pressing "Send for approval" saves the
    memo, its attachments and the routing state in one server request. The
    ``client_id`` makes a retry after a network timeout return the same memo
    instead of creating a duplicate.
    """
    attachments = data.get('attachments')
    if isinstance(attachments, list) and memo.is_editable:
        existing_names = set(memo.attachments.values_list('filename', flat=True))
        for item in attachments[:services.MAX_ATTACHMENTS_PER_MEMO]:
            if not isinstance(item, dict):
                continue
            name = str(item.get('filename') or '').strip()
            if name and name in existing_names:
                continue
            services.add_attachment(user, memo, item)
            if name:
                existing_names.add(name)
    if _wants_submit(data) and memo.status in (
            Memo.STATUS_DRAFT, Memo.STATUS_RETURNED):
        memo = services.submit_memo(user, memo)
    return memo


@router.post('', auth=AUTH)
@router.post('/', auth=AUTH)
def memo_create(request):
    data = _payload(request)
    if data is None:
        return _err(request, 'Invalid JSON body.', 400, 'invalid_json')
    try:
        _require_user(request)
        from django.db import transaction
        client_id = str(data.get('client_id') or '').strip()[:64]
        with transaction.atomic():
            existing = services.find_by_client_id(request.user, client_id)
            if existing is not None:
                memo = existing
                if memo.is_editable:
                    memo = _apply_memo_extras(request.user, memo, data)
            else:
                memo = services.create_memo(request.user, data)
                memo = _apply_memo_extras(request.user, memo, data)
        return {'saved': True, 'created': existing is None,
                'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.get('/{int:memo_id}', auth=AUTH)
def get_memo(request, memo_id: int):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        return {'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}', auth=AUTH)
@router.put('/{int:memo_id}', auth=AUTH)
def memo_update(request, memo_id: int):
    data = _payload(request)
    if data is None:
        return _err(request, 'Invalid JSON body.', 400, 'invalid_json')
    try:
        _require_user(request)
        from django.db import transaction
        with transaction.atomic():
            memo = _get_memo(request, memo_id)
            if not memo.is_editable and _wants_submit(data):
                # A retried "save & submit" whose first response was lost:
                # the memo is already submitted — answer with current state.
                return {'saved': True, 'memo': _memo_payload(memo, request.user)}
            memo = services.update_memo(request.user, memo, data)
            memo = _apply_memo_extras(request.user, memo, data)
        return {'saved': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/submit', auth=AUTH)
def submit_memo(request, memo_id: int):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        memo = services.submit_memo(request.user, memo)
        return {'saved': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/decision', auth=AUTH)
@router.post('/{int:memo_id}/approve', auth=AUTH)
def memo_decide(request, memo_id: int):
    data = _payload(request)
    if data is None:
        return _err(request, 'Invalid JSON body.', 400, 'invalid_json')
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        memo = services.decide_memo(
            request.user, memo, data.get('decision'),
            role=data.get('role') or '', note=data.get('note') or '')
        return {'saved': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/publish', auth=AUTH)
def publish_memo(request, memo_id: int):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        memo = services.publish_memo(request.user, memo)
        return {'saved': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/cancel', auth=AUTH)
def cancel_memo(request, memo_id: int):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        memo = services.cancel_memo(request.user, memo)
        return {'saved': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/read', auth=AUTH)
def read_memo(request, memo_id: int):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        services.mark_read(request.user, memo)
        return {'saved': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/acknowledge', auth=AUTH)
def acknowledge_memo(request, memo_id: int):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        services.acknowledge(request.user, memo)
        return {'saved': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/archive', auth=AUTH)
def archive_memo(request, memo_id: int):
    data = _payload(request) or {}
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        archived = data.get('archived', True)
        if isinstance(archived, str):
            archived = archived.strip().lower() in ('1', 'true', 'yes')
        services.set_archived(request.user, memo, bool(archived))
        return {'saved': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/attachments', auth=AUTH)
def add_attachment(request, memo_id: int):
    data = _payload(request)
    if data is None:
        return _err(request, 'Invalid JSON body.', 400, 'invalid_json')
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        att = services.add_attachment(request.user, memo, data)
        memo = _get_memo(request, memo_id)
        return {'saved': True, 'attachment': services._serialize_attachment(att),
                'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.get('/{int:memo_id}/attachments/{int:attachment_id}', auth=AUTH)
def download_attachment(request, memo_id: int, attachment_id: int):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        att = memo.attachments.filter(pk=attachment_id).first()
        if att is None:
            return _err(request, 'Attachment not found.', 404, 'not_found')
        response = HttpResponse(bytes(att.data), content_type=att.content_type or 'application/octet-stream')
        filename = att.filename or 'attachment'
        response['Content-Disposition'] = (
            f'attachment; filename="{filename.encode("ascii", "replace").decode()}"; '
            f"filename*=UTF-8''{quote(filename)}")
        response['Content-Length'] = str(len(att.data))
        response['Cache-Control'] = 'private, no-store'
        response['X-Content-Type-Options'] = 'nosniff'
        return response
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.post('/{int:memo_id}/attachments/{int:attachment_id}/delete', auth=AUTH)
@router.delete('/{int:memo_id}/attachments/{int:attachment_id}', auth=AUTH)
def memo_attachment_delete(request, memo_id: int, attachment_id: int):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        att = memo.attachments.filter(pk=attachment_id).first()
        if att is None:
            return _err(request, 'Attachment not found.', 404, 'not_found')
        services.delete_attachment(request.user, memo, att)
        memo = _get_memo(request, memo_id)
        return {'deleted': True, 'memo': _memo_payload(memo, request.user)}
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


def _document_response(request, memo_id, fmt):
    try:
        _require_user(request)
        memo = _get_memo(request, memo_id)
        ctx = services.memo_document_context(memo)
        if fmt == 'pdf':
            data = memo_pdf_bytes(ctx)
            content_type = 'application/pdf'
            filename = f'{memo.reference}.pdf'
        else:
            data = memo_docx_bytes(ctx)
            content_type = ('application/vnd.openxmlformats-officedocument.'
                            'wordprocessingml.document')
            filename = f'{memo.reference}.docx'
        response = HttpResponse(data, content_type=content_type)
        response['Content-Disposition'] = (
            f'attachment; filename="{filename}"; filename*=UTF-8\'\'{quote(filename)}')
        response['Content-Length'] = str(len(data))
        response['Cache-Control'] = 'private, no-store'
        return response
    except services.MemoError as exc:
        return _err(request, exc.message, exc.status, exc.code)


@router.get('/{int:memo_id}/pdf', auth=AUTH)
def memo_pdf(request, memo_id: int):
    return _document_response(request, memo_id, 'pdf')


@router.get('/{int:memo_id}/docx', auth=AUTH)
def memo_docx(request, memo_id: int):
    return _document_response(request, memo_id, 'docx')


@router.get('/{int:memo_id}/document/{fmt}', auth=AUTH)
def memo_document(request, memo_id: int, fmt: str):
    fmt = (fmt or '').lower()
    if fmt not in ('pdf', 'docx'):
        return _err(request, 'Choose PDF or DOCX export.', 400, 'invalid_format')
    return _document_response(request, memo_id, fmt)
