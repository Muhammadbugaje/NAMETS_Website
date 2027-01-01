from django.db import migrations

MODELS = ('DuaCategory', 'Dua', 'QuranAyah', 'QuranTranslation')


def add_library(apps, schema_editor):
    models = {name: apps.get_model('islamcenter', name) for name in MODELS}
    # A brand-new database has no content yet; import_dua_library fills it.
    if models['Dua'].objects.exists():
        from islamcenter.dua_library import load
        load(models)


class Migration(migrations.Migration):
    dependencies = [('islamcenter', '0014_memorizationplan_start_ayah')]
    operations = [migrations.RunPython(add_library, migrations.RunPython.noop)]
