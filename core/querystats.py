"""Small ORM helpers for collapsing repeated per-dashboard counts.

Dashboards and admin pickers often need a dozen independent table counts.
Running them one by one creates a long serial chain of round trips (very
noticeable on hosted Postgres). ``batch_queryset_counts`` compiles each
queryset's WHERE clause via the ORM and combines every count into a single
``UNION ALL`` statement, keeping the ORM's parameter escaping intact.
"""
from __future__ import annotations


def batch_queryset_counts(specs):
    """Count multiple querysets in one DB round-trip.

    ``specs`` maps a stable key to an unsliced queryset. Returns
    ``{key: int}`` with a 0 default for empty/failed branches.
    """
    result = {key: 0 for key in specs}
    if not specs:
        return result
    try:
        from django.db import connection
        parts = []
        params = []
        for key, qs in specs.items():
            inner_sql, inner_params = qs.order_by().values('pk').query.sql_with_params()
            parts.append('SELECT %s AS k, COUNT(*) AS c FROM (' + inner_sql + ') AS _cnt')
            params.append(key)
            params.extend(inner_params)
        with connection.cursor() as cursor:
            cursor.execute(' UNION ALL '.join(parts), params)
            for key, count in cursor.fetchall():
                result[key] = int(count or 0)
        return result
    except Exception:
        for key, qs in specs.items():
            try:
                result[key] = int(qs.count())
            except Exception:
                result[key] = 0
        return result
