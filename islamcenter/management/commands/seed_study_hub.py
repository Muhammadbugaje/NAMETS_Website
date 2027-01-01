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
import json
import random
from pathlib import Path

from django.core.management.base import BaseCommand
from django.utils.text import slugify

from islamcenter.lesson_packs import get_pack, quiz_items, render_body
from islamcenter.study_content import LEVEL_DEEP, NOTES as MODULE_NOTES
from islamcenter.models import (
    IslamBlock, IslamGlossaryTerm, IslamModule, IslamQuestion, IslamQuiz,
    IslamSource, IslamUnit, LearningPath, PathModule,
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
    2: """Oneness of God|Surah al-Ikhlas|Ayat al-Kursi|The names and attributes|Shirk and its forms|The unseen|Angels|Jibril, Mika'il, Israfil|Jinn|Iblis and Adam|The revealed books|The Torah and Gospel in Islam|The role of messengers|Prophethood|Finality of prophethood|The Last Day|Death and the grave|Resurrection|The Scale and the Bridge|Paradise|Hell|Divine decree|Free will|Faith and deeds|Increase and decrease of faith|Repentance|Intercession|Signs of the Hour|Dajjal and the return of Isa|Doubt and reason in Islam|Evidence for belief|The Muslim response to atheism|Islam and science: the debate|Common disagreements among schools|The conditions of the shahadah""",
    3: """Purification|Types of water|Ablution in detail|Ghusl|Prayer times|How to pray, step by step|Recitation in prayer|Prayer of the traveller|Prayer of the sick|Congregation|Jumu'ah|Eid prayers|Funeral prayer|Night prayer|Supplication (dua)|Remembrance (dhikr)|Zakat: who pays|Zakat: who receives|Sadaqah|Waqf|Fasting rules|Exemptions from fasting|Itikaf|Laylat al-Qadr|Hajj: the steps|Umrah|Qurbani|Business ethics|Riba and interest|Contracts|Marriage|Divorce and family law|Inheritance|Dress and modesty""",
    4: """Revelation|Makki and Madani surahs|Structure of the Quran|Names of the Quran|The compilation under Abu Bakr|The standard text under Uthman|Seven ahruf|Recitation styles (qira'at)|Tajweed basics|Memorization|Translation and its limits|Tafsir: what it is|Major tafsirs (Tabari, Ibn Kathir, Qurtubi)|Reasons of revelation|Abrogation|Literary challenge (i'jaz)|Style of the Quran|Surah al-Fatihah|Surah al-Baqarah overview|Ali Imran|An-Nisa|Al-Ma'idah|Al-An'am|Al-A'raf|Yusuf|Maryam|Al-Kahf|Ya-Sin|Ar-Rahman|Al-Mulk|Juz Amma|Quranic themes: justice|Quranic themes: mercy|Quranic stories|Tajweed: noon and meem|Tajweed: the long vowels""",
    5: """Why prophets?|The first human|Idris|Nuh|Hud|Salih|Ibrahim: early life|Ibrahim: the tests|Hajar, Ismail and Zamzam|Building the Kaaba|Lut|Ishaq and Yaqub|Yusuf: the dream|Yusuf: Egypt|Ayyub|Shuayb|Musa: birth and youth|Musa: Pharaoh|Musa: the Exodus|Musa and Khidr|Harun|Dhul-Kifl|Dawud|Sulayman|Ilyas and Alyasa|Yunus|Zakariyya and Yahya|Maryam|Isa|Muhammad: overview|Prophets in the Quran: a map|Common themes in prophetic stories|Israelite narrations: how scholars treat them|Prophets and women""",
    6: """Arabia before Islam|Makkah and the Kaaba|The Prophet's early life|The first revelation|Persecution in Makkah|Abyssinia|Isra and Mi'raj|The Hijra|Building Madinah|Badr|Uhud|The Trench|Hudaybiyyah|Conquest of Makkah|The Farewell Pilgrimage|The rightly guided caliphs|The Umayyads|The Abbasids|Baghdad and the House of Wisdom|Andalusia|Science and medicine|Education and libraries|The Crusades|The Mongols|The Ottomans|Mughal and Safavid states|Sunni and Shia: history|Sufism: history|Islamic law: development|Islam in West Africa|Kano and Katsina|Usman dan Fodio and the Sokoto Caliphate|Colonial period and after|Muslims today|The Prophet's ancestors|Scholars and manuscripts of our region""",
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

# Two Qur'anic spotlights per level: every module opens with real revelation,
# not a paraphrase. Alternating by module number gives the course variety
# without pretending that a single verse exhausts the topic.
VERSE_SPOTLIGHT = {
    1: [
        ('وَمَا خَلَقْتُ الْجِنَّ وَالْإِنسَ إِلَّا لِيَعْبُدُونِ',
         'And I did not create the jinn and mankind except to worship Me.',
         '51:56',
         'Worship is the purpose of the human project, not a compartment added to it.'),
        ('فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ',
         'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
         '2:152',
         'Remembrance is a relationship with a response: the servant turns, and Allah turns toward him.'),
    ],
    2: [
        ('لَيْسَ كَمِثْلِهِ شَيْءٌ وَهُوَ السَّمِيعُ الْبَصِيرُ',
         'There is nothing like Him, and He is the Hearing, the Seeing.',
         '42:11',
         'The verse holds two truths together: Allah is utterly unlike creation, and He is nearer to us than any image could suggest.'),
        ('آمَنَ الرَّسُولُ بِمَا أُنزِلَ إِلَيْهِ مِن رَّبِّهِ وَالْمُؤْمِنُونَ',
         'The Messenger has believed in what was revealed to him from his Lord, and so have the believers.',
         '2:285',
         'Belief is received, not invented: the heart accepts what the Messenger received and then lives from it.'),
    ],
    3: [
        ('إِنَّ الصَّلَاةَ تَنْهَىٰ عَنِ الْفَحْشَاءِ وَالْمُنكَرِ',
         'Indeed, prayer prohibits immorality and wrongdoing.',
         '29:45',
         'The measure of prayer is not only that it was performed, but what it prevented.'),
        ('يَا أَيُّهَا الَّذِينَ آمَنُوا كُتِبَ عَلَيْكُمُ الصِّيَامُ كَمَا كُتِبَ عَلَى الَّذِينَ مِن قَبْلِكُمْ لَعَلَّكُمْ تَتَّقُونَ',
         'O you who have believed, fasting is decreed upon you as it was decreed upon those before you, that you may become righteous.',
         '2:183',
         'The aim is not hunger for its own sake; it is the training of desire into restraint.'),
    ],
    4: [
        ('إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ',
         'Indeed, it is We who sent down the Qur’an, and indeed, We will be its guardian.',
         '15:9',
         'The preservation of the text is a divine promise worked through human hands: memory, writing, recitation and scholarship.'),
        ('اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ ۝ خَلَقَ الْإِنسَانَ مِنْ عَلَقٍ',
         'Read in the name of your Lord who created — created man from a clinging substance.',
         '96:1-2',
         'The first word of revelation joins reading to the name of the Creator: knowledge is received in His presence.'),
    ],
    5: [
        ('وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِّلْعَالَمِينَ',
         'And We have not sent you except as a mercy to the worlds.',
         '21:107',
         'The prophetic mission is measured by mercy, not by the noise of its opponents.'),
        ('لَقَدْ كَانَ فِي قَصَصِهِمْ عِبْرَةٌ لِّأُولِي الْأَلْبَابِ',
         'There was certainly in their stories a lesson for those of understanding.',
         '12:111',
         'A prophet’s story is not nostalgia; it is a mirror in which the reader sees his own choices.'),
    ],
    6: [
        ('يَا أَيُّهَا النَّاسُ إِنَّا خَلَقْنَاكُم مِّن ذَكَرٍ وَأُنثَى وَجَعَلْنَاكُمْ شُعُوبًا وَقَبَائِلَ لِتَعَارَفُوا إِنَّ أَكْرَمَكُمْ عِندَ اللَّهِ أَتْقَاكُمْ',
         'O mankind, indeed We have created you from male and female and made you peoples and tribes that you may know one another. Indeed, the most noble of you in the sight of Allah is the most righteous of you.',
         '49:13',
         'Difference is designed for recognition, not hierarchy; the only rank that survives is taqwa.'),
        ('كُنتُمْ خَيْرَ أُمَّةٍ أُخْرِجَتْ لِلنَّاسِ تَأْمُرُونَ بِالْمَعْرُوفِ وَتَنْهَوْنَ عَنِ الْمُنكَرِ وَتُؤْمِنُونَ بِاللَّهِ',
         'You are the best nation produced for mankind — you enjoin what is right, forbid what is wrong, and believe in Allah.',
         '3:110',
         'The community’s excellence is conditional on its work: truth, restraint and faith together.'),
    ],
}

HADITH_SPOTLIGHT = {
    1: ('Actions are judged by intentions, and every person will have what he intended.',
        'Sahih al-Bukhari 1; Sahih Muslim 1907',
        'The smallest act becomes large when it is offered for Allah; the largest act shrinks when it is performed for show.'),
    2: ('Faith has more than sixty branches, and modesty is a branch of faith.',
        'Sahih al-Bukhari 9; Sahih Muslim 35',
        'Belief is not a single feeling but a tree: root, trunk and branches, each one visible in conduct.'),
    3: ('The most complete of the believers in faith are those best in character.',
        'Jami‘ al-Tirmidhi 1162 — graded sahih',
        'Worship that leaves the character harsh has not yet reached its purpose.'),
    4: ('The best of you is the one who learns the Qur’an and teaches it.',
        'Sahih al-Bukhari 5027',
        'The Qur’an is completed in a life when it is both received and passed on.'),
    5: ('The prophets are paternal brothers; their mothers differ, but their religion is one.',
        'Sahih al-Bukhari 3443; Sahih Muslim 2365',
        'The prophetic library is one message carried by many voices, not a set of rival religions.'),
    6: ('Whoever travels a path seeking knowledge, Allah will make easy for him a path to Paradise.',
        'Sahih Muslim 2699',
        'The student is on a journey whose destination is named; the effort itself is worship.'),
}


PROPHET_FILES = {
    'The first human': ['adam'],
    'Idris': ['idris'],
    'Nuh': ['nuh'],
    'Hud': ['hud'],
    'Salih': ['salih'],
    'Ibrahim: early life': ['ibrahim'],
    'Ibrahim: the tests': ['ibrahim'],
    'Hajar, Ismail and Zamzam': ['ismail', 'ibrahim'],
    'Building the Kaaba': ['ibrahim', 'ismail'],
    'Lut': ['lut'],
    'Ishaq and Yaqub': ['ishaq', 'yaqub'],
    'Yusuf: the dream': ['yusuf'],
    'Yusuf: Egypt': ['yusuf'],
    'Ayyub': ['ayyub'],
    'Shuayb': ['shuayb'],
    'Musa: birth and youth': ['musa'],
    'Musa: Pharaoh': ['musa'],
    'Musa: the Exodus': ['musa'],
    'Musa and Khidr': ['musa'],
    'Harun': ['harun'],
    'Dhul-Kifl': ['dhul-kifl'],
    'Dawud': ['dawud'],
    'Sulayman': ['sulayman'],
    'Ilyas and Alyasa': ['ilyas', 'alyasa'],
    'Yunus': ['yunus'],
    'Zakariyya and Yahya': ['yahya'],
    'Maryam': ['isa'],
    'Isa': ['isa'],
    'Muhammad: overview': ['muhammad'],
}

STORY_CACHE = {}

def _story(slug):
    if slug in STORY_CACHE:
        return STORY_CACHE[slug]
    root = Path(__file__).resolve().parents[3]
    path = root / 'frontend' / 'app' / 'public' / 'content' / 'prophets' / f'{slug}.json'
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
    except Exception:
        data = None
    STORY_CACHE[slug] = data
    return data


def prophet_note(title):
    """Build a Level 5 note from the authored story data, not a template."""
    slugs = PROPHET_FILES.get(title)
    if not slugs:
        return None
    parts = []
    for slug in slugs:
        d = _story(slug)
        if not d:
            continue
        name = d.get('nameEn') or slug.title()
        bio = (d.get('bio') or '').strip()
        refs = ', '.join(d.get('quranRefs') or [])
        chapter = (d.get('chapters') or [{}])[0]
        summary = (chapter.get('summary') or '').strip()
        lessons = d.get('lessons') or []
        text = f"**{name}.** {bio}"
        if summary and summary not in bio:
            text += f"\n\n{summary}"
        if lessons:
            text += "\n\nWhat the story trains: " + '; '.join(lessons[:3]) + '.'
        if refs:
            text += f"\n\nKey Qur'an passages: {refs} [Q]."
        parts.append(text)
    return '\n\n'.join(parts) if parts else None


def note_for(level, title):
    return MODULE_NOTES.get(title) or prophet_note(title)


LEVEL_PRACTICE = {
    1: 'Choose one habit from this lesson and practise it for seven days. Note what changed in your dealings with people, not only in your feelings.',
    2: 'Write the lesson\'s core claim in one sentence, then write the strongest objection you can think of and one honest answer to it. Bring the question to a teacher if it remains.',
    3: 'Take one ruling from this lesson and check the evidence for it in the Qur\'an or an authentic hadith. Then perform the act with attention, not haste.',
    4: 'Open the Qur\'an reader, read the passages named above in Arabic and translation, and write down one word or image that repeats. Compare two translations if you can.',
    5: 'Read the story in the Qur\'an itself, then note one choice the prophet made that you can imitate this week. Separate what the Qur\'an states from later reports.',
    6: 'Put the event on a timeline with one cause and one consequence. Then ask: who benefited, who suffered, and what would justice have required?',
}

LEVEL_MISTAKE = {
    1: 'The common mistake at this level is treating Islam as a culture to inherit rather than a submission to learn. Inheritance gives you vocabulary; learning gives you conviction.',
    2: 'The common mistake is either to reduce belief to a feeling (“I feel spiritual”) or to a formula (“I say the words”). Islam joins conviction, speech and action.',
    3: 'The common mistake is to focus on the validity of the act while ignoring its effect on character. The Prophet ﷺ warned against prayer that does not restrain wrong conduct.',
    4: 'The common mistake is to quote a verse without its context, its language, or the explanations of qualified scholars. The Qur\'an deserves better than a screenshot.',
    5: 'The common mistake is to repeat a story with details that come from weak reports or Israelite narrations and present them as Qur\'an. Keep the layers distinct.',
    6: 'The common mistake is to turn history into either nostalgia or blame. The Qur\'an asks for justice and evidence, including about our own communities.',
}


def lesson_body(level, number, title):
    """Render one lesson.

    Lessons with an authored pack get the pack: its own opening, its own
    body, its own misconception, practice, self-check and further reading.
    The shared scaffolding (methodology, five-day rhythm, generic
    self-check) is never repeated inside a lesson body.
    """
    pack = get_pack(title)
    if pack:
        return render_body(level, title, pack)

    theme_label, theme_detail = LEVEL_THEMES[level]
    note = note_for(level, title)
    if not note:
        note = (
            f"This module examines **{title}** within Level {level} — {theme_detail}. "
            "The aim is to understand the topic from the primary sources, to see how "
            "it connects to the rest of the religion, and to correct the shortcuts "
            "that turn a living tradition into a slogan."
        )
    practice = LEVEL_PRACTICE[level]
    mistake = LEVEL_MISTAKE[level]
    verses = KEY_VERSES[level]
    verse_ar, verse_en, verse_ref, verse_note = VERSE_SPOTLIGHT[level][(number - 1) % 2]
    hadith_text, hadith_ref, hadith_note = HADITH_SPOTLIGHT[level]
    # A module-specific question gives the reader a purpose before the prose.
    if ':' in title:
        focus = title.split(':', 1)[0].strip()
        question = (f"What does **{title}** ask of the person who says they believe it — "
                    f"and what would change if they took {focus} seriously?")
    else:
        question = (f"What does **{title}** actually mean, where is it grounded in revelation, "
                    f"and what does it ask of me this week?")
    return f"""### Before you begin

> [ar] ﴿ {verse_ar} ﴾
> “{verse_en}” — Qur’an {verse_ref}

{verse_note}

## The heart of the matter

{note}

## From the Sunnah

> “{hadith_text}”
> — {hadith_ref} [H]

{hadith_note}

## What this asks of you

{practice}

## The mistake to avoid

{mistake}

## Go deeper: sources

Key passages for this level: {verses} [Q]. Read the verse above in the NAMETS reader beside two translations, then find the hadith in its collection and read the chapter around it.

> This lesson is a study aid, not a fatwa. For a personal ruling, ask a qualified scholar who knows your situation.
"""


def _question_difficulty(value):
    """Map authored difficulty labels to IslamQuestion's short choices.

    IslamQuestion.difficulty is a CharField(max_length=8). Authored packs may
    use descriptive labels such as "source-literacy" or "application"; those
    are valid for authoring but must be coerced before touching the database.
    """
    text = str(value or '').strip().lower()
    if text in ('easy', 'medium', 'hard'):
        return text
    if any(key in text for key in ('easy', 'recall', 'remember', 'knowledge')):
        return 'easy'
    if any(key in text for key in ('hard', 'application', 'apply', 'analysis', 'evaluate')):
        return 'hard'
    return 'medium'


def check_questions(level, number, title):
    pack = get_pack(title)
    if pack:
        return [{**q, 'difficulty': _question_difficulty(q.get('difficulty'))}
                for q in quiz_items(title, pack)]
    _theme_label, _ = LEVEL_THEMES[level]
    bank = PLACEMENT_QUESTIONS[level]
    content_q = bank[number % len(bank)]
    questions = [
        {
            'text': f'Which source label marks a statement found directly in the Qur\'an?',
            'options': ['[Q]', '[H]', '[T]', '[C]'],
            'correct_index': 0,
            'explanation': '[Q] marks Qur\'an statements; [H] hadith, [T] tradition/history, [C] modern claims (guide §“How to read”).',
            'difficulty': 'easy',
        },
        {
            'text': '__BANK__',
            'options': [],
            'correct_index': 0,
            'explanation': '',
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
    questions[1] = {
        **content_q,
        'options': list(content_q['options']),
        'difficulty': 'easy',
    }
    return questions


def _grade(value):
    text = (value or '').lower()
    for key in ('sahih', 'hasan', 'daif', 'mutawatir', 'quran', 'scholarly', 'disputed'):
        if key in text:
            return key
    return 'none'


def _parse_quran_ref(ref):
    import re
    match = re.search(r'(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?', ref or '')
    if not match:
        return None
    start = int(match.group(2))
    end = int(match.group(3) or start)
    return int(match.group(1)), start, max(start, end)


def _parse_hadith_ref(ref):
    import re
    text = ref or ''
    lowered = text.lower()
    collection = None
    for needle, slug in (
        ('bukhari', 'bukhari'), ('muslim', 'muslim'), ('abu dawud', 'abudawud'),
        ("abu da'ud", 'abudawud'), ('tirmidhi', 'tirmidhi'), ("nasa'i", 'nasai'),
        ('nasai', 'nasai'), ('ibn majah', 'ibnmajah'), ('malik', 'malik'),
        ('ahmad', 'ahmed'), ('darimi', 'darimi'),
    ):
        if needle in lowered:
            collection = slug
            break
    match = re.search(r'\b(\d{2,5})\b', text)
    if not collection or not match:
        return None
    return collection, int(match.group(1))


def _source_row(citation, kind='other', grade='none', url='', note=''):
    source, _ = IslamSource.objects.update_or_create(
        citation=citation[:300],
        defaults={
            'kind': kind,
            'grade': grade,
            'url': url or '',
            'detail': note or '',
        },
    )
    return source


def _seed_pack_structure(unit, pack):
    """Attach structured source excerpts and glossary rows to one pack unit."""
    from islamcenter.models import QuranAyah

    unit.blocks.all().delete()
    unit.glossary_terms.all().delete()

    order = 0
    text = pack.get('text')
    if text:
        ar, en, ref, note = text[:4]
        citation = f'Qur’an {ref}'
        parsed = _parse_quran_ref(ref)
        source = _source_row(citation, kind='quran', grade='quran', note=note)
        exists = bool(parsed and QuranAyah.objects.filter(
            surah__number=parsed[0], number=parsed[1]).exists())
        if exists:
            IslamBlock.objects.create(
                unit=unit, order=order, kind=IslamBlock.KIND_AYAH, source=source,
                payload={'surah': parsed[0], 'ayah_start': parsed[1],
                         'ayah_end': parsed[2]})
        else:
            IslamBlock.objects.create(
                unit=unit, order=order, kind=IslamBlock.KIND_MARKDOWN, source=source,
                payload={'text': f'**{citation}**\n\n> [ar] ﴿ {ar} ﴾\n>\n> “{en}”\n\n{note}'})
        order += 1

    hadith = pack.get('hadith')
    if hadith:
        htext, href, hgrade = hadith
        grade = _grade(hgrade)
        source = _source_row(href, kind='hadith', grade=grade)
        # The imported hadith database uses each collection's own numbering,
        # which does not always match the popular citation numbers. Rendering
        # the authored text keeps the lesson and the citation in agreement.
        IslamBlock.objects.create(
            unit=unit, order=order, kind=IslamBlock.KIND_MARKDOWN, source=source,
            payload={'text': f'**{href}**\n\n> “{htext}”\n>\n> Grade: {hgrade}'})
        order += 1

    for item in pack.get('sources') or []:
        _source_row(
            item.get('citation', ''), kind=item.get('kind', 'other'),
            grade=_grade(item.get('grade', '')), url=item.get('url', ''),
            note=item.get('note', ''),
        )

    for index, (term, definition) in enumerate(pack.get('key_terms') or []):
        IslamGlossaryTerm.objects.create(
            unit=unit, term=term[:120], definition=definition,
            aliases=[], order=index,
        )


PLACEMENT_QUESTIONS = {1: [{'text': 'What does the shahada affirm?',
      'options': ['That there is no god but Allah, and Muhammad is His Messenger',
                  'That prayer is due five times a day',
                  'That the Qur’an was revealed in Arabic',
                  'That Hajj is obligatory once in a lifetime'],
      'correct_index': 0,
      'explanation': 'The shahada is the testimony of faith: “La ilaha illa Allah, Muhammadur rasul Allah.” '
                     'The other choices are true practices, but they are not the shahada.',
      'difficulty': 'level1'},
     {'text': 'Which of these is one of the five pillars of Islam?',
      'options': ['Paying zakat on qualifying wealth',
                  'Memorising the whole Qur’an',
                  'Performing the night prayer every night',
                  'Fasting every Monday and Thursday'],
      'correct_index': 0,
      'explanation': 'The five pillars are the shahada, the five daily prayers, zakat, fasting Ramadan, and '
                     'Hajj for those who are able (Bukhari & Muslim).',
      'difficulty': 'level1'},
     {'text': 'What is zakat?',
      'options': ['An obligatory yearly share of qualifying wealth given to those entitled to it',
                  'A voluntary tip for the imam',
                  'A tax paid only during Ramadan',
                  'A fee paid only by pilgrims'],
      'correct_index': 0,
      'explanation': 'Zakat is a pillar of Islam: normally 2.5% of savings held for a lunar year above the '
                     'nisab, paid to the eight categories named in Qur’an 9:60.',
      'difficulty': 'level1'},
     {'text': 'When a Muslim faces the qibla, what is he or she facing?',
      'options': ['The Kaaba in Makkah', 'Jerusalem', 'The nearest mosque', 'The eastern horizon'],
      'correct_index': 0,
      'explanation': 'The qibla is the direction of the Kaaba in Makkah: “Turn your face toward the Sacred '
                     'Mosque” (Qur’an 2:144).',
      'difficulty': 'level1'},
     {'text': 'Ramadan is…',
      'options': ['The ninth month of the Hijri calendar, when fasting is obligatory from dawn to sunset',
                  'The month in which Hajj is performed',
                  'The first month of the Islamic year',
                  'A three-day festival at the end of the year'],
      'correct_index': 0,
      'explanation': 'Ramadan is the ninth Hijri month. Fasting begins at dawn (fajr) and ends at sunset '
                     '(maghrib); Qur’an 2:183-185.',
      'difficulty': 'level1'},
     {'text': 'How many obligatory (fard) prayers are there each day?',
      'options': ['Three', 'Two', 'Five', 'Seven'],
      'correct_index': 2,
      'explanation': 'The five daily prayers — Fajr, Zuhr, Asr, Maghrib and Isha — are the second pillar of '
                     'Islam and are offered at fixed times.',
      'difficulty': 'level1'},
     {'text': 'Which book do Muslims believe was revealed to Prophet Muhammad ﷺ?',
      'options': ['The Injil', 'The Qur’an', 'The Tawrah', 'The Zabur'],
      'correct_index': 1,
      'explanation': 'The Qur’an was revealed to Muhammad ﷺ over about twenty-three years; the earlier books '
                     'were given to Isa, Musa and Dawud.',
      'difficulty': 'level1'},
     {'text': 'What is the Ka‘bah?',
      'options': ['The House of Allah in Makkah toward which Muslims pray',
                  'A mosque in Madinah',
                  'The tomb of the Prophet ﷺ',
                  'A mountain near Jerusalem'],
      'correct_index': 0,
      'explanation': 'The Ka‘bah is the cube-shaped sanctuary in Makkah. Muslims face it in prayer, and it '
                     'is the focal point of Hajj and Umrah.',
      'difficulty': 'level1'},
     {'text': 'Which angel brought revelation to the prophets?',
      'options': ['Mika’il', 'Israfil', 'Malik', 'Jibril'],
      'correct_index': 3,
      'explanation': 'Jibril (Gabriel) is the angel of revelation; he brought the Qur’an to the Prophet ﷺ '
                     'and appeared to earlier prophets as well.',
      'difficulty': 'level1'},
     {'text': 'What is the Islamic term for the pilgrimage to Makkah?',
      'options': ['Umrah', 'Ziyarah', 'Hajj', 'Sadaqah'],
      'correct_index': 2,
      'explanation': 'Hajj is the obligatory pilgrimage in Dhul-Hijjah, performed once in a lifetime by '
                     'those who are able; Umrah is the lesser pilgrimage.',
      'difficulty': 'level1'}],
 2: [{'text': 'What does tawhid mean?',
      'options': ['Affirming that Allah is one, with no partner or equal',
                  'Belief that angels carry out Allah’s commands',
                  'Following one particular school of law',
                  'Memorising the Qur’an in Arabic'],
      'correct_index': 0,
      'explanation': 'Tawhid is the oneness of Allah — the root of the whole religion: “Say: He is Allah, '
                     'the One” (112:1).',
      'difficulty': 'level2'},
     {'text': 'Which is NOT one of the six articles of faith?',
      'options': ['The five daily prayers',
                  'Belief in angels',
                  'Belief in the Last Day',
                  'Belief in divine decree'],
      'correct_index': 0,
      'explanation': 'The six articles are belief in Allah, His angels, His books, His messengers, the Last '
                     'Day, and divine decree. The prayers are an act of worship, not an article of belief.',
      'difficulty': 'level2'},
     {'text': 'Surah al-Ikhlas (112) is a concise statement of…',
      'options': ['Allah’s oneness',
                  'the story of Yusuf',
                  'the rules of inheritance',
                  'the signs of the Hour'],
      'correct_index': 0,
      'explanation': 'Al-Ikhlas declares Allah’s absolute oneness and self-sufficiency; the Prophet ﷺ said '
                     'it equals a third of the Qur’an in reward (Bukhari).',
      'difficulty': 'level2'},
     {'text': 'Shirk, the opposite of tawhid, is…',
      'options': ['Associating partners with Allah in worship',
                  'Disobeying one’s parents',
                  'Missing a fast without an excuse',
                  'Eating food that is not halal'],
      'correct_index': 0,
      'explanation': 'Shirk is giving to anyone or anything the worship or attributes that belong to Allah '
                     'alone. The Qur’an calls it the greatest wrong (31:13).',
      'difficulty': 'level2'},
     {'text': 'Belief in qadar (divine decree) means…',
      'options': ['Allah’s knowledge and will encompass everything, while people still choose and are '
                  'responsible',
                  'People have no choices at all',
                  'Events happen randomly without Allah’s knowledge',
                  'Only good comes from Allah and evil from someone else'],
      'correct_index': 0,
      'explanation': 'Qadar affirms Allah’s complete knowledge and will, and still holds people accountable '
                     'for their choices. The two truths are held together, not played off against each '
                     'other.',
      'difficulty': 'level2'},
     {'text': 'Which scripture was revealed to Prophet Musa?',
      'options': ['The Injil', 'The Zabur', 'The Qur’an', 'The Tawrah'],
      'correct_index': 3,
      'explanation': 'Allah gave Musa the Tawrah (Torah) as guidance and light for the Children of Israel, '
                     'as the Qur’an states in 5:44.',
      'difficulty': 'level2'},
     {'text': 'What does the word “Islam” mean?',
      'options': ['Peace only', 'Submission and surrender to Allah', 'Knowledge', 'Worship in a mosque'],
      'correct_index': 1,
      'explanation': 'Islam comes from the root s-l-m: to submit and surrender to Allah. It is also related '
                     'to salam, peace, the fruit of that surrender.',
      'difficulty': 'level2'},
     {'text': 'Who was the first human being created by Allah?',
      'options': ['Adam', 'Nuh', 'Ibrahim', 'Idris'],
      'correct_index': 0,
      'explanation': 'Adam was created from clay and honoured with knowledge; the Qur’an calls him the first '
                     'human and the father of mankind.',
      'difficulty': 'level2'},
     {'text': 'Which angel is associated with rain and provision?',
      'options': ['Jibril', 'Israfil', 'Mika’il', 'Ridwan'],
      'correct_index': 2,
      'explanation': 'Mika’il (Michael) is traditionally associated with rain and provision, while Jibril '
                     'brings revelation and Israfil will blow the trumpet.',
      'difficulty': 'level2'},
     {'text': 'What is the purpose of the Day of Judgement?',
      'options': ['A national celebration',
                  'The day the Qur’an was revealed',
                  'The day prophets were chosen',
                  'Every person will be held accountable for their deeds'],
      'correct_index': 3,
      'explanation': 'The Day of Judgement is the day of accountability: every deed, word and intention will '
                     'be weighed before Allah, the Most Just.',
      'difficulty': 'level2'}],
 3: [{'text': 'Which four parts of the body does Qur’an 5:6 name in the obligations of wudu?',
      'options': ['The face, the hands to the elbows, the head, and the feet to the ankles',
                  'The face, the chest, the back, and the feet',
                  'The hands, the knees, the head, and the shoulders',
                  'The mouth, the nose, the ears, and the eyes'],
      'correct_index': 0,
      'explanation': 'Qur’an 5:6 commands washing the face and hands to the elbows, wiping the head, and '
                     'washing the feet to the ankles. The other details come from the Prophet’s practice.',
      'difficulty': 'level3'},
     {'text': 'Zakat is normally calculated at what rate on qualifying wealth held for a lunar year?',
      'options': ['2.5%', '10%', '20%', '1%'],
      'correct_index': 0,
      'explanation': 'Zakat on money and trade goods is one-fortieth (2.5%) once the nisab is met and a '
                     'lunar year has passed.',
      'difficulty': 'level3'},
     {'text': 'A traveller or a sick person who cannot fast may…',
      'options': ['make up the missed days later; the chronically ill feed a needy person for each day',
                  'never make up the missed fasts',
                  'pay zakat instead of fasting',
                  'fast double the number of days immediately'],
      'correct_index': 0,
      'explanation': 'Qur’an 2:184-185 allows the traveller and the sick to delay the fast and make it up '
                     'later; those permanently unable feed a person in need for each day.',
      'difficulty': 'level3'},
     {'text': 'Jumu‘ah prayer consists of…',
      'options': ['a khutbah (sermon) followed by two rak‘ahs, replacing Dhuhr that day',
                  'four rak‘ahs with no sermon',
                  'two sermons and four rak‘ahs',
                  'a single rak‘ah at midday'],
      'correct_index': 0,
      'explanation': 'Friday prayer replaces Dhuhr for those obliged to attend: the imam gives the khutbah, '
                     'then leads two rak‘ahs (Bukhari & Muslim).',
      'difficulty': 'level3'},
     {'text': 'Riba (interest) is…',
      'options': ['an increase charged on a loan beyond the principal, which Islam prohibits',
                  'a fee for a genuine service',
                  'profit earned from buying and selling',
                  'a form of voluntary charity'],
      'correct_index': 0,
      'explanation': 'Riba is the guaranteed increase on a loan or unequal exchange of like-for-like goods. '
                     'Qur’an 2:275-279 permits trade and forbids riba.',
      'difficulty': 'level3'},
     {'text': 'How many rak‘ahs are prayed in Maghrib?',
      'options': ['Two', 'Four', 'Three', 'Five'],
      'correct_index': 2,
      'explanation': 'Maghrib has three obligatory rak‘ahs. Fajr has two, Zuhr and Asr four, and Isha four.',
      'difficulty': 'level3'},
     {'text': 'Which of these invalidates wudu?',
      'options': ['Passing wind',
                  'Washing the hands',
                  'Reciting Surah al-Fatihah',
                  'Drinking water while standing'],
      'correct_index': 0,
      'explanation': 'Passing wind, using the toilet, deep sleep and loss of consciousness break wudu. '
                     'Reciting Qur’an and drinking water do not.',
      'difficulty': 'level3'},
     {'text': 'What is sa‘i during Hajj and Umrah?',
      'options': ['Circling the Ka‘bah seven times',
                  'Standing at Arafah',
                  'Stoning the Jamarat',
                  'Walking seven times between Safa and Marwa'],
      'correct_index': 3,
      'explanation': 'Sa‘i recalls Hajar’s search for water for Ismail. Pilgrims walk seven times between '
                     'the hills of Safa and Marwa.',
      'difficulty': 'level3'},
     {'text': 'When is Zakat al-Fitr given?',
      'options': ['Only by pilgrims',
                  'At the end of Ramadan before the Eid prayer',
                  'Once in a lifetime',
                  'Only in gold'],
      'correct_index': 1,
      'explanation': 'Zakat al-Fitr is a small obligatory charity for every Muslim at the end of Ramadan; it '
                     'is given before the Eid prayer so the poor can share the day.',
      'difficulty': 'level3'},
     {'text': 'What is the nisab (minimum threshold) of zakat on gold?',
      'options': ['Any amount of gold',
                  'Only forty camels',
                  'The value of about 85 grams of gold',
                  'One kilogram of gold'],
      'correct_index': 2,
      'explanation': 'The nisab on gold is twenty mithqal, approximately 85 grams. Zakat is 2.5% of '
                     'qualifying wealth held for a lunar year.',
      'difficulty': 'level3'}],
 4: [{'text': 'Where did the first revelation come to Prophet Muhammad ﷺ?',
      'options': ['In the cave of Hira, beginning with “Read” (96:1-5)',
                  'Inside the Kaaba',
                  'In Madinah',
                  'On Mount Sinai'],
      'correct_index': 0,
      'explanation': 'At forty, the Prophet ﷺ was in the cave of Hira when Jibril brought the first five '
                     'verses of Surah al-‘Alaq (96).',
      'difficulty': 'level4'},
     {'text': 'The Qur’an was first gathered into a single written collection under…',
      'options': ['Abu Bakr, after many memorisers died at the Battle of Yamama',
                  'Umar ibn al-Khattab',
                  'Uthman ibn Affan',
                  'Ali ibn Abi Talib'],
      'correct_index': 0,
      'explanation': 'Abu Bakr ordered the first collection, entrusting it to Zayd ibn Thabit, after heavy '
                     'losses among the memorisers at Yamama.',
      'difficulty': 'level4'},
     {'text': 'Why were standard copies of the Qur’an sent to the major centres under Uthman?',
      'options': ['To end disputes over recitation by fixing one written text',
                  'To translate the Qur’an into Greek and Persian',
                  'To add the Prophet’s explanations to the text',
                  'To replace the copies made under Abu Bakr with a longer version'],
      'correct_index': 0,
      'explanation': 'Uthman’s committee produced standard copies from Abu Bakr’s collection and sent them '
                     'out so the community would recite from one agreed text.',
      'difficulty': 'level4'},
     {'text': 'Which best describes tafsir?',
      'options': ['The disciplined explanation of the Qur’an’s meaning, using language, context and reports',
                  'The translation of the Qur’an into other languages',
                  'The recitation of the Qur’an with tajwid',
                  'The memorisation of the Qur’an'],
      'correct_index': 0,
      'explanation': 'Tafsir explains the text; translation renders it; tajwid beautifies recitation; hifz '
                     'is memorisation. The classical tafsirs include Tabari, Ibn Kathir and al-Qurtubi.',
      'difficulty': 'level4'},
     {'text': 'Makki and Madani surahs are distinguished mainly by…',
      'options': ['whether they were revealed before or after the Hijra to Madinah',
                  'their length alone',
                  'whether they mention Musa',
                  'the number of verses they contain'],
      'correct_index': 0,
      'explanation': 'The Makki/Madani label tracks the period of revelation relative to the Hijra, not the '
                     'place of a single verse or the length of the surah.',
      'difficulty': 'level4'},
     {'text': 'How many surahs are in the Qur’an?',
      'options': ['One hundred', 'One hundred and fourteen', 'One hundred and twenty', 'Ninety-nine'],
      'correct_index': 1,
      'explanation': 'The Qur’an has 114 surahs, from al-Fatihah to an-Nas, arranged by revelation and '
                     'transmitted with unbroken consensus.',
      'difficulty': 'level4'},
     {'text': 'Which is the longest surah of the Qur’an?',
      'options': ['Al-Imran', 'An-Nisa', 'Yasin', 'Al-Baqarah'],
      'correct_index': 3,
      'explanation': 'Surah al-Baqarah has 286 verses and is the longest surah; it opens with guidance on '
                     'belief, law and the building of a just community.',
      'difficulty': 'level4'},
     {'text': 'What is a hadith?',
      'options': ['A report of the Prophet’s words, actions or approvals',
                  'A translation of the Qur’an',
                  'A chapter of the Qur’an',
                  'A legal opinion by any scholar'],
      'correct_index': 0,
      'explanation': 'A hadith is a report of what the Prophet ﷺ said, did or approved. It is preserved with '
                     'its chain of narrators and graded by scholars.',
      'difficulty': 'level4'},
     {'text': 'In hadith science, the isnad is…',
      'options': ['The text of the report',
                  'The commentary',
                  'The chain of narrators',
                  'The compiler’s opinion'],
      'correct_index': 2,
      'explanation': 'The isnad is the chain of narrators through whom a hadith is transmitted. Scholars '
                     'examine its continuity and the reliability of each narrator.',
      'difficulty': 'level4'},
     {'text': 'Which two collections do Sunni Muslims generally regard as the most authentic hadith '
              'collections?',
      'options': ['Al-Muwatta and Musnad Ahmad',
                  'Sahih al-Bukhari and Sahih Muslim',
                  'Sunan al-Tirmidhi and Sunan Ibn Majah',
                  'Riyad as-Salihin and Bulugh al-Maram'],
      'correct_index': 1,
      'explanation': 'Sahih al-Bukhari and Sahih Muslim are widely regarded as the most authentic '
                     'collections, though all six major books are studied and respected.',
      'difficulty': 'level4'}],
 5: [{'text': 'Who was the first prophet?',
      'options': ['Adam', 'Nuh', 'Ibrahim', 'Idris'],
      'correct_index': 0,
      'explanation': 'Adam was the first human and the first prophet, taught the names of all things and '
                     'commanded to worship Allah alone (Qur’an 2:30-38).',
      'difficulty': 'level5'},
     {'text': 'Ibrahim is remembered for…',
      'options': ['rejecting idol worship and building the Kaaba with Ismail',
                  'building the ark and preaching for centuries',
                  'being swallowed by a whale',
                  'receiving the Zabur'],
      'correct_index': 0,
      'explanation': 'Ibrahim broke the idols, was thrown into the fire and saved by Allah, and later raised '
                     'the Kaaba with his son Ismail (Qur’an 21:51-70; 2:125-129).',
      'difficulty': 'level5'},
     {'text': 'Musa was sent to…',
      'options': ['Pharaoh, and was given the Torah', 'the people of Nuh', 'Babylon', 'Rome'],
      'correct_index': 0,
      'explanation': 'Musa and Harun were sent to Pharaoh; Musa received the Torah and was given the staff '
                     'and the splitting of the sea (Qur’an 20; 7:103-136).',
      'difficulty': 'level5'},
     {'text': 'Yunus called out from the whale with the words…',
      'options': ['“La ilaha illa anta, subhanaka, inni kuntu min az-zalimin” (21:87)',
                  '“Rabbi zidni ilma”',
                  '“Hasbunallahu wa ni‘mal-wakil”',
                  '“Subhanallahi wa bihamdihi”'],
      'correct_index': 0,
      'explanation': 'His supplication — “There is no god but You, glory be to You; I was among the '
                     'wrongdoers” — is the Qur’anic prayer of distress (21:87).',
      'difficulty': 'level5'},
     {'text': 'The Prophet Muhammad ﷺ…',
      'options': ['is the final prophet; the Qur’an was revealed to him from the age of forty',
                  'was the first prophet',
                  'received the Gospel (Injil)',
                  'was born in Madinah'],
      'correct_index': 0,
      'explanation': 'He is the seal of the prophets (33:40), born in Makkah, and the first revelation came '
                     'to him at forty in the cave of Hira.',
      'difficulty': 'level5'},
     {'text': 'Which prophet built the ark?',
      'options': ['Ibrahim', 'Musa', 'Nuh', 'Yunus'],
      'correct_index': 2,
      'explanation': 'Allah commanded Nuh to build the ark before the flood. Those who believed were saved, '
                     'while the rejecters were drowned.',
      'difficulty': 'level5'},
     {'text': 'Which prophet was given the Zabur?',
      'options': ['Dawud', 'Sulayman', 'Isa', 'Musa'],
      'correct_index': 0,
      'explanation': 'Allah gave Dawud the Zabur (Psalms). The Qur’an says He gave Dawud the Zabur and '
                     'taught him wisdom and kingship.',
      'difficulty': 'level5'},
     {'text': 'Who was the mother of Prophet Isa?',
      'options': ['Asiyah', 'Maryam', 'Khadijah', 'Hajar'],
      'correct_index': 1,
      'explanation': 'Maryam, daughter of Imran, was chosen above the women of the worlds. Isa was born '
                     'miraculously without a father, by Allah’s command.',
      'difficulty': 'level5'},
     {'text': 'Who was the first caliph after the Prophet Muhammad ﷺ?',
      'options': ['Umar ibn al-Khattab', 'Uthman ibn Affan', 'Ali ibn Abi Talib', 'Abu Bakr as-Siddiq'],
      'correct_index': 3,
      'explanation': 'Abu Bakr as-Siddiq was chosen as the first caliph. His caliphate held the community '
                     'together and preserved the unity of the young Muslim state.',
      'difficulty': 'level5'},
     {'text': 'To which tribe did the Prophet Muhammad ﷺ belong?',
      'options': ['Quraysh', 'Ansar', 'Thaqif', 'Khazraj'],
      'correct_index': 0,
      'explanation': 'The Prophet ﷺ was from the Banu Hashim clan of Quraysh in Makkah. The Ansar were the '
                     'helpers of Madinah, not his tribe.',
      'difficulty': 'level5'}],
 6: [{'text': 'The Hijri calendar begins with…',
      'options': ['the Hijra of the Prophet ﷺ to Madinah in 622 CE',
                  'the Prophet’s birth',
                  'the conquest of Makkah',
                  'the first revelation'],
      'correct_index': 0,
      'explanation': 'Umar ibn al-Khattab fixed the start of the calendar at the Hijra (622 CE), the '
                     'founding of the first Muslim community in Madinah.',
      'difficulty': 'level6'},
     {'text': 'The Battle of Badr took place in…',
      'options': ['2 AH (624 CE), a decisive Muslim victory',
                  '8 AH (630 CE)',
                  '10 AH (632 CE)',
                  '1 AH (623 CE)'],
      'correct_index': 0,
      'explanation': 'Badr was fought in Ramadan 2 AH. About 313 Muslims faced a much larger Quraysh force '
                     'and won; the Qur’an calls it the Day of Distinction (8:41).',
      'difficulty': 'level6'},
     {'text': 'The House of Wisdom (Bayt al-Hikma) in Baghdad is associated with…',
      'options': ['the Abbasid translation and scientific movement',
                  'the Umayyad conquest of Spain',
                  'the Ottoman conquest of Constantinople',
                  'the Sokoto Caliphate'],
      'correct_index': 0,
      'explanation': 'Under the Abbasids, Baghdad’s Bayt al-Hikma became a centre for translating Greek, '
                     'Persian and Indian works and for original work by scholars such as al-Khwarizmi.',
      'difficulty': 'level6'},
     {'text': 'Muslim rule in Andalusia (Iberia) lasted roughly…',
      'options': ['711–1492 CE', '632–750 CE', '1000–1200 CE', '1500–1800 CE'],
      'correct_index': 0,
      'explanation': 'Muslim rule began in 711 and ended with Granada in 1492 — nearly eight centuries, with '
                     'Cordoba as one of its great centres.',
      'difficulty': 'level6'},
     {'text': 'Usman dan Fodio is associated with…',
      'options': ['the Sokoto Caliphate in Hausaland, early 19th century',
                  'the Mughal Empire in India',
                  'the Crusades in the Levant',
                  'the conquest of Egypt'],
      'correct_index': 0,
      'explanation': 'Usman dan Fodio led a reform movement in Hausaland; the Sokoto Caliphate he founded '
                     'became one of the largest states in 19th-century Africa.',
      'difficulty': 'level6'},
     {'text': 'Who was Salah al-Din al-Ayyubi?',
      'options': ['The founder of the Sokoto Caliphate',
                  'The Muslim commander who retook Jerusalem in 1187',
                  'An Abbasid caliph',
                  'The first Ottoman sultan'],
      'correct_index': 1,
      'explanation': 'Salah al-Din (Saladin) united Egypt and Syria and retook Jerusalem from the Crusaders '
                     'at the Battle of Hattin and the siege of 1187.',
      'difficulty': 'level6'},
     {'text': 'Which city was the capital of the Abbasid Caliphate at its height?',
      'options': ['Baghdad', 'Damascus', 'Cordoba', 'Cairo'],
      'correct_index': 0,
      'explanation': 'Baghdad, founded in 762 CE, became the Abbasid capital and a global centre of '
                     'learning, trade and administration.',
      'difficulty': 'level6'},
     {'text': 'Which scholar compiled Al-Muwatta, one of the earliest hadith and law collections?',
      'options': ['Imam Abu Hanifa', 'Imam al-Ghazali', 'Ibn Khaldun', 'Imam Malik'],
      'correct_index': 3,
      'explanation': 'Imam Malik ibn Anas compiled Al-Muwatta in Madinah, combining hadith with the practice '
                     'of the city’s scholars.',
      'difficulty': 'level6'},
     {'text': 'Timbuktu is famous in Islamic history as…',
      'options': ['The birthplace of the Ottoman Empire',
                  'The capital of Andalusia',
                  'A West African centre of scholarship and trade',
                  'The site of the first mosque in Africa'],
      'correct_index': 2,
      'explanation': 'Timbuktu in present-day Mali flourished under the Mali and Songhai empires, with '
                     'centres such as Sankore and a vast manuscript tradition.',
      'difficulty': 'level6'},
     {'text': 'The Ottoman Caliphate was formally abolished in…',
      'options': ['1453', '1924', '1492', '1918'],
      'correct_index': 1,
      'explanation': 'The Ottoman caliphate ended in 1924 when the Turkish Grand National Assembly abolished '
                     'the institution after the fall of the empire.',
      'difficulty': 'level6'}]}

def placement_questions_for(level, titles):
    """Content-based placement questions for one level.

    Deliberately avoids “which module does X belong to” trivia: every
    question asks about a ruling, a belief, a person, a date or the
    reason behind an event, so the result reflects knowledge rather
    than familiarity with the table of contents.
    """
    return [
        {**q, 'difficulty': f'level{level}'}
        for q in PLACEMENT_QUESTIONS[level]
    ]

class Command(BaseCommand):
    help = 'Seed the 210-module Study Hub (6 levels), placement quiz, level exams and paths.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--level', type=int, choices=range(1, 7), default=None,
            help='Reseed only one level. Skips the placement quiz and leaves '
                 'the other levels untouched.')
        parser.add_argument(
            '--lesson', action='append', default=None,
            help='With --level: write only this lesson (may be repeated), then '
                 'rebuild that level\'s exam.')

    def handle(self, *args, **options):
        rng = random.Random(18)
        total_units = 0
        only_level = options.get('level')
        levels = [row for row in LEVElS if only_level is None or row[0] == only_level]
        for level, level_name, path_level, blurb in levels:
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
                if options.get('lesson') and title not in options['lesson']:
                    continue
                body_md = lesson_body(level, idx, title)
                pack = get_pack(title)
                words = len(body_md.split())
                read_minutes = max(4, round(words / 190))
                unit, _ = IslamUnit.objects.update_or_create(
                    module=module, slug=f'm{idx:02d}-{slugify(title) or idx}', language='en',
                    defaults={
                        'title': title,
                        'summary': (pack['one_line'] if pack else
                                    f'Level {level} · Module {idx}: {title} — sources, context and practice.'),
                        'body_md': body_md,
                        'objectives': (list(pack.get('objectives') or []) if pack else []),
                        'word_count': words,
                        'order': idx,
                        'est_minutes': read_minutes,
                        'content_type': IslamUnit.TYPE_LESSON,
                        'is_published': True,
                    })
                total_units += 1
                if pack:
                    _seed_pack_structure(unit, pack)
                try:
                    quiz = IslamQuiz.objects.filter(
                        unit=unit, title__icontains='check').order_by('-created_at').first()
                except IslamQuiz.DoesNotExist:
                    quiz = None
                if quiz is None:
                    quiz = IslamQuiz.objects.create(
                        module=module, unit=unit, title=f'Check: {title}',
                        pass_mark=80, is_published=True)
                quiz.is_published = True
                quiz.pass_mark = 80
                quiz.save(update_fields=['is_published', 'pass_mark'])
                # A pack lesson owns its quiz items, so rebuild them on every
                # seed. Lessons without a pack keep the existing bank.
                if pack is not None or not quiz.questions.exists():
                    quiz.questions.all().delete()
                    for qi, q in enumerate(check_questions(level, idx, title)):
                        IslamQuestion.objects.create(
                            quiz=quiz, text=q['text'], options=q['options'],
                            correct_index=q['correct_index'], explanation=q['explanation'],
                            section=q.get('section', ''),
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
            else:
                exam_quiz.module = module
                exam_quiz.unit = exam_unit
                exam_quiz.is_published = True
                exam_quiz.pass_mark = 80
                exam_quiz.save(update_fields=['module', 'unit', 'is_published', 'pass_mark'])
            # Rebuild every run: the exam is drawn from the level's authored
            # item pool, so content fixes reach it instead of being frozen
            # behind an older generic bank.
            exam_quiz.questions.all().delete()
            pool = []
            for idx, title in enumerate(titles, start=1):
                for qi, q in enumerate(check_questions(level, idx, title)):
                    pool.append({**q, 'title': title, 'n': idx * 10 + qi})
            rng.shuffle(pool)
            paper = pool[:20] if len(pool) >= 20 else pool
            for oi, q in enumerate(paper):
                IslamQuestion.objects.create(
                    quiz=exam_quiz, text=q['text'], options=q['options'],
                    correct_index=q['correct_index'], explanation=q['explanation'],
                    section=q.get('section', ''), difficulty=q['difficulty'], order=oi)
            self.stdout.write(
                f'Level {level} ({level_name}): {len(titles)} modules, '
                f'exam drawn from {len(pool)} authored items')

        if only_level is None:
            # Placement quiz: 10 questions per level, difficulty='levelN'.
            placement = IslamQuiz.objects.filter(title__icontains='placement').order_by('-created_at').first()
            if placement is None:
                placement = IslamQuiz.objects.create(
                    title='Study Hub Placement Test', pass_mark=80, is_published=True)
            # Rebuild every run so content fixes reach the live quiz instead of
            # being skipped because an older 30-question set already exists.
            if placement.questions.exists():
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
                f'Study Hub seeded: {total_units} modules across 6 levels + exams + placement (60q).'))
        else:
            self.stdout.write(self.style.SUCCESS(
                f'Study Hub level {only_level} reseeded: {total_units} modules + exam.'))
