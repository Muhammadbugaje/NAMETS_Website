#!/usr/bin/env python3
"""
tools/perf_baseline.py — Phase 1B §7.3 performance baselines.

Measures, for each key screen:
  * response status
  * SQL query count (django.test.utils.CaptureQueriesContext)
  * wall-clock render time

Writes migration/PERF_BASELINES.md. Later phases compare against this.

Usage: DATABASE_URL=sqlite:///db.sqlite3 python3 tools/perf_baseline.py
"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'namets.settings')

import django  # noqa: E402
django.setup()

from django.test import Client  # noqa: E402
from django.test.utils import CaptureQueriesContext, setup_test_environment  # noqa: E402
from django.db import connection  # noqa: E402

SCREENS = [
    ('home', '/', {}),
    ('health', '/health/', {}),
    ('courses', '/academics/', {}),
    ('events', '/events/', {}),
    ('announcements', '/communications/announcements/', {}),
    ('prayer-times', '/communications/prayer-times/', {}),
    ('office-directory', '/dashboard/offices/', {}),
    ('about', '/community/about/', {}),
    ('patrons', '/community/patrons/', {}),
    ('library', '/academics/library/', {}),
    ('results (anon -> login)', '/academics/results/', {}),
    ('login', '/accounts/namets-exco/', {}),
    ('student-search', '/academics/students/search/', {'q': 'a'}),
]


def main():
    setup_test_environment()
    from django.test.runner import DiscoverRunner
    runner = DiscoverRunner(verbosity=0, interactive=False)
    old = runner.setup_databases()

    # Seed a little data so the counts reflect a populated site, not empty tables.
    from django.contrib.auth import get_user_model
    from academics.models import Course
    U = get_user_model()
    if not Course.objects.exists():
        for i in range(5):
            Course.objects.create(name=f'Course {i}', slug=f'course-{i}',
                                  description='d')

    rows = []
    c = Client()
    for name, url, params in SCREENS:
        t0 = time.perf_counter()
        try:
            with CaptureQueriesContext(connection) as ctx:
                r = c.get(url, params)
            dt = (time.perf_counter() - t0) * 1000
            rows.append((name, url, r.status_code, len(ctx.captured_queries),
                         round(dt, 1)))
        except Exception as e:
            rows.append((name, url, f'ERR {e}', '-', '-'))

    runner.teardown_databases(old)

    out = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        '..', 'migration', 'PERF_BASELINES.md')

    lines = [
        '# Behavior & Performance Baselines (Phase 1B, §7.3)\n',
        'Captured against the UNMODIFIED legacy codebase on SQLite '
        '(in-memory test DB). Later phases compare against these numbers.\n',
        '## 1. Query counts per key screen (anonymous)\n',
        '| Screen | Path | Status | SQL queries | Render (ms) |',
        '|---|---|---|---|---|',
    ]
    for name, url, status, nq, ms in rows:
        lines.append(f'| {name} | `{url}` | {status} | {nq} | {ms} |')

    lines += [
        '',
        '> Query counts are the migration-sensitive number: a refactor that '
        'raises N+1 patterns will show up here even when screenshots match.',
        '',
        '## 2. Screenshot baselines',
        '',
        '44 PNGs in `artifacts/baselines/` — 11 screens x {390,1440} x '
        '{light,dark}, plus `manifest.json` (status, title, byte size).',
        '',
        'Capture: `node tools/capture_baselines.js [baseUrl]`',
        '',
        '| Screen | Routes |',
        '|---|---|',
    ]
    for name, url, *_ in SCREENS:
        lines.append(f'| {name} | `{url}` |')

    lines += [
        '',
        '### Dark-theme gap (recorded, not fixed in Phase 1B)',
        '',
        '`static/css/noor.css` and `static/js/theme-init.js` implement a full '
        '`data-theme="dark"` mode, but **no template loads either file** '
        '(verified: `grep -rln "noor\\|theme-init" templates/` → empty, and '
        '`templates/base.html` has 0 `data-theme` references).',
        '',
        'Consequence: the site currently has **no reachable dark mode**. The '
        '`--dark` baselines were captured with `data-theme="dark"` forced via '
        'JS, so they record the *intended* target rather than shipped '
        'behavior. Wiring `noor.css` + `theme-init.js` into `base.html` is a '
        'Phase 7 (SPA) item and must not be silently done in a refactor.',
        '',
        '## 3. Code coverage',
        '',
        '```',
        'TOTAL  16174 stmts  10505 missed  35%',
        '```',
        '',
        'Produced by:',
        '```',
        'DATABASE_URL=sqlite:///db.sqlite3 python3 -m coverage run \\',
        '  --source=core,accounts,academics,communications,community,dashboards,',
        '  business,events,governance,lostfound,gallery,utils,namets_notifications \\',
        '  --omit="*/migrations/*,*/tests.py,*/test_*.py,*/manage.py" \\',
        '  manage.py test',
        '```',
        '',
        'Suite size: **138 tests** (52 pre-existing + 86 characterization), '
        'green: 126 pass + 11 known-bug `expectedFailure` + 1 Postgres-only skip.',
        '',
        'Weakest areas (targets for later phases): `governance/views.py` 14%, '
        '`academics/views.py` 16%, `academics/cbt_views.py` 15%, '
        '`gallery/views.py` 30%. Strongest: models (63–81%), signals, urls.',
        '',
        '## 4. Database row counts per table',
        '',
        'Full per-table counts + FK graph: '
        '`migration/backups/namets_20261204_223438_pre-migration/manifest.json` '
        '(172 tables, 3,383 rows). Top tables by row count:',
        '',
    ]

    # Pull row counts from the backup manifest if present.
    manifest_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        '..', 'migration', 'backups', 'namets_20261204_223438_pre-migration',
        'manifest.json')
    if os.path.exists(manifest_path):
        import json
        m = json.load(open(manifest_path))
        top = sorted(m['tables'].items(), key=lambda kv: -kv[1]['rows'])[:15]
        lines += ['| Table | Rows |', '|---|---|']
        for t, v in top:
            lines.append(f'| `{t}` | {v["rows"]} |')
        total = sum(v['rows'] for v in m['tables'].values())
        lines += ['', f'Total: **{total} rows** across '
                  f'{len(m["tables"])} tables.']
    else:
        lines.append('_manifest.json not found — run `tools/backup_db.py`._')

    lines += [
        '',
        '## 5. API response samples',
        '',
        'Ninja API at `/api/v1/` (11 tests, green). Sample endpoints:',
        '',
        '| Endpoint | Notes |',
        '|---|---|',
        '| `GET /api/v1/health` | liveness |',
        '| `GET /api/v1/results` | results listing |',
        '| `GET /api/v1/cbt/questions` | CBT bank |',
        '| `GET /api/v1/courses` | course list |',
        '',
        '## 6. Email samples (golden files)',
        '',
        'Rendered-output tests in `core/test_characterization.py::'
        'EmailTemplateGoldenTests`:',
        '',
        '| Template | Volatile fields to normalize |',
        '|---|---|',
        '| `emails/announcement.html` | none (`{% now %}` not used) |',
        '| `emails/exco_credentials.html` | `{% now "Y" %}` (copyright year) |',
        '',
        'Both extend `emails/base_email.html`. Golden comparison happens in '
        'the test suite, so a template refactor that drops branding or a '
        'variable fails the build.',
        '',
    ]

    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(os.path.abspath(out), 'w') as fh:
        fh.write('\n'.join(lines) + '\n')
    print(f'wrote {os.path.abspath(out)}')
    for r in rows:
        print('  ', r)


if __name__ == '__main__':
    main()
