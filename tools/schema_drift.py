#!/usr/bin/env python3
"""Schema drift check: live Aiven (read-only) vs what current migrations build.

Phase 1B discovery tool. Builds the repo's schema into a throwaway local
pgserver cluster, then diffs tables/columns/types between live and migrated.
Never writes to the live DB (read-only session).

Usage:
  python3 tools/schema_drift.py
"""
import os
import subprocess
import sys
import tempfile

import pgserver
import psycopg2

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def columns(cur, like=None):
    cur.execute("""SELECT table_name, column_name, data_type, is_nullable
                   FROM information_schema.columns
                   WHERE table_schema='public'
                   ORDER BY table_name, ordinal_position""")
    out = {}
    for t, c, dt, nul in cur.fetchall():
        out.setdefault(t, {})[c] = (dt, nul)
    return out


def tables_of(cur):
    cur.execute("""SELECT c.relname FROM pg_class c
                   JOIN pg_namespace n ON n.oid=c.relnamespace
                   WHERE n.nspname='public' AND c.relkind='r'
                   ORDER BY c.relname""")
    return [r[0] for r in cur.fetchall()]


def main():
    live_url = (os.environ.get("DATABASE_URL") or "").strip()
    if not live_url:
        sys.exit("FATAL: DATABASE_URL empty")
    if "localhost" in live_url or "127.0.0.1" in live_url:
        sys.exit("FATAL: this tool compares the LIVE db — refusing localhost")

    datadir = tempfile.mkdtemp(prefix="namets_drift_")
    srv = pgserver.get_server(datadir)
    scratch_url = srv.get_uri()
    try:
        env = dict(os.environ, DATABASE_URL=scratch_url)
        print("building repo schema in scratch cluster ...")
        subprocess.run([sys.executable, "manage.py", "migrate", "--noinput"],
                       env=env, cwd=REPO, check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        live = psycopg2.connect(live_url)
        live.set_session(readonly=True, autocommit=True)
        lc = live.cursor()
        scratch = psycopg2.connect(scratch_url)
        scratch.set_session(readonly=True, autocommit=True)
        sc = scratch.cursor()

        lt, st = set(tables_of(lc)), set(tables_of(sc))
        lc_cols, sc_cols = columns(lc), columns(sc)

        only_live = sorted(lt - st)
        only_migrated = sorted(st - lt)
        col_drift = {}
        for t in sorted(lt & st):
            a, b = lc_cols.get(t, {}), sc_cols.get(t, {})
            missing = sorted(set(a) - set(b))      # live has, migrations don't
            extra = sorted(set(b) - set(a))        # migrations have, live doesn't
            typediff = sorted(c for c in set(a) & set(b) if a[c][0] != b[c][0])
            if missing or extra or typediff:
                col_drift[t] = {"live_only": missing, "migrated_only": extra,
                                "type_mismatch": {
                                    c: {"live": a[c][0], "migrated": b[c][0]}
                                    for c in typediff}}

        print("\n=== SCHEMA DRIFT: live Aiven vs current migrations ===")
        print("tables: live=%d migrated=%d" % (len(lt), len(st)))
        print("\n-- tables only in LIVE (dropped from repo? data-bearing?) --")
        for t in only_live:
            lc.execute('SELECT COUNT(*) FROM "%s"' % t)
            print("   %-45s rows=%d" % (t, lc.fetchone()[0]))
        print("\n-- tables only in MIGRATIONS (never applied live?) --")
        for t in only_migrated:
            print("   %s" % t)
        print("\n-- column drift on shared tables --")
        if not col_drift:
            print("   none")
        for t, d in col_drift.items():
            print("   %s" % t)
            if d["live_only"]:
                print("      live-only cols : %s" % ", ".join(d["live_only"]))
            if d["migrated_only"]:
                print("      migrated-only  : %s" % ", ".join(d["migrated_only"]))
            if d["type_mismatch"]:
                for c, v in d["type_mismatch"].items():
                    print("      type %s: live=%s migrated=%s"
                          % (c, v["live"], v["migrated"]))

        drift_count = len(only_live) + len(only_migrated) + len(col_drift)
        print("\nRESULT: %d drifted items" % drift_count)
        return 0 if drift_count == 0 else 2
    finally:
        try:
            srv.cleanup()
        except Exception:
            pass


if __name__ == "__main__":
    sys.exit(main())
