/**
 * The 25 Qur'an-named prophets — data layer for the Stories experience.
 * Sources: the Islam Foundations Master Research Guide (Sections 5 & 11),
 * cross-checked with the MyIslam "Stories of the Prophets" lineage, and
 * the classical sources the guide cites (Ibn Kathir's Qisas al-Anbiya,
 * al-Tabari, al-Tha'labi). Every claim is labelled [Q] Qur'an, [H] hadith,
 * [T] tradition. No faces are depicted anywhere — scenes are landscapes,
 * light and objects only.
 */
export type SceneKind =
  | 'garden' | 'stars' | 'flood' | 'dunes' | 'mountain' | 'fire' | 'night'
  | 'spring' | 'well' | 'healing' | 'scales' | 'sea' | 'mount' | 'birds'
  | 'palace' | 'sunrise' | 'palms' | 'deepsea' | 'lamp' | 'purity'
  | 'claybirds' | 'hira' | 'generic'

export interface StoryScene {
  kind: SceneKind
  caption: string
}

export interface Prophet {
  slug: string
  order: number
  name_en: string
  name_ar: string
  biblical?: string
  meaning: string
  relation: string
  tagline: string
  sceneTitle: string
  quranRefs: string[]
  people: string
  period: string
  ululAzm?: boolean
  color: string
  bio: string
  story: string[]
  scenes: StoryScene[]
  lessons: string[]
  ageNote: string
}

export const PROPHETS: Prophet[] = [
  {
    slug: 'adam', order: 1, name_en: 'Adam', name_ar: 'آدم', meaning: 'The first human',
    relation: 'Father of humanity', tagline: 'Taught the names of all things; the first garden',
    sceneTitle: 'The first garden', quranRefs: ['2:30-39', '7:11-27', '15:26-44', '20:115-123', '38:71-85'],
    people: 'The angels and his spouse', period: 'The beginning of mankind', color: '#2d7d5a',
    bio: 'The first human being and the first prophet. Allah created him from clay gathered from across the earth, breathed His spirit into him, taught him the names of all things, and commanded the angels to prostrate to him — all did except Iblis. After he and his spouse ate from the forbidden tree, they turned to Allah in repentance and were forgiven, then sent down to the earth.',
    story: [
      'Allah gathered clay from the earth and formed Adam, then breathed His spirit into him [Q 15:28-29]. He taught Adam the names of all things [Q 2:31], and the angels admitted they knew only what He had taught them.',
      'When Allah commanded the angels to prostrate to Adam as an honour, they all prostrated — except Iblis, who refused out of arrogance, saying he was created from fire and man from clay [Q 7:11-12, 2:34].',
      'Adam and his spouse were placed in the Garden and warned about one tree [Q 2:35]. Satan tempted them, they ate, and immediately they turned back: “Our Lord, we have wronged ourselves, and if You do not forgive us and have mercy upon us, we will surely be among the losers” [Q 7:23].',
      'Allah accepted their repentance [Q 2:37] — Islam teaches no inherited sin. They were sent down to earth to live, to multiply and to worship [Q 2:36-38].',
    ],
    scenes: [
      { kind: 'garden', caption: 'Clay, breath, and the teaching of the names' },
      { kind: 'garden', caption: 'The prostration — and the one who refused' },
      { kind: 'garden', caption: 'A mistake, a sincere turn, and forgiveness' },
    ],
    lessons: ['Humility, against the arrogance of Iblis', 'Quick repentance after a mistake — the door never closes', 'Knowledge raised mankind above the angels in that moment', 'No one carries another’s sin'],
    ageNote: 'Not in the Qur\'an. Tradition reports about 1,000 years (some say 960) [T].',
  },
  {
    slug: 'idris', order: 2, name_en: 'Idris', name_ar: 'إدريس', meaning: '“The truthful one”',
    relation: 'Descendant of Adam', tagline: 'Truthful and patient; raised to a high station',
    sceneTitle: 'The pen and the stars', quranRefs: ['19:56-57', '21:85'],
    people: 'His people (not named)', period: 'Early generations after Adam', color: '#7a6a3a',
    bio: 'A prophet the Qur\'an describes as "a man of truth and a prophet" whom Allah "raised to a high station" (19:56-57), and counts among the patient (21:85). Tradition often links him with the first writing with the pen.',
    story: [
      'The Qur\'an mentions Idris only twice, but with great honour: he was truthful and a prophet, and Allah raised him to a high station [Q 19:56-57].',
      'He is listed among those recognised for patience [Q 21:85]. Beyond this, the Qur\'an gives no further detail — and this short, respectful account is complete in itself.',
      'Some scholars identify Idris with Enoch (Hanokh) [T], and tradition credits him with early writing and astronomy — opinions, not Qur\'anic statements, so we keep them clearly labelled.',
    ],
    scenes: [
      { kind: 'stars', caption: '“Raised to a high station” [Q 19:57]' },
      { kind: 'stars', caption: 'Truthfulness and patience, remembered' },
    ],
    lessons: ['Truthfulness in every word', 'Patience in quiet, unrecorded service', 'Honour comes from Allah, not from fame'],
    ageNote: 'Not specified. A figure of 365 circulates without a strong source [T].',
  },
  {
    slug: 'nuh', order: 3, name_en: 'Nuh', name_ar: 'نوح', biblical: 'Noah', meaning: '“Rest” — the caller of nine centuries',
    relation: 'Descendant of Idris', tagline: 'Called his people for 950 years; the Ark upon the flood',
    sceneTitle: 'The Ark upon the flood', quranRefs: ['71 (whole surah)', '7:59-64', '11:25-48', '29:14-15', '54:9-17'],
    people: 'His people', period: '9½ centuries of preaching', ululAzm: true, color: '#1f6f9f',
    bio: 'Sent to a people who had turned to idols, Nuh called them to worship Allah alone for 950 years — by night and by day, openly and in private — yet only a few believed. Allah commanded him to build the Ark, and when the flood came it carried the believers to safety, resting on Mount Judi (11:44). He is one of the five messengers of firm resolve.',
    story: [
      'Nuh called his people night and day, openly and secretly [Q 71:4-5], warning them of a painful day. They put their fingers in their ears and wrapped themselves in their garments, too proud to listen [Q 71:6-7].',
      'He preached for 950 years [Q 29:14] — nine and a half centuries of patience. Only a few believed.',
      'Allah commanded him to build the Ark under His eyes and revelation [Q 11:37]. As he built, the leaders mocked him: “We see you as nothing but a human like us” [Q 11:38]. He answered that if they laughed at him, he laughed at them.',
      'When the appointed flood came — the oven gushing water — Nuh called to his son who stood apart: “Embark with us and do not be with the disbelievers.” The son refused and drowned, and Nuh learned that blood ties do not save without faith [Q 11:42-43].',
      'The Ark came to rest on al-Judi [Q 11:44], and Nuh came down as a blessing upon the worlds [Q 11:48].',
    ],
    scenes: [
      { kind: 'flood', caption: 'Nine hundred and fifty years of calling [Q 29:14]' },
      { kind: 'flood', caption: 'Building the Ark while a nation laughs' },
      { kind: 'flood', caption: 'The flood, and rest upon al-Judi' },
    ],
    lessons: ['Persistence when a message is rejected for a lifetime', 'Family ties do not save anyone without faith [Q 66:10]', 'Obedience to Allah when the plan looks impossible', 'Patience is measured in centuries, not days'],
    ageNote: 'He preached 950 years [Q 29:14]; his death is not described in the Qur\'an.',
  },
  {
    slug: 'hud', order: 4, name_en: 'Hud', name_ar: 'هود', meaning: '“The guide”',
    relation: 'Descendant of Nuh', tagline: 'Sent to ʿĀd, builders of lofty towers; the roaring wind',
    sceneTitle: 'The wind over the dunes of ʿĀd', quranRefs: ['7:65-72', '11:50-60', '26:123-140', '46:21-26', '69:6-8'],
    people: 'The people of ʿĀd', period: 'Ancient Arabia, at al-Ahqaf (the sand dunes)', color: '#c28a3d',
    bio: 'Sent to the people of ʿĀd among the sand dunes of al-Ahqaf — a powerful nation famed for lofty buildings and great strength. Hud reminded them of Allah\'s blessings and called them to worship Him alone, but they mocked him. Allah sent a furious, roaring wind that raged for seven nights and eight days, while Hud and the believers were saved (69:6-7).',
    story: [
      'Hud was sent to ʿĀd, a people who built great structures on every high place, boasting of their strength and monuments [Q 26:128-130].',
      'He called them: “Worship Allah; you have no god other than Him. Will you not fear Him?” [Q 11:50]. They accused him of foolishness and demanded the punishment he warned of.',
      'Allah sent against them a violent, roaring wind for seven nights and eight days in succession — you would have seen people fallen like hollow trunks of palm trees [Q 69:6-7].',
      'Hud and the believers with him were saved [Q 11:58]. Their ruined dwellings remain a sign in the wind-swept dunes of al-Ahqaf [Q 46:25-26].',
    ],
    scenes: [
      { kind: 'dunes', caption: 'Lofty towers on the sand dunes' },
      { kind: 'dunes', caption: 'Seven nights and eight days of roaring wind [Q 69:7]' },
    ],
    lessons: ['Power and building do not protect against arrogance', 'Remembering blessings is the beginning of gratitude', 'A warning refused becomes a sign remaining'],
    ageNote: 'Not specified. A figure of 150 is reported without a strong source [T].',
  },
  {
    slug: 'salih', order: 5, name_en: 'Salih', name_ar: 'صالح', meaning: '“Righteous”',
    relation: 'Descendant of Nuh', tagline: 'Sent to Thamūd; the she-camel as a sign',
    sceneTitle: 'The she-camel of Thamūd', quranRefs: ['7:73-79', '11:61-68', '26:141-159', '54:23-31', '91:11-15'],
    people: 'The people of Thamūd', period: 'North-west Arabia (al-Hijr — Hegra)', color: '#8a6a45',
    bio: 'Sent to Thamūd, who carved their homes out of the mountains (7:74). When they demanded a sign, Allah brought forth a she-camel and told them to let her drink on her appointed day and not to harm her. Instead they hamstrung her, and after three days a mighty blast seized them, while Salih and those who believed were saved (11:64-67).',
    story: [
      'Salih was sent to Thamūd, who carved homes from the mountains and lived in ease [Q 7:74]. He called them away from pride to the worship of Allah alone.',
      'When they demanded a sign, Allah raised a she-camel from the rock and set her a fair share: she would drink on her appointed day, and no harm was to touch her [Q 26:155-156].',
      'But the arrogant among them hamstrung her [Q 91:12]. Salih warned them: enjoy yourselves in your homes for three days — a promise not to be denied [Q 11:65].',
      'A mighty cry seized them at dawn, and they lay fallen in their homes as if they had never lived there [Q 11:67, 7:78]. Salih turned from them and grieved only for a heedless people.',
    ],
    scenes: [
      { kind: 'mountain', caption: 'Homes carved from the mountain rock' },
      { kind: 'mountain', caption: 'The she-camel and her appointed day' },
      { kind: 'dunes', caption: 'Three days of respite — then the mighty cry' },
    ],
    lessons: ['Fair sharing of resources is a moral duty', 'Mocking a clear sign has consequences', 'Cities that ignore justice do not last'],
    ageNote: 'Not specified.',
  },
  {
    slug: 'ibrahim', order: 6, name_en: 'Ibrahim', name_ar: 'إبراهيم', biblical: 'Abraham', meaning: '“Father of nations”; Khalil Allah, Friend of Allah',
    relation: 'Descendant of Nuh', tagline: 'Khalil Allah — the fire made cool, the Kaaba raised',
    sceneTitle: 'Fire made cool and peaceful', quranRefs: ['2:124-141', '2:258-260', '6:74-83', '14:35-41', '19:41-50', '21:51-73', '37:83-113'],
    people: 'His father’s people, then the Levant and Makkah', period: 'Mesopotamia → Canaan → Arabia [T]', ululAzm: true, color: '#b07d1e',
    bio: 'Khalil Allah, the intimate friend of Allah, and the father of prophets. As a young man he broke his people\'s idols and was thrown into a great fire, which Allah commanded to be "coolness and safety" (21:69). He left Hajar and Ismail in the valley of Makkah, later raised the foundations of the Kaaba with Ismail, and showed complete submission when commanded to sacrifice his son. He is one of the five messengers of firm resolve.',
    story: [
      'As a youth, Ibrahim reasoned his way to the truth: he watched a star, then the moon, then the sun — each setting — and concluded they could not be his Lord [Q 6:76-79]. He turned his face to the One who created the heavens and the earth.',
      'He shattered his people\'s idols and left the largest standing, so they would reason about who had done it [Q 21:58-63]. Enraged, they cast him into a fire — and Allah said: “O fire, be coolness and safety upon Ibrahim” [Q 21:69].',
      'He debated a king who claimed godhood, and Allah confounded him [Q 2:258]. Tested with several commands, Ibrahim fulfilled them all, and Allah made him a leader for mankind [Q 2:124].',
      'He settled Hajar and the infant Ismail in the barren valley of Makkah, praying that hearts would incline to them [Q 14:37]. Years later father and son raised the foundations of the Kaaba together [Q 2:127].',
      'In his old age he saw, in a dream, that he must sacrifice his son. The boy submitted, Ibrahim submitted, and Allah ransomed him with a great sacrifice [Q 37:102-107] — commemorated at Eid al-Adha.',
    ],
    scenes: [
      { kind: 'stars', caption: 'Star, moon, sun — none of them could be his Lord [Q 6:76-79]' },
      { kind: 'fire', caption: '“O fire, be coolness and safety” [Q 21:69]' },
      { kind: 'mountain', caption: 'Raising the foundations of the Kaaba [Q 2:127]' },
      { kind: 'night', caption: 'The dream of sacrifice — and the great ransom [Q 37:107]' },
    ],
    lessons: ['Use reason to reach the truth, step by step', 'Obedience over attachment', 'The origin of Hajj rites — Safa and Marwah [Q 2:158]', 'A father’s prayers for his family [Q 14:35-41]'],
    ageNote: 'Ibn Kathir gives 175 years; others 195 or 200 [T]. No authentic narration fixes his exact age.',
  },
  {
    slug: 'lut', order: 7, name_en: 'Lut', name_ar: 'لوط', biblical: 'Lot', meaning: '“Veiled in light”',
    relation: 'Nephew of Ibrahim', tagline: 'Believed in his uncle Ibrahim; leaving by night',
    sceneTitle: 'Leaving by night', quranRefs: ['7:80-84', '11:77-83', '15:57-77', '26:160-175', '29:28-35'],
    people: 'The people of Sodom', period: 'The Dead Sea region [T]', color: '#5b6b62',
    bio: 'The nephew of Ibrahim, who believed in him and emigrated with him. Lut was sent to the people of Sodom, who committed shameful deeds no people before them had done and robbed travellers on the road. Angels came and told him to leave by night with his family, except his wife, before the towns were overturned and rained upon with stones (11:81-82).',
    story: [
      'Lut believed in his uncle Ibrahim and travelled with him [Q 29:26]. He was sent to a people who committed an act no nation had committed before them, and who waylaid travellers and committed evil in their gatherings [Q 7:80-81, 29:29].',
      'Year after year he warned them, but they threatened to expel him: “Expel them from your city; indeed, they are people who keep themselves pure” — mocking his purity [Q 7:82].',
      'Angels came to Lut with glad tidings and a command: travel by night with your family, except your wife — she will be among those who remain behind [Q 11:81, 15:65].',
      'At dawn the cities were overturned and rained upon with marked stones [Q 11:82]. Lut and the believers were saved by mercy [Q 54:34].',
    ],
    scenes: [
      { kind: 'night', caption: 'A lone believer warning a heedless city' },
      { kind: 'night', caption: '“Travel by night” — the angels’ command [Q 11:81]' },
    ],
    lessons: ['Standing for what is right when you are almost alone', 'Faith cannot be inherited from a spouse or relative [Q 66:10]', 'Purity mocked today is vindicated tomorrow'],
    ageNote: 'Not specified.',
  },
  {
    slug: 'ismail', order: 8, name_en: 'Ismail', name_ar: 'إسماعيل', biblical: 'Ishmael', meaning: '“Allah hears”',
    relation: 'Son of Ibrahim and Hajar', tagline: 'Helped raise the Kaaba; the spring of Zamzam',
    sceneTitle: 'The spring of Zamzam', quranRefs: ['2:125-129', '14:37-41', '19:54-55', '21:85', '37:99-113'],
    people: 'Settled in Makkah', period: 'Makkah valley', color: '#2f6fed',
    bio: 'The elder son of Ibrahim, born to Hajar. As an infant he was left with his mother in the barren valley of Makkah, where the spring of Zamzam burst forth after Hajar\'s seven runs between Safa and Marwah. He grew up to help his father raise the Kaaba, and was patient and willing when told of the command to sacrifice him. The Qur\'an praises him as true to his promise (19:54). Prophet Muhammad ﷺ descends from him.',
    story: [
      'Ibrahim settled Hajar and her baby Ismail in a barren valley by the Sacred House, praying: “Our Lord, I have settled some of my descendants in a barren valley near Your Sacred House” [Q 14:37].',
      'Tradition tells how Hajar ran seven times between Safa and Marwah searching for water, and the spring of Zamzam appeared [H, Sahih al-Bukhari].',
      'Years later, Ibrahim saw in a dream that he must sacrifice his son. He told the boy, and Ismail answered with astonishing steadiness: “O my father, do what you are commanded. You will find me, if Allah wills, among the patient” [Q 37:102].',
      'Both submitted, and Allah ransomed the boy with a great sacrifice [Q 37:107]. Ismail grew up true to his promise, enjoining prayer and charity on his family [Q 19:54-55], and he helped his father raise the Kaaba\'s foundations [Q 2:127].',
    ],
    scenes: [
      { kind: 'spring', caption: 'Seven runs between Safa and Marwah — Zamzam springs forth' },
      { kind: 'mountain', caption: 'Father and son raise the House [Q 2:127]' },
      { kind: 'night', caption: '“You will find me, if Allah wills, among the patient” [Q 37:102]' },
    ],
    lessons: ['Patience and submission to Allah’s command', 'A mother’s courage becomes an eternal rite', 'Family sacrifice in founding a sacred place'],
    ageNote: 'Reports give 137 years — approximate [T].',
  },
  {
    slug: 'ishaq', order: 9, name_en: 'Ishaq', name_ar: 'إسحاق', biblical: 'Isaac', meaning: '“He laughs” — glad tidings in old age',
    relation: 'Son of Ibrahim and Sarah', tagline: 'Glad tidings given to Ibrahim and Sarah under the stars',
    sceneTitle: 'Glad tidings under the stars', quranRefs: ['6:84', '11:71-73', '21:72', '29:27', '37:112-113'],
    people: 'Canaan [T]', period: 'The Levant', color: '#6d5bd0',
    bio: 'The second son of Ibrahim, born to Sarah in her old age, as glad tidings brought by the angels (11:71-72). Allah blessed Ibrahim and Ishaq, continued prophethood among his descendants, and praised them as men of strength and insight (38:45). He is the father of Prophet Yaqub, through whom came the prophets of Bani Isra\'il.',
    story: [
      'The angels came to Ibrahim with glad tidings of a son, though he and Sarah were advanced in age. Sarah marvelled: “Shall I bear a child while I am an old woman and this, my husband, is an old man?” [Q 11:72].',
      'The tidings were given, and Allah blessed them: “We gave him glad tidings of Ishaq, a prophet from among the righteous” [Q 37:112].',
      'Prophethood continued in his descendants — Yaqub and the prophets of Bani Isra\'il came through him [Q 29:27].',
    ],
    scenes: [
      { kind: 'stars', caption: 'Glad tidings in old age [Q 11:71-72]' },
    ],
    lessons: ['Nothing is impossible for Allah, even in old age', 'Faith passed faithfully through generations', 'Gratitude for gifts long-awaited'],
    ageNote: 'Reports commonly give 180 years [T].',
  },
  {
    slug: 'yaqub', order: 10, name_en: 'Yaqub', name_ar: 'يعقوب', biblical: 'Jacob', meaning: 'Also called Isrā\'īl',
    relation: 'Son of Ishaq', tagline: 'Father of the twelve tribes; “beautiful patience”',
    sceneTitle: 'Patience until the dawn', quranRefs: ['2:132-133', '12 (whole surah)', '19:49', '38:45-47'],
    people: 'His family — Canaan, then Egypt', period: 'Canaan → Egypt', color: '#1a7f4b',
    bio: 'Son of Ishaq, also called Isra\'il, and father of the twelve tribes of Bani Isra\'il. When his beloved son Yusuf was taken from him, he answered with "beautiful patience" (12:18), grieving until his sight failed, yet never losing hope in Allah\'s mercy. Years later his sight was restored and the family was reunited in Egypt. Before his death he had his sons promise to worship Allah alone (2:133).',
    story: [
      'Yaqub, also called Isra\'il [Q 3:93], is the father of Yusuf and eleven brothers. On his deathbed he asked his sons: “What will you worship after me?” and they answered: your God and the God of your fathers [Q 2:133].',
      'When Yusuf disappeared, Yaqub turned away in grief and said: “Beautiful patience is most fitting” [Q 12:18]. He repeated it years later: “I only complain of my broken heart and sorrow to Allah” [Q 12:86].',
      'His eyes whitened from grief [Q 12:84], yet he never despaired: “Do not despair of relief from Allah” [Q 12:87]. When Yusuf\'s shirt was cast over his face, his sight returned [Q 12:96].',
    ],
    scenes: [
      { kind: 'night', caption: '“Beautiful patience” through long grief [Q 12:18]' },
      { kind: 'sunrise', caption: 'Sight restored at reunion in Egypt [Q 12:96]' },
    ],
    lessons: ['Sabrun jamil — beautiful patience', 'Never give up hope in Allah’s mercy [Q 12:87]', 'Complaining to Allah is itself worship'],
    ageNote: 'Reports give 147 years [T].',
  },
  {
    slug: 'yusuf', order: 11, name_en: 'Yusuf', name_ar: 'يوسف', biblical: 'Joseph', meaning: '“The best of stories”',
    relation: 'Son of Yaqub', tagline: 'The well, the prison, then the storehouses of Egypt',
    sceneTitle: 'The well and the dream of eleven stars', quranRefs: ['12 (entire surah)', '12:3'],
    people: 'Egypt', period: 'Egypt, after Canaan', color: '#0f7a6b',
    bio: 'The son of Yaqub, whose story the Qur\'an calls "the best of stories" (12:3). As a boy he dreamed of eleven stars, the sun and the moon prostrating to him. His jealous brothers threw him into a well, he was sold into slavery in Egypt, resisted temptation, and was imprisoned unjustly. Through Allah\'s gift of interpreting dreams he rose to govern the storehouses of Egypt, and in the end forgave his brothers.',
    story: [
      'As a boy, Yusuf saw eleven stars, the sun and the moon prostrating to him [Q 12:4]. His father warned him gently not to relate the dream to his brothers.',
      'Jealous brothers cast him into a well and told their father a wolf had eaten him [Q 12:15-17]. A caravan drew him out and sold him in Egypt [Q 12:19-20].',
      'In Egypt he was tempted by the governor\'s wife, and chose prison over sin, praying: “My Lord, prison is more beloved to me than what they call me to” [Q 12:33]. Years passed behind bars for a crime he did not commit.',
      'Then he interpreted the king\'s dream — seven fat cows and seven lean — and proposed a plan to store grain through years of plenty against years of drought [Q 12:47-49]. The king appointed him over the storehouses of Egypt [Q 12:55].',
      'Reunited with his family, Yusuf raised his parents on the throne and forgave his brothers completely: “No blame will there be upon you today” [Q 12:92].',
    ],
    scenes: [
      { kind: 'stars', caption: 'Eleven stars, the sun and the moon prostrating [Q 12:4]' },
      { kind: 'well', caption: 'Cast into the well by his brothers [Q 12:15]' },
      { kind: 'night', caption: 'Prison over sin — “prison is more beloved to me” [Q 12:33]' },
      { kind: 'sunrise', caption: 'Forgiveness: “No blame upon you today” [Q 12:92]' },
    ],
    lessons: ['Chastity under pressure', 'Forgiveness when you hold the power of revenge', 'Competence and honesty in public service', 'Patience through injustice ends in elevation'],
    ageNote: 'Tradition says 110 years; some narrations say 120 [T].',
  },
  {
    slug: 'ayyub', order: 12, name_en: 'Ayyub', name_ar: 'أيوب', biblical: 'Job', meaning: 'The model of patience',
    relation: 'Descendant of Ishaq [T]', tagline: 'Tested with loss; the healing spring',
    sceneTitle: 'The healing spring', quranRefs: ['21:83-84', '38:41-44'],
    people: 'Not specified', period: 'Not specified', color: '#8a5a7a',
    bio: 'The model of patience in the Qur\'an. Ayyub was tested with the loss of his wealth, his children and his health for many years, yet he complained to no one but Allah: "Indeed, adversity has touched me, and You are the Most Merciful of the merciful" (21:83). Allah told him to strike the ground with his foot, and a cool spring came forth to wash in and drink from, restoring him and his family (38:42-43).',
    story: [
      'Afflicted in wealth, family and health, Ayyub called upon his Lord alone: “Indeed, adversity has touched me, and You are the Most Merciful of the merciful” [Q 21:83].',
      'Allah answered him: “Strike the ground with your foot — here is a cool spring for washing and drinking” [Q 38:42].',
      'Allah restored him and his family, and the like thereof with them — a mercy from Us and a reminder for people of understanding [Q 38:43].',
    ],
    scenes: [
      { kind: 'healing', caption: '“Adversity has touched me…” [Q 21:83]' },
      { kind: 'spring', caption: 'A cool spring for washing and drinking [Q 38:42]' },
    ],
    lessons: ['Patience that complains only to Allah', 'Sincere prayer in loss is worship', 'After hardship, restoration by mercy'],
    ageNote: 'Not specified.',
  },
  {
    slug: 'shuayb', order: 13, name_en: 'Shuayb', name_ar: 'شعيب', meaning: '“The eloquent preacher”',
    relation: 'Descendant of Ibrahim, through Madyan', tagline: 'Full measure and just weight',
    sceneTitle: 'Full measure and just weight', quranRefs: ['7:85-93', '11:84-95', '26:176-191', '29:36-37'],
    people: 'The people of Madyan', period: 'North-west Arabia [T]', color: '#4d7a52',
    bio: 'Sent to the people of Madyan and the dwellers of the wood, who cheated in weights and measures and waylaid travellers. Known for his eloquence, he called them to worship Allah and to give full measure and just weight. They threatened to drive him out, and punishment seized them, while Shuayb and the believers were saved (11:84-94; 26:176-189).',
    story: [
      'Shuayb was sent to Madyan with a clear economic sermon: “Give full measure and weight in justice. Do not deprive people of their dues, and do not commit abuse on earth, spreading corruption” [Q 11:85].',
      'They mocked his prayer and threatened him: “We certainly see you as weak among us… If not for your clan we would have stoned you” [Q 11:91].',
      'He appealed to his people\'s reason and left the matter to Allah. A punishment seized them — an earthquake and a screech — and those who disbelieved crumbled in their homes, as Shuayb and the believers were saved [Q 11:94-95, 7:91].',
    ],
    scenes: [
      { kind: 'scales', caption: 'Give full measure and weight in justice [Q 11:85]' },
      { kind: 'dunes', caption: 'The punishment that seized the deniers' },
    ],
    lessons: ['Honest trade is worship', 'Cheating the weights is a sin against society', 'Eloquence best used calling to justice'],
    ageNote: 'Not specified.',
  },
  {
    slug: 'musa', order: 14, name_en: 'Musa', name_ar: 'موسى', biblical: 'Moses', meaning: '“Drawn from the water”',
    relation: 'Descendant of Yaqub, through Lawi', tagline: 'Spoke with Allah; the parting of the sea',
    sceneTitle: 'The parting of the sea', quranRefs: ['20:9-98', '26:10-68', '28:1-43', '7:103-157', '10:75-92', '18:60-82'],
    people: 'Pharaoh and Bani Isrā\'īl', period: 'Egypt, Madyan, Sinai', ululAzm: true, color: '#1a7f4b',
    bio: 'The prophet mentioned most often in the Qur\'an. Raised in Pharaoh\'s palace after his mother placed him in the river, he later fled to Madyan, and was called at the sacred valley of Tuwa, where Allah spoke to him. With his brother Harun he confronted Pharaoh with clear signs, and led Bani Isra\'il out of Egypt as the sea was parted. He received the Tawrah, and is one of the five messengers of firm resolve.',
    story: [
      'Pharaoh was killing the sons of Bani Isra\'il [Q 28:4]. Musa\'s mother placed him in the river by Allah\'s inspiration [Q 28:7], and he was raised in Pharaoh\'s own house [Q 28:8-9].',
      'As a young man he struck a man dead by mistake, begged forgiveness, and fled to Madyan [Q 28:15-22]. There, at a fire he saw on a journey, he was called in the sacred valley of Tuwa: “Remove your sandals. Indeed, you are in the sacred valley of Tuwa” [Q 20:12]. He was given the staff that became a serpent and the white hand [Q 20:17-23].',
      'With Harun beside him — chosen because he spoke better — Musa confronted Pharaoh with clear signs [Q 20:43-44, 26:10-16]. The magicians believed when their ropes and staffs became snakes before Musa\'s staff [Q 20:66-73].',
      'At the sea, Allah commanded: “Strike the sea with your staff.” It parted — each side like a great mountain — and Bani Isra\'il crossed [Q 26:63-67]. Pharaoh pursued and drowned, even professing belief too late [Q 10:90-92].',
      'On the mountain Musa received the Tablets [Q 7:145]. In his absence the people worshipped a golden calf; Harun tried to stop them [Q 20:90-94].',
    ],
    scenes: [
      { kind: 'well', caption: 'Placed in the river, raised in Pharaoh’s house [Q 28:7-9]' },
      { kind: 'mount', caption: '“Remove your sandals — you are in the sacred valley” [Q 20:12]' },
      { kind: 'sea', caption: 'The sea parts like great mountains [Q 26:63]' },
      { kind: 'night', caption: 'The Tablets on the mountain [Q 7:145]' },
    ],
    lessons: ['Courage against a tyrant', 'Gentle words even to Pharaoh [Q 20:43-44]', 'Patience with a difficult community', 'Knowledge has levels — the Khidr journey [Q 18:60-82]'],
    ageNote: 'Tradition gives 120 years; reports differ [T].',
  },
  {
    slug: 'harun', order: 15, name_en: 'Harun', name_ar: 'هارون', biblical: 'Aaron', meaning: '“The eloquent helper”',
    relation: 'Brother of Musa', tagline: 'The speaking brother; light upon the mountain',
    sceneTitle: 'Light upon the mountain', quranRefs: ['7:142', '19:53', '20:29-36', '20:90-94', '25:35'],
    people: 'Bani Isrā\'īl', period: 'Egypt and Sinai', color: '#3f8f63',
    bio: 'The elder brother of Musa, given to him as a helper and fellow prophet in answer to Musa\'s prayer, for he was more eloquent in speech (20:29-36; 28:34). Together they called Pharaoh to Allah. While Musa was away at the mountain receiving the Tawrah, Harun tried to stop the people worshipping the golden calf, and worked gently to hold the community together.',
    story: [
      'When Musa was commissioned, he prayed: “And appoint for me a minister from my family — Harun, my brother. Strengthen me through him, and make him share in my task” [Q 20:29-34]. Allah granted it: “We have already granted your request, O Musa” [Q 20:36].',
      'Harun was made a prophet because he spoke better [Q 19:53, 28:34], and the two called Pharaoh together with gentle words [Q 20:43-44].',
      'Left in charge while Musa was on the mountain, Harun opposed the worship of the calf: “O my people, you are only being tried by it” [Q 20:90]. He held the community together until Musa returned.',
    ],
    scenes: [
      { kind: 'mount', caption: '“Make him share in my task” [Q 20:32]' },
      { kind: 'night', caption: 'Standing against the calf in Musa’s absence [Q 20:90]' },
    ],
    lessons: ['Supporting a leader is itself leadership', 'Speaking calmly when a community strays', 'Asking Allah for a helpful partner — and being one'],
    ageNote: 'Reports give 122 or 123 years; he died before Musa [T].',
  },
  {
    slug: 'dhul-kifl', order: 16, name_en: 'Dhul-Kifl', name_ar: 'ذو الكفل', meaning: '“The one of the pledge”',
    relation: 'Among the patient and righteous', tagline: 'A lamp of steadfastness',
    sceneTitle: 'A lamp of steadfastness', quranRefs: ['21:85-86', '38:48'],
    people: 'Not specified', period: 'Not specified', color: '#7a6a3a',
    bio: 'Mentioned twice in the Qur\'an, among "the patient" (21:85) and among "the best" (38:48). Little else is known about him with certainty. Scholars mention reports that he was a righteous man who pledged to pray at night, fast by day and judge without anger, and kept that pledge; his name is often explained as "the one with the pledge" or "the one with the portion".',
    story: [
      'The Qur\'an names Dhul-Kifl among the patient and the righteous, admitted into Allah\'s mercy [Q 21:85-86, 38:48].',
      'Beyond this, the Qur\'an gives no story. Tradition links his name to a pledge of constancy — prayer by night, fasting by day, justice without anger — kept faithfully [T]. Whether he was a prophet or a righteous man listed with them, scholars discuss [T]; we present him exactly as the Qur\'an does.',
    ],
    scenes: [
      { kind: 'stars', caption: 'Named among the patient and the righteous [Q 21:85]' },
    ],
    lessons: ['Patience', 'Keeping a pledge to Allah, quietly, for a lifetime'],
    ageNote: 'Not specified.',
  },
  {
    slug: 'dawud', order: 17, name_en: 'Dawud', name_ar: 'داود', biblical: 'David', meaning: '“Beloved” — given the Zabur',
    relation: 'Descendant of Yaqub, through Yahudha', tagline: 'The birds that praised with him; softened iron',
    sceneTitle: 'The birds that praised with him', quranRefs: ['2:251', '17:55', '21:78-80', '34:10-11', '38:17-26'],
    people: 'Bani Isrā\'īl', period: 'The Levant', color: '#2b6cb0',
    bio: 'As a young soldier in Talut\'s army he killed the giant Jalut, and Allah gave him kingship, wisdom and the Zabur (2:251). The mountains and the birds glorified Allah with him, and iron was made soft in his hands to craft coats of mail (34:10-11). He fasted every other day and stood in prayer by night, and the Prophet ﷺ described his fasting and prayer as the most beloved to Allah.',
    story: [
      'As a young soldier, Dawud killed Jalut the giant [Q 2:251]. Allah gave him kingship and wisdom, and favoured him above many of the prophets [Q 17:55].',
      'The mountains and the birds glorified Allah with him [Q 38:18-19]. Iron was made soft for him so he could fashion coats of mail, working with his own hands [Q 34:10-11; H, Sahih al-Bukhari].',
      'He judged a dispute between two men and, recognising his haste, fell down asking forgiveness — and Allah forgave him [Q 38:21-25]. A king who repents quickly is a model for every judge.',
    ],
    scenes: [
      { kind: 'birds', caption: 'Mountains and birds glorifying with him [Q 38:18]' },
      { kind: 'mountain', caption: 'Iron made soft in his hands [Q 34:11]' },
    ],
    lessons: ['Honest work with your own hands', 'Quick repentance, even for a king', 'Gratitude expressed in constant remembrance'],
    ageNote: 'Reports give 100 years [T].',
  },
  {
    slug: 'sulayman', order: 18, name_en: 'Sulayman', name_ar: 'سليمان', biblical: 'Solomon', meaning: '“Man of peace”',
    relation: 'Son of Dawud', tagline: 'Command of wind and jinn; the Queen of Sheba',
    sceneTitle: 'The palace with its court of glass', quranRefs: ['21:78-82', '27:15-44', '34:12-14', '38:30-40'],
    people: 'Bani Isrā\'īl; the Queen of Sheba', period: 'The Levant', color: '#1a7f8a',
    bio: 'Son of Dawud, who inherited his knowledge and kingship, and asked Allah for a kingdom like no other. The wind was made subject to him, along with the jinn, and he was taught the speech of birds; he smiled at the words of an ant warning her colony (27:18-19). Through the hoopoe he learned of the Queen of Sheba, whose throne was brought before him in the blink of an eye, and who submitted to Allah with him.',
    story: [
      'Sulayman inherited from Dawud and said: “O mankind, we have been taught the language of birds and given from all things. Indeed, this is clear favour” [Q 27:16].',
      'Passing an ant valley, he smiled at an ant warning her colony — “Enter your anthills so Solomon and his soldiers do not crush you” — and prayed in thanks [Q 27:18-19].',
      'The wind was made subject to him, blowing gently wherever he directed [Q 38:36], and the jinn worked under his command [Q 34:12].',
      'The hoopoe told him of a queen in Sheba worshipping the sun. Sulayman summoned her with a letter; she came, saw a palace whose court was of glass over water, uncovered her legs thinking it a pool of water, and submitted to Allah with him [Q 27:20-44]. The Qur\'an does not name her.',
      'He died leaning on his staff, and the jinn did not know of his death until a creature ate through the staff — a sign that the unseen is known to Allah alone [Q 34:14].',
    ],
    scenes: [
      { kind: 'palace', caption: 'Understanding the speech of birds and ants [Q 27:16-19]' },
      { kind: 'palms', caption: 'The Queen of Sheba and the court of glass [Q 27:44]' },
    ],
    lessons: ['Power with gratitude: “This is from the favour of my Lord” [Q 27:40]', 'Humility in rule', 'Knowledge is a trust, not a trophy'],
    ageNote: 'Reports give 52 or 53 years [T].',
  },
  {
    slug: 'ilyas', order: 19, name_en: 'Ilyas', name_ar: 'إلياس', biblical: 'Elijah', meaning: '“My God is Yah”',
    relation: 'Descendant of Harun [T]', tagline: 'A call at sunrise against Baʿl',
    sceneTitle: 'A call at sunrise', quranRefs: ['6:85', '37:123-132'],
    people: 'A people worshipping Baʿl', period: 'The Levant [T]', color: '#b07d1e',
    bio: 'Sent to a people who had begun worshipping an idol called Baʿl. He asked them, "Do you call upon Ba\'l and leave the best of creators, Allah, your Lord and the Lord of your forefathers?" (37:125-126). Most of them denied him, but Allah honoured his memory among later generations: "Peace be upon Ilyasin" (37:130). The Qur\'an names him among the righteous (6:85).',
    story: [
      'Ilyas asked his people: “Do you call upon Ba\'l and abandon the best of creators — Allah, your Lord and the Lord of your forefathers?” [Q 37:125-127].',
      'Most of them denied him [Q 37:131]. Yet Allah preserved his honour among later generations: “Peace upon Ilyasin” [Q 37:130].',
    ],
    scenes: [
      { kind: 'sunrise', caption: '“Peace be upon Ilyasin” [Q 37:130]' },
    ],
    lessons: ['Rejecting idols, however popular', 'Standing against a majority belief when it is wrong'],
    ageNote: 'Not specified.',
  },
  {
    slug: 'alyasa', order: 20, name_en: 'Alyasa', name_ar: 'اليسع', biblical: 'Elisha', meaning: '“Allah is salvation”',
    relation: 'Successor of Ilyas', tagline: 'Palms by the water; named among the best',
    sceneTitle: 'Palms by the water', quranRefs: ['6:86', '38:48'],
    people: 'Bani Isrā\'īl', period: 'The Levant', color: '#2d7d5a',
    bio: 'Named twice in the Qur\'an, among those favoured above the worlds (6:86) and among "the best" (38:48). He is generally held to have been the companion and successor of Ilyas, carrying on his call to Bani Isra\'il to worship Allah alone.',
    story: [
      'The Qur\'an names Alyasa among those whom Allah preferred above the worlds [Q 6:86] and among the best [Q 38:48].',
      'No further story is given in the Qur\'an. Tradition makes him the successor who carried on Ilyas\'s mission [T] — presented here exactly as the Qur\'an presents him: by honourable mention among the righteous.',
    ],
    scenes: [
      { kind: 'palms', caption: 'Named among the best of people [Q 38:48]' },
    ],
    lessons: ['Continuing a mission faithfully after its leader', 'An honoured name needs no embellishment'],
    ageNote: 'Not specified.',
  },
  {
    slug: 'yunus', order: 21, name_en: 'Yunus', name_ar: 'يونس', biblical: 'Jonah', meaning: '“Dove”',
    relation: 'Descendant of Yaqub', tagline: 'In the depths of the sea; the prayer in darkness',
    sceneTitle: 'In the depths of the sea', quranRefs: ['10:98', '21:87-88', '37:139-148', '68:48-50'],
    people: 'The people of Nineveh [T]', period: 'Not dated in the Qur\'an', color: '#1f6f9f',
    bio: 'Sent to the people of Nineveh. When they rejected him he left in anger before Allah permitted him, and boarded a ship; lots were cast, he was thrown into the sea, and a great fish swallowed him. In the darkness he called out, "There is no deity except You; exalted are You. Indeed, I have been of the wrongdoers" (21:87). Allah saved him, and his people, who believed as punishment drew near, were spared (10:98).',
    story: [
      'Yunus left his people in anger before Allah\'s permission [Q 21:87]. He boarded a laden ship; lots were cast, and he was among the losers, cast into the sea [Q 37:141]. A great fish swallowed him [Q 37:142].',
      'In the darkness — the darkness of night, sea and belly — he called: “There is no god but You. Glory be to You. Indeed, I was among the wrongdoers” [Q 21:87].',
      'Allah answered him and saved him from grief, and his people believed — the only people of whom the Qur\'an says belief saved them when punishment arrived [Q 10:98].',
    ],
    scenes: [
      { kind: 'deepsea', caption: 'Cast into the sea; swallowed by a great fish [Q 37:141-142]' },
      { kind: 'deepsea', caption: 'The prayer in darkness [Q 21:87]' },
    ],
    lessons: ['Do not abandon a duty out of frustration', 'No situation is too dark for a sincere prayer', 'A community that believes in time can still be saved'],
    ageNote: 'Not specified.',
  },
  {
    slug: 'zakariyya', order: 22, name_en: 'Zakariyya', name_ar: 'زكريا', biblical: 'Zechariah', meaning: '“Allah remembers”',
    relation: 'Descendant of Dawud and Sulayman [T]', tagline: 'The lamp in the mihrab; a son after sixty years',
    sceneTitle: 'The lamp in the mihrab', quranRefs: ['3:37-41', '6:85', '19:2-11', '21:89-90'],
    people: 'Bani Isrā\'īl; guardian of Maryam', period: 'The Levant, in the time of Maryam [T]', color: '#7a5a8a',
    bio: 'A prophet of Bani Isra\'il and the guardian of Maryam, who found provision with her whenever he entered her prayer niche (3:37). Old, with a wife who had never borne children, he prayed quietly to Allah for an heir, and was given the glad tidings of a son named Yahya, a name given to no one before (19:2-7). As a sign, he could not speak to people for three days except by gesture.',
    story: [
      'Zakariyya was Maryam\'s guardian, and whenever he entered her prayer niche he found provision with her [Q 3:37]. Seeing Allah\'s provision, his hope revived [Q 3:38].',
      'Old and childless, he called his Lord in a quiet, hidden prayer: “My Lord, leave me not alone” [Q 19:3-4, 21:89]. The angels gave him glad tidings of Yahya — a name never given before [Q 19:7].',
      'His sign: he would not speak to people for three nights, except by gesture, glorifying Allah morning and evening [Q 19:10-11].',
    ],
    scenes: [
      { kind: 'lamp', caption: 'Provision found in the mihrab [Q 3:37]' },
      { kind: 'lamp', caption: '“Leave me not alone” — answered [Q 21:89]' },
    ],
    lessons: ['Prayer is never too late', 'Asking in private, with no audience but Allah'],
    ageNote: 'Not specified. Stories of his death are weak or disputed [T].',
  },
  {
    slug: 'yahya', order: 23, name_en: 'Yahya', name_ar: 'يحيى', biblical: 'John (the Baptist)', meaning: '“Allah is gracious”',
    relation: 'Son of Zakariyya', tagline: 'Wisdom as a child; gentleness and purity',
    sceneTitle: 'Gentleness and purity', quranRefs: ['3:39', '6:85', '19:12-15', '21:90'],
    people: 'Bani Isrā\'īl', period: 'The Levant [T]', color: '#5a7a52',
    bio: 'The son of Zakariyya, given wisdom while still a child, along with tenderness from Allah and purity (19:12-13). He was devoted to his parents, neither arrogant nor disobedient, and was sent to confirm a word from Allah, \'Isa son of Maryam (3:39). The Qur\'an sends peace upon him "the day he was born, the day he dies, and the day he is raised alive" (19:15).',
    story: [
      'To the boy Yahya Allah gave wisdom: “Take the Scripture with determination” — and he was given tenderness from Us and purity [Q 19:12-13].',
      'He was kind to his parents, neither arrogant nor disobedient [Q 19:14], a blessing and pure, reverent and dutiful [Q 19:13].',
      'Allah sends peace upon him three times: the day he was born, the day he dies, and the day he is raised alive [Q 19:15].',
    ],
    scenes: [
      { kind: 'purity', caption: 'Wisdom given to a child [Q 19:12]' },
      { kind: 'sunrise', caption: 'Peace on the day he was born [Q 19:15]' },
    ],
    lessons: ['Piety from youth', 'Kindness to parents', 'Gentleness is strength, not weakness'],
    ageNote: 'Not specified. Stories of his death in tradition differ [T].',
  },
  {
    slug: 'isa', order: 24, name_en: 'Isa', name_ar: 'عيسى', biblical: 'Jesus', meaning: '“The Messiah”, son of Maryam',
    relation: 'Son of Maryam, of the family of ʿImrān', tagline: 'Birds of clay, by Allah’s leave; raised up',
    sceneTitle: 'Birds of clay, by Allah’s leave', quranRefs: ['3:35-59', '4:156-159', '4:171-172', '5:110-120', '19:16-37', '61:6'],
    people: 'Bani Isrā\'īl', period: 'Palestine, at the start of the common era [T]', ululAzm: true, color: '#2f6fed',
    bio: 'Born to Maryam without a father by the command of Allah, he spoke from the cradle in defence of his mother. He was given the Injil and, by Allah\'s permission, made birds of clay that became living birds, healed the blind and the leper, and raised the dead (5:110). He was not killed or crucified; Allah raised him up to Himself (4:157-158). He is one of the five messengers of firm resolve.',
    story: [
      'Maryam withdrew to the east with her people [Q 19:16]. Jibril appeared to her in perfect human form, and she sought refuge in the Most Merciful [Q 19:18]. He announced a pure boy: “It is easy for me; and so that We may make him a sign for people” [Q 19:21].',
      'She bore him in solitude, and when she brought the child to her people in accusation, the infant spoke from the cradle: “Indeed, I am the servant of Allah. He has given me the Scripture and made me a prophet” [Q 19:30].',
      'As a grown man he said: “Indeed I have come to you with a sign from your Lord: I design for you from clay [the shape] of a bird, then I breathe into it and it becomes a bird by permission of Allah. And I heal the blind and the leper and give life to the dead, by permission of Allah” [Q 3:49; 5:110].',
      'His disciples asked for a table from heaven; Allah sent it as a sign [Q 5:112-115].',
      'The Qur\'an states plainly that he was neither killed nor crucified — it was made to appear so — but Allah raised him up to Himself [Q 4:157-158]. He honours him as a messenger and the Messiah, a word from Allah cast unto Maryam [Q 4:171], and he announced a messenger to come after him, named Ahmad [Q 61:6].',
    ],
    scenes: [
      { kind: 'claybirds', caption: 'A bird of clay that lives, by Allah’s leave [Q 3:49]' },
      { kind: 'stars', caption: 'Spoken from the cradle: “I am the servant of Allah” [Q 19:30]' },
      { kind: 'night', caption: 'Raised up to Allah [Q 4:158]' },
    ],
    lessons: ['Humility and devotion', 'Miracles are by Allah’s permission, never independent power', 'A shared link of respect with Christians, with a clear difference about his nature'],
    ageNote: 'Not in the Qur\'an. Tradition says about 33 when he was raised [T].',
  },
  {
    slug: 'muhammad', order: 25, name_en: 'Muhammad ﷺ', name_ar: 'محمد', meaning: '“The Praised One” — Seal of the Prophets',
    relation: 'Descendant of Ismail', tagline: 'The light of Hira; a mercy to the worlds',
    sceneTitle: 'The light of Hira', quranRefs: ['3:144', '33:40', '47:2', '48:29', '61:6', '21:107', '68:4'],
    people: 'All of mankind', period: 'c. 570–632 CE, Makkah → Madinah', ululAzm: true, color: '#0f3d2e',
    bio: 'The final Messenger, sent as a mercy to all the worlds (21:107). Born in Makkah and orphaned young, he was known as al-Amin, the trustworthy, and received the first revelation of the Qur\'an in the cave of Hira at the age of forty. He called people to worship Allah alone for thirteen years in Makkah, emigrated to Madinah, and by his passing at sixty-three Islam had spread across Arabia. He is the Seal of the Prophets (33:40). His full Seerah lives in the Sirah section of this Centre.',
    story: [
      'Born in Makkah around 570 CE, in the Year of the Elephant [Q 105], orphaned before birth and then of his mother and grandfather, he was raised by his uncle Abu Talib. As a young man he was known throughout Makkah as al-Amin — the Trustworthy [T].',
      'At about forty, meditating in the cave of Hira, he received the first revelation: “Read, in the name of your Lord who created” [Q 96:1-5].',
      'For thirteen years he called Makkah to worship Allah alone, enduring rejection, boycott and persecution — the migration to Abyssinia, the Year of Sorrow, the night journey to Jerusalem [Q 17:1] — until the Hijra to Madinah in 622, which begins the Islamic calendar.',
      'In Madinah he built a community and a covenant among its peoples. Badr (624), Uhud (625), the Trench (627), the Treaty of Hudaybiyyah (628) and the peaceful entry into Makkah (630) followed, exactly as the Qur\'an teaches them [Q 3:123; 48].',
      'He performed the Farewell Pilgrimage and died in Madinah in 632, about sixty-three years old — “the seal of the prophets” [Q 33:40], “a mercy to the worlds” [Q 21:107], “of great character” [Q 68:4]. The full journey waits in the Sirah section.',
    ],
    scenes: [
      { kind: 'hira', caption: '“Read, in the name of your Lord who created” [Q 96:1]' },
      { kind: 'night', caption: 'The night journey to Jerusalem [Q 17:1]' },
      { kind: 'sunrise', caption: 'The peaceful entry into Makkah, 630' },
    ],
    lessons: ['Mercy to the worlds [Q 21:107]', 'Great character in victory and defeat [Q 68:4]', 'Trustworthiness before prophethood — al-Amin', 'Forgiveness at the moment of total power'],
    ageNote: 'Born c. 570 CE; died 632 CE at about 63 [T].',
  },
]

export const ULUL_AZM_SLUGS = PROPHETS.filter((p) => p.ululAzm).map((p) => p.slug)

export function prophetBySlug(slug: string): Prophet | undefined {
  return PROPHETS.find((p) => p.slug === slug)
}

export function nextProphet(slug: string): Prophet | undefined {
  const i = PROPHETS.findIndex((p) => p.slug === slug)
  return i >= 0 && i < PROPHETS.length - 1 ? PROPHETS[i + 1] : undefined
}

export function prevProphet(slug: string): Prophet | undefined {
  const i = PROPHETS.findIndex((p) => p.slug === slug)
  return i > 0 ? PROPHETS[i - 1] : undefined
}
