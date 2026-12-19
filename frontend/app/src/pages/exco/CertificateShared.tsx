import type {
  CertificateApprovalRoleState, CertificateApprovalState, SignatoryStatusMap,
} from '../../lib/islam'

export const STATUS_CLASS: Record<string, string> = {
  approved: 'on',
  pending: 'wait',
  rejected: 'off',
  revoked: 'off',
}

export function roleTitle(role: string): string {
  return role === 'wakeel'
    ? 'Wakeel'
    : role === 'secretary_general'
      ? 'Secretary General'
      : role
}

export function defaultRole(roles: string[], approvals?: CertificateApprovalState): string {
  if (!roles.length) return ''
  if (roles.length === 1) return roles[0]
  const pending = roles.find(
    (r) => approvals?.[r as 'wakeel' | 'secretary_general']?.decision !== 'approved',
  )
  return pending || roles[0]
}

export function MiniApproval({ state, label }: {
  state?: CertificateApprovalRoleState
  label: string
}) {
  const decision = state?.decision || null
  const cls = decision === 'approved'
    ? 'is-approved'
    : decision === 'rejected' || decision === 'revoked'
      ? 'is-declined'
      : 'is-waiting'
  const symbol = decision === 'approved' ? '✓' : decision === 'rejected' || decision === 'revoked' ? '×' : '…'
  const title = `${state?.title || label}: ${decision || 'pending'}${state?.approver_name ? ` (${state.approver_name})` : ''}`
  return (
    <span className={`cert-mini-approval ${cls}`} title={title}>
      <b>{label}</b>
      <span>{symbol}</span>
    </span>
  )
}

export function SignatoryStrip({ status }: { status?: SignatoryStatusMap }) {
  if (!status) return null
  return (
    <div className="cert-sig-strip" aria-label="Signatory readiness">
      {(['wakeel', 'secretary_general'] as const).map((role) => {
        const s = status[role]
        if (!s) return null
        const ok = Boolean(s.has_holder && s.has_signature)
        return (
          <div key={role} className={`cert-sig-item${ok ? ' is-ok' : ' is-warn'}`}>
            <span className="cert-sig-icon" aria-hidden="true">
              <i className={`fas ${ok ? 'fa-signature' : 'fa-triangle-exclamation'}`} />
            </span>
            <div>
              <strong>{s.title}</strong>
              <small>
                {!s.has_holder
                  ? 'No active office holder assigned'
                  : !s.has_signature
                    ? 'No active signature — the holder must upload one in Profile'
                    : s.holders.map((h) => h.name).join(', ')}
              </small>
            </div>
          </div>
        )
      })}
    </div>
  )
}
