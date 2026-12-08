from django.db import migrations


class Migration(migrations.Migration):
    """ formerly a duplicate CreateModel('Certificate') with a stale schema.

    The real Certificate model (kind/number/status/...) is created by
    0001_initial. This migration intentionally has no operations so
    existing databases (where 0001 already created the table) migrate
    cleanly. Field additions for module/path live in 0003.
    """

    dependencies = [
        ('islamcenter', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(migrations.RunPython.noop, migrations.RunPython.noop),
    ]
