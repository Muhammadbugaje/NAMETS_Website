from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0025_sitesettings_loader'),
    ]

    operations = [
        migrations.AddField(
            model_name='sitesettings',
            name='loader_adaptive',
            field=models.BooleanField(
                default=True,
                help_text='Adapt loader timing to measured network latency (slower on slow networks, faster on fast ones).'),
        ),
        migrations.AddField(
            model_name='sitesettings',
            name='loader_fast_ms',
            field=models.PositiveIntegerField(
                default=150,
                help_text='Latency at or below this value (milliseconds) counts as a fast network.'),
        ),
        migrations.AddField(
            model_name='sitesettings',
            name='loader_slow_ms',
            field=models.PositiveIntegerField(
                default=600,
                help_text='Latency at or above this value (milliseconds) counts as a slow network.'),
        ),
        migrations.AddField(
            model_name='sitesettings',
            name='loader_fast_seconds',
            field=models.FloatField(
                default=2.2,
                help_text='Loader hold at 100% speed on a fast network (seconds).'),
        ),
        migrations.AddField(
            model_name='sitesettings',
            name='loader_slow_seconds',
            field=models.FloatField(
                default=3.8,
                help_text='Loader hold at 100% speed on a slow network (seconds).'),
        ),
    ]
