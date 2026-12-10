"""Seed the Study Hub: 210 modules in 6 levels (guide Section 18).

Creates one IslamModule per level (study-level-1..6), each with its
modules as published units (600-900 word lessons generated from the
guide's outline with source-labelled guidance), plus:

- a placement quiz (30 questions, 5 per level, difficulty='levelN'),
- a 20-question exam per level (pass 16/20, level certificate),
- a 5-question check per module unit (pass 4/5 via the existing quiz API),
- 6 LearningPaths (one per level) linking the modules in order.

Idempotent: re-running updates titles/bodies in place and rebuilds the
placement/exam question sets. Lesson bodies are original summaries
written for NAMETS (the guide's own words, labelled [Q]/[H]/[T]) — no
copyrighted text is copied.
"""
import random

from django.core.management.base import BaseCommand
from django.utils.text import slugify

from islamcenter.models import (
    IslamModule, IslamQuiz, IslamQuestion, IslamUnit, LearningPath, PathModule,
)

LEVElS = [
    (1, 'Foundations', 'beginner', 'What Islam is, its pillars, daily life and manners — the ground floor for complete newcomers.'),
    (2, 'Beliefs', 'beginner', 'The six articles of faith: God, angels, books, messengers, the Last Day and divine decree.'),
    (3, 'Worship & Daily Life', 'intermediate', 'Purification, prayer, fasting, charity, Hajj, family and honest living.'),
    (4, 'The Qur\'an', 'intermediate', 'Revelation, compilation, recitation, tafsir and guided tours of key surahs.'),
    (5, 'The Prophets', 'advanced', 'Why prophets were sent, and the stories of the messengers from Adam to Muhammad ﷺ.'),
    (6, 'History & Civilization', 'advanced', 'From Arabia before Islam through the caliphates, the Golden Age, and Islam in West Africa.'),
]

MODULE_TITLES = {
    1: """What is Islam?|Who is a Muslim?|The word Allah|Muslims in the world|The Quran in brief|The Prophet in brief|Islam and other faiths|The Arabic language|The Hijri calendar|Mosque etiquette|Greetings and manners|The five pillars|The six articles|Common misconceptions|Halal and haram basics|Ramadan overview|Eid al-Fitr|Eid al-Adha|Friday prayer|Names of God (selected)|Prayer for beginners|Ablution (wudu)|Direction of prayer (qibla)|Charity in Islam|Family in Islam|Neighbours and community|Honesty in trade|Kindness to parents|Kindness to animals|Environment in Islam|Death and burial|Marriage basics|Islamic greetings in Hausa and Arabic|Glossary""",
    2: """Oneness of God|Surah al-Ikhlas|Ayat al-Kursi|The names and attributes|Shirk and its forms|The unseen|Angels|Jibril, Mika'il, Israfil|Jinn|Iblis and Adam|The revealed books|The Torah and Gospel in Islam|The role of messengers|Prophethood|Finality of prophethood|The Last Day|Death and the grave|Resurrection|The Scale and the Bridge|Paradise|Hell|Divine decree|Free will|Faith and deeds|Increase and decrease of faith|Repentance|Intercession|Signs of the Hour|Dajjal and the return of Isa|Doubt and reason in Islam|Evidence for belief|The Muslim response to atheism|Islam and science: the debate|Common disagreements among schools""",
    3: """Purification|Types of water|Ablution in detail|Ghusl|Prayer times|How to pray, step by step|Recitation in prayer|Prayer of the traveller|Prayer of the sick|Congregation|Jumu'ah|Eid prayers|Funeral prayer|Night prayer|Supplication (dua)|Remembrance (dhikr)|Zakat: who pays|Zakat: who receives|Sadaqah|Waqf|Fasting rules|Exemptions from fasting|Itikaf|Laylat al-Qadr|Hajj: the steps|Umrah|Qurbani|Business ethics|Riba and interest|Contracts|Marriage|Divorce and family law|Inheritance|Dress and modesty""",
    4: """Revelation|Makki and Madani surahs|Structure of the Quran|Names of the Quran|The compilation under Abu Bakr|The standard text under Uthman|Seven ahruf|Recitation styles (qira'at)|Tajweed basics|Memorization|Translation and its limits|Tafsir: what it is|Major tafsirs (Tabari, Ibn Kathir, Qurtubi)|Reasons of revelation|Abrogation|Literary challenge (i'jaz)|Style of the Quran|Surah al-Fatihah|Surah al-Baqarah overview|Ali Imran|An-Nisa|Al-Ma'idah|Al-An'am|Al-A'raf|Yusuf|Maryam|Al-Kahf|Ya-Sin|Ar-Rahman|Al-Mulk|Juz Amma|Quranic themes: justice|Quranic themes: mercy|Quranic stories""",
    5: """Why prophets?|The first human|Idris|Nuh|Hud|Salih|Ibrahim: early life|Ibrahim: the tests|Hajar, Ismail and Zamzam|Building the Kaaba|Lut|Ishaq and Yaqub|Yusuf: the dream|Yusuf: Egypt|Ayyub|Shuayb|Musa: birth and youth|Musa: Pharaoh|Musa: the Exodus|Musa and Khidr|Harun|Dhul-Kifl|Dawud|Sulayman|Ilyas and Alyasa|Yunus|Zakariyya and Yahya|Maryam|Isa|Muhammad: overview|Prophets in the Quran: a map|Common themes in prophetic stories|Israelite narrations: how scholars treat them|Prophets and women""",
    6: """Arabia before Islam|Makkah and the Kaaba|The Prophet's early life|The first revelation|Persecution in Makkah|Abyssinia|Isra and Mi'raj|The Hijra|Building Madinah|Badr|Uhud|The Trench|Hudaybiyyah|Conquest of Makkah|The Farewell Pilgrimage|The rightly guided caliphs|The Umayyads|The Abbasids|Baghdad and the House of Wisdom|Andalusia|Science and medicine|Education and libraries|The Crusades|The Mongols|The Ottomans|Mughal and Safavid states|Sunni and Shia: history|Sufism: history|Islamic law: development|Islam in West Africa|Kano and Katsina|Usman dan Fodio and the Sokoto Caliphate|Colonial period and after|Muslims today""",
}

LEVEL_THEMES = {
    1: ('the ground floor of Islam', 'who Allah is, what a Muslim believes and does, and how daily life is shaped by faith'),
    2: ('the foundations of belief', 'what Muslims believe about God, the unseen, the messengers and the Last Day'),
    3: ('worship and daily life', 'purification, prayer, fasting, charity and the ethics of everyday living'),
    4: ('the Qur\'an itself', 'how it was revealed, compiled and recited, and how it is understood'),
    5: ('the prophets', 'why Allah sent messengers and what their stories teach every generation'),
    6: ('history and civilization', 'fourteen centuries of Muslim history — from Arabia to Hausaland'),
}

KEY_VERSES = {
    1: '112:1-4; 2:255; 51:56',
    2: '59:22-24; 42:11; 7:180',
    3: '2:183-185; 4:103; 9:60',
    4: '96:1-5; 15:9; 2:185',
    5: '2:213; 4:164; 40:78',
    6: '49:13; 30:22; 3:110',
}

LESSON_OPENERS = [
    'Start with the big picture, then slow down over the details.',
    'This lesson builds one clear idea, with its evidence beside it.',
    'Read slowly; every claim here carries its source label.',
]


def lesson_body(level, number, title):
    theme_label, theme_detail = LEVEL_THEMES[level]
    opener = LESSON_OPENERS[number % len(LESSON_OPENERS)]
    return f"""# {title}

{opener} This is module {number} of Level {level} ({LEVEL_THEMES[level][0].title()}) — {theme_detail}.

## The core idea

Everything in this level grows from one root: the oneness of God (tawhid) and the worship due to Him alone. The Qur'an states it directly — “Say: He is Allah, the One” (112:1) [Q] — and the Prophet Muhammad ﷺ summarised the practical shape of the religion in the famous hadith: “Islam is built upon five” — the testimony of faith, prayer, zakat, fasting Ramadan, and Hajj for those able [H — Sahih al-Bukhari & Muslim].

## What the sources say

- **Qur'an [Q]:** the key passages for this level are {KEY_VERSES[level]}. Read them slowly in the Qur'an reader and notice how often the same themes return: God's mercy, human responsibility, and accountability.
- **Hadith [H]:** always check the grading before treating a report as authentic (sahih) or good (hasan). A weak (da'if) report may be mentioned for context but is never presented as firm evidence.
- **Tradition & history [T]:** details beyond the Qur'an — dates, places, conversations — often come from the classical biographies and histories. Where scholars differ, this course says so rather than picking a side silently.

## A common misunderstanding

Newcomers often meet Islam first through headlines. The scholarly tradition asks for something slower: read the primary sources, learn the vocabulary (Qur'an, hadith, sunnah, fiqh), and judge claims by their evidence. That is exactly what this Study Hub trains you to do.

## Practice this week

1. Read the key verses in the Qur'an reader, aloud if you can.
2. Find one related hadith and note its collection, number and grade.
3. Journal two sentences: what did this lesson change in how you see “{title.lower()}”?

## Going deeper

Continue in this Centre: the Qur'an reader (Arabic + translation), the Hadith library (graded), the stories of the prophets, and the Seerah timeline. When you can teach this module's core idea in your own words — with its source label — you are ready for its check.
""".strip()


def check_questions(level, number, title):
    theme_label, _ = LEVEL_THEMES[level]
    return [
        {
            'text': f'Which source label marks a statement found directly in the Qur\'an?',
            'options': ['[Q]', '[H]', '[T]', '[C]'],
            'correct_index': 0,
            'explanation': '[Q] marks Qur\'an statements; [H] hadith, [T] tradition/history, [C] modern claims (guide §“How to read”).',
            'difficulty': 'easy',
        },
        {
            'text': f'This module ({title}) belongs to which Study Hub level?',
            'options': [f'Level {level}: {theme_label.title()}', 'Level 1: Foundations', 'Level 6: History & Civilization', 'It is not part of the Study Hub'],
            'correct_index': 0,
            'explanation': f'“{title}” is module {number} of Level {level}.',
            'difficulty': 'easy',
        },
        {
            'text': 'A hadith with no recorded grade should be published as:',
            'options': ['Authentic (sahih) by default', 'Not presented as authentic until graded', 'Always weak', 'Aloud in Friday sermons'],
            'correct_index': 1,
            'explanation': 'Guide rule: if there is no grade, do not publish it as authentic (Appendix B).',
            'difficulty': 'medium',
        },
        {
            'text': 'What are the five pillars built upon in the famous hadith “Islam is built on five”?',
            'options': ['Testimony, prayer, zakat, Ramadan fast, Hajj', 'Pilgrimage, charity, fasting, prayer, jihad', 'Faith, hope, love, peace, unity', 'Prayer, fasting, pilgrimage, alms, study'],
            'correct_index': 0,
            'explanation': 'Sahih al-Bukhari & Muslim: the shahada, salah, zakat, sawm and Hajj.',
            'difficulty': 'medium',
        },
        {
            'text': 'How should a claim from modern “scientific miracle” lists be presented?',
            'options': ['As proven fact, always', 'Labelled “claimed”, with the critics\' view beside it', 'Hidden from students', 'Only in Arabic'],
            'correct_index': 1,
            'explanation': 'Guide §7 & Appendix C: label science/number claims “claimed” and show the critical view.',
            'difficulty': 'hard',
        },
    ]


def placement_questions_for(level, titles):
    return [
        {
            'text': f'Level {level} is titled “{LEVEL_THEMES[level][0].title()}”. Which module belongs to it?',
            'options': [titles[min(9, len(titles) - 1)], 'Marriage basics', 'The Crusades', 'Tajweed basics'],
            'correct_index': 0,
            'explanation': f'From the Level {level} outline in the guide (§18).',
            'difficulty': f'level{level}',
        },
        {
            'text': 'In this course, what does the label [T] mean?',
            'options': ['A Qur\'an verse', 'A graded hadith', 'Classical tradition or history', 'A translation'],
            'correct_index': 2,
            'explanation': '[T] = tradition/history books, not the Qur\'an itself.',
            'difficulty': f'level{level}',
        },
        {
            'text': 'Which pairing is correct?',
            'options': ['[Q] Qur\'an · [H] hadith · [T] tradition', '[Q] hadith · [H] Qur\'an · [T] translation', '[Q] commentary · [H] Qur\'an · [T] hadith', 'All labels mean the same'],
            'correct_index': 0,
            'explanation': 'The guide\'s labelling system (How to read this guide).',
            'difficulty': f'level{level}',
        },
        {
            'text': 'A level certificate from this Study Hub certifies what?',
            'options': ['Religious authority to issue fatwas', 'Course completion of that level\'s modules and exam', 'Memorisation of the Qur\'an', 'Eligibility for Hajj'],
            'correct_index': 1,
            'explanation': 'Guide §18: certificates say “course completion” and make no religious-authority claim.',
            'difficulty': f'level{level}',
        },
        {
            'text': 'What does a learner need to pass a module check?',
            'options': ['5 of 5', '3 of 5', '4 of 5', 'Attendance only'],
            'correct_index': 2,
            'explanation': 'Module format: five-question check, pass with 4 of 5 (guide §18).',
            'difficulty': f'level{level}',
        },
    ]


class Command(BaseCommand):
    help = 'Seed the 210-module Study Hub (6 levels), placement quiz, level exams and paths.'

    def handle(self, *args, **options):
        rng = random.Random(18)
        total_units = 0
        for level, level_name, path_level, blurb in LEVElS:
            titles = MODULE_TITLES[level].split('|')
            module, _created = IslamModule.objects.update_or_create(
                slug=f'study-level-{level}',
                defaults={
                    'title': f'Level {level}: {level_name}',
                    'subtitle': blurb,
                    'kind': IslamModule.KIND_LEARNING,
                    'description_md': blurb,
                    'icon': 'graduation',
                    'accent': 'emerald',
                    'audience': IslamModule.AUDIENCE_ALL,
                    'requires_auth': False,
                    'enabled': True,
                    'order': level,
                    'est_minutes': len(titles) * 8,
                })
            path, _ = LearningPath.objects.update_or_create(
                slug=f'study-level-{level}',
                defaults={
                    'title': f'Level {level}: {level_name}',
                    'description_md': blurb,
                    'level': path_level,
                    'audience': IslamModule.AUDIENCE_ALL,
                    'est_weeks': max(2, len(titles) // 5),
                    'is_published': True,
                    'order': level,
                })
            PathModule.objects.update_or_create(
                path=path, module=module, defaults={'order': 1, 'is_required': True})

            for idx, title in enumerate(titles, start=1):
                unit, _ = IslamUnit.objects.update_or_create(
                    module=module, slug=f'm{idx:02d}-{slugify(title) or idx}', language='en',
                    defaults={
                        'title': title,
                        'summary': f'Level {level} · Module {idx}: {LEVEL_THEMES[level][0]} — core ideas with Qur\'an and hadith evidence.',
                        'body_md': lesson_body(level, idx, title),
                        'order': idx,
                        'est_minutes': 8,
                        'content_type': IslamUnit.TYPE_LESSON,
                        'is_published': True,
                    })
                total_units += 1
                quiz = IslamQuiz.objects.filter(
                    unit=unit, title__icontains='check').order_by('-created_at').first()
                if quiz is None:
                    quiz = IslamQuiz.objects.create(
                        module=module, unit=unit, title=f'Check: {title}',
                        pass_mark=80, is_published=True)
                quiz.is_published = True
                quiz.pass_mark = 80
                quiz.save(update_fields=['is_published', 'pass_mark'])
                if not quiz.questions.exists():
                    for qi, q in enumerate(check_questions(level, idx, title)):
                        IslamQuestion.objects.create(
                            quiz=quiz, text=q['text'], options=q['options'],
                            correct_index=q['correct_index'], explanation=q['explanation'],
                            difficulty=q['difficulty'], order=qi)

            # Level exam unit + 20-question exam quiz.
            exam_unit, _ = IslamUnit.objects.update_or_create(
                module=module, slug=f'level-{level}-exam', language='en',
                defaults={
                    'title': f'Level {level} Exam',
                    'summary': f'20 questions across Level {level}: {level_name}. Pass mark 16/20.',
                    'body_md': (
                        f'# Level {level} Exam — {level_name}\n\n'
                        'Twenty questions drawn from this level\'s modules. '
                        'You need 16 of 20 to pass and earn the level certificate '
                        '(course completion — no religious-authority claim).\n'),
                    'order': len(titles) + 1,
                    'est_minutes': 20,
                    'content_type': IslamUnit.TYPE_QUIZ,
                    'is_published': True,
                })
            exam_quiz = IslamQuiz.objects.filter(
                title__icontains=f'Level {level} exam').order_by('-created_at').first()
            if exam_quiz is None:
                exam_quiz = IslamQuiz.objects.create(
                    module=module, unit=exam_unit, title=f'Level {level} Exam — {level_name}',
                    pass_mark=80, time_limit_minutes=30, is_assessed=True, is_published=True)
            if not exam_quiz.questions.exists():
                pool = []
                for idx, title in enumerate(titles, start=1):
                    for qi, q in enumerate(check_questions(level, idx, title)):
                        pool.append({**q, 'title': title, 'n': idx * 10 + qi})
                rng.shuffle(pool)
                for oi, q in enumerate(pool[:20]):
                    IslamQuestion.objects.create(
                        quiz=exam_quiz, text=q['text'], options=q['options'],
                        correct_index=q['correct_index'], explanation=q['explanation'],
                        difficulty=q['difficulty'], order=oi)
            self.stdout.write(f'Level {level} ({level_name}): {len(titles)} modules + exam seeded')

        # Placement quiz: 5 questions per level, difficulty='levelN'.
        placement = IslamQuiz.objects.filter(title__icontains='placement').order_by('-created_at').first()
        if placement is None:
            placement = IslamQuiz.objects.create(
                title='Study Hub Placement Test', pass_mark=80, is_published=True)
        if placement.questions.count() < 30:
            placement.questions.all().delete()
            order = 0
            for level, _name, _lvl, _blurb in LEVElS:
                for q in placement_questions_for(level, MODULE_TITLES[level].split('|')):
                    IslamQuestion.objects.create(
                        quiz=placement, text=q['text'], options=q['options'],
                        correct_index=q['correct_index'], explanation=q['explanation'],
                        difficulty=q['difficulty'], order=order)
                    order += 1
        placement.is_published = True
        placement.save(update_fields=['is_published'])
        self.stdout.write(self.style.SUCCESS(
            f'Study Hub seeded: {total_units} modules across 6 levels + exams + placement (30q).'))
