import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  NotificationItem, apiMarkAllNotificationsRead, apiMarkNotificationRead,
  apiNotifications,
} from '../lib/api'
import { useAuth } from '../lib/auth'
import { cacheAge, readCache, userCacheKey, writeCache } from '../lib/cache'

const TYPE_ICON: Record<string, string> = {
  announcement: 'fas fa-bullhorn', event: 'far fa-calendar-alt', membership: 'fas fa-hand-holding-heart',
  tutor_app: 'fas fa-chalkboard-teacher', islamiyya: 'fas fa-book-open', lostfound: 'fas fa-search',
  qa: 'far fa-question-circle', gallery: 'far fa-image', task: 'fas fa-list-check',
  proposal: 'fas fa-landmark', vote: 'fas fa-vote-yea', nomination: 'fas fa-place-of-worship',
  oath: 'fas fa-handshake', handover: 'fas fa-graduation-cap', governance: 'fas fa-landmark',
  shop_order: 'fas fa-bag-shopping', booking: 'fas fa-ticket', free_claim: 'fas fa-gift',
  form_purchase: 'far fa-rectangle-list', equipment: 'fas fa-tools',
  cbt: 'fas fa-brain', resource: 'fas fa-folder-open', general: 'fas fa-circle-info',
}

function isInternal(link?: string): boolean {
  return Boolean(link && link.startsWith('/') && !link.startsWith('/accounts')
    && !link.startsWith('/admin') && !link.startsWith('/django'))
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

type BellPayload = { results: NotificationItem[]; unread_count: number }

export default function NotificationBell() {
  const { user } = useAuth()
  const cacheKey = userCacheKey(user?.email, 'notifications-bell')
  const cached = user ? readCache<BellPayload>(cacheKey) : null
  const [items, setItems] = useState<NotificationItem[]>(cached?.results ?? [])
  const [unread, setUnread] = useState(cached?.unread_count ?? 0)
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const navigate = useNavigate()

  /** Cached first: at most one network read per minute, even with polling. */
  const load = useCallback(async (force = false) => {
    if (!user) return
    if (!force) {
      const age = cacheAge(cacheKey)
      if (age !== null && age < 60_000) return
    }
    try {
      const d = await apiNotifications(8)
      writeCache(cacheKey, d)
      setItems(d.results)
      setUnread(d.unread_count)
    } catch { /* signed out or offline — bell stays quiet */ }
  }, [cacheKey, user])

  useEffect(() => {
    load()
    const t = setInterval(() => { if (!document.hidden) load() }, 60_000)
    return () => clearInterval(t)
  }, [load])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  async function markAll() {
    try {
      await apiMarkAllNotificationsRead()
      setUnread(0)
      setItems((xs) => {
        const next = xs.map((x) => ({ ...x, is_read: true }))
        writeCache(cacheKey, { results: next, unread_count: 0 })
        return next
      })
    } catch { /* noop */ }
  }

  async function markOne(id: number) {
    try {
      const r = await apiMarkNotificationRead(id)
      setUnread(r.unread)
      setItems((xs) => {
        const next = xs.map((x) => (x.id === id ? { ...x, is_read: true } : x))
        writeCache(cacheKey, { results: next, unread_count: r.unread })
        return next
      })
    } catch { /* noop */ }
  }

  return (
    <span className="menu-wrap topbar-menu-wrap" ref={wrapRef}>
      <button type="button" className="icon-btn topbar-icon" aria-label={unread ? `${unread} unread notifications` : 'Notifications'}
              aria-expanded={open} onClick={() => { setOpen((v) => !v); if (!open) load() }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && <span className="notif-badge">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="menu-pop notif-pop" role="menu">
          <div className="menu-pop-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button type="button" className="linklike" onClick={markAll}>Mark all read</button>
            )}
          </div>
          {items.length ? (
            <ul className="notif-list">
              {items.map((n) => (
                <li key={n.id} className={n.is_read ? '' : 'unread'}>
                  <button type="button" className="notif-item-btn" onClick={() => {
                    markOne(n.id)
                    setOpen(false)
                    if (isInternal(n.link)) navigate(n.link as string)
                    else if (n.link) window.location.href = n.link
                  }}>
                    <span className="notif-icon" aria-hidden="true"><i className={TYPE_ICON[n.notification_type] || 'fas fa-circle-info'} /></span>
                    <span className="notif-text">
                      <strong>{n.title}</strong>
                      {n.message && <span className="notif-msg">{n.message}</span>}
                      <span className="notif-time">{timeAgo(n.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="menu-pop-empty">No notifications yet. Announcements, results and reminders will appear here.</p>
          )}
          <Link to="/notifications" className="menu-pop-foot" onClick={() => setOpen(false)}>
            View all notifications
          </Link>
        </div>
      )}
    </span>
  )
}
