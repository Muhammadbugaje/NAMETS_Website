import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../lib/auth'
import {
  NotificationItem, apiMarkAllNotificationsRead, apiMarkNotificationRead, apiNotifications,
} from '../lib/api'

const TYPE_ICON: Record<string, string> = {
  announcement: 'fas fa-bullhorn', event: 'far fa-calendar-alt', membership: 'fas fa-hand-holding-heart',
  tutor_app: 'fas fa-chalkboard-teacher', islamiyya: 'fas fa-book-open', lostfound: 'fas fa-magnifying-glass',
  qa: 'far fa-circle-question', gallery: 'far fa-image', task: 'fas fa-list-check',
  proposal: 'fas fa-landmark', vote: 'fas fa-check-to-slot', nomination: 'fas fa-mosque',
  oath: 'fas fa-handshake', handover: 'fas fa-graduation-cap', governance: 'fas fa-landmark',
  shop_order: 'fas fa-bag-shopping', booking: 'fas fa-ticket', free_claim: 'fas fa-gift',
  form_purchase: 'far fa-rectangle-list', equipment: 'fas fa-screwdriver-wrench',
  cbt: 'fas fa-brain', resource: 'fas fa-folder-open', general: 'fas fa-circle-info',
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

function isInternal(link?: string): boolean {
  return Boolean(link && link.startsWith('/') && !link.startsWith('/accounts')
    && !link.startsWith('/admin') && !link.startsWith('/django'))
}

export default function Notifications() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const d = await apiNotifications(50)
      setItems(d.results)
      setUnread(d.unread_count)
      setError('')
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (ready && user) load() }, [ready, user, load])
  useEffect(() => { if (ready && !user) navigate('/login') }, [ready, user, navigate])

  async function markAll() {
    try {
      await apiMarkAllNotificationsRead()
      setUnread(0)
      setItems((xs) => xs.map((x) => ({ ...x, is_read: true })))
    } catch { /* noop */ }
  }

  async function openItem(n: NotificationItem) {
    if (!n.is_read) {
      try {
        await apiMarkNotificationRead(n.id)
        setUnread((u) => Math.max(0, u - 1))
        setItems((xs) => xs.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)))
      } catch { /* navigate anyway */ }
    }
    if (isInternal(n.link)) navigate(n.link as string)
    else if (n.link) window.location.href = n.link
  }

  return (
    <DashboardShell title="Notifications">
      <div className="notif-page">
        <div className="notif-page-head">
          <div>
            <h1>Notifications</h1>
            <p>{unread > 0 ? `${unread} unread` : 'You are all caught up'}</p>
          </div>
          {unread > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={markAll}>
              Mark all read
            </button>
          )}
        </div>

        {error && <p className="text-danger">{error}</p>}

        {loading ? <PageLoading label="Loading notifications…" /> : !items.length ? (
          <EmptyState icon="" title="No notifications yet"
                      message="Announcements, results and class reminders will appear here as soon as they happen." />
        ) : (
          <ul className="notif-full-list glass-card">
            {items.map((n) => (
              <li key={n.id} className={n.is_read ? '' : 'unread'}>
                <button type="button" className="notif-full-item" onClick={() => openItem(n)}>
                  <span className="notification-icon" aria-hidden="true">
                    <i className={TYPE_ICON[n.notification_type] || 'fas fa-circle-info'} />
                  </span>
                  <span className="notif-full-text">
                    <strong>{n.title}</strong>
                    {n.message && <span className="notif-msg">{n.message}</span>}
                    <span className="notif-time">{timeAgo(n.created_at)}</span>
                  </span>
                  {!n.is_read && <span className="notif-dot" aria-label="Unread" />}
                  <i className="fas fa-chevron-right notif-chevron" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <p className="notif-page-foot">
          Looking for something specific?{' '}
          <Link to="/dashboard">Open your dashboard</Link>
        </p>
      </div>
    </DashboardShell>
  )
}
