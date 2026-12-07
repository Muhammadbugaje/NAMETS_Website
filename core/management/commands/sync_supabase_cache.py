"""Refresh the Supabase content cache (see core/supabase_cache.py).

Usage:  python manage.py sync_supabase_cache

Copies every public catalogue payload (plus event/announcement/course
details) into Supabase so the SPA reads from Supabase first. Needs
SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in the environment; without the
service-role key it dry-runs and lists what would be synced.
"""
from django.core.management.base import BaseCommand

from core.supabase_cache import sync_all


class Command(BaseCommand):
    help = 'Sync public content into the Supabase cache table (hourly freshness).'

    def handle(self, *args, **options):
        keys, dry = sync_all()
        if dry:
            self.stdout.write(self.style.WARNING(
                'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured — dry run only. '
                'Keys that would sync: ' + ', '.join(keys)))
        else:
            self.stdout.write(self.style.SUCCESS(
                f'Synced {len(keys)} cache keys to Supabase: ' + ', '.join(keys)))
