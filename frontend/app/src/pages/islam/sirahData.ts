/**
 * Seerah timeline — the life of Prophet Muhammad ﷺ.
 * Source: the Islam Foundations Master Research Guide §13 plus the
 * standard early biographies it cites (Ibn Ishaq via Ibn Hisham, Ibn Sa'd,
 * the hadith collections) [T]. Dates are approximate; Qur'an links [Q].
 */
export interface SirahEvent {
  date: string
  title: string
  detail: string
  quranRef?: string
  scene: string
}

export const SIRAH_EVENTS: SirahEvent[] = [
  { date: '~570 CE', title: 'Birth in Makkah', detail: 'Born in Makkah in the Year of the Elephant — the year Surah al-Fil (105) remembers, when Abraha\'s army turned back. His father Abdullah had died before his birth.', quranRef: '105', scene: 'The Year of the Elephant — a baby born in Makkah' },
  { date: '~576 CE', title: 'Orphaned, then raised by his uncle', detail: 'His mother Amina dies when he is about six. His grandfather Abd al-Muttalib raises him, then his uncle Abu Talib after the grandfather\'s death.', quranRef: '93:6', scene: '“Did He not find you an orphan and shelter you?” [Q 93:6]' },
  { date: '~595 CE', title: 'Marriage to Khadijah; al-Amin', detail: 'Working for the merchant Khadijah, the young Muhammad\'s honesty wins her trust; they marry. Makkah knows him as al-Amin — the Trustworthy.', scene: 'Known in Makkah as al-Amin, the Trustworthy' },
  { date: '~610 CE', title: 'The first revelation', detail: 'Meditating in the cave of Hira at about forty, in Ramadan, he receives the first verses: “Read, in the name of your Lord who created.” Khadijah believes first and comforts him.', quranRef: '96:1-5', scene: 'Light in the cave of Hira [Q 96:1]' },
  { date: '~613 CE', title: 'The public call begins', detail: 'He calls publicly to worship Allah alone. Opposition grows — mockery, boycott pressure, and persecution of the early Muslims.', quranRef: '15:94', scene: '“So proclaim that which you are commanded” [Q 15:94]' },
  { date: '~615 CE', title: 'Migration to Abyssinia', detail: 'Some Muslims emigrate to Abyssinia, where the Christian king gives them protection and refuses to hand them over.', scene: 'A king across the sea grants protection' },
  { date: '~617–619 CE', title: 'Boycott and the Year of Sorrow', detail: 'Quraysh boycotts the Prophet\'s clan in the valley of Abu Talib. Khadijah and Abu Talib die in this period — the “Year of Sorrow”.', scene: 'Three years in the valley; a year of sorrow' },
  { date: '~619 CE', title: 'Rejected at Ta\'if', detail: 'Seeking support beyond Makkah, he is rejected and stoned at Ta\'if, and prays for his people rather than against them.', scene: 'Turned away at Ta\'if, praying for his people' },
  { date: '~620 CE', title: 'The Night Journey (Isrā\' and Miʿrāj)', detail: 'Taken by night from Makkah to Jerusalem and ascended — the journey linked in tradition to the institution of the five daily prayers.', quranRef: '17:1', scene: '“Glory to Him who took His servant by night…” [Q 17:1]' },
  { date: '621–622 CE', title: 'The pledges at ʿAqabah', detail: 'People of Yathrib pledge allegiance at al-ʿAqabah — the groundwork for a new home and community.', scene: 'A covenant by night at al-ʿAqabah' },
  { date: '622 CE', title: 'The Hijra to Madinah — 1 AH', detail: 'The migration to Madinah begins the Islamic calendar. He builds the mosque and drafts the agreement among Madinah\'s communities — the “Constitution of Madinah”.', quranRef: '9:40', scene: 'The Hijra — a new beginning, year one' },
  { date: '624 CE', title: 'Battle of Badr', detail: 'A Muslim victory against a larger Makkan force, remembered in the Qur\'an with gratitude for divine help.', quranRef: '3:123', scene: 'Badr — “Allah already gave you victory at Badr” [Q 3:123]' },
  { date: '625 CE', title: 'Battle of Uhud', detail: 'A setback for the Muslims; the Qur\'an teaches through it — obedience, steadfastness, and returning to Allah after grief.', quranRef: '3:121-175', scene: 'Uhud — lessons in a setback [Q 3:121]' },
  { date: '627 CE', title: 'The Trench', detail: 'A confederate army besieges Madinah; a trench dug across the open side holds the city until the siege fails.', quranRef: '33:9-27', scene: 'The trench holds Madinah [Q 33:9]' },
  { date: '628 CE', title: 'Treaty of Hudaybiyyah', detail: 'A ten-year truce with Makkah that looks like compromise but opens the way to the peaceful conquest of the city two years later.', quranRef: '48:1-29', scene: '“Indeed, We have given you a clear conquest” [Q 48:1]' },
  { date: '630 CE', title: 'The peaceful entry into Makkah', detail: 'Makkah is entered with very few clashes and a general amnesty. The idols are removed from the Kaaba and the House is restored to worship of Allah alone.', quranRef: '110', scene: 'Forgiveness at the moment of victory' },
  { date: '630–631 CE', title: 'Ḥunayn and ʿTabūk', detail: 'Further expeditions consolidate the new order in Arabia.', quranRef: '9', scene: 'Consolidation across Arabia' },
  { date: '632 CE', title: 'The Farewell Pilgrimage', detail: 'His final Hajj and sermon establish the rites still performed today, emphasising the sanctity of life and property and the rights of women.', scene: 'The Farewell Sermon' },
  { date: '632 CE', title: 'His passing in Madinah', detail: 'He dies in Madinah, in the room of his wife ʿĀ\'ishah, at about sixty-three — “the Seal of the Prophets”, having left the Book and his example as a trust.', quranRef: '3:144', scene: '“Muhammad is only a messenger; messengers have passed away before him” [Q 3:144]' },
]

export interface CaliphEra {
  period: string
  name: string
  points: string
}

export const CALIPHS: CaliphEra[] = [
  { period: '632–634', name: 'Abū Bakr', points: 'First Caliph. The Ridda wars; the Qur\'an first gathered between covers in his time.' },
  { period: '634–644', name: 'ʿUmar', points: 'Expansion into Syria, Egypt and Persia. Jerusalem under Muslim rule c. 637.' },
  { period: '644–656', name: 'ʿUthmān', points: 'The standard written text of the Qur\'an distributed c. 650. He is killed in 656.' },
  { period: '656–661', name: 'ʿAlī', points: 'The first civil war — the Camel (656) and Ṣiffīn (657). Assassinated in 661.' },
]

export interface EmpireEra {
  period: string
  name: string
  points: string
}

export const EMPIRES: EmpireEra[] = [
  { period: '661–750', name: 'Umayyads (Damascus)', points: 'Dome of the Rock built 691. Muslim rule reaches Spain in 711.' },
  { period: '680', name: 'Karbala', points: 'Ḥusayn, the Prophet\'s grandson, is killed — central to Shia memory.' },
  { period: '750–1258', name: 'Abbasids (Baghdad)', points: 'House of Wisdom under Hārūn al-Rashīd (786–809) and al-Ma\'mūn (809–833): the Golden Age of translation and science.' },
  { period: '909–1171', name: 'Fatimids (Egypt)', points: 'Al-Azhar founded in Cairo c. 970.' },
  { period: '1095–1291', name: 'The Crusades', points: 'Ṣalāḥ al-Dīn retakes Jerusalem in 1187.' },
  { period: '1258', name: 'Mongols sack Baghdad', points: 'The Mamluks defeat the Mongols at ʿAyn Jālūt in 1260.' },
  { period: '1299–1922', name: 'Ottomans', points: 'Constantinople falls in 1453. The caliphate is abolished in 1924.' },
  { period: '1501–1857', name: 'Safavids & Mughals', points: 'Safavid Iran (1501–1736) and the Mughal Empire in South Asia (1526–1857).' },
]

export interface WestAfricaEvent {
  date: string
  title: string
  detail: string
}

export const WEST_AFRICA: WestAfricaEvent[] = [
  { date: '~11th c.', title: 'Kanem', detail: 'Mai Hume Jilmi of Kanem is reported to have adopted Islam between about 1085 and 1097 — verify against academic sources before citing the exact years.' },
  { date: '1349–1385', title: 'Kano: the Wangarawa scholars', detail: 'Under Yāji dan Tsamiya, Shaykh ʿAbdurraḥmān Zaite and Wangarawa scholars spread Islam in Kano. Main source: the Asl al-Wangariyin.' },
  { date: '~1492', title: 'al-Māghilī visits Katsina & Kano', detail: 'Muhammad al-Māghilī of Tlemcen visits at the invitation of Muhammad Rumfa of Kano, advising on governance and learning.' },
  { date: '1512', title: 'Songhai takes Katsina', detail: 'Askia Muhammad of Songhai conquers Katsina, further supporting Islam\'s spread there.' },
  { date: '1549–1566', title: 'Islamic marriage law in Katsina', detail: 'Ibrahim Maje introduces Islamic marriage law in Katsina.' },
  { date: '1754', title: 'Usman dan Fodio born', detail: 'Born in Maratta, Gobir — teacher, reformer, and founder of the Sokoto Caliphate.' },
  { date: '1804', title: 'Gudu → Sokoto Caliphate', detail: 'After conflict with King Yunfa of Gobir, dan Fodio leaves for Gudu; on 21 February his followers pledge allegiance to him as Amīr al-Mu\'minīn. The Sokoto Caliphate begins.' },
  { date: '1807–1809', title: 'Katsina, Daura, Kano, Gobir', detail: 'The jihad takes Katsina, Daura and Kano (1807) and Gobir (1809). Muhammad Bello founds the city of Sokoto in 1809.' },
  { date: '1903', title: 'British take Sokoto', detail: 'The caliphate\'s political authority ends; the Sultan\'s title continues to this day.' },
]

export interface GoldenAgeScholar {
  name: string
  field: string
  knownFor: string
}

export const GOLDEN_AGE: GoldenAgeScholar[] = [
  { name: 'al-Khwārizmī (d. ~850)', field: 'Mathematics', knownFor: 'Systematic algebra — the word comes from al-jabr. His name gave us “algorithm”.' },
  { name: 'al-Rāzī (Rhazes, d. ~925)', field: 'Medicine', knownFor: 'Distinguished smallpox from measles; prolific clinical works.' },
  { name: 'Ibn al-Haytham (Alhazen, 965–~1040)', field: 'Optics', knownFor: 'The Book of Optics and the experimental method.' },
  { name: 'al-Zahrāwī (Albucasis, d. ~1013)', field: 'Surgery', knownFor: 'An illustrated surgical encyclopedia with instrument designs.' },
  { name: 'Ibn Sīnā (Avicenna, 980–1037)', field: 'Medicine', knownFor: 'The Canon of Medicine — a standard text in Europe for centuries.' },
  { name: 'al-Bīrūnī (973–after 1050)', field: 'Astronomy & geography', knownFor: 'Measurements and detailed studies of peoples and sciences.' },
  { name: 'Fāṭima al-Fihrī (9th c.)', field: 'Education', knownFor: 'Founded al-Qarawiyyīn library and school in Fez.' },
]
