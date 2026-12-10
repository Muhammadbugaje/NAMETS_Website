import { get, post, postForm } from './api'

/**
 * Tutor CBT client: course-scoped question bank (import preview/confirm,
 * export), hosted live tests with eligible lists, and the live monitor.
 * Permissions are enforced server-side (own courses only).
 */
export interface TutorCbtCourse {
  id: number; name: string; slug: string; icon: string; description: string
  general_course: string; general_course_id: number | null
  questions: number; questions_total: number; hosted_count: number
  topics: string[]
}

export interface TutorQuestion {
  id: number; text: string; topic: string; difficulty: string
  is_active: boolean; source: string; attempts: number
  correct_pct: number | null; correct_option: string
}

export interface ImportPreviewRow {
  line: number; question: string; options: string[]; correct: string
  difficulty: string; topic: string; explanation: string
  errors: string[]; valid: boolean
}

export interface HostedTest {
  id: number; title: string; access_code: string
  course_id: number; course_name: string; course_slug: string
  difficulty: string; topic: string; num_questions: number
  duration_minutes: number | null; instructions: string
  status: 'draft' | 'live' | 'closed'
  opens_at: string | null; closes_at: string | null
  eligible_count: number; live_count: number; done_count: number
  created_by: string; created_at: string | null
}

export interface EligibilityRow {
  id: number; reg_number: string; full_name: string; email: string
  school: string; extra_minutes: number; source: string
}

export interface MonitorRow {
  reg_number: string; eligibility_id: number; name: string; email: string
  school: string; status: 'live' | 'done' | 'not_started'; stale: boolean
  attempt_id: number | null; answered: number; total: number
  current_question: number; tab_switches: number
  score: number | null; total_score: number | null; percentage: number | null
  started_at: string | null; last_seen_at: string | null; submitted_at: string | null
}

export interface MonitorPayload {
  test: HostedTest
  counts: {
    all: number; live: number; done: number; flagged: number
    not_started: number; avg_done: number | null
  }
  rows: MonitorRow[]
  tab_warning_threshold: number
  now: string | null
}

export const apiTutorCbtCourses = () =>
  get<{ results: TutorCbtCourse[]; is_admin: boolean }>('/tutor/cbt/courses', true)

export const apiTutorCbtQuestions = (courseId: number, q = '', difficulty = '') =>
  get<{ results: TutorQuestion[] }>(
    `/tutor/cbt/questions?course=${courseId}&q=${encodeURIComponent(q)}&difficulty=${difficulty}`, true)

export const apiToggleTutorQuestion = (id: number, isActive: boolean) =>
  post<{ saved: boolean; is_active: boolean }>(`/tutor/cbt/question/${id}/toggle`, { is_active: isActive })

export const apiExportTutorQuestions = (courseId: number) =>
  get<{ rows: Record<string, unknown>[]; course: string }>(
    `/tutor/cbt/questions/export?course=${courseId}`, true)

export const apiTutorImportTemplate = () =>
  get<{ filename: string; content_base64: string }>('/tutor/cbt/import-template', true)

export const apiTutorImportPreview = (courseId: number, file: File) => {
  const form = new FormData()
  form.append('course_id', String(courseId))
  form.append('file', file)
  return postForm<{
    preview_key: string; rows: ImportPreviewRow[]
    summary: { total: number; valid: number; invalid: number }; course: string
  }>('/tutor/cbt/import/preview', form)
}

export const apiTutorImportConfirm = (previewKey: string) =>
  post<{ saved: boolean; created: number; course: string }>('/tutor/cbt/import/confirm', { preview_key: previewKey })

export const apiCreateHostedTest = (body: {
  title: string; course_id: number; difficulty: string; topic?: string
  num_questions: number; duration_minutes?: number | null
  opens_at?: string | null; closes_at?: string | null; instructions?: string
}) => post<{ saved: boolean; test: HostedTest }>('/tutor/cbt/hosted', body)

export const apiTutorHostedList = () =>
  get<{ results: HostedTest[] }>('/tutor/cbt/hosted', true)

export const apiSetHostedStatus = (id: number, status: HostedTest['status']) =>
  post<{ saved: boolean; test: HostedTest }>(`/tutor/cbt/hosted/${id}/status`, { status })

export const apiEligibilityList = (hostedId: number) =>
  get<{ results: EligibilityRow[] }>(`/tutor/cbt/hosted/${hostedId}/eligibility`, true)

export const apiEligibilityImport = (hostedId: number, file: File) => {
  const form = new FormData()
  form.append('file', file)
  return postForm<{
    saved: boolean; rows: number; added: number; skipped: number
    unknown: string[]; unknown_count: number; eligible_count: number
  }>(`/tutor/cbt/hosted/${hostedId}/eligibility/import`, form)
}

export const apiEligibilityEnrolled = (hostedId: number) =>
  post<{ saved: boolean; added: number; skipped_no_reg: number; eligible_count: number; course: string }>(
    `/tutor/cbt/hosted/${hostedId}/eligibility/enrolled`, {})

export const apiEligibilityManual = (hostedId: number, body: {
  reg_number: string; full_name?: string; email?: string; school?: string; extra_minutes?: number
}) => post<{ saved: boolean; eligible_count: number }>(
  `/tutor/cbt/hosted/${hostedId}/eligibility/manual`, body)

export const apiEligibilityRemove = (hostedId: number, id: number) =>
  post<{ saved: boolean; eligible_count: number }>(
    `/tutor/cbt/hosted/${hostedId}/eligibility/remove`, { id })

export const apiHostedMonitor = (hostedId: number) =>
  get<MonitorPayload>(`/tutor/cbt/hosted/${hostedId}/monitor`, true)

export const apiForceSubmit = (hostedId: number, attemptId: number) =>
  post<{ saved: boolean; status: string; score: number | null; percentage: number | null }>(
    `/tutor/cbt/hosted/${hostedId}/attempt/${attemptId}/force-submit`, {})
