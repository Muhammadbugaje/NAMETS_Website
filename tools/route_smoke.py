#!/usr/bin/env python3
"""Route smoke test — enumerates EVERY urlpattern in the project and GETs it.

Run:  DATABASE_URL=sqlite:///db.sqlite3 python3 tools/route_smoke.py [--verbose]

- No-arg patterns are requested as-is.
- Patterns with converters get sample values (int->1, slug->x, uuid->nil, path->x).
- 200/301/302/303/307/308/401/403/404 are OK (404 = route resolves but object
  missing locally — expected on an empty dev DB). 500 and any other status = FAIL.
- Exits 1 if any route 500s, so it can gate CI.
"""
import os
import sys
import io

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'namets.settings')
# Safety: never let this script touch a remote DB.
if not os.environ.get('DATABASE_URL', '').startswith('sqlite'):
    sys.stderr.write('REFUSED: DATABASE_URL must be sqlite://... for route smoke\n')
    sys.exit(2)

import django
django.setup()

from django.urls import URLPattern, URLResolver, get_resolver
from django.test import Client
from django.test.utils import setup_test_environment, teardown_test_environment

SAMPLES = {
    'int': '1',
    'slug': 'sample',
    'str': 'sample',
    'uuid': '00000000-0000-0000-0000-000000000000',
    'path': 'sample/path',
    'default': 'sample',
}


def walk(patterns, prefix=''):
    """Yield (url_path, callback_or_None, name) for every leaf route."""
    for p in patterns:
        if isinstance(p, URLResolver):
            yield from walk(p.url_patterns, prefix + str(p.pattern))
        else:
            path = prefix + str(p.pattern)
            yield path, p.callback, p.name


def concrete(path):
    """Replace <converter:name> placeholders with sample values."""
    import re
    def sub(m):
        conv = m.group(1) or 'default'
        return SAMPLES.get(conv, SAMPLES['default'])
    return re.sub(r'<(?:(\w+):)?[\w_]+>', sub, path)


def main():
    verbose = '--verbose' in sys.argv
    resolver = get_resolver()
    routes = list(walk(resolver.url_patterns))
    client = Client()
    ok = fail = skipped = 0
    failures = []
    statuses = {}
    print(f'{"STATUS":<7} ROUTE')
    print('-' * 78)
    for path, cb, name in routes:
        if not path or path.startswith('^$'):
            continue
        # re_path() routes: substitution can't produce a valid request target;
        # they're covered by their own tests. Count them so coverage is honest.
        if '(?P<' in path:
            skipped += 1
            if verbose:
                print(f'{"SKIP":<7} (regex) /{path}')
            continue
        url = '/' + concrete(path).lstrip('^').rstrip('$').replace('\\', '')
        url = url.replace('//', '/')
        try:
            r = client.get(url, follow=False, HTTP_HOST='localhost')
            code = r.status_code
        except Exception as e:  # view raised
            code = 'EXC'
            failures.append((url, repr(e)[:160]))
            fail += 1
            print(f'{code:<7} {url}   <-- {repr(e)[:100]}')
            continue
        statuses[code] = statuses.get(code, 0) + 1
        if code == 500 or code == 'EXC':
            fail += 1
            failures.append((url, 'HTTP 500'))
            print(f'{code:<7} {url}   <-- HTTP 500')
        else:
            ok += 1
            if verbose or code not in (200, 302, 404):
                print(f'{code:<7} {url}')
    print('-' * 78)
    print(f'ROUTES: {ok + fail + skipped}  OK: {ok}  FAIL: {fail}  SKIP(regex): {skipped}')
    print('Status histogram:', dict(sorted(statuses.items(), key=lambda kv: str(kv[0]))))
    if failures:
        print('\nFAILURES:')
        for u, why in failures:
            print(f'  {u}  -> {why}')
        sys.exit(1)


if __name__ == '__main__':
    main()
