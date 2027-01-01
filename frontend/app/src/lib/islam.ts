import { apiDownloadFile, apiObjectUrl, get, post } from './api'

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
  /** True while only the first page of a long surah has arrived. */
  partial?: boolean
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
  chapter_number?: number
  chapter_title_ar?: string
  arabic: string
  translation: string
  grade: string
  graded_by: string
  is_publishable: boolean
  source_url: string
  narrator?: string
  matn_ar?: string
  isnad_ar?: string
  post_ar?: string
  matn_en?: string
  isnad_en?: string
  post_en?: string
  prev_number?: number | null
  next_number?: number | null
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
  unit_count?: number
  lesson_count?: number
  units?: {
    id: number; slug: string; title: string; summary?: string
    content_type?: string; est_minutes: number
  }[]
}

export interface LearningPath {
  slug: string
  title: string
  description_md: string
  level: string
  audience: string
  est_weeks: number
  unit_count?: number
  lesson_count?: number
  total_minutes?: number
  unit_ids?: number[]
  preview?: string[]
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

export interface IslamVideoItem {
  id: number
  kind: 'tutorial' | 'lesson'
  slug: string
  title: string
  description: string
  category: string
  labels: string[]
  provider: 'youtube' | 'drive' | 'cloudinary' | 'telegram' | 'whatsapp' | 'direct'
  provider_label: string
  url: string
  embed_url: string
  download_url: string
  thumbnail_url: string
  has_thumbnail: boolean
  duration_label: string
  order: number
  is_published: boolean
  is_featured: boolean
  unit: { id: number; slug: string; title: string; module_slug: string; module_title: string } | null
  section_index: number | null
  section_title: string
  created_at: string | null
  updated_at: string | null
}

export interface ReadingPosition {
  section: string
  section_title?: string
  section_index: number
  percent: number
  offset_px: number
  updated_at: string
}

export interface ContinueLesson {
  module: string
  unit: string
  title: string
  level: number
  section: string
  section_title: string
  percent: number
  position: ReadingPosition | Record<string, never>
  reason: 'resume' | 'next' | 'start' | 'complete'
}

export interface HubLesson { id: number; slug: string; title: string; minutes: number }
export interface HubLevel {
  level: number
  module: string
  minutes: number
  lessons: HubLesson[]
  exam: string | null
}

export interface IslamProgress {
  xp: number
  level: number
  placement_level: number | null
  streak: number
  longest_streak: number
  completed_units: number[]
  in_progress_units: number[]
  in_progress: {
    unit: number; module: string; slug: string; title: string; status: string
    position: ReadingPosition | Record<string, never>; updated_at: string
  }[]
  positions: {
    unit: number; module: string; slug: string
    position: ReadingPosition | Record<string, never>; updated_at: string
  }[]
  enrollments: { id: number; path: string; title: string; status: string; started_at: string }[]
  certificates: LearnerCertificate[]
}

/* ---- Study Hub certificates: eligibility, dual sign-off, design ---- */
export interface CertificateApprovalRoleState {
  role: 'wakeel' | 'secretary_general'
  title: string
  decision: 'approved' | 'rejected' | 'revoked' | null
  approver_name: string
  decided_at: string | null
  note: string
  has_signature: boolean
}

export type CertificateApprovalState = Record<'wakeel' | 'secretary_general', CertificateApprovalRoleState>

export interface SignatoryHolder {
  id: number
  name: string
  email: string
  has_signature: boolean
}

export interface SignatoryRoleStatus {
  role: 'wakeel' | 'secretary_general'
  title: string
  office: string
  holders: SignatoryHolder[]
  has_holder: boolean
  has_signature: boolean
}

export type SignatoryStatusMap = Record<'wakeel' | 'secretary_general', SignatoryRoleStatus>

export interface LearnerCertificate {
  id: number
  number: string
  kind: string
  status: 'pending' | 'approved' | 'rejected' | 'revoked' | string
  score: number | null
  level: number | null
  level_title: string
  kind_label: string
  module: string
  path: string
  metadata: { study_level?: number; course_completion_only?: boolean; label?: string; [key: string]: unknown }
  issued_at: string | null
  requested_at: string | null
  created_at: string | null
  approved_at: string | null
  ready_to_download: boolean
  requested: boolean
  owner: { id: number; name: string; email: string; matric_number: string; department: string }
  approvals?: CertificateApprovalState
  signatory_status?: SignatoryStatusMap
}

export interface CertificateDesign {
  version?: number
  template?: string
  orientation: 'landscape' | 'portrait' | string
  paper_color: string
  ink_color: string
  muted_color: string
  accent_color: string
  gold_color: string
  border_style: 'ornate' | 'double' | 'geometric' | 'minimal' | string
  title: string
  subtitle: string
  certifies_label: string
  presented_label: string
  body_template: string
  arabic_bismillah: string
  arabic_line: string
  show_logo: boolean
  logo_position: 'top-center' | 'top-left' | 'watermark' | string
  show_seal: boolean
  show_qr: boolean
  show_score: boolean
  show_number: boolean
  signature_style: 'line' | 'underline' | string
  wakeel_title: string
  secretary_general_title: string
  footer_text: string
  footer_note: string
}

export interface CertificateLevelState {
  level: number
  name: string
  title: string
  exam_passed: boolean
  certificate: LearnerCertificate | null
  can_request: boolean
  requested: boolean
  ready: boolean
}

export interface LearnerCertificatesPayload {
  levels: CertificateLevelState[]
  certificates: LearnerCertificate[]
  design: CertificateDesign
  signatories: {
    wakeel: { title: string; holder: string }
    secretary_general: { title: string; holder: string }
  }
  signatory_status: SignatoryStatusMap
}

export interface QuizQuestion {
  id: number
  text: string
  options: string[]
  difficulty: string
  order: number
}

export interface QuizPayload {
  id: number
  title: string
  pass_mark: number
  time_limit_minutes: number
  questions: QuizQuestion[]
}

export interface QuizResult {
  attempt: number
  score: number
  total: number
  percentage: number
  passed: boolean
  pass_mark: number
  review: { question: number; given: number; correct_index: number; correct: boolean; explanation: string; section?: string }[]
}

/** Variable-length quiz start: question count depends on chapter difficulty,
 * previously-asked IDs are excluded so retakes serve new questions. */
export interface QuizStartResponse {
  quiz_id: number
  title: string
  pass_mark: number
  question_count: number
  difficulty: string
  questions: { id: number; text: string; options: string[] }[]
  question_ids: number[]
}

export interface Lesson {
  id: number
  module: { slug: string; title: string }
  slug: string
  title: string
  summary: string
  body_md: string
  objectives: string[]
  word_count: number
  content_type: string
  est_minutes: number
  language: string
  blocks: LessonBlock[]
  glossary: { term: string; definition: string; aliases: string[] }[]
  quiz: { id: number; title: string; pass_mark: number; question_count: number } | null
  videos?: IslamVideoItem[]
}

export interface MemorizationPlan {
  id: number
  surah: number
  surah_name: string
  pace: 'beginner' | 'intermediate' | 'experienced'
  start_ayah?: number
  end_ayah?: number
  total_verses: number
  chunk_size: number
  total_days: number
  completed_ayahs: number
  pct: number
  next_ayah: number | null
  today_range: [number, number] | null
  remind_time: string
  is_active: boolean
  updated_at: string | null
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

export interface VotdHadith {
  text: string
  source: string
}

export interface VotdPrompt {
  title: string
  text: string
  hadith: string
  hadith_source: string
  cta: string
  url: string
}

export interface VotdHijri {
  gregorian: string
  weekday: string
  day: number
  month: number
  month_name: string
  month_ar: string
  year: number
  formatted: string
  short: string
  source: string
}

export interface VotdVerse {
  surah: number
  ayah: number
  surah_name: string
  surah_name_ar: string
  arabic: string
  translation: string
  translation_name: string
  reference: string
  url: string
}

export interface VotdPayload {
  date: string
  slot: number
  slot_key: string
  changes_at: string
  weekday: string
  is_friday: boolean
  hijri: VotdHijri
  theme: {
    key: string
    label: string
    title: string
    description: string
    icon: string
    accent: string
    hadith: VotdHadith
    prompt: VotdPrompt | null
  }
  occasion: {
    key: string
    label: string
    title: string
    description: string
    icon: string
    hadith: VotdHadith
  } | null
  verse: VotdVerse
}

export const apiIslam = {
  stats: () => get<IslamStats>('/islam/stats'),
  votd: () => get<VotdPayload>('/islam/votd'),
  modules: () => get<{ results: IslamModule[] }>('/islam/modules'),
  module: (slug: string) => get<IslamModule & { units: unknown[] }>(`/islam/modules/${slug}`),
  lesson: (moduleSlug: string, unitSlug: string) =>
    get<Lesson>(`/islam/units/${encodeURIComponent(moduleSlug)}/${encodeURIComponent(unitSlug)}`),
  surahs: () => get<{ results: Surah[] }>('/islam/quran/surahs'),
  surah: (n: number, translations = 'en.saheeh', tafsir = '', opts: { limit?: number; offset?: number } = {}) => {
    const p = new URLSearchParams({ translations })
    if (tafsir) p.set('tafsir', tafsir)
    if (opts.limit) p.set('limit', String(opts.limit))
    if (opts.offset) p.set('offset', String(opts.offset))
    return get<SurahDetail>(`/islam/quran/surahs/${n}?${p.toString()}`)
  },
  editions: () => get<{ results: QuranEdition[] }>('/islam/quran/editions'),
  reciters: () => get<{ base: string; results: { id: string; name: string; style: string; template?: string }[] }>('/islam/quran/reciters'),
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
  duas: (category = '', q = '', offset = 0) => get<{ count: number; results: Dua[] }>(`/islam/duas?category=${encodeURIComponent(category)}&q=${encodeURIComponent(q)}&limit=30&offset=${offset}`),
  hub: () => get<{ levels: HubLevel[] }>('/islam/learn/hub'),
  paths: () => get<{ results: LearningPath[] }>('/islam/learn/paths'),
  path: (slug: string) => get<LearningPath>(`/islam/learn/paths/${slug}`),
  placementQuestion: (level: number, seen: number[] = []) =>
    get<{ level: number; question: { id: number; text: string; options: string[]; order: number } | null }>(
      `/islam/placement/questions?level=${level}${seen.length ? `&seen=${seen.join(',')}` : ''}`),
  placementAnswer: (questionId: number, answer: number, level: number) =>
    post<{ correct: boolean; correct_index: number; explanation: string; next_level: number }>(
      '/islam/placement/answer', { question_id: questionId, answer, level }),
  progress: () => get<IslamProgress>('/islam/progress', true),
  markUnit: (moduleSlug: string, unitSlug: string, status: 'in_progress' | 'completed' = 'completed', position?: ReadingPosition) =>
    post<{ saved: boolean; status: string; position?: ReadingPosition; xp: number; streak: number }>(
      '/islam/progress/unit', { module: moduleSlug, unit: unitSlug, status, position }),
  saveSession: (moduleSlug: string, unitSlug: string, position: ReadingPosition) =>
    post<{ saved: boolean; status: string; position?: ReadingPosition }>(
      '/islam/progress/session', { module: moduleSlug, unit: unitSlug, status: 'in_progress', position }),
  continueLearning: () =>
    get<{ continue: ContinueLesson | null }>('/islam/progress/continue', true),
  placementResult: (level: number) =>
    post<{ saved: boolean; placement_level: number }>('/islam/placement/result', { level }),
  enroll: (path: string) =>
    post<{ enrolled: boolean; created: boolean; path: string }>('/islam/enroll', { path }),
  quiz: (id: number) => get<QuizPayload>(`/islam/quiz/${id}`),
  quizStart: (moduleSlug: string, unitSlug: string) =>
    get<QuizStartResponse>(
      `/islam/quiz/start/${encodeURIComponent(moduleSlug)}/${encodeURIComponent(unitSlug)}`,
      true
    ),
  submitQuiz: (id: number, answers: number[], questionIds?: number[]) =>
    post<QuizResult & {
      certificate?: {
        id: number; number: string; status: string
        requested: boolean; ready_to_download: boolean
      }
    }>(`/islam/quiz/${id}/submit`, { answers, question_ids: questionIds }),
  certificates: () => get<LearnerCertificatesPayload>('/islam/certificates', true),
  requestCertificate: (level: number) =>
    post<{ saved: boolean; certificate: LearnerCertificate; studyhub: LearnerCertificatesPayload }>(
      '/islam/certificates/request', { level }),
  certificateDetail: (id: number) =>
    get<{ certificate: LearnerCertificate; signatory_status: SignatoryStatusMap }>(
      `/islam/certificates/${id}`, true),
  previewCertificate: (id: number) =>
    apiObjectUrl(`/islam/certificates/${id}/preview`),
  downloadCertificate: (id: number, filename?: string) =>
    apiDownloadFile(`/islam/certificates/${id}/download`, filename || `certificate-${id}.pdf`),
  quranPosition: () => get<{ position: { surah: number; ayah: number; reciter: string; playback: Record<string, unknown>; updated_at: string } | null }>('/islam/quran/position', true),
  quranPositionSave: (body: { surah: number; ayah: number; reciter: string; playback: Record<string, unknown> }) =>
    post<{ saved: boolean; surah: number; ayah: number }>('/islam/quran/position', body),
  playbackPosition: (medium: string, key: string) =>
    get<{ position: { medium: string; key: string; position: Record<string, unknown>; updated_at: string } | null }>(
      `/islam/playback/position?medium=${encodeURIComponent(medium)}&key=${encodeURIComponent(key)}`, true),
  playbackSave: (body: { medium: string; key: string; position: Record<string, unknown> }) =>
    post<{ saved: boolean; medium: string; key: string; updated_at: string }>('/islam/playback/position', body),
  playbackRecent: (medium = '', limit = 20) =>
    get<{ results: { medium: string; key: string; position: Record<string, unknown>; updated_at: string }[] }>(
      `/islam/playback/recent?medium=${encodeURIComponent(medium)}&limit=${limit}`, true),
  memorizePlans: () => get<{ results: MemorizationPlan[] }>('/islam/memorize/plans', true),
  createMemorizationPlan: (body: { surah: number; pace?: string; days?: number; remind_time?: string; start_ayah?: number; end_ayah?: number }) =>
    post<MemorizationPlan>('/islam/memorize/plans', body),
  updateMemorizationProgress: (id: number, from: number, to: number) =>
    post<MemorizationPlan & { awarded_xp: number; added_ayahs: number }>(
      `/islam/memorize/plans/${id}/progress`, { from, to }),
  validateMemorization: (surah: number, ayah: number, score: number) =>
    post<{ passed: boolean; score: number; xp_awarded: number }>(
      '/islam/memorize/validate', { surah, ayah, score }),
  videos: (kind: 'tutorial' | 'lesson' = 'tutorial', q = '', category = '') => {
    const p = new URLSearchParams({ kind })
    if (q) p.set('q', q)
    if (category) p.set('category', category)
    return get<{ count: number; categories: string[]; results: IslamVideoItem[] }>(`/islam/videos?${p.toString()}`)
  },
  video: (slug: string) => get<{ video: IslamVideoItem }>(`/islam/videos/${encodeURIComponent(slug)}`),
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
