"""Import hadith books from a local hadith-json dataset checkout.

Source layout (fawazahmed0/hadith-json, db/by_book/the_9_books/<book>.json):
{name, metadata:{arabic:{title,author}, english:{title,author}},
 chapters:[{id, arabic, english}],
 hadiths:[{idInBook, chapterId, arabic, english:{narrator, text}}]}

Idempotent: collections/chapters are get-or-created, hadiths already
present (same collection + number_in_book) are skipped, so re-running
only fills gaps. New rows are publishable immediately.
"""
from django.core.management.base import BaseCommand

BOOKS = {
    'bukhari': ('bukhari', 'Sahih al-Bukhari', 'Sahih', 1),
    'muslim': ('muslim', 'Sahih Muslim', 'Sahih', 2),
    'nasai': ('nasai', 'Sunan an-Nasa’i', '', 3),
    'abudawud': ('abu-daud', 'Sunan Abu Dawud', '', 4),
    'tirmidhi': ('tirmidhi', 'Jami‘ at-Tirmidhi', '', 5),
    'ibnmajah': ('ibnu-majah', 'Sunan Ibn Majah', '', 6),
    'malik': ('malik', 'Muwatta Malik', '', 7),
    'darimi': ('darimi', 'Sunan ad-Darimi', '', 8),
    'ahmed': ('ahmad', 'Musnad Ahmad', '', 9),
}
BATCH = 'hadith-json-2026-12'


def _english_text(hadith):
    eng = hadith.get('english') or {}
    if isinstance(eng, str):
        return eng.strip()
    text = (eng.get('text') or '').strip()
    narrator = (eng.get('narrator') or '').strip()
    if narrator and text:
        return f'{narrator} {text}'
    return text


class Command(BaseCommand):
    help = 'Import hadith books (Arabic + English + chapters) from a hadith-json checkout.'

    def add_arguments(self, parser):
        parser.add_argument('--dir', default='/Users/macbookair/Downloads/github files/hadith-json-main/db/by_book/the_9_books')
        parser.add_argument('--books', default='', help='Comma-separated file stems, blank = all nine')

    def handle(self, *args, **options):
        import json
        import os

        from islamcenter.models import Hadith, HadithChapter, HadithCollection

        wanted = {b.strip() for b in options['books'].split(',') if b.strip()}
        total_created = 0
        for stem, (slug, default_name, grade, order) in BOOKS.items():
            if wanted and stem not in wanted:
                continue
            path = os.path.join(options['dir'], f'{stem}.json')
            if not os.path.exists(path):
                self.stdout.write(self.style.WARNING(f'missing {path}'))
                continue
            with open(path, encoding='utf-8') as fh:
                data = json.load(fh)
            meta = data.get('metadata') or {}
            name_en = ((meta.get('english') or {}).get('title') or default_name)
            name_ar = ((meta.get('arabic') or {}).get('title') or '')
            author = ((meta.get('english') or {}).get('author') or '')
            collection, _ = HadithCollection.objects.get_or_create(
                slug=slug,
                defaults={'name_en': name_en, 'name_ar': name_ar, 'author': author,
                          'authenticity': grade, 'order': order,
                          'license': 'Classical texts; dataset: hadith-json (fawazahmed0)'})
            if collection.name_en != name_en and slug == 'bukhari':
                collection.name_en = name_en
                collection.save(update_fields=['name_en'])

            chapters = {}
            for ch in data.get('chapters') or []:
                row, _ = HadithChapter.objects.get_or_create(
                    collection=collection, number=ch.get('id'),
                    defaults={'title_en': (ch.get('english') or '')[:300],
                              'title_ar': (ch.get('arabic') or '')[:300]})
                chapters[ch.get('id')] = row

            existing = set(Hadith.objects.filter(collection=collection)
                           .values_list('number_in_book', flat=True))
            fresh = []
            for h in data.get('hadiths') or []:
                number = h.get('idInBook')
                arabic = (h.get('arabic') or '').strip()
                if not number or not arabic or number in existing:
                    continue
                fresh.append(Hadith(
                    collection=collection,
                    chapter=chapters.get(h.get('chapterId')),
                    number_in_book=number,
                    arabic=arabic,
                    translation=_english_text(h),
                    grade=grade,
                    is_publishable=True,
                    import_batch=BATCH,
                ))
            created = 0
            import time
            from django.db import connection
            for i in range(0, len(fresh), 200):
                chunk = fresh[i:i + 200]
                for attempt in range(4):
                    try:
                        Hadith.objects.bulk_create(chunk)
                        break
                    except Exception:
                        if attempt == 3:
                            raise
                        try:
                            connection.close()
                        except Exception:
                            pass
                        time.sleep(3 * (attempt + 1))
                created += len(chunk)
            total_created += created
            self.stdout.write(self.style.SUCCESS(
                f'{slug}: {len(chapters)} chapters, {created} hadiths imported '
                f'({collection.hadiths.count()} total in collection)'))

        try:
            from core.supabase_cache import queue_refresh
            queue_refresh(['islam-hadith-collections', 'islam-hadith-daily', 'islam-stats', 'islam-modules'])
        except Exception:
            pass
        self.stdout.write(self.style.SUCCESS(f'Done. {total_created} hadiths imported.'))
