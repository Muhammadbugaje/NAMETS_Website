"""Expanded certificate studio: named canvas designs, batch awards, publish.

Builds on the original Study Hub certificate workflow (``certificates.py``)
without changing its dual sign-off rules. General awards (appreciation,
service, participation, leadership...) use a chosen named canvas design, are
generated in batches from profile-derived recipient groups, verified/approved
by certificate managers, and published to profiles + the public homepage by
the ICT Officer / an authorised publisher.
"""
from __future__ import annotations

import base64
import csv
import hashlib
import io
import json
import re
import secrets
import zipfile
from datetime import datetime
from urllib.parse import quote
from xml.sax.saxutils import escape as xml_escape

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from . import canvas as canvas_lib
from . import certificates as certs
from .models import (
    Certificate, CertificateApproval, CertificateCanvasDesign, CertificateDesign,
    CertificateReview, IslamAuditLog,
)

User = get_user_model()

DESIGN_CACHE_KEY = 'namets:islam:certificate-canvas-designs:v1'


def _audit(user, action, model, object_id='', before=None, after=None):
    try:
        IslamAuditLog.objects.create(
            user=user if getattr(user, 'pk', None) else None,
            action=action, model=model, object_id=str(object_id or ''),
            before=before or {}, after=after or {},
        )
    except Exception:
        pass


# ---------------------------------------------------------------------------
# Named canvas designs
# ---------------------------------------------------------------------------
def _clean_design_config(raw):
    if not isinstance(raw, dict):
        raise certs.DesignValidationError({'config': 'Design must be an object.'})
    merged = {**certs.DEFAULT_DESIGN, **raw}
    cleaned, errors = certs.validate_design(merged)
    if errors:
        raise certs.DesignValidationError(errors)
    if not cleaned.get('canvas'):
        cleaned['canvas'] = canvas_lib.synthesize_layers(cleaned, award=True)
        cleaned['version'] = 2
        cleaned, errors = certs.validate_design(cleaned)
        if errors:
            raise certs.DesignValidationError(errors)
    return cleaned


def ensure_default_designs():
    """Seed missing built-in presets and keep preset canvases up to date.

    Custom designs and the super-admin site-default pin are never modified;
    existing preset rows keep their primary key, name and pinned status.
    New built-in presets are appended even on databases that already have
    designs, so existing installs receive new releases automatically.
    """
    existing = list(CertificateCanvasDesign.objects.all())
    by_template = {}
    names = set()
    for row in existing:
        names.add((row.name or '').strip().lower())
        tpl = str((row.config or {}).get('template') or '') if row.is_default else ''
        if tpl:
            by_template.setdefault(tpl, row)
    for preset in certs.CERTIFICATE_TEMPLATES:
        base = {**certs.DEFAULT_DESIGN, **preset['design'], 'template': preset['id']}
        base['title'] = preset.get('design', {}).get('title') or 'Certificate of Appreciation'
        base['canvas'] = canvas_lib.synthesize_layers(base, award=True)
        base['version'] = 2
        try:
            cleaned = _clean_design_config(base)
        except certs.DesignValidationError:
            continue
        description = preset.get('description') or ''
        row = by_template.get(preset['id'])
        if row is not None:
            changed = []
            if row.config != cleaned:
                row.config = cleaned
                changed.append('config')
            if (row.description or '') != description:
                row.description = description
                changed.append('description')
            if changed:
                changed.append('updated_at')
                row.save(update_fields=changed)
            continue
        name = preset['name']
        if name.strip().lower() in names:
            name = f'{name} (Preset)'
        if name.strip().lower() in names:
            name = f'{name} ({preset["id"]})'
        row = CertificateCanvasDesign.objects.create(
            name=name,
            description=description,
            config=cleaned,
            is_default=True,
        )
        names.add(name.strip().lower())
        by_template[preset['id']] = row
        existing.append(row)


def design_brief(row):
    cfg = row.config or {}
    cv = cfg.get('canvas') or {}
    layers = cv.get('layers') or []
    return {
        'id': row.pk,
        'name': row.name,
        'description': row.description or '',
        'is_default': bool(row.is_default),
        'is_site_default': bool(row.is_site_default),
        'config': cfg,
        'template': cfg.get('template') or '',
        'orientation': cfg.get('orientation') or 'landscape',
        'width': cv.get('width') or 1123,
        'height': cv.get('height') or 794,
        'layer_count': len(layers),
        'swatch': {
            'paper': cfg.get('paper_color') or '#fbf7ec',
            'accent': cfg.get('accent_color') or '#0f5132',
            'gold': cfg.get('gold_color') or '#b28a3f',
            'ink': cfg.get('ink_color') or '#17352b',
        },
        'created_by': (row.created_by.get_full_name() or row.created_by.email) if row.created_by_id else '',
        'updated_by': (row.updated_by.get_full_name() or row.updated_by.email) if row.updated_by_id else '',
        'created_at': row.created_at.isoformat() if row.created_at else None,
        'updated_at': row.updated_at.isoformat() if row.updated_at else None,
    }


def list_designs():
    ensure_default_designs()
    rows = [design_brief(row) for row in CertificateCanvasDesign.objects.select_related(
        'created_by', 'updated_by').order_by('is_default', 'name', 'id')]
    # The super-admin chosen default template is always shown first.
    rows.sort(key=lambda d: (0 if d.get('is_site_default') else 1,
                             0 if d.get('is_default') else 1))
    return rows


def default_studio_design(designs=None):
    """Return the design brief the studio should open / reset to.

    Preference: the template explicitly saved as default by a super admin,
    then the built-in Classic Emerald preset, then any built-in preset.
    """
    designs = designs if designs is not None else list_designs()
    if not designs:
        return None
    site = next((d for d in designs if d.get('is_site_default')), None)
    if site is not None:
        return site
    classic = next((d for d in designs
                    if d.get('is_default') and d.get('template') == 'classic'), None)
    if classic is not None:
        return classic
    return next((d for d in designs if d.get('is_default')), designs[0])


def set_site_default_design(user, design_id):
    """Persist a super admin's chosen default template (never clears on reset)."""
    if not getattr(user, 'is_superuser', False):
        raise certs.CertificateError(
            'Only a super admin can choose the default certificate template.',
            403, 'forbidden')
    row = CertificateCanvasDesign.objects.filter(pk=design_id).first()
    if row is None:
        raise certs.CertificateError('Design not found.', 404, 'not_found')
    with transaction.atomic():
        CertificateCanvasDesign.objects.filter(is_site_default=True).exclude(
            pk=row.pk).update(is_site_default=False)
        if not row.is_site_default:
            row.is_site_default = True
            row.updated_by = user
            row.save(update_fields=['is_site_default', 'updated_by', 'updated_at'])
    _audit(user, 'certificate_canvas_site_default', 'CertificateCanvasDesign', row.pk,
           after={'name': row.name, 'is_site_default': True})
    cache.delete(DESIGN_CACHE_KEY)
    return row


def get_design(design_id):
    ensure_default_designs()
    return CertificateCanvasDesign.objects.filter(pk=design_id).first()


def create_named_design(user, raw):
    if not certs.can_design_certificate(user):
        raise certs.CertificateError(
            'You do not have permission to create certificate designs.', 403, 'forbidden')
    if not isinstance(raw, dict):
        raise certs.CertificateError('Invalid design payload.', 400, 'invalid_payload')
    name = str(raw.get('name') or '').strip()[:120]
    if not name:
        raise certs.CertificateError('Give this design a name.', 400, 'name_required')
    if CertificateCanvasDesign.objects.filter(name__iexact=name).exists():
        raise certs.CertificateError(
            f'A design named “{name}” already exists. Choose another name — '
            'existing designs are never overwritten.', 409, 'name_taken')
    description = str(raw.get('description') or '').strip()[:240]
    config_raw = raw.get('config', raw.get('design', {}))
    if isinstance(config_raw, str):
        try:
            config_raw = json.loads(config_raw)
        except ValueError:
            raise certs.CertificateError('Invalid design JSON.', 400, 'invalid_json')
    config = _clean_design_config(config_raw)
    row = CertificateCanvasDesign.objects.create(
        name=name, description=description, config=config,
        is_default=False, created_by=user, updated_by=user)
    _audit(user, 'certificate_canvas_create', 'CertificateCanvasDesign', row.pk,
           after={'name': name, 'layers': len(config.get('canvas', {}).get('layers', []))})
    cache.delete(DESIGN_CACHE_KEY)
    return row


def update_named_design(user, design_id, raw):
    if not certs.can_design_certificate(user):
        raise certs.CertificateError(
            'You do not have permission to edit certificate designs.', 403, 'forbidden')
    row = CertificateCanvasDesign.objects.filter(pk=design_id).first()
    if row is None:
        raise certs.CertificateError('Design not found.', 404, 'not_found')
    if row.is_default:
        raise certs.CertificateError(
            'Built-in preset designs are read-only. Use “Save as new” to create an editable copy.',
            409, 'protected')
    if not isinstance(raw, dict):
        raise certs.CertificateError('Invalid design payload.', 400, 'invalid_payload')
    before = {'name': row.name, 'updated_at': row.updated_at.isoformat() if row.updated_at else None}
    name = str(raw.get('name') or row.name).strip()[:120]
    if not name:
        raise certs.CertificateError('Give this design a name.', 400, 'name_required')
    if (CertificateCanvasDesign.objects.filter(name__iexact=name)
            .exclude(pk=row.pk).exists()):
        raise certs.CertificateError(
            f'A design named “{name}” already exists. Choose another name.', 409, 'name_taken')
    config_raw = raw.get('config', raw.get('design'))
    if isinstance(config_raw, str):
        try:
            config_raw = json.loads(config_raw)
        except ValueError:
            raise certs.CertificateError('Invalid design JSON.', 400, 'invalid_json')
    config = _clean_design_config(config_raw if isinstance(config_raw, dict)
                                  else (row.config or {}))
    row.name = name
    if 'description' in raw:
        row.description = str(raw.get('description') or '').strip()[:240]
    row.config = config
    row.updated_by = user
    row.save(update_fields=['name', 'description', 'config', 'updated_by', 'updated_at'])
    _audit(user, 'certificate_canvas_update', 'CertificateCanvasDesign', row.pk,
           before=before, after={'name': name,
                                 'layers': len(config.get('canvas', {}).get('layers', []))})
    cache.delete(DESIGN_CACHE_KEY)
    return row


def delete_named_design(user, design_id):
    if not certs.can_design_certificate(user):
        raise certs.CertificateError(
            'You do not have permission to delete certificate designs.', 403, 'forbidden')
    row = CertificateCanvasDesign.objects.filter(pk=design_id).first()
    if row is None:
        raise certs.CertificateError('Design not found.', 404, 'not_found')
    if row.is_default:
        raise certs.CertificateError(
            'Built-in preset designs cannot be deleted. Duplicate and edit them instead.',
            409, 'protected')
    if row.is_site_default:
        raise certs.CertificateError(
            'This is the super admin\'s default template. Choose another default first before deleting it.',
            409, 'protected')
    name = row.name
    row.delete()
    _audit(user, 'certificate_canvas_delete', 'CertificateCanvasDesign', design_id,
           before={'name': name})
    cache.delete(DESIGN_CACHE_KEY)
    return {'deleted': True}


def keep_active_design_from_canvas(user, design_id):
    """Optional: copy a named canvas into the legacy active design row."""
    if not certs.can_design_certificate(user):
        raise certs.CertificateError('Forbidden.', 403, 'forbidden')
    row = CertificateCanvasDesign.objects.filter(pk=design_id).first()
    if row is None:
        raise certs.CertificateError('Design not found.', 404, 'not_found')
    cleaned = certs.save_active_design(user, row.config or {})
    return cleaned


# ---------------------------------------------------------------------------
# Recipient groups — everything derived from account profiles
# ---------------------------------------------------------------------------
RECIPIENT_GROUPS = [
    {'key': 'executives', 'label': 'Executives / Exco', 'icon': 'fa-user-tie',
     'description': 'Exco members and active office holders'},
    {'key': 'office_holders', 'label': 'Office holders', 'icon': 'fa-landmark',
     'description': 'Every member with an active office assignment'},
    {'key': 'tutors', 'label': 'Tutors', 'icon': 'fa-chalkboard-user',
     'description': 'Tutorial and Islamiyya tutors from profiles and courses'},
    {'key': 'islam_volunteers', 'label': 'Islam volunteers', 'icon': 'fa-hands-helping',
     'description': 'Da’awah / Islam Center volunteers and Islamiyya tutors'},
    {'key': 'members', 'label': 'NAMETS members', 'icon': 'fa-users',
     'description': 'Every active member account (students, tutors, exco, alumni)'},
    {'key': 'tutorial_students', 'label': 'Tutorial students', 'icon': 'fa-book-open',
     'description': 'Members enrolled in tutorial courses'},
    {'key': 'islamiyya_students', 'label': 'Islamiyya students', 'icon': 'fa-mosque',
     'description': 'Islamiyya registrations matched to member profiles'},
    {'key': 'alumni', 'label': 'Alumni', 'icon': 'fa-graduation-cap',
     'description': 'Alumni members'},
]
GROUP_LABELS = {g['key']: g['label'] for g in RECIPIENT_GROUPS}


def member_queryset():
    return (User.objects.filter(is_active=True)
            .exclude(Q(is_superuser=True) | Q(is_staff=True))
            .select_related('department')
            .prefetch_related('office_assignments__office'))


def _users_by_emails(emails):
    clean = [str(e or '').strip().lower() for e in emails if str(e or '').strip()]
    if not clean:
        return User.objects.none()
    return (User.objects.filter(is_active=True, email__in=clean)
            .select_related('department')
            .prefetch_related('office_assignments__office'))


def recipients_for_group(key, q=''):
    key = str(key or 'members').strip().lower()
    if key not in GROUP_LABELS and key != 'all':
        key = 'members'
    from academics.models import Course, IslamiyyaRegistration, Tutor, TutorialEnrollment
    from accounts.models import OfficeAssignment

    if key in ('members', 'all'):
        qs = member_queryset()
    elif key == 'executives':
        office_users = OfficeAssignment.objects.filter(is_active=True).values_list('user_id', flat=True)
        qs = (User.objects.filter(is_active=True)
              .filter(Q(kind='exco') | Q(pk__in=office_users))
              .exclude(Q(is_superuser=True) | Q(is_staff=True))
              .select_related('department')
              .prefetch_related('office_assignments__office'))
    elif key == 'office_holders':
        office_users = OfficeAssignment.objects.filter(is_active=True).values_list('user_id', flat=True)
        qs = (User.objects.filter(is_active=True, pk__in=office_users)
              .select_related('department')
              .prefetch_related('office_assignments__office'))
    elif key == 'tutors':
        tutor_emails = [e.lower() for e in Tutor.objects.exclude(email='').values_list('email', flat=True)]
        app_emails = []
        try:
            from community.models import TutorApplication
            app_emails = [e.lower() for e in TutorApplication.objects.exclude(email='')
                          .values_list('email', flat=True)]
        except Exception:
            pass
        qs = (User.objects.filter(is_active=True)
              .filter(Q(kind='tutor') | Q(email__in=tutor_emails + app_emails))
              .exclude(Q(is_superuser=True) | Q(is_staff=True))
              .select_related('department')
              .prefetch_related('office_assignments__office'))
    elif key == 'islam_volunteers':
        islam_tutor_emails = [e.lower() for e in Tutor.objects.filter(
            courses__course_type='islamiyya').exclude(email='').values_list('email', flat=True)]
        office_users = OfficeAssignment.objects.filter(
            is_active=True,
            office__name__iregex=r"(da.?awah|islam|masjid|mosque|quran|arabic)",
        ).values_list('user_id', flat=True)
        qs = (User.objects.filter(is_active=True)
              .filter(Q(pk__in=office_users) | Q(email__in=islam_tutor_emails) | Q(kind='tutor'))
              .exclude(Q(is_superuser=True) | Q(is_staff=True))
              .select_related('department')
              .prefetch_related('office_assignments__office'))
    elif key == 'tutorial_students':
        ids = TutorialEnrollment.objects.exclude(status='cancelled').values_list('user_id', flat=True)
        qs = (User.objects.filter(is_active=True, pk__in=ids)
              .select_related('department')
              .prefetch_related('office_assignments__office'))
    elif key == 'islamiyya_students':
        emails = [e.lower() for e in IslamiyyaRegistration.objects.exclude(email='')
                  .values_list('email', flat=True)]
        qs = _users_by_emails(emails)
    elif key == 'alumni':
        qs = (User.objects.filter(is_active=True)
              .filter(Q(is_alumni=True) | Q(kind='alumni'))
              .exclude(Q(is_superuser=True) | Q(is_staff=True))
              .select_related('department')
              .prefetch_related('office_assignments__office'))
    else:
        qs = member_queryset()

    q = str(q or '').strip()
    if q:
        for token in q.split()[:5]:
            qs = qs.filter(
                Q(first_name__icontains=token) | Q(middle_name__icontains=token) |
                Q(last_name__icontains=token) | Q(email__icontains=token) |
                Q(matric_number__icontains=token) | Q(department__name__icontains=token))
    return qs.distinct().order_by('first_name', 'last_name', 'email')


def recipient_row(user):
    data = certs.recipient_profile(user)
    data.update({
        'tokens': {
            'name': data['name'],
            'email': data['email'],
            'matric_number': data['matric_number'],
            'department': data['department'],
            'level': data['level'],
            'kind': data['kind_label'],
            'office': data['office'],
            'role_title': data['role_title'],
        },
    })
    return data


def group_catalog():
    ensure_default_designs()
    out = []
    from accounts.models import OfficeAssignment
    for g in RECIPIENT_GROUPS:
        try:
            count = recipients_for_group(g['key']).count()
        except Exception:
            count = 0
        out.append({**g, 'count': count})
    return out


def group_recipients(key, q='', limit=300):
    qs = recipients_for_group(key, q)
    total = qs.count()
    limit = max(1, min(int(limit or 300), 600))
    rows = [recipient_row(u) for u in qs[:limit]]
    return {'group': key, 'group_label': GROUP_LABELS.get(key, key.title()),
            'count': total, 'results': rows}


# ---------------------------------------------------------------------------
# Batch award generation
# ---------------------------------------------------------------------------
def _unique_number(year):
    for _ in range(20):
        number = f'NAMETS-AW-{year}-' + secrets.token_hex(4).upper()
        if not Certificate.objects.filter(number=number).exists():
            return number
    return f'NAMETS-AW-{year}-' + secrets.token_hex(8).upper()


def _notify(user, title, message):
    try:
        from namets_notifications.models import Notification
        Notification.objects.create(
            recipient=user, notification_type='governance', title=title,
            message=message, admin_link='/app/profile')
    except Exception:
        pass


def create_batch_awards(actor, payload):
    if not certs.can_manage_certificates(actor):
        raise certs.CertificateError(
            'You do not have permission to generate certificates.', 403, 'forbidden')
    if not isinstance(payload, dict):
        raise certs.CertificateError('Invalid request payload.', 400, 'invalid_payload')
    ensure_default_designs()
    group = str(payload.get('group') or '').strip().lower()
    raw_ids = payload.get('user_ids') or payload.get('recipient_ids') or []
    recipients = []
    if isinstance(raw_ids, list) and raw_ids:
        ids = []
        for value in raw_ids[:500]:
            try:
                ids.append(int(value))
            except (TypeError, ValueError):
                continue
        if not ids:
            raise certs.CertificateError('Choose at least one recipient.', 400, 'no_recipients')
        by_id = {u.pk: u for u in (User.objects.filter(pk__in=ids, is_active=True)
                                   .select_related('department')
                                   .prefetch_related('office_assignments__office'))}
        recipients = [by_id[i] for i in ids if i in by_id]
        if not group:
            group = 'custom'
    else:
        group = group or 'members'
        if group not in GROUP_LABELS and group != 'all':
            raise certs.CertificateError('Choose a valid recipient group.', 400, 'invalid_group')
        recipients = list(recipients_for_group(group)[:500])
    if not recipients:
        raise certs.CertificateError(
            'No matching recipients with active profiles were found.', 400, 'no_recipients')

    # Named design (fall back to the first preset). A live canvas config
    # from the studio editor is accepted as well so unsaved edits can be
    # used without overwriting the stored design.
    design_id = payload.get('design_id')
    row = None
    if design_id not in (None, '', 0, '0'):
        try:
            row = CertificateCanvasDesign.objects.filter(pk=int(design_id)).first()
        except (TypeError, ValueError):
            row = None
    live_raw = payload.get('config') if isinstance(payload.get('config'), dict) else None
    if live_raw and not live_raw.get('layers') and isinstance(live_raw.get('canvas'), dict):
        live_raw = live_raw
    if live_raw and (live_raw.get('canvas') or live_raw.get('layers')):
        try:
            config = _clean_design_config(live_raw)
        except certs.DesignValidationError as exc:
            raise certs.CertificateError(
                'Please fix the highlighted design fields before generating: ' +
                '; '.join(str(v) for v in exc.errors.values())[:300],
                400, 'invalid_design')
        design_name = str(payload.get('design_name') or '').strip()[:120]
        if not design_name:
            design_name = row.name if row is not None else 'Custom canvas'
        if row is None:
            row = CertificateCanvasDesign.objects.order_by('-is_default', 'id').first()
        design_id_value = row.pk if row is not None else None
    else:
        if row is None:
            row = CertificateCanvasDesign.objects.order_by('-is_default', 'id').first()
        if row is None:
            raise certs.CertificateError('Choose a certificate design.', 400, 'design_required')
        config = _clean_design_config(row.config or {})
        design_id_value = row.pk
        design_name = row.name

    category = str(payload.get('category') or 'appreciation').strip().lower()
    if category not in dict(certs.AWARD_CATEGORY_CHOICES):
        category = 'custom'
    custom_label = str(payload.get('category_custom') or payload.get('custom_category') or '').strip()[:80]
    if category == 'custom' and not custom_label:
        raise certs.CertificateError(
            'Enter a custom award category name.', 400, 'category_required')
    title = str(payload.get('title') or '').strip()[:120]
    if not title:
        title = (custom_label if category == 'custom' else
                 certs.award_category_label(category, custom_label))
    reason = str(payload.get('reason') or '').strip()[:1200]
    group_label = (GROUP_LABELS.get(group) or payload.get('group_label') or
                   ('Selected recipients' if group == 'custom' else group.title()))
    skip_existing = payload.get('skip_existing', True)
    if isinstance(skip_existing, str):
        skip_existing = skip_existing.strip().lower() not in ('0', 'false', 'no', 'off')
    batch_id = secrets.token_hex(8)
    year = timezone.now().year
    now = timezone.now()
    created = []
    skipped = []

    for user in recipients:
        profile = certs.recipient_profile(user)
        profile['id'] = user.pk
        exists = (Certificate.objects.filter(
            user=user, kind=Certificate.KIND_AWARD,
            metadata__award_title__iexact=title,
            metadata__award_category=category)
            .exclude(status__in=(Certificate.STATUS_REJECTED, Certificate.STATUS_REVOKED))
            .exists())
        if skip_existing and exists:
            skipped.append({'id': user.pk, 'name': profile['name'], 'reason': 'already has this award'})
            continue
        meta = {
            'award_title': title,
            'award_category': category,
            'award_category_custom': custom_label if category == 'custom' else '',
            'award_category_label': certs.award_category_label(category, custom_label),
            'reason': reason,
            'group': group,
            'group_label': group_label,
            'batch_id': batch_id,
            'design_id': design_id_value,
            'design_name': design_name,
            'design_config': config,
            'recipient': profile,
            'awarded_on': now.date().isoformat(),
        }
        cert = Certificate.objects.create(
            user=user, kind=Certificate.KIND_AWARD,
            number=_unique_number(year), status=Certificate.STATUS_PENDING,
            requested_at=now, issued_at=None, metadata=meta)
        created.append(cert)
        certs.invalidate_member(user)

    _audit(actor, 'certificate_batch_generate', 'Certificate', batch_id,
           after={'created': len(created), 'skipped': len(skipped),
                  'group': group, 'title': title, 'design': design_name,
                  'category': category})
    return {
        'batch_id': batch_id,
        'created': len(created),
        'skipped': len(skipped),
        'skipped_rows': skipped[:30],
        'group': group,
        'group_label': group_label,
        'title': title,
        'category': category,
        'category_label': certs.award_category_label(category, custom_label),
        'design_id': design_id_value,
        'design_name': design_name,
        'certificates': [certs.serialize_certificate(c, admin=True)
                         for c in created[:200]],
    }


# ---------------------------------------------------------------------------
# Verify / approve / reject awards
# ---------------------------------------------------------------------------
def _normalise_decision(value):
    raw = str(value or '').strip().lower()
    aliases = {
        'approve': Certificate.STATUS_APPROVED,
        'approved': Certificate.STATUS_APPROVED,
        'verify': Certificate.STATUS_APPROVED,
        'verified': Certificate.STATUS_APPROVED,
        'reject': Certificate.STATUS_REJECTED,
        'rejected': Certificate.STATUS_REJECTED,
        'revoke': Certificate.STATUS_REVOKED,
        'revoked': Certificate.STATUS_REVOKED,
    }
    return aliases.get(raw)


def verify_certificates(actor, ids, decision, note=''):
    if not certs.can_manage_certificates(actor):
        raise certs.CertificateError(
            'You do not have permission to verify certificates.', 403, 'forbidden')
    decision = _normalise_decision(decision)
    if decision not in (Certificate.STATUS_APPROVED, Certificate.STATUS_REJECTED,
                        Certificate.STATUS_REVOKED):
        raise certs.CertificateError('Choose approve, reject or revoke.', 400, 'invalid_decision')
    if not isinstance(ids, list) or not ids:
        raise certs.CertificateError('Choose at least one certificate.', 400, 'no_selection')
    clean_ids = []
    for value in ids[:500]:
        try:
            clean_ids.append(int(value))
        except (TypeError, ValueError):
            continue
    note = str(note or '').strip()[:1000]
    updated = []
    skipped = []
    now = timezone.now()
    qs = Certificate.objects.select_related('user', 'user__department').filter(pk__in=clean_ids)
    by_id = {c.pk: c for c in qs}
    for pk in clean_ids:
        cert = by_id.get(pk)
        if cert is None:
            skipped.append({'id': pk, 'reason': 'not found'})
            continue
        if cert.kind != Certificate.KIND_AWARD:
            skipped.append({'id': pk, 'reason': 'Study Hub certificates use dual sign-off'})
            continue
        if decision == Certificate.STATUS_APPROVED:
            if cert.status == Certificate.STATUS_APPROVED:
                skipped.append({'id': pk, 'reason': 'already approved'})
                continue
            if cert.status != Certificate.STATUS_PENDING:
                skipped.append({'id': pk, 'reason': f'cannot approve a {cert.status} certificate'})
                continue
            with transaction.atomic():
                # Lock only the certificate row; selecting the nullable
                # user__department join under FOR UPDATE is rejected by
                # PostgreSQL ("FOR UPDATE cannot be applied to the nullable
                # side of an outer join").
                cert = (Certificate.objects.select_for_update()
                        .select_related('user').get(pk=pk))
                cert.status = Certificate.STATUS_APPROVED
                cert.approved_by = actor
                cert.approved_at = now
                cert.issued_at = now
                cert.design_snapshot = certs.build_design_snapshot(cert)
                cert.save(update_fields=['status', 'approved_by', 'approved_at',
                                         'issued_at', 'design_snapshot', 'updated_at'])
                CertificateReview.objects.create(
                    certificate=cert, reviewer=actor,
                    decision=Certificate.STATUS_APPROVED,
                    note=note or 'Verified and approved.')
                _audit(actor, 'certificate_verify', 'Certificate', cert.pk,
                       before={'status': 'pending'},
                       after={'status': 'approved', 'title': cert.metadata.get('award_title')})
            _notify(cert.user, 'Certificate issued',
                    f'Your {cert.metadata.get("award_title") or "certificate"} '
                    f'({cert.number}) has been verified and added to your profile. '
                    'You can view and download it any time.')
        elif decision == Certificate.STATUS_REJECTED:
            if cert.status != Certificate.STATUS_PENDING:
                skipped.append({'id': pk, 'reason': f'cannot reject a {cert.status} certificate'})
                continue
            cert.status = Certificate.STATUS_REJECTED
            cert.save(update_fields=['status', 'updated_at'])
            CertificateReview.objects.create(
                certificate=cert, reviewer=actor, decision=Certificate.STATUS_REJECTED,
                note=note)
            _audit(actor, 'certificate_reject_award', 'Certificate', cert.pk,
                   after={'status': 'rejected', 'note': note})
            _notify(cert.user, 'Certificate request declined',
                    f'Your certificate {cert.number} was declined.' +
                    (f' Reason: {note}' if note else ''))
        else:  # revoke
            if cert.status != Certificate.STATUS_APPROVED:
                skipped.append({'id': pk, 'reason': f'cannot revoke a {cert.status} certificate'})
                continue
            cert.status = Certificate.STATUS_REVOKED
            cert.is_published = False
            cert.published_at = None
            cert.save(update_fields=['status', 'is_published', 'published_at', 'updated_at'])
            CertificateReview.objects.create(
                certificate=cert, reviewer=actor, decision=Certificate.STATUS_REVOKED,
                note=note)
            _audit(actor, 'certificate_revoke_award', 'Certificate', cert.pk,
                   before={'status': 'approved'},
                   after={'status': 'revoked', 'note': note})
            _notify(cert.user, 'Certificate revoked',
                    f'Your certificate {cert.number} was revoked. Contact the office for details.')
        certs.invalidate_member(cert.user)
        updated.append(certs.serialize_certificate(cert, admin=True))
    return {'updated': len(updated), 'skipped': len(skipped),
            'skipped_rows': skipped[:40], 'decision': decision,
            'results': updated}


# ---------------------------------------------------------------------------
# Publish / unpublish (ICT Officer / authorised publisher)
# ---------------------------------------------------------------------------
def publish_certificates(actor, ids, published=True):
    if not certs.can_publish_certificates(actor):
        raise certs.CertificateError(
            'Only the ICT Officer (or an authorised publisher) can publish certificates.',
            403, 'forbidden')
    if not isinstance(ids, list) or not ids:
        raise certs.CertificateError('Choose at least one certificate.', 400, 'no_selection')
    published = bool(published)
    if isinstance(published, str):
        published = published.strip().lower() not in ('0', 'false', 'no', 'off')
    clean_ids = []
    for value in ids[:500]:
        try:
            clean_ids.append(int(value))
        except (TypeError, ValueError):
            continue
    now = timezone.now()
    updated = []
    skipped = []
    for cert in Certificate.objects.select_related('user', 'user__department').filter(pk__in=clean_ids):
        if published:
            if cert.status != Certificate.STATUS_APPROVED:
                skipped.append({'id': cert.pk, 'reason': 'only approved certificates can be published'})
                continue
            cert.is_published = True
            cert.published_at = now
            cert.published_by = actor
            cert.save(update_fields=['is_published', 'published_at', 'published_by', 'updated_at'])
            _audit(actor, 'certificate_publish', 'Certificate', cert.pk,
                   after={'published': True, 'number': cert.number})
            _notify(cert.user, 'Certificate published',
                    f'Your certificate {cert.number} is now published on your profile and the public certificates showcase.')
        else:
            cert.is_published = False
            cert.published_at = None
            cert.published_by = None
            cert.save(update_fields=['is_published', 'published_at', 'published_by', 'updated_at'])
            _audit(actor, 'certificate_unpublish', 'Certificate', cert.pk,
                   after={'published': False, 'number': cert.number})
        certs.invalidate_member(cert.user)
        cache.delete(f'namets:dashboard:{cert.user_id}')
        updated.append(certs.serialize_certificate(cert, admin=True))
    return {'updated': len(updated), 'skipped': len(skipped),
            'skipped_rows': skipped[:30], 'published': published, 'results': updated}


# ---------------------------------------------------------------------------
# Public + owner serialisation / PDFs
# ---------------------------------------------------------------------------
def _cert_design_config(cert):
    snap = cert.design_snapshot if isinstance(cert.design_snapshot, dict) else {}
    design = snap.get('design') if isinstance(snap.get('design'), dict) else None
    if design:
        return design
    meta = cert.metadata or {}
    if isinstance(meta.get('design_config'), dict):
        return meta['design_config']
    return certs.design_for_certificate(cert)


def public_certificate_row(cert):
    design = _cert_design_config(cert)
    award = certs.award_fields(cert, design)
    issued = cert.issued_at or cert.approved_at or cert.created_at
    return {
        'id': cert.pk,
        'number': cert.number,
        'name': certs.learner_name(cert),
        'title': award['title'] if cert.kind == Certificate.KIND_AWARD else (design.get('title') or award['title']),
        'award_title': award['title'],
        'category': award['category'],
        'category_label': award['category_label'],
        'reason': award['reason'],
        'group_label': award['group_label'],
        'design_name': award['design_name'] or (design.get('template') or '').replace('_', ' ').title(),
        'issued_at': issued.isoformat() if issued else None,
        'published_at': cert.published_at.isoformat() if cert.published_at else None,
        'orientation': design.get('orientation') or 'landscape',
        'swatch': {
            'paper': design.get('paper_color') or '#fbf7ec',
            'accent': design.get('accent_color') or '#0f5132',
            'gold': design.get('gold_color') or '#b28a3f',
            'ink': design.get('ink_color') or '#17352b',
        },
        'preview_url': f'/api/v1/certificates/published/{quote(cert.number)}/preview',
    }


def published_certificates(limit=60):
    limit = max(1, min(int(limit or 60), 120))
    qs = (Certificate.objects
          .filter(status=Certificate.STATUS_APPROVED, is_published=True)
          .select_related('user', 'user__department')
          .order_by('-published_at', '-issued_at', '-id')[:limit])
    return [public_certificate_row(c) for c in qs]


def published_certificates_page(page=1, page_size=12, query='', category='',
                                viewer=None):
    """Paginated/filterable published certificates for the Awards page.

    Filtering happens in Python because the award category lives inside the
    certificate metadata/design snapshot. The public dataset is small, and the
    response preserves the row shape used by the homepage showcase.
    """
    from collections import Counter
    from . import certificates as certs

    try:
        page = int(page or 1)
    except (TypeError, ValueError):
        page = 1
    try:
        page_size = int(page_size or 12)
    except (TypeError, ValueError):
        page_size = 12
    page = max(1, page)
    page_size = max(1, min(page_size, 60))

    qs = (Certificate.objects
          .filter(status=Certificate.STATUS_APPROVED, is_published=True)
          .select_related('user', 'user__department')
          .order_by('-published_at', '-issued_at', '-id'))
    cert_rows = list(qs)
    owner_by_id = {c.pk: c.user_id for c in cert_rows}
    all_rows = [public_certificate_row(c) for c in cert_rows]

    counts = Counter((row.get('category') or '') for row in all_rows)
    categories = [
        {'value': value, 'label': label, 'count': counts.get(value, 0)}
        for value, label in certs.AWARD_CATEGORY_CHOICES
    ]

    cat = (category or '').strip().lower()
    rows = all_rows
    if cat and cat not in ('all', '*'):
        rows = [r for r in rows if (r.get('category') or '').lower() == cat]

    tokens = [t for t in (query or '').strip().lower().split() if t]
    if tokens:
        def _matches(row):
            haystack = ' '.join(str(row.get(k) or '') for k in (
                'name', 'title', 'award_title', 'number', 'category_label',
                'group_label', 'reason', 'design_name')).lower()
            return all(token in haystack for token in tokens)
        rows = [r for r in rows if _matches(r)]

    total = len(rows)
    pages = max(1, (total + page_size - 1) // page_size)
    if page > pages:
        page = pages
    start = (page - 1) * page_size
    items = rows[start:start + page_size]

    user = viewer if getattr(viewer, 'is_authenticated', False) else None
    privileged = bool(user and (
        certs.is_ict_officer(user) or getattr(user, 'is_superuser', False)))
    for item in items:
        uid = owner_by_id.get(item.get('id'))
        item['can_download'] = bool(
            privileged or (user is not None and uid == user.pk))

    return {
        'results': items,
        'count': total,
        'total': total,
        'page': page,
        'page_size': page_size,
        'pages': pages,
        'has_next': page < pages,
        'has_previous': page > 1,
        'next_page': page + 1 if page < pages else None,
        'previous_page': page - 1 if page > 1 else None,
        'categories': categories,
        'filters': {'q': (query or '').strip(), 'category': cat},
    }


def owner_certificates(user):
    if not user or not getattr(user, 'pk', None):
        return {'count': 0, 'published_count': 0, 'total': 0, 'items': []}
    qs = (Certificate.objects.filter(user=user)
          .select_related('user', 'user__department', 'module', 'path')
          .prefetch_related('approvals__approver')
          .order_by('-issued_at', '-created_at', '-id'))
    items = []
    approved_count = 0
    published_count = 0
    for cert in qs:
        ready = certs.is_download_ready(cert)
        if cert.status == Certificate.STATUS_APPROVED:
            approved_count += 1
        if cert.is_published and cert.status == Certificate.STATUS_APPROVED:
            published_count += 1
        data = certs.serialize_certificate(cert)
        design = _cert_design_config(cert)
        award = certs.award_fields(cert, design)
        items.append({
            'id': cert.pk,
            'number': cert.number,
            'title': (award['title'] if cert.kind == Certificate.KIND_AWARD
                      else (design.get('title') or 'Study Hub Certificate')),
            'award_title': data['award_title'],
            'category_label': data['category_label'],
            'kind': cert.kind,
            'kind_label': data['kind_label'],
            'status': cert.status,
            'status_label': cert.get_status_display(),
            'is_published': bool(cert.is_published),
            'ready_to_download': ready,
            'issued_at': data['issued_at'],
            'created_at': data['created_at'],
            'published_at': data['published_at'],
            'design_name': data['design_name'] or (design.get('template') or '').replace('_', ' ').title(),
            'level_title': data['level_title'],
            'preview_url': f'/api/v1/certificates/{cert.pk}/preview',
            'download_url': f'/api/v1/certificates/{cert.pk}/download' if ready else '',
        })
    return {
        'count': approved_count,
        'published_count': published_count,
        'total': len(items),
        'items': items,
    }


def owned_certificate(user, cert_id):
    return (Certificate.objects
            .select_related('user', 'user__department', 'module', 'path')
            .prefetch_related('approvals__approver')
            .filter(pk=cert_id, user=user).first())


# ---------------------------------------------------------------------------
# Design preview / export
# ---------------------------------------------------------------------------
def render_design_preview(design_config, *, recipient=None, learner_name=None):
    from .documents import render_certificate_pdf, render_certificate_preview_pdf
    if recipient is not None:
        cleaned = _clean_design_config(design_config)
        cleaned = certs.localized_design(cleaned, award=True)
        signatories = {role: dict(sig or {}) for role, sig in certs.build_signatories_preview().items()}
        for role, sig in signatories.items():
            if role in certs.ROLE_ORDER:
                sig['title'] = (cleaned.get('wakeel_title') if role == certs.ROLE_WAKEEL
                                else cleaned.get('secretary_general_title')) or sig['title']
        profile = certs.recipient_profile(recipient)
        profile['id'] = recipient.pk
        from . import canvas as canvas_lib
        now = timezone.now()
        snapshot = {
            'version': 2 if cleaned.get('canvas') else 1,
            'design': cleaned,
            'number': 'NAMETS-AW-PREVIEW',
            'issued_at': now.isoformat(),
            'learner': profile,
            'award': {
                'category': 'appreciation',
                'category_label': 'Appreciation',
                'title': cleaned.get('title') or canvas_lib.SAMPLE_TOKENS['award_title'],
                'reason': canvas_lib.SAMPLE_TOKENS['reason'],
                'group': 'preview',
                'group_label': canvas_lib.SAMPLE_TOKENS['group_label'],
            },
            'level': 0,
            'level_title': '',
            'score': None,
            'verify_url': canvas_lib.verify_url_for('NAMETS-AW-PREVIEW'),
            'signatories': signatories,
        }
        return render_certificate_pdf(None, snapshot=snapshot)
    return render_certificate_preview_pdf(design_config, learner_name=learner_name)


def _safe_filename(text, fallback='certificate'):
    value = re.sub(r'[^A-Za-z0-9._-]+', '-', str(text or '').strip()).strip('-')
    return value[:80] or fallback


def export_certificates(actor, ids, fmt='pdf'):
    """Export selected certificates as merged PDF, ZIP of PDFs or CSV."""
    if not certs.can_manage_certificates(actor):
        raise certs.CertificateError('You do not have permission to export certificates.',
                                     403, 'forbidden')
    if not isinstance(ids, list) or not ids:
        raise certs.CertificateError('Choose at least one certificate to export.',
                                     400, 'no_selection')
    fmt = str(fmt or 'pdf').strip().lower()
    if fmt not in ('pdf', 'zip', 'csv'):
        raise certs.CertificateError('Choose PDF, ZIP or CSV export.', 400, 'invalid_format')
    clean_ids = []
    for value in ids[:600]:
        try:
            clean_ids.append(int(value))
        except (TypeError, ValueError):
            continue
    by_id = {c.pk: c for c in (Certificate.objects
                               .select_related('user', 'user__department', 'module', 'path')
                               .prefetch_related('approvals__approver')
                               .filter(pk__in=clean_ids))}
    certs_list = [by_id[i] for i in clean_ids if i in by_id]
    if not certs_list:
        raise certs.CertificateError('No matching certificates found.', 404, 'not_found')

    if fmt == 'csv':
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(['Number', 'Recipient', 'Email', 'Title', 'Category', 'Group',
                         'Status', 'Published', 'Issued at', 'Reason', 'Design'])
        for cert in certs_list:
            data = certs.serialize_certificate(cert, admin=True)
            writer.writerow([
                cert.number, data['owner']['name'], data['owner']['email'],
                data['award_title'], data['category_label'], data['group_label'],
                cert.status, 'yes' if cert.is_published else 'no',
                data['issued_at'] or '', data['reason'], data['design_name'] or '',
            ])
        blob = buf.getvalue().encode('utf-8-sig')
        return blob, 'text/csv; charset=utf-8', 'namets-certificates.csv'

    from .documents import render_certificate_pdf
    pdfs = []
    for cert in certs_list:
        try:
            pdf = render_certificate_pdf(cert, preview=not certs.is_download_ready(cert))
        except Exception:
            continue
        name = _safe_filename(f'{cert.number}-{certs.learner_name(cert)}')
        pdfs.append((name, cert, pdf))
    if not pdfs:
        raise certs.CertificateError('Could not render the selected certificates.',
                                     500, 'render_failed')

    if fmt == 'zip':
        out = io.BytesIO()
        with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
            for name, _cert, pdf in pdfs:
                zf.writestr(f'{name}.pdf', pdf)
        return out.getvalue(), 'application/zip', 'namets-certificates.zip'

    # Merged PDF — pypdf is a tiny pure-Python dependency.
    try:
        from pypdf import PdfReader, PdfWriter
    except Exception:
        raise certs.CertificateError(
            'PDF merging is unavailable on this server. Choose ZIP export instead.',
            500, 'merge_unavailable')
    writer = PdfWriter()
    for _name, _cert, pdf in pdfs:
        reader = PdfReader(io.BytesIO(pdf))
        for page in reader.pages:
            writer.add_page(page)
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue(), 'application/pdf', 'namets-certificates.pdf'
