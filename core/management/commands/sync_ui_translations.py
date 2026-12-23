"""Refresh daily-cached SPA translation bundles with Gemini.

Usage:
    python manage.py sync_ui_translations --all --if-stale
    python manage.py sync_ui_translations --lang ha --force

Safe to run from a Render cron job or manually. Without GEMINI_API_KEY it
exits without making network calls, leaving English fallback in place.
"""
from django.core.management.base import BaseCommand

from core import ui_i18n


class Command(BaseCommand):
    help = 'Generate daily-cached complete SPA translations using Gemini.'

    def add_arguments(self, parser):
        parser.add_argument('--lang', action='append', default=[],
                            help='Language code to refresh (repeatable).')
        parser.add_argument('--all', action='store_true',
                            help='Refresh every supported language.')
        parser.add_argument('--if-stale', action='store_true',
                            help='Skip languages whose cache is still fresh.')
        parser.add_argument('--force', action='store_true',
                            help='Ignore TTL and regenerate selected languages.')

    def handle(self, *args, **options):
        langs = [ui_i18n.normalize_lang(x) for x in options.get('lang', [])]
        langs = [x for x in langs if x]
        if options.get('all') or not langs:
            langs = list(ui_i18n.SUPPORTED_LANGS)
        if not ui_i18n.is_configured():
            self.stdout.write(self.style.WARNING(
                'GEMINI_API_KEY is not set; UI translations left unchanged.'))
            return
        catalog = ui_i18n.load_catalog()
        self.stdout.write(
            f'Catalogue: {catalog["count"]} strings · hash {catalog["hash"][:12]}')
        for lang in langs:
            row = ui_i18n._row_for(lang)
            if options.get('if_stale') and not ui_i18n.is_stale(row, catalog):
                self.stdout.write(f'{lang}: fresh, skipped')
                continue
            if (not options.get('force') and row is not None
                    and row.status == 'refreshing'
                    and ui_i18n._in_flight_recent(row)):
                self.stdout.write(f'{lang}: already refreshing in another worker')
                continue
            self.stdout.write(f'{lang}: generating…')
            result = ui_i18n.build_bundle(lang, force=options.get('force', False))
            if result is None:
                self.stdout.write(self.style.WARNING(f'{lang}: skipped (locked)'))
                continue
            count = len(result.strings or {})
            if result.status == 'ready':
                self.stdout.write(self.style.SUCCESS(
                    f'{lang}: ready · {count}/{result.source_count} strings'
                    + (f' · {result.last_error}' if result.last_error else '')))
            else:
                self.stderr.write(self.style.ERROR(
                    f'{lang}: {result.status} · {result.last_error or "failed"}'))
