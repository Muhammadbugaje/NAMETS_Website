"""Point old alerts at the exco workspace. They linked to Django admin pages that most officers may not open."""
import re

from django.db import migrations

PAGES = {
    'community/membershipapplication': '/community/admin/membership-applications/{}/',
    'community/tutorapplication': '/community/admin/tutor-applications/{}/',
    'community/question': '/community/admin/questions/{}/answer/',
    'academics/islamiyyaregistration': '/academics/admin/islamiyya/{}/',
    'academics/userresourcesubmission': '/academics/admin/resources/{}/review/',
    'lostfound/item': '/lostfound/admin/{}/edit/',
    'gallery/gallery': '/gallery/admin/{}/edit/',
    'communications/announcement': '/communications/admin/announcements/',
    'events/event': '/events/admin/',
}
OLD = re.compile(r'^/admin/([a-z]+/[a-z]+)/(\d+)/change/$')


def forward(apps, schema_editor):
    for name in ('Notification', 'ActivityLog'):
        model = apps.get_model('namets_notifications', name)
        old = model.objects.filter(admin_link__startswith='/admin/')
        for link in old.values_list('admin_link', flat=True).distinct().order_by():
            found = OLD.match(link)
            if found and found[1] in PAGES:
                old.filter(admin_link=link).update(admin_link=PAGES[found[1]].format(found[2]))


class Migration(migrations.Migration):
    dependencies = [('namets_notifications', '0003_alter_notification_notification_type')]
    operations = [migrations.RunPython(forward, migrations.RunPython.noop)]
