#!/usr/bin/env python3
"""Automated DB backup (ADR-005) — schema-as-code + psycopg2 COPY.

Why not pg_dump: the only pg_dump available here (pgserver bundle) is built
WITHOUT SSL support and the production Aiven Postgres requires SSL
(verified 2026-12-04: 'sslmode value require invalid when SSL support is not
compiled in'). psycopg2 bundles its own OpenSSL, so data export goes through
COPY over SSL instead.

Backup model (standard for schema-as-code projects):
- DDL  -> version-controlled Django migrations (git). Rebuild anywhere with
          `manage.py migrate`.
- DATA -> per-table CSV (header + explicit column list) + manifest with row
          counts, columns and sizes. Every public table is included, even
          dropped-app orphans (their JSON export is a separate artifact).
- The source is only ever READ (COPY TO STDOUT inside a read-only session).

Safety:
- Remote sources require --i-understand-this-is-live (no unattended prod hit).
- Passwords never appear in output or manifest (host only).

Usage:
  python3 tools/backup_db.py --url "$DATABASE_URL" --out migration/backups \
      --label pre-migration --i-understand-this-is-live
"""
import argparse
import datetime as dt
import json
import os
import re
import sys

import psycopg2
from psycopg2 import sql


def host_of(url: str) -> str:
    m = re.match(r"postgres(?:ql)?://[^:/@]+(?::[^@]*)?@([^:/?]+)", url)
    return m.group(1) if m else "unknown"


def is_remote(url: str) -> bool:
    return host_of(url) not in ("localhost", "127.0.0.1", "unix_socket")


def public_tables(cur):
    cur.execute("""SELECT c.relname FROM pg_class c
                   JOIN pg_namespace n ON n.oid = c.relnamespace
                   WHERE n.nspname='public' AND c.relkind='r'
                   ORDER BY c.relname""")
    return [r[0] for r in cur.fetchall()]


def table_columns(cur, table):
    cur.execute("""SELECT column_name FROM information_schema.columns
                   WHERE table_schema='public' AND table_name=%s
                   ORDER BY ordinal_position""", (table,))
    return [r[0] for r in cur.fetchall()]


def table_ddl_types(cur, table):
    """Exact Postgres type per column (for staging tables at restore time).
    format_type() gives the precise DDL string (varchar(100), text, ...)."""
    cur.execute("""SELECT a.attname, format_type(a.atttypid, a.atttypmod)
                   FROM pg_attribute a
                   WHERE a.attrelid = %s::regclass AND a.attnum > 0
                     AND NOT a.attisdropped
                   ORDER BY a.attnum""", (table,))
    return {r[0]: r[1] for r in cur.fetchall()}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--url", default=os.environ.get("DATABASE_URL", ""))
    ap.add_argument("--out", default="migration/backups")
    ap.add_argument("--label", default="")
    ap.add_argument("--i-understand-this-is-live", action="store_true")
    args = ap.parse_args()

    args.url = (args.url or "").strip()  # .env may have CRLF endings
    if not args.url:
        sys.exit("FATAL: no --url and DATABASE_URL is empty")
    if is_remote(args.url) and not args.i_understand_this_is_live:
        sys.exit("FATAL: source %s is remote. Pass "
                 "--i-understand-this-is-live (read-only COPY export)."
                 % host_of(args.url))

    stamp = dt.datetime.now().strftime("%Y%m%d_%H%M%S")
    name = "namets_%s%s" % (stamp, ("_" + args.label) if args.label else "")
    dest = os.path.join(args.out, name)
    data_dir = os.path.join(dest, "data")
    os.makedirs(data_dir, exist_ok=True)

    print("source: %s (read-only session)" % host_of(args.url))
    conn = psycopg2.connect(args.url)
    conn.set_session(readonly=True, autocommit=True)
    cur = conn.cursor()
    tables = public_tables(cur)
    manifest = {
        "created": stamp,
        "host": host_of(args.url),
        "model": "schema-as-code: DDL = Django migrations (git); data = CSV",
        "psycopg2": psycopg2.__version__,
        "tables": {},
    }
    total_rows = 0
    for t in tables:
        cols = table_columns(cur, t)
        path = os.path.join(data_dir, t + ".csv")
        with open(path, "w", encoding="utf-8") as f:
            copy_sql = sql.SQL("COPY {} TO STDOUT WITH (FORMAT csv, HEADER)")
            cur.copy_expert(copy_sql.format(sql.Identifier(t)), f)
        # COUNT(*) — never line-count CSVs: embedded newlines in text fields
        # would inflate the number (found: 3516 line-counted vs 3383 real).
        cur.execute('SELECT COUNT(*) FROM "%s"' % t)
        rows = cur.fetchone()[0]
        manifest["tables"][t] = {"rows": rows, "columns": cols,
                                 "ddl": table_ddl_types(cur, t),
                                 "file": "data/%s.csv" % t,
                                 "bytes": os.path.getsize(path)}
        total_rows += rows
    conn.close()

    manifest["table_count"] = len(tables)
    manifest["total_rows"] = total_rows
    with open(os.path.join(dest, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2)
    print("ok: %s — %d tables, %d rows, %.1f MB"
          % (dest, len(tables), total_rows,
             sum(v["bytes"] for v in manifest["tables"].values()) / 1e6))
    return 0


if __name__ == "__main__":
    sys.exit(main())
