"""Replace the placeholder hero-slide subtitles with real homepage copy.

The four seeded slides still carried build/test notes ("Second Test by MIB",
"this is a hero test") and terse fragments. Match the exact seeded strings so
an editor's own wording is never overwritten.
"""

from django.db import migrations

REPLACEMENTS = {
    'National Association of Muslim Engineering and Technology Students. Second Test by MIB':
        'Faith, scholarship and service — the Muslim engineering and technology '
        'community at Ahmadu Bello University.',
    'National Association of Muslim Engineering and Technology Students. this is a hero test':
        'Tutorials, Islamiyya classes, mentorship and campus events that help you '
        'grow academically and spiritually.',
    'National Association of Muslim Engineering and Technology Students. Ahmadu Bello University.':
        'From foundation courses to final-year research, NAMETS walks with you '
        'through every step of campus life.',
    'National Association of Muslim Engineering and Technology Students, Engineering Mosque':
        'Prayer, reflection and belonging at the Engineering Mosque — the heart '
        'of Muslim student life on campus.',
}


def clean_subtitles(apps, schema_editor):
    HeroSlide = apps.get_model('core', 'HeroSlide')
    for old, new in REPLACEMENTS.items():
        HeroSlide.objects.filter(subtitle=old).update(subtitle=new)


def restore_subtitles(apps, schema_editor):
    HeroSlide = apps.get_model('core', 'HeroSlide')
    for old, new in REPLACEMENTS.items():
        HeroSlide.objects.filter(subtitle=new).update(subtitle=old)


class Migration(migrations.Migration):

    dependencies = [
        ('core', '0019_browser_notifications_toggle'),
    ]

    operations = [
        migrations.RunPython(clean_subtitles, restore_subtitles),
    ]
