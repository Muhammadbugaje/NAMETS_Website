from django.core.management.base import BaseCommand

from islamcenter.importers import HADITH_BOOKS, import_hadith


class Command(BaseCommand):
    help = 'Import the ISC hadith-json 9-book dataset.'

    def add_arguments(self, parser):
        parser.add_argument('--source', required=True,
                            help='Repo root or the_9_books directory.')
        parser.add_argument('--books', default='',
                            help=f"Comma list; one of {', '.join(HADITH_BOOKS)}.")
        parser.add_argument('--batch', default='')

    def handle(self, *args, **opts):
        books = [b.strip() for b in opts['books'].split(',') if b.strip()] or None
        result = import_hadith(opts['source'], books, opts['batch'] or None)
        self.stdout.write(self.style.SUCCESS(
            f"Hadith imported: {result['books']} books, "
            f"{result['chapters']} chapters, {result['hadiths']} hadith "
            f"(batch {result['batch']})."))
