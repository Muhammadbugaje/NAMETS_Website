/** Exco internal / external memo client. */
import { apiDownloadFile, apiObjectUrl, get, post } from './api'

export type MemoBox = 'inbox' | 'approvals' | 'sent' | 'all'
export type MemoPriority = 'normal' | 'high' | 'urgent'
export type MemoDecision = 'approved' | 'returned' | 'rejected'

export interface MemoUserBrief {
  id: number
  name: string
  email: string
  kind: string
  offices: string[]
  title: string
}

export interface ExternalRecipient {
  organisation: string
  name: string
  email: string
  address: string
}

export interface MemoAttachment {
  id: number
  filename: string
  content_type: string
  size: number
  created_at: string | null
  download_url: string
}

export interface MemoApproval {
  id: number
  role: 'wakeel' | 'secretary_general' | string
  role_title: string
  decision: MemoDecision | string
  approver_name: string
  approver_title: string
  note: string
  round: number
  decided_at: string | null
  has_signature: boolean
}

export interface MemoApprovalRoleState {
  role: string
  title: string
  required: boolean
  decision: MemoDecision | string | null
  approver_name: string
  approver_title: string
  note: string
  decided_at: string | null
  has_signature: boolean
}

export type MemoApprovalState = Record<string, MemoApprovalRoleState>

export interface MemoRecipientState {
  delivered_at: string | null
  read_at: string | null
  acknowledged_at: string | null
  is_archived: boolean
}

export interface MemoApprovalHolderRole {
  role: string
  title: string
  holders: { id: number; name: string; has_signature: boolean }[]
  has_signature: boolean
}

export interface Memo {
  id: number
  reference: string
  kind: 'internal' | 'external' | string
  kind_label: string
  subject: string
  body_preview: string
  body?: string
  priority: MemoPriority | string
  priority_label: string
  status: 'draft' | 'awaiting' | 'published' | 'returned' | 'rejected' | 'cancelled' | string
  status_label: string
  visibility: string
  audience_label: string
  requires_acknowledgment: boolean
  sender: MemoUserBrief
  target_users: MemoUserBrief[]
  internal_recipients: MemoUserBrief[]
  external_recipients: ExternalRecipient[]
  recipient_count: number
  read_count: number
  acknowledged_count: number
  attachments: MemoAttachment[]
  approvals: MemoApproval[]
  approval_status: MemoApprovalState
  required_roles: string[]
  my_roles: string[]
  pending_roles_for_me: string[]
  can_approve: boolean
  can_edit: boolean
  can_submit: boolean
  can_cancel: boolean
  can_publish: boolean
  can_export: boolean
  is_recipient: boolean
  recipient_state: MemoRecipientState | null
  can_acknowledge: boolean
  submitted_at: string | null
  published_at: string | null
  returned_at: string | null
  rejected_at: string | null
  cancelled_at: string | null
  resubmitted_count: number
  revision: number
  created_at: string | null
  updated_at: string | null
  approval_holders?: Record<string, MemoApprovalHolderRole>
}

export interface MemoCounts {
  inbox_unread: number
  inbox_total: number
  approvals_pending: number
  drafts: number
}

export interface MemoSignatoryRole {
  role: string
  title: string
  holders: { id: number; name: string; email: string; has_signature: boolean }[]
  has_holder: boolean
  has_signature: boolean
}

export type MemoSignatories = Record<'wakeel' | 'secretary_general', MemoSignatoryRole>

export interface MemoListPayload {
  results: Memo[]
  counts: MemoCounts
}

export interface MemoPermissionInfo {
  can_send_internal: boolean
  internal_reason: string
  internal_restricted: boolean
  can_send_external: boolean
  external_reason: string
  is_admin: boolean
  policy: {
    allow_exco_internal: boolean
    allow_exco_external: boolean
    allow_office_internal: boolean
    allow_office_external: boolean
  }
}

export interface MemoMetaPayload {
  counts: MemoCounts
  signatories: MemoSignatories
  permissions?: MemoPermissionInfo
}

export interface MemoPayload {
  kind: 'internal' | 'external'
  subject: string
  body: string
  priority: MemoPriority
  visibility?: 'selected' | 'all_exco'
  requires_acknowledgment?: boolean
  target_user_ids?: number[]
  external_recipients?: ExternalRecipient[]
}

export const apiMemos = (params: {
  box?: MemoBox
  kind?: string
  status?: string
  q?: string
  archived?: boolean
} = {}) => {
  const p = new URLSearchParams({ box: params.box || 'inbox' })
  if (params.kind) p.set('kind', params.kind)
  if (params.status) p.set('status', params.status)
  if (params.q) p.set('q', params.q)
  if (params.archived) p.set('archived', '1')
  return get<MemoListPayload>(`/memos?${p.toString()}`, true)
}

export const apiMemoMeta = () => get<MemoMetaPayload>('/memos/meta', true)

export const apiMemoRecipients = (q = '') =>
  get<{ results: MemoUserBrief[] }>(
    `/memos/recipients${q ? `?q=${encodeURIComponent(q)}` : ''}`, true)

export const apiMemoCreate = (body: MemoPayload) =>
  post<{ saved: boolean; memo: Memo }>('/memos', body)

export const apiMemoUpdate = (id: number, body: MemoPayload) =>
  post<{ saved: boolean; memo: Memo }>(`/memos/${id}`, body)

export const apiMemoGet = (id: number) => get<{ memo: Memo }>(`/memos/${id}`, true)

export const apiMemoAction = (
  id: number,
  action: 'submit' | 'publish' | 'cancel' | 'read' | 'acknowledge',
  body: object = {},
) => post<{ saved: boolean; memo: Memo }>(`/memos/${id}/${action}`, body)

export const apiMemoArchive = (id: number, archived: boolean) =>
  post<{ saved: boolean; memo: Memo }>(`/memos/${id}/archive`, { archived })

export const apiMemoDecide = (
  id: number,
  body: { decision: MemoDecision; role?: string; note?: string },
) => post<{ saved: boolean; memo: Memo }>(`/memos/${id}/decision`, body)

export const apiMemoAddAttachment = (
  id: number,
  body: { filename: string; content_type?: string; data: string },
) => post<{ saved: boolean; attachment: MemoAttachment; memo: Memo }>(`/memos/${id}/attachments`, body)

export const apiMemoDeleteAttachment = (id: number, attachmentId: number) =>
  post<{ deleted: boolean; memo: Memo }>(`/memos/${id}/attachments/${attachmentId}/delete`, {})

export const apiMemoDownloadAttachment = (id: number, attachment: MemoAttachment) =>
  apiDownloadFile(`/memos/${id}/attachments/${attachment.id}`, attachment.filename)

export const apiMemoExport = (id: number, format: 'pdf' | 'docx', reference: string) =>
  apiDownloadFile(`/memos/${id}/${format}`, `${reference || `memo-${id}`}.${format}`)

export const apiMemoPreviewUrl = (id: number) => apiObjectUrl(`/memos/${id}/pdf`)
