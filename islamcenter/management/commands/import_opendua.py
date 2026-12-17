import json
from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import transaction

from islamcenter.dua_titles import english_dua_title
from islamcenter.models import Dua, DuaCategory

CATEGORY_RULES = [
    ('janaza', 'Funeral & Condolence', 'الجنازة والتعزية',
     ['funeral', 'dead', 'grave', 'bereaved', 'burying', 'terminally', 'closing the eyes',
      'tragedy', 'condolence', 'visiting the graves']),
    ('marriage', 'Marriage & Intimacy', 'الزواج والحميمية',
     ['groom', 'wedding', 'intercourse', 'new parents', 'buying an animal']),
    ('knowledge', 'Knowledge & Study', 'العلم والدراسة',
     ['recitation', 'sacred area', 'hajj', 'umrah', 'pilgrim', 'arafat', 'muzdalifah',
      'mina', 'black stone', 'safa', 'marwah']),
    ('morning-evening', 'Morning & Evening', 'أذكار الصباح والمساء',
     ['morning', 'evening', 'wake up', 'wake', 'night', 'dawn', 'cock', 'dog barking']),
    ('prayer', 'Prayer & Purification', 'الصلاة والطهارة',
     ['prayer', 'athan', 'ablution', 'mosque', 'ruki', 'sujood', 'tashahhud', 'witr',
      'qunut', 'prostrating', 'recitation of the', 'entering the mosque', 'leaving the mosque',
      'beginning of the prayer', 'after completing the prayer', 'after the final']),
    ('food', 'Food & Drink', 'الطعام والشراب',
     ['eating', 'food', 'drink', 'fast', 'break', 'dates', 'dinner', 'host', 'fasting']),
    ('travel', 'Travel & Journey', 'السفر',
     ['travel', 'journey', 'vehicle', 'town', 'city', 'market', 'returning', 'leaving',
      'entering a', 'layover', 'riding', 'mount']),
    ('home', 'Home & Clothing', 'البيت واللباس',
     ['home', 'house', 'garment', 'clothes', 'undress', 'restroom', 'toilet', 'sleeping',
      'sleep', 'wake', 'bed', 'dream', 'entering the home', 'leaving the home']),
    ('distress', 'Distress & Protection', 'الهم والحماية',
     ['worry', 'grief', 'anguish', 'fear', 'frightened', 'doubt', 'debt', 'satan', 'devil',
      'sin', 'difficult', 'dislike', 'misfortune', 'anger', 'pain', 'evil eye', 'surprised',
      'startled', 'enemy', 'adversary', 'ruler', 'oppression', 'anxiety', 'lonely',
      'depressed', 'bad dream', 'nightmare', 'distractions']),
    ('forgiveness', 'Forgiveness & Repentance', 'الاستغفار والتوبة',
     ['forgive', 'repent', 'forgiveness', 'sin']),
    ('praise', 'Praise & Gratitude', 'الحمد والشكر',
     ['praise', 'glorif', 'magnif', 'remember', 'excellence', 'salam', 'greetings',
      'allahu akbar', 'blessings on the prophet', 'cock', 'donkey']),
    ('family', 'Family & Social', 'الأهل والمجتمع',
     ['parent', 'child', 'sick', 'visit', 'congratulations', 'wealth', 'loan', 'money',
      'good to you', 'praise another', 'assembly', 'community', 'etiquette', 'goodness',
      'shirk', 'portent', 'misfortune', 'ill']),
    ('illness', 'Illness & Healing', 'المرض والشفاء',
     ['sick', 'ill', 'pain', 'healing', 'disease', 'body']),
]


def _category(title: str) -> str:
    t = (title or '').lower()
    for slug, _en, _ar, keys in CATEGORY_RULES:
        if any(k in t for k in keys):
            return slug
    return 'general'


def _collect_duas(entry: dict) -> list[dict]:
    seen = set()
    out = []
    for var in entry.get('variations') or []:
        for step in var.get('steps') or []:
            for item in step.get('items') or []:
                d = item.get('dua') or {}
                arabic = (d.get('arabic') or '').strip()
                if not arabic or arabic in seen:
                    continue
                seen.add(arabic)
                out.append({
                    'arabic': arabic,
                    'transliteration': (d.get('transliteration') or '').strip(),
                    'translation': (d.get('translation') or '').strip(),
                    'references': list(d.get('references') or []),
                })
    return out


class Command(BaseCommand):
    help = 'Import the Open Dua (Hisn al-Muslim) catalogue JSON into the Dua table.'

    def add_arguments(self, parser):
        parser.add_argument('--source', required=True, help='Path to catalogue.json')

    def handle(self, *args, **opts):
        source = Path(opts['source'])
        if not source.exists():
            raise SystemExit(f'file not found: {source}')
        data = json.loads(source.read_text(encoding='utf-8'))
        chapters = {c['id']: c for c in data.get('chapters', [])}
        entries = data.get('entries', [])

        cats = {}
        for c in DuaCategory.objects.all():
            cats[c.slug] = c
        for slug, en, ar, _keys in CATEGORY_RULES:
            if slug not in cats:
                cats[slug], _ = DuaCategory.objects.get_or_create(
                    slug=slug,
                    defaults={'title': en, 'title_ar': ar, 'order': len(cats)},
                )
        if 'general' not in cats:
            cats['general'], _ = DuaCategory.objects.get_or_create(
                slug='general',
                defaults={'title': 'General Duas', 'title_ar': 'أدعية عامة', 'order': 99},
            )

        existing = {d.title: d for d in Dua.objects.all()}

        to_create = []
        to_update = []
        created = 0
        updated = 0

        with transaction.atomic():
            for idx, entry in enumerate(entries):
                chapter = chapters.get(entry.get('chapterId') or '', {})
                chapter_title = chapter.get('title') or entry.get('title') or ''
                title = (entry.get('title') or chapter_title or '').strip()
                title = (english_dua_title(title) or title)[:200]
                if not title:
                    continue

                duas = _collect_duas(entry)
                if not duas:
                    continue

                arabic = '\n\n'.join(d['arabic'] for d in duas)
                translit = '\n\n'.join(d['transliteration'] for d in duas if d['transliteration'])
                translation = '\n\n'.join(d['translation'] for d in duas if d['translation'])

                refs = []
                src = entry.get('sourceReference')
                if src:
                    refs.append(f'Hisn al-Muslim {src}')
                for d in duas:
                    for r in d.get('references') or []:
                        if r and r not in refs:
                            refs.append(str(r))
                for r in (entry.get('references') or []):
                    if r and r not in refs:
                        refs.append(str(r))
                reference = ' | '.join(refs)[:300]

                slug = _category(chapter_title or title)
                cat = cats.get(slug) or cats['general']

                if title in existing:
                    obj = existing[title]
                    obj.category = cat
                    obj.arabic = arabic
                    obj.transliteration = translit
                    obj.translation = translation
                    obj.reference = reference
                    obj.order = idx
                    to_update.append(obj)
                    updated += 1
                else:
                    to_create.append(Dua(
                        title=title,
                        category=cat,
                        arabic=arabic,
                        transliteration=translit,
                        translation=translation,
                        reference=reference,
                        order=idx,
                    ))
                    created += 1

            if to_create:
                Dua.objects.bulk_create(to_create, batch_size=50)
            if to_update:
                Dua.objects.bulk_update(
                    to_update,
                    ['category', 'arabic', 'transliteration', 'translation', 'reference', 'order'],
                    batch_size=50,
                )

        self.stdout.write(self.style.SUCCESS(
            f'Open Dua import done: {created} created, {updated} updated '
            f'({len(entries)} entries) across {len(cats)} categories.'))