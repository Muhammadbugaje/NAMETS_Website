/**
 * Curated video companions for Islam Center learning paths and lessons.
 *
 * Links point to YouTube searches for well-known, reputable teachers and
 * institutions (Abu Bakr Zoud, Assim al-Hakeem, Yaqeen Institute, Yasir
 * Qadhi). Search links are used deliberately: they always resolve to the
 * teacher's current uploads rather than a single video that may be removed
 * or re-uploaded. Every guide opens in a new tab; the lesson prose remains
 * the primary source and the video is a visual aid for practical worship.
 */

export interface VideoGuide {
  id: string
  title: string
  description: string
  source: string
  url: string
  /** Case-insensitive matcher tested against lesson title, summary and body. */
  match: RegExp
  levels?: number[]
  priority?: number
}

const yt = (query: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`

export const VIDEO_GUIDES: VideoGuide[] = [
  {
    id: 'wudu-step',
    title: 'How to perform Wudu step by step',
    description: 'A slow, follow-along demonstration of the ablution: intention, washing the hands, mouth, nose, face, arms, wiping the head and washing the feet.',
    source: 'YouTube · Abu Bakr Zoud',
    url: yt('How to perform Wudu step by step Abu Bakr Zoud'),
    match: /\bwudu\b|\bwudhu\b|\bablution\b|\btaharah\b|\bpurification\b/i,
    levels: [1, 3],
    priority: 6,
  },
  {
    id: 'wudu-mistakes',
    title: 'Common mistakes in Wudu',
    description: 'Everyday errors that invalidate or diminish the reward of ablution, explained with the evidence from Qur’an and Sunnah.',
    source: 'YouTube · Assim al-Hakeem',
    url: yt('common mistakes in wudu Assim al-Hakeem'),
    match: /\bwudu\b|\bwudhu\b|\bablution\b|\bpurification\b/i,
    levels: [3],
    priority: 3,
  },
  {
    id: 'salah-step',
    title: 'How to pray Salah step by step for beginners',
    description: 'From the opening takbir to the final salam: standing, bowing, prostration, the tashahhud and what is said in each position.',
    source: 'YouTube · Abu Bakr Zoud',
    url: yt('How to pray Salah step by step for beginners Abu Bakr Zoud'),
    match: /\bsalah\b|\bsalat\b|\bprayer\b|\bpray\b|\brak'?ah\b|\brakat\b|\bsujood\b|\bruku\b|\bqiyam\b/i,
    levels: [1, 3],
    priority: 6,
  },
  {
    id: 'salah-positions',
    title: 'Positions and recitations of Salah explained',
    description: 'A visual walkthrough of every posture in the prayer and the authentic du’as and surahs recited in them.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('positions and recitations of Salah explained Yaqeen Institute'),
    match: /\bsalah\b|\bsalat\b|\bprayer\b|\bsujood\b|\bruku\b|\btashahhud\b/i,
    levels: [1, 3],
    priority: 4,
  },
  {
    id: 'salah-women',
    title: 'How to pray Salah — guide for sisters',
    description: 'A step-by-step demonstration for women covering covering (awrah), positions and recitation with the evidence.',
    source: 'YouTube · Assim al-Hakeem',
    url: yt('how to pray salah for women step by step Assim al-Hakeem'),
    match: /\bwomen\b|\bsisters?\b|\bfemale\b/i,
    levels: [3],
    priority: 2,
  },
  {
    id: 'ghusl',
    title: 'How to perform Ghusl step by step',
    description: 'The full ritual bath after major impurity or menstruation, shown in order with the hadith descriptions.',
    source: 'YouTube · Assim al-Hakeem',
    url: yt('how to perform ghusl step by step Assim al-Hakeem'),
    match: /\bghusl\b|\bfull bath\b|\bjanabah\b|\bmajor impurity\b|\bmenstruation\b|\bhaid\b|\bhayd\b/i,
    levels: [3],
    priority: 5,
  },
  {
    id: 'tayammum',
    title: 'How to perform Tayammum (dry ablution)',
    description: 'When tayammum is permitted, what to strike, and how it is performed when water is unavailable or harmful.',
    source: 'YouTube · Assim al-Hakeem',
    url: yt('how to perform tayammum step by step Assim al-Hakeem'),
    match: /\btayammum\b|\bdry ablution\b|\bno water\b/i,
    levels: [3],
    priority: 5,
  },
  {
    id: 'adhan',
    title: 'Adhan and Iqamah — how to call the prayer',
    description: 'The words of the call to prayer, the responses, and the iqamah, demonstrated clearly for new mu’adhdhins.',
    source: 'YouTube · Abu Bakr Zoud',
    url: yt('Adhan and Iqamah how to call the prayer Abu Bakr Zoud'),
    match: /\badhan\b|\badhaan\b|\biqamah\b|\biqama\b|\bcall to prayer\b|\bmuezzin\b|\bmu'?adhdhin\b/i,
    levels: [3],
    priority: 4,
  },
  {
    id: 'jumuah',
    title: 'How to pray Jumu’ah (Friday prayer) step by step',
    description: 'The khutbah, the two rak’ahs of Jumu’ah and the sunnah prayers before and after — shown from start to finish.',
    source: 'YouTube · Abu Bakr Zoud',
    url: yt('how to pray Jumuah Friday prayer step by step Abu Bakr Zoud'),
    match: /\bjumu'?ah\b|\bjumu'?a\b|\bfriday prayer\b|\bkhutbah\b/i,
    levels: [3],
    priority: 4,
  },
  {
    id: 'eid-prayer',
    title: 'How to pray the Eid prayer step by step',
    description: 'The takbirs, recitation and khutbah of Eid al-Fitr and Eid al-Adha, with what to do if you miss the congregation.',
    source: 'YouTube · Abu Bakr Zoud',
    url: yt('how to pray Eid prayer step by step Abu Bakr Zoud'),
    match: /\beid\b|\beid prayer\b|\beid al-\w+/i,
    levels: [3],
    priority: 3,
  },
  {
    id: 'janazah',
    title: 'How to pray Janazah (funeral prayer) step by step',
    description: 'The four takbirs, the du’a for the deceased and how the funeral prayer differs from the daily prayers.',
    source: 'YouTube · Assim al-Hakeem',
    url: yt('how to pray Janazah funeral prayer step by step Assim al-Hakeem'),
    match: /\bjanazah\b|\bjanaza\b|\bfuneral prayer\b|\bfuneral\b/i,
    levels: [3],
    priority: 4,
  },
  {
    id: 'night-prayer',
    title: 'How to pray Tahajjud and Witr',
    description: 'The night prayer: how many rak’ahs, how to pray Witr, and the du’as and timings recommended in the Sunnah.',
    source: 'YouTube · Abu Bakr Zoud',
    url: yt('how to pray Tahajjud and Witr step by step Abu Bakr Zoud'),
    match: /\bwitr\b|\btahajjud\b|\bnight prayer\b|\bqiyam al-layl\b|\btarawih\b/i,
    levels: [3],
    priority: 3,
  },
  {
    id: 'ramadan',
    title: 'Ramadan for beginners — fasting, prayers and etiquette',
    description: 'What is required in Ramadan, what breaks the fast, and how to make the most of the month.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('Ramadan for beginners fasting rules Yaqeen Institute'),
    match: /\bramadan\b|\bfasting\b|\bsawm\b|\bsiyam\b|\blaylat al-qadr\b|\bqadr\b/i,
    levels: [1, 3],
    priority: 4,
  },
  {
    id: 'zakat',
    title: 'How to calculate Zakat step by step',
    description: 'Nisab, the lunar year, zakatable assets and who is entitled to receive Zakat — explained with worked examples.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('how to calculate Zakat step by step Yaqeen Institute'),
    match: /\bzakat\b|\bzakah\b|\bnisab\b|\bsadaqah\b|\bcharity\b/i,
    levels: [3],
    priority: 3,
  },
  {
    id: 'umrah',
    title: 'How to perform Umrah step by step',
    description: 'Ihram, tawaf, sa’i and the cutting of hair, shown in order so you know what to do at each stage.',
    source: 'YouTube · Abu Bakr Zoud',
    url: yt('how to perform Umrah step by step Abu Bakr Zoud'),
    match: /\bumrah\b/i,
    levels: [3],
    priority: 4,
  },
  {
    id: 'hajj',
    title: 'How to perform Hajj step by step',
    description: 'A day-by-day visual walkthrough of the rites of Hajj from the 8th to the 13th of Dhul-Hijjah.',
    source: 'YouTube · Abu Bakr Zoud',
    url: yt('how to perform Hajj step by step Abu Bakr Zoud'),
    match: /\bhajj\b|\bpilgrimage\b|\barafah\b|\bmuzdalifah\b|\bmina\b/i,
    levels: [3],
    priority: 3,
  },
  {
    id: 'tajweed',
    title: 'Tajweed for beginners — pronunciation and rules',
    description: 'Makharij, qalqalah, noon and meem rules, and the basics of reading the Qur’an beautifully and correctly.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('Tajweed for beginners pronunciation rules Yaqeen Institute'),
    match: /\btajweed\b|\btajwid\b|\bmakharij\b|\bqalqalah\b|\bnoon sakinah\b|\bmeem sakinah\b|\bmadd\b/i,
    levels: [4],
    priority: 5,
  },
  {
    id: 'quran-reading',
    title: 'How to read the Qur’an for beginners',
    description: 'Arabic letters, connecting words and a gentle reading routine for new learners.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('how to read the Quran for beginners Yaqeen Institute'),
    match: /\bqur'?an\b|\bsurah\b|\bsurah\b|\brecite\b|\brecitation\b|\breading\b/i,
    levels: [1, 2, 4],
    priority: 2,
  },
  {
    id: 'seerah',
    title: 'Seerah of the Prophet ﷺ — full series',
    description: 'The life of the Prophet Muhammad ﷺ in chronological order, with context, lessons and sources.',
    source: 'YouTube · Dr. Yasir Qadhi',
    url: yt('Seerah of the Prophet Muhammad Yasir Qadhi full series'),
    match: /\bseerah\b|\bsirah\b|\bbiography\b|\bmakkah\b|\bmadinah\b|\bhijrah\b|\bprophet muhammad\b/i,
    levels: [5, 6],
    priority: 4,
  },
  {
    id: 'hadith-science',
    title: 'How hadith are collected and authenticated',
    description: 'How the science of hadith works: isnad, narrator criticism, weak vs. authentic reports and major collections.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('how hadith are collected and authenticated Yaqeen Institute'),
    match: /\bhadith\b|\bhadiths\b|\bisnad\b|\bauthentic\b|\bsahih\b|\bbukhari\b|\bmuslim\b/i,
    levels: [1, 6],
    priority: 3,
  },
  {
    id: 'aqeedah',
    title: 'Foundations of Islamic belief (Aqeedah)',
    description: 'Tawhid, the six pillars of faith and the names and attributes of Allah, explained with evidence.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('foundations of Islamic belief Aqeedah Yaqeen Institute'),
    match: /\btawhid\b|\baqeedah\b|\baqidah\b|\bfaith\b|\biman\b|\bshirk\b|\bfive pillars\b|\bsix pillars\b/i,
    levels: [1, 2],
    priority: 3,
  },
  {
    id: 'prophets',
    title: 'Stories of the Prophets — video series',
    description: 'The lessons and patience of the messengers, from Adam and Nuh to Ibrahim, Musa, Isa and Muhammad ﷺ.',
    source: 'YouTube · Dr. Yasir Qadhi',
    url: yt('Stories of the Prophets Yasir Qadhi series'),
    match: /\bprophets?\b|\badam\b|\bnuh\b|\bibrahim\b|\bmusa\b|\bisa\b|\byusuf\b|\byunus\b|\bayyub\b/i,
    levels: [5],
    priority: 4,
  },
  {
    id: 'dua',
    title: 'How to make Du’a — etiquette and times of acceptance',
    description: 'The manners of supplication, the best times to ask, and a follow-along for morning and evening adhkar.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('how to make Dua etiquette Yaqeen Institute'),
    match: /\bdu'?a\b|\bduas\b|\bdhikr\b|\badhkar\b|\bremembrance\b|\bsupplication\b/i,
    levels: [1, 3],
    priority: 2,
  },
  {
    id: 'afterlife',
    title: 'Journey of the soul — what happens after death',
    description: 'The grave, resurrection, the Scale, the Bridge and the Hereafter, explained in a clear multi-part series.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('Journey of the soul what happens after death Yaqeen Institute'),
    match: /\bdeath\b|\bgrave\b|\bafterlife\b|\bakhirah\b|\bhereafter\b|\bresurrection\b|\bjudgment\b|\bparadise\b|\bhell\b|\bjannah\b|\bjahannam\b|\bdajjal\b/i,
    levels: [2],
    priority: 3,
  },
  {
    id: 'five-pillars',
    title: 'Islam for beginners — the five pillars explained',
    description: 'Shahadah, Salah, Zakat, Sawm and Hajj in one clear overview, with practical next steps for new Muslims.',
    source: 'YouTube · Yaqeen Institute',
    url: yt('five pillars of Islam explained for beginners Yaqeen Institute'),
    match: /\bfive pillars\b|\bshahadah\b|\bshahada\b|\bnew muslim\b|\bbasics of islam\b|\bpillars of islam\b/i,
    levels: [1],
    priority: 2,
  },
]

/** Curated video companions shown at the top of each Study Hub level path. */
export const LEVEL_VIDEO_GUIDES: Record<number, string[]> = {
  1: ['salah-step', 'wudu-step', 'five-pillars'],
  2: ['aqeedah', 'afterlife', 'hadith-science'],
  3: ['wudu-step', 'salah-step', 'ramadan'],
  4: ['tajweed', 'quran-reading', 'tajweed'],
  5: ['seerah', 'prophets', 'dua'],
  6: ['seerah', 'hadith-science', 'aqeedah'],
}

function countMatches(text: string, re: RegExp): number {
  if (!text) return 0
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`)
  let count = 0
  let m: RegExpExecArray | null
  while ((m = g.exec(text)) !== null) {
    count += 1
    if (count >= 6) break
  }
  return count
}

export function guidesByIds(ids: string[]): VideoGuide[] {
  const seen = new Set<string>()
  const out: VideoGuide[] = []
  for (const id of ids) {
    if (seen.has(id)) continue
    seen.add(id)
    const g = VIDEO_GUIDES.find((v) => v.id === id)
    if (g) out.push(g)
  }
  return out
}

export function videoGuidesForLevel(level: number, pathTitle = '', moduleTitles: string[] = []): VideoGuide[] {
  const picked = LEVEL_VIDEO_GUIDES[level] ?? []
  const fromLevel = guidesByIds(picked)
  if (fromLevel.length >= 2) return fromLevel.slice(0, 4)
  // Non-study paths or unknown levels: fall back to keyword matching.
  return matchGuides({ title: pathTitle, body: moduleTitles.join(' ') }, 3)
}

export function matchGuides(text: { title?: string; summary?: string; slug?: string; body?: string }, limit = 3): VideoGuide[] {
  const title = text.title || ''
  const meta = `${text.summary || ''} ${text.slug || ''}`
  const body = text.body || ''
  const scored: { guide: VideoGuide; score: number }[] = []
  for (const guide of VIDEO_GUIDES) {
    let score = 0
    if (guide.match.test(title)) score += 8
    if (guide.match.test(meta)) score += 4
    const bodyHits = countMatches(body, guide.match)
    if (bodyHits > 0) score += Math.min(bodyHits, 4)
    if (score > 0) score += guide.priority ?? 0
    if (score >= 4) scored.push({ guide, score })
  }
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).map((s) => s.guide)
}
