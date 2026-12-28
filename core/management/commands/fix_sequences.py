from django.core.management.base import BaseCommand
from django.db import connection
from psycopg import sql


class Command(BaseCommand):
    help = ("Reset all PostgreSQL id sequences/identities to MAX(id) + 1 "
            "after a loaddata or manual import.")

    def handle(self, *args, **options):
        if connection.vendor != 'postgresql':
            self.stdout.write('Not a PostgreSQL database; nothing to fix.')
            return
        with connection.cursor() as cursor:
            # pg_get_serial_sequence covers both old SERIAL columns and
            # GENERATED ... AS IDENTITY columns (used on the live database).
            cursor.execute("""
                SELECT n.nspname AS table_schema,
                       c.relname AS table_name,
                       a.attname AS column_name,
                       pg_get_serial_sequence(
                           format('%I.%I', n.nspname, c.relname), a.attname
                       ) AS sequence_name
                FROM pg_class AS c
                JOIN pg_namespace AS n ON n.oid = c.relnamespace
                JOIN pg_attribute AS a
                  ON a.attrelid = c.oid
                 AND a.attname = 'id'
                 AND a.attnum > 0
                 AND NOT a.attisdropped
                WHERE n.nspname = 'public'
                  AND c.relkind = 'r'
                ORDER BY c.relname
            """)
            rows = cursor.fetchall()

            fixed = 0
            for schema, table, column, sequence in rows:
                if not sequence:
                    continue
                ident = sql.Identifier(schema, table)
                col = sql.Identifier(column)
                query = sql.SQL(
                    "SELECT setval(%s::regclass, "
                    "COALESCE((SELECT MAX({col}) FROM {table}), 0) + 1, false)"
                ).format(col=col, table=ident)
                cursor.execute(query, [sequence])
                self.stdout.write(f"OK {schema}.{table}.{column} -> {sequence}")
                fixed += 1

        self.stdout.write(self.style.SUCCESS(f"Fixed {fixed} sequence(s)."))
