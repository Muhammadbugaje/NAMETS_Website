"""DataHub — full-archive ZIP export/import for the Exco panel (superadmin).

Modelled on EE Hub's datahub: pick categories, download a ZIP archive
(manifest + one JSON file per table); import previews every row as
new / update / unchanged / conflict (matched by natural key or PK),
then applies the merge in one transaction. Media files are NOT included.

Passwords are never exported (accounts.User rows carry an unusable
password placeholder on import).
"""
import io
import json
import zipfile
from datetime import date, datetime, timezone as dt_timezone
from decimal import Decimal
from uuid import UUID

from django.apps import apps
from django.db import transaction

FORMAT = 'namets-archive'
VERSION = 1
MAX_ZIP_BYTES = 50 * 1024 * 1024
MAX_UNCOMPRESSED = 100 * 1024 * 1024
MAX_MEMBERS = 200

# (category key, label, icon, [(model label, natural-key fields, exclude fields)])
CATEGORIES = [
    ('members', 'Members & accounts', 'fas fa-users', [
        ('accounts.User', ['email'], ['password']),
    ]),
    ('subscribers', 'Newsletter subscribers', 'fas fa-envelope', [
        ('communications.Subscriber', ['email'], []),
    ]),
    ('announcements', 'Announcements, articles & magazines', 'fas fa-bullhorn', [
        ('communications.Announcement', ['slug'], []),
        ('communications.Article', ['slug'], []),
        ('communications.MagazineIssue', ['slug'], []),
    ]),
    ('events', 'Events', 'fas fa-calendar-alt', [
        ('events.EventCategory', ['slug'], []),
        ('events.Event', ['slug'], []),
    ]),
    ('courses', 'Courses & exams', 'fas fa-graduation-cap', [
        ('academics.Course', ['slug'], []),
        ('academics.CBTCourse', ['slug'], []),
        ('academics.Evaluation', ['title', 'date', 'course'], []),
    ]),
    ('results', 'Exam results', 'fas fa-file-alt', [
        ('academics.Result', ['registration_number', 'evaluation'], []),
    ]),
    ('cbt', 'CBT attempts', 'fas fa-brain', [
        ('academics.CBTAttempt', [], []),
    ]),
    ('shop', 'Shop items & orders', 'fas fa-shopping-bag', [
        ('business.ShopItem', ['name'], []),
        ('business.ShopOrder', [], []),
    ]),
    ('applications', 'Applications & registrations', 'fas fa-clipboard-list', [
        ('community.TutorApplication', ['email'], []),
        ('community.MembershipApplication', ['email'], []),
        ('academics.IslamiyyaRegistration', ['application_id'], []),
    ]),
    ('people', 'Patrons, executives & developers', 'fas fa-id-card', [
        ('community.Patron', ['name'], []),
        ('community.Executive', ['name'], []),
        ('community.Developer', ['name'], []),
    ]),
]

CATEGORY_MAP = {key: (label, tables) for key, label, _icon, tables in CATEGORIES}
TABLE_MAP = {}
for _key, _label, _icon, _tables in CATEGORIES:
    for _model, _natural, _exclude in _tables:
        TABLE_MAP[_model] = (_natural, _exclude)


def category_counts():
    """[(key, label, icon, total_rows)] for the picker UI."""
    out = []
    for key, label, icon, tables in CATEGORIES:
        total = 0
        for model_label, _n, _e in tables:
            try:
                total += apps.get_model(*model_label.split('.')).objects.count()
            except Exception:
                pass
        out.append((key, label, icon, total))
    return out


def _jsonable(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, bytes):
        return None
    if type(value).__name__.endswith('FieldFile'):
        return getattr(value, 'name', None) or None
    return value


def serialize_row(obj, exclude=()):
    from django.forms.models import model_to_dict
    row = model_to_dict(obj)
    for field in exclude:
        row.pop(field, None)
    return {k: _jsonable(v) for k, v in row.items()}


def _auto_fields(model):
    return {f.name for f in model._meta.fields
            if getattr(f, 'auto_now', False) or getattr(f, 'auto_now_add', False)}


def export_zip(keys):
    """Build the archive ZIP for the given category keys. Returns bytes."""
    keys = [k for k in keys if k in CATEGORY_MAP]
    if not keys:
        raise ValueError('No categories selected.')
    manifest = {
        'format': FORMAT,
        'version': VERSION,
        'created_at': datetime.now(dt_timezone.utc).isoformat(),
        'categories': list(keys),
        'tables': {},
    }
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        for key in keys:
            _label, tables = CATEGORY_MAP[key]
            for model_label, natural, exclude in tables:
                model = apps.get_model(*model_label.split('.'))
                rows = [serialize_row(o, exclude) for o in model.objects.all()]
                fname = model_label.replace('.', '__') + '.json'
                zf.writestr(fname, json.dumps(rows, ensure_ascii=False))
                manifest['tables'][model_label] = {
                    'file': fname, 'count': len(rows), 'natural': list(natural),
                }
        zf.writestr('manifest.json', json.dumps(manifest, indent=1, ensure_ascii=False))
    return buffer.getvalue()


def read_archive(data: bytes):
    """Parse + validate an archive. Returns (manifest, {label: rows}). Raises ValueError."""
    if len(data) > MAX_ZIP_BYTES:
        raise ValueError('Archive is larger than 50 MB.')
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise ValueError('That file is not a valid ZIP archive.')
    names = zf.namelist()
    if 'manifest.json' not in names:
        raise ValueError('manifest.json is missing — this is not a NAMETS DataHub archive.')
    if len(names) > MAX_MEMBERS:
        raise ValueError('Archive contains too many files.')
    if sum(i.file_size for i in zf.infolist()) > MAX_UNCOMPRESSED:
        raise ValueError('Archive expands beyond the 100 MB safety limit.')
    manifest = json.loads(zf.read('manifest.json'))
    if manifest.get('format') != FORMAT or manifest.get('version') != VERSION:
        raise ValueError('Unsupported archive format or version.')
    data_map = {}
    for label, meta in manifest.get('tables', {}).items():
        fname = meta.get('file', '')
        if fname not in names:
            raise ValueError(f'Missing table file for {label}.')
        rows = json.loads(zf.read(fname))
        if not isinstance(rows, list):
            raise ValueError(f'Table file for {label} is not a list of rows.')
        data_map[label] = rows
    return manifest, data_map


def _model(label):
    return apps.get_model(*label.split('.'))


def _natural_match(model, row, natural):
    if not natural:
        return None
    criteria = {}
    for f in natural:
        if row.get(f) in (None, ''):
            return None
        criteria[f] = row[f]
    try:
        return model.objects.filter(**criteria).first()
    except Exception:
        return None


def _serialize_current(obj, row_keys, exclude=()):
    current = serialize_row(obj, exclude)
    return {k: current.get(k) for k in row_keys}


def classify(manifest, data_map):
    """Bucket every row: new / update / unchanged / conflict."""
    result = {}
    for label, rows in data_map.items():
        model = _model(label)
        natural, exclude = TABLE_MAP.get(label, ([], []))
        buckets = {'new': 0, 'update': 0, 'unchanged': 0, 'conflict': 0, 'samples': {}}
        for row in rows:
            by_nat = _natural_match(model, row, natural)
            by_pk = model.objects.filter(pk=row.get('id')).first() if row.get('id') else None
            if by_nat and by_pk and by_nat.pk != by_pk.pk:
                bucket = 'conflict'
            elif by_nat:
                cur = _serialize_current(by_nat, row.keys(), exclude)
                changed = any(str(cur.get(k)) != str(row.get(k))
                              for k in row if k not in ('id',) + tuple(exclude))
                bucket = 'update' if changed else 'unchanged'
            elif by_pk:
                cur = _serialize_current(by_pk, row.keys(), exclude)
                same = all(str(cur.get(k)) == str(row.get(k))
                           for k in row if k not in ('id',) + tuple(exclude))
                bucket = 'unchanged' if same else 'conflict'
            else:
                bucket = 'new'
            buckets[bucket] += 1
            if bucket in ('new', 'update', 'conflict') and len(buckets['samples'].get(bucket, [])) < 3:
                summary = {f: row.get(f) for f in (natural or ['id']) if row.get(f) not in (None, '')}
                buckets['samples'].setdefault(bucket, []).append(summary or {'id': row.get('id')})
        result[label] = buckets
    return result


def _apply_row(model, row, natural, exclude):
    """Returns 'created' | 'updated' | 'skipped'."""
    auto = _auto_fields(model)
    fields = {k: v for k, v in row.items()
              if k not in ('id',) and k not in exclude and k not in auto}
    # M2M lists are handled after save; keep them aside.
    m2m = {}
    concrete = {}
    for f in model._meta.fields:
        if f.name in fields:
            concrete[f.name] = fields[f.name]
    for f in model._meta.many_to_many:
        if f.name in fields and isinstance(fields[f.name], list):
            m2m[f.name] = fields[f.name]

    by_nat = _natural_match(model, row, natural)
    if by_nat:
        cur = _serialize_current(by_nat, row.keys(), exclude)
        if all(str(cur.get(k)) == str(row.get(k)) for k in row if k not in ('id',) + tuple(exclude)):
            return 'skipped'
        for k, v in concrete.items():
            setattr(by_nat, k, v)
        by_nat.save()
        obj, outcome = by_nat, 'updated'
    else:
        kwargs = dict(concrete)
        if row.get('id') and not model.objects.filter(pk=row['id']).exists():
            kwargs['id'] = row['id']
        obj = model.objects.create(**kwargs)
        outcome = 'created'
    for name, pks in m2m.items():
        try:
            getattr(obj, name).set(pks)
        except Exception:
            pass
    return outcome


def apply_import(manifest, data_map):
    """Merge-apply an archive in one transaction. Returns per-table counts."""
    counts = {}
    with transaction.atomic():
        for label, rows in data_map.items():
            model = _model(label)
            natural, exclude = TABLE_MAP.get(label, ([], []))
            tally = {'created': 0, 'updated': 0, 'skipped': 0}
            for row in rows:
                # Re-classify conflicts at apply time (state may have moved).
                by_nat = _natural_match(model, row, natural)
                by_pk = model.objects.filter(pk=row.get('id')).first() if row.get('id') else None
                if by_nat and by_pk and by_nat.pk != by_pk.pk:
                    tally['skipped'] += 1
                    continue
                if by_pk and not by_nat:
                    cur = _serialize_current(by_pk, row.keys(), exclude)
                    if any(str(cur.get(k)) != str(row.get(k)) for k in row if k not in ('id',) + tuple(exclude)):
                        tally['skipped'] += 1
                        continue
                tally[_apply_row(model, row, natural, exclude)] += 1
            counts[label] = tally
    return counts
