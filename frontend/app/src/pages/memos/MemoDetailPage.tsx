import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import DashboardShell from '../../components/DashboardShell'
import MemoAttachments from '../../components/MemoAttachments'
import PdfPreviewModal from '../../components/PdfPreviewModal'
import { ApiRequestError, apiErrorMessage } from '../../lib/api'
import { formatDateTime } from '../../lib/files'
import {
  Memo, MemoDecision, apiMemoAction, apiMemoArchive, apiMemoDecide,
  apiMemoExport, apiMemoGet, apiMemoPreviewUrl,
} from '../../lib/memos'
import {
  MemoApprovalMini, MemoKindBadge, MemoPriorityBadge, MemoStatus,
  decisionLabel, latestApproval, roleLabel,
} from './memoUi'

interface Feedback {
  tone: 'error' | 'notice'
  text: string
  code?: string
}

function initials(name?: string): string {
  return (name || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}

export default function MemoDetailPage() {
  const params = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const id = params.id && /^\d+$/.test(params.id) ? Number(params.id) : 0

  const [memo, setMemo] = useState<Memo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(
    () => ((location.state as { notice?: string } | null)?.notice) || '',
  )
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [busy, setBusy] = useState('')

  // Decision form state.
  const [role, setRole] = useState('')
  const [note, setNote] = useState('')
  const [decision, setDecision] = useState<MemoDecision>('approved')

  const [previewUrl, setPreviewUrl] = useState('')
  const markedReadRef = useRef<number | null>(null)

  const applyMemo = useCallback((next: Memo) => {
    setMemo(next)
  }, [])

  const load = useCallback(async (silent = false) => {
    if (!id) {
      setError('Memo not found.')
      setLoading(false)
      return
    }
    if (!silent) setLoading(true)
    try {
      const res = await apiMemoGet(id)
      setMemo(res.memo)
      setError('')
    } catch (e) {
      if (!silent) setError(apiErrorMessage(e))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [id])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (!memo) return
    setRole((cur) => {
      if (cur && memo.pending_roles_for_me.includes(cur)) return cur
      return memo.pending_roles_for_me[0] || ''
    })
  }, [memo])

  // Mark the memo as read the first time an addressed recipient opens it.
  useEffect(() => {
    if (!memo || !memo.is_recipient || !memo.recipient_state) return
    if (memo.recipient_state.read_at) return
    if (markedReadRef.current === memo.id) return
    markedReadRef.current = memo.id
    apiMemoAction(memo.id, 'read')
      .then((res) => setMemo(res.memo))
      .catch(() => { /* read receipts are best-effort */ })
  }, [memo])

  useEffect(() => () => {
    setPreviewUrl((cur) => {
      if (cur) URL.revokeObjectURL(cur)
      return ''
    })
  }, [])

  const returnedBy = useMemo(() => memo ? latestApproval(memo, 'returned') : undefined, [memo])
  const rejectedBy = useMemo(() => memo ? latestApproval(memo, 'rejected') : undefined, [memo])

  async function run(
    key: string,
    fn: () => Promise<{ memo: Memo }>,
    message: string,
  ) {
    if (busy) return
    setBusy(key)
    setFeedback(null)
    setNotice('')
    try {
      const res = await fn()
      applyMemo(res.memo)
      setFeedback({ tone: 'notice', text: message })
    } catch (e) {
      setFeedback({
        tone: 'error',
        text: apiErrorMessage(e),
        code: e instanceof ApiRequestError ? e.code : undefined,
      })
    } finally {
      setBusy('')
    }
  }

  function submitForApproval() {
    if (!memo) return
    const resubmit = memo.status === 'returned'
    void run(
      'submit',
      () => apiMemoAction(memo.id, 'submit'),
      resubmit
        ? 'Memo resubmitted. A fresh approval round has started and the signatories were notified.'
        : 'Memo submitted for approval. Required signatories were notified.',
    )
  }

  function publish() {
    if (!memo) return
    void run('publish', () => apiMemoAction(memo.id, 'publish'), 'Memo published and delivered.')
  }

  function cancel() {
    if (!memo) return
    if (!window.confirm(`Cancel ${memo.reference}? Cancelled memos can no longer be edited or published.`)) return
    const wasDraft = memo.status === 'draft'
    void run(
      'cancel',
      () => apiMemoAction(memo.id, 'cancel'),
      wasDraft ? 'Draft cancelled.' : 'Memo cancelled.',
    )
  }

  function acknowledge() {
    if (!memo) return
    void run(
      'acknowledge',
      () => apiMemoAction(memo.id, 'acknowledge'),
      'Receipt acknowledged. The sender can now see your confirmation.',
    )
  }

  function toggleArchive(next: boolean) {
    if (!memo) return
    void run(
      next ? 'archive' : 'unarchive',
      () => apiMemoArchive(memo.id, next),
      next ? 'Memo archived. You can find it under Archived in your inbox.' : 'Memo moved back to your inbox.',
    )
  }

  async function requestDecision(kind: MemoDecision) {
    if (!memo || busy) return
    if (kind === 'approved' && memo.required_roles.length > 1 && !role) {
      setFeedback({ tone: 'error', text: 'Choose which office you are signing as.', code: 'role_required' })
      return
    }
    if (kind === 'rejected' && !window.confirm(`Reject ${memo.reference}? Rejection is final.`)) return
    if (kind === 'returned' && !note.trim() && !window.confirm('Return this memo for revision without a note?')) return
    setDecision(kind)
    await run(
      `decide-${kind}`,
      () => apiMemoDecide(memo.id, { decision: kind, role: role || undefined, note: note.trim() }),
      kind === 'approved'
        ? `Approved as ${roleLabel(role)}.${memo.kind === 'external' && memo.required_roles.length > 1 ? ' Awaiting the other signatory.' : ''}`
        : kind === 'returned'
          ? 'Memo returned to the sender for revision.'
          : 'Memo rejected.',
    )
    if (kind !== 'rejected') setNote('')
  }

  async function openPreview() {
    if (!memo || busy) return
    setBusy('preview')
    setFeedback(null)
    try {
      const url = await apiMemoPreviewUrl(memo.id)
      setPreviewUrl((cur) => {
        if (cur) URL.revokeObjectURL(cur)
        return url
      })
    } catch (e) {
      setFeedback({ tone: 'error', text: apiErrorMessage(e) })
    } finally {
      setBusy('')
    }
  }

  function closePreview() {
    setPreviewUrl((cur) => {
      if (cur) URL.revokeObjectURL(cur)
      return ''
    })
  }

  async function exportMemo(format: 'pdf' | 'docx') {
    if (!memo || busy) return
    setBusy(`export-${format}`)
    setFeedback(null)
    try {
      await apiMemoExport(memo.id, format, memo.reference)
      setFeedback({ tone: 'notice', text: `Downloaded ${memo.reference}.${format}.` })
    } catch (e) {
      setFeedback({ tone: 'error', text: apiErrorMessage(e) })
    } finally {
      setBusy('')
    }
  }

  if (!id) {
    return (
      <DashboardShell title="Memos">
        <div className="exco-alert" role="alert">
          Memo not found. <Link to="/memos" className="exco-inline-link">Back to memos</Link>
        </div>
      </DashboardShell>
    )
  }

  if (loading && !memo) {
    return (
      <DashboardShell title="Memos">
        <div className="memo-loading"><span className="memo-spinner" aria-hidden="true" /> Loading memo…</div>
      </DashboardShell>
    )
  }

  if (!memo) {
    return (
      <DashboardShell title="Memos">
        <div className="exco-alert" role="alert">
          {error || 'This memo could not be loaded.'}{' '}
          <Link to="/memos" className="exco-inline-link">Back to memos</Link>
        </div>
      </DashboardShell>
    )
  }

  const status = memo.status
  const canDecide = memo.can_approve && status === 'awaiting' && memo.pending_roles_for_me.length > 0
  const heldRole = role && memo.approval_holders?.[role]
  const roleHasSignature = heldRole ? heldRole.has_signature : true
  const isExternal = memo.kind === 'external'
  const allApproved = memo.required_roles.length > 0 && memo.required_roles.every(
    (r) => memo.approval_status?.[r]?.decision === 'approved',
  )
  const externalList = memo.kind === 'external' ? (memo.external_recipients || []) : []
  const internalList = memo.internal_recipients?.length
    ? memo.internal_recipients
    : memo.target_users
  const showSignaturePrompt = feedback?.code === 'signature_required'

  return (
    <DashboardShell title="Memos">
      <div className="exco-page-head memo-page-head">
        <div>
          <span className="exco-eyebrow">
            Memo desk · {memo.reference} · revision {memo.revision || 1}
          </span>
          <h1>{memo.subject}</h1>
          <div className="memo-head-badges">
            <MemoKindBadge memo={memo} />
            <MemoStatus memo={memo} />
            <MemoPriorityBadge memo={memo} />
            {memo.requires_acknowledgment && (
              <span className="memo-chip"><i className="fas fa-check-double" aria-hidden="true" /> Acknowledgement required</span>
            )}
          </div>
        </div>
        <div className="exco-head-actions">
          <Link to="/memos" className="exco-btn ghost">
            <i className="fas fa-arrow-left" aria-hidden="true" /> All memos
          </Link>
          {memo.can_edit && (
            <Link to={`/memos/${memo.id}/edit`} className="exco-btn ghost">
              <i className="fas fa-pen" aria-hidden="true" /> Edit
            </Link>
          )}
          {memo.can_submit && (
            <button type="button" className="exco-btn primary" disabled={Boolean(busy)}
                    onClick={submitForApproval}>
              <i className="fas fa-paper-plane" aria-hidden="true" />
              {busy === 'submit'
                ? 'Submitting…'
                : status === 'returned' ? 'Resubmit for approval' : 'Submit for approval'}
            </button>
          )}
        </div>
      </div>

      {showSignaturePrompt && (
        <div className="memo-callout is-warn" role="alert">
          <div className="memo-callout-title">
            <i className="fas fa-triangle-exclamation" aria-hidden="true" />
            <strong>External memo sign-off needs your active signature</strong>
          </div>
          <p className="memo-callout-hint">
            Add or accept a signature in your Profile, then approve the memo as {roleLabel(role)}.
          </p>
          <Link to="/profile#exco-signature" className="exco-btn primary small">
            <i className="fas fa-signature" aria-hidden="true" /> Manage signature in Profile
          </Link>
        </div>
      )}

      {status === 'returned' && (
        <div className="memo-callout is-warn" role="status">
          <div className="memo-callout-title">
            <i className="fas fa-rotate-left" aria-hidden="true" />
            <strong>
              Returned for revision by {returnedBy?.role_title || roleLabel(returnedBy?.role || '')}
              {returnedBy?.approver_name ? ` (${returnedBy.approver_name})` : ''}
              {returnedBy?.decided_at ? ` · ${formatDateTime(returnedBy.decided_at)}` : ''}
            </strong>
          </div>
          {returnedBy?.note
            ? <blockquote className="memo-callout-quote">“{returnedBy.note}”</blockquote>
            : <p className="memo-callout-hint">No note was attached to the return.</p>}
          {memo.can_edit && (
            <p className="memo-callout-hint">
              Revise the memo, then resubmit to start a fresh approval round (revision {(memo.revision || 0) + 1}).
            </p>
          )}
        </div>
      )}

      {status === 'rejected' && (
        <div className="memo-callout is-danger" role="status">
          <div className="memo-callout-title">
            <i className="fas fa-circle-xmark" aria-hidden="true" />
            <strong>
              Rejected by {rejectedBy?.role_title || roleLabel(rejectedBy?.role || '')}
              {rejectedBy?.approver_name ? ` (${rejectedBy.approver_name})` : ''}
              {rejectedBy?.decided_at ? ` · ${formatDateTime(rejectedBy.decided_at)}` : ''}
            </strong>
          </div>
          {rejectedBy?.note && <blockquote className="memo-callout-quote">“{rejectedBy.note}”</blockquote>}
        </div>
      )}

      {status === 'cancelled' && (
        <div className="memo-callout" role="status">
          <div className="memo-callout-title">
            <i className="fas fa-ban" aria-hidden="true" />
            <strong>This memo was cancelled{memo.cancelled_at ? ` on ${formatDateTime(memo.cancelled_at)}` : ''}.</strong>
          </div>
        </div>
      )}

      {status === 'published' && (
        <div className="memo-callout is-ok" role="status">
          <div className="memo-callout-title">
            <i className="fas fa-circle-check" aria-hidden="true" />
            <strong>
              Published{memo.published_at ? ` on ${formatDateTime(memo.published_at)}` : ''}
              {memo.revision > 1 ? ` · revision ${memo.revision}` : ''}
            </strong>
          </div>
          <p className="memo-callout-hint">
            The issued wording, signatures and recipients are frozen on the published memo.
          </p>
        </div>
      )}

      {feedback && (
        feedback.tone === 'error' ? (
          <div className="exco-alert" role="alert">
            {feedback.text}
            {feedback.code === 'signature_required' && (
              <> <Link to="/profile#exco-signature" className="exco-inline-link">Add your signature in Profile</Link></>
            )}
          </div>
        ) : (
          <p className="exco-notice" role="status">{feedback.text}</p>
        )
      )}

      <div className="memo-detail-layout">
        <div className="memo-detail-main">
          <section className="exco-panel memo-doc">
            <header className="memo-doc-head">
              <div className="memo-sender">
                <span className="exco-avatar" aria-hidden="true">{initials(memo.sender.name)}</span>
                <span>
                  <strong>{memo.sender.name}</strong>
                  <small>
                    {memo.sender.title || 'Sender'}
                    {memo.sender.email ? ` · ${memo.sender.email}` : ''}
                  </small>
                </span>
              </div>
              <dl className="memo-doc-meta">
                <div><dt>Reference</dt><dd>{memo.reference}</dd></div>
                <div><dt>Created</dt><dd>{formatDateTime(memo.created_at)}</dd></div>
                {memo.submitted_at && <div><dt>Submitted</dt><dd>{formatDateTime(memo.submitted_at)}</dd></div>}
                {memo.published_at && <div><dt>Published</dt><dd>{formatDateTime(memo.published_at)}</dd></div>}
                <div><dt>Audience</dt><dd>{memo.audience_label}</dd></div>
              </dl>
            </header>

            <h2 className="memo-doc-subject">{memo.subject}</h2>
            <div className="memo-doc-body">
              {(memo.body || '').split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para.split('\n').map((line, j) => (
                  <span key={j}>{line}{j < para.split('\n').length - 1 && <br />}</span>
                ))}</p>
              ))}
            </div>

            <MemoAttachments memo={memo} onChanged={(next) => setMemo(next)} disabled={Boolean(busy)} />
          </section>

          {memo.approvals.length > 0 && (
            <section className="exco-panel memo-history">
              <div className="exco-panel-head">
                <div>
                  <h3>Approval trail</h3>
                  <p>Every sign-off, return and rejection is kept on the record.</p>
                </div>
              </div>
              <ol className="memo-trail">
                {[...memo.approvals]
                  .sort((a, b) => String(a.decided_at || '').localeCompare(String(b.decided_at || '')))
                  .map((row) => (
                    <li key={row.id} className={`memo-trail-item is-${row.decision}`}>
                      <span className="memo-trail-dot" aria-hidden="true">
                        <i className={`fas ${
                          row.decision === 'approved' ? 'fa-check'
                            : row.decision === 'returned' ? 'fa-rotate-left' : 'fa-xmark'
                        }`} />
                      </span>
                      <div>
                        <strong>
                          {row.role_title || roleLabel(row.role)} · {decisionLabel(row.decision)}
                          {row.round > 1 ? ` (round ${row.round})` : ''}
                        </strong>
                        <small>
                          {row.approver_name || 'Office holder'}
                          {row.decided_at ? ` · ${formatDateTime(row.decided_at)}` : ''}
                          {row.has_signature ? ' · signature embedded' : ''}
                        </small>
                        {row.note && <blockquote className="memo-callout-quote">“{row.note}”</blockquote>}
                      </div>
                    </li>
                  ))}
              </ol>
            </section>
          )}
        </div>

        <aside className="memo-detail-side">
          <section className="exco-panel memo-side-card">
            <div className="exco-panel-head">
              <div>
                <h3>Sign-off progress</h3>
                <p>{isExternal ? 'External memos require both offices.' : 'Internal memo routing.'}</p>
              </div>
            </div>
            <div className="memo-approval-cards">
              {memo.required_roles.map((r) => {
                const state = memo.approval_status?.[r]
                const holders = memo.approval_holders?.[r]
                const dec = state?.decision || null
                const pendingMine = memo.pending_roles_for_me.includes(r)
                return (
                  <div key={r} className={`memo-approval-card${
                    dec === 'approved' ? ' is-approved'
                      : dec === 'rejected' ? ' is-declined'
                        : dec === 'returned' ? ' is-returned' : ''
                  }${pendingMine ? ' is-mine' : ''}`}>
                    <div className="memo-approval-card-top">
                      <strong>{state?.title || holders?.title || roleLabel(r)}</strong>
                      <MemoApprovalMini role={r} state={state} />
                    </div>
                    {state?.decided_at ? (
                      <p className="memo-approval-line">
                        {state.approver_name || 'Office holder'}
                        {state.approver_title ? ` · ${state.approver_title}` : ''}
                        {' · '}{formatDateTime(state.decided_at)}
                        {state.has_signature && (
                          <span className="memo-sig-ok"><i className="fas fa-signature" aria-hidden="true" /> signature embedded</span>
                        )}
                      </p>
                    ) : (
                      <p className="memo-approval-line">
                        {holders?.holders.length
                          ? holders.holders.map((h) => `${h.name}${h.has_signature ? ' ✓' : ' (no signature)'}`).join(', ')
                          : 'No active office holder assigned'}
                      </p>
                    )}
                    {state?.note && <blockquote className="memo-callout-quote">“{state.note}”</blockquote>}
                    {pendingMine && <span className="memo-needs-you">Awaiting your decision</span>}
                  </div>
                )
              })}
              {memo.required_roles.length === 0 && (
                <p className="memo-muted">Routing is determined once the memo is saved.</p>
              )}
            </div>

            {canDecide && (
              <div className="memo-decision-box">
                <h4><i className="fas fa-gavel" aria-hidden="true" /> Your decision</h4>
                {memo.pending_roles_for_me.length > 1 && (
                  <label>Signing as
                    <select value={role} aria-label="Office you are signing as"
                            onChange={(e) => setRole(e.target.value)}>
                      {memo.pending_roles_for_me.map((r) => (
                        <option key={r} value={r}>{roleLabel(r)}</option>
                      ))}
                    </select>
                  </label>
                )}
                {memo.pending_roles_for_me.length === 1 && (
                  <p className="memo-signing-as">
                    Signing as <strong>{roleLabel(memo.pending_roles_for_me[0])}</strong>
                  </p>
                )}
                {isExternal && !roleHasSignature && (
                  <p className="memo-sig-warning">
                    <i className="fas fa-triangle-exclamation" aria-hidden="true" /> No active signature for
                    {' '}{roleLabel(role)}. <Link to="/profile#exco-signature" className="exco-inline-link">Add it in Profile</Link> before approving.
                  </p>
                )}
                <label>Note {decision === 'approved' ? '(optional)' : '(shared with the sender)'}
                  <textarea
                    rows={3}
                    value={note}
                    maxLength={2000}
                    placeholder={decision === 'returned'
                      ? 'Explain what needs revising…'
                      : 'Add context for this decision…'}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                <div className="memo-decision-buttons">
                  <button type="button" className="exco-btn primary"
                          disabled={Boolean(busy) || (isExternal && !roleHasSignature)}
                          onClick={() => void requestDecision('approved')}>
                    <i className="fas fa-signature" aria-hidden="true" />
                    {busy === 'decide-approved' ? 'Approving…' : 'Approve'}
                  </button>
                  <button type="button" className="exco-btn ghost"
                          disabled={Boolean(busy)}
                          onClick={() => void requestDecision('returned')}>
                    {busy === 'decide-returned' ? 'Returning…' : 'Return for revision'}
                  </button>
                  <button type="button" className="exco-btn ghost danger"
                          disabled={Boolean(busy)}
                          onClick={() => void requestDecision('rejected')}>
                    {busy === 'decide-rejected' ? 'Rejecting…' : 'Reject'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {(memo.can_publish || memo.can_cancel || memo.can_acknowledge || memo.is_recipient) && (
            <section className="exco-panel memo-side-card">
              <div className="exco-panel-head">
                <div><h3>Actions</h3></div>
              </div>
              <div className="memo-action-stack">
                {memo.can_acknowledge && (
                  <button type="button" className="exco-btn primary" disabled={Boolean(busy)}
                          onClick={acknowledge}>
                    <i className="fas fa-check-double" aria-hidden="true" />
                    {busy === 'acknowledge' ? 'Acknowledging…' : 'Acknowledge receipt'}
                  </button>
                )}
                {memo.recipient_state?.acknowledged_at && (
                  <p className="memo-action-note">
                    <i className="fas fa-circle-check" aria-hidden="true" /> Acknowledged{' '}
                    {formatDateTime(memo.recipient_state.acknowledged_at)}
                  </p>
                )}
                {memo.can_publish && !allApproved && (
                  <p className="memo-action-note">
                    <i className="fas fa-hourglass-half" aria-hidden="true" /> Publishing unlocks once all
                    required sign-offs are in.
                  </p>
                )}
                {memo.can_publish && allApproved && (
                  <button type="button" className="exco-btn primary" disabled={Boolean(busy)}
                          onClick={publish}>
                    <i className="fas fa-bullhorn" aria-hidden="true" />
                    {busy === 'publish' ? 'Publishing…' : 'Publish & deliver'}
                  </button>
                )}
                {memo.is_recipient && memo.recipient_state && (
                  <button type="button" className="exco-btn ghost" disabled={Boolean(busy)}
                          onClick={() => toggleArchive(!memo.recipient_state?.is_archived)}>
                    <i className="fas fa-box-archive" aria-hidden="true" />
                    {busy === 'archive' || busy === 'unarchive'
                      ? 'Updating…'
                      : memo.recipient_state.is_archived ? 'Move back to inbox' : 'Archive memo'}
                  </button>
                )}
                {memo.can_cancel && (
                  <button type="button" className="exco-btn ghost danger" disabled={Boolean(busy)}
                          onClick={cancel}>
                    <i className="fas fa-ban" aria-hidden="true" />
                    {busy === 'cancel' ? 'Cancelling…' : status === 'draft' ? 'Discard draft' : 'Cancel memo'}
                  </button>
                )}
              </div>
            </section>
          )}

          {memo.can_export && (
            <section className="exco-panel memo-side-card">
              <div className="exco-panel-head">
                <div>
                  <h3>Official document</h3>
                  <p>
                    {status === 'published'
                      ? 'Issued wording and signatures.'
                      : 'Draft exports carry a status watermark.'}
                  </p>
                </div>
              </div>
              <div className="memo-export-actions">
                <button type="button" className="exco-btn ghost" disabled={Boolean(busy)}
                        onClick={() => void openPreview()}>
                  <i className="fas fa-eye" aria-hidden="true" />
                  {busy === 'preview' ? 'Preparing…' : 'Preview PDF'}
                </button>
                <button type="button" className="exco-btn ghost" disabled={Boolean(busy)}
                        onClick={() => void exportMemo('pdf')}>
                  <i className="fas fa-file-pdf" aria-hidden="true" />
                  {busy === 'export-pdf' ? 'Downloading…' : 'Download PDF'}
                </button>
                <button type="button" className="exco-btn ghost" disabled={Boolean(busy)}
                        onClick={() => void exportMemo('docx')}>
                  <i className="fas fa-file-word" aria-hidden="true" />
                  {busy === 'export-docx' ? 'Downloading…' : 'Download DOCX'}
                </button>
              </div>
            </section>
          )}

          <section className="exco-panel memo-side-card">
            <div className="exco-panel-head">
              <div><h3>Delivery</h3></div>
            </div>
            <dl className="memo-delivery-kv">
              <div><dt>Kind</dt><dd>{memo.kind_label}</dd></div>
              <div><dt>Priority</dt><dd>{memo.priority_label}</dd></div>
              <div><dt>Audience</dt><dd>{memo.audience_label}</dd></div>
              {!isExternal && (
                <>
                  <div><dt>Recipients</dt><dd>{memo.recipient_count}</dd></div>
                  <div><dt>Read</dt><dd>{memo.read_count} / {memo.recipient_count}</dd></div>
                  {memo.requires_acknowledgment && (
                    <div><dt>Acknowledged</dt><dd>{memo.acknowledged_count} / {memo.recipient_count}</dd></div>
                  )}
                </>
              )}
              {memo.resubmitted_count > 0 && (
                <div><dt>Resubmitted</dt><dd>{memo.resubmitted_count} time{memo.resubmitted_count === 1 ? '' : 's'}</dd></div>
              )}
              <div><dt>Last update</dt><dd>{formatDateTime(memo.updated_at)}</dd></div>
            </dl>

            {isExternal ? (
              <div className="memo-people-block">
                <h4>External recipients</h4>
                {externalList.length === 0 ? (
                  <p className="memo-muted">No external recipients recorded.</p>
                ) : (
                  <ul className="memo-people-list is-static">
                    {externalList.map((r, i) => (
                      <li key={i} className="memo-person">
                        <span className="memo-person-avatar" aria-hidden="true">
                          <i className="fas fa-building-columns" />
                        </span>
                        <span>
                          <strong>{r.organisation || 'Organisation'}</strong>
                          <small>{[r.name, r.email, r.address].filter(Boolean).join(' · ') || 'No contact details'}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="memo-people-block">
                <h4>Recipients</h4>
                {memo.visibility === 'all_exco' ? (
                  <p className="memo-muted">Delivered to every active Exco member.</p>
                ) : internalList.length === 0 ? (
                  <p className="memo-muted">No recipients selected yet.</p>
                ) : (
                  <ul className="memo-people-list is-static">
                    {internalList.map((u) => (
                      <li key={u.id} className="memo-person">
                        <span className="memo-person-avatar" aria-hidden="true">{initials(u.name)}</span>
                        <span>
                          <strong>{u.name}</strong>
                          <small>{[u.email, u.title].filter(Boolean).join(' · ')}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <button type="button" className="exco-btn ghost small memo-refresh-btn" disabled={Boolean(busy)}
                  onClick={() => void load(true)}>
            <i className="fas fa-rotate" aria-hidden="true" /> Refresh this memo
          </button>
        </aside>
      </div>

      {previewUrl && (
        <PdfPreviewModal
          title={`Memo preview · ${memo.reference}`}
          filename={`${memo.reference}.pdf`}
          url={previewUrl}
          onClose={closePreview}
          busy={busy === 'export-pdf'}
          onDownload={() => exportMemo('pdf')}
        />
      )}
    </DashboardShell>
  )
}
