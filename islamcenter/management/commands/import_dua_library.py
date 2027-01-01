from django.apps import apps
from django.core.management.base import BaseCommand
from django.db import transaction

from core.api_cache import start_new_library_generation
from islamcenter.dua_library import load

MODELS = ('DuaCategory', 'Dua', 'QuranAyah', 'QuranTranslation')


class Command(BaseCommand):
    help = 'Add the bundled dua library (Quran, Hisn al-Muslim style collections, graded hadith).'

    def handle(self, *args, **options):
        with transaction.atomic():
            added = load({name: apps.get_model('islamcenter', name) for name in MODELS})
        start_new_library_generation()
        self.stdout.write(self.style.SUCCESS(f'{added} duas added'))
