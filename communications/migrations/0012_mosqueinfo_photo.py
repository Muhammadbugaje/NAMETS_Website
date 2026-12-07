from django.db import migrations
from cloudinary.models import CloudinaryField


class Migration(migrations.Migration):

    dependencies = [
        ('communications', '0011_alter_announcement_content'),
    ]

    operations = [
        migrations.AddField(
            model_name='mosqueinfo',
            name='photo',
            field=CloudinaryField(blank=True, folder='mosque/', help_text='Optional mosque picture. If empty, the homepage showcase picture is used.', null=True, resource_type='image', verbose_name='image'),
        ),
    ]
