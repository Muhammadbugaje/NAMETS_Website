import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../lib/auth'
import { readCache, userCacheKey, writeCache } from '../lib/cache'
import {
  NotificationItem, apiMarkAllNotificationsRead, apiMarkNotificationRead, apiNotifications,
} from '../lib/api'

const TYPE_ICON: Record<string, string> = {
  announcement: 'fas fa-bullhorn', event: 'far fa-calendar-alt', membership: 'fas fa-hand-holding-heart',
  tutor_app: 'fas fa-chalkboard-teacher', islamiyya: 'fas fa-book-open', lostfound: 'fas fa-search',
  qa: 'far fa-question-circle', gallery: 'far fa-image', task: 'fas fa-list-check',
  message: 'fas fa-comments', direct_message: 'fas fa-comments', thread: 'fas fa-comments',
  proposal: 'fas fa-landmark', vote: 'fas fa-vote-yea', nomination: 'fas fa-place-of-worship',
  oath: 'fas fa-handshake', handover: 'fas fa-graduation-cap', governance: 'fas fa-landmark',
  memo: 'fas fa-envelope-open-text', shop_order: 'fas fa-bag-shopping', booking: 'fas fa-ticket',
  free_claim: 'fas fa-gift', form_purchase: 'far fa-rectangle-list', equipment: 'fas fa-tools',
  cbt: 'fas fa-brain', resource: 'fas fa-folder-open', general: 'fas fa-circle-info',
}

const TYPE_TONE: Record<string, string> = {
  announcement: 'gold', event: 'sky', membership: 'green', tutor_app: 'lilac',
  islamiyya: 'green', task: 'amber', message: 'sky', direct_message: 'sky', thread: 'sky',
  memo: 'lilac', governance: 'lilac', vote: 'lilac', proposal: 'lilac',
  cbt: 'amber', resource: 'green', lostfound: 'amber', qa: 'sky',
  shop_order: 'gold', booking: 'gold', free_claim: 'gold', form_purchase: 'gold',
  equipment: 'amber', nomination: 'green', oath: 'green', handover: 'lilac',
  gallery: 'sky', general: 'neutral',
}

const TYPE_LABEL: Record<string, string> = {
  announcement: 'Announcement', event: 'Event', membership: 'Membership',
  tutor_app: 'Tutor application', islamiyya: 'Islamiyya', lostfound: 'Lost & found',
  qa: 'Question', gallery: 'Gallery', task: 'Work Desk', message: 'Message',
  direct_message: 'Message', thread: 'Message', memo: 'Memo', proposal: 'Proposal',
  vote: 'Vote', nomination: 'Nomination', oath: 'Oath', handover: 'Handover',
  governance: 'Governance', shop_order: 'Shop order', booking: 'Booking',
  free_claim: 'Free claim', form_purchase: 'Form purchase', equipment: 'Equipment',
  cbt: 'CBT', resource: 'Resource', general: 'General',
}

function typeLabel(type: string): string {
  if (TYPE_LABEL[type]) return TYPE_LABEL[type]
  return type.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'General'
}

function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return days === 1 ? '1d ago' : `${days}d ago`
}

function dayLabel(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Earlier'
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const t = d.getTime()
  if (t >= startOfToday) return 'Today'
  if (t >= startOfToday - 86400000) return 'Yesterday'
  if (t >= startOfToday - 6 * 86400000) return 'This week'
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' })
}

function isInternal(link?: string): boolean {
  return Boolean(link && link.startsWith('/') && !link.startsWith('/accounts')
    && !link.startsWith('/admin') && !link.startsWith('/django'))
}

type NotifPayload = { results: NotificationItem[]; unread_count: number }
type FilterMode = 'all' | 'unread'

export default function Notifications() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const cacheKey = userCacheKey(user?.email, 'notifications-page')
  const cached = user ? readCache<NotifPayload>(cacheKey) : null
  const [items, setItems] = useState<NotificationItem[]>(cached?.results ?? [])
  const [unread, setUnread] = useState(cached?.unread_count ?? 0)
  const [loading, setLoading] = useState(!cached)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<FilterMode>('all')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [marking, setMarking] = useState(false)

  const remember = useCallback((next: NotificationItem[], nextUnread: number) => {
    setItems(next)
    setUnread(nextUnread)
    if (user?.email) {
      writeCache(userCacheKey(user.email, 'notifications-page'), { results: next, unread_count: nextUnread })
    }
  }, [user?.email])

  const load = useCallback(async (manual = false) => {
    if (!user?.email) return
    if (manual) setRefreshing(true)
    try {
      const d = await apiNotifications(100)
      remember(d.results, d.unread_count)
      setError('')
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [user?.email, remember])

  useEffect(() => { if (ready && user) void load() }, [ready, user, load])
  useEffect(() => { if (ready && !user) navigate('/login') }, [ready, user, navigate])

  // Refresh when the tab regains focus so unread counts stay trustworthy.
  useEffect(() => {
    if (!ready || !user) return
    const onFocus = () => { if (!document.hidden) void load() }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [ready, user, load])

  async function markAll() {
    if (marking) return
    setMarking(true)
    try {
      await apiMarkAllNotificationsRead()
      remember(items.map((x) => ({ ...x, is_read: true })), 0)
    } catch (e) {
      setError(String(e))
    } finally {
      setMarking(false)
    }
  }

  async function openItem(n: NotificationItem) {
    if (!n.is_read) {
      try {
        await apiMarkNotificationRead(n.id)
        remember(items.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)), Math.max(0, unread - 1))
      } catch { /* navigate anyway */ }
    }
    if (isInternal(n.link)) navigate(n.link as string)
    else if (n.link) window.location.href = n.link
  }

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>()
    items.forEach((item) => {
      counts.set(item.notification_type || 'general', (counts.get(item.notification_type || 'general') || 0) + 1)
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [items])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      if (mode === 'unread' && item.is_read) return false
      if (typeFilter && (item.notification_type || 'general') !== typeFilter) return false
      if (!q) return true
      return `${item.title} ${item.message || ''} ${typeLabel(item.notification_type || 'general')}`
        .toLowerCase().includes(q)
    })
  }, [items, mode, search, typeFilter])

  const grouped = useMemo(() => {
    const groups: { label: string; items: NotificationItem[] }[] = []
    filtered.forEach((item) => {
      const label = dayLabel(item.created_at)
      const last = groups[groups.length - 1]
      if (last && last.label === label) last.items.push(item)
      else groups.push({ label, items: [item] })
    })
    return groups
  }, [filtered])

  const unreadInList = items.filter((x) => !x.is_read).length
  const hasFilter = mode === 'unread' || Boolean(typeFilter) || Boolean(search.trim())

  return (
    <DashboardShell title="Notifications">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Inbox · Notifications</span>
          <h1>Notifications</h1>
          <p>
            Announcements, task updates, messages, results and approvals — everything addressed
            to you in one inbox.
          </p>
        </div>
        <div className="exco-head-actions">
          <button type="button" className="exco-btn ghost small" disabled={refreshing}
                  onClick={() => void load(true)}>
            <i className={`fas fa-rotate${refreshing ? ' fa-spin' : ''}`} aria-hidden="true" /> Refresh
          </button>
          {unread > 0 && (
            <button type="button" className="exco-btn primary small" disabled={marking}
                    onClick={() => void markAll()}>
              <i className="fas fa-check-double" aria-hidden="true" />
              {marking ? 'Marking…' : 'Mark all read'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="exco-alert" role="alert">
          {error}{' '}
          <button type="button" className="exco-inline-link" onClick={() => void load(true)}>
            Try again
          </button>
        </p>
      )}

      <div className="notif-inbox-summary">
        <span className="notif-summary-chip">
          <i className="fas fa-inbox" aria-hidden="true" /> {items.length} total
        </span>
        <span className={`notif-summary-chip${unread > 0 ? ' alert' : ''}`}>
          <i className="fas fa-circle-dot" aria-hidden="true" /> {unread} unread
        </span>
        {unreadInList !== unread && (
          <span className="exco-muted small">Unread across all pages: {unread}</span>
        )}
      </div>

      <section className="exco-panel notif-toolbar" aria-label="Filter notifications">
        <div className="notif-toolbar-top">
          <div className="exco-tabs" role="tablist" aria-label="Read state">
            <button type="button" role="tab" aria-selected={mode === 'all'}
                    className={`exco-tab${mode === 'all' ? ' active' : ''}`}
                    onClick={() => setMode('all')}>
              All <b className="notif-tab-count">{items.length}</b>
            </button>
            <button type="button" role="tab" aria-selected={mode === 'unread'}
                    className={`exco-tab${mode === 'unread' ? ' active' : ''}`}
                    onClick={() => setMode('unread')}>
              Unread <b className="notif-tab-count">{unread}</b>
            </button>
          </div>
          <div className="notif-search task-search">
            <i className="fas fa-magnifying-glass" aria-hidden="true" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
                   placeholder="Search notifications"
                   aria-label="Search notifications" />
            {search && (
              <button type="button" className="msg-search-clear" aria-label="Clear search"
                      onClick={() => setSearch('')}>
                <i className="fas fa-xmark" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {typeCounts.length > 0 && (
          <div className="notif-type-chips" role="group" aria-label="Filter by type">
            <button type="button" className={`exco-chip-btn${typeFilter === '' ? ' active' : ''}`}
                    onClick={() => setTypeFilter('')}>
              All types
            </button>
            {typeCounts.map(([type, count]) => (
              <button key={type} type="button"
                      className={`exco-chip-btn${typeFilter === type ? ' active' : ''}`}
                      onClick={() => setTypeFilter(typeFilter === type ? '' : type)}>
                <i className={TYPE_ICON[type] || 'fas fa-circle-info'} aria-hidden="true" />{' '}
                {typeLabel(type)} <b className="notif-type-count">{count}</b>
              </button>
            ))}
          </div>
        )}
      </section>

      {loading && !items.length ? (
        <div className="notif-skeleton-list" aria-busy="true" aria-label="Loading notifications">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="notif-skeleton-row">
              <span className="skeleton skeleton-circle" />
              <span className="notif-skeleton-lines">
                <span className="skeleton skeleton-line w40" />
                <span className="skeleton skeleton-line w90" />
                <span className="skeleton skeleton-line w25" />
              </span>
            </div>
          ))}
        </div>
      ) : !items.length ? (
        <EmptyState icon="🔔" title="No notifications yet"
                    message="Announcements, results, task updates and messages will appear here as soon as they happen." />
      ) : !filtered.length ? (
        <EmptyState icon="🔍" title="Nothing matches these filters"
                    message={mode === 'unread'
                      ? 'You have read everything in this view — switch to All to see older items.'
                      : 'Try another search or clear the type filter.'}>
          <button type="button" className="exco-btn ghost small"
                  onClick={() => { setMode('all'); setSearch(''); setTypeFilter('') }}>
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <div className="notif-groups">
          {grouped.map((group) => (
            <section key={group.label} className="notif-group" aria-label={group.label}>
              <h2 className="notif-group-title">{group.label}</h2>
              <ul className="notif-card-list">
                {group.items.map((n) => {
                  const type = n.notification_type || 'general'
                  const tone = TYPE_TONE[type] || 'neutral'
                  return (
                    <li key={n.id} className={n.is_read ? '' : 'unread'}>
                      <button type="button" className="notif-row" onClick={() => void openItem(n)}>
                        <span className={`notif-row-icon tone-${tone}`} aria-hidden="true">
                          <i className={TYPE_ICON[type] || 'fas fa-circle-info'} />
                        </span>
                        <span className="notif-row-body">
                          <span className="notif-row-top">
                            <strong>{n.title}</strong>
                            <span className="notif-row-type">{typeLabel(type)}</span>
                          </span>
                          {n.message && <span className="notif-row-msg">{n.message}</span>}
                          <span className="notif-row-time">{timeAgo(n.created_at)}</span>
                        </span>
                        {!n.is_read && <span className="notif-dot" aria-label="Unread" />}
                        <i className="fas fa-chevron-right notif-chevron" aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <p className="notif-page-foot">
        {hasFilter && filtered.length > 0 && (
          <span>Showing {filtered.length} of {items.length} notifications · </span>
        )}
        Looking for something specific? <Link to="/exco">Open the Exco overview</Link>{' '}
        or <Link to="/messages">check your messages</Link>.
      </p>
    </DashboardShell>
  )
}
