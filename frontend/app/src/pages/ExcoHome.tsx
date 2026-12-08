import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../lib/auth'
import { apiDashboard, DashboardPayload } from '../lib/api'

/**
 * Exco Panel home — the TypeScript recreation of the Django custom
 * admin landing (/accounts/namets-exco/). Office summary, pending
 * application counts and quick links into the TS admin tools; the
 * legacy Django panel remains linked for archive/messages features
 * that have no API yet.
 */
export default function ExcoHome() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [d, setD] = useState<DashboardPayload | null>(null)
  const [error, setError] = useState('')

  useEffect(() => { if (ready && !user) navigate('/login') }, [ready, user, navigate])

  useEffect(() => {
    if (!user) return
    let alive = true
    apiDashboard()
      .then((payload) => { if (alive) setD(payload) })
      .catch((e) => { if (alive) setError(String(e)) })
    return () => { alive = false }
  }, [user])

  if (!ready || !user) return <PageLoading label="Loading your Exco panel…" />
  if (error) return <p className="text-danger">{error}</p>
  if (!d) return <PageLoading label="Loading your Exco panel…" />

  const offices = d.profile.offices ?? []
  const pendingApps = d.applications.tutor.length + d.applications.membership.length + d.applications.islamiyya.length
  const firstName = (d.profile.full_name || '').split(/\s+/)[0]

  const tools: { to: string; icon: string; title: string; desc: string; external?: boolean }[] = [
    { to: '/admin/members', icon: 'fas fa-shield-alt', title: 'Members & Offices', desc: 'Grant or detach offices for existing members' },
    { to: '/admin/tutorials', icon: 'fas fa-users', title: 'Tutorial Rosters', desc: 'Every student enrolled in each tutorial' },
    { to: '/admin/data', icon: 'fas fa-database', title: 'Data Centre', desc: 'Export datasets to Excel and import safely' },
    { to: '/notifications', icon: 'fas fa-bell', title: 'Notifications', desc: 'Applications, results and reminders' },
    { to: '/dashboard/datahub/', icon: 'fas fa-box-archive', title: 'DataHub Archive', desc: 'Legacy ZIP archive export/import (Django)', external: true },
    { to: '/accounts/namets-exco/', icon: 'fas fa-landmark', title: 'Legacy Exco Panel', desc: 'Messages and archive tools (Django)', external: true },
  ]

  return (
    <DashboardShell title="Exco Panel">
      <div className="exco-home">
        <section className="exco-office-card glass-card card-reveal">
          <div className="card-body exco-office-body">
            <img className="rail-crest" src="/static/images/logo/namets-mark.svg" alt="" aria-hidden="true" />
            <div className="exco-office-main">
              <span className="nbte-badge" style={{ background: 'var(--d-green-tint)', color: 'var(--d-green)', border: 0 }}>Executive</span>
              <h1>{firstName ? `Assalamu Alaikum, ${firstName}` : 'Exco Panel'}</h1>
              <p className="card-desc" style={{ margin: '4px 0 0' }}>
                {[d.profile.department, d.profile.level ? `Level ${d.profile.level}` : '', d.profile.matric_number].filter(Boolean).join(' · ') || d.profile.email}
              </p>
              <div className="exco-office-pills">
                {offices.length ? offices.map((o) => (
                  <span key={o.id} className="nbte-chip" style={{ background: 'var(--d-green-tint)', color: 'var(--d-green)', border: '1px solid rgba(15,61,46,0.15)', backdropFilter: 'none' }}>{o.label || o.name}</span>
                )) : <span className="card-desc">No office assigned yet — an administrator can grant one from Members &amp; Offices.</span>}
              </div>
            </div>
            <div className="exco-office-stats">
              <div><strong>{pendingApps}</strong><span>Applications</span></div>
              <div><strong>{d.notifications.unread}</strong><span>Unread</span></div>
              <div><strong>{d.tutorials.length}</strong><span>Tutorials</span></div>
            </div>
          </div>
        </section>

        <div className="section-heading reveal mt-lg"><h2>Admin tools</h2><div className="section-heading-line"></div></div>
        <div className="qa-grid">
          {tools.map((t) => t.external ? (
            <a key={t.title} href={t.to} className="qa-tile glass-card hover-lift card-reveal">
              <span className="qa-tile-icon" aria-hidden="true"><i className={t.icon} /></span>
              <span className="qa-tile-body"><strong>{t.title}</strong><span>{t.desc}</span></span>
              <span className="qa-tile-arrow" aria-hidden="true"><i className="fas fa-arrow-right" /></span>
            </a>
          ) : (
            <Link key={t.title} to={t.to} className="qa-tile glass-card hover-lift card-reveal">
              <span className="qa-tile-icon" aria-hidden="true"><i className={t.icon} /></span>
              <span className="qa-tile-body"><strong>{t.title}</strong><span>{t.desc}</span></span>
              <span className="qa-tile-arrow" aria-hidden="true"><i className="fas fa-arrow-right" /></span>
            </Link>
          ))}
        </div>

        <div className="section-heading reveal mt-lg"><h2>Recent notifications</h2><div className="section-heading-line"></div></div>
        {d.notifications.items.length ? (
          <ul className="notif-full-list glass-card">
            {d.notifications.items.slice(0, 5).map((n: any) => (
              <li key={n.id} className={n.is_read ? '' : 'unread'}>
                <Link to="/notifications" className="notif-full-item">
                  <span className="notification-icon" aria-hidden="true"><i className="fas fa-bell" /></span>
                  <span className="notif-full-text">
                    <strong>{n.title}</strong>
                    {n.message && <span className="notif-msg">{n.message}</span>}
                  </span>
                  {!n.is_read && <span className="notif-dot" aria-label="Unread" />}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="" title="No notifications yet" message="Application alerts and reminders will appear here." />
        )}
      </div>
    </DashboardShell>
  )
}
