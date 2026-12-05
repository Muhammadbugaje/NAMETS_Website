#!/usr/bin/env python3
"""
tools/load_backup_sqlite.py - load the Phase 1B backup into the LOCAL sqlite DB.

Makes the local/dev site show the real NAMETS content (courses, executives,
patrons, events, announcements...) instead of seed demo data.

Safety:
  * refuses any non-sqlite DATABASE_URL (the backup is real data; never blast
    it into a remote DB by accident),
  * requires --i-understand (it REPLACES rows in the local dev database),
  * foreign keys are disabled during the load, then re-enabled and checked.

Usage:
  DATABASE_URL=sqlite:///db.sqlite3 python3 tools/load_backup_sqlite.py \
      --backup ../migration/backups/namets_20261204_223438_pre-migration \
      --i-understand
"""
import argparse
import csv
import json
import os
import sqlite3
import sys

# Never restore these: they are environment-specific or regenerated.
SKIP_TABLES = {'django_migrations', 'django_session'}


def local_tables(conn):
    return {r[0] for r in conn.execute(
        "select name from sqlite_master where type='table'")}


def columns(conn, table):
    return [r[1] for r in conn.execute(f'pragma table_info("{table}")')]


def not_null_without_default(conn, table):
    out = set()
    for row in conn.execute(f'pragma table_info("{table}")'):
        # cid, name, type, notnull, dflt_value, pk
        if row[3] and row[4] is None and not row[5]:
            out.add(row[1])
    return out


def default_for(sqltype):
    t = (sqltype or '').upper()
    if 'INT' in t or 'REAL' in t or 'NUMERIC' in t or 'DECIMAL' in t:
        return 0
    if 'JSON' in t:
        return '{}'
    return ''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--backup', required=True)
    ap.add_argument('--i-understand', action='store_true')
    args = ap.parse_args()

    url = (os.environ.get('DATABASE_URL') or '').strip()
    if not url.startswith('sqlite:///'):
        sys.exit('FATAL: refusing non-sqlite database (%s...)' % url[:20])
    if not args.i_understand:
        sys.exit('FATAL: pass --i-understand (this REPLACES rows in the local DB)')

    db_path = url[len('sqlite:///'):]
    manifest = json.load(open(os.path.join(args.backup, 'manifest.json')))
    conn = sqlite3.connect(db_path)
    conn.execute('PRAGMA foreign_keys=OFF')

    have = local_tables(conn)
    loaded, skipped, total_rows = [], [], 0

    for table in manifest['tables']:
        if table in SKIP_TABLES or table not in have:
            skipped.append(table)
            continue
        path = os.path.join(args.backup, 'data', table + '.csv')
        if not os.path.exists(path):
            skipped.append(table)
            continue
        with open(path, newline='', encoding='utf-8') as fh:
            rows = list(csv.DictReader(fh))
        if not rows:
            conn.execute(f'DELETE FROM "{table}"')
            loaded.append((table, 0))
            continue

        cols = columns(conn, table)
        col_types = {r[1]: r[2] for r in conn.execute(f'pragma table_info("{table}")')}
        required = not_null_without_default(conn, table)
        use = [c for c in cols if c in rows[0]]
        missing_required = required - set(use)

        def value(col, raw):
            t = (col_types.get(col) or '').upper()
            # Postgres COPY text format -> sqlite/Django storage format.
            if 'BOOL' in t:
                return {'t': 1, 'f': 0, 'true': 1, 'false': 0}.get(raw.lower(),
                                                                  None if raw == '' else raw)
            if raw == '':
                # Keep '' for text columns (NOT NULL text often stores ''),
                # map it to NULL elsewhere (ints/dates/json).
                return '' if ('CHAR' in t or 'TEXT' in t or 'CLOB' in t) else None
            if 'DATETIME' in t or 'TIMESTAMP' in t or 'DATE' in t:
                # '2026-03-02 16:25:17.411+00' -> '2026-03-02 16:25:17.411000'
                import re
                from datetime import datetime
                m = re.match(
                    r'(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}(?:\.\d+)?)([+-]\d{2}(?::?\d{2})?)?',
                    raw)
                if m:
                    dt = datetime.fromisoformat(
                        m.group(1) + ' ' + m.group(2))
                    return dt.isoformat(sep=' ')
                return raw
            return raw

        sql = (f'INSERT INTO "{table}" (' + ','.join(f'"{c}"' for c in use) +
               ') VALUES (' + ','.join('?' * len(use)) + ')')
        data = [[value(c, r[c]) for c in use] for r in rows]

        conn.execute(f'DELETE FROM "{table}"')
        try:
            conn.executemany(sql, data)
        except sqlite3.IntegrityError:
            # Fill NOT NULL columns the backup does not carry with a typed default.
            add = [c for c in missing_required]
            use2 = use + add
            sql2 = (f'INSERT INTO "{table}" (' + ','.join(f'"{c}"' for c in use2) +
                    ') VALUES (' + ','.join('?' * len(use2)) + ')')
            data2 = [v + [default_for(col_types.get(c)) for c in add] for v in data]
            conn.executemany(sql2, data2)
        loaded.append((table, len(rows)))
        total_rows += len(rows)

    # Keep AUTOINCREMENT counters ahead of the restored ids.
    if conn.execute("select count(*) from sqlite_master where name='sqlite_sequence'").fetchone()[0]:
        for table, _ in loaded:
            try:
                mx = conn.execute(f'select max(rowid) from "{table}"').fetchone()[0]
                conn.execute('DELETE FROM sqlite_sequence WHERE name=?', (table,))
                if mx is not None:
                    conn.execute('INSERT INTO sqlite_sequence(name,seq) VALUES (?,?)', (table, mx))
            except sqlite3.Error:
                pass

    conn.commit()
    conn.execute('PRAGMA foreign_keys=ON')
    fk = conn.execute('PRAGMA foreign_key_check').fetchall()
    conn.close()

    for t, n in loaded:
        if n:
            print(f'  {t:45s} {n:5d}')
    print(f'\nloaded {len(loaded)} tables, {total_rows} rows '
          f'({len(skipped)} skipped: not in local schema / system tables)')
    if fk:
        print(f'WARNING: {len(fk)} foreign-key violations (local schema differs '
              f'from live; harmless for a dev replica)')
    else:
        print('foreign_key_check: clean')


if __name__ == '__main__':
    main()
