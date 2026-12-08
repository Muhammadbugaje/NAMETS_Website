import { get } from './api'

export interface IslamModule {
  slug: string
  title: string
  subtitle: string
  kind: string
  description_md: string
  icon: string
  accent: string
  audience: string
  requires_auth: boolean
  est_minutes: number
  order: number
  unit_count: number | null
}

export interface Surah {
  number: number
  name_ar: string
  name_en: string
  name_translit: string
  revelation_place: string
  verses_count: number
}

export interface Translation {
  edition: string
  name: string
  language: string
  text: string
}

export interface TafsirNote {
  edition: string
  name: string
  language: string
  text: string
}

export interface Ayah {
  surah: number
  number: number
  global: number
  text_uthmani: string
  juz: number
  page: number
  sajda: boolean
  translations: Translation[]
  tafsirs?: TafsirNote[]
}

export interface QuranEdition {
  slug: string
  name: string
  language: string
  translator: string
  license: string
  kind: 'translation' | 'tafsir' | 'transliteration'
  count: number
  is_default: boolean
}

export interface SurahDetail extends Surah {
  ayahs: Ayah[]
}

export interface HadithCollection {
  slug: string
  name_en: string
  name_ar: string
  author: string
  authenticity: string
  count: number
  source_url: string
}

export interface Hadith {
  id: number
  collection: string
  collection_name: string
  number: number
  chapter: string
  arabic: string
  translation: string
  grade: string
  graded_by: string
  is_publishable: boolean
  source_url: string
}

export interface HadithPage {
  count: number
  page: number
  per_page: number
  pages: number
  results: Hadith[]
}

export interface DuaCategory {
  slug: string
  title: string
  title_ar: string
  count: number
}

export interface Dua {
  id: number
  title: string
  arabic: string
  transliteration: string
  translation: string
  reference: string
  category: string
}

export interface PathModule {
  slug: string
  title: string
  subtitle?: string
  kind?: string
  icon?: string
  accent?: string
  order: number
  required: boolean
  units?: { id: number; slug: string; title: string; est_minutes: number }[]
}

export interface LearningPath {
  slug: string
  title: string
  description_md: string
  level: string
  audience: string
  est_weeks: number
  modules: PathModule[]
}

export interface LessonBlock {
  id: number
  kind: string
  order: number
  source: { citation: string; url: string; grade: string; publisher: string } | null
  payload?: Record<string, unknown>
  ayahs?: Ayah[]
  hadith?: Hadith | null
  dua?: Dua | null
  media?: { kind: string; url: string; alt: string; credit: string; license: string }
}

export interface Lesson {
  id: number
  module: { slug: string; title: string }
  slug: string
  title: string
  summary: string
  body_md: string
  content_type: string
  est_minutes: number
  language: string
  blocks: LessonBlock[]
}

export interface IslamStats {
  surahs: number
  ayahs: number
  hadith: number
  collections: number
  duas: number
  modules: number
  paths: number
}

export const apiIslam = {
  stats: () => get<IslamStats>('/islam/stats'),
  modules: () => get<{ results: IslamModule[] }>('/islam/modules'),
  module: (slug: string) => get<IslamModule & { units: unknown[] }>(`/islam/modules/${slug}`),
  lesson: (moduleSlug: string, unitSlug: string) =>
    get<Lesson>(`/islam/units/${encodeURIComponent(moduleSlug)}/${encodeURIComponent(unitSlug)}`),
  surahs: () => get<{ results: Surah[] }>('/islam/quran/surahs'),
  surah: (n: number, translations = 'en.saheeh', tafsir = '') =>
    get<SurahDetail>(`/islam/quran/surahs/${n}?translations=${encodeURIComponent(translations)}${tafsir ? `&tafsir=${encodeURIComponent(tafsir)}` : ''}`),
  editions: () => get<{ results: QuranEdition[] }>('/islam/quran/editions'),
  reciters: () => get<{ base: string; results: { id: string; name: string; style: string }[] }>('/islam/quran/reciters'),
  ayah: (s: number, a: number) => get<Ayah & { tafsirs: { edition: string; name: string; text: string }[] }>(`/islam/quran/ayah/${s}/${a}`),
  quranSearch: (q: string) => get<{ count: number; results: { surah: number; surah_name: string; number: number; text_uthmani: string }[] }>(`/islam/quran/search?q=${encodeURIComponent(q)}`),
  hadithCollections: () => get<{ results: HadithCollection[] }>('/islam/hadith/collections'),
  hadithChapters: (slug: string) => get<{ results: { number: number; title_en: string; title_ar: string }[] }>(`/islam/hadith/collections/${slug}/chapters`),
  hadiths: (slug: string, opts: { page?: number; chapter?: number; q?: string; perPage?: number } = {}) => {
    const p = new URLSearchParams()
    if (opts.page) p.set('page', String(opts.page))
    if (opts.chapter) p.set('chapter', String(opts.chapter))
    if (opts.q) p.set('q', opts.q)
    if (opts.perPage) p.set('per_page', String(opts.perPage))
    return get<HadithPage>(`/islam/hadith/collections/${slug}?${p.toString()}`)
  },
  hadith: (slug: string, number: number) => get<Hadith>(`/islam/hadith/collections/${slug}/${number}`),
  dailyHadith: () => get<Hadith>('/islam/hadith/daily'),
  duaCategories: () => get<{ results: DuaCategory[] }>('/islam/duas/categories'),
  duas: (category = '', q = '') => get<{ count: number; results: Dua[] }>(`/islam/duas?category=${encodeURIComponent(category)}&q=${encodeURIComponent(q)}`),
  paths: () => get<{ results: LearningPath[] }>('/islam/learn/paths'),
  path: (slug: string) => get<LearningPath>(`/islam/learn/paths/${slug}`),
}

/** Local reading position, per device. Cheap and private. */
export function rememberSurah(n: number) {
  try { localStorage.setItem('islam:last-surah', String(n)) } catch { /* ignore */ }
}

export function lastSurah(): number {
  try { return Number(localStorage.getItem('islam:last-surah')) || 1 } catch { return 1 }
}

export function rememberPosition(surah: number, ayah: number) {
  try { localStorage.setItem('islam:position', JSON.stringify({ surah, ayah })) } catch { /* ignore */ }
}

export function savedPosition(): { surah: number; ayah: number } | null {
  try {
    const raw = localStorage.getItem('islam:position')
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}
