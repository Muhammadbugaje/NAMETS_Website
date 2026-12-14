/**
 * Study Hub editorial content — fully expanded from the NAMETS Islam Foundations
 * Research Guide (Part 1), your downloaded books, and online sources.
 *
 * Every claim is labelled:
 *   [Q] Qur'an — surah:verse reference (fetch from Quran.com / Tanzil)
 *   [H] Hadith — collection + number + grade (fetch from Hadith API)
 *   [T] Tradition / history / scholarly reasoning — named source
 *   [C] Modern claim — weigh it, don't repeat it as fact
 *
 * Never copy copyrighted book text verbatim; summarize and cite.
 * No depiction of prophet or angel faces — landscape, light, objects, text only.
 */

export interface StudyVerse {
  ar: string
  en: string
  ref: string
  surah: string
  surahAr: string
}

export interface LevelMeta {
  name: string
  ar: string
  calligraphy: string
  blurb: string
  detail: string
  verse: StudyVerse
  gradient: [string, string]
  accent: string
  soft: string
  icon: 'compass' | 'moon' | 'sparkle' | 'book-open' | 'star' | 'route'
  themes: string[]
  /** Short content preview shown under each level card. */
  preview: string[]
  /** Long editorial intro rendered when the level is opened. */
  intro: string
  /** Key facts with sources, used throughout the level. */
  keyFacts: { title: string; text: string; source: string }[]
}

/** Images live in public/art/study-hub/ — generated from your prompts. */
export const LEVEL_IMAGE: Record<number, string> = {
  1: '/art/study-hub/level-1-foundations.jpg',
  2: '/art/study-hub/level-2-beliefs.jpg',
  3: '/art/study-hub/level-3-worship.jpg',
  4: '/art/study-hub/level-4-quran.jpg',
  5: '/art/study-hub/level-5-prophets.jpg',
  6: '/art/study-hub/level-6-history.jpg',
}

/** A gentle chapter rhythm for the 34 study lessons of each level. Ranges are
 *  1-based lesson order; the exam sits outside the chapters. */
export const LEVEL_CHAPTERS: Record<number, { title: string; note: string; range: [number, number] }[]> = {
  1: [
    { title: 'The ground floor', note: 'What Islam is, who a Muslim is, the name Allah', range: [1, 3] },
    { title: 'A world of Muslims', note: 'The Qur’an, the Prophet ﷺ, other faiths, Arabic, the calendar', range: [4, 9] },
    { title: 'Manners in public', note: 'Mosque etiquette, greeting, neighbours, honesty', range: [10, 11] },
    { title: 'Pillars, articles and boundaries', note: 'The five, the six, halal and haram, misconceptions', range: [12, 15] },
    { title: 'The worship year', note: 'Ramadan, the two Eids, Friday, the names of God', range: [16, 20] },
    { title: 'Prayer and charity', note: 'Wudu, qibla, the first prayer, giving', range: [21, 24] },
    { title: 'Character and community', note: 'Family, neighbours, trade, parents, animals, the earth', range: [25, 30] },
    { title: 'Life, family and glossary', note: 'Death, marriage, Hausa greetings, key terms', range: [31, 34] },
  ],
  2: [
    { title: 'Tawhid and its boundaries', note: 'Oneness, al-Ikhlas, Ayat al-Kursi, the names of God, shirk', range: [1, 5] },
    { title: 'The unseen world', note: 'The unseen, angels, Jibril, jinn, Iblis and Adam', range: [6, 10] },
    { title: 'Books and prophethood', note: 'Revelation, the Torah and Gospel, the messengers', range: [11, 15] },
    { title: 'The Last Day', note: 'Death, resurrection, the Scale, the Bridge, Paradise and Hell', range: [16, 21] },
    { title: 'Decree, faith and repentance', note: 'Qadar, free will, deeds, taqwa and tawbah', range: [22, 26] },
    { title: 'The Hour and the unseen future', note: 'Intercession, signs of the Hour, Dajjal and the return of Isa', range: [27, 29] },
    { title: 'Evidence and reason', note: 'Doubt, proof, atheism, science, scholarly disagreement', range: [30, 34] },
  ],
  3: [
    { title: 'Purification', note: 'Water, wudu, ghusl, the conditions of cleanliness', range: [1, 4] },
    { title: 'Prayer', note: 'Times, the step-by-step prayer, recitation, travel, illness, congregation', range: [5, 10] },
    { title: 'Weekly and festival prayer', note: 'Jumu’ah, Eid, the funeral prayer, the night prayer', range: [11, 14] },
    { title: 'Dua and dhikr', note: 'Supplication and remembrance as daily practice', range: [15, 16] },
    { title: 'Charity', note: 'Zakat, its recipients, sadaqah, waqf', range: [17, 20] },
    { title: 'Fasting', note: 'Rules, exemptions, i’tikaf, Laylat al-Qadr', range: [21, 24] },
    { title: 'Hajj and sacrifice', note: 'The steps of Hajj, Umrah, qurbani', range: [25, 27] },
    { title: 'Ethics, family and dress', note: 'Trade, riba, contracts, marriage, inheritance, modesty', range: [28, 34] },
  ],
  4: [
    { title: 'Revelation and structure', note: 'How the Qur’an came down, Makki and Madani, its names', range: [1, 4] },
    { title: 'Compilation and recitation', note: 'Abu Bakr, Uthman, the ahruf, qira’at', range: [5, 8] },
    { title: 'Tajweed and tafsir', note: 'Recitation rules, memorisation, translation, tafsir', range: [9, 13] },
    { title: 'Reading the text', note: 'Occasions of revelation, abrogation, i’jaz, style', range: [14, 17] },
    { title: 'The opening and the law', note: 'Al-Fatihah, Al-Baqarah, Ali Imran, An-Nisa, Al-Ma’idah', range: [18, 22] },
    { title: 'Prophets and stories', note: 'Al-An’am, Al-A’raf, Yusuf, Maryam, Al-Kahf', range: [23, 27] },
    { title: 'Protection and the short surahs', note: 'Ya-Sin, Ar-Rahman, Al-Mulk, Juz Amma', range: [28, 31] },
    { title: 'Themes and stories', note: 'Justice, mercy, and the Qur’an’s narrative method', range: [32, 34] },
  ],
  5: [
    { title: 'Why prophets?', note: 'The first human, Idris, Nuh, Hud, Salih', range: [1, 6] },
    { title: 'Ibrahim and his household', note: 'The tests, Hajar, Ismail, Zamzam, the Kaaba, Lut, Ishaq and Yaqub', range: [7, 12] },
    { title: 'Yusuf, Ayyub and Shuayb', note: 'The dream, Egypt, patience and honest trade', range: [13, 16] },
    { title: 'Musa and Harun', note: 'Birth, Pharaoh, the Exodus, Khidr', range: [17, 22] },
    { title: 'The kings and the prophets', note: 'Dawud, Sulayman, Ilyas, Alyasa, Yunus', range: [23, 27] },
    { title: 'Maryam, Isa and Muhammad ﷺ', note: 'The final messengers and the map of prophethood', range: [28, 32] },
    { title: 'Reading the stories well', note: 'Isra’iliyyat and women in the prophetic story', range: [33, 34] },
  ],
  6: [
    { title: 'Arabia and the Kaaba', note: 'Before Islam, Makkah, the early life of the Prophet ﷺ', range: [1, 3] },
    { title: 'Revelation and persecution', note: 'Hira, opposition, Abyssinia, Isra and Mi’raj', range: [4, 7] },
    { title: 'Hijra and the founding', note: 'Madinah, the mosque, Badr, Uhud', range: [8, 11] },
    { title: 'The covenant and the conquest', note: 'The Trench, Hudaybiyyah, the conquest, the farewell', range: [12, 15] },
    { title: 'The caliphates', note: 'The rightly guided caliphs, the Umayyads, the Abbasids', range: [16, 18] },
    { title: 'The golden age', note: 'Baghdad, Andalusia, medicine, libraries, the Crusades and the Mongols', range: [19, 24] },
    { title: 'Later empires and traditions', note: 'The Ottomans, Mughals, Safavids, Sunni and Shia, Sufism, law', range: [25, 29] },
    { title: 'West Africa and today', note: 'Kano, Katsina, Sokoto, colonialism, the global ummah', range: [30, 34] },
  ],
}

/** What a learner should be able to do by the end of each level. */
export const LEVEL_OUTCOMES: Record<number, string[]> = {
  1: [
    'Explain what Islam is, and what it asks of a person, in your own words.',
    'Name the five pillars and the six articles of faith, with one source for each.',
    'Describe wudu, the daily prayers and the etiquette of the mosque.',
    'Recognise the difference between a revealed teaching and a local custom.',
  ],
  2: [
    'State the meaning of tawhid and identify the three categories of shirk.',
    'Name the angels, the revealed books and the finality of prophethood.',
    'Describe the stages of the Last Day with their Qur’anic evidence.',
    'Hold together divine decree and human responsibility without collapsing either.',
  ],
  3: [
    'Perform wudu and the prayer in the correct order and explain the conditions.',
    'Calculate zakat on a simple holding and name the eight recipients.',
    'Explain the rules and exemptions of fasting, and the steps of Hajj.',
    'Apply the ethics of trade, family and modesty to a concrete situation.',
  ],
  4: [
    'Describe how the Qur’an was revealed, compiled and preserved.',
    'Explain what tafsir is and how the major tafsirs differ in method.',
    'Identify the theme and central lesson of the key surahs in this level.',
    'Use a verse in context rather than as a slogan.',
  ],
  5: [
    'Explain why Allah sent prophets and what every prophetic call shares.',
    'Retell the major prophetic stories with their Qur’anic references.',
    'Distinguish revelation from isra’iliyyat and later storytelling.',
    'Draw one practical lesson from each prophet for your own life.',
  ],
  6: [
    'Trace the main phases of the Prophet’s life and the early community.',
    'Explain the development of the caliphates and the golden age.',
    'Describe Islam in West Africa and the Sokoto Caliphate.',
    'Read the present against the past without nostalgia or panic.',
  ],
}


export const HERO_VERSE: StudyVerse = {
  ar: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
  en: 'And say: “My Lord, increase me in knowledge.”',
  ref: 'Ta-Ha 20:114',
  surah: 'Taa-Haa',
  surahAr: 'سُورَةُ طه',
}

export const VERSE_CAROUSEL: StudyVerse[] = [
  HERO_VERSE,
  {
    ar: 'ٱقْرَأْ بِٱسْمِ رَبِّكَ ٱلَّذِى خَلَقَ',
    en: 'Recite in the name of your Lord who created.',
    ref: 'Al-Alaq 96:1',
    surah: 'Al-Alaq',
    surahAr: 'سُورَةُ العَلَقِ',
  },
  {
    ar: 'قُلْ هَلْ يَسْتَوِى ٱلَّذِينَ يَعْلَمُونَ وَٱلَّذِينَ لَا يَعْلَمُونَ',
    en: 'Say: “Are those who know equal to those who do not know?”',
    ref: 'Az-Zumar 39:9',
    surah: 'Az-Zumar',
    surahAr: 'سُورَةُ الزُّمَر',
  },
  {
    ar: 'يَرْفَعِ ٱللَّهُ ٱلَّذِينَ ءَامَنُوا۟ مِنكُمْ وَٱلَّذِينَ أُوتُوا۟ ٱلْعِلْمَ دَرَجَٰتٍ',
    en: 'Allah will raise those who have believed among you and those who were given knowledge, by degrees.',
    ref: 'Al-Mujadila 58:11',
    surah: 'Al-Mujaadila',
    surahAr: 'سُورَةُ المُجَادَلَة',
  },
  {
    ar: 'إِنَّمَا يَخْشَى ٱللَّهَ مِنْ عِبَادِهِ ٱلْعُلَمَٰٓؤُا۟',
    en: 'Only those fear Allah, from among His servants, who have knowledge.',
    ref: 'Fatir 35:28',
    surah: 'Faatir',
    surahAr: 'سُورَةُ فَاطِر',
  },
  {
    ar: 'وَتِلْكَ ٱلْأَمْثَٰلُ نَضْرِبُهَا لِلنَّاسِ ۖ وَمَا يَعْقِلُهَا إِلَّا ٱلْعَٰلِمُونَ',
    en: 'And these examples We present to the people, but none will understand them except those of knowledge.',
    ref: 'Al-Ankabut 29:43',
    surah: 'Al-Ankaboot',
    surahAr: 'سُورَةُ العَنكَبُوت',
  },
]

export const KNOWLEDGE_HADITH = {
  ar: 'مَنْ سَلَكَ طَرِيقًا يَبْتَغِي فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ طَرِيقًا إِلَى الْجَنَّةِ',
  en: 'Whoever treads a path seeking knowledge, Allah will make easy for him the path to Paradise.',
  ref: 'Sahih Muslim 2699',
}

/* =========================================================================
   Level metadata — expanded from the Research Guide
   ========================================================================= */
export const LEVEL_META: Record<number, LevelMeta> = {
  1: {
    name: 'Foundations',
    ar: 'الأساسيات',
    calligraphy: 'ٱعْبُدُونِ',
    blurb: 'What Islam is and how its daily life works',
    detail:
      'Begin where everyone begins: who God is, what a Muslim believes, the five pillars and six articles of faith, and the ordinary manners — greeting, cleaning, praying, giving — that turn belief into a daily practice. Learn the purpose first: mercy, gratitude and accountability; then the practice makes sense.',
    preview: [
      'Tawhid and the name Allah [Q]',
      'Purpose of creation: worship [Q 51:56]',
      'The five pillars and six articles [H]',
      'Greetings, manners and daily practice',
    ],
    intro:
      'Islam comes from the Arabic root s-l-m: to surrender, to be safe, to be whole. In the technical sense it is submission to Allah with worship, obedience and acceptance of His guidance. The Qur’an defines the religion of Ibrahim as islam — “when his Lord said to him, ‘Submit,’ he said, ‘I have submitted to the Lord of the worlds’” (2:131) [Q]. The same root gives salam, peace — not merely the absence of fighting but the soundness of a thing placed rightly.',
    keyFacts: [
      {
        title: 'God is One',
        text: 'God is One, with no partners, no children, no equal. The core statement is Surah al-Ikhlas (112:1-4) [Q]. Nothing is like Him (42:11) [Q].',
        source: 'Qur’an 112:1-4, 42:11',
      },
      {
        title: 'Purpose of creation',
        text: '“I did not create the jinn and mankind except to worship Me” (51:56) [Q]. Worship trains attention five times a day; fasting trains desire; zakat trains attachment to wealth.',
        source: 'Qur’an 51:56',
      },
      {
        title: 'No original sin',
        text: 'Adam’s repentance and God’s acceptance of it are in 2:37 — which is why Islam does not teach inherited sin [Q].',
        source: 'Qur’an 2:37',
      },
    ],
    verse: {
      ar: 'وَمَا خَلَقْتُ ٱلْجِنَّ وَٱلْإِنسَ إِلَّا لِيَعْبُدُونِ',
      en: 'And I did not create the jinn and mankind except to worship Me.',
      ref: 'Adh-Dhariyat 51:56',
      surah: 'Adh-Dhaariyat',
      surahAr: 'سُورَةُ الذَّارِيَاتِ',
    },
    gradient: ['#0b3d2c', '#1f8a62'],
    accent: '#e8d49a',
    soft: 'rgba(31, 138, 98, .10)',
    icon: 'compass',
    themes: ['Five pillars', 'Wudu & prayer', 'Halal & haram', 'Good manners'],
  },
  2: {
    name: 'Beliefs',
    ar: 'العقيدة',
    calligraphy: 'ٱلْأَوَّلُ',
    blurb: 'God, angels, books, messengers, the Last Day, decree',
    detail:
      'The unseen architecture of faith: tawhid and the names of God, the angels and the revealed books, prophethood and its finality, death and resurrection, and the balance between divine decree and human responsibility. The Qur’an names the six articles of faith together (2:177, 4:136) [Q].',
    preview: [
      'Oneness of God and His names [Q]',
      'Angels created from light [H, Sahih Muslim 2996]',
      'Jinn from smokeless fire [Q 15:27]',
      'Iblis was of the jinn, not an angel [Q 18:50]',
    ],
    intro:
      'Belief in Islam is not a list of sentences to repeat but a way of seeing reality: that everything exists because Allah wills it, that the unseen is real, and that human choices matter because we are accountable. Two errors distort this level if left uncorrected: empty traditionalism, and rationalism that trims revelation to what a particular age finds comfortable.',
    keyFacts: [
      {
        title: 'Six articles of faith',
        text: 'Belief in God, His angels, His books, His messengers, the Last Day, and divine decree [H, Sahih Muslim].',
        source: 'Hadith of Jibril',
      },
      {
        title: 'Angels and jinn',
        text: 'Angels are created from light and obey God fully [H]. Jinn are from smokeless fire and have free will; some are believers (72:1-15) [Q]. Iblis was of the jinn (18:50) [Q].',
        source: 'Qur’an 15:27, 55:15, 72:1-15, 18:50',
      },
      {
        title: 'The Last Day',
        text: 'Resurrection, the Scale, the Bridge, Paradise and Hell — all described in the Qur’an. The Prophet ﷺ said the most complete believers are those with the best character [H].',
        source: 'Qur’an 21:47, 69:1-37; Hadith',
      },
    ],
    verse: {
      ar: 'هُوَ ٱلْأَوَّلُ وَٱلْءَاخِرُ وَٱلظَّٰهِرُ وَٱلْبَاطِنُ ۖ وَهُوَ بِكُلِّ شَىْءٍ عَلِيمٌ',
      en: 'He is the First and the Last, the Ascendant and the Intimate, and He is, of all things, Knowing.',
      ref: 'Al-Hadid 57:3',
      surah: 'Al-Hadid',
      surahAr: 'سُورَةُ الحَدِيدِ',
    },
    gradient: ['#1c2a4a', '#586fa8'],
    accent: '#e9c97f',
    soft: 'rgba(88, 111, 168, .11)',
    icon: 'moon',
    themes: ['Tawhid', 'Angels & jinn', 'The Last Day', 'Qadar'],
  },
  3: {
    name: 'Worship & Daily Life',
    ar: 'العبادة والحياة',
    calligraphy: 'ٱلصَّلَوٰةَ',
    blurb: 'Purification, prayer, fasting, charity, family',
    detail:
      'Worship in detail and in real life: purification and the types of water, prayer from the first takbir to the salam, fasting and its exemptions, zakat and sadaqah, Hajj, and the ethics of money, marriage and family. The prayer restrains from shameful and wrong conduct (29:45) [Q].',
    preview: [
      'Purification and types of water',
      'Prayer step by step [Q 29:45]',
      'Zakat: who pays and receives',
      'Fasting rules and exemptions',
    ],
    intro:
      'Worship in Islam is a training programme, not a transaction. Wudu teaches you that approach matters; prayer trains attention five times a day; fasting trains desire; zakat trains attachment to wealth; Hajj trains equality and patience.',
    keyFacts: [
      {
        title: 'Five daily prayers',
        text: 'The prayer restrains from shameful and wrong conduct (29:45) [Q]. The test of worship is the character it leaves behind.',
        source: 'Qur’an 29:45',
      },
      {
        title: 'Zakat',
        text: 'An obligatory yearly share of qualifying wealth given to those entitled to it — normally 2.5% of savings held for a lunar year above the nisab, paid to the eight categories named in 9:60 [Q].',
        source: 'Qur’an 9:60',
      },
      {
        title: 'Fasting Ramadan',
        text: 'The ninth month of the Hijri calendar, when fasting is obligatory from dawn to sunset (2:183-185) [Q].',
        source: 'Qur’an 2:183-185',
      },
    ],
    verse: {
      ar: 'إِنَّنِىٓ أَنَا ٱللَّهُ لَآ إِلَٰهَ إِلَّآ أَنَا۠ فَٱعْبُدْنِى وَأَقِمِ ٱلصَّلَوٰةَ لِذِكْرِىٓ',
      en: 'Indeed, I am Allah. There is no deity except Me, so worship Me and establish prayer for My remembrance.',
      ref: 'Ta-Ha 20:14',
      surah: 'Taa-Haa',
      surahAr: 'سُورَةُ طه',
    },
    gradient: ['#0d4a52', '#2d97a0'],
    accent: '#f5d99b',
    soft: 'rgba(45, 151, 160, .11)',
    icon: 'sparkle',
    themes: ['Salah step by step', 'Zakat & sadaqah', 'Fasting', 'Marriage & family'],
  },
  4: {
    name: 'The Qur’an',
    ar: 'القرآن الكريم',
    calligraphy: 'ٱلْقُرْءَان',
    blurb: 'Revelation, compilation, recitation, tafsir',
    detail:
      'How the Qur’an came to be a book: revelation and its recording, the Makki and Madani surahs, the Uthmanic standard text, qira’at and tajweed, translation and its limits, then guided studies of al-Fatihah, al-Kahf, Ya-Sin, ar-Rahman and juz’ Amma.',
    preview: [
      'Revelation and compilation [Q 15:9]',
      'Makki and Madani surahs',
      'Tajweed basics and recitation',
      'Surah al-Fatihah and key surahs',
    ],
    intro:
      'The Qur’an is recited, memorised, written and explained. Revelation came in Arabic; the written text was preserved in a single standard recension; the meaning is carried into other languages by translation, which is an interpretation and never a replacement for the Arabic.',
    keyFacts: [
      {
        title: 'Preservation',
        text: '“Indeed, it is We who sent down the Qur’an and indeed, We will be its guardian” (15:9) [Q].',
        source: 'Qur’an 15:9',
      },
      {
        title: 'Easy for remembrance',
        text: '“And We have certainly made the Qur’an easy for remembrance, so is there any who will remember?” (54:17) [Q].',
        source: 'Qur’an 54:17',
      },
      {
        title: '114 surahs',
        text: 'The Qur’an has 114 surahs, 6,236 verses in the standard Hafs count, and 30 equal parts (juz) for reading in a month [T].',
        source: 'Tradition',
      },
    ],
    verse: {
      ar: 'وَلَقَدْ يَسَّرْنَا ٱلْقُرْءَانَ لِلذِّكْرِ فَهَلْ مِن مُّدَّكِرٍ',
      en: 'And We have certainly made the Qur’an easy for remembrance, so is there any who will remember?',
      ref: 'Al-Qamar 54:17',
      surah: 'Al-Qamar',
      surahAr: 'سُورَةُ القَمَر',
    },
    gradient: ['#3b245a', '#7c63b8'],
    accent: '#efd08c',
    soft: 'rgba(124, 99, 184, .11)',
    icon: 'book-open',
    themes: ['Revelation', 'Tajweed', 'Tafsir', 'Surah studies'],
  },
  5: {
    name: 'The Prophets',
    ar: 'الأنبياء',
    calligraphy: 'رَحْمَة',
    blurb: 'Why prophets were sent — and their stories',
    detail:
      'One message, many messengers. From Adam and Nuh to Ibrahim, Musa and Isa, and the final Messenger Muhammad ﷺ — their trials, their nations, the Qur’anic pattern of warning and mercy, and how scholars treat the Israelite narrations.',
    preview: [
      'Why prophets were sent [Q 21:107]',
      'Adam, Nuh, Ibrahim, Musa, Isa [Q]',
      'The final Messenger Muhammad ﷺ [Q]',
      'Israelite narrations and how scholars treat them',
    ],
    intro:
      'The prophets are a single brotherhood carrying one message: worship Allah alone and avoid false gods (21:25) [Q]. Their stories are not folklore; they are revelation given to strengthen the heart of the Prophet ﷺ and the believers (11:120) [Q].',
    keyFacts: [
      {
        title: '25 named prophets',
        text: 'The Qur’an names 25 prophets and says many others were not named (4:164, 40:78) [Q]. Muhammad ﷺ is the seal of the prophets (33:40) [Q].',
        source: 'Qur’an 4:164, 33:40',
      },
      {
        title: 'Mercy to the worlds',
        text: '“We have not sent you, [O Muhammad], except as a mercy to the worlds” (21:107) [Q].',
        source: 'Qur’an 21:107',
      },
      {
        title: 'No faces depicted',
        text: 'In this hub, prophets are shown through landscape, light and objects only — never as people [T].',
        source: 'Tradition',
      },
    ],
    verse: {
      ar: 'وَمَآ أَرْسَلْنَٰكَ إِلَّا رَحْمَةً لِّلْعَٰلَمِينَ',
      en: 'And We have not sent you, [O Muhammad], except as a mercy to the worlds.',
      ref: 'Al-Anbiya 21:107',
      surah: 'Al-Anbiyaa',
      surahAr: 'سُورَةُ الأَنبِيَاء',
    },
    gradient: ['#6b4310', '#b98638'],
    accent: '#ffe6b0',
    soft: 'rgba(185, 134, 56, .12)',
    icon: 'star',
    themes: ['Why prophets?', 'Ibrahim', 'Musa & Pharaoh', 'The final Messenger'],
  },
  6: {
    name: 'History & Civilization',
    ar: 'التاريخ والحضارة',
    calligraphy: 'خَيْرَ أُمَّة',
    blurb: 'From Arabia to Hausaland: 1,400 years',
    detail:
      'The story after the story: Arabia before Islam, the Makkan years and the Hijra, the rightly guided caliphs, Baghdad’s House of Wisdom, Andalusia, the Ottomans — and the scholars and traders who carried Islam across the Sahara to Kano and Katsina.',
    preview: [
      'Arabia before Islam and Jahiliyyah',
      'The Hijra and the Islamic calendar',
      'Baghdad and the House of Wisdom',
      'West Africa: Kano, Katsina and Sokoto',
    ],
    intro:
      'Islamic history is not a single triumphant line, nor a single story of decline. It is a set of communities responding to revelation, power, trade, migration and conflict across fourteen centuries.',
    keyFacts: [
      {
        title: 'The Hijra',
        text: 'The Prophet’s migration to Madinah in 622 CE begins the Islamic calendar (1 AH) [T].',
        source: 'History',
      },
      {
        title: 'Golden Age',
        text: 'From about 786 to 1258 CE, scholars translated Greek, Persian and Indian works into Baghdad’s House of Wisdom and added original science, medicine and philosophy [T].',
        source: 'History',
      },
      {
        title: 'West Africa',
        text: 'Islam reached Hausaland through trade and scholars. Usman dan Fodio founded the Sokoto Caliphate in 1804 [T].',
        source: 'History',
      },
    ],
    verse: {
      ar: 'كُنتُمْ خَيْرَ أُمَّةٍ أُخْرِجَتْ لِلنَّاسِ تَأْمُرُونَ بِٱلْمَعْرُوفِ وَتَنْهَوْنَ عَنِ ٱلْمُنكَرِ',
      en: 'You are the best nation produced [as an example] for mankind. You enjoin what is right and forbid what is wrong.',
      ref: 'Ali Imran 3:110',
      surah: 'Aal-i-Imraan',
      surahAr: 'سُورَةُ آل عِمرَان',
    },
    gradient: ['#5a2538', '#a45d74'],
    accent: '#f3d3a2',
    soft: 'rgba(164, 93, 116, .11)',
    icon: 'route',
    themes: ['Seerah & caliphs', 'Baghdad & Andalusia', 'West Africa', 'Kano & Katsina'],
  },
}

/** Module lists per level, from the Research Guide (modules 1-210). */
export const LEVEL_MODULES: Record<number, { title: string; slug: string; blurb: string }[]> = {
  1: [
    { title: 'What is Islam?', slug: 'm01-what-is-islam', blurb: 'Islam means submission to Allah — the root s-l-m: to be safe, to be whole [Q].' },
    { title: 'Who is a Muslim?', slug: 'm02-who-is-a-muslim', blurb: 'One who bears witness to tawhid and accepts the obligations [H].' },
    { title: 'The word Allah', slug: 'm03-the-word-allah', blurb: 'Allah is simply the Arabic word for God [T].' },
    { title: 'Muslims in the world', slug: 'm04-muslims-in-the-world', blurb: 'A global community across nations and cultures [T].' },
    { title: 'The Quran in brief', slug: 'm05-the-quran-in-brief', blurb: '114 surahs, revealed over ~23 years, preserved [Q 15:9].' },
    { title: 'The Prophet in brief', slug: 'm06-the-prophet-in-brief', blurb: 'Muhammad ﷺ, mercy to the worlds [Q 21:107].' },
    { title: 'Islam and other faiths', slug: 'm07-islam-and-other-faiths', blurb: 'Respectful engagement with other traditions [T].' },
    { title: 'The Arabic language', slug: 'm08-the-arabic-language', blurb: 'The language of the Qur’an and worship [T].' },
    { title: 'The Hijri calendar', slug: 'm09-the-hijri-calendar', blurb: 'Begins with the Hijra in 622 CE [T].' },
    { title: 'Mosque etiquette', slug: 'm10-mosque-etiquette', blurb: 'Manners and conduct in the house of Allah [T].' },
    { title: 'Greetings and manners', slug: 'm11-greetings-and-manners', blurb: 'Assalamu alaikum and good character [H].' },
    { title: 'The five pillars', slug: 'm12-the-five-pillars', blurb: 'Shahada, salah, zakat, sawm, Hajj [H].' },
    { title: 'The six articles', slug: 'm13-the-six-articles', blurb: 'God, angels, books, messengers, Last Day, decree [H].' },
    { title: 'Common misconceptions', slug: 'm14-common-misconceptions', blurb: 'Clearing up widespread misunderstandings [C].' },
    { title: 'Halal and haram basics', slug: 'm15-halal-and-haram-basics', blurb: 'Permitted and prohibited in daily life [T].' },
    { title: 'Ramadan overview', slug: 'm16-ramadan-overview', blurb: 'Fasting in the ninth month [Q 2:183-185].' },
    { title: 'Eid al-Fitr', slug: 'm17-eid-al-fitr', blurb: 'The festival of breaking the fast [T].' },
    { title: 'Eid al-Adha', slug: 'm18-eid-al-adha', blurb: 'The festival of sacrifice, remembering Ibrahim [Q 37:102-107].' },
    { title: 'Friday prayer', slug: 'm19-friday-prayer', blurb: 'Jumu’ah, the weekly congregational prayer [T].' },
    { title: 'Names of God (selected)', slug: 'm20-names-of-god-selected', blurb: '59:22-24, 7:180, Ayat al-Kursi 2:255 [Q].' },
    { title: 'Prayer for beginners', slug: 'm21-prayer-for-beginners', blurb: 'How to pray from takbir to salam [T].' },
    { title: 'Ablution (wudu)', slug: 'm22-ablution-wudu', blurb: 'Purification before prayer [T].' },
    { title: 'Direction of prayer (qibla)', slug: 'm23-direction-of-prayer-qibla', blurb: 'Facing the Kaaba [Q 2:144].' },
    { title: 'Charity in Islam', slug: 'm24-charity-in-islam', blurb: 'Zakat and sadaqah [Q 9:60].' },
    { title: 'Family in Islam', slug: 'm25-family-in-islam', blurb: 'Rights and duties within the family [T].' },
    { title: 'Neighbours and community', slug: 'm26-neighbours-and-community', blurb: 'Rights of neighbours [H].' },
    { title: 'Honesty in trade', slug: 'm27-honesty-in-trade', blurb: 'Fair dealing in business [T].' },
    { title: 'Kindness to parents', slug: 'm28-kindness-to-parents', blurb: 'Honouring mother and father [Q 17:23-24].' },
    { title: 'Kindness to animals', slug: 'm29-kindness-to-animals', blurb: 'Mercy to all living creatures [H].' },
    { title: 'Environment in Islam', slug: 'm30-environment-in-islam', blurb: 'Stewardship of the earth [T].' },
    { title: 'Death and burial', slug: 'm31-death-and-burial', blurb: 'Rites and beliefs about the afterlife [T].' },
    { title: 'Marriage basics', slug: 'm32-marriage-basics', blurb: 'The contract, rights and manners [T].' },
    { title: 'Islamic greetings in Hausa and Arabic', slug: 'm33-islamic-greetings-hausa-arabic', blurb: 'Sannu da zuwa and assalamu alaikum [T].' },
    { title: 'Glossary', slug: 'm34-glossary', blurb: 'Key terms from ayah to surah [T].' },
    { title: 'Level 1 exam', slug: 'm35-level-1-exam', blurb: '20 questions, pass mark 16.' },
  ],
  2: [
    { title: 'Oneness of God', slug: 'm36-oneness-of-god', blurb: 'Tawhid — God is One with no partners [Q 112:1-4].' },
    { title: 'Surah al-Ikhlas', slug: 'm37-surah-al-ikhlas', blurb: 'The core statement of monotheism [Q 112].' },
    { title: 'Ayat al-Kursi', slug: 'm38-ayat-al-kursi', blurb: 'The throne verse, 2:255 [Q].' },
    { title: 'The names and attributes', slug: 'm39-the-names-and-attributes', blurb: '59:22-24, 7:180 [Q].' },
    { title: 'Shirk and its forms', slug: 'm40-shirk-and-its-forms', blurb: 'Associating partners with God [T].' },
    { title: 'The unseen', slug: 'm41-the-unseen', blurb: 'Belief in what is beyond perception [T].' },
    { title: 'Angels', slug: 'm42-angels', blurb: 'Created from light, they obey God fully [H].' },
    { title: 'Jibril, Mika\'il, Israfil', slug: 'm43-jibril-mikail-israfil', blurb: 'Named angels and their roles [T].' },
    { title: 'Jinn', slug: 'm44-jinn', blurb: 'From smokeless fire, with free will [Q 15:27].' },
    { title: 'Iblis and Adam', slug: 'm45-iblis-and-adam', blurb: 'The refusal to prostrate [Q 2:34, 7:11-18].' },
    { title: 'The revealed books', slug: 'm46-the-revealed-books', blurb: 'Torah, Gospel, Qur’an [T].' },
    { title: 'The Torah and Gospel in Islam', slug: 'm47-the-torah-and-gospel-in-islam', blurb: 'Respected as earlier revelations [T].' },
    { title: 'The role of messengers', slug: 'm48-the-role-of-messengers', blurb: 'Conveying guidance [Q].' },
    { title: 'Prophethood', slug: 'm49-prophethood', blurb: 'Being sent with a message [T].' },
    { title: 'Finality of prophethood', slug: 'm50-finality-of-prophethood', blurb: 'Muhammad ﷺ is the seal [Q 33:40].' },
    { title: 'The Last Day', slug: 'm51-the-last-day', blurb: 'Resurrection and accountability [Q].' },
    { title: 'Death and the grave', slug: 'm52-death-and-the-grave', blurb: 'What happens after death [T].' },
    { title: 'Resurrection', slug: 'm53-resurrection', blurb: 'Being raised again on Judgment Day [Q].' },
    { title: 'The Scale and the Bridge', slug: 'm54-the-scale-and-the-bridge', blurb: 'The weighing of deeds [T].' },
    { title: 'Paradise', slug: 'm55-paradise', blurb: 'The garden promised to believers [Q].' },
    { title: 'Hell', slug: 'm56-hell', blurb: 'The fire for wrongdoers [Q].' },
    { title: 'Divine decree', slug: 'm57-divine-decree', blurb: 'Qadar — Allah’s knowledge and will [T].' },
    { title: 'Free will', slug: 'm58-free-will', blurb: 'Human responsibility within decree [T].' },
    { title: 'Faith and deeds', slug: 'm59-faith-and-deeds', blurb: 'Iman joined with action [H].' },
    { title: 'Increase and decrease of faith', slug: 'm60-increase-and-decrease-of-faith', blurb: 'Faith grows with obedience [T].' },
    { title: 'Repentance', slug: 'm61-repentance', blurb: 'Turning back to Allah [T].' },
    { title: 'Intercession', slug: 'm62-intercession', blurb: 'Shafa’ah on the Last Day [T].' },
    { title: 'Signs of the Hour', slug: 'm63-signs-of-the-hour', blurb: 'Major and minor signs [T].' },
    { title: 'Dajjal and the return of Isa', slug: 'm64-dajjal-and-the-return-of-isa', blurb: 'End-times figures [T].' },
    { title: 'Doubt and reason in Islam', slug: 'm65-doubt-and-reason-in-islam', blurb: 'Asking honest questions [T].' },
    { title: 'Evidence for belief', slug: 'm66-evidence-for-belief', blurb: 'Rational and textual proofs [T].' },
    { title: 'The Muslim response to atheism', slug: 'm67-the-muslim-response-to-atheism', blurb: 'Engaging with unbelief [T].' },
    { title: 'Islam and science: the debate', slug: 'm68-islam-and-science-the-debate', blurb: 'Read both sides, label claims [C].' },
    { title: 'Common disagreements among schools', slug: 'm69-common-disagreements-among-schools', blurb: 'Sunni, Shia and madhhab differences [T].' },
    { title: 'Level 2 exam', slug: 'm70-level-2-exam', blurb: '20 questions, pass mark 16.' },
  ],
  3: [
    { title: 'Purification', slug: 'm71-purification', blurb: 'Taharah — the foundation of prayer [T].' },
    { title: 'Types of water', slug: 'm72-types-of-water', blurb: 'Which water purifies [T].' },
    { title: 'Ablution in detail', slug: 'm73-ablution-in-detail', blurb: 'Wudu step by step [T].' },
    { title: 'Ghusl', slug: 'm74-ghusl', blurb: 'Full ritual bath [T].' },
    { title: 'Prayer times', slug: 'm75-prayer-times', blurb: 'The five daily prayer windows [T].' },
    { title: 'How to pray, step by step', slug: 'm76-how-to-pray-step-by-step', blurb: 'From takbir to salam [T].' },
    { title: 'Recitation in prayer', slug: 'm77-recitation-in-prayer', blurb: 'Qur’an in salah [T].' },
    { title: 'Prayer of the traveller', slug: 'm78-prayer-of-the-traveller', blurb: 'Qasr and jam’ [T].' },
    { title: 'Prayer of the sick', slug: 'm79-prayer-of-the-sick', blurb: 'Praying according to ability [T].' },
    { title: 'Congregation', slug: 'm80-congregation', blurb: 'Praying together in jama’ah [H].' },
    { title: 'Jumu\'ah', slug: 'm81-jumuah', blurb: 'The Friday congregational prayer [T].' },
    { title: 'Eid prayers', slug: 'm82-eid-prayers', blurb: 'The two Eid prayers [T].' },
    { title: 'Funeral prayer', slug: 'm83-funeral-prayer', blurb: 'Salat al-janazah [T].' },
    { title: 'Night prayer', slug: 'm84-night-prayer', blurb: 'Tahajjud and qiyam [T].' },
    { title: 'Supplication (dua)', slug: 'm85-supplication-dua', blurb: 'Calling on Allah [T].' },
    { title: 'Remembrance (dhikr)', slug: 'm86-remembrance-dhikr', blurb: 'Remembering Allah throughout the day [T].' },
    { title: 'Zakat: who pays', slug: 'm87-zakat-who-pays', blurb: 'Obligatory charity on qualifying wealth [Q 9:60].' },
    { title: 'Zakat: who receives', slug: 'm88-zakat-who-receives', blurb: 'The eight categories [Q 9:60].' },
    { title: 'Sadaqah', slug: 'm89-sadaqah', blurb: 'Voluntary charity [T].' },
    { title: 'Waqf', slug: 'm90-waqf', blurb: 'Endowment for community benefit [T].' },
    { title: 'Fasting rules', slug: 'm91-fasting-rules', blurb: 'Ramadan fast from dawn to sunset [Q 2:183-185].' },
    { title: 'Exemptions from fasting', slug: 'm92-exemptions-from-fasting', blurb: 'Illness, travel and other excuses [T].' },
    { title: 'Itikaf', slug: 'm93-itikaf', blurb: 'Spiritual retreat in the mosque [T].' },
    { title: 'Laylat al-Qadr', slug: 'm94-laylat-al-qadr', blurb: 'The Night of Power [Q 97].' },
    { title: 'Hajj: the steps', slug: 'm95-hajj-the-steps', blurb: 'The pilgrimage rites [T].' },
    { title: 'Umrah', slug: 'm96-umrah', blurb: 'The lesser pilgrimage [T].' },
    { title: 'Qurbani', slug: 'm97-qurbani', blurb: 'Sacrifice at Eid al-Adha [Q 37:102-107].' },
    { title: 'Business ethics', slug: 'm98-business-ethics', blurb: 'Honest trade [T].' },
    { title: 'Riba and interest', slug: 'm99-riba-and-interest', blurb: 'Prohibition of usury [Q 2:275-279].' },
    { title: 'Contracts', slug: 'm100-contracts', blurb: 'Agreements and obligations [T].' },
    { title: 'Marriage', slug: 'm101-marriage', blurb: 'The marriage contract and rights [T].' },
    { title: 'Divorce and family law', slug: 'm102-divorce-and-family-law', blurb: 'Talaq and family matters [T].' },
    { title: 'Inheritance', slug: 'm103-inheritance', blurb: 'Faraid — shares of inheritance [T].' },
    { title: 'Dress and modesty', slug: 'm104-dress-and-modesty', blurb: 'Hijab and modest dress [T].' },
    { title: 'Level 3 exam', slug: 'm105-level-3-exam', blurb: '20 questions, pass mark 16.' },
  ],
  4: [
    { title: 'Revelation', slug: 'm106-revelation', blurb: 'How the Qur’an was revealed [T].' },
    { title: 'Makki and Madani surahs', slug: 'm107-makki-and-madani-surahs', blurb: 'Revealed before or after the Hijra [T].' },
    { title: 'Structure of the Quran', slug: 'm108-structure-of-the-quran', blurb: 'Surahs, ayahs, juz’ [T].' },
    { title: 'Names of the Quran', slug: 'm109-names-of-the-quran', blurb: 'Al-Furqan, Al-Dhikr and more [T].' },
    { title: 'The compilation under Abu Bakr', slug: 'm110-the-compilation-under-abu-bakr', blurb: 'The first written collection [T].' },
    { title: 'The standard text under Uthman', slug: 'm111-the-standard-text-under-uthman', blurb: 'The Uthmanic codex [T].' },
    { title: 'Seven ahruf', slug: 'm112-seven-ahruf', blurb: 'The seven modes of recitation [T].' },
    { title: 'Recitation styles (qira\'at)', slug: 'm113-recitation-styles-qiraat', blurb: 'Authentic variations in reading [T].' },
    { title: 'Tajweed basics', slug: 'm114-tajweed-basics', blurb: 'Rules of correct recitation [T].' },
    { title: 'Memorization', slug: 'm115-memorization', blurb: 'Becoming a hafiz [T].' },
    { title: 'Translation and its limits', slug: 'm116-translation-and-its-limits', blurb: 'Translation is interpretation [T].' },
    { title: 'Tafsir: what it is', slug: 'm117-tafsir-what-it-is', blurb: 'Qur’anic exegesis [T].' },
    { title: 'Major tafsirs (Tabari, Ibn Kathir, Qurtubi)', slug: 'm118-major-tafsirs', blurb: 'Classical commentators [T].' },
    { title: 'Reasons of revelation', slug: 'm119-reasons-of-revelation', blurb: 'Asbab al-nuzul [T].' },
    { title: 'Abrogation', slug: 'm120-abrogation', blurb: 'Naskh — later verses replacing earlier [T].' },
    { title: 'Literary challenge (i\'jaz)', slug: 'm121-literary-challenge-ijaz', blurb: 'The Qur’an’s inimitability [Q 2:23].' },
    { title: 'Style of the Quran', slug: 'm122-style-of-the-quran', blurb: 'Its unique literary form [T].' },
    { title: 'Surah al-Fatihah', slug: 'm123-surah-al-fatihah', blurb: 'The opening, recited in every prayer [Q].' },
    { title: 'Surah al-Baqarah overview', slug: 'm124-surah-al-baqarah-overview', blurb: 'The longest surah [Q].' },
    { title: 'Ali Imran', slug: 'm125-ali-imran', blurb: 'Surah 3 [Q].' },
    { title: 'An-Nisa', slug: 'm126-an-nisa', blurb: 'Surah 4 — women and family [Q].' },
    { title: 'Al-Ma\'idah', slug: 'm127-al-maidah', blurb: 'Surah 5 [Q].' },
    { title: 'Al-An\'am', slug: 'm128-al-anam', blurb: 'Surah 6 — cattle [Q].' },
    { title: 'Al-A\'raf', slug: 'm129-al-araf', blurb: 'Surah 7 — the heights [Q].' },
    { title: 'Yusuf', slug: 'm130-yusuf', blurb: 'Surah 12 — “the best of stories” [Q 12:3].' },
    { title: 'Maryam', slug: 'm131-maryam', blurb: 'Surah 19 — Mary and Isa [Q].' },
    { title: 'Al-Kahf', slug: 'm132-al-kahf', blurb: 'Surah 18 — the cave [Q].' },
    { title: 'Ya-Sin', slug: 'm133-ya-sin', blurb: 'Surah 36 — the heart of the Qur’an [T].' },
    { title: 'Ar-Rahman', slug: 'm134-ar-rahman', blurb: 'Surah 55 — the Most Merciful [Q].' },
    { title: 'Al-Mulk', slug: 'm135-al-mulk', blurb: 'Surah 67 — sovereignty [Q].' },
    { title: 'Juz Amma', slug: 'm136-juz-amma', blurb: 'The 30th part, short surahs [T].' },
    { title: 'Quranic themes: justice', slug: 'm137-quranic-themes-justice', blurb: 'Justice in the Qur’an [Q 4:135].' },
    { title: 'Quranic themes: mercy', slug: 'm138-quranic-themes-mercy', blurb: 'Mercy in the Qur’an [Q].' },
    { title: 'Quranic stories', slug: 'm139-quranic-stories', blurb: 'Narratives of past nations [Q].' },
    { title: 'Level 4 exam', slug: 'm140-level-4-exam', blurb: '20 questions, pass mark 16.' },
  ],
  5: [
    { title: 'Why prophets?', slug: 'm141-why-prophets', blurb: 'Guidance for every nation [Q].' },
    { title: 'The first human', slug: 'm142-the-first-human', blurb: 'Adam, created from clay [Q 15:28-29].' },
    { title: 'Idris', slug: 'm143-idris', blurb: 'Truthful and patient [Q 19:56-57].' },
    { title: 'Nuh', slug: 'm144-nuh', blurb: 'Preached 950 years [Q 29:14].' },
    { title: 'Hud', slug: 'm145-hud', blurb: 'Sent to the people of Ad [Q].' },
    { title: 'Salih', slug: 'm146-salih', blurb: 'The she-camel sign [Q].' },
    { title: 'Ibrahim: early life', slug: 'm147-ibrahim-early-life', blurb: 'Breaking idols, the cool fire [Q 21:51-70].' },
    { title: 'Ibrahim: the tests', slug: 'm148-ibrahim-the-tests', blurb: 'The sacrifice test [Q 37:100-107].' },
    { title: 'Hajar, Ismail and Zamzam', slug: 'm149-hajar-ismail-and-zamzam', blurb: 'The spring in Makkah [H].' },
    { title: 'Building the Kaaba', slug: 'm150-building-the-kaaba', blurb: 'With Ismail [Q 2:127].' },
    { title: 'Lut', slug: 'm151-lut', blurb: 'Sent to his people [Q].' },
    { title: 'Ishaq and Yaqub', slug: 'm152-ishaq-and-yaqub', blurb: 'Sons and grandsons of Ibrahim [Q].' },
    { title: 'Yusuf: the dream', slug: 'm153-yusuf-the-dream', blurb: 'Eleven stars, sun and moon [Q 12:4].' },
    { title: 'Yusuf: Egypt', slug: 'm154-yusuf-egypt', blurb: 'From well to storehouses [Q 12].' },
    { title: 'Ayyub', slug: 'm155-ayyub', blurb: 'Patience in suffering [Q 21:83-84].' },
    { title: 'Shuayb', slug: 'm156-shuayb', blurb: 'Honest trade [Q].' },
    { title: 'Musa: birth and youth', slug: 'm157-musa-birth-and-youth', blurb: 'The basket in the river [Q 28:7].' },
    { title: 'Musa: Pharaoh', slug: 'm158-musa-pharaoh', blurb: 'Confronting the tyrant [Q].' },
    { title: 'Musa: the Exodus', slug: 'm159-musa-the-exodus', blurb: 'The sea split [Q 26:63].' },
    { title: 'Musa and Khidr', slug: 'm160-musa-and-khidr', blurb: 'Levels of knowledge [Q 18:60-82].' },
    { title: 'Harun', slug: 'm161-harun', blurb: 'Musa’s brother [Q].' },
    { title: 'Dhul-Kifl', slug: 'm162-dhul-kifl', blurb: 'Listed among the patient [Q 21:85-86].' },
    { title: 'Dawud', slug: 'm163-dawud', blurb: 'Kingship and the Zabur [Q 17:55].' },
    { title: 'Sulayman', slug: 'm164-sulayman', blurb: 'Wind, jinn and the Queen of Sheba [Q].' },
    { title: 'Ilyas and Alyasa', slug: 'm165-ilyas-and-alyasa', blurb: 'Elijah and Elisha [Q].' },
    { title: 'Yunus', slug: 'm166-yunus', blurb: 'The fish and the prayer [Q 21:87].' },
    { title: 'Zakariyya and Yahya', slug: 'm167-zakariyya-and-yahya', blurb: 'Father and son [Q 19].' },
    { title: 'Maryam', slug: 'm168-maryam', blurb: 'Chosen above women [Q 3:42].' },
    { title: 'Isa', slug: 'm169-isa', blurb: 'Born without a father [Q 3:47].' },
    { title: 'Muhammad: overview', slug: 'm170-muhammad-overview', blurb: 'The final Messenger [Q].' },
    { title: 'Prophets in the Quran: a map', slug: 'm171-prophets-in-the-quran-a-map', blurb: 'All 25 named [Q].' },
    { title: 'Common themes in prophetic stories', slug: 'm172-common-themes-in-prophetic-stories', blurb: 'Call, test, response, consequence [T].' },
    { title: 'Israelite narrations: how scholars treat them', slug: 'm173-israelite-narrations', blurb: 'Isra’iliyyat — label as tradition [T].' },
    { title: 'Prophets and women', slug: 'm174-prophets-and-women', blurb: 'Maryam and others [Q].' },
    { title: 'Level 5 exam', slug: 'm175-level-5-exam', blurb: '20 questions, pass mark 16.' },
  ],
  6: [
    { title: 'Arabia before Islam', slug: 'm176-arabia-before-islam', blurb: 'Jahiliyyah and Makkah [T].' },
    { title: 'Makkah and the Kaaba', slug: 'm177-makkah-and-the-kaaba', blurb: 'The first house of worship [Q].' },
    { title: 'The Prophet\'s early life', slug: 'm178-the-prophets-early-life', blurb: 'Born in Makkah, al-Amin [T].' },
    { title: 'The first revelation', slug: 'm179-the-first-revelation', blurb: 'Hira, 96:1-5 [Q].' },
    { title: 'Persecution in Makkah', slug: 'm180-persecution-in-makkah', blurb: 'Early opposition [T].' },
    { title: 'Abyssinia', slug: 'm181-abyssinia', blurb: 'The first migration [T].' },
    { title: 'Isra and Mi\'raj', slug: 'm182-isra-and-mi-raj', blurb: 'Night journey and ascent [Q 17:1].' },
    { title: 'The Hijra', slug: 'm183-the-hijra', blurb: 'Migration to Madinah, 622 CE [T].' },
    { title: 'Building Madinah', slug: 'm184-building-madinah', blurb: 'The mosque and community [T].' },
    { title: 'Badr', slug: 'm185-badr', blurb: 'The first battle [Q 3:123].' },
    { title: 'Uhud', slug: 'm186-uhud', blurb: 'A setback [Q 3:121-175].' },
    { title: 'The Trench', slug: 'm187-the-trench', blurb: 'The siege of Madinah [Q 33:9-27].' },
    { title: 'Hudaybiyyah', slug: 'm188-hudaybiyyah', blurb: 'The ten-year truce [Q 48:1-29].' },
    { title: 'Conquest of Makkah', slug: 'm189-conquest-of-makkah', blurb: 'Peaceful entry, 630 CE [Q 110].' },
    { title: 'The Farewell Pilgrimage', slug: 'm190-the-farewell-pilgrimage', blurb: 'The final sermon [T].' },
    { title: 'The rightly guided caliphs', slug: 'm191-the-rightly-guided-caliphs', blurb: 'Abu Bakr, Umar, Uthman, Ali [T].' },
    { title: 'The Umayyads', slug: 'm192-the-umayyads', blurb: 'Damascus, 661-750 [T].' },
    { title: 'The Abbasids', slug: 'm193-the-abbasids', blurb: 'Baghdad, 750-1258 [T].' },
    { title: 'Baghdad and the House of Wisdom', slug: 'm194-baghdad-and-the-house-of-wisdom', blurb: 'Translation and science [T].' },
    { title: 'Andalusia', slug: 'm195-andalusia', blurb: 'Muslim Spain [T].' },
    { title: 'Science and medicine', slug: 'm196-science-and-medicine', blurb: 'Golden Age scholars [T].' },
    { title: 'Education and libraries', slug: 'm197-education-and-libraries', blurb: 'Al-Qarawiyyin and more [T].' },
    { title: 'The Crusades', slug: 'm198-the-crusades', blurb: '1095-1291 [T].' },
    { title: 'The Mongols', slug: 'm199-the-mongols', blurb: '1258 and Ain Jalut [T].' },
    { title: 'The Ottomans', slug: 'm200-the-ottomans', blurb: '1299-1922 [T].' },
    { title: 'Mughal and Safavid states', slug: 'm201-mughal-and-safavid-states', blurb: 'South Asia and Iran [T].' },
    { title: 'Sunni and Shia: history', slug: 'm202-sunni-and-shia-history', blurb: 'The leadership question [T].' },
    { title: 'Sufism: history', slug: 'm203-sufism-history', blurb: 'Islamic mysticism [T].' },
    { title: 'Islamic law: development', slug: 'm204-islamic-law-development', blurb: 'Fiqh and the madhhabs [T].' },
    { title: 'Islam in West Africa', slug: 'm205-islam-in-west-africa', blurb: 'Trade, scholars and empires [T].' },
    { title: 'Kano and Katsina', slug: 'm206-kano-and-katsina', blurb: 'Hausaland centres [T].' },
    { title: 'Usman dan Fodio and the Sokoto Caliphate', slug: 'm207-usman-dan-fodio-and-the-sokoto-caliphate', blurb: 'Founded 1804 [T].' },
    { title: 'Colonial period and after', slug: 'm208-colonial-period-and-after', blurb: 'Modern Muslim history [T].' },
    { title: 'Muslims today', slug: 'm209-muslims-today', blurb: 'The global ummah [T].' },
    { title: 'Level 6 exam', slug: 'm210-level-6-exam', blurb: '20 questions, pass mark 16.' },
  ],
}

/** Difficulty → question count for lesson quizzes. */
export const DIFFICULTY_QUESTION_COUNT: Record<string, number> = {
  easy: 10,
  medium: 15,
  hard: 25,
}

export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'Easy · 10 questions',
  medium: 'Intermediate · 15 questions',
  hard: 'Hard · 25 questions',
}

export const PASS_MARK = 65
