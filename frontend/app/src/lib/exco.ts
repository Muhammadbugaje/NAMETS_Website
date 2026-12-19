/** Typed client for the Exco studio (community, Islam Center, roles, settings). */
import { apiDownloadFile, apiObjectUrl, apiPostObjectUrl, get, post, postForm } from './api'
import type {
  CertificateApprovalState, CertificateDesign, LearnerCertificate, SignatoryStatusMap,
} from './islam'

export type { CertificateDesign } from './islam'

export interface AdminYear {
  id: number
  year_label: string
  description: string
  display_order: number
  is_active: boolean
  count: number
}

export interface AdminExecutive {
  id: number
  name: string
  role: string
  slug: string
  photo: string
  year_id: number
  year: string
  bio: string
  manifesto: string
  contributions: string
  contribution_summary: string
  display_order: number
  is_active: boolean
}

export interface ExecutivesPayload { years: AdminYear[]; results: AdminExecutive[] }

export const apiAdminExecutives = () =>
  get<ExecutivesPayload>('/admin/community/executives', true)

export function apiSaveExecutive(form: FormData) {
  return postForm<{ saved: boolean; executive: AdminExecutive }>(
    '/admin/community/executive/save', form)
}

export const apiArchiveExecutive = (id: number) =>
  post<{ archived: boolean }>(`/admin/community/executive/${id}/delete`)

export const apiSaveExecutiveYear = (body: Partial<AdminYear>) =>
  post<{ saved: boolean; year: AdminYear }>('/admin/community/year/save', body)

export interface IslamAdminModule {
  id: number
  slug: string
  title: string
  subtitle: string
  kind: string
  description_md: string
  icon: string
  accent: string
  audience: string
  requires_auth: boolean
  enabled: boolean
  order: number
  est_minutes: number
  version: string
  changelog?: string
  published_at: string | null
  unit_count: number
  published_units: number
  quiz_count: number
}

export interface IslamAdminPath {
  id: number
  slug: string
  title: string
  level: string
  audience: string
  est_weeks: number
  is_published: boolean
  order: number
  module_count: number
}

export interface IslamAdminOverview {
  modules: IslamAdminModule[]
  paths: IslamAdminPath[]
  editors: { id: number; user: string; email: string; role: string; module: string }[]
  counts: {
    modules: number; paths: number; units: number; published_units: number
    learners: number; enrollments: number; certificates_pending: number
    surahs: number; ayahs: number; hadith: number; duas: number
  }
}

export interface AdminBlock {
  id?: number
  kind: string
  order: number
  payload: Record<string, unknown>
  source_id?: number | null
  media_id?: number | null
}

export interface AdminQuizQuestion {
  id?: number
  text: string
  options: string[]
  correct_index: number
  explanation: string
  difficulty: string
  order?: number
}

export interface AdminQuiz {
  id?: number
  title: string
  pass_mark: number
  time_limit_minutes: number
  is_assessed: boolean
  is_published: boolean
  questions: AdminQuizQuestion[]
}

export interface AdminUnit {
  id?: number
  slug: string
  title: string
  summary: string
  body_md: string
  content_type: string
  language: string
  order: number
  est_minutes: number
  is_published: boolean
  blocks: AdminBlock[]
  quiz: AdminQuiz | null
}

export interface AdminModuleDetail {
  module: IslamAdminModule & { description_md: string }
  units: AdminUnit[]
  sources: { id: number; kind: string; citation: string; grade: string; publisher: string }[]
}

export const apiAdminIslamOverview = () =>
  get<IslamAdminOverview>('/admin/islam/overview', true)

export const apiAdminIslamModule = (slug: string) =>
  get<AdminModuleDetail>(`/admin/islam/module/${encodeURIComponent(slug)}`, true)

export const apiSaveIslamModule = (body: Record<string, unknown>) =>
  post<{ saved: boolean; slug: string; id: number }>('/admin/islam/module/save', body)

export const apiSaveIslamPath = (body: Record<string, unknown>) =>
  post<{ saved: boolean; path: IslamAdminPath }>('/admin/islam/path/save', body)

export const apiSaveIslamUnit = (body: Record<string, unknown>) =>
  post<{ saved: boolean; unit: AdminUnit }>('/admin/islam/unit/save', body)

export const apiDeleteIslamUnit = (id: number) =>
  post<{ deleted: boolean }>(`/admin/islam/unit/${id}/delete`)

export interface IslamLearner {
  id: number
  name: string
  email: string
  matric_number: string
  completed: number
  started: number
  xp: number
  level: number
  streak: number
  certificates: number
  certificates_pending: number
}

export const apiAdminIslamLearners = (q = '') =>
  get<{ results: IslamLearner[] }>(`/admin/islam/learners?q=${encodeURIComponent(q)}`, true)

/* ---- Certificates: dual sign-off queue + admin design canvas ---- */
export interface AdminCertificate extends LearnerCertificate {
  user: string
  email: string
  matric_number: string
  approvals: CertificateApprovalState
}

export interface AdminCertificatesPayload {
  results: AdminCertificate[]
  count: number
  signatory_status: SignatoryStatusMap
  design: CertificateDesign
  roles: string[]
  can_manage: boolean
  can_design: boolean
}

export interface AdminCertificateDetailPayload {
  certificate: AdminCertificate
  signatory_status: SignatoryStatusMap
  roles: string[]
}

export interface AdminCertificateFilter {
  status?: string
  kind?: string
  level?: string | number
  q?: string
  requested?: boolean
}

export const apiAdminIslamCertificates = (filters: AdminCertificateFilter | string = {}) => {
  const f: AdminCertificateFilter = typeof filters === 'string' ? { status: filters } : filters
  const p = new URLSearchParams()
  if (f.status) p.set('status', f.status)
  if (f.kind) p.set('kind', f.kind)
  if (f.level) p.set('level', String(f.level))
  if (f.q) p.set('q', f.q)
  if (f.requested) p.set('requested', '1')
  const qs = p.toString()
  return get<AdminCertificatesPayload>(
    `/admin/islam/certificates${qs ? `?${qs}` : ''}`, true)
}

export const apiAdminIslamCertificate = (id: number) =>
  get<AdminCertificateDetailPayload>(`/admin/islam/certificate/${id}`, true)

/* ---- Manual certificate award (admin lookup + award) ---- */
export interface CertificateAwardRecord {
  id: number
  number: string
  status: string
  level: number
  level_title: string
  requested: boolean
  requested_at: string | null
  ready_to_download: boolean
  created_at: string | null
}

export interface CertificateAwardLearner {
  id: number
  name: string
  email: string
  matric_number: string
  department: string
  kind: string
  passed_levels: number[]
  certificates: CertificateAwardRecord[]
}

export interface CertificateAwardResult {
  saved: boolean
  certificate: AdminCertificate
  signatory_status: SignatoryStatusMap
}

export const apiCertificateAwardLearners = (q: string) => {
  const query = q.trim()
  return get<{ results: CertificateAwardLearner[] }>(
    `/admin/islam/certificate-learners${query ? `?q=${encodeURIComponent(query)}` : ''}`, true)
}

export const apiAwardCertificate = (payload: {
  user_id: number
  level: number
  note?: string
  confirm_override?: boolean
}) => post<CertificateAwardResult>('/admin/islam/certificates/award', {
  user_id: payload.user_id,
  level: payload.level,
  note: payload.note || '',
  confirm_override: Boolean(payload.confirm_override),
})

export const apiDecideCertificate = (
  id: number,
  decision: 'approved' | 'rejected' | 'revoked',
  note = '',
  role = '',
) => post<{
  saved: boolean
  status: string
  certificate: AdminCertificate
  signatory_status: SignatoryStatusMap
}>(`/admin/islam/certificate/${id}/decide`, {
  decision, note, ...(role ? { role } : {}),
})

export const apiAdminCertificatePreview = (id: number) =>
  apiObjectUrl(`/admin/islam/certificate/${id}/preview`)

export const apiAdminCertificateDownload = (id: number, filename: string) =>
  apiDownloadFile(`/admin/islam/certificate/${id}/download`, filename)

export interface SignatoryPreviewRole {
  role: string
  name: string
  email: string
  office: string
  title: string
  signature_png: string
  signature_sha256: string
  has_signature: boolean
  signed_at: string | null
}

export type SignatoryPreviewMap = Record<'wakeel' | 'secretary_general', SignatoryPreviewRole>

export interface CertificateDesignPayload {
  design: CertificateDesign
  defaults: CertificateDesign
  enums: Record<string, string[]>
  template_fields: string[]
  signatory_status: SignatoryStatusMap
  signatories: SignatoryPreviewMap
  can_design: boolean
  can_manage: boolean
}

export interface CertificateDesignSavePayload {
  saved: boolean
  design: CertificateDesign
  signatory_status: SignatoryStatusMap
  signatories: SignatoryPreviewMap
}

export const apiAdminCertificateDesign = () =>
  get<CertificateDesignPayload>('/admin/islam/certificate-design', true)

export const apiSaveCertificateDesign = (config: CertificateDesign) =>
  post<CertificateDesignSavePayload>('/admin/islam/certificate-design/save', { config })

export const apiResetCertificateDesign = () =>
  post<CertificateDesignSavePayload>('/admin/islam/certificate-design/reset', {})

export const apiPreviewCertificateDesign = (config: CertificateDesign, learnerName?: string) =>
  apiPostObjectUrl('/admin/islam/certificate-design/preview', {
    config,
    ...(learnerName?.trim() ? { learner_name: learnerName.trim() } : {}),
  })

export interface RoleOffice {
  id: number
  name: string
  icon: string
  description: string
  duties: string
  is_protected: boolean
  is_custom_dashboard: boolean
  can_manage_all_offices: boolean
  permissions: string[]
  holders: { id: number; name: string; email: string; label: string }[]
  holder_count: number
}

export interface RolesPayload {
  offices: RoleOffice[]
  totals: { offices: number; holders: number; members: number; exco: number }
}

export interface MemorizationPlanAdmin {
  id: number
  user_id: number
  name: string
  email: string
  surah: number
  surah_name: string
  pace: string
  chunk_size: number
  total_verses: number
  total_days: number
  completed_ayahs: number
  pct: number
  next_ayah: number | null
  remind_time: string
  validated_ayahs?: number
  updated_at: string | null
}

export const apiAdminMemorizationPlans = () =>
  get<{ results: MemorizationPlanAdmin[] }>('/admin/islam/memorization', true)

export interface CbtCourseRow {
  id: number; name: string; slug: string; icon: string
  is_active: boolean; questions: number; questions_total: number; attempts: number
}
export interface CbtOverview {
  stats: {
    courses: number; active_courses: number; questions: number; active_questions: number
    attempts: number; avg_correct_rate: number | null; needs_review: number
  }
  difficulty: { easy: number; medium: number; hard: number }
  courses: CbtCourseRow[]
  low_performers: {
    id: number; text: string; course: string; topic: string; difficulty: string
    attempts: number; correct_pct: number
  }[]
}
export interface CbtQuestionRow {
  id: number; text: string; course: string; course_id: number; topic: string
  difficulty: string; is_active: boolean; source: string
  attempts: number; correct_pct: number | null
}

export const apiAdminCbtOverview = () => get<CbtOverview>('/admin/cbt/overview', true)
export const apiAdminCbtQuestions = (q = '', course = 0, difficulty = '') =>
  get<{ results: CbtQuestionRow[] }>(
    `/admin/cbt/questions?q=${encodeURIComponent(q)}&course=${course}&difficulty=${difficulty}`, true)
export const apiToggleCbtCourse = (id: number, isActive: boolean) =>
  post<{ saved: boolean; is_active: boolean }>(`/admin/cbt/course/${id}/toggle`, { is_active: isActive })
export const apiToggleCbtQuestion = (id: number, isActive: boolean) =>
  post<{ saved: boolean; is_active: boolean }>(`/admin/cbt/question/${id}/toggle`, { is_active: isActive })

export const apiAdminRoles = () => get<RolesPayload>('/admin/roles', true)

export interface SiteSettingsPayload {
  settings: {
    default_theme: string
    default_accent: string
    islamic_pattern: boolean
    show_bismillah: boolean
    tutor_applications_open: boolean
    membership_applications_open: boolean
    islamiyya_registration_open: boolean
    tutor_evaluations_open: boolean
    watermark_enabled: boolean
    browser_notifications_enabled: boolean
    watermark_opacity: number
    print_motto: string
    print_footer: string
    hero_style: string
    hero_glass_headline: string
    hero_glass_text: string
  }
}

export const apiAdminSiteSettings = () =>
  get<SiteSettingsPayload>('/admin/settings/site', true)

export const apiSaveSiteSettings = (body: Record<string, unknown>) =>
  post<{ saved: boolean }>('/admin/settings/site', body)
