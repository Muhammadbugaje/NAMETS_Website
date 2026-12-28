"""Shared business logic for ICT support/complaint requests."""
from __future__ import annotations

import logging

from django.conf import settings
from django.utils import timezone

logger = logging.getLogger(__name__)


def can_manage_support(user) -> bool:
    """Staff, superusers, active ICT office holders and office assigners."""
    if not getattr(user, 'is_authenticated', False):
        return False
    if user.is_superuser or user.is_staff:
        return True
    if user.has_perm('ict.change_supportrequest') or user.has_perm('accounts.change_officeassignment'):
        return True
    from accounts.models import OfficeAssignment
    assignments = (OfficeAssignment.objects.filter(user=user, is_active=True)
                   .select_related('office'))
    for row in assignments:
        for value in ((row.office.name or ''), (row.display_label or '')):
            value = value.strip().lower()
            if value in ('ict', 'ict head', 'ict officer') or value.startswith('ict '):
                return True
    return False


def public_origin() -> str:
    from core.site_urls import public_origin as canonical_public_origin
    return canonical_public_origin()


def send_branded_email(recipient_email, subject, heading, intro, button_label, link,
                       category='general') -> bool:
    """Send a NAMETS-branded transactional email via Brevo → Gmail fallback."""
    from core.email_utils import send_email_with_fallback
    crest = f'{public_origin()}/static/images/logo/namets-mark.png'
    html = (
        '<div style="font-family:Arial,Helvetica,sans-serif;background:#f2f5f1;padding:28px 14px">'
        '<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #dce6df">'
        '<div style="background:#0F3D2E;padding:26px;text-align:center">'
        f'<img src="{crest}" width="72" height="72" alt="NAMETS crest" style="display:block;margin:0 auto 10px">'
        '<div style="color:#fff;font-size:22px;font-weight:bold;letter-spacing:2px">NAMETS</div>'
        '<div style="color:#C8A951;font-size:11px;letter-spacing:2px;margin-top:4px">TECHNOLOGY FOR CREATIVE ISLAMIC LIFE</div></div>'
        f'<div style="padding:30px 34px"><h1 style="margin:0 0 12px;color:#0F3D2E;font-size:24px">{heading}</h1>'
        f'<p style="font-size:15px;line-height:1.65;color:#3d4a43">{intro}</p>'
        '<p style="text-align:center;margin:22px 0">'
        f'<a href="{link}" style="display:inline-block;background:#166e4e;color:#fff;text-decoration:none;font-weight:bold;padding:14px 32px;border-radius:999px">{button_label}</a></p>'
        f'<p style="font-size:12px;color:#718076;word-break:break-all">If the button does not work, open this link: {link}</p>'
        '</div></div></div>'
    )
    text = f'{heading}\n\n{intro}\n\n{button_label}: {link}\n'
    return send_email_with_fallback(subject, text, [recipient_email],
                                    html_message=html, category=category)


def build_password_reset_link(user) -> str:
    """Build a Supabase recovery link when configured, else a NAMETS token link."""
    email = (user.email or '').strip().lower()
    link = None
    service_key = getattr(settings, 'SUPABASE_SERVICE_ROLE_KEY', '') or ''
    if service_key:
        try:
            import requests
            resp = requests.post(
                f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/admin/generate_link",
                headers={'apikey': service_key, 'Authorization': f'Bearer {service_key}',
                         'Content-Type': 'application/json'},
                json={'type': 'recovery', 'email': email,
                      'options': {'redirect_to': f'{public_origin()}/app/reset-password'}},
                timeout=15,
            )
            if resp.ok:
                link = (resp.json().get('properties') or {}).get('action_link')
        except Exception as exc:
            logger.warning('Supabase generate_link failed: %s', exc)
    if not link:
        from django.contrib.auth.tokens import PasswordResetTokenGenerator
        from django.utils.encoding import force_str
        from django.utils.http import urlsafe_base64_encode
        token = PasswordResetTokenGenerator().make_token(user)
        uid = urlsafe_base64_encode(force_str(user.pk).encode())
        link = f'{public_origin()}/app/reset-password?uid={uid}&token={token}'
    return link


def send_password_reset_email(user) -> bool:
    if not user or not user.email:
        return False
    link = build_password_reset_link(user)
    return send_branded_email(
        user.email,
        'Reset your NAMETS password',
        'Reset your password',
        'Assalamu Alaikum. We received a request to reset your NAMETS password. '
        'Tap below to choose a new password. If you did not request this, ignore this email.',
        'Reset my password', link, category='reset',
    )


def send_verification_approved_email(user) -> bool:
    if not user or not user.email:
        return False
    link = f'{public_origin()}/app/login'
    return send_branded_email(
        user.email,
        'Your NAMETS email has been verified',
        'Email verified — welcome back',
        'Assalamu Alaikum. The ICT team has verified your NAMETS email address. '
        'You can now sign in and use all member features.',
        'Open NAMETS', link, category='credentials',
    )


def send_support_update_email(request_obj, subject='', message='') -> bool:
    subject = (subject or '').strip() or f'Update on your NAMETS support request ({request_obj.ticket})'
    message = (message or '').strip() or (
        'Assalamu Alaikum. The ICT team has reviewed your support request and is working on it. '
        'We will notify you again once it is resolved.'
    )
    link = f'{public_origin()}/app/login'
    return send_branded_email(
        request_obj.email, subject, 'NAMETS ICT Support update', message,
        'Open NAMETS', link, category='general',
    )


def support_request_dict(obj) -> dict:
    from django.contrib.auth import get_user_model
    User = get_user_model()
    matched = User.objects.filter(email__iexact=obj.email).first()
    return {
        'id': obj.pk,
        'ticket': obj.ticket,
        'email': obj.email,
        'full_name': obj.full_name,
        'identifier': obj.identifier,
        'category': obj.category,
        'category_label': obj.get_category_display(),
        'subject': obj.subject,
        'details': obj.details,
        'status': obj.status,
        'status_label': obj.get_status_display(),
        'admin_notes': obj.admin_notes,
        'handled_by': (
            (obj.handled_by.get_full_name() or '').strip() or obj.handled_by.email
        ) if obj.handled_by_id and obj.handled_by else '',
        'notified_at': obj.notified_at.isoformat() if obj.notified_at else None,
        'resolved_at': obj.resolved_at.isoformat() if obj.resolved_at else None,
        'created_at': obj.created_at.isoformat() if obj.created_at else None,
        'updated_at': obj.updated_at.isoformat() if obj.updated_at else None,
        'matched_user': (
            {'id': matched.pk, 'email': matched.email,
             'full_name': matched.get_full_name() or matched.username,
             'email_verified': bool(getattr(matched, 'email_verified', False)),
             'is_active': matched.is_active}
            if matched else None),
    }


def mark_request_handled(obj, actor, *, status=None, note=''):
    """Mark handled_by/status/notes fields without saving unrelated edits."""
    fields = ['handled_by', 'updated_at']
    if actor is not None:
        obj.handled_by = actor
    if status:
        obj.status = status
        fields.append('status')
        if status in ('resolved', 'closed'):
            obj.resolved_at = obj.resolved_at or timezone.now()
            fields.append('resolved_at')
    if note:
        stamp = timezone.localtime().strftime('%d %b %Y, %H:%M')
        line = f'[{stamp}] {note}'
        obj.admin_notes = (obj.admin_notes + '\n' + line).strip() if obj.admin_notes else line
        fields.append('admin_notes')
    obj.save(update_fields=list(dict.fromkeys(fields)))
