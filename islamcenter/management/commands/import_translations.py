from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from islamcenter.models import QuranAyah, QuranEdition, QuranTafsir, QuranTranslation
from islamcenter.translation_dumps import read_dump

TAFSIR_SLUGS = {'ar.muyassar', 'ar.jalalayn', 'ar.muyassar.tafsir'}

# Tanzil distributes these for non-commercial use with attribution. We record
# that here rather than claiming a blanket licence that does not exist.
LICENCE = 'Tanzil.net terms — attribution required, non-commercial use'


class Command(BaseCommand):
    help = 'Import Quran translations / tafsir from Tanzil-style SQL dumps.'

    def add_arguments(self, parser):
        parser.add_argument('paths', nargs='+', help='One or more .sql dumps.')
        parser.add_argument('--kind', choices=['auto', 'translation', 'tafsir'], default='auto')
        parser.add_argument('--disable', action='store_true',
                            help='Import but hide the edition from readers.')

    def handle(self, *args, **opts):
        dumps = []
        for raw in opts['paths']:
            p = Path(raw).expanduser()
            if not p.exists():
                raise CommandError(f'Not found: {p}')
            dumps.append(p)

        ayahs = {(a.surah.number, a.number): a for a in QuranAyah.objects.select_related('surah')}
        if not ayahs:
            raise CommandError('No ayahs in the database. Run import_quran first.')

        for path in dumps:
            meta = read_dump(path)
            slug = (meta.get('slug') or path.stem).strip()
            kind = opts['kind']
            if kind == 'auto':
                kind = 'tafsir' if slug in TAFSIR_SLUGS or path.stem in TAFSIR_SLUGS else 'translation'

            edition, _ = QuranEdition.objects.update_or_create(
                slug=slug,
                defaults={
                    'kind': kind,
                    'language': meta.get('language_code', 'en'),
                    'name': meta.get('name') or slug,
                    'translator': meta.get('translator', ''),
                    'publisher': 'Tanzil.net',
                    'license': LICENCE,
                    'source_url': 'https://tanzil.net/trans/',
                    'enabled': not opts['disable'],
                },
            )

            rows = meta['rows']
            missing = 0
            payload = []
            for (surah, number), text in rows.items():
                ayah = ayahs.get((surah, number))
                if ayah is None:
                    missing += 1
                    continue
                payload.append((edition, ayah, text))

            with transaction.atomic():
                if kind == 'tafsir':
                    QuranTafsir.objects.filter(edition=edition).delete()
                    QuranTafsir.objects.bulk_create(
                        [QuranTafsir(edition=e, ayah=a, text=t) for e, a, t in payload],
                        batch_size=2000,
                    )
                else:
                    QuranTranslation.objects.filter(edition=edition).delete()
                    QuranTranslation.objects.bulk_create(
                        [QuranTranslation(edition=e, ayah=a, text=t) for e, a, t in payload],
                        batch_size=2000,
                    )

            self.stdout.write(self.style.SUCCESS(
                f'{slug}: {len(payload)} rows as {kind}'
                + (f' ({missing} unmatched)' if missing else '')
                + ('' if edition.enabled else ' [disabled]')))
