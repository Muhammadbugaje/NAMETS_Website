from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0027_opening_scenes'),
    ]

    operations = [
        migrations.AddField(
            model_name='emaillog',
            name='body',
            field=models.TextField(blank=True, default=''),
        ),
    ]
