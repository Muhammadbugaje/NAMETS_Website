from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0024_heroslide_motion_video'),
    ]

    operations = [
        migrations.AddField(
            model_name='sitesettings',
            name='loader_enabled',
            field=models.BooleanField(
                default=True,
                help_text='Show the branded loading animation on a first visit or refresh of the homepage.'),
        ),
        migrations.AddField(
            model_name='sitesettings',
            name='loader_style',
            field=models.CharField(
                default='cube', max_length=8,
                choices=[('cube', 'Spinning NAMETS cube'), ('sweep', 'Gradient sweep')],
                help_text='Cube spins the NAMETS emblem in 3D; sweep glides an emerald/gold light band across the wordmark.'),
        ),
        migrations.AddField(
            model_name='sitesettings',
            name='loader_speed',
            field=models.PositiveSmallIntegerField(
                default=100,
                help_text='Animation speed in percent (50 slow to 200 fast).'),
        ),
    ]
