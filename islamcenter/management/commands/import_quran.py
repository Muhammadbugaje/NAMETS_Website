from django.core.management.base import BaseCommand

from islamcenter.importers import import_quran


class Command(BaseCommand):
    help = 'Import Quran surahs, ayahs and the bundled English translation.'

    def add_arguments(self, parser):
        parser.add_argument('--source', required=True,
                            help='Directory containing metadata.json and surah/.')
        parser.add_argument('--batch', default='')

    def handle(self, *args, **opts):
        result = import_quran(opts['source'], opts['batch'] or None)
        self.stdout.write(self.style.SUCCESS(
            f"Quran imported: {result['surahs']} surahs, "
            f"{result['ayahs']} new ayahs, "
            f"{result['translations']} translations (batch {result['batch']})."))
