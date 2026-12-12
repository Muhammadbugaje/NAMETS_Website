import { get, post } from './api'

/**
 * Public CBT taking client. The whole exam (setup → pre-test → timed
 * test → result) runs in the SPA with a single page load: questions are
 * fetched once at start, answers autosave to the server session, and
 * grading happens server-side (answer keys never reach the browser).
 */
export interface CbtQuestion {
  id: number
  text: string
  options: { a: string; b: string; c: string; d: string }
  difficulty: string
  topic: string
  allocated_seconds: number
  saved_answer: string | null
  flagged: boolean
}

export interface CbtTestPayload {
  session_key: string
  course: {
    id: number; name: string; slug: string; icon: string
    description: string; instructions: string
  } | null
  difficulty: string
  topic: string
  timing_mode: string
  started_at: string | null
  time_limit_seconds: number
  tab_warning_threshold: number
  tab_switches: number
  expired: boolean
  hosted?: {
    id: number; title: string; access_code: string; status: string
    closes_at: string | null; reg_number: string
  } | null
  pretest: { verse: string; message: string }
  questions: CbtQuestion[]
}

export interface CbtReviewItem {
  id: number
  text: string
  options: { a: string; b: string; c: string; d: string }
  difficulty: string
  topic: string
  your_answer: string | null
  correct_option: string
  is_correct: boolean
  explanation: string
  flagged: boolean
}

export interface CbtResult {
  course_id: number | null
  course_name: string
  course_slug: string
  difficulty: string
  score: number
  total: number
  percentage: number
  band: string
  per_difficulty: Record<string, { correct: number; total: number }>
  per_topic: Record<string, { correct: number; total: number }>
  flagged_ids: number[]
  time_taken_seconds: number
  time_limit_seconds: number
  expired: boolean
  submitted_at: string
  show_answers: boolean
  allow_retake: boolean
  report: string
  review: CbtReviewItem[]
  result_key?: string
}

export type CbtAnswers = Record<string, string | null>

export const apiCbtStart = (body: {
  course: string; difficulty?: string; topic?: string
  num_questions: number; student_name: string; student_email: string
  hosted_code?: string; reg_number?: string
}) => post<CbtTestPayload>('/cbt/start', body)

export interface CbtHostedLookup {
  found: boolean; open: boolean; message: string
  title: string; access_code: string; status: string
  difficulty: string; num_questions: number
  course: { id: number; name: string; slug: string; icon: string }
  opens_at: string | null; closes_at: string | null
  eligible: boolean | null; student_name: string; student_email: string
  eligible_count: number
}

export const apiCbtHostedLookup = (code: string, reg = '') =>
  get<CbtHostedLookup>(`/cbt/hosted/lookup?code=${encodeURIComponent(code)}&reg=${encodeURIComponent(reg)}`)

export const apiCbtBegin = (key: string) =>
  post<CbtTestPayload>(`/cbt/${key}/begin`, {})

export const apiCbtState = (key: string) =>
  get<CbtTestPayload>(`/cbt/${key}/state`)

export const apiCbtSaveAnswers = (key: string, answers: CbtAnswers, flagged: number[], currentQuestion = 0) =>
  post<{ saved: boolean; answered: number }>(`/cbt/${key}/answers`, { answers, flagged, current_question: currentQuestion })

export const apiCbtTabSwitch = (key: string) =>
  post<{ ok: boolean; switches: number; threshold: number; should_warn: boolean }>(
    `/cbt/${key}/tab-switch`, { delta: 1 })

export const apiCbtViolation = (key: string, vtype: string, metadata?: Record<string, unknown>) =>
  post<{ ok: boolean; total: number; should_submit: boolean; remaining: number }>(
    `/cbt/${key}/violation`, { violation_type: vtype, metadata: metadata || {} })

export const apiCbtSubmit = (key: string, answers: CbtAnswers, flagged: number[]) =>
  post<CbtResult>(`/cbt/${key}/submit`, { answers, flagged })

const ACTIVE_KEY = 'namets:cbt:active'
const RESULT_KEY = 'namets:cbt:result'

export function rememberActiveTest(key: string, courseSlug: string) {
  try {
    sessionStorage.setItem(ACTIVE_KEY, JSON.stringify({ key, courseSlug, at: Date.now() }))
  } catch { /* ignore */ }
}

export function recallActiveTest(): { key: string; courseSlug: string } | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.key ? parsed : null
  } catch { return null }
}

export function forgetActiveTest() {
  try { sessionStorage.removeItem(ACTIVE_KEY) } catch { /* ignore */ }
}

export function rememberResult(result: CbtResult) {
  try { sessionStorage.setItem(RESULT_KEY, JSON.stringify(result)) } catch { /* ignore */ }
}

export function recallResult(): CbtResult | null {
  try {
    const raw = sessionStorage.getItem(RESULT_KEY)
    return raw ? (JSON.parse(raw) as CbtResult) : null
  } catch { return null }
}

export function forgetResult() {
  try { sessionStorage.removeItem(RESULT_KEY) } catch { /* ignore */ }
}
