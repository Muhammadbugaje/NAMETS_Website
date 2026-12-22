from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('gallery', '0002_alter_gallery_cover_image_alter_galleryimage_image'),
    ]

    operations = [
        migrations.AddField(
            model_name='gallery',
            name='category',
            field=models.CharField(
                blank=True,
                choices=[
                    ('community', 'Community'),
                    ('education', 'Education'),
                    ('islamiyya', 'Islamiyya'),
                    ('events', 'Conventions & Events'),
                    ('graduation', 'Graduation'),
                    ('outreach', "Da'wah & Outreach"),
                    ('welfare', 'Welfare & Charity'),
                    ('culture', 'Culture & Arts'),
                    ('sports', 'Sports & Recreation'),
                    ('other', 'Other'),
                ],
                default='',
                help_text='Used to keep the homepage showcase varied — one photo per category.',
                max_length=32,
            ),
        ),
    ]
