from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('islamcenter', '0013_islamvideo'),
    ]

    operations = [
        migrations.AddField(
            model_name='memorizationplan',
            name='start_ayah',
            field=models.PositiveSmallIntegerField(default=1),
        ),
    ]
