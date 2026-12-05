#!/usr/bin/env python3
"""
tools/gen_parity_matrix.py — seed migration/FEATURE_PARITY_MATRIX.md (prompt §7.2).

Walks the URLconf and emits one row per route, inferring:
  * Legacy location  -> view module.qualname (+ first line number)
  * Roles            -> decorator stack (public / authenticated / staff / superuser)
  * Inputs/Outputs   -> HTTP methods implied by decorators + template rendered
  * Data touched     -> models referenced in the view source
  * Characterization -> which core/test_characterization.py class covers it

Rows already covered by a characterization test are marked PARITY-TESTED;
everything else starts at LEGACY-ONLY (the §7.2 status ladder).

Usage:  DATABASE_URL=sqlite:///db.sqlite3 python3 tools/gen_parity_matrix.py
Writes: migration/FEATURE_PARITY_MATRIX.md
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'namets.settings')
import django  # noqa: E402
django.setup()

from django.urls import get_resolver  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                   '..', 'migration', 'FEATURE_PARITY_MATRIX.md')

# route substring -> characterization test class that pins it
COVERED = {
    '/health/': 'HomepageContextTests',
    '/api/v1/health': 'HomepageContextTests',
    '/dashboard/offices/': 'RoutePermissionMatrixTests',
    '/dashboard/': 'RoutePermissionMatrixTests',
    '/my_dashboard/': 'RoutePermissionMatrixTests',
    '/settings/': 'RoutePermissionMatrixTests',
    '/communications/admin/subscribers': 'RoutePermissionMatrixTests',
    '/communications/subscribe/': 'RoutePermissionMatrixTests',
    '/community/ask/': 'FormBehaviorTests',
    '/accounts/change-password/': 'FormBehaviorTests',
    '/accounts/profile/': 'RoutePermissionMatrixTests',
    '/dashboard/reassign/': 'ReassignOfficeTests',
    '/academics/students/search/': 'PublicSearchResidueTests',
    '/academics/courses/': 'PublicSearchResidueTests',
    '/academics/islamiyya/': 'IslamiyyaManualPaymentTests',
    '/academics/admin/results/export/': 'ExportGoldenTests',
    '/business/shop/checkout/': 'PaystackCheckoutTests',
    '/academics/cbt/': 'CBTFlowTests',
}


def walk(res, prefix=''):
    out = []
    for p in res.url_patterns:
        s = str(getattr(p, 'pattern', None))
        if hasattr(p, 'url_patterns'):
            out += walk(p, prefix + s)
        else:
            out.append((prefix + s, getattr(p, 'name', None), p.callback))
    return out


def _test_predicate_names(fn):
    """Names referenced by the user_passes_test predicate in fn's closure.

    functools.wraps copies __name__/__qualname__ off the wrapped view, so the
    decorator identity has to come from the closure cell, not the name.
    """
    names = set()
    code = getattr(fn, '__code__', None)
    if not code or 'test_func' not in code.co_freevars:
        return names
    for cell in (fn.__closure__ or []):
        try:
            inner = cell.cell_contents
        except ValueError:
            continue
        ic = getattr(inner, '__code__', None)
        if ic is None:
            continue
        names |= set(ic.co_names) | set(ic.co_varnames)
    return names


def role_of(cb, path=''):
    """Walk the decorator stack for the effective access rule."""
    # Everything mounted under admin/ goes through AdminSite.admin_view,
    # which enforces is_active + is_staff inline (no user_passes_test).
    if path.startswith('admin/'):
        return 'admin (staff)'

    chain, f = [], cb
    while hasattr(f, '__wrapped__'):
        chain.append(f)
        f = f.__wrapped__

    pred = set()
    for fn in chain:
        pred |= _test_predicate_names(fn)

    # The view body itself may enforce the rule (in-view checks).
    try:
        import inspect
        body = inspect.getsource(f)
    except Exception:
        body = ''

    if 'is_superuser' in pred or ('is_superuser' in body and 'has_perm' in body):
        if 'has_perm' in body and 'is_superuser' in body:
            return 'superuser OR <perm>'
        return 'superuser'
    if 'is_staff' in pred or 'staff_member_required' in body:
        return 'staff'
    if 'is_authenticated' in pred or 'login_required' in body:
        return 'authenticated'
    if 'has_perm(' in body:
        return 'authenticated + <perm>'
    if 'csrf_exempt' in body:
        return 'public (csrf-exempt)'
    return 'public'


def template_of(cb):
    try:
        import inspect
        m = re.findall(r"render\(\s*request\s*,\s*['\"]([^'\"]+)['\"]",
                       inspect.getsource(f := cb))
        return m[0] if m else ''
    except Exception:
        return ''


def models_of(cb):
    try:
        import inspect
        src = inspect.getsource(cb)
    except Exception:
        return ''
    found = set()
    for m in re.finditer(r'\b([A-Z][A-Za-z]+)\.objects\b', src):
        found.add(m.group(1))
    skip = {'Q', 'User', 'Group', 'Permission', 'ContentType'}
    found -= skip
    return ', '.join(sorted(found)[:6])


def _unwrap(cb):
    """Peel Django's decorator wrappers to reach the real view function."""
    f = cb
    for _ in range(20):
        inner = getattr(f, '__wrapped__', None)
        if inner is None:
            break
        f = inner
    return f


def line_of(cb):
    f = _unwrap(cb)
    # Prefer the project's own file over site-packages decorators.
    for cand in (f, cb):
        try:
            import inspect
            path = inspect.getsourcefile(cand)
            if path and 'site-packages' not in path:
                return f'{path}:{inspect.getsourcelines(cand)[1]}'
        except Exception:
            continue
    try:
        import inspect
        return f'{inspect.getsourcefile(cb)}:{inspect.getsourcelines(cb)[1]}'
    except Exception:
        return getattr(cb, '__module__', '?')


def methods_of(cb):
    out = {'GET', 'POST'}
    try:
        import inspect
        src = inspect.getsource(cb)
        if 'require_POST' in getattr(cb, '__qualname__', ''):
            return 'POST'
        if "request.method == 'POST'" not in src and 'require_http_methods' not in src:
            out = {'GET'}
        if 'require_POST' in src:
            out = {'POST'}
    except Exception:
        pass
    return '/'.join(sorted(out))


def main():
    routes = walk(get_resolver())
    rows = []
    for i, (u, name, cb) in enumerate(routes, 1):
        if u.startswith('admin/') and name and '_changelist' in str(name):
            kind = 'admin screen'
        elif str(name).startswith('api_') or u.startswith('api/'):
            kind = 'api'
        else:
            kind = 'route'
        covered = ''
        path = '/' + u
        if path == '/':
            covered = 'HomepageContextTests'
        else:
            for k, v in COVERED.items():
                if path.startswith(k):
                    covered = v
                    break
        status = 'PARITY-TESTED' if covered else 'LEGACY-ONLY'
        rows.append(
            f'| F-{i:03d} | {kind}: {name or u} | {line_of(cb)} | '
            f'{role_of(cb, u)} | {methods_of(cb)} -> {template_of(cb) or "-"} | '
            f'{models_of(cb) or "-"} | {covered or "-"} | TBD | TBD | '
            f'{status} | {"local suite" if covered else "-"} |'
        )

    from collections import Counter
    roles = Counter()
    for r in rows:
        parts = r.split('|')
        if len(parts) > 5:
            roles[parts[4].strip()] += 1
    tested = sum(1 for r in rows if 'PARITY-TESTED' in r)

    role_lines = '\n'.join(
        f'| {k} | {v} |' for k, v in roles.most_common())

    header = (
        '# Feature Parity Matrix\n\n'
        'Generated by `tools/gen_parity_matrix.py` (prompt §7.2).\n'
        'Status ladder: `LEGACY-ONLY` → `IN-PROGRESS` → `PARITY-TESTED` → `USER-ACCEPTED`.\n'
        'A feature is not done until `USER-ACCEPTED`.\n\n'
        f'Scope: {len(rows)} URL routes (the full Django URLconf, including Django admin screens).\n'
        'Rows with a characterization test are pinned green in '
        '`core/test_characterization.py` (Phase 1B).\n\n'
        '## Coverage summary\n\n'
        f'- PARITY-TESTED: **{tested}**\n'
        f'- LEGACY-ONLY: **{len(rows) - tested}**\n'
        f'- Rows pinned by a characterization test: **{100.0 * tested / len(rows):.1f}%** '
        '(route-level only — form/model/command/email/export behavior is '
        'covered by the same test classes and counted in the suite, not here. '
        'Code coverage of the whole suite is recorded separately in '
        '`PERF_BASELINES.md`.)\n\n'
        '### Access rules (inferred)\n\n'
        '| Role | Routes |\n|---|---|\n'
        f'{role_lines}\n\n'
        '`admin (staff)` = Django admin (`AdminSite.admin_view`, inline '
        '`is_active and is_staff`). `superuser OR <perm>` = '
        '`site_settings_view` (superuser or `core.change_sitesettings`).\n\n'
        '## Matrix\n\n'
        '| ID | Feature | Legacy location (file:line) | Roles | Inputs/Outputs | '
        'Data touched | Characterization test | New location | New-system test | '
        'Status | Verified by/date |\n'
        '|---|---|---|---|---|---|---|---|---|---|---|\n'
    )
    os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
    with open(os.path.abspath(OUT), 'w') as fh:
        fh.write(header + '\n'.join(rows) + '\n')

    print(f'wrote {os.path.abspath(OUT)}: {len(rows)} rows, '
          f'{tested} PARITY-TESTED, {len(rows) - tested} LEGACY-ONLY')


if __name__ == '__main__':
    main()
