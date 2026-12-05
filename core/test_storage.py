"""Phase 6: media storage router tests (no cloud credentials needed)."""
import tempfile

from django.core.files.base import ContentFile
from django.test import SimpleTestCase, override_settings

from core.storage import (CloudinaryColdStorage, MediaRouter, R2MediaStorage,
                          r2_configured)

R2_ON = dict(
    R2_BUCKET='namets-media',
    R2_ACCESS_KEY_ID='key',
    R2_SECRET_ACCESS_KEY='secret',
    R2_ENDPOINT_URL='https://example.r2.cloudflarestorage.com',
    R2_PUBLIC_DOMAIN='https://cdn.example.org',
)


class StorageRouterTests(SimpleTestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='namets_media_')
        # Force the local filesystem: never upload to Cloudinary/R2 in tests.
        self.override = override_settings(MEDIA_ROOT=self.tmp,
                                          CLOUDINARY_STORAGE={})
        self.override.enable()
        self.addCleanup(self.override.disable)

    def test_r2_not_configured_by_default(self):
        self.assertFalse(r2_configured())

    @override_settings(**R2_ON)
    def test_r2_configured_with_credentials(self):
        self.assertTrue(r2_configured())

    def test_hot_uploads_go_to_hot_backend(self):
        router = MediaRouter()
        self.assertIs(router._select('events/poster.png'), router._hot)

    def test_archive_goes_to_cold_backend(self):
        router = MediaRouter()
        self.assertIsInstance(router._select('cold/2024/report.pdf'),
                              CloudinaryColdStorage)
        self.assertIsInstance(router._select('archive/old.png'),
                              CloudinaryColdStorage)

    @override_settings(**R2_ON)
    def test_hot_backend_is_r2_when_configured(self):
        router = MediaRouter()
        self.assertIsInstance(router._hot, R2MediaStorage)

    def test_roundtrip_save_open_delete_on_hot(self):
        router = MediaRouter()
        name = router.save('probe/hello.txt', ContentFile(b'hello'))
        self.assertTrue(router.exists(name))
        with router.open(name) as fh:
            self.assertEqual(fh.read(), b'hello')
        router.delete(name)
        self.assertFalse(router.exists(name))

    def test_roundtrip_on_cold(self):
        router = MediaRouter()
        name = router.save('cold/probe.txt', ContentFile(b'cold'))
        self.assertTrue(name.startswith('cold/'))
        self.assertTrue(router.exists(name))
        router.delete(name)
        self.assertFalse(router.exists(name))
