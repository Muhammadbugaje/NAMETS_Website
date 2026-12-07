import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  NotificationItem, apiMarkAllNotificationsRead, apiMarkNotificationRead,
  apiNotifications,
} from '../lib/api'

const TYPE_ICON: Record<string, string> = {
  announcement: '📢', event: '📅', membership: '🙋', tutor_app: '👨‍🏫',
  islamiyya: '📖', lostfound: '🔍', qa: '❓', gallery: '🖼️', task: '✅',
  proposal: '🗳️', vote: '🗳️', nomination: '🕌', oath: '🤝', handover: '🎓',
  governance: '🏛️', shop_order: '🛍️', booking: '🎟️', free_claim: '🎁',
  form_purchase: '📄', equipment: '🔧', cbt: '🧠', resource: '📚', general: 'ℹ️',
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

export default function NotificationBell() {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLSpanElement>(null)

  const load = useCallback(async () => {
    try {
      const d = await apiNotifications(8)
      setItems(d.results)
      setUnread(d.unread_count)
    } catch { /* signed out or offline — bell stays quiet */ }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(() => { if (!document.hidden) load() }, 30000)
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
      setItems((xs) => xs.map((x) => ({ ...x, is_read: true })))
    } catch { /* noop */ }
  }

  async function markOne(id: number) {
    try {
      const r = await apiMarkNotificationRead(id)
      setUnread(r.unread)
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, is_read: true } : x)))
    } catch { /* noop */ }
  }

  return (
    <span className="menu-wrap" ref={wrapRef}>
      <button type="button" className="icon-btn" aria-label={unread ? `${unread} unread notifications` : 'Notifications'}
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
                  <button type="button" className="notif-item-btn" onClick={() => markOne(n.id)}>
                    <span className="notif-icon" aria-hidden="true">{TYPE_ICON[n.notification_type] || 'ℹ️'}</span>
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
          <Link to="/dashboard" className="menu-pop-foot" onClick={() => setOpen(false)}>
            View all on your dashboard →
          </Link>
        </div>
      )}
    </span>
  )
}
