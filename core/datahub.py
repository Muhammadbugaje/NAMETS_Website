"""Member-data centre: Excel exports and duplicate-safe imports.

Every dataset is declared once here (columns, query, import rules) so the API
and the SPA stay in step. Exports are generated on demand instead of being
kept on disk: the job history stores what was exported, not a copy of
everyone's personal data.
"""
from __future__ import annotations

import csv
import io
import json
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

MAX_IMPORT_ROWS = 5000


class DataError(Exception):
    """A problem the person can fix (bad file, missing column, bad value)."""


# ---------------------------------------------------------------------------
# Value helpers
# ---------------------------------------------------------------------------
def _text(value, limit=None):
    if value is None:
        return ''
    text = str(value).strip()
    if text.endswith('.0') and text[:-2].isdigit():
        text = text[:-2]
    return text[:limit] if limit else text


def _email(value):
    text = _text(value).lower()
    if not text or '@' not in text or text.startswith('@') or text.endswith('@'):
        raise DataError('A valid email address is required.')
    return text[:254]


def _bool(value, default=False):
    if value is None or value == '':
        return default
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    return _text(value).lower() in (
        '1', 'true', 'yes', 'y', 'on', 'active', 'enabled', 'paid', 'subscribed')


def _int(value, default=0):
    if value is None or value == '':
        return default
    try:
        return int(Decimal(str(value)))
    except (InvalidOperation, ValueError, TypeError):
        raise DataError(f'"{value}" is not a whole number.')


def _decimal(value, default=Decimal('0')):
    if value is None or value == '':
        return default
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        raise DataError(f'"{value}" is not a valid amount.')


def _datetime(value):
    if value is None or value == '':
        return None
    if isinstance(value, datetime):
        dt = value
    elif isinstance(value, date):
        dt = datetime.combine(value, time.min)
    else:
        text = _text(value)
        dt = parse_datetime(text)
        if dt is None:
            d = parse_date(text)
            if d:
                dt = datetime.combine(d, time.min)
        if dt is None:
            for fmt in ('%d/%m/%Y %H:%M', '%d/%m/%Y', '%d-%m-%Y %H:%M',
                        '%d-%m-%Y', '%d %b %Y %H:%M', '%d %b %Y'):
                try:
                    dt = datetime.strptime(text, fmt)
                    break
                except ValueError:
                    continue
        if dt is None:
            raise DataError(f'"{value}" is not a valid date/time.')
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())
    return dt


def _display(value):
    if value is None:
        return ''
    if isinstance(value, datetime):
        return timezone.localtime(value).strftime('%Y-%m-%d %H:%M') \
            if timezone.is_aware(value) else value.strftime('%Y-%m-%d %H:%M')
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, Decimal):
        return f'{value:.2f}'
    return str(value)


def _json_value(value):
    """A JSON-safe rendering for the import preview."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    return _display(value)


def _cell(value):
    """Excel-friendly value (naive datetime, plain numbers)."""
    if isinstance(value, datetime) and timezone.is_aware(value):
        return timezone.localtime(value).replace(tzinfo=None)
    return value


# ---------------------------------------------------------------------------
# Export datasets
# ---------------------------------------------------------------------------
def _members_rows():
    from django.contrib.auth import get_user_model
    User = get_user_model()
    qs = User.objects.select_related('department').order_by('id').iterator()
    for u in qs:
        yield {
            'id': u.id, 'email': u.email, 'first_name': u.first_name,
            'middle_name': u.middle_name, 'last_name': u.last_name,
            'full_name': u.get_full_name(), 'matric_number': u.matric_number,
            'department': u.department.name if u.department_id else '',
            'department_code': u.department.code if u.department_id else '',
            'level': u.level, 'gender': u.gender or '',
            'phone_number': u.phone_number, 'kind': u.kind,
            'is_staff': u.is_staff, 'is_active': u.is_active,
            'date_joined': u.date_joined,
        }


def _member_count():
    from django.contrib.auth import get_user_model
    return get_user_model().objects.count()


def _subscriber_rows():
    from communications.models import Subscriber
    for s in Subscriber.objects.order_by('id').iterator():
        yield {
            'email': s.email, 'is_active': s.is_active,
            'is_verified': s.is_verified,
            'notify_announcements': s.notify_announcements,
            'notify_events': s.notify_events,
            'notify_prayer_changes': s.notify_prayer_changes,
            'subscribed_at': s.subscribed_at,
        }


def _subscriber_count():
    from communications.models import Subscriber
    return Subscriber.objects.count()


def _event_rows():
    from events.models import Event
    for e in Event.objects.select_related('category').order_by('id').iterator():
        yield {
            'id': e.id, 'title': e.title, 'slug': e.slug,
            'category': e.category.name if e.category_id else '',
            'start_datetime': e.start_datetime,
            'end_datetime': e.end_datetime, 'location': e.location,
            'is_featured': e.is_featured, 'is_active': e.is_active,
            'created_at': e.created_at,
        }


def _event_count():
    from events.models import Event
    return Event.objects.count()


def _result_rows():
    from academics.models import Result
    qs = Result.objects.select_related('evaluation__course').order_by('id')
    for r in qs.iterator():
        yield {
            'id': r.id, 'course': r.evaluation.course.name,
            'evaluation': r.evaluation.title, 'student_name': r.student_name,
            'registration_number': r.registration_number,
            'student_email': r.student_email or '',
            'marks_obtained': r.marks_obtained, 'grade': r.grade,
            'remarks': r.remarks, 'created_at': r.created_at,
        }


def _result_count():
    from academics.models import Result
    return Result.objects.count()


def _cbt_rows():
    from academics.models import CBTAttempt
    for a in CBTAttempt.objects.order_by('id').iterator():
        yield {
            'id': a.id, 'student_name': a.student_name,
            'student_email': a.student_email, 'course': a.course_name,
            'score': a.score, 'total': a.total, 'percentage': a.percentage,
            'difficulty': a.difficulty, 'taken_at': a.taken_at,
            'is_cleared': a.is_cleared,
        }


def _cbt_count():
    from academics.models import CBTAttempt
    return CBTAttempt.objects.count()


def _order_rows():
    from business.models import ShopOrder
    qs = ShopOrder.objects.select_related('item', 'collection_center').order_by('id')
    for o in qs.iterator():
        yield {
            'id': o.id, 'item': o.item.name, 'quantity': o.quantity,
            'buyer_name': o.buyer_name, 'buyer_email': o.buyer_email,
            'buyer_phone': o.buyer_phone, 'total_amount': o.total_amount,
            'status': o.status, 'collection_code': o.collection_code,
            'collection_center': o.collection_center.name
            if o.collection_center_id else '',
            'created_at': o.created_at, 'collected_at': o.collected_at,
        }


def _order_count():
    from business.models import ShopOrder
    return ShopOrder.objects.count()


def _tutor_rows():
    from community.models import TutorApplication
    for a in TutorApplication.objects.order_by('id').iterator():
        yield {
            'id': a.id, 'name': a.name, 'reg_number': a.reg_number,
            'department': a.department, 'email': a.email, 'phone': a.phone,
            'preferred_course': a.preferred_course, 'cgpa': a.cgpa,
            'is_processed': a.is_processed, 'submitted_at': a.submitted_at,
        }


def _tutor_count():
    from community.models import TutorApplication
    return TutorApplication.objects.count()


def _membership_rows():
    from community.models import MembershipApplication
    for a in MembershipApplication.objects.order_by('id').iterator():
        yield {
            'id': a.id, 'name': a.name, 'email': a.email, 'phone': a.phone,
            'gender': a.gender, 'reg_number': a.reg_number,
            'department': a.department, 'is_processed': a.is_processed,
            'submitted_at': a.submitted_at,
        }


def _membership_count():
    from community.models import MembershipApplication
    return MembershipApplication.objects.count()


def _islamiyya_rows():
    from academics.models import IslamiyyaRegistration
    qs = IslamiyyaRegistration.objects.select_related('session_settings').order_by('id')
    for a in qs.iterator():
        yield {
            'id': a.id, 'application_id': a.application_id,
            'name': a.name, 'registration_number': a.registration_number,
            'email': a.email, 'phone': a.phone, 'level': a.level,
            'session': a.session_settings.academic_session
            if a.session_settings_id else '',
            'payment_status': a.payment_status,
            'amount_paid': a.amount_paid, 'submitted_at': a.submitted_at,
            'is_active': a.is_active,
        }


def _islamiyya_count():
    from academics.models import IslamiyyaRegistration
    return IslamiyyaRegistration.objects.count()


DATASETS = {
    'members': {
        'label': 'Members',
        'description': 'Every registered account with department, level and office-neutral profile data.',
        'columns': [
            ('id', 'ID'), ('email', 'Email'), ('first_name', 'First name'),
            ('middle_name', 'Middle name'), ('last_name', 'Last name'),
            ('full_name', 'Full name'), ('matric_number', 'Matric number'),
            ('department', 'Department'), ('department_code', 'Department code'),
            ('level', 'Level'), ('gender', 'Gender'),
            ('phone_number', 'Phone'), ('kind', 'Account kind'),
            ('is_staff', 'Staff'), ('is_active', 'Active'),
            ('date_joined', 'Joined'),
        ],
        'rows': _members_rows, 'count': _member_count,
        'importable': True,
    },
    'subscribers': {
        'label': 'Newsletter subscribers',
        'description': 'Email list with per-topic notification preferences.',
        'columns': [
            ('email', 'Email'), ('is_active', 'Active'),
            ('is_verified', 'Verified'),
            ('notify_announcements', 'Announcements'),
            ('notify_events', 'Events'),
            ('notify_prayer_changes', 'Prayer changes'),
            ('subscribed_at', 'Subscribed'),
        ],
        'rows': _subscriber_rows, 'count': _subscriber_count,
        'importable': True,
    },
    'events': {
        'label': 'Events',
        'description': 'Event calendar with venues, times and visibility.',
        'columns': [
            ('id', 'ID'), ('title', 'Title'), ('slug', 'Slug'),
            ('category', 'Category'), ('start_datetime', 'Starts'),
            ('end_datetime', 'Ends'), ('location', 'Location'),
            ('is_featured', 'Featured'), ('is_active', 'Active'),
            ('created_at', 'Created'),
        ],
        'rows': _event_rows, 'count': _event_count,
        'importable': True,
    },
    'exam_results': {
        'label': 'Exam results',
        'description': 'Published evaluation marks by registration number.',
        'columns': [
            ('id', 'ID'), ('course', 'Course'), ('evaluation', 'Evaluation'),
            ('student_name', 'Student'), ('registration_number', 'Registration'),
            ('student_email', 'Email'), ('marks_obtained', 'Marks'),
            ('grade', 'Grade'), ('remarks', 'Remarks'),
            ('created_at', 'Created'),
        ],
        'rows': _result_rows, 'count': _result_count,
        'importable': False,
    },
    'cbt_attempts': {
        'label': 'CBT attempts',
        'description': 'Practice-test attempts saved by students.',
        'columns': [
            ('id', 'ID'), ('student_name', 'Student'),
            ('student_email', 'Email'), ('course', 'Course'),
            ('score', 'Score'), ('total', 'Total'),
            ('percentage', 'Percent'), ('difficulty', 'Difficulty'),
            ('taken_at', 'Taken'), ('is_cleared', 'Cleared'),
        ],
        'rows': _cbt_rows, 'count': _cbt_count,
        'importable': False,
    },
    'shop_orders': {
        'label': 'Shop orders',
        'description': 'Paid, pending and collected shop orders.',
        'columns': [
            ('id', 'ID'), ('item', 'Item'), ('quantity', 'Qty'),
            ('buyer_name', 'Buyer'), ('buyer_email', 'Email'),
            ('buyer_phone', 'Phone'), ('total_amount', 'Total'),
            ('status', 'Status'), ('collection_code', 'Collection code'),
            ('collection_center', 'Collection centre'),
            ('created_at', 'Created'), ('collected_at', 'Collected'),
        ],
        'rows': _order_rows, 'count': _order_count,
        'importable': False,
    },
    'tutor_applications': {
        'label': 'Tutor applications',
        'description': 'People who applied to tutor a course.',
        'columns': [
            ('id', 'ID'), ('name', 'Name'), ('reg_number', 'Reg number'),
            ('department', 'Department'), ('email', 'Email'),
            ('phone', 'Phone'), ('preferred_course', 'Preferred course'),
            ('cgpa', 'CGPA'), ('is_processed', 'Processed'),
            ('submitted_at', 'Submitted'),
        ],
        'rows': _tutor_rows, 'count': _tutor_count,
        'importable': False,
    },
    'membership_applications': {
        'label': 'Membership applications',
        'description': 'Applications to become a NAMETS member.',
        'columns': [
            ('id', 'ID'), ('name', 'Name'), ('email', 'Email'),
            ('phone', 'Phone'), ('gender', 'Gender'),
            ('reg_number', 'Reg number'), ('department', 'Department'),
            ('is_processed', 'Processed'), ('submitted_at', 'Submitted'),
        ],
        'rows': _membership_rows, 'count': _membership_count,
        'importable': False,
    },
    'islamiyya': {
        'label': 'Islamiyya registrations',
        'description': 'Islamiyya enrolment with payment status.',
        'columns': [
            ('id', 'ID'), ('application_id', 'Application ID'),
            ('name', 'Name'), ('registration_number', 'Reg number'),
            ('email', 'Email'), ('phone', 'Phone'), ('level', 'Level'),
            ('session', 'Session'), ('payment_status', 'Payment'),
            ('amount_paid', 'Amount paid'), ('submitted_at', 'Submitted'),
            ('is_active', 'Active'),
        ],
        'rows': _islamiyya_rows, 'count': _islamiyya_count,
        'importable': False,
    },
}


def get_dataset(key):
    dataset = DATASETS.get(key)
    if not dataset:
        raise DataError('Unknown dataset.')
    return dataset


# ---------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------
def export_preview(key, sample=10):
    dataset = get_dataset(key)
    rows = []
    for row in dataset['rows']():
        rows.append({c[1]: _display(row.get(c[0])) for c in dataset['columns']})
        if len(rows) >= sample:
            break
    return {
        'dataset': key, 'label': dataset['label'],
        'description': dataset['description'],
        'columns': [{'key': c[0], 'label': c[1]} for c in dataset['columns']],
        'rows': rows,
        'total': dataset['count'](),
        'importable': dataset['importable'],
    }


def build_workbook(key):
    dataset = get_dataset(key)
    wb = Workbook()
    ws = wb.active
    ws.title = dataset['label'][:31]
    header = [c[1] for c in dataset['columns']]
    ws.append(header)
    fill = PatternFill('solid', fgColor='0F3D2E')
    for cell in ws[1]:
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = fill
        cell.alignment = Alignment(vertical='center')
    widths = {}
    for row in dataset['rows']():
        ws.append([_cell(row.get(c[0])) for c in dataset['columns']])
        for idx, col in enumerate(dataset['columns'], start=1):
            text = _display(row.get(col[0]))
            widths[idx] = min(max(widths.get(idx, len(col[1])), len(text)), 60)
    for idx, width in widths.items():
        ws.column_dimensions[get_column_letter(idx)].width = max(10, width + 2)
    ws.freeze_panes = 'A2'
    ws.auto_filter.ref = ws.dimensions
    return wb


def workbook_bytes(key):
    wb = build_workbook(key)
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf.getvalue()


# ---------------------------------------------------------------------------
# Import: read the file
# ---------------------------------------------------------------------------
def _normalise_header(value):
    text = _text(value).lower().replace('-', '_').replace(' ', '_')
    return ''.join(ch for ch in text if ch.isalnum() or ch == '_').strip('_')


def _read_rows(uploaded):
    name = (getattr(uploaded, 'name', '') or '').lower()
    if name.endswith('.csv'):
        raw = uploaded.read()
        try:
            text = raw.decode('utf-8-sig')
        except UnicodeDecodeError:
            text = raw.decode('latin-1')
        reader = csv.reader(io.StringIO(text))
        values = [list(r) for r in reader]
        if not values:
            raise DataError('The CSV file is empty.')
        headers = [_normalise_header(h) for h in values[0]]
        rows = []
        for raw_row in values[1:]:
            if not any(_text(v) for v in raw_row):
                continue
            rows.append({headers[i]: (raw_row[i] if i < len(raw_row) else '')
                         for i in range(len(headers)) if headers[i]})
    elif name.endswith(('.xlsx', '.xlsm')):
        try:
            wb = load_workbook(uploaded, read_only=True, data_only=True)
        except Exception as exc:  # noqa: BLE001 - bad workbook is a user error
            raise DataError(f'This workbook could not be opened ({exc}).')
        ws = wb.active
        iterator = ws.iter_rows(values_only=True)
        try:
            first = next(iterator)
        except StopIteration:
            raise DataError('The workbook is empty.')
        headers = [_normalise_header(h) for h in first]
        rows = []
        for values in iterator:
            if not any(_text(v) for v in values):
                continue
            rows.append({headers[i]: (values[i] if i < len(values) else '')
                         for i in range(len(headers)) if headers[i]})
            if len(rows) > MAX_IMPORT_ROWS:
                wb.close()
                raise DataError(
                    f'Please import at most {MAX_IMPORT_ROWS:,} rows at a time.')
        wb.close()
    else:
        raise DataError('Upload an Excel workbook (.xlsx) or CSV file.')

    if len(rows) > MAX_IMPORT_ROWS:
        raise DataError(f'Please import at most {MAX_IMPORT_ROWS:,} rows at a time.')
    if not headers or not any(headers):
        raise DataError('The first row must contain column headings.')
    return headers, rows


# Header aliases let people use the labels they see in the exported file.
ALIASES = {
    'members': {
        'email_address': 'email', 'phone': 'phone_number',
        'matric': 'matric_number', 'matric_no': 'matric_number',
        'department_name': 'department',
    },
    'subscribers': {'email_address': 'email'},
    'events': {
        'name': 'title', 'venue': 'location', 'start': 'start_datetime',
        'end': 'end_datetime', 'starts': 'start_datetime',
        'ends': 'end_datetime',
    },
}


def _canonical_rows(dataset_key, headers, rows):
    aliases = ALIASES.get(dataset_key, {})
    mapping = {h: aliases.get(h, h) for h in headers}
    return [{mapping.get(k, k): v for k, v in row.items()} for row in rows]


# ---------------------------------------------------------------------------
# Import: prepare/validate single rows
# ---------------------------------------------------------------------------
def _member_lookup():
    from accounts.models import Department
    by_code = {d.code.lower(): d for d in Department.objects.all()}
    by_name = {d.name.lower(): d for d in Department.objects.all()}
    return by_code, by_name


def _prepare_member(row, ctx):
    email = _email(row.get('email'))
    department = None
    code = _text(row.get('department_code'))
    name = _text(row.get('department'))
    if code or name:
        by_code, by_name = ctx['departments']
        department = by_code.get(code.lower()) if code else None
        if department is None and name:
            department = by_name.get(name.lower())
        if department is None:
            raise DataError(
                f'Unknown department "{code or name}". Use a department code such as CPE.')
    values = {
        'first_name': _text(row.get('first_name'), 150),
        'middle_name': _text(row.get('middle_name'), 150),
        'last_name': _text(row.get('last_name'), 150),
        'phone_number': _text(row.get('phone_number') or row.get('phone'), 20),
        'matric_number': _text(row.get('matric_number'), 20),
        'level': _text(row.get('level'), 10),
        'address': _text(row.get('address')),
    }
    gender = _text(row.get('gender')).lower()
    if gender:
        values['gender'] = {'m': 'male', 'f': 'female', 'male': 'male',
                            'female': 'female'}.get(gender, '')
    if 'is_active' in row and _text(row.get('is_active')):
        values['is_active'] = _bool(row.get('is_active'), True)
    if department is not None:
        values['department'] = department
    return email, values


def _save_member(key, values, mode, ctx):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.filter(email__iexact=key).first()
    if user is None:
        user = User.objects.create_user(email=key, password=None, kind='student')
        user.set_unusable_password()
        for field, value in values.items():
            if value not in ('', None):
                setattr(user, field, value)
        user.save()
        return 'inserted'
    if mode == 'skip':
        return 'skipped'
    changed = []
    for field, value in values.items():
        if field == 'is_active':
            if user.is_active != value:
                user.is_active = value
                changed.append(field)
        elif value not in ('', None) and getattr(user, field) != value:
            setattr(user, field, value)
            changed.append(field)
    if changed:
        user.save(update_fields=changed)
        return 'updated'
    return 'skipped'


def _prepare_subscriber(row, ctx):
    email = _email(row.get('email'))
    values = {}
    for field in ('is_active', 'is_verified', 'notify_announcements',
                  'notify_events', 'notify_prayer_changes'):
        if field in row and _text(row.get(field)):
            values[field] = _bool(row.get(field))
    return email, values


def _save_subscriber(key, values, mode, ctx):
    from communications.models import Subscriber
    sub = Subscriber.objects.filter(email__iexact=key).first()
    if sub is None:
        sub = Subscriber.objects.create(email=key, is_verified=True,
                                        **values)
        return 'inserted'
    if mode == 'skip':
        return 'skipped'
    changed = []
    for field, value in values.items():
        if getattr(sub, field) != value:
            setattr(sub, field, value)
            changed.append(field)
    if changed:
        sub.save(update_fields=changed)
        return 'updated'
    return 'skipped'


def _prepare_event(row, ctx):
    slug = _text(row.get('slug'), 100).lower()
    if not slug:
        raise DataError('A slug is required (letters, numbers and hyphens).')
    title = _text(row.get('title'), 200)
    if not title:
        raise DataError('A title is required.')
    start = _datetime(row.get('start_datetime'))
    end = _datetime(row.get('end_datetime'))
    if not start or not end:
        raise DataError('Start and end date/time are required.')
    if end < start:
        raise DataError('The end time is before the start time.')
    location = _text(row.get('location'), 200)
    if not location:
        raise DataError('A location is required.')
    return slug, {
        'title': title, 'start_datetime': start, 'end_datetime': end,
        'location': location,
        'description': _text(row.get('description')),
        'is_featured': _bool(row.get('is_featured'), False),
        'is_active': _bool(row.get('is_active'), True),
    }


def _save_event(key, values, mode, ctx):
    from events.models import Event
    event = Event.objects.filter(slug=key).first()
    if event is None:
        Event.objects.create(slug=key, send_email=False, **values)
        return 'inserted'
    if mode == 'skip':
        return 'skipped'
    changed = []
    for field, value in values.items():
        if getattr(event, field) != value:
            setattr(event, field, value)
            changed.append(field)
    if changed:
        event.save(update_fields=changed)
        return 'updated'
    return 'skipped'


IMPORTERS = {
    'members': {
        'required': ('email',), 'prepare': _prepare_member,
        'save': _save_member,
    },
    'subscribers': {
        'required': ('email',), 'prepare': _prepare_subscriber,
        'save': _save_subscriber,
    },
    'events': {
        'required': ('slug', 'title', 'start_datetime', 'end_datetime',
                     'location'),
        'prepare': _prepare_event, 'save': _save_event,
    },
}


def import_spec(key):
    dataset = get_dataset(key)
    spec = IMPORTERS.get(key)
    if not spec:
        raise DataError('This dataset can be exported but not imported.')
    return dataset, spec


def _context(key):
    if key == 'members':
        return {'departments': _member_lookup()}
    return {}


# ---------------------------------------------------------------------------
# Import: preview + apply
# ---------------------------------------------------------------------------
def preview_import(uploaded, key):
    dataset, spec = import_spec(key)
    headers, raw_rows = _read_rows(uploaded)
    rows = _canonical_rows(key, headers, raw_rows)
    if not rows:
        raise DataError('The file has headings but no data rows.')
    ctx = _context(key)
    missing = [col for col in spec['required'] if col not in headers]
    if missing:
        raise DataError(
            'Missing required column(s): ' + ', '.join(missing) + '.')

    counts = {'new': 0, 'update': 0, 'error': 0, 'duplicate': 0}
    samples, errors, seen = [], [], set()
    for index, row in enumerate(rows, start=2):
        try:
            key_value, values = spec['prepare'](row, ctx)
        except DataError as exc:
            counts['error'] += 1
            if len(errors) < 20:
                errors.append({'row': index, 'error': str(exc)})
            if len(samples) < 10:
                samples.append({'row': index, 'status': 'error',
                                'message': str(exc), 'values': {}})
            continue
        if key_value in seen:
            counts['duplicate'] += 1
            if len(errors) < 20:
                errors.append({'row': index,
                               'error': 'Duplicate row in this file.'})
            if len(samples) < 10:
                samples.append({'row': index, 'status': 'duplicate',
                                'message': 'Duplicate row in this file.',
                                'values': {}})
            continue
        seen.add(key_value)
        exists = _row_exists(key, key_value)
        status = 'update' if exists else 'new'
        counts[status] += 1
        if len(samples) < 10:
            label_by_key = {c[0]: c[1] for c in dataset['columns']}
            shown = {label_by_key.get(k, k): _json_value(v)
                     for k, v in values.items()}
            key_field = (spec.get('key_field') or spec['required'][0])
            shown[label_by_key.get(key_field, key_field)] = key_value
            samples.append({
                'row': index, 'status': status, 'key': key_value,
                'values': shown,
            })

    return {
        'dataset': key, 'label': dataset['label'],
        'columns': [c[1] for c in dataset['columns']],
        'rows_total': len(rows),
        'counts': counts,
        'samples': samples,
        'errors': errors,
        'mode': 'merge',
    }


def _row_exists(key, key_value):
    if key == 'members':
        from django.contrib.auth import get_user_model
        return get_user_model().objects.filter(email__iexact=key_value).exists()
    if key == 'subscribers':
        from communications.models import Subscriber
        return Subscriber.objects.filter(email__iexact=key_value).exists()
    if key == 'events':
        from events.models import Event
        return Event.objects.filter(slug=key_value).exists()
    return False


def apply_import(uploaded, key, mode='merge'):
    dataset, spec = import_spec(key)
    if mode not in ('merge', 'skip'):
        raise DataError('Choose whether to update existing rows or skip them.')
    headers, raw_rows = _read_rows(uploaded)
    rows = _canonical_rows(key, headers, raw_rows)
    ctx = _context(key)
    result = {'inserted': 0, 'updated': 0, 'skipped': 0, 'failed': 0,
              'errors': [], 'total': len(rows), 'mode': mode}
    seen = set()
    with transaction.atomic():
        for index, row in enumerate(rows, start=2):
            try:
                key_value, values = spec['prepare'](row, ctx)
            except DataError as exc:
                result['failed'] += 1
                if len(result['errors']) < 30:
                    result['errors'].append({'row': index, 'error': str(exc)})
                continue
            if key_value in seen:
                result['skipped'] += 1
                if len(result['errors']) < 30:
                    result['errors'].append(
                        {'row': index, 'error': 'Duplicate row in this file.'})
                continue
            seen.add(key_value)
            try:
                outcome = spec['save'](key_value, values, mode, ctx)
            except Exception as exc:  # noqa: BLE001 - report the row, keep going
                result['failed'] += 1
                if len(result['errors']) < 30:
                    result['errors'].append({'row': index, 'error': str(exc)})
                continue
            result[outcome] = result.get(outcome, 0) + 1
    return result
