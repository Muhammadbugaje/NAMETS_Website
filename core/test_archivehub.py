import io
import json
import zipfile

from django.test import TestCase

from communications.models import Subscriber
from core import archivehub


class ArchiveHubTests(TestCase):
    def setUp(self):
        Subscriber.objects.create(email='a@example.org', notify_announcements=True)

    def _export(self):
        return archivehub.export_zip(['subscribers'])

    def test_export_writes_manifest_and_table(self):
        payload = self._export()
        manifest, data, _media = archivehub.read_archive(payload)
        self.assertEqual(manifest['format'], archivehub.FORMAT)
        self.assertEqual(manifest['tables']['communications.Subscriber']['count'], 1)
        self.assertEqual(data['communications.Subscriber'][0]['email'], 'a@example.org')

    def test_classify_unchanged_update_new(self):
        _manifest, data, _media = archivehub.read_archive(self._export())
        rows = data['communications.Subscriber']
        preview = archivehub.classify(_manifest, data)
        self.assertEqual(preview['communications.Subscriber']['unchanged'], 1)

        rows[0]['notify_announcements'] = False
        rows.append({**rows[0], 'id': 9999, 'email': 'b@example.org'})
        preview = archivehub.classify(_manifest, data)
        buckets = preview['communications.Subscriber']
        self.assertEqual(buckets['update'], 1)
        self.assertEqual(buckets['new'], 1)

    def test_apply_merges(self):
        _manifest, data, _media = archivehub.read_archive(self._export())
        rows = data['communications.Subscriber']
        rows[0]['notify_announcements'] = False
        new_row = dict(rows[0], id=9999, email='b@example.org')
        rows.append(new_row)
        counts = archivehub.apply_import(_manifest, data)
        tally = counts['communications.Subscriber']
        self.assertEqual(tally['updated'], 1)
        self.assertEqual(tally['created'], 1)
        self.assertFalse(Subscriber.objects.get(email='a@example.org').notify_announcements)
        self.assertTrue(Subscriber.objects.filter(email='b@example.org').exists())

    def test_rejects_non_archive(self):
        with self.assertRaises(ValueError):
            archivehub.read_archive(b'not a zip')

    def test_user_export_excludes_password(self):
        from accounts.models import User
        User.objects.create_user(email='x@example.org', password='secret-123')
        payload = archivehub.export_zip(['members'])
        _manifest, data, _media = archivehub.read_archive(payload)
        self.assertNotIn('password', data['accounts.User'][0])
        self.assertNotIn('secret', json.dumps(data))
