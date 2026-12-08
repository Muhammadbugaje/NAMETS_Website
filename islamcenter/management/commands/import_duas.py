from django.core.management.base import BaseCommand

from islamcenter.importers import import_duas


class Command(BaseCommand):
    help = 'Import Hisn al-Muslim duas (MIT).'

    def add_arguments(self, parser):
        parser.add_argument('--source', required=True, help='hisn_almuslim.json path.')
        parser.add_argument('--batch', default='')

    def handle(self, *args, **opts):
        result = import_duas(opts['source'], opts['batch'] or None)
        self.stdout.write(self.style.SUCCESS(
            f"Duas imported: {result['duas']} across "
            f"{result['categories']} categories (batch {result['batch']})."))
