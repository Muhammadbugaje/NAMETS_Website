import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DashboardShell from '../../components/DashboardShell'
import { apiErrorMessage } from '../../lib/api'
import { formatDateTime } from '../../lib/files'
import {
  Memo, MemoBox, MemoCounts, MemoSignatories,
  apiMemoArchive, apiMemos, apiMemoMeta,
} from '../../lib/memos'
import {
  MemoApprovalMini, MemoKindBadge, MemoPriorityBadge, MemoStatus,
} from './memoUi'

const BOXES: { key: MemoBox; label: string; icon: string }[] = [
  { key: 'inbox', label: 'Inbox', icon: 'fa-inbox' },
  { key: 'approvals', label: 'Approvals', icon: 'fa-stamp' },
  { key: 'sent', label: 'Sent', icon: 'fa-paper-plane' },
  { key: 'all', label: 'All memos', icon: 'fa-folder-open' },
]

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'awaiting', label: 'Awaiting approval' },
  { value: 'published', label: 'Published' },
  { value: 'returned', label: 'Returned for revision' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
]

export default function MemoListPage() {
  const [searchParams] = useSearchParams()
  const initialBox = searchParams.get('box')
  const [box, setBox] = useState<MemoBox>(
    initialBox === 'approvals' || initialBox === 'sent' || initialBox === 'all' ? initialBox : 'inbox',
  )
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState(() => searchParams.get('status') || '')
  const [archived, setArchived] = useState(false)
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<Memo[]>([])
  const [counts, setCounts] = useState<MemoCounts | null>(null)
  const [signatories, setSignatories] = useState<MemoSignatories | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [busyId, setBusyId] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    try {
      const payload = await apiMemos({
        box,
        kind,
        status,
        q,
        archived: box === 'inbox' ? archived : undefined,
      })
      setRows(payload.results)
      setCounts(payload.counts)
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [box, kind, status, q, archived])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    let alive = true
    apiMemoMeta()
      .then((payload) => {
        if (!alive) return
        setSignatories(payload.signatories)
        setCounts((cur) => cur ?? payload.counts)
      })
      .catch(() => { /* counts still arrive with the list */ })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  function chooseBox(next: MemoBox) {
    setBox(next)
    setStatus('')
    if (next !== 'inbox') setArchived(false)
  }

  function clearFilters() {
    setKind('')
    setStatus('')
    setSearch('')
    setQ('')
    setArchived(false)
  }

  const activeFilters = useMemo(
    () => [kind, status, q, archived && box === 'inbox' ? '1' : ''].filter(Boolean).length,
    [kind, status, q, archived, box],
  )

  async function toggleArchive(memo: Memo, next: boolean) {
    setBusyId(memo.id)
    setError('')
    setNotice('')
    try {
      const res = await apiMemoArchive(memo.id, next)
      setNotice(next
        ? `Archived ${res.memo.reference}. Find it under Archived in your inbox.`
        : `Moved ${res.memo.reference} back to your inbox.`)
      await load(true)
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusyId(0)
    }
  }

  const emptyMessage = box === 'inbox'
    ? archived
      ? 'No archived memos. Memos you archive are kept here.'
      : 'Your inbox is clear. Published memos addressed to you will appear here.'
    : box === 'approvals'
      ? 'Nothing is waiting for your sign-off right now.'
      : box === 'sent'
        ? 'You have not written any memos yet. Start a draft to request approval or publish.'
        : 'No memos match the current filters.'

  return (
    <DashboardShell title="Memos">
      <div className="exco-page-head memo-page-head">
        <div>
          <span className="exco-eyebrow">Exco · Memo desk</span>
          <h1>Internal &amp; external memos</h1>
          <p>
            Draft, route and issue official correspondence. Internal memos are signed by the
            Secretary General (or the Wakeel when the Secretary General is the sender); external
            memos require both the Wakeel and the Secretary General.
          </p>
        </div>
        <div className="exco-head-actions">
          <button type="button" className="exco-btn ghost" disabled={refreshing}
                  onClick={() => void load(true)}>
            <i className={`fas fa-rotate${refreshing ? ' fa-spin' : ''}`} aria-hidden="true" />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <Link to="/memos/new" className="exco-btn primary">
            <i className="fas fa-pen-to-square" aria-hidden="true" /> New memo
          </Link>
        </div>
      </div>

      <div className="memo-stats" aria-label="Memo summary">
        <button type="button" className={`memo-stat${box === 'inbox' && !archived ? ' active' : ''}`}
                onClick={() => chooseBox('inbox')}>
          <span className="memo-stat-icon"><i className="fas fa-inbox" aria-hidden="true" /></span>
          <span>
            <small>Inbox unread</small>
            <strong>{counts ? counts.inbox_unread : '—'}</strong>
            <em>{counts ? `${counts.inbox_total} delivered` : 'Published to you'}</em>
          </span>
        </button>
        <button type="button" className={`memo-stat${box === 'approvals' ? ' active' : ''}`}
                onClick={() => chooseBox('approvals')}>
          <span className="memo-stat-icon"><i className="fas fa-stamp" aria-hidden="true" /></span>
          <span>
            <small>Awaiting sign-off</small>
            <strong>{counts ? counts.approvals_pending : '—'}</strong>
            <em>Needs your office signature</em>
          </span>
        </button>
        <button type="button" className={`memo-stat${box === 'sent' ? ' active' : ''}`}
                onClick={() => chooseBox('sent')}>
          <span className="memo-stat-icon"><i className="fas fa-pen-nib" aria-hidden="true" /></span>
          <span>
            <small>Drafts &amp; returned</small>
            <strong>{counts ? counts.drafts : '—'}</strong>
            <em>Waiting for you to finish</em>
          </span>
        </button>
      </div>

      <div className="exco-tabs memo-box-tabs" role="tablist" aria-label="Memo boxes">
        {BOXES.map((item) => {
          const badge = item.key === 'inbox'
            ? counts?.inbox_unread
            : item.key === 'approvals'
              ? counts?.approvals_pending
              : item.key === 'sent'
                ? counts?.drafts
                : undefined
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={box === item.key}
              className={`exco-tab${box === item.key ? ' active' : ''}`}
              onClick={() => chooseBox(item.key)}
            >
              <i className={`fas ${item.icon}`} aria-hidden="true" /> {item.label}
              {Boolean(badge) && <span className="memo-tab-badge">{badge}</span>}
            </button>
          )
        })}
      </div>

      <div className="memo-filter-bar">
        <label className="exco-search memo-search">
          <i className="fas fa-magnifying-glass" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, subject or text…"
            aria-label="Search memos"
          />
        </label>
        <select value={kind} aria-label="Filter by memo kind" onChange={(e) => setKind(e.target.value)}>
          <option value="">All kinds</option>
          <option value="internal">Internal</option>
          <option value="external">External</option>
        </select>
        <select value={status} aria-label="Filter by status" onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {box === 'inbox' && (
          <label className="memo-check">
            <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
            Archived
          </label>
        )}
        {activeFilters > 0 && (
          <button type="button" className="exco-btn ghost small" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {box === 'approvals' && signatories && (
        <div className="memo-signatory-strip" aria-label="Signatory readiness">
          {(['wakeel', 'secretary_general'] as const).map((role) => {
            const s = signatories[role]
            if (!s) return null
            const ok = Boolean(s.has_holder && s.has_signature)
            return (
              <div key={role} className={`memo-sig-item${ok ? ' is-ok' : ' is-warn'}`}>
                <i className={`fas ${ok ? 'fa-signature' : 'fa-triangle-exclamation'}`} aria-hidden="true" />
                <span>
                  <strong>{s.title}</strong>
                  <small>
                    {!s.has_holder
                      ? 'No active office holder assigned'
                      : !s.has_signature
                        ? 'No active signature — external memo approval will be blocked until one is added in Profile'
                        : s.holders.map((h) => h.name).join(', ')}
                  </small>
                </span>
              </div>
            )
          })}
        </div>
      )}

      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && (
        <div className="exco-alert" role="alert">
          {error}{' '}
          <button type="button" className="exco-inline-link" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="memo-loading"><span className="memo-spinner" aria-hidden="true" /> Loading memos…</div>
      ) : rows.length === 0 ? (
        <div className="memo-empty">
          <span className="memo-empty-icon" aria-hidden="true">
            <i className={`fas ${box === 'approvals' ? 'fa-stamp' : box === 'sent' ? 'fa-paper-plane' : 'fa-inbox'}`} />
          </span>
          <div>
            <strong>{emptyMessage}</strong>
            <p>
              {activeFilters > 0
                ? 'Try widening your search or clearing the filters.'
                : box === 'sent'
                  ? 'Internal and external memos follow the same approval workflow once submitted.'
                  : box === 'approvals'
                    ? 'When a colleague submits a memo that needs your office, it appears here and in notifications.'
                    : 'Memos are private to their recipients and signatories.'}
            </p>
            <div className="memo-empty-actions">
              {activeFilters > 0 && (
                <button type="button" className="exco-btn ghost small" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
              {box === 'sent' && activeFilters === 0 && (
                <Link to="/memos/new" className="exco-btn primary small">
                  <i className="fas fa-pen-to-square" aria-hidden="true" /> Write a memo
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className={`memo-list${loading ? ' is-refreshing' : ''}`} aria-busy={loading}>
          {rows.map((memo) => {
            const unread = box === 'inbox' && Boolean(
              memo.recipient_state && !memo.recipient_state.read_at && !memo.recipient_state.is_archived,
            )
            return (
              <article key={memo.id} className={`memo-row${unread ? ' is-unread' : ''}`}>
                <div className="memo-row-main">
                  <div className="memo-row-top">
                    {unread && <span className="memo-unread-dot" title="Unread" aria-label="Unread" />}
                    <Link to={`/memos/${memo.id}`} className="memo-row-subject">{memo.subject}</Link>
                    <MemoPriorityBadge memo={memo} />
                    <MemoStatus memo={memo} />
                  </div>
                  <p className="memo-row-preview">{memo.body_preview}</p>
                  <div className="memo-row-meta">
                    <MemoKindBadge memo={memo} />
                    <span><i className="fas fa-user" aria-hidden="true" /> {memo.sender.name}</span>
                    <span><i className="fas fa-users" aria-hidden="true" /> {memo.audience_label}</span>
                    <span><i className="fas fa-hashtag" aria-hidden="true" /> {memo.reference}</span>
                    {memo.attachments.length > 0 && (
                      <span><i className="fas fa-paperclip" aria-hidden="true" /> {memo.attachments.length}</span>
                    )}
                    {memo.requires_acknowledgment && memo.is_recipient && memo.recipient_state &&
                      !memo.recipient_state.acknowledged_at && memo.status === 'published' && (
                        <span className="memo-meta-need">Acknowledgement needed</span>
                      )}
                    {memo.recipient_state?.is_archived && box !== 'inbox' && (
                      <span className="memo-meta-arch">Archived</span>
                    )}
                    <time dateTime={memo.published_at || memo.created_at || undefined}>
                      {formatDateTime(memo.published_at || memo.updated_at || memo.created_at)}
                    </time>
                  </div>
                  {memo.status === 'awaiting' && (
                    <div className="memo-row-approvals">
                      {memo.required_roles.map((role) => (
                        <MemoApprovalMini key={role} role={role} state={memo.approval_status?.[role]} />
                      ))}
                      {memo.can_approve && <span className="memo-needs-you">Needs your sign-off</span>}
                    </div>
                  )}
                </div>
                <div className="memo-row-actions">
                  <Link to={`/memos/${memo.id}`} className="exco-btn primary small">
                    Open
                  </Link>
                  {memo.can_edit && (
                    <Link to={`/memos/${memo.id}/edit`} className="exco-btn ghost small">
                      <i className="fas fa-pen" aria-hidden="true" /> Edit
                    </Link>
                  )}
                  {box === 'inbox' && memo.is_recipient && memo.recipient_state && (
                    <button
                      type="button"
                      className="exco-btn ghost small"
                      disabled={busyId === memo.id}
                      onClick={() => void toggleArchive(memo, !memo.recipient_state?.is_archived)}
                    >
                      <i className="fas fa-box-archive" aria-hidden="true" />
                      {memo.recipient_state.is_archived ? 'Unarchive' : 'Archive'}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <p className="memo-footnote">
        <i className="fas fa-lock" aria-hidden="true" /> Memos are visible only to their sender,
        recipients, required signatories and Exco administrators. Exported documents carry a
        status watermark until the memo is published.
      </p>
    </DashboardShell>
  )
}
