from django.core.management.base import BaseCommand
from django.utils import timezone

from islamcenter.models import (
    Badge, IslamModule, IslamSource, IslamUnit, LearningPath, PathModule,
)

MODULES = [
    {
        'slug': 'quran', 'title': 'The Quran', 'kind': 'quran', 'icon': 'book-open',
        'accent': 'emerald', 'order': 1, 'est_minutes': 0,
        'subtitle': 'Read, listen and reflect — 114 surahs with translations and tafsir.',
        'description_md': (
            'The Book of Allah, presented with the Uthmani text, trusted translations, '
            'tafsir and recitation. Every ayah carries its reference.'
        ),
    },
    {
        'slug': 'hadith', 'title': 'Hadith', 'kind': 'hadith', 'icon': 'scroll',
        'accent': 'gold', 'order': 2,
        'subtitle': 'The sayings of the Prophet ﷺ, with grades shown in the scholars’ words.',
        'description_md': (
            'Browse the nine collections, read Arabic beside English, and see the grade '
            'recorded by the scholars. Only sound hadith enter a learning path.'
        ),
    },
    {
        'slug': 'sirah', 'title': 'Sirah', 'kind': 'sirah', 'icon': 'route',
        'accent': 'sand', 'order': 3,
        'subtitle': 'The life of the Prophet ﷺ, from the year of the elephant to the farewell.',
        'description_md': 'A sourced timeline of the Makkan and Madinan years.',
    },
    {
        'slug': 'prophets', 'title': 'The Prophets', 'kind': 'prophets', 'icon': 'users',
        'accent': 'sky', 'order': 4,
        'subtitle': 'Twenty-five prophets, from Adam to Muhammad ﷺ.',
        'description_md': 'Every paragraph is marked as Quran, Ibn Kathir or hadith.',
    },
    {
        'slug': 'tauheed', 'title': 'Tauheed', 'kind': 'tauheed', 'icon': 'compass',
        'accent': 'violet', 'order': 5,
        'subtitle': 'The oneness of Allah — the foundation of the deen.',
        'description_md': 'Tawhid al-rububiyyah, al-asma wa-sifat and al-ibadah.',
    },
    {
        'slug': 'fiqh', 'title': 'Fiqh', 'kind': 'fiqh', 'icon': 'scale',
        'accent': 'teal', 'order': 6,
        'subtitle': 'Worship and daily life, with the madhab named and the source shown.',
        'description_md': (
            'Rulings are labelled by school and reviewed by a NAMETS reviewer. '
            'We do not issue fatwas.'
        ),
    },
    {
        'slug': 'tajweed', 'title': 'Tajweed', 'kind': 'tajweed', 'icon': 'wave',
        'accent': 'rose', 'order': 7,
        'subtitle': 'Recite as it was revealed — rules, colours and practice.',
        'description_md': 'Rule-by-rule guidance with live annotation of the mushaf.',
    },
    {
        'slug': 'duas', 'title': 'Duas & Dhikr', 'kind': 'duas', 'icon': 'hands',
        'accent': 'amber', 'order': 8,
        'subtitle': 'Hisn al-Muslim and the adhkar of the day.',
        'description_md': 'Arabic, transliteration and translation, with references.',
    },
    {
        'slug': 'learn', 'title': 'Learning Paths', 'kind': 'learning', 'icon': 'graduation',
        'accent': 'emerald', 'order': 9,
        'subtitle': 'Structured study with quizzes, streaks and certificates.',
        'description_md': 'Begin with the foundations, then go as deep as you wish.',
    },
    {
        'slug': 'kids', 'title': 'Kids', 'kind': 'kids', 'icon': 'star',
        'accent': 'coral', 'order': 10, 'audience': 'kids',
        'subtitle': 'Stories, lessons and quizzes made for young learners.',
        'description_md': 'A gentler path through the prophets and the pillars.',
    },
]

BADGES = [
    ('first-lesson', 'First Step', 'Complete your first lesson', 'footsteps', 1),
    ('first-module', 'Module Complete', 'Finish every unit in a module', 'check', 2),
    ('seven-day', 'Seven Days', 'Learn for seven days in a row', 'flame', 3),
    ('thirty-day', 'Thirty Days', 'Learn for thirty days in a row', 'flame', 4),
    ('hundred-day', 'Hundred Days', 'Learn for one hundred days in a row', 'flame', 5),
    ('juz-amma', "Juz' ʿAmma", 'Memorise the thirtieth juz', 'book', 6),
    ('hafiz', 'Hafiz', 'Memorise the whole Quran', 'crown', 7),
    ('night-learner', 'Night Learner', 'Study in the last third of the night', 'moon', 8),
    ('ramadan-complete', 'Ramadan', 'Complete a Ramadan plan', 'star', 9),
    ('sirah-scholar', 'Sirah Scholar', 'Finish the Sirah path', 'route', 10),
    ('hadith-student', 'Hadith Student', 'Finish a hadith module', 'scroll', 11),
    ('fiqh-student', 'Fiqh Student', 'Finish a fiqh module', 'scale', 12),
    ('kids-star', 'Kids Star', 'Finish a kids lesson', 'star', 13),
    ('certified', 'Certified', 'Earn a NAMETS Islam Center certificate', 'award', 14),
]


class Command(BaseCommand):
    help = 'Seed the Islam Center modules, starter path and badges.'

    def handle(self, *args, **opts):
        now = timezone.now()
        for spec in MODULES:
            IslamModule.objects.update_or_create(
                slug=spec['slug'],
                defaults={
                    'title': spec['title'],
                    'subtitle': spec.get('subtitle', ''),
                    'kind': spec['kind'],
                    'description_md': spec.get('description_md', ''),
                    'icon': spec.get('icon', 'book'),
                    'accent': spec.get('accent', 'emerald'),
                    'audience': spec.get('audience', 'all'),
                    'enabled': True,
                    'order': spec.get('order', 0),
                    'est_minutes': spec.get('est_minutes', 0),
                    'published_at': now,
                },
            )

        for slug, title, desc, icon, order in BADGES:
            Badge.objects.update_or_create(
                slug=slug,
                defaults={'title': title, 'description': desc, 'icon': icon, 'order': order},
            )

        path, _ = LearningPath.objects.update_or_create(
            slug='foundations',
            defaults={
                'title': 'Foundations of Islam',
                'description_md': (
                    'A six-week introduction to the deen: who Allah is, how the Quran '
                    'was revealed, what a hadith is, how worship is practised, and the '
                    'life of the Prophet ﷺ.'
                ),
                'level': 'beginner',
                'audience': 'all',
                'est_weeks': 6,
                'is_published': True,
                'order': 1,
            },
        )
        for order, module_slug in enumerate(
                ['tauheed', 'quran', 'hadith', 'fiqh', 'sirah'], start=1):
            module = IslamModule.objects.filter(slug=module_slug).first()
            if module:
                PathModule.objects.update_or_create(
                    path=path, module=module, defaults={'order': order})

        self._starter_units()
        self.stdout.write(self.style.SUCCESS(
            'Islam Center seeded: modules, badges, foundations path.'))

    def _starter_units(self):
        quran = IslamModule.objects.filter(slug='quran').first()
        tauheed = IslamModule.objects.filter(slug='tauheed').first()
        hadith = IslamModule.objects.filter(slug='hadith').first()

        source_quran, _ = IslamSource.objects.get_or_create(
            kind='quran', citation='Surah Al-Fatihah 1:1–7',
            defaults={'grade': 'quran', 'license': 'Tanzil CC BY 3.0'})
        source_tawhid, _ = IslamSource.objects.get_or_create(
            kind='quran', citation='Surah Al-Ikhlas 112:1–4',
            defaults={'grade': 'quran', 'license': 'Tanzil CC BY 3.0'})
        source_hadith, _ = IslamSource.objects.get_or_create(
            kind='hadith', citation='Sahih al-Bukhari 1; Sahih Muslim 1907',
            defaults={'grade': 'sahih', 'publisher': 'sunnah.com',
                      'url': 'https://sunnah.com/bukhari:1'})

        if quran:
            unit, _ = IslamUnit.objects.update_or_create(
                module=quran, slug='al-fatihah', language='en',
                defaults={
                    'title': 'Surah Al-Fatihah: the opening',
                    'summary': 'The seven verses recited in every prayer.',
                    'content_type': 'lesson',
                    'est_minutes': 6,
                    'order': 1,
                    'is_published': True,
                    'published_at': timezone.now(),
                    'body_md': (
                        'Al-Fatihah is recited in every unit of prayer. It begins with '
                        'praise of Allah, affirms His mercy, and asks for guidance.\n\n'
                        'Read the seven verses in the Quran reader, then listen to a '
                        'recitation and follow the translation.'
                    ),
                },
            )
            unit.blocks.update_or_create(
                order=1, defaults={'kind': 'ayah', 'source': source_quran,
                                   'payload': {'surah': 1, 'ayah_start': 1, 'ayah_end': 7}})

        if tauheed:
            unit, _ = IslamUnit.objects.update_or_create(
                module=tauheed, slug='who-is-allah', language='en',
                defaults={
                    'title': 'Who is Allah?',
                    'summary': 'Tawhid begins with knowing the One who created us.',
                    'content_type': 'lesson',
                    'est_minutes': 5,
                    'order': 1,
                    'is_published': True,
                    'published_at': timezone.now(),
                    'body_md': (
                        'Allah is One, without partner, and nothing is like Him. '
                        'Surah Al-Ikhlas states this in four verses.\n\n'
                        'This is the foundation the whole deen is built on.'
                    ),
                },
            )
            unit.blocks.update_or_create(
                order=1, defaults={'kind': 'ayah', 'source': source_tawhid,
                                   'payload': {'surah': 112, 'ayah_start': 1, 'ayah_end': 4}})

        if hadith:
            unit, _ = IslamUnit.objects.update_or_create(
                module=hadith, slug='what-is-hadith', language='en',
                defaults={
                    'title': 'What is a hadith?',
                    'summary': 'The Prophet’s words, actions and approvals.',
                    'content_type': 'lesson',
                    'est_minutes': 5,
                    'order': 1,
                    'is_published': True,
                    'published_at': timezone.now(),
                    'body_md': (
                        'A hadith is a report of what the Prophet ﷺ said, did, or '
                        'approved. The first hadith in Sahih al-Bukhari is about intention: '
                        'actions are judged by their intentions.\n\n'
                        'Every hadith in this Center shows its grade in the scholars’ words.'
                    ),
                },
            )
            unit.blocks.update_or_create(
                order=1, defaults={'kind': 'hadith', 'source': source_hadith,
                                   'payload': {'collection': 'bukhari', 'number': 1}})
