#!/usr/bin/env python3
"""
tools/pg_write_spike.py — A-003 re-run on Postgres (Phase 2 go/no-go input).

The Phase 1A spike measured HTTP writers against a SQLite dev stack and saw
43x500 "database is locked" errors. This tool measures the same question
directly at the database layer: N concurrent Django-ORM writers against a
throwaway LOCAL Postgres cluster (pgserver), which is what Supabase/Neon will
run in production.

Safety:
  * By default it starts its own throwaway cluster in a temp dir and stops it.
  * `--database-url` is refused for non-local hosts unless
    `--i-understand-this-is-not-production` is passed, because it WRITES.

Usage:
  python3 tools/pg_write_spike.py --count 200 --concurrency 100
  python3 tools/pg_write_spike.py --count 20 --concurrency 5 --smoke
"""
import argparse
import json
import os
import statistics
import sys
import tempfile
import threading
import time
from urllib.parse import urlparse

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'namets.settings')

import pgserver  # noqa: E402


def is_local(url):
    host = (urlparse(url).hostname or '').lower()
    return host in ('', 'localhost', '127.0.0.1', '::1')


def run_migrate(url):
    env = dict(os.environ, DATABASE_URL=url)
    import subprocess
    r = subprocess.run([sys.executable, 'manage.py', 'migrate', '--noinput'],
                       env=env, cwd=os.path.dirname(os.path.dirname(
                           os.path.abspath(__file__))),
                       capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit('FATAL: migrate failed\n' + r.stdout[-2000:] + r.stderr[-2000:])
    return r


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--count', type=int, default=200,
                    help='total writes')
    ap.add_argument('--concurrency', type=int, default=100,
                    help='parallel writer threads')
    ap.add_argument('--prefix', default='pgspike')
    ap.add_argument('--out', default='artifacts/pg_write_spike.json')
    ap.add_argument('--database-url', default='')
    ap.add_argument('--i-understand-this-is-not-production', action='store_true')
    ap.add_argument('--smoke', action='store_true')
    args = ap.parse_args()

    if args.smoke:
        args.count, args.concurrency = 10, 5

    srv = None
    if args.database_url:
        url = args.database_url
        if not is_local(url) and not args.i_understand_this_is_not_production:
            sys.exit('FATAL: refusing to write to non-local DB; pass '
                     '--i-understand-this-is-not-production if intentional')
    else:
        datadir = tempfile.mkdtemp(prefix='namets_pgspike_')
        print('scratch cluster:', datadir)
        srv = pgserver.get_server(datadir)
        url = srv.get_uri()

    os.environ['DATABASE_URL'] = url
    run_migrate(url)

    import django
    django.setup()
    from django.db import connections
    from communications.models import Subscriber

    results = []
    latencies = []
    lock = threading.Lock()
    barrier = threading.Barrier(args.concurrency)
    per_thread = args.count // args.concurrency
    extra = args.count % args.concurrency

    def worker(tid, n):
        from django.db import connections as conns
        local = []
        status = 'ok'
        err = ''
        try:
            barrier.wait(timeout=60)  # start all writers together
            for j in range(n):
                t0 = time.perf_counter()
                Subscriber.objects.create(
                    email=f'{args.prefix}-{tid}-{j}@load.test')
                local.append((time.perf_counter() - t0) * 1000)
        except Exception as e:  # noqa: BLE001
            status = 'fail'
            err = f'{type(e).__name__}: {str(e)[:200]}'
        finally:
            conns.close_all()
        with lock:
            results.append((status, err))
            latencies.extend(local)

    t0 = time.perf_counter()
    threads = [threading.Thread(target=worker,
                               args=(i, per_thread + (1 if i < extra else 0)))
               for i in range(args.concurrency)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    wall = time.perf_counter() - t0

    ok = sum(1 for s, _ in results if s == 'ok')
    fails = [e for s, e in results if s == 'fail']
    lat = sorted(latencies)

    def pct(p):
        if not lat:
            return None
        return round(lat[min(len(lat) - 1, int(len(lat) * p))], 1)

    summary = {
        'database': 'postgres (local pgserver)' if srv else 'postgres (given url)',
        'count': args.count,
        'concurrency': args.concurrency,
        'writer_threads_ok': ok,
        'writer_threads_failed': len(fails),
        'writes_completed': len(lat),
        'errors': fails[:5],
        'p50_ms': pct(0.50),
        'p95_ms': pct(0.95),
        'p99_ms': pct(0.99),
        'wall_seconds': round(wall, 2),
        'writes_per_second': round(len(lat) / wall, 1) if wall else None,
    }
    out = os.path.join(os.path.dirname(os.path.dirname(
        os.path.abspath(__file__))), args.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w') as fh:
        json.dump(summary, fh, indent=2)

    print(json.dumps(summary, indent=2))
    if srv:
        srv.cleanup()

    if fails:
        sys.exit(1)


if __name__ == '__main__':
    main()
