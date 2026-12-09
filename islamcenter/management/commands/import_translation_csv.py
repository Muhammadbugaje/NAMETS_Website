"""Import an English translation CSV (QuranEnc format) as a QuranEdition.

CSV layout (quranenc export): a quoted comment block, then a header row
``id,sura,aya,translation,footnotes`` followed by one row per ayah.
Idempotent per (edition, ayah): existing translations are updated.
"""
import csv
import io

from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = 'Import a QuranEnc translation CSV as a new QuranEdition.'

    def add_arguments(self, parser):
        parser.add_argument('csv_path')
        parser.add_argument('--slug', default='en.rwwad')
        parser.add_argument('--name', default='English — Rwwad (QuranEnc)')
        parser.add_argument('--language', default='en')

    def handle(self, *args, **options):
        from islamcenter.models import QuranAyah, QuranEdition, QuranTranslation

        with open(options['csv_path'], encoding='utf-8') as fh:
            raw = fh.read()
        reader = csv.reader(io.StringIO(raw))
        rows = [r for r in reader if r and r[0].strip() != 'id' and len(r) >= 4]
        edition, created = QuranEdition.objects.get_or_create(
            slug=options['slug'],
            defaults={'kind': QuranEdition.KIND_TRANSLATION,
                      'language': options['language'],
                      'name': options['name'], 'enabled': True})
        if not created and edition.name != options['name']:
            edition.name = options['name']
            edition.save(update_fields=['name'])
        ayah_ids = {(s, a): pk for pk, s, a in
                    QuranAyah.objects.values_list('id', 'surah__number', 'number')}
        existing = {t.ayah_id: t for t in
                    QuranTranslation.objects.filter(edition=edition).select_related('ayah')}
        to_create, to_update = [], []
        skipped = 0
        for row in rows:
            try:
                sura, aya = int(row[1]), int(row[2])
            except (TypeError, ValueError, IndexError):
                continue
            ayah_id = ayah_ids.get((sura, aya))
            if not ayah_id:
                skipped += 1
                continue
            text = (row[3] or '').strip()
            footnotes = (row[4] or '').strip() if len(row) > 4 else ''
            current = existing.get(ayah_id)
            if current is None:
                to_create.append(QuranTranslation(
                    edition=edition, ayah_id=ayah_id, text=text, footnotes=footnotes[:4000]))
            elif current.text != text or current.footnotes != footnotes[:4000]:
                current.text = text
                current.footnotes = footnotes[:4000]
                to_update.append(current)
        for i in range(0, len(to_create), 500):
            QuranTranslation.objects.bulk_create(to_create[i:i + 500])
        if to_update:
            QuranTranslation.objects.bulk_update(to_update, ['text', 'footnotes'])
        self.stdout.write(self.style.SUCCESS(
            f'{edition.slug}: {created and "created" or "updated"} — '
            f'{len(to_create)} translations added, {len(to_update)} updated, {skipped} skipped'))
