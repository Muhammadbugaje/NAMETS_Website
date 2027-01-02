import { accessToken, supabase } from './supabase'
import type { UiPrefs } from './prefs'
import { app } from '../native/bridge'

let lastAuthToken = ''

function storedToken(): string {
  try {
    const direct = localStorage.getItem('namets.djangoToken')
    if (direct) return direct
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) || ''
      if (!/^sb-.*-auth-token$/.test(key)) continue
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw)
      const token = parsed?.access_token || parsed?.currentSession?.access_token
      if (typeof token === 'string' && token) return token
    }
  } catch { /* storage disabled */ }
  return ''
}

/** Synchronous best-effort token for a pagehide/keepalive write. */
export function authTokenNow(): string {
  return lastAuthToken || storedToken()
}

export interface Page<T> {
  count: number
  results: T[]
}

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

async function authHeaders(): Promise<Record<string, string>> {
  let token = await accessToken()
  if (!token) {
    // Right after sign-in the Supabase client can briefly report no session;
    // force a refresh before giving up so the first authenticated call
    // (profile prompt, dashboard) does not bounce the user back out.
    const { data } = (await supabase?.auth.refreshSession()) ?? { data: {} as any }
    token = data?.session?.access_token ?? null
  }
  if (token) lastAuthToken = token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

// ---- Supabase content cache (front layer) ----
// Public catalogues (including the Quran reader and Islam Center) are mirrored
// into Supabase (namets_content_cache). Reads go through the Worker's
// /api/cache/<key> endpoint first, which edge-caches the row for every user;
// on a miss they fall back to Supabase directly, then Render. The browser also
// keeps a 30s memory copy and dedupes in-flight reads, so a page with several
// components asking for the same catalogue makes at most one request.
const SUPABASE_HARD_TTL_MS = 7 * 24 * 60 * 60 * 1000
const SUPABASE_MEMORY_TTL_MS = 30 * 1000

const supabaseMemory = new Map<string, { exp: number; value: unknown }>()
const supabaseInflight = new Map<string, Promise<unknown | null>>()

function supabaseCacheKey(path: string): string | null {
  if (path.startsWith('/events?when=past')) return 'events-past'
  if (path.startsWith('/events?when=upcoming')) return 'events-upcoming'

  const qIndex = path.indexOf('?')
  const clean = qIndex === -1 ? path : path.slice(0, qIndex)
  const query = new URLSearchParams(qIndex === -1 ? '' : path.slice(qIndex + 1))
  const parts = clean.split('/').filter(Boolean)

  if (parts.length === 2 && parts[0] === 'events') return `event-${parts[1]}`
  if (parts.length === 2 && parts[0] === 'announcements') return `announcement-${parts[1]}`
  if (parts.length === 2 && parts[0] === 'courses') return `course-${parts[1]}`
  if (clean === '/resources' && query.get('q')) return null
  if (clean === '/library' && path !== '/library?q=&category=0&sort=title') return null
  if (clean === '/exams' && path.includes('course=')) return null

  /* ---- Islam Center: the heaviest traffic, so it caches the deepest ---- */
  if (clean === '/islam/stats') return 'islam-stats'
  if (clean === '/islam/modules') return 'islam-modules'
  if (parts.length === 3 && parts[1] === 'modules') return `islam-module-${parts[2]}`

  if (clean === '/islam/quran/surahs') return 'islam-surahs'
  if (/^\/islam\/quran\/surahs\/\d+$/.test(clean)) {
    const translation = query.get('translations') || 'en.saheeh'
    if (translation !== 'en.saheeh' || query.get('tafsir')) return null
    return `islam-surah-${parts[3]}`
  }
  if (clean === '/islam/quran/editions') return 'islam-editions'
  if (clean === '/islam/quran/reciters') return 'islam-reciters'
  if (/^\/islam\/quran\/ayah\/\d+\/\d+$/.test(clean)) return `islam-ayah-${parts[3]}-${parts[4]}`
  if (clean === '/islam/quran/search') return null

  if (clean === '/islam/hadith/collections') return 'islam-hadith-v2-collections'
  if (clean === '/islam/hadith/daily') return 'islam-hadith-v2-daily'
  if (parts.length === 4 && parts[1] === 'hadith' && parts[2] === 'collections') {
    if (query.get('q')) return null
    const page = query.get('page') || '1'
    const chapter = query.get('chapter') || '0'
    return `islam-hadith-v2-${parts[3]}-p${page}-c${chapter}`
  }
  if (parts.length === 5 && parts[1] === 'hadith' && parts[2] === 'collections') {
    if (parts[4] === 'chapters') return `islam-hadith-v2-${parts[3]}-chapters`
    if (/^\d+$/.test(parts[4])) return `islam-hadith-v2-${parts[3]}-${parts[4]}`
  }

  if (clean === '/islam/duas/categories') return 'islam-dua-categories'
  if (clean === '/islam/duas') {
    if (query.get('q')) return null
    return `islam-duas-${query.get('category') || 'all'}`
  }

  if (clean === '/islam/learn/paths') return 'islam-paths'
  if (parts.length === 4 && parts[1] === 'learn' && parts[2] === 'paths') return `islam-path-${parts[3]}`
  if (parts.length === 4 && parts[1] === 'units') return `islam-unit-${parts[2]}-${parts[3]}`

  /* ---- Business, library and lost-found detail pages ---- */
  if (clean === '/business/bookings' || clean === '/business/forms'
      || clean === '/business/free-claims') return `business-${parts[1]}`
  if (parts.length === 3 && parts[0] === 'business' && parts[1] === 'shop') return `business-shop-${parts[2]}`
  if (parts.length === 3 && parts[0] === 'business' && parts[1] === 'bookings') return `business-booking-${parts[2]}`
  if (parts.length === 2 && parts[0] === 'library' && /^\d+$/.test(parts[1])) return `library-book-${parts[1]}`
  if (parts.length === 2 && parts[0] === 'lostfound' && /^\d+$/.test(parts[1])) return `lostfound-${parts[1]}`

  const MAP: Record<string, string> = {
    '/home': 'home', '/announcements': 'announcements', '/courses': 'courses',
    '/patrons': 'patrons', '/executives': 'executives', '/developers': 'developers',
    '/contributors': 'contributors', '/gallery': 'gallery', '/lostfound': 'lostfound',
    '/mosque': 'mosque', '/contact': 'contact', '/business': 'business',
    '/donations': 'donations', '/competition-results': 'competition-results',
    '/resources': 'resources', '/about': 'about', '/prayer-times': 'prayer-times',
    '/questions': 'questions', '/library': 'library', '/exams': 'exams', '/cbt': 'cbt',
  }
  return MAP[clean] ?? null
}

function acceptCacheRow(row: any): unknown | null {
  if (!row?.payload) return null
  const stamp = new Date(row.updated_at || 0).getTime()
  if (Number.isFinite(stamp) && stamp > 0 && Date.now() - stamp > SUPABASE_HARD_TTL_MS) return null
  return row.payload
}

async function readSupabaseCache(key: string): Promise<unknown | null> {
  if (app?.local) return null // the phone keeps its own answers, closer than any edge
  // 1) Cloudflare Worker -> shared edge cache (one Supabase read per key per edge)
  try {
    const ctl = new AbortController()
    const timer = window.setTimeout(() => ctl.abort(), 2500)
    const res = await fetch(`/api/cache/${encodeURIComponent(key)}`, {
      headers: { accept: 'application/json' },
      signal: ctl.signal,
    })
    clearTimeout(timer)
    if (res.ok) {
      const row = await res.json()
      // A 200 is authoritative: `payload: null` means the row is genuinely
      // empty. Falling through to a direct Supabase read here would keep
      // serving a stale row that the origin already replaced.
      return acceptCacheRow(row)
    }
  } catch { /* Worker cache unavailable: try Supabase directly */ }

  // 2) Direct Supabase read (also covers `wrangler dev` without the route)
  if (!supabase) return null
  try {
    const timeout = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500))
    const result = await Promise.race([
      supabase.from('namets_content_cache').select('payload,updated_at').eq('key', key).maybeSingle(),
      timeout,
    ]) as any
    return acceptCacheRow(result?.data)
  } catch {
    return null
  }
}

async function fetchSupabaseCache(key: string): Promise<unknown | null> {
  const hit = supabaseMemory.get(key)
  if (hit && hit.exp > Date.now()) return hit.value

  const running = supabaseInflight.get(key)
  if (running) return running

  const task = readSupabaseCache(key)
    .then((value) => {
      if (value !== null) {
        supabaseMemory.set(key, { exp: Date.now() + SUPABASE_MEMORY_TTL_MS, value })
      }
      return value
    })
    .finally(() => { supabaseInflight.delete(key) })

  supabaseInflight.set(key, task)
  return task
}

export async function get<T>(path: string, auth = false): Promise<T> {
  // Offline, skip the edge/Supabase mirrors: both are network-only and the
  // Supabase race would add a 2.5s stall before the service worker answers
  // from its cache. Go straight to `/api/v1` and let the worker respond.
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  if (!auth && !offline) {
    const cacheKey = supabaseCacheKey(path)
    if (cacheKey) {
      const cached = await fetchSupabaseCache(cacheKey)
      if (cached !== null) return cached as T
    }
  }
  const headers: Record<string, string> = { Accept: 'application/json' }
  let res = await fetch(`/api/v1${path}`, {
    headers: { ...headers, ...(auth ? await authHeaders() : {}) },
  })
  if (res.status === 401 && auth) {
    const { data } = (await supabase?.auth.refreshSession()) ?? { data: {} as any }
    const token = data?.session?.access_token
    if (token) {
      res = await fetch(`/api/v1${path}`, {
        headers: { ...headers, Authorization: `Bearer ${token}` },
      })
    }
  }
  if (!res.ok) throw new Error(`API ${res.status}`)
  return (await res.json()) as T
}

export interface Course {
  id: number
  name: string
  slug: string
  course_type?: string
  description?: string
}

export interface EventItem {
  id: number
  title: string
  slug: string
  start_datetime: string
  end_datetime?: string
  status?: string
  hero_layout?: string
  location: string
  image?: string
  description?: string
  category?: string
}

export interface Announcement {
  id: number
  title: string
  slug: string
  content?: string
  category?: string
  publish_at?: string
  image?: string
}

export interface Me {
  id: number
  email: string
  full_name: string
  is_staff: boolean
  unread_notifications: number
  kind: string
  is_alumni: boolean
  matric_number: string
  department: string
  level: string
  profile_completion: number
}

export interface OwnResult {
  course: string
  evaluation: string
  marks: string
  grade: string
  registration_number: string
}

export const api = {
  courses: () => get<Page<Course>>('/courses'),
  timetables: () => get<TimetablePayload>('/timetables'),
  events: (when: 'upcoming' | 'past' = 'upcoming') =>
    get<Page<EventItem>>(`/events?when=${when}`),
  announcements: () => get<Page<Announcement>>('/announcements'),
  me: () => get<Me>('/me', true),
  myResults: () => get<Page<OwnResult>>('/results', true),
}

export interface TimetableEntry {
  id: number
  day: number
  day_display: string
  time_start: string
  time_end: string
  course_name: string
  venue: string
  entry_type: 'tutorial' | 'islamiyya' | string
  level: 'level1' | 'level2' | string
}

export interface TimetablePayload {
  tutorial: { level1: TimetableEntry[]; level2: TimetableEntry[] }
  islamiyya: TimetableEntry[]
}

export interface HeroSlide {
  id: number
  title: string
  subtitle: string
  desktop_image: string
  mobile_image: string
  video_desktop?: string
  video_mobile?: string
  primary_text: string
  primary_url: string
  secondary_text: string
  secondary_url: string
}

export interface MosquePhotoItem {
  id: number; url: string; caption: string; kind?: string; order?: number
}
export interface MosqueBrief {
  location: string; description: string; imam_name: string
  imam_phone: string; imam_email: string
  chairman_name: string; chairman_phone: string; chairman_email: string
  contact_email: string; contact_phone: string
  photo: string; cover_url: string; has_custom_cover: boolean
  photos: MosquePhotoItem[]; slideshow: MosquePhotoItem[]; url: string
}

export interface PublishedCertificate {
  id: number
  number: string
  name: string
  title: string
  award_title: string
  category: string
  category_label: string
  reason: string
  group_label: string
  design_name: string
  issued_at: string | null
  published_at: string | null
  orientation: string
  swatch: { paper: string; accent: string; gold: string; ink: string }
  preview_url: string
  /** True only for the certificate owner, ICT head/officer or super admins. */
  can_download?: boolean
}
export interface PublishedCertificatesPage {
  results: PublishedCertificate[]
  count: number
  total: number
  page: number
  page_size: number
  pages: number
  has_next: boolean
  has_previous: boolean
  next_page: number | null
  previous_page: number | null
  categories: { value: string; label: string; count: number }[]
  filters: { q?: string; category?: string }
}
export const certificateDownloadUrl = (previewUrl: string) =>
  previewUrl.replace(/\/preview$/, '/download')
export const apiPublishedCertificates = (opts: {
  page?: number; pageSize?: number; q?: string; category?: string
} = {}) => {
  const qs = new URLSearchParams()
  qs.set('page', String(Math.max(1, opts.page ?? 1)))
  qs.set('page_size', String(opts.pageSize ?? 12))
  if (opts.q) qs.set('q', opts.q)
  if (opts.category) qs.set('category', opts.category)
  return get<PublishedCertificatesPage>(`/certificates/published?${qs.toString()}`, true)
}

export interface HomePayload {
  hero_slides: HeroSlide[]
  mosque?: MosqueBrief
  prayer: Record<string, string> | null
  pinned_announcements: { id: number; title: string; slug: string; content: string; category?: string; image?: string }[]
  featured_event: EventItem | null
  upcoming_events: EventItem[]
  upcoming_sessions: { id: number; title: string; course: string; date: string; start_time: string; location: string }[]
  recent_lost_found: { id: number; title: string; description: string; image: string; status: string; status_display: string }[]
  featured_patron: { id: number; name: string; designation: string; bio: string; image: string } | null
  featured_patrons?: { id: number; name: string; designation: string; bio: string; image: string }[]
  active_campaigns: { id: number; title: string; description: string; goal_amount: string }[]
  recent_gallery_images: HomeGalleryImage[]
  executive_session?: string
  newest_executives?: { id: number; name: string; role: string; slug: string; photo: string }[]
  gallery_categories?: { category: string; label: string; images: HomeGalleryImage[] }[]
  published_certificates?: PublishedCertificate[]
}

export interface HomeGalleryImage {
  id: number; image: string; caption: string; gallery: string
  gallery_id?: number; category?: string; category_label?: string
}

export const apiHome = () => get<HomePayload>('/home')

export interface AnnouncementDetail extends Announcement {
  content: string
  category: string
  publish_at: string
  image: string
}

export const apiAnnouncement = (slug: string) =>
  get<AnnouncementDetail>(`/announcements/${slug}`)

export interface EventDetail extends EventItem {
  description: string
  end_datetime: string
  image: string
  category: string
}

export const apiEvent = (slug: string) => get<EventDetail>(`/events/${slug}`)

export interface CourseDetail extends Course {
  course_type: string
  tutors: { id: number; name: string; bio: string; photo: string }[]
  materials: { id: number; title: string; file: string; description: string }[]
  sessions: { id: number; title: string; date: string; start_time: string; location: string }[]
  evaluations: { id: number; title: string; description: string; date: string; total_marks: number; is_active: boolean }[]
}

export const apiCourse = (slug: string) => get<CourseDetail>(`/courses/${slug}`)
export const apiCourseEnrollment = (slug: string) =>
  get<{ enrolled: boolean; status: string; course: string; slug: string }>(`/courses/${slug}/enrollment`, true)
export const apiEvaluateTutor = (slug: string, body: { tutor_id: number; rating: number; comments: string }) =>
  post<{ ok: boolean; id: number }>(`/courses/${slug}/evaluate`, body)

export interface ExamListItem {
  id: number; title: string; description: string; date: string
  total_marks: string; course_name: string; course_slug: string
}
export interface ExamResultRow {
  id: number; student_name: string; registration_number: string
  marks_obtained: string; grade: string; remarks: string
}
export interface ExamDetailPayload extends ExamListItem { results_count: number }
export const apiExams = (course = '') =>
  get<{ results: ExamListItem[]; count: number }>(`/exams${course ? `?course=${encodeURIComponent(course)}` : ''}`)
export const apiExam = (id: number | string) => get<ExamDetailPayload>(`/exams/${id}`)
/** A member gets their own row; Exco and the course's tutors get everyone's. */
export const apiExamResults = (id: number | string, student = '') =>
  get<{ everyone: boolean; results: ExamResultRow[] }>(`/exams/${id}/results${student ? `?student=${encodeURIComponent(student)}` : ''}`, true)

export interface Patron { id: number; name: string; slug: string; designation: string; bio: string; image: string }
export interface Executive { id: number; name: string; role: string; slug?: string; photo: string; year: string; bio?: string; manifesto?: string; contributions?: string; contribution_summary: string }
export interface Developer { id: number; name: string; role: string; slug?: string; bio: string; photo: string; github_link: string; linkedin_link: string }
export interface Contributor { id: number; name: string; role: string; contribution: string; bio: string; photo: string; github_link: string; linkedin_link: string }
export interface ContactPayload {
  general_emails: string[]
  phones: { id: number; label: string; phone_number: string }[]
  socials: { id: number; platform: string; label: string; url: string }[]
  mosque: {
    location: string; imam_name: string; imam_phone?: string; imam_email?: string
    chairman_name?: string; chairman_phone?: string; chairman_email?: string
    contact_email: string; contact_phone: string
  }
}
export interface GalleryItem { id: number; title: string; description: string; date: string; cover_image: string; category?: string; category_label?: string; images: { id: number; image: string; caption: string }[] }
export interface LostFoundItem { id: number; title: string; description: string; image: string; status: string; category: string; reported_at: string }
export interface MosqueRuleItem { id: number; title: string; content: string }
export interface MosqueInfo extends MosqueBrief { rules?: MosqueRuleItem[] }
export interface PrayerDay { date: string; Fajr: { adhan: string; iqama: string }; Dhuhr: { adhan: string; iqama: string }; Asr: { adhan: string; iqama: string }; Maghrib: { adhan: string; iqama: string }; Isha: { adhan: string; iqama: string } }
export interface QuestionItem { id: number; name: string; question_text: string; category: string; submitted_at: string; answer?: string; answered_at?: string | null }
export interface ArticleItem { id: number; title: string; slug: string; category: string; author: string; content: string; image: string; published_at: string }
export interface MagazineItem { id: number; title: string; slug: string; description: string; cover_image: string; pdf: string; published_date: string }
export interface AboutDocument { id: number; title: string; description: string; file: string; uploaded_at: string }
export interface AboutInfo {
  mission_statement?: string; vision_statement?: string; history?: string
  established_year?: number | string
  developers?: Developer[]; documents?: AboutDocument[]
}

export const apiPatrons = () => get<{ results: Patron[] }>('/patrons')
export const apiExecutives = () => get<{ results: Executive[]; default_year?: string; years?: string[] }>('/executives')
export const apiDevelopers = () => get<{ results: Developer[] }>('/developers')
export const apiAbout = () => get<AboutInfo>('/about')
export const apiQuestions = () => get<{ results: QuestionItem[] }>('/questions')
export const apiGallery = () => get<{ results: GalleryItem[] }>('/gallery')
export const apiLostFound = () => get<{ results: LostFoundItem[] }>('/lostfound')
export const apiMosque = () => get<MosqueInfo>('/mosque')
export const apiPrayerTimes = () => get<{ schedule: PrayerDay | null }>('/prayer-times')
export const apiArticles = () => get<{ results: ArticleItem[] }>('/articles')
export const apiMagazines = () => get<{ results: MagazineItem[] }>('/magazines')

export interface CBTCourse { id: number; name: string; slug: string; description: string; questions: number; icon?: string; topics?: { topic: string; count: number }[] }
export interface CBTHome { enabled: boolean; courses: CBTCourse[]; total_questions: number }
export interface BookItem { id: number; title: string; author: string; category: string; category_icon?: string; cover: string; file: string; file_extension?: string; is_featured?: boolean }
export interface LibraryPayload { total_books: number; categories: { id: number; name: string; count?: number; icon?: string }[]; featured?: BookItem[]; results: BookItem[] }

export const apiCBT = () => get<CBTHome>('/cbt')
export const apiLibrary = (q = '', category = 0, sort = 'title') =>
  get<LibraryPayload>(`/library?q=${encodeURIComponent(q)}&category=${category}&sort=${encodeURIComponent(sort)}`)
export const apiContributors = () => get<{ results: Contributor[] }>('/contributors')
export const apiContact = () => get<ContactPayload>('/contact')

export interface ShopItem { id: number; name: string; description: string; price: string; is_free: boolean; image: string; stock: number }
export interface BusinessBooking { id: number; title: string; description: string; price: string; date_time: string | null; image: string; location?: string; venue?: string; category?: string; category_display?: string; instructions?: string; available?: number }
export interface BusinessPayload { shop_items: ShopItem[]; free_items: ShopItem[]; bookings: BusinessBooking[] }
export interface DonationCampaign { id: number; title: string; description: string; goal_amount: string; bank_details: string }
export interface ResourceItem { id: number; title: string; description: string; file: string; submitted_by?: string; download_count?: number; submitted_at: string }
export interface CompetitionResult { id: number; event: string; category: string; position: string; participant: string; department: string; points: string; year: string }
export interface LostFoundDetail extends LostFoundItem { status_display: string; category_display?: string; claimed_at?: string | null }

export const apiBusiness = () => get<BusinessPayload>('/business')
export const apiDonations = () => get<{ results: DonationCampaign[]; bank_accounts?: BankAccount[] }>('/donations')
export const apiResources = (q = '') => get<{ results: ResourceItem[] }>(`/resources?q=${encodeURIComponent(q)}`)
export const apiCompetitionResults = () => get<{ results: CompetitionResult[]; events: string[] }>('/competition-results')
export const apiLostFoundDetail = (id: number) => get<LostFoundDetail>(`/lostfound/${id}`)
/** Who collected it: members only. */
export const apiLostFoundClaim = (id: number) =>
  get<{ claimed_by_name: string; claimed_by_contact: string }>(`/lostfound/${id}/claim`, true)

export interface IslamiyyaPayload {
  open: boolean
  settings: { academic_session: string; registration_fee: string; instructions: string; is_open: boolean; opens_at: string | null; closes_at: string | null } | null
  courses: { id: number; name: string }[]
  levels: [string, string][]
  genders: [string, string][]
}

export const apiIslamiyya = () => get<IslamiyyaPayload>('/islamiyya')

export interface ApplyInfo {
  tutor_open: boolean
  membership_open: boolean
  tutor_evaluations_open?: boolean
  tutor_intro: string
  membership_intro: string
  skills: { id: number; name: string }[]
  comfort_levels: [number, string][]
  genders: [string, string][]
  islamic_knowledge: [string, string][]
  quran_memorization: [string, string][]
}

export const apiApply = () => get<ApplyInfo>('/apply')

export interface BookDetail extends BookItem { description: string }
export const apiLibraryDetail = (id: number) => get<BookDetail>(`/library/${id}`)

export interface ShopItemDetail extends ShopItem {}
export interface BookingItem { id: number; title: string; description: string; price: string; date_time: string | null; location: string; venue?: string; category?: string; category_display?: string; instructions?: string; collection_center?: string; image: string; available: number }
export interface SellableForm { id: number; title: string; description: string; price: string; image: string }
export interface BankAccount { id: number; bank_name: string; account_name: string; account_number: string }

export const apiShopItem = (id: number) => get<ShopItemDetail>(`/business/shop/${id}`)
export const apiFreeClaims = () => get<{ results: ShopItem[] }>('/business/free-claims')
export const apiBookings = () => get<{ results: BookingItem[] }>('/business/bookings')
export const apiBooking = (id: number) => get<BookingItem>(`/business/bookings/${id}`)
export const apiSellableForms = () => get<{ results: SellableForm[] }>('/business/forms')

export interface CBTOptions {
  allow_difficulty: boolean
  allow_topic: boolean
  allow_retake: boolean
  default_count: number
  min_count: number
  max_count: number
  default_minutes: number
  timing_mode?: string
  seconds_easy?: number
  seconds_medium?: number
  seconds_hard?: number
  grace_seconds: number
  tab_warning: number
  pre_test_message: string
  pre_test_verse: string
}

export interface CBTHomeFull extends CBTHome { options: CBTOptions }
export const apiCBTFull = () => get<CBTHomeFull>('/cbt')

export interface Subscription {
  email: string
  is_active: boolean
  is_verified: boolean
  notify_announcements: boolean
  notify_events: boolean
  notify_prayer_changes: boolean
}

export interface WorkspaceProfile {
  id: number
  email: string
  full_name: string
  kind: string
  is_exco: boolean
  is_superuser: boolean
  is_staff: boolean
  can_assign_offices: boolean
  can_manage_community: boolean
  can_manage_islam: boolean
  can_manage_settings: boolean
  can_use_datahub: boolean
  can_manage_certificates: boolean
  can_design_certificates?: boolean
  can_publish_certificates?: boolean
  can_access_certificate_studio?: boolean
  is_ict_officer?: boolean
  can_manage_memo_policy?: boolean
  can_manage_mosque?: boolean
  can_manage_support?: boolean
  can_manage_tasks?: boolean
  can_use_memos: boolean
  signature_roles: string[]
  has_active_signature: boolean
  can_use_signature: boolean
  profile_completion?: number
  offices: { id: number; name: string; label: string }[]
}

/** Tiny permission payload used by the studio shell so its nav paints at once. */
type WorkspacePayload = { profile: WorkspaceProfile }

function workspaceProfileKey(): string {
  try {
    const token = localStorage.getItem('namets.djangoToken')
    if (!token) return 'session'
    const body = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return String(body?.email || token.slice(-16))
  } catch {
    return 'session'
  }
}

let workspaceCache: { key: string; exp: number; value: WorkspacePayload } | null = null
let workspaceInflight: { key: string; promise: Promise<WorkspacePayload> } | null = null

/** Synchronous cache read so the shell paints its nav before the effect runs. */
export function peekWorkspaceProfile(): WorkspaceProfile | null {
  if (!workspaceCache || workspaceCache.key !== workspaceProfileKey()) return null
  return workspaceCache.exp > Date.now() ? workspaceCache.value.profile : null
}

/** Drop the cached permissions after sign-in, sign-out or a role change. */
export function invalidateWorkspaceProfile() {
  workspaceCache = null
  workspaceInflight = null
}

export const apiWorkspaceProfile = (): Promise<WorkspacePayload> => {
  const key = workspaceProfileKey()
  if (workspaceCache && workspaceCache.key === key && workspaceCache.exp > Date.now()) {
    return Promise.resolve(workspaceCache.value)
  }
  if (workspaceInflight && workspaceInflight.key === key) return workspaceInflight.promise

  const promise = get<WorkspacePayload>('/workspace/profile', true)
    .then((value) => {
      workspaceCache = { key, exp: Date.now() + 60_000, value }
      return value
    })
    .finally(() => {
      if (workspaceInflight?.promise === promise) workspaceInflight = null
    })
  workspaceInflight = { key, promise }
  return promise
}

export interface DashboardPayload {
  profile: { id: number; email: string; full_name: string; kind: string; is_exco: boolean; is_superuser?: boolean; is_staff?: boolean; can_manage_community?: boolean; can_manage_islam?: boolean; can_manage_settings?: boolean; can_manage_support?: boolean; can_use_datahub?: boolean; email_verified?: boolean; permissions?: { subscribe: boolean; ask: boolean; tutorial: boolean; apply: boolean }; matric_number: string; level: string; department: string; profile_completion: number; missing: string[]; complete: boolean; can_assign_offices: boolean; is_tutor?: boolean; tutor_course_count?: number; offices: { id: number; name: string; label: string }[] }
  notifications: { unread: number; items: { id: number; title: string; message: string; type: string; is_read: boolean; created_at: string }[] }
  subscription: Subscription | null
  pinned_events: { pin_id: number; event_id: number; title: string; slug: string; start: string; end: string; location: string }[]
  cbt_attempts: { id: number; course: string; score: number; total: number; percentage: number; taken_at: string }[]
  exam_results: { id: number; course: string; evaluation: string; marks: string; grade: string; created_at: string }[]
  competition_results: { id: number; event: string; category: string; position: string; points: string }[]
  purchases: {
    shop_orders: { id: number; item: string; status: string; total: string; created_at: string; collected_at: string | null }[]
    free_claims: { id: number; item: string; status: string; created_at: string }[]
    bookings: { id: number; title: string; status: string; created_at: string }[]
    form_purchases: { id: number; form: string; status: string; amount_paid: string; created_at: string }[]
  }
  applications: {
    tutor: { id: number; status: string; preferred_course: string }[]
    membership: { id: number; status: string }[]
    islamiyya: { id: number; application_id: string; payment_status: string; session: string; created_at: string | null }[]
  }
  tutorials: { id: number; course: string; slug: string; status: string }[]
  class_reminders: { id: number; course: string; title: string; date: string; start_time: string; location: string }[]
  questions: { id: number; question: string; is_public: boolean; submitted_at: string; answers: { id: number; answer: string; answered_at: string | null }[] }[]
}

export const apiDashboard = () => get<DashboardPayload>('/dashboard', true)
export const apiPinEvent = (eventId: number) =>
  post<{ pinned: boolean; event_id: number }>(`/dashboard/pin/${eventId}`)
export const apiClearCBT = (attemptId: number) =>
  post<{ cleared: boolean; id: number }>(`/dashboard/cbt/${attemptId}/clear`)
export const apiUpdateSubscription =
  (body: Partial<Subscription> & { action?: 'subscribe' | 'update' | 'unsubscribe' }) =>
    post<{ saved: boolean; subscription: Subscription }>('/dashboard/subscription', body)
export const apiEnrollTutorial = (slug: string) =>
  post<{ enrolled: boolean; course: string }>(`/tutorials/${slug}/enroll`)

export async function post<T>(path: string, body?: object): Promise<T> {
  const send = (auth: Record<string, string>) => fetch(`/api/v1${path}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json', 'Content-Type': 'application/json',
      'X-CSRFToken': csrfToken(), ...auth,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  let res = await send(await authHeaders())
  if (res.status === 401) {
    const { data } = (await supabase?.auth.refreshSession()) ?? { data: {} as any }
    const token = data?.session?.access_token
    if (token) res = await send({ Authorization: `Bearer ${token}` })
  }
  if (!res.ok) await throwApiError(res)
  return (await res.json()) as T
}

/** Last-gasp write when a tab is closing. `keepalive` lets the browser finish
    the request after the page is gone; the token is read synchronously from
    storage because there is no time to await a refresh. */
export function postKeepalive(path: string, body?: object): boolean {
  const token = authTokenNow()
  if (!token) return false
  try {
    void fetch(`/api/v1${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      keepalive: true,
      headers: {
        Accept: 'application/json', 'Content-Type': 'application/json',
        'X-CSRFToken': csrfToken(), Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    return true
  } catch {
    return false
  }
}

/** Error thrown by API helpers. `errors` carries field-level validation messages
    (certificate design canvas) and `code` the backend error code. */
export class ApiRequestError extends Error {
  status?: number
  code?: string
  errors?: Record<string, string>
  approvals?: unknown
  constructor(
    message: string,
    status?: number,
    code?: string,
    errors?: Record<string, string>,
    approvals?: unknown,
  ) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.code = code
    this.errors = errors
    this.approvals = approvals
  }
}

export function apiErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || 'Something went wrong.'
  return String(err ?? '').replace(/^Error:\s*/, '') || 'Something went wrong.'
}

export async function throwApiError(res: Response): Promise<never> {
  let message = `API ${res.status}`
  let code: string | undefined
  let errors: Record<string, string> | undefined
  let approvals: unknown
  try {
    const body = await res.clone().json()
    if (body?.detail) message = String(body.detail)
    else if (body?.error) message = String(body.error)
    if (typeof body?.code === 'string') code = body.code
    if (body?.errors && typeof body.errors === 'object') {
      errors = body.errors as Record<string, string>
    }
    if (body?.approvals && typeof body.approvals === 'object') approvals = body.approvals
  } catch { /* non-JSON response */ }
  throw new ApiRequestError(message, res.status, code, errors, approvals)
}

export async function postForm<T>(path: string, form: FormData): Promise<T> {
  const send = (auth: Record<string, string>) => fetch(`/api/v1${path}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'X-CSRFToken': csrfToken(), ...auth },
    body: form,
  })
  let res = await send(await authHeaders())
  if (res.status === 401) {
    const { data } = (await supabase?.auth.refreshSession()) ?? { data: {} as any }
    const token = data?.session?.access_token
    if (token) res = await send({ Authorization: `Bearer ${token}` })
  }
  if (!res.ok) await throwApiError(res)
  return (await res.json()) as T
}

/* ---- Authenticated binary helpers (PDF previews, downloads, attachments) ---- */
async function authedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  // Callers pass either API-relative paths ('/memos/1/pdf') or full server
  // paths already prefixed with '/api/v1' (certificate preview_url fields).
  const rel = path.startsWith('/api/v1/') ? path.slice('/api/v1'.length)
    : (path === '/api/v1' ? '' : path)
  const send = (auth: Record<string, string>) => fetch(`/api/v1${rel}`, {
    credentials: 'same-origin',
    ...init,
    headers: { ...(init.headers as Record<string, string> | undefined), ...auth },
  })
  let res = await send(await authHeaders())
  if (res.status === 401) {
    const { data } = (await supabase?.auth.refreshSession()) ?? { data: {} as any }
    const token = data?.session?.access_token
    if (token) res = await send({ Authorization: `Bearer ${token}` })
  }
  return res
}

export async function apiBlob(path: string, init: RequestInit = {}): Promise<Blob> {
  const res = await authedFetch(path, {
    ...init,
    headers: { Accept: '*/*', ...(init.headers as Record<string, string> | undefined) },
  })
  if (!res.ok) await throwApiError(res)
  return res.blob()
}

export function apiPostBlob(path: string, body?: object): Promise<Blob> {
  return apiBlob(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
}

export async function apiObjectUrl(path: string, init?: RequestInit): Promise<string> {
  return URL.createObjectURL(await apiBlob(path, init))
}

export async function apiPostObjectUrl(path: string, body?: object): Promise<string> {
  return URL.createObjectURL(await apiPostBlob(path, body))
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function apiDownloadFile(path: string, filename: string): Promise<void> {
  downloadBlob(await apiBlob(path), filename)
}

export interface SettingsPayload {
  profile: { email: string; full_name: string; matric_number: string; level: string; department: string }
  prefs: Record<string, unknown>
  ui: UiPrefs
  ui_options: Record<string, string[]>
  dashboard_sections: Record<string, boolean>
  sections: string[]
  notifications_enabled?: boolean
  notifications?: Record<string, boolean>
}

export const apiSettings = () => get<SettingsPayload>('/settings', true)
export const apiSaveSettings = (
  dashboard?: Record<string, boolean>,
  ui?: Partial<UiPrefs>,
  notifications?: Record<string, boolean>,
) => post<{
  saved: boolean; dashboard_sections: Record<string, boolean>
  ui: UiPrefs
  notifications?: Record<string, boolean>
}>('/settings', { dashboard, ui, notifications })

export interface ProfileCertificate {
  id: number
  number: string
  title: string
  award_title: string
  category_label: string
  kind: string
  kind_label: string
  status: string
  status_label: string
  is_published: boolean
  ready_to_download: boolean
  issued_at: string | null
  created_at: string | null
  published_at: string | null
  design_name: string
  level_title: string
  preview_url: string
  download_url: string
}
export interface ProfileCertificatesPayload {
  count: number
  published_count: number
  total: number
  items: ProfileCertificate[]
}

export interface ProfilePayload {
  certificates?: ProfileCertificatesPayload
  profile: {
    id: number; email: string; first_name: string; middle_name: string
    last_name: string; full_name: string; phone_number: string
    matric_number: string; level: string; gender: string; address: string
    department: { id: number; name: string; code: string } | null
    kind: string; is_exco: boolean; is_alumni: boolean
    profile_completion: number; missing: string[]; complete: boolean
    can_use_memos: boolean
    signature_roles: string[]
    has_active_signature: boolean
    can_use_signature: boolean
  }
  departments: { id: number; name: string; code: string }[]
  levels: string[]
  genders: { value: string; label: string }[]
}

export interface ProfileUpdate {
  first_name?: string; middle_name?: string; last_name?: string
  phone_number?: string; matric_number?: string; level?: string
  gender?: string; address?: string; department_id?: number | null
}

export interface NotificationItem {
  id: number; title: string; message: string; notification_type: string
  is_read: boolean; created_at: string; link?: string
}
export const apiNotifications = (limit = 8) =>
  get<{ results: NotificationItem[]; unread_count: number }>(`/notifications?limit=${limit}`, true)
export const apiMarkNotificationRead = (id: number) =>
  post<{ ok: boolean; unread: number }>(`/notifications/${id}/read`, {})
export const apiMarkAllNotificationsRead = () =>
  post<{ ok: boolean; unread: number }>('/notifications/read-all', {})

export interface TutorialRosterStudent {
  name: string; email: string; matric_number: string; department: string
  level: string; status: string; enrolled_at: string
}
export interface TutorialRosterCourse {
  id: number; name: string; slug: string; enrolled: number
  students: TutorialRosterStudent[]
}
export const apiRegister = (name: string, email: string, password: string, terms = true) =>
  post<{ ok: boolean; token: string }>('/auth/register', { name, email, password, terms })
export const apiDjangoLogin = (email: string, password: string) =>
  post<{ ok: boolean; token: string }>('/auth/login', { email, password })

export const apiSendVerification = () => post<{ ok: boolean; sent?: boolean; already_verified?: boolean }>('/auth/send-verification', {})
export const apiForgotPassword = (email: string) => post<{ ok: boolean }>('/auth/forgot-password', { email })
export const apiResetPasswordDjango = (uid: string, token: string, password: string) =>
  post<{ ok: boolean }>('/auth/reset-password', { uid, token, password })
export const apiChangePassword = (current_password: string, new_password: string) =>
  post<{ ok: boolean }>('/auth/change-password', { current_password, new_password })

// ---- ICT support / complaints ----
export interface SupportRequestItem {
  id: number
  ticket: string
  email: string
  full_name: string
  identifier: string
  category: string
  category_label: string
  subject: string
  details: string
  status: string
  status_label: string
  admin_notes: string
  handled_by: string
  notified_at: string | null
  resolved_at: string | null
  created_at: string | null
  updated_at: string | null
  matched_user: {
    id: number; email: string; full_name: string
    email_verified: boolean; is_active: boolean
  } | null
}
export interface SupportAdminPayload {
  results: SupportRequestItem[]
  counts: Record<string, number>
  status_choices: { value: string; label: string }[]
}
export const apiSubmitSupport = (body: {
  email: string; full_name?: string; identifier?: string
  category?: string; subject?: string; details?: string
}) => post<{ ok: boolean; request: SupportRequestItem }>('/support', body)
export const apiAdminSupport = (status = '', q = '') => {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (q) params.set('q', q)
  const qs = params.toString()
  return get<SupportAdminPayload>(`/admin/support${qs ? `?${qs}` : ''}`, true)
}
export const apiAdminSupportUpdate = (id: number, body: {
  status?: string; admin_notes?: string; append_note?: string
}) => post<{ saved: boolean; request: SupportRequestItem }>(`/admin/support/${id}/update`, body)
export const apiAdminSupportNotify = (id: number, body: { subject?: string; message?: string }) =>
  post<{ sent: boolean; request: SupportRequestItem }>(`/admin/support/${id}/notify`, body)
export const apiAdminSupportReset = (id: number) =>
  post<{ sent: boolean; detail: string; request: SupportRequestItem }>(
    `/admin/support/${id}/reset-password`, {})
export const apiAdminSupportVerify = (id: number) =>
  post<{ verified: boolean; sent: boolean; detail: string; request: SupportRequestItem }>(
    `/admin/support/${id}/verify-email`, {})

export const apiTutorialRoster = (q = '') =>
  get<{ total: number; courses: TutorialRosterCourse[] }>(
    `/admin/tutorial-enrollments${q ? `?q=${encodeURIComponent(q)}` : ''}`, true)

export const apiProfile = () => get<ProfilePayload>('/profile', true)
export const apiSaveProfile = (data: ProfileUpdate) =>
  post<{ saved: boolean; profile: ProfilePayload['profile'] }>('/profile', data)

export interface AdminOffice {
  id: number; name: string; is_protected: boolean
  assignment_id: number | null; active: boolean; display_label: string
}
export interface AdminMember {
  id: number; email: string; full_name: string; matric_number: string
  department: string; level: string; kind: string; is_exco: boolean
  is_staff: boolean; date_joined: string | null
  offices: { assignment_id: number; office_id: number; name: string; label: string }[]
}
export const apiAdminMembers = (q: string) =>
  get<{ query: string; results: AdminMember[] }>(`/admin/members?q=${encodeURIComponent(q)}`, true)
export const apiAdminMember = (id: number) =>
  get<{ member: AdminMember; offices: AdminOffice[]; can_manage_protected: boolean }>(`/admin/members/${id}`, true)
export const apiSetOffice = (userId: number, officeId: number, active: boolean) =>
  post<{ saved: boolean; member: AdminMember }>(`/admin/members/${userId}/office`, {
    office_id: officeId, active,
  })

// D. Data centre — export, import preview/confirm, job history
export interface DataDataset {
  key: string; label: string; description: string
  total: number; importable: boolean
}
export interface DataJob {
  id: number; kind: 'export' | 'import'; dataset: string
  status: string; status_label: string
  created_at: string | null; finished_at: string | null
  created_by: string; original_filename: string
  rows_total: number; rows_inserted: number; rows_updated: number
  rows_skipped: number; rows_failed: number; message: string
  download_url?: string
}
export interface DataExportPreview {
  dataset: string; label: string; description: string
  columns: { key: string; label: string }[]
  rows: Record<string, string>[]
  total: number; importable: boolean
}
export interface DataImportPreview {
  dataset: string; label: string; columns: string[]
  rows_total: number
  counts: { new: number; update: number; error: number; duplicate: number }
  samples: { row: number; status: string; key?: string; message?: string; values: Record<string, string> }[]
  errors: { row: number; error: string }[]
  mode: string
}
export const apiDataDatasets = () =>
  get<{ datasets: DataDataset[] }>('/admin/data/datasets', true)
export const apiDataExportPreview = (dataset: string) =>
  get<DataExportPreview>(`/admin/data/export/preview?dataset=${encodeURIComponent(dataset)}`, true)
export const apiDataExportStart = (dataset: string) =>
  post<DataJob>('/admin/data/export', { dataset })
export const apiDataJobs = () =>
  get<{ results: DataJob[] }>('/admin/data/jobs', true)
export const apiDataImportPreview = (dataset: string, file: File) => {
  const form = new FormData()
  form.append('dataset', dataset)
  form.append('file', file)
  return postForm<{ job: DataJob; preview: DataImportPreview }>(
    '/admin/data/import/preview', form)
}
export const apiDataImportConfirm = (jobId: number, mode: 'merge' | 'skip') =>
  post<{ job: DataJob; result: Record<string, unknown> }>(
    `/admin/data/import/${jobId}/confirm`, { mode })
export const apiDataImportCancel = (jobId: number) =>
  post<{ cancelled: boolean; job: DataJob }>(`/admin/data/import/${jobId}/cancel`)

export async function apiDownloadExport(jobId: number, filename: string) {
  let res = await fetch(`/api/v1/admin/data/export/${jobId}/download`, {
    headers: await authHeaders(), credentials: 'same-origin',
  })
  if (res.status === 401) {
    const { data } = (await supabase?.auth.refreshSession()) ?? { data: {} as any }
    const token = data?.session?.access_token
    if (token) {
      res = await fetch(`/api/v1/admin/data/export/${jobId}/download`, {
        headers: { Authorization: `Bearer ${token}` }, credentials: 'same-origin',
      })
    }
  }
  if (!res.ok) await throwApiError(res)
  downloadBlob(await res.blob(), filename || `namets-export-${jobId}.xlsx`)
}
