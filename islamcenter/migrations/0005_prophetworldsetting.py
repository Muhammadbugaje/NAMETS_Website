from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies=[('islamcenter','0004_memorization_attempt')]
    operations=[
        migrations.CreateModel(
            name='ProphetWorldSetting',
            fields=[
                ('id',models.BigAutoField(auto_created=True,primary_key=True,serialize=False,verbose_name='ID')),
                ('islam_3d',models.BooleanField(default=True,verbose_name='islam.3d — whole 3D world')),
                ('islam_audio',models.BooleanField(default=True,verbose_name='islam.audio — all sound in 3D world')),
                ('islam_weather',models.BooleanField(default=True,verbose_name='islam.weather — rain, dust, lightning')),
                ('islam_3d_intro',models.BooleanField(default=True,verbose_name='islam.3d_intro — seed-to-tree intro')),
                ('islam_3d_quality_override',models.CharField(blank=True,choices=[('','Automatic'),('low','Low'),('medium','Medium'),('high','High')],default='',max_length=12,verbose_name='islam.3d_quality_override')),
                ('islam_3d_garden_hunt',models.BooleanField(default=False,verbose_name='islam.3d_garden_hunt — optional hidden object')),
            ],
            options={'verbose_name':'Prophet world setting','verbose_name_plural':'Prophet world setting'},
        ),
    ]
