from django.apps import AppConfig


class CoreConfig(AppConfig):
    name = 'core'

    def ready(self):
        # One save -> refresh only the Supabase cache rows it touches.
        from .cache_signals import connect_cache_signals
        connect_cache_signals()
        # Clean up Cloudinary/storage objects when media-bearing rows are
        # replaced or deleted (announcements, gallery, profiles, ...).
        from . import media_signals  # noqa: F401
