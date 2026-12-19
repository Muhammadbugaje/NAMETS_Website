import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import PdfPreviewModal from '../../components/PdfPreviewModal'
import { apiErrorMessage } from '../../lib/api'
import {
  AdminCertificate, AdminCertificatesPayload, CertificateAwardLearner,
  apiAdminCertificateDownload, apiAdminCertificatePreview,
  apiAdminIslamCertificate, apiAdminIslamCertificates, apiAwardCertificate,
  apiCertificateAwardLearners, apiDecideCertificate,
} from '../../lib/exco'
import type { CertificateApprovalRoleState, SignatoryStatusMap } from '../../lib/islam'
import { formatDate, formatDateTime } from '../../lib/files'
import { Link } from 'react-router-dom'
import { useExcoProfile } from '../../components/ExcoShell'
import {
  MiniApproval, SignatoryStrip, STATUS_CLASS, defaultRole, roleTitle,
} from './CertificateShared'

interface Filters {
  status: string
  kind: string
  level: string
  q: string
  requested: boolean
}

interface ReviewModalProps {
  certId: number
  fallbackRoles: string[]
  canManage: boolean
  currentEmail: string
  onClose: () => void
  onChanged: (cert: AdminCertificate, message: string) => void
  onPreview: (cert: AdminCertificate) => void
  onDownload: (cert: AdminCertificate) => void
  downloadingId: number
}

function CertificateReviewModal({
  certId, fallbackRoles, canManage, currentEmail, onClose, onChanged,
  onPreview, onDownload, downloadingId,
}: ReviewModalProps) {
  const [cert, setCert] = useState<AdminCertificate | null>(null)
  const [roles, setRoles] = useState<string[]>(fallbackRoles)
  const [sigStatus, setSigStatus] = useState<SignatoryStatusMap | null>(null)
  const [role, setRole] = useState('')
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const detail = await apiAdminIslamCertificate(certId)
      setCert(detail.certificate)
      setRoles(detail.roles?.length ? detail.roles : fallbackRoles)
      setSigStatus(detail.signatory_status || detail.certificate.signatory_status || null)
      setRole((cur) => cur || defaultRole(detail.roles?.length ? detail.roles : fallbackRoles, detail.certificate.approvals))
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [certId, fallbackRoles])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const approvals = cert?.approvals
  const pendingRoles = roles.filter((r) => approvals?.[r as 'wakeel' | 'secretary_general']?.decision !== 'approved')
  const roleChoices = useMemo(() => {
    if (cert?.status === 'pending' && cert.requested && pendingRoles.length) return pendingRoles
    return roles
  }, [cert?.status, cert?.requested, pendingRoles, roles])

  // Keep the selected role valid when pending roles change after an approval.
  useEffect(() => {
    if (roleChoices.length && !roleChoices.includes(role)) setRole(roleChoices[0])
    if (!roleChoices.length && role) setRole('')
  }, [roleChoices, role])

  const myHolder = sigStatus && role
    ? sigStatus[role as 'wakeel' | 'secretary_general']?.holders.find(
        (h) => h.email.toLowerCase() === (currentEmail || '').toLowerCase())
    : undefined
  const selectedRoleHasSignature = myHolder ? myHolder.has_signature : true

  async function decide(decision: 'approved' | 'rejected' | 'revoked') {
    if (!cert) return
    if (decision === 'approved') {
      if (!role) {
        setError(roles.length > 1
          ? 'You hold both offices — choose which office you are signing as.'
          : 'Only the Wakeel or Secretary General can approve this certificate.')
        setErrorCode('role_required')
        return
      }
      if (myHolder && !myHolder.has_signature) {
        setError('You do not have an active signature yet. Add and accept one in your Profile before approving.')
        setErrorCode('signature_required')
        return
      }
    }
    if (decision === 'rejected' && !window.confirm(`Reject certificate request ${cert.number}? The learner will be notified.`)) return
    if (decision === 'revoked' && !window.confirm(`Revoke approved certificate ${cert.number}? The learner will be notified.`)) return
    setBusy(decision)
    setError('')
    setErrorCode('')
    setNotice('')
    try {
      const res = await apiDecideCertificate(cert.id, decision, note.trim(), decision === 'revoked' ? '' : role)
      setCert(res.certificate)
      setSigStatus(res.signatory_status || res.certificate.signatory_status || sigStatus)
      const nextRole = defaultRole(roles, res.certificate.approvals)
      setRole(res.certificate.status === 'pending' && nextRole === role
        ? (roles.find((r) => r !== role) || nextRole)
        : nextRole)
      setNote('')
      let message = ''
      if (decision === 'approved') {
        message = res.certificate.status === 'approved'
          ? `Approved as ${roleTitle(role)}. Both offices have signed — certificate ${res.certificate.number} is issued and ready to download.`
          : `Approved as ${roleTitle(role)}. Awaiting the remaining sign-off.`
      } else if (decision === 'rejected') {
        message = `Certificate request ${res.certificate.number} rejected.`
      } else {
        message = `Certificate ${res.certificate.number} revoked.`
      }
      setNotice(message)
      onChanged(res.certificate, message)
    } catch (e) {
      setError(apiErrorMessage(e))
      setErrorCode((e as { code?: string }).code || '')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="exco-modal-backdrop" role="presentation"
         onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="exco-modal cert-review-modal" role="dialog" aria-modal="true"
           aria-label="Review certificate">
        <header className="exco-modal-head">
          <div className="exco-modal-title">
            <h3>Review certificate{cert ? ` · ${cert.number}` : ''}</h3>
            {cert && <small>{cert.level_title || cert.path || cert.kind_label}</small>}
          </div>
          <button type="button" className="exco-icon-btn" aria-label="Close review" onClick={onClose}>×</button>
        </header>

        <div className="exco-modal-body">
          {loading && !cert ? (
            <p className="exco-muted">Loading certificate details…</p>
          ) : !cert ? (
            <p className="exco-alert" role="alert">{error || 'Certificate could not be loaded.'}</p>
          ) : (
            <>
              {error && (
                <div className="exco-alert" role="alert">
                  {error}
                  {errorCode === 'signature_required' && (
                    <> <Link to="/profile#exco-signature" className="exco-inline-link">Add your signature in Profile</Link></>
                  )}
                </div>
              )}
              {notice && <p className="exco-notice" role="status">{notice}</p>}

              <div className="cert-review-grid">
                <div className="cert-review-info">
                  <dl className="cert-kv">
                    <div><dt>Learner</dt><dd><strong>{cert.user || cert.owner.name}</strong><small>{cert.email || cert.owner.email}</small></dd></div>
                    <div><dt>Matric number</dt><dd>{cert.matric_number || cert.owner.matric_number || '—'}</dd></div>
                    <div><dt>Department</dt><dd>{cert.owner.department || '—'}</dd></div>
                    <div><dt>Award</dt><dd>{cert.level_title || cert.path || cert.kind_label}{cert.level ? ` · Level ${cert.level}` : ''}</dd></div>
                    <div><dt>Score</dt><dd>{cert.score != null ? `${cert.score}%` : '—'}</dd></div>
                    <div><dt>Status</dt><dd><span className={`exco-status ${STATUS_CLASS[cert.status] || ''}`}>{cert.status}</span></dd></div>
                    <div><dt>Requested</dt><dd>{cert.requested ? formatDateTime(cert.requested_at) : 'Not requested by learner'}</dd></div>
                    <div><dt>Issued</dt><dd>{cert.approved_at ? formatDateTime(cert.approved_at) : '—'}</dd></div>
                  </dl>
                </div>

                <div className="cert-review-approvals">
                  <h4>Dual sign-off</h4>
                  <div className="cert-approval-list">
                    {(['wakeel', 'secretary_general'] as const).map((r) => {
                      const state = cert.approvals?.[r]
                      const holders = sigStatus?.[r]?.holders || []
                      const decision = state?.decision || null
                      return (
                        <div key={r} className={`cert-approval-card ${
                          decision === 'approved' ? 'is-approved' : decision === 'rejected' || decision === 'revoked' ? 'is-declined' : ''}`}>
                          <div className="cert-approval-top">
                            <strong>{state?.title || roleTitle(r)}</strong>
                            <span className={`exco-status ${
                              decision === 'approved' ? 'on' : decision === 'rejected' || decision === 'revoked' ? 'off' : 'wait'}`}>
                              {decision || 'pending'}
                            </span>
                          </div>
                          {state?.decided_at ? (
                            <p className="cert-approval-line">
                              {state.approver_name || 'Office holder'} · {formatDateTime(state.decided_at)}
                              {state.has_signature && <span className="cert-sig-ok"><i className="fas fa-signature" aria-hidden="true" /> signature embedded</span>}
                            </p>
                          ) : (
                            <p className="cert-approval-line">
                              {holders.length
                                ? `Office holder: ${holders.map((h) => `${h.name}${h.has_signature ? ' ✓' : ' (no signature)'}`).join(', ')}`
                                : 'No active office holder'}
                            </p>
                          )}
                          {state?.note && <blockquote className="cert-approval-note">“{state.note}”</blockquote>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="cert-review-actions">
                <div className="cert-review-buttons">
                  <button type="button" className="exco-btn ghost small"
                          onClick={() => onPreview(cert)}>
                    <i className="fas fa-eye" aria-hidden="true" /> Preview PDF
                  </button>
                  <button type="button" className="exco-btn ghost small"
                          disabled={!cert.ready_to_download || downloadingId === cert.id}
                          title={!cert.ready_to_download ? 'Available once both offices approve' : undefined}
                          onClick={() => onDownload(cert)}>
                    <i className="fas fa-download" aria-hidden="true" />
                    {downloadingId === cert.id ? 'Downloading…' : 'Download PDF'}
                  </button>
                </div>

                {cert.status === 'pending' && !cert.requested && (
                  <p className="cert-review-hint">
                    <i className="fas fa-clock" aria-hidden="true" /> The learner has not requested this
                    certificate yet. Sign-off opens once they request it from the Study Hub.
                  </p>
                )}

                {cert.status === 'pending' && cert.requested && (
                  <div className="cert-decision-box">
                    <div className="cert-decision-fields">
                      {roleChoices.length > 1 && (
                        <label>Signing as
                          <select value={role} onChange={(e) => setRole(e.target.value)}>
                            {roleChoices.map((r) => (
                              <option key={r} value={r}>{roleTitle(r)}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      {roleChoices.length === 1 && (
                        <span className="cert-signing-as">
                          Signing as <strong>{roleTitle(roleChoices[0])}</strong>
                        </span>
                      )}
                      <label className="cert-note-field">Note (optional — stored in the audit log and shared with the learner on rejection)
                        <textarea rows={2} value={note} maxLength={1000}
                                  placeholder="Add context for this decision…"
                                  onChange={(e) => setNote(e.target.value)} />
                      </label>
                    </div>

                    {role && myHolder && !selectedRoleHasSignature && (
                      <p className="cert-sig-warning">
                        <i className="fas fa-triangle-exclamation" aria-hidden="true" /> You do not have an
                        active signature yet. <Link to="/profile#exco-signature" className="exco-inline-link">Upload it in Profile</Link> before
                        approving as {roleTitle(role)}.
                      </p>
                    )}

                    <div className="cert-decision-buttons">
                      {roleChoices.length > 0 && (
                        <button type="button" className="exco-btn primary"
                                disabled={Boolean(busy) || !role || !selectedRoleHasSignature}
                                onClick={() => void decide('approved')}>
                          <i className="fas fa-signature" aria-hidden="true" />
                          {busy === 'approved' ? 'Approving…' : `Approve as ${roleTitle(roleChoices.includes(role) ? role : roleChoices[0])}`}
                        </button>
                      )}
                      {(roles.length > 0 || canManage) && (
                        <button type="button" className="exco-btn ghost danger"
                                disabled={Boolean(busy)}
                                onClick={() => void decide('rejected')}>
                          {busy === 'rejected' ? 'Rejecting…' : 'Reject request'}
                        </button>
                      )}
                    </div>
                    {roles.length === 0 && !canManage && (
                      <p className="cert-review-hint">
                        Only the Wakeel or Secretary General can approve certificate requests.
                      </p>
                    )}
                  </div>
                )}

                {cert.status === 'approved' && (
                  <div className="cert-decision-box">
                    <label className="cert-note-field">Revocation note (optional)
                      <textarea rows={2} value={note} maxLength={1000}
                                placeholder="Why is this certificate being revoked?"
                                onChange={(e) => setNote(e.target.value)} />
                    </label>
                    <div className="cert-decision-buttons">
                      <button type="button" className="exco-btn ghost danger" disabled={Boolean(busy)}
                              onClick={() => void decide('revoked')}>
                        {busy === 'revoked' ? 'Revoking…' : 'Revoke certificate'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const LEVEL_OPTIONS = [
  'Foundations', 'Beliefs', 'Worship & Daily Life',
  'The Qur’an', 'The Prophets', 'History & Civilization',
].map((name, index) => ({ level: index + 1, name }))

function learnerInitials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '').join('') || '?'
}

function AwardCertificateModal({ onClose, onAwarded }: {
  onClose: () => void
  onAwarded: (cert: AdminCertificate, message: string) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<CertificateAwardLearner[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [selected, setSelected] = useState<CertificateAwardLearner | null>(null)
  const [level, setLevel] = useState(1)
  const [note, setNote] = useState('')
  const [confirmOverride, setConfirmOverride] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const searchRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    searchRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  // Debounced learner lookup.
  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setSearching(false)
      setSearched(false)
      setSearchError('')
      return
    }
    let alive = true
    setSearching(true)
    const timer = window.setTimeout(() => {
      apiCertificateAwardLearners(q)
        .then((res) => {
          if (!alive) return
          setResults(res.results)
          setSearchError('')
        })
        .catch((e) => {
          if (!alive) return
          setResults([])
          setSearchError(apiErrorMessage(e))
        })
        .finally(() => {
          if (!alive) return
          setSearching(false)
          setSearched(true)
        })
    }, 300)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [query])

  function pickLearner(learner: CertificateAwardLearner) {
    setSelected(learner)
    setLevel(1)
    setNote('')
    setConfirmOverride(false)
    setError('')
  }

  const levelCerts = selected
    ? selected.certificates.filter((c) => c.level === level)
    : []
  const activeCert = levelCerts.find((c) => c.status === 'pending' || c.status === 'approved') || null
  const closedCert = levelCerts.find((c) => c.status === 'rejected' || c.status === 'revoked') || null
  const blocked = activeCert
    ? (activeCert.status === 'approved' ? 'approved' : activeCert.requested ? 'pending' : null)
    : null
  const willQueueExisting = Boolean(activeCert && activeCert.status === 'pending' && !activeCert.requested)
  const passed = Boolean(selected && selected.passed_levels.includes(level))
  const needsOverride = Boolean(selected && !passed)
  const canSubmit = Boolean(selected) && !blocked && !busy && (
    !needsOverride || (confirmOverride && note.trim().length > 0)
  )

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!selected) {
      setError('Search for and choose a learner first.')
      return
    }
    if (blocked) return
    if (needsOverride && !confirmOverride) {
      setError('Confirm the manual award override to continue.')
      return
    }
    if (needsOverride && !note.trim()) {
      setError('Enter a reason for awarding a certificate without a passed exam.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await apiAwardCertificate({
        user_id: selected.id,
        level,
        note: note.trim(),
        confirm_override: needsOverride ? confirmOverride : false,
      })
      const cert = res.certificate
      const name = cert.owner?.name || cert.user || selected.name
      const message = `${willQueueExisting ? 'Existing pending certificate' : 'Certificate'} `
        + `${cert.number} for ${name} (Level ${level}) is in the sign-off queue. `
        + 'Both the Wakeel and Secretary General must approve before it can be downloaded.'
      onAwarded(cert, message)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="exco-modal-backdrop" role="presentation"
         onMouseDown={(e) => {
           if (e.target === e.currentTarget && !busy) onClose()
         }}>
      <div className="exco-modal cert-award-modal" role="dialog" aria-modal="true"
           aria-label="Award certificate">
        <header className="exco-modal-head">
          <div className="exco-modal-title">
            <h3>Award certificate</h3>
            <small>Add a Study Hub certificate to the dual sign-off queue on a learner&apos;s behalf.</small>
          </div>
          <button type="button" className="exco-icon-btn" aria-label="Close award dialog"
                  disabled={busy} onClick={onClose}>×</button>
        </header>

        <form className="exco-modal-body cert-award-body" onSubmit={submit}>
          <div className="cert-award-step">
            <div className="cert-award-step-head">
              <span className="cert-award-step-num" aria-hidden="true">1</span>
              <div>
                <strong>Find the learner</strong>
                <small>Search by name, email or matric number.</small>
              </div>
            </div>
            <label className="exco-search cert-award-search">
              <i className="fas fa-magnifying-glass" aria-hidden="true" />
              <input ref={searchRef} value={query}
                     onChange={(e) => setQuery(e.target.value)}
                     placeholder="e.g. Amina Bello or NAM/2026/001"
                     autoComplete="off" aria-label="Search learners" />
            </label>
            {query.trim().length > 0 && query.trim().length < 2 && (
              <p className="cert-award-hint">Type at least 2 characters to search.</p>
            )}
            {searching && <p className="cert-award-hint">Searching learners…</p>}
            {searchError && <p className="exco-alert" role="alert">{searchError}</p>}
            {!searching && searched && !results.length && !searchError && (
              <p className="cert-award-empty">No learners match “{query.trim()}”.</p>
            )}
            {results.length > 0 && (
              <ul className="cert-award-results" aria-label="Learner matches">
                {results.map((u) => {
                  const isSelected = selected?.id === u.id
                  return (
                    <li key={u.id}>
                      <button type="button"
                              className={`cert-award-result${isSelected ? ' is-selected' : ''}`}
                              aria-pressed={isSelected}
                              onClick={() => pickLearner(u)}>
                        <span className="cert-award-avatar" aria-hidden="true">{learnerInitials(u.name)}</span>
                        <span className="cert-award-who">
                          <strong>{u.name}</strong>
                          <small>{u.email}</small>
                          <small>{[u.matric_number, u.department].filter(Boolean).join(' · ') || 'No matric / department on file'}</small>
                        </span>
                        <span className="cert-award-badges">
                          {u.passed_levels.length
                            ? u.passed_levels.map((lvl) => (
                              <span key={lvl} className="cert-level-badge is-passed">L{lvl} ✓</span>
                            ))
                            : <span className="cert-level-badge">No passed levels</span>}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {selected && (
            <div className="cert-award-step">
              <div className="cert-award-step-head">
                <span className="cert-award-step-num" aria-hidden="true">2</span>
                <div>
                  <strong>Choose level &amp; award</strong>
                  <small>
                    {selected.name}
                    {selected.matric_number ? ` · ${selected.matric_number}` : ''}
                    {selected.department ? ` · ${selected.department}` : ''}
                  </small>
                </div>
              </div>

              <label className="cert-note-field">
                Study Hub level
                <select value={level}
                        onChange={(e) => {
                          setLevel(Number(e.target.value))
                          setConfirmOverride(false)
                          setNote('')
                          setError('')
                        }}>
                  {LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.level} value={opt.level}>
                      Level {opt.level} · {opt.name} — {selected.passed_levels.includes(opt.level) ? 'exam passed' : 'exam not passed'}
                    </option>
                  ))}
                </select>
              </label>

              {blocked === 'approved' && activeCert && (
                <p className="cert-award-blocked" role="status">
                  <i className="fas fa-circle-check" aria-hidden="true" />
                  <span>
                    <strong>Already awarded.</strong> {selected.name} holds approved certificate{' '}
                    {activeCert.number} for Level {level}. Revoke it in the review queue before awarding a new one.
                  </span>
                </p>
              )}
              {blocked === 'pending' && activeCert && (
                <p className="cert-award-blocked" role="status">
                  <i className="fas fa-hourglass-half" aria-hidden="true" />
                  <span>
                    <strong>Already awaiting sign-off.</strong> Certificate {activeCert.number} is in the review
                    queue for Level {level}. Both offices still need to approve it there.
                  </span>
                </p>
              )}
              {!blocked && willQueueExisting && activeCert && (
                <p className="cert-award-info" role="status">
                  <i className="fas fa-list-check" aria-hidden="true" />
                  <span>
                    Pending certificate <strong>{activeCert.number}</strong> already exists for this level but the
                    learner has not requested it. Awarding now adds it to the sign-off queue.
                  </span>
                </p>
              )}
              {!blocked && !activeCert && closedCert && (
                <p className="cert-award-info" role="status">
                  <i className="fas fa-rotate-right" aria-hidden="true" />
                  <span>
                    Previous certificate <strong>{closedCert.number}</strong> was {closedCert.status}. A new pending
                    certificate will be created for sign-off.
                  </span>
                </p>
              )}

              {needsOverride && !blocked && (
                <div className="cert-award-warning" role="note">
                  <i className="fas fa-triangle-exclamation" aria-hidden="true" />
                  <div>
                    <strong>{selected.name} has not passed the Level {level} exam.</strong>
                    <p>
                      You can still award this certificate manually, but you must confirm the override and record a
                      reason. Both offices will still need to sign off before it can be downloaded.
                    </p>
                    <label className="cert-award-check">
                      <input type="checkbox" checked={confirmOverride}
                             onChange={(e) => setConfirmOverride(e.target.checked)} />
                      <span>I confirm this manual award overrides the exam requirement.</span>
                    </label>
                  </div>
                </div>
              )}

              {!blocked && (
                <label className="cert-note-field">
                  {needsOverride
                    ? 'Reason for manual award (required)'
                    : 'Note for the audit log and signatories (optional)'}
                  <textarea rows={3} value={note} maxLength={1000}
                            placeholder={needsOverride
                              ? 'e.g. Transfer credit verified by the Islam Center'
                              : 'Optional context for the approvers…'}
                            onChange={(e) => setNote(e.target.value)} />
                </label>
              )}

              {error && <p className="exco-alert" role="alert">{error}</p>}

              {!blocked && (
                <div className="cert-award-actions">
                  <button type="button" className="exco-btn ghost" disabled={busy}
                          onClick={onClose}>Cancel</button>
                  <button type="submit" className="exco-btn primary" disabled={!canSubmit}>
                    <i className={`fas ${busy ? 'fa-spinner fa-spin' : 'fa-award'}`} aria-hidden="true" />
                    {busy
                      ? 'Awarding…'
                      : willQueueExisting
                        ? 'Add to sign-off queue'
                        : needsOverride
                          ? 'Override & award certificate'
                          : 'Award certificate'}
                  </button>
                </div>
              )}
            </div>
          )}

          {!selected && error && <p className="exco-alert" role="alert">{error}</p>}
        </form>
      </div>
    </div>
  )
}

export default function CertificateReview() {
  const profile = useExcoProfile()
  const [filters, setFilters] = useState<Filters>({ status: '', kind: '', level: '', q: '', requested: false })
  const [searchInput, setSearchInput] = useState('')
  const [rows, setRows] = useState<AdminCertificate[]>([])
  const [meta, setMeta] = useState<Pick<AdminCertificatesPayload, 'signatory_status' | 'roles' | 'can_manage' | 'can_design'> | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reviewId, setReviewId] = useState<number | null>(null)
  const [awardOpen, setAwardOpen] = useState(false)
  const [preview, setPreview] = useState<{ url: string; cert: AdminCertificate } | null>(null)
  const [busyId, setBusyId] = useState(0)

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    try {
      const payload = await apiAdminIslamCertificates({
        status: filters.status,
        kind: filters.kind,
        level: filters.level,
        q: filters.q,
        requested: filters.requested,
      })
      setRows(payload.results)
      setMeta({
        signatory_status: payload.signatory_status,
        roles: payload.roles || [],
        can_manage: payload.can_manage,
        can_design: payload.can_design,
      })
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [filters])

  useEffect(() => { void load() }, [load])

  // Debounced search.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setFilters((f) => (f.q === searchInput.trim() ? f : { ...f, q: searchInput.trim() }))
    }, 320)
    return () => window.clearTimeout(t)
  }, [searchInput])

  const activeFilterCount = useMemo(
    () => [filters.status, filters.kind, filters.level, filters.q, filters.requested ? '1' : ''].filter(Boolean).length,
    [filters],
  )

  function resetFilters() {
    setSearchInput('')
    setFilters({ status: '', kind: '', level: '', q: '', requested: false })
  }

  async function openPreview(cert: AdminCertificate) {
    setBusyId(cert.id)
    setError('')
    try {
      const url = await apiAdminCertificatePreview(cert.id)
      setPreview((cur) => {
        if (cur) URL.revokeObjectURL(cur.url)
        return { url, cert }
      })
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusyId(0)
    }
  }

  function closePreview() {
    setPreview((cur) => {
      if (cur) URL.revokeObjectURL(cur.url)
      return null
    })
  }

  async function download(cert: AdminCertificate) {
    setBusyId(cert.id)
    setError('')
    setNotice('')
    try {
      await apiAdminCertificateDownload(cert.id, `${cert.number}-certificate.pdf`)
      setNotice(`Downloaded ${cert.number}-certificate.pdf.`)
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusyId(0)
    }
  }

  function handleChanged(cert: AdminCertificate, message: string) {
    setRows((prev) => prev.map((r) => (r.id === cert.id ? cert : r)))
    setNotice(message)
    void load(true)
  }

  function handleAwarded(_cert: AdminCertificate, message: string) {
    setAwardOpen(false)
    setNotice(message)
    void load(true)
  }

  return (
    <>
      <div className="exco-section-head">
        <div>
          <h2>Certificate review</h2>
          <p>
            Learner requests need sign-off from both the Wakeel and the Secretary General
            before the certificate can be downloaded or printed.
          </p>
        </div>
        <div className="exco-head-actions">
          {meta?.can_manage && (
            <button type="button" className="exco-btn primary"
                    onClick={() => setAwardOpen(true)}>
              <i className="fas fa-award" aria-hidden="true" /> Award certificate
            </button>
          )}
          <button type="button" className="exco-btn ghost" disabled={refreshing}
                  onClick={() => void load(true)}>
            <i className={`fas fa-rotate${refreshing ? ' fa-spin' : ''}`} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      <SignatoryStrip status={meta?.signatory_status} />
      {meta && meta.roles.length > 0 && (
        <p className="cert-role-note">
          <i className="fas fa-user-shield" aria-hidden="true" /> You can sign as:{' '}
          {meta.roles.map((r) => roleTitle(r)).join(' & ')}
          {profile?.has_active_signature === false && (
            <> · <Link to="/profile#exco-signature" className="exco-inline-link">Add your signature in Profile</Link></>
          )}
        </p>
      )}

      <div className="exco-filter-bar">
        <label className="exco-search cert-search">
          <i className="fas fa-magnifying-glass" aria-hidden="true" />
          <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                 placeholder="Search number, learner, email or matric…"
                 aria-label="Search certificates" />
        </label>
        <select value={filters.status} aria-label="Filter by status"
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
          <option value="">All statuses</option>
          <option value="pending">Pending review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="revoked">Revoked</option>
        </select>
        <select value={filters.kind} aria-label="Filter by kind"
                onChange={(e) => setFilters((f) => ({ ...f, kind: e.target.value }))}>
          <option value="">All kinds</option>
          <option value="module">Module</option>
          <option value="path">Path</option>
          <option value="final">Final assessment</option>
        </select>
        <select value={filters.level} aria-label="Filter by level"
                onChange={(e) => setFilters((f) => ({ ...f, level: e.target.value }))}>
          <option value="">All levels</option>
          {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={String(n)}>Level {n}</option>)}
        </select>
        <label className="cert-requested-toggle">
          <input type="checkbox" checked={filters.requested}
                 onChange={(e) => setFilters((f) => ({ ...f, requested: e.target.checked }))} />
          Requested only
        </label>
        {activeFilterCount > 0 && (
          <button type="button" className="exco-btn ghost small" onClick={resetFilters}>Clear filters</button>
        )}
      </div>

      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}

      {loading ? <p className="exco-muted cert-loading">Loading certificates…</p> : (
        <div className="exco-table-wrap">
          <table className="exco-table cert-table">
            <thead>
              <tr>
                <th>Certificate</th>
                <th>Learner</th>
                <th>Award</th>
                <th>Score</th>
                <th>Status</th>
                <th>Sign-off</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.number}</strong>
                    <small>{c.kind_label} · {c.level_title || `Level ${c.level}`}</small>
                    <small className={c.requested ? 'cert-req-on' : 'cert-req-off'}>
                      {c.requested ? `Requested ${formatDate(c.requested_at)}` : 'Not requested yet'}
                    </small>
                  </td>
                  <td>
                    <strong>{c.user || c.owner.name}</strong>
                    <small>{c.email || c.owner.email}</small>
                    {c.matric_number && <small>{c.matric_number}</small>}
                  </td>
                  <td>{c.path || c.level_title || c.module || '—'}</td>
                  <td className="num">{c.score != null ? `${c.score}%` : '—'}</td>
                  <td><span className={`exco-status ${STATUS_CLASS[c.status] || ''}`}>{c.status}</span></td>
                  <td>
                    <span className="cert-approval-pair">
                      <MiniApproval state={c.approvals?.wakeel} label="Wakeel" />
                      <MiniApproval state={c.approvals?.secretary_general} label="SG" />
                    </span>
                    {c.ready_to_download && <small className="cert-ready-tag"><i className="fas fa-circle-check" aria-hidden="true" /> Ready to download</small>}
                  </td>
                  <td className="actions">
                    <button type="button" className="exco-btn ghost small"
                            onClick={() => setReviewId(c.id)}>
                      Review
                    </button>
                    <button type="button" className="exco-btn ghost small" disabled={busyId === c.id}
                            title="Preview certificate PDF" aria-label={`Preview ${c.number}`}
                            onClick={() => void openPreview(c)}>
                      <i className="fas fa-eye" aria-hidden="true" />
                    </button>
                    <button type="button" className="exco-btn ghost small"
                            disabled={!c.ready_to_download || busyId === c.id}
                            title={!c.ready_to_download ? 'Available once both offices approve' : 'Download PDF'}
                            aria-label={`Download ${c.number}`}
                            onClick={() => void download(c)}>
                      <i className="fas fa-download" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={7} className="exco-muted">
                    No certificates match these filters.
                    {activeFilterCount > 0 && (
                      <> <button type="button" className="exco-inline-link" onClick={resetFilters}>Clear filters</button></>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {reviewId != null && (
        <CertificateReviewModal
          certId={reviewId}
          fallbackRoles={meta?.roles || []}
          canManage={Boolean(meta?.can_manage)}
          currentEmail={profile?.email || ''}
          onClose={() => setReviewId(null)}
          onChanged={handleChanged}
          onPreview={(c) => { void openPreview(c) }}
          onDownload={(c) => { void download(c) }}
          downloadingId={busyId}
        />
      )}

      {awardOpen && meta?.can_manage && (
        <AwardCertificateModal
          onClose={() => setAwardOpen(false)}
          onAwarded={handleAwarded}
        />
      )}

      {preview && (
        <PdfPreviewModal
          title={`Certificate preview · ${preview.cert.number}`}
          filename={`${preview.cert.number}-certificate.pdf`}
          url={preview.url}
          onClose={closePreview}
          busy={busyId === preview.cert.id}
          onDownload={() => download(preview.cert)}
        />
      )}
    </>
  )
}
