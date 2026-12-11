/**
 * Study Hub editorial content.
 *
 * Qur'anic text and Sahih International translation were fetched from the
 * Tanzil / AlQuran Cloud editions used by the Qur'an reader, so the Arabic is
 * the Uthmani text and every line carries its surah and ayah reference.
 * Level descriptions are condensed from the NAMETS Islam Foundations
 * Research Guide (levels 1-6) and its West Africa / Hausaland material.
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
    ar: 'وَتِلْكَ ٱلْأَمْثَٰلُ نَضْرِبُهَا لِلنَّاسِ ۖ وَمَا يَعْقِلُهَآ إِلَّا ٱلْعَٰلِمُونَ',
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

export const LEVEL_META: Record<number, LevelMeta> = {
  1: {
    name: 'Foundations',
    ar: 'الأساسيات',
    calligraphy: 'ٱعْبُدُونِ',
    blurb: 'What Islam is and how its daily life works',
    detail:
      'Begin where everyone begins: who God is, what a Muslim believes, the five pillars and six articles, and the ordinary manners — greeting, cleaning, praying, giving — that turn belief into a daily practice.',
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
      'The unseen architecture of faith: tawhid and the names of God, the angels and the revealed books, prophethood and its finality, death and resurrection, and the balance between divine decree and human responsibility.',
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
      'Worship in detail and in real life: purification and the types of water, prayer from the first takbir to the salam, fasting and its exemptions, zakat and sadaqah, hajj, and the ethics of money, marriage and family.',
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
