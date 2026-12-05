"""Phase 6: media storage router (D5: R2 hot, Cloudinary cold).

* New uploads go to Cloudflare R2 (S3-compatible, zero egress).
* Anything under `cold/` or `archive/` stays on Cloudinary (long-term archive).
* With no R2 credentials configured the router falls back to local file
  storage, so development and tests never need the cloud.
"""
from django.conf import settings
from django.core.files.storage import FileSystemStorage, Storage
from storages.backends.s3 import S3Storage


class R2MediaStorage(S3Storage):
    """Hot media on Cloudflare R2."""

    def __init__(self, **kwargs):
        kwargs.setdefault('bucket_name', settings.R2_BUCKET)
        kwargs.setdefault('access_key', settings.R2_ACCESS_KEY_ID)
        kwargs.setdefault('secret_key', settings.R2_SECRET_ACCESS_KEY)
        kwargs.setdefault('endpoint_url', settings.R2_ENDPOINT_URL)
        kwargs.setdefault('region_name', 'auto')
        kwargs.setdefault('custom_domain', settings.R2_PUBLIC_DOMAIN or None)
        kwargs.setdefault('location', 'media')
        kwargs.setdefault('default_acl', None)
        kwargs.setdefault('querystring_auth', False)
        super().__init__(**kwargs)


class CloudinaryColdStorage(FileSystemStorage):
    """Cold archive.

    Cloudinary uploads are performed through CloudinaryField; this storage is
    the fallback for plain FileField archives when Cloudinary is not wired in
    a given environment. It keeps the `cold/` namespace stable either way.
    """

    def __init__(self, **kwargs):
        kwargs.setdefault('location', settings.MEDIA_ROOT)
        super().__init__(**kwargs)


def r2_configured():
    return bool(getattr(settings, 'R2_BUCKET', '')
                and getattr(settings, 'R2_ACCESS_KEY_ID', '')
                and getattr(settings, 'R2_SECRET_ACCESS_KEY', '')
                and getattr(settings, 'R2_ENDPOINT_URL', ''))


def cloudinary_configured():
    return bool(getattr(settings, 'CLOUDINARY_STORAGE', {}).get('CLOUD_NAME'))


def hot_storage():
    """Existing media lives on Cloudinary; new uploads prefer R2 (D5)."""
    if r2_configured():
        return R2MediaStorage()
    if cloudinary_configured():
        from cloudinary_storage.storage import MediaCloudinaryStorage
        return MediaCloudinaryStorage()
    return FileSystemStorage()


class MediaRouter(Storage):
    """Route media by purpose: hot -> R2, cold/archive -> Cloudinary."""

    COLD_PREFIXES = ('cold/', 'archive/')

    def __init__(self):
        self._hot = hot_storage()
        self._cold = CloudinaryColdStorage()

    def _select(self, name):
        if str(name).startswith(self.COLD_PREFIXES):
            return self._cold
        return self._hot

    # -- required Storage API ------------------------------------------------
    def _open(self, name, mode='rb'):
        return self._select(name)._open(name, mode)

    def _save(self, name, content):
        return self._select(name)._save(name, content)

    # -- namespaced operations ----------------------------------------------
    def delete(self, name):
        return self._select(name).delete(name)

    def exists(self, name):
        return self._select(name).exists(name)

    def size(self, name):
        return self._select(name).size(name)

    def url(self, name):
        return self._select(name).url(name)

    def path(self, name):
        return self._select(name).path(name)

    def listdir(self, path):
        return self._hot.listdir(path)

    def get_modified_time(self, name):
        return self._select(name).get_modified_time(name)

    def get_created_time(self, name):
        return self._select(name).get_created_time(name)
