"""Publish the corrected tajweed lesson and five new ones where the Study Hub is already planted."""
from io import StringIO

from django.core.management import call_command
from django.db import migrations

LESSONS = {
    2: ['The conditions of the shahadah'],
    4: ['Tajweed basics', 'Tajweed: noon and meem', 'Tajweed: the long vowels'],
    6: ["The Prophet's ancestors", 'Scholars and manuscripts of our region'],
}


def forward(apps, schema_editor):
    modules = apps.get_model('islamcenter', 'IslamModule').objects
    for level, titles in LESSONS.items():
        # A new database gets everything from seed_study_hub itself.
        if modules.filter(slug=f'study-level-{level}').exists():
            call_command('seed_study_hub', level=level, lesson=titles, stdout=StringIO())


class Migration(migrations.Migration):
    dependencies = [('islamcenter', '0015_dua_library')]
    operations = [migrations.RunPython(forward, migrations.RunPython.noop)]
