import type { Memo, MemoApprovalRoleState, MemoPriority } from '../../lib/memos'

export const MEMO_STATUS_CLASS: Record<string, string> = {
  published: 'on',
  awaiting: 'wait',
  returned: 'wait',
  draft: '',
  rejected: 'off',
  cancelled: 'off',
}

export function roleLabel(role: string): string {
  return role === 'wakeel' ? 'Wakeel' : role === 'secretary_general' ? 'Secretary General' : role
}

export function decisionLabel(decision?: string | null): string {
  switch (decision) {
    case 'approved': return 'Approved'
    case 'returned': return 'Returned for revision'
    case 'rejected': return 'Rejected'
    default: return 'Awaiting sign-off'
  }
}

export function latestApproval(memo: Memo, decision?: string) {
  const rows = [...(memo.approvals || [])]
  rows.sort((a, b) => String(b.decided_at || '').localeCompare(String(a.decided_at || '')))
  if (decision) return rows.find((r) => r.decision === decision)
  return rows[0]
}

export function MemoStatus({ memo }: { memo: Memo }) {
  return (
    <span className={`exco-status ${MEMO_STATUS_CLASS[memo.status] ?? ''}`}>
      {memo.status_label || memo.status}
    </span>
  )
}

export function MemoKindBadge({ memo }: { memo: Memo }) {
  return (
    <span className={`memo-kind${memo.kind === 'external' ? ' is-external' : ''}`}>
      <i className={`fas ${memo.kind === 'external' ? 'fa-globe' : 'fa-building-columns'}`} aria-hidden="true" />
      {memo.kind_label || (memo.kind === 'external' ? 'External memo' : 'Internal memo')}
    </span>
  )
}

export function MemoPriorityBadge({ memo }: { memo: Memo }) {
  const priority = (memo.priority || 'normal') as MemoPriority
  if (priority === 'normal') return null
  return (
    <span className={`memo-priority is-${priority}`}>
      <i className="fas fa-circle-exclamation" aria-hidden="true" />
      {memo.priority_label || priority}
    </span>
  )
}

export function MemoApprovalMini({ role, state }: {
  role: string
  state?: MemoApprovalRoleState
}) {
  const decision = state?.decision || null
  const cls = decision === 'approved'
    ? 'is-approved'
    : decision === 'returned'
      ? 'is-returned'
      : decision === 'rejected'
        ? 'is-declined'
        : 'is-waiting'
  const symbol = decision === 'approved'
    ? '✓'
    : decision === 'returned'
      ? '↩'
      : decision === 'rejected'
        ? '×'
        : '…'
  const title = `${state?.title || roleLabel(role)}: ${decisionLabel(decision)}${state?.approver_name ? ` — ${state.approver_name}` : ''}`
  return (
    <span className={`memo-approval-mini ${cls}`} title={title}>
      <b>{state?.title || roleLabel(role)}</b>
      <span>{symbol}</span>
    </span>
  )
}
