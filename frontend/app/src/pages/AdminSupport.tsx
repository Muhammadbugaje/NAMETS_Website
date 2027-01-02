import { useEffect, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import {
  ApiRequestError, SupportAdminPayload, SupportRequestItem,
  apiAdminSupport, apiAdminSupportNotify, apiAdminSupportReset,
  apiAdminSupportUpdate, apiAdminSupportVerify, apiErrorMessage,
} from '../lib/api'

function isForbidden(err: unknown): boolean {
  if (err instanceof ApiRequestError) return err.status === 403
  return /\b403\b|forbidden/i.test(String(err))
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

const STATUS_TONE: Record<string, string> = {
  open: 'open',
  in_review: 'review',
  resolved: 'resolved',
  closed: 'closed',
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span className="support-status-badge" data-status={STATUS_TONE[status] || 'open'}>
      <i className="fas fa-circle" aria-hidden="true" /> {label}
    </span>
  )
}

export default function AdminSupport() {
  const [status, setStatus] = useState('')
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [data, setData] = useState<SupportAdminPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [denied, setDenied] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [tick, setTick] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)

  const [statusDraft, setStatusDraft] = useState('open')
  const [notesDraft, setNotesDraft] = useState('')
  const [quickNote, setQuickNote] = useState('')
  const [notifySubject, setNotifySubject] = useState('')
  const [notifyMessage, setNotifyMessage] = useState('')

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 300)
    return () => window.clearTimeout(t)
  }, [query])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    apiAdminSupport(status, debounced)
      .then((r) => {
        if (!alive) return
        setDenied(false)
        setData(r)
        setSelectedId((prev) => (
          prev && r.results.some((item) => item.id === prev) ? prev : (r.results[0]?.id ?? null)
        ))
      })
      .catch((e) => {
        if (!alive) return
        if (isForbidden(e)) setDenied(true)
        else setError(apiErrorMessage(e))
      })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [status, debounced, tick])

  const results = data?.results ?? []
  const selected = results.find((r) => r.id === selectedId) ?? results[0] ?? null
  const counts = data?.counts ?? {}
  const choices = data?.status_choices ?? [
    { value: 'open', label: 'Open' },
    { value: 'in_review', label: 'In review' },
    { value: 'resolved', label: 'Resolved' },
    { value: 'closed', label: 'Closed' },
  ]

  useEffect(() => {
    if (!selected) return
    setStatusDraft(selected.status)
    setNotesDraft(selected.admin_notes || '')
    setQuickNote('')
    setNotifySubject('')
    setNotifyMessage('')
    setActionError('')
  }, [selected?.id, selected?.updated_at])

  function applyUpdated(updated: SupportRequestItem) {
    setData((prev) => {
      if (!prev) return prev
      const exists = prev.results.some((r) => r.id === updated.id)
      const nextResults = exists
        ? prev.results.map((r) => (r.id === updated.id ? updated : r))
        : [updated, ...prev.results]
      return { ...prev, results: nextResults }
    })
    setSelectedId(updated.id)
  }

  function clearFeedback() {
    setActionError('')
    setNotice('')
  }

  async function saveRequest() {
    if (!selected || busy) return
    clearFeedback()
    setBusy('save')
    try {
      const r = await apiAdminSupportUpdate(selected.id, {
        status: statusDraft,
        admin_notes: notesDraft,
      })
      applyUpdated(r.request)
      setNotice(`Saved ${r.request.ticket}.`)
      setTick((t) => t + 1)
    } catch (e) {
      setActionError(apiErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  async function addNote() {
    if (!selected || busy) return
    const note = quickNote.trim()
    if (!note) {
      setActionError('Type a note before adding it.')
      return
    }
    clearFeedback()
    setBusy('note')
    try {
      const r = await apiAdminSupportUpdate(selected.id, { append_note: note })
      applyUpdated(r.request)
      setQuickNote('')
      setNotice(`Note added to ${r.request.ticket}.`)
    } catch (e) {
      setActionError(apiErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  async function sendUpdate() {
    if (!selected || busy) return
    clearFeedback()
    setBusy('notify')
    try {
      const r = await apiAdminSupportNotify(selected.id, {
        subject: notifySubject.trim(),
        message: notifyMessage.trim(),
      })
      applyUpdated(r.request)
      setNotifySubject('')
      setNotifyMessage('')
      setNotice(`Notification email sent to ${r.request.email}.`)
      setTick((t) => t + 1)
    } catch (e) {
      setActionError(apiErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  async function resetPassword() {
    if (!selected || busy) return
    if (!selected.matched_user) {
      setActionError('No NAMETS account matches this email, so a reset email cannot be sent.')
      return
    }
    if (!window.confirm(`Send a password reset email to ${selected.email}?`)) return
    clearFeedback()
    setBusy('reset')
    try {
      const r = await apiAdminSupportReset(selected.id)
      applyUpdated(r.request)
      setNotice(r.detail)
      setTick((t) => t + 1)
    } catch (e) {
      setActionError(apiErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  async function verifyEmail() {
    if (!selected || busy) return
    if (!selected.matched_user) {
      setActionError('No NAMETS account matches this email, so it cannot be verified.')
      return
    }
    if (!window.confirm(`Mark ${selected.email} as verified and send a confirmation email?`)) return
    clearFeedback()
    setBusy('verify')
    try {
      const r = await apiAdminSupportVerify(selected.id)
      applyUpdated(r.request)
      setNotice(r.detail)
      setTick((t) => t + 1)
    } catch (e) {
      setActionError(apiErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const stats = [
    { key: '', label: 'All requests', value: counts.all ?? 0, icon: 'fas fa-inbox' },
    { key: 'open', label: 'Open', value: counts.open ?? 0, icon: 'fas fa-envelope-open-text' },
    { key: 'in_review', label: 'In review', value: counts.in_review ?? 0, icon: 'fas fa-chart-line' },
    { key: 'resolved', label: 'Resolved', value: counts.resolved ?? 0, icon: 'fas fa-circle-check' },
    { key: 'closed', label: 'Closed', value: counts.closed ?? 0, icon: 'fas fa-box-archive' },
  ]

  return (
    <DashboardShell title="ICT Support">
      <div className="support-admin">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">ICT · Support desk</span>
          <h1>Support &amp; complaints</h1>
          <p>
            Review requests submitted from the support page. Update their status, email the
            requester, reset a password or verify an account once you have confirmed who they are.
          </p>
        </div>
        <div className="exco-head-actions">
          <span className="exco-chip"><i className="fas fa-inbox" aria-hidden="true" /> {counts.all ?? 0} total</span>
          <span className="exco-chip accent"><i className="fas fa-circle-dot" aria-hidden="true" /> {counts.open ?? 0} open</span>
          <a className="exco-btn small ghost" href="/app/support" target="_blank" rel="noreferrer">
            <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /> Support form
          </a>
        </div>
      </div>

      <div className="exco-page-body">
        {denied ? (
          <div className="exco-panel support-admin-denied">
            <span className="support-admin-denied-icon" aria-hidden="true"><i className="fas fa-lock" /></span>
            <h2>ICT support access is restricted</h2>
            <p>
              This queue is only available to ICT officers, administrators and staff with support
              permissions. If you believe you should have access, ask an administrator to grant
              you the ICT office.
            </p>
          </div>
        ) : (
          <>
            {error && <p className="exco-alert" role="alert">{error}</p>}

            <div className="support-admin-stats">
              {stats.map((s) => (
                <button
                  key={s.key || 'all'}
                  type="button"
                  className={`support-admin-stat${status === s.key ? ' is-active' : ''}`}
                  aria-pressed={status === s.key}
                  onClick={() => setStatus(s.key)}
                >
                  <span className="support-admin-stat-icon" aria-hidden="true"><i className={s.icon} /></span>
                  <span>
                    <small>{s.label}</small>
                    <strong>{s.value}</strong>
                  </span>
                </button>
              ))}
            </div>

            <div className="support-admin-toolbar">
              <div className="exco-chip-row" role="tablist" aria-label="Filter by status">
                <button
                  type="button"
                  role="tab"
                  aria-selected={status === ''}
                  className={`exco-chip-btn${status === '' ? ' active' : ''}`}
                  onClick={() => setStatus('')}
                >
                  All <b>{counts.all ?? 0}</b>
                </button>
                {choices.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    role="tab"
                    aria-selected={status === c.value}
                    className={`exco-chip-btn${status === c.value ? ' active' : ''}`}
                    onClick={() => setStatus(c.value)}
                  >
                    {c.label} <b>{counts[c.value] ?? 0}</b>
                  </button>
                ))}
              </div>
              <div className="support-admin-search">
                <i className="fas fa-search" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search support requests"
                  placeholder="Search email, name, matric, subject or notes…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button
                  type="button"
                  className="exco-btn small ghost"
                  onClick={() => setTick((t) => t + 1)}
                  disabled={loading}
                  aria-label="Refresh support requests"
                >
                  <i className={`fas fa-rotate${loading ? ' fa-spin' : ''}`} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="support-admin-grid">
              <aside className="exco-panel support-admin-queue" aria-label="Support requests">
                <header className="exco-panel-head">
                  <div>
                    <h2>Queue</h2>
                    <p>{loading ? 'Refreshing…' : `${results.length} request${results.length === 1 ? '' : 's'} shown`}</p>
                  </div>
                </header>
                {loading && !data ? (
                  <p className="exco-muted">Loading support requests…</p>
                ) : !results.length ? (
                  <div className="support-admin-empty">
                    <span aria-hidden="true"><i className="fas fa-inbox" /></span>
                    <strong>No requests found</strong>
                    <p>
                      {debounced || status
                        ? 'Try a different filter or search phrase.'
                        : 'When members submit the support form, their tickets will appear here.'}
                    </p>
                  </div>
                ) : (
                  <ul className="support-admin-list">
                    {results.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className={`support-admin-item${selected?.id === item.id ? ' is-active' : ''}`}
                          onClick={() => { setSelectedId(item.id); clearFeedback() }}
                          aria-current={selected?.id === item.id ? 'true' : undefined}
                        >
                          <div className="support-admin-item-top">
                            <span className="support-admin-ticket">{item.ticket}</span>
                            <StatusBadge status={item.status} label={item.status_label} />
                          </div>
                          <strong>{item.full_name || item.email}</strong>
                          <span className="support-admin-item-email">{item.email}</span>
                          <span className="support-admin-item-sub">
                            {item.subject || item.category_label}
                          </span>
                          <span className="support-admin-item-meta">
                            <span><i className="fas fa-tag" aria-hidden="true" /> {item.category_label}</span>
                            <span><i className="far fa-clock" aria-hidden="true" /> {fmtDate(item.created_at)}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </aside>

              <section className="exco-panel support-admin-detail" aria-label="Request details">
                {!selected ? (
                  <div className="support-admin-empty">
                    <span aria-hidden="true"><i className="fas fa-hand-pointer" /></span>
                    <strong>Select a request</strong>
                    <p>Choose a ticket from the queue to see its details and take action.</p>
                  </div>
                ) : (
                  <>
                    <header className="support-admin-detail-head">
                      <div>
                        <span className="support-admin-ticket">{selected.ticket}</span>
                        <h2>{selected.subject || selected.category_label}</h2>
                        <p>
                          Submitted {fmtDate(selected.created_at)} · {selected.category_label}
                          {selected.handled_by ? ` · Handled by ${selected.handled_by}` : ''}
                        </p>
                      </div>
                      <StatusBadge status={selected.status} label={selected.status_label} />
                    </header>

                    {notice && <p className="exco-notice" role="status">{notice}</p>}
                    {actionError && <p className="exco-alert" role="alert">{actionError}</p>}

                    <div className="support-admin-people">
                      <div className="support-admin-person">
                        <span className="support-admin-person-label">Requester</span>
                        <strong>{selected.full_name || 'Name not provided'}</strong>
                        <a href={`mailto:${selected.email}`}>{selected.email}</a>
                        <span className="support-admin-person-row">
                          <i className="fas fa-id-card" aria-hidden="true" />
                          {selected.identifier || 'No identification detail supplied'}
                        </span>
                      </div>
                      <div className="support-admin-person">
                        <span className="support-admin-person-label">Matched NAMETS account</span>
                        {selected.matched_user ? (
                          <>
                            <strong>{selected.matched_user.full_name || selected.matched_user.email}</strong>
                            <span>{selected.matched_user.email}</span>
                            <span className="support-admin-person-badges">
                              <span className={`exco-status ${selected.matched_user.email_verified ? 'on' : 'wait'}`}>
                                {selected.matched_user.email_verified ? 'Email verified' : 'Email unverified'}
                              </span>
                              <span className={`exco-status ${selected.matched_user.is_active ? 'on' : 'off'}`}>
                                {selected.matched_user.is_active ? 'Active' : 'Suspended'}
                              </span>
                            </span>
                          </>
                        ) : (
                          <>
                            <strong>No account found</strong>
                            <span>No NAMETS member is registered with this email.</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="support-admin-message">
                      <span className="support-admin-person-label">Request details</span>
                      <p>{selected.details || 'No description was provided.'}</p>
                    </div>

                    <div className="support-admin-section">
                      <h3><i className="fas fa-pen-to-square" aria-hidden="true" /> Review &amp; notes</h3>
                      <div className="support-admin-form-grid">
                        <label>
                          Status
                          <select value={statusDraft} onChange={(e) => setStatusDraft(e.target.value)}>
                            {choices.map((c) => (
                              <option key={c.value} value={c.value}>{c.label}</option>
                            ))}
                          </select>
                        </label>
                        <label className="support-admin-wide">
                          Internal notes
                          <textarea
                            rows={3}
                            value={notesDraft}
                            placeholder="Record what you verified and what you changed."
                            onChange={(e) => setNotesDraft(e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="support-admin-inline">
                        <input
                          type="text"
                          placeholder="Append a timestamped note…" aria-label="Append a timestamped note"
                          value={quickNote}
                          onChange={(e) => setQuickNote(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addNote() } }}
                        />
                        <button type="button" className="exco-btn small ghost" disabled={busy !== null} onClick={() => void addNote()}>
                          <i className="fas fa-plus" aria-hidden="true" /> Add note
                        </button>
                        <button type="button" className="exco-btn small primary" disabled={busy !== null} onClick={() => void saveRequest()}>
                          <i className={busy === 'save' ? 'fas fa-spinner fa-spin' : 'fas fa-check'} aria-hidden="true" />
                          {busy === 'save' ? 'Saving…' : 'Save changes'}
                        </button>
                      </div>
                      {notesDraft && (
                        <pre className="support-admin-notes">{notesDraft}</pre>
                      )}
                    </div>

                    <div className="support-admin-section">
                      <h3><i className="fas fa-envelope-open-text" aria-hidden="true" /> Email the requester</h3>
                      <div className="support-admin-form-grid">
                        <label className="support-admin-wide">
                          Subject
                          <input
                            type="text"
                            maxLength={200}
                            placeholder={`Update on your NAMETS support request (${selected.ticket})`}
                            value={notifySubject}
                            onChange={(e) => setNotifySubject(e.target.value)}
                          />
                        </label>
                        <label className="support-admin-wide">
                          Message
                          <textarea
                            rows={3}
                            maxLength={4000}
                            placeholder="Tell the requester what you found or what they should do next."
                            value={notifyMessage}
                            onChange={(e) => setNotifyMessage(e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="support-admin-inline">
                        <button type="button" className="exco-btn small primary" disabled={busy !== null} onClick={() => void sendUpdate()}>
                          <i className={busy === 'notify' ? 'fas fa-spinner fa-spin' : 'fas fa-paper-plane'} aria-hidden="true" />
                          {busy === 'notify' ? 'Sending…' : 'Send email'}
                        </button>
                        <span className="exco-muted small">Last notified: {fmtDate(selected.notified_at)}</span>
                      </div>
                    </div>

                    <div className="support-admin-section">
                      <h3><i className="fas fa-wrench" aria-hidden="true" /> Account actions</h3>
                      <div className="support-admin-actions">
                        <div className="support-admin-action-card">
                          <span className="support-admin-action-icon" aria-hidden="true"><i className="fas fa-key" /></span>
                          <div>
                            <strong>Send password reset email</strong>
                            <p>Emails {selected.email} a secure link to choose a new password.</p>
                          </div>
                          <button
                            type="button"
                            className="exco-btn small ghost"
                            disabled={busy !== null || !selected.matched_user}
                            onClick={() => void resetPassword()}
                          >
                            {busy === 'reset' ? 'Sending…' : 'Send reset link'}
                          </button>
                        </div>
                        <div className="support-admin-action-card">
                          <span className="support-admin-action-icon" aria-hidden="true"><i className="fas fa-envelope-open-text" /></span>
                          <div>
                            <strong>Verify email &amp; notify</strong>
                            <p>Marks the account as verified, resolves this ticket and sends confirmation.</p>
                          </div>
                          <button
                            type="button"
                            className="exco-btn small ghost"
                            disabled={busy !== null || !selected.matched_user}
                            onClick={() => void verifyEmail()}
                          >
                            {busy === 'verify' ? 'Working…' : 'Verify email'}
                          </button>
                        </div>
                      </div>
                      {!selected.matched_user && (
                        <p className="exco-muted small">
                          Account actions are unavailable because no NAMETS account matches {selected.email}.
                        </p>
                      )}
                    </div>

                    <footer className="support-admin-detail-foot">
                      <span>Last updated {fmtDate(selected.updated_at)}</span>
                      {selected.resolved_at && <span>Resolved {fmtDate(selected.resolved_at)}</span>}
                    </footer>
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </div>
      </div>
    </DashboardShell>
  )
}
