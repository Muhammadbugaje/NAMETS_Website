from django.db import migrations, models


def rename(apps, schema_editor):
    settings = apps.get_model('core', 'SiteSettings').objects
    settings.filter(loader_style='cube').update(loader_style='mix')
    settings.filter(loader_style='sweep').update(loader_style='dawn')


class Migration(migrations.Migration):

    dependencies = [('core', '0026_sitesettings_loader_adaptive')]

    operations = [
        migrations.AlterField(
            model_name='sitesettings', name='loader_enabled',
            field=models.BooleanField(default=True, help_text='Play the opening animation when the home page loads.')),
        migrations.AlterField(
            model_name='sitesettings', name='loader_style',
            field=models.CharField(
                choices=[('mix', 'A different one each time'), ('night', 'The Kaaba at night'),
                         ('dawn', 'The Kaaba at dawn'), ('lanterns', 'Lanterns'), ('pattern', 'Gold star pattern')],
                default='mix', max_length=8,
                help_text='The opening animation of the home page. Members can choose their own in Settings.')),
        migrations.RunPython(rename, migrations.RunPython.noop),
    ]
