import { get, post } from './api'

/** A word or two of the Qur'an. `h` is the part to colour, `c` is [surah, ayah, from ms, to ms] in the recitation. */
export interface Example { t: string; h: [number, number]; c: [number, number, number, number] | null; r: string }
export interface Box { t?: string; ar?: string; ex?: Example }
export interface LetterCard { t: string; name: string; ar: string; latin: string; zone: string; forms: string[]; words: Example[]; heavy: boolean }
export interface Letter extends LetterCard {
  code: string; how: string; shape: string; mixed: string[]; joins: boolean; traits: string[]
  /** Words where it stands at the start, in the middle and at the end. */
  places: Partial<Record<'s' | 'm' | 'e', Example | null>>
  /** With fathah, kasrah, dammah, sukoon and shaddah. */
  marks: Partial<Record<'a' | 'i' | 'u' | 'o' | 'd', Example | null>>
  al: Example | null
}
export interface Alphabet {
  letters: Letter[]; groups: { title: string; about: string; letters: string[] }[]; traits: Record<string, { title: string; letters: string[] }>
  zones: Record<string, { title: string; arabic: string; text: string; letters: string[] }>
  long: Record<'a' | 'i' | 'u', Example[]>; tanween: Record<'a' | 'i' | 'u', Example[]>; round: Example[]
}
export interface Exercise {
  k: 'teach' | 'pick' | 'match' | 'sort' | 'build' | 'tap' | 'mouth' | 'trace' | 'hold' | 'say'
  q?: string; why?: string; a?: any; id?: number
  title?: string; text?: string; letter?: LetterCard
  options?: Box[]; show?: Box; hear?: Example; see?: boolean; reveal?: Example; zone?: string
  pairs?: [Box, Box][]; bins?: string[]; items?: Box[]; tiles?: Box[]; join?: string
  words?: string[]; count?: number; zones?: string[]; ar?: string; ex?: Example; counts?: number
}
export interface Lesson { key: string; seed: number; title: string; hearts: number; exercises: Exercise[] }
export interface PathLesson { key: string; title: string; test?: boolean }
export interface Unit { slug: string; title: string; goal: string; lessons: PathLesson[] }
export interface Section { slug: string; title: string; arabic: string; about: string; units: Unit[] }
export interface Outline { sections: Section[]; lessons: number; zones: Record<string, { title: string; arabic: string; text: string }>; exam: { questions: number; pass: number } }
export interface Me {
  done: Record<string, number>; cleared: string[]; mistakes: number; week_xp: number; streak: number; today: boolean
  exam: { open: boolean; passed: boolean; best: number | null }
  certificate: { id: number; number: string; status: string } | null
}
export interface Finished { xp: number; stars: number; passed: boolean; new?: boolean; left: number; streak: number }
export interface BoardRow { rank: number; name: string; department: string; xp: number; me: boolean }
export interface PastWinner { week: string; name: string; xp: number; me: boolean }
export interface Board { week: string; ends: string; rows: BoardRow[]; me: BoardRow | null; learners: number; listed: boolean; winner: PastWinner | null; past: PastWinner[] }
export interface ExamResult {
  score: number; total: number; percent: number; passed: boolean; certificate: { id: number; number: string; status: string } | null
  review: (Exercise & { given: any; right: boolean })[]
}

const root = '/islam/tajweed'
export const apiTajweed = {
  letters: () => get<Alphabet>(`${root}/letters`),
  outline: () => get<Outline>(root),
  me: () => get<Me>(`${root}/me`, true),
  lesson: (key: string, seed: number) => get<Lesson>(`${root}/lesson?key=${encodeURIComponent(key)}&seed=${seed}`),
  review: () => get<Lesson>(`${root}/review`, true),
  start: (key: string, seed: number) => post<{ ticket: string }>(`${root}/start`, { key, seed }),
  finish: (body: { ticket: string; mistakes: number[]; fixed?: number[] }) => post<Finished>(`${root}/finish`, body),
  examStart: () => post<{ id: number; questions: Exercise[] }>(`${root}/exam/start`, {}),
  examSubmit: (id: number, answers: unknown[]) => post<ExamResult>(`${root}/exam/submit`, { id, answers }),
  board: () => get<Board>(`${root}/board`, true),
  setListed: (listed: boolean) => post<{ listed: boolean }>(`${root}/board/listed`, { listed }),
  winner: () => get<{ winner: { name: string; xp: number; week: string } | null }>(`${root}/winner`),
}

/* Visitors without an account keep their place on this device. */
const LOCAL = 'namets.tajweed'
export function localDone(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(LOCAL) || '{}') } catch { return {} }
}
export function saveLocal(key: string, stars: number) {
  const d = localDone()
  d[key] = Math.max(d[key] || 0, stars)
  try { localStorage.setItem(LOCAL, JSON.stringify(d)) } catch { /* private window */ }
}

/** Units finished by their own test or by a later section test. */
export function clearedUnits(sections: Section[], done: Record<string, number>): Set<string> {
  let upto = -1
  sections.forEach((s, i) => { if (`${s.slug}/jump` in done) upto = i })
  const out = new Set<string>()
  sections.forEach((s, i) => s.units.forEach((u) => { if (i <= upto || `${u.slug}/test` in done) out.add(u.slug) }))
  return out
}

export function isOpen(sections: Section[], done: Record<string, number>, key: string): boolean {
  const cleared = clearedUnits(sections, done)
  const [slug, n] = key.split('/')
  if (n === 'jump' || cleared.has(slug)) return true
  const order = sections.flatMap((s) => s.units.map((u) => u.slug))
  const i = order.indexOf(slug)
  if (i > 0 && !cleared.has(order[i - 1])) return false
  return n === '1' || n === 'test' || `${slug}/${Number(n) - 1}` in done
}

/** The first lesson that is open and not done. */
export function nextKey(sections: Section[], done: Record<string, number>): string | null {
  const cleared = clearedUnits(sections, done)
  for (const s of sections) for (const u of s.units) {
    if (cleared.has(u.slug)) continue
    for (const l of u.lessons) if (!(l.key in done)) return l.key
  }
  return null
}

export const COLOURS = ['lapis', 'verdigris', 'vermilion', 'plum']
export const certificateState = (s: string) => s === 'approved' ? 'Ready to download' : s === 'pending' ? 'Waiting for two signatures' : s === 'rejected' ? 'Declined' : s
