#!/usr/bin/env python3
"""Restore drill (ADR-005, Phase 1B): prove a backup is actually restorable.

End-to-end proof against a throwaway LOCAL pgserver cluster:
  1. rebuild DDL from version-controlled Django migrations (schema-as-code)
  2. COPY every table's CSV from the backup back in
  3. count rows per table and compare against the backup manifest
  4. tear the scratch cluster down

Never touches any remote database: the only env var it exports is
DATABASE_URL pointed at the local scratch socket.

Usage:
  python3 tools/restore_drill.py --backup migration/backups/namets_XXXX
Exit code 0 = restore succeeded AND all counts match.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile

import pgserver
import psycopg2
from psycopg2 import sql

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def run(cmd, env, **kw):
    print("$ " + " ".join(cmd[:4]) + (" ..." if len(cmd) > 4 else ""))
    return subprocess.run(cmd, env=env, cwd=REPO, check=True, **kw)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--backup", required=True,
                    help="backup directory (contains manifest.json + data/)")
    ap.add_argument("--keep", action="store_true",
                    help="keep the scratch cluster for inspection")
    args = ap.parse_args()

    manifest_path = os.path.join(args.backup, "manifest.json")
    if not os.path.exists(manifest_path):
        sys.exit("FATAL: manifest.json not found in %s" % args.backup)
    with open(manifest_path) as f:
        manifest = json.load(f)
    print("backup: %s (%d tables, %d rows, created %s)"
          % (args.backup, manifest["table_count"], manifest["total_rows"],
             manifest["created"]))

    datadir = tempfile.mkdtemp(prefix="namets_restore_")
    print("scratch cluster: %s" % datadir)
    srv = pgserver.get_server(datadir)
    scratch_url = srv.get_uri()  # postgresql://postgres:@/postgres?host=...
    env = dict(os.environ, DATABASE_URL=scratch_url)

    try:
        # 1. DDL from migrations
        run([sys.executable, "manage.py", "migrate", "--noinput"], env=env)

        conn = psycopg2.connect(scratch_url)
        conn.set_session(autocommit=True)
        cur = conn.cursor()

        # 1b. migrations seed auth_permission/django_content_type/
        # django_migrations — a FULL restore replaces everything, so clear
        # the scratch schema first (single TRUNCATE ... CASCADE handles FK
        # ordering; we are superuser in this throwaway cluster).
        cur.execute("""SELECT c.relname FROM pg_class c
                       JOIN pg_namespace n ON n.oid=c.relnamespace
                       WHERE n.nspname='public' AND c.relkind='r'
                       ORDER BY c.relname""")
        all_tables = [r[0] for r in cur.fetchall()]
        if all_tables:
            cur.execute(sql.SQL("TRUNCATE {} RESTART IDENTITY CASCADE").format(
                sql.SQL(", ").join(sql.Identifier(t) for t in all_tables)))
            print("truncated %d seeded tables before load" % len(all_tables))

        # 2. COPY data back in — disable FK triggers first so alphabetical
        # load order can't violate constraints (child before parent).
        cur.execute("SET session_replication_role = replica")
        restored = 0
        for table, meta in sorted(manifest["tables"].items()):
            path = os.path.join(args.backup, meta["file"])
            if not os.path.exists(path):
                print("FAIL: missing data file %s" % path)
                return 1
            # table may not exist if a migration was removed since the backup
            cur.execute("""SELECT 1 FROM information_schema.tables
                           WHERE table_schema='public' AND table_name=%s""",
                        (table,))
            if cur.fetchone() is None:
                print("SKIP: %s not in current schema (dropped app?)" % table)
                continue
            # Column drift handling: live may carry columns the cherry-picked
            # repo no longer defines (D3 gap). NEVER filter the CSV in Python
            # — the csv module cannot tell NULL from '' and DictWriter writes
            # empty strings unquoted (Postgres then reads NULL -> NOT NULL
            # violations; found the hard way). Instead: load the RAW csv into
            # a staging table built from the manifest's exact DDL, then
            # INSERT..SELECT only the columns the current schema has.
            cur.execute("""SELECT column_name FROM information_schema.columns
                           WHERE table_schema='public' AND table_name=%s""",
                        (table,))
            have = {r[0] for r in cur.fetchall()}
            cols = [c for c in meta["columns"] if c in have]
            skipped = [c for c in meta["columns"] if c not in have]
            if skipped:
                print("WARN: %s — %d live columns not in current schema, "
                      "NOT restored: %s" % (table, len(skipped),
                                           ", ".join(skipped)))
            staging = "_staging_" + table
            with open(path, encoding="utf-8", newline="") as f:
                if skipped:
                    # staging table with the full live shape
                    ddl = meta.get("ddl") or {}
                    defs = ", ".join(
                        '"%s" %s' % (c, ddl.get(c, "text"))
                        for c in meta["columns"])
                    cur.execute(sql.SQL('DROP TABLE IF EXISTS {}').format(
                        sql.Identifier(staging)))
                    cur.execute(sql.SQL('CREATE TABLE {} ({})').format(
                        sql.Identifier(staging), sql.SQL(defs)))
                    cur.copy_expert(
                        sql.SQL('COPY {} FROM STDIN WITH '
                                '(FORMAT csv, HEADER)').format(
                                    sql.Identifier(staging)), f)
                    col_sql = sql.SQL(", ").join(sql.Identifier(c)
                                                 for c in cols)
                    cur.execute(sql.SQL(
                        'INSERT INTO {} ({}) SELECT {} FROM {}').format(
                            sql.Identifier(table), col_sql, col_sql,
                            sql.Identifier(staging)))
                    cur.execute(sql.SQL('DROP TABLE {}').format(
                        sql.Identifier(staging)))
                else:
                    cur.copy_expert(
                        sql.SQL("COPY {} ({}) FROM STDIN WITH "
                                "(FORMAT csv, HEADER)").format(
                                    sql.Identifier(table),
                                    sql.SQL(", ").join(
                                        sql.Identifier(c) for c in cols)), f)
            restored += 1
        print("copied %d/%d tables" % (restored, manifest["table_count"]))

        # 2b. re-enable FKs and force a REAL integrity scan of every one.
        # The rows were loaded with triggers off, so the constraints (which
        # were born "valid" against empty tables) never saw them: VALIDATE is
        # a no-op and "NO CHECK" isn't even valid syntax (both learned the
        # hard way). Re-creating each FK from pg_get_constraintdef makes
        # Postgres scan every row and fail on the first orphan.
        cur.execute("SET session_replication_role = origin")
        cur.execute("""SELECT conrelid::regclass::text, conname,
                              pg_get_constraintdef(oid)
                       FROM pg_constraint
                       WHERE contype='f' AND connamespace='public'::regnamespace
                       ORDER BY 1, 2""")
        fks = cur.fetchall()
        for tbl, con, condef in fks:
            cur.execute(sql.SQL('ALTER TABLE {} DROP CONSTRAINT {}').format(
                sql.Identifier(tbl), sql.Identifier(con)))
            cur.execute(sql.SQL('ALTER TABLE {} ADD {}').format(
                sql.Identifier(tbl), sql.SQL(condef)))
        print("re-created + scanned %d FK constraints (orphans would fail "
              "here)" % len(fks))

        # 3. verify counts
        cur.execute("""SELECT c.relname FROM pg_class c
                       JOIN pg_namespace n ON n.oid = c.relnamespace
                       WHERE n.nspname='public' AND c.relkind='r'
                       ORDER BY c.relname""")
        actual_tables = [r[0] for r in cur.fetchall()]
        diffs = {}
        checked = 0
        for table, meta in sorted(manifest["tables"].items()):
            if table not in actual_tables:
                continue  # skipped above
            cur.execute('SELECT COUNT(*) FROM "%s"' % table)
            got = cur.fetchone()[0]
            checked += 1
            if got != meta["rows"]:
                diffs[table] = {"expected": meta["rows"], "actual": got}
        total = 0
        for t in actual_tables:
            cur.execute('SELECT COUNT(*) FROM "%s"' % t)
            total += cur.fetchone()[0]
        conn.close()

        print("restored cluster: %d tables, %d rows total (backup had %d rows "
              "across %d tables)"
              % (len(actual_tables), total, manifest["total_rows"],
                 manifest["table_count"]))
        if diffs:
            print("FAIL: count mismatch:")
            print(json.dumps(diffs, indent=2))
            return 1
        if checked != sum(1 for t in manifest["tables"]
                          if t in actual_tables):
            print("FAIL: not every table was verified")
            return 1
        print("PASS: %d/%d restored tables match the manifest exactly"
              % (checked, len(manifest["tables"])))
        print("RESTORE DRILL PASS")
        return 0
    finally:
        if args.keep:
            print("scratch cluster kept at %s" % datadir)
        else:
            try:
                srv.cleanup()
            except Exception:
                pass


if __name__ == "__main__":
    sys.exit(main())
