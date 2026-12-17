from django.core.management.base import BaseCommand

from islamcenter.dua_titles import ALL_TITLES_EN, english_dua_title
from islamcenter.models import Dua


class Command(BaseCommand):
    help = 'Replace Arabic Hisn al-Muslim headings with their English titles.'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true')

    def handle(self, *args, **opts):
        updated = 0
        unmatched = []
        for dua in Dua.objects.all().order_by('order', 'id'):
            english = english_dua_title(dua.title)
            if not english or english == dua.title:
                if dua.title not in ALL_TITLES_EN.values():
                    unmatched.append(dua.title)
                continue
            if not opts['dry_run']:
                dua.title = english[:200]
                dua.save(update_fields=['title'])
            updated += 1
        verb = 'Would update' if opts['dry_run'] else 'Updated'
        self.stdout.write(self.style.SUCCESS(
            f'{verb} {updated} dua titles to English ({len(unmatched)} already English or unknown).'))
        for title in unmatched[:10]:
            self.stdout.write(f'  unmatched: {title}')
