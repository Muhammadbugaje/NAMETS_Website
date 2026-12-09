import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../lib/auth'
import { apiDashboard, DashboardPayload } from '../lib/api'
import { apiAdminIslamOverview } from '../lib/exco'

/**
 * Exco studio overview. Permission-aware shortcuts into the TypeScript admin
 * surfaces; the legacy Django panel stays one click away for archive tools
 * that have not moved yet.
 */
export default function ExcoHome() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [d, setD] = useState<DashboardPayload | null>(null)
  const [error, setError] = useState('')
  const [islamQueue, setIslamQueue] = useState<{ certificates: number; drafts: number } | null>(null)

  useEffect(() => { if (ready && !user) navigate('/login') }, [ready, user, navigate])

  useEffect(() => {
    if (!user) return
    let alive = true
    apiDashboard()
      .then((payload) => { if (alive) setD(payload) })
      .catch((e) => { if (alive) setError(String(e)) })
    return () => { alive = false }
  }, [user])

  // NBTE-style action queue: when this office can run the Islam Center, surface
  // its open items (pending certificates, draft lessons) next to applications.
  useEffect(() => {
    if (!d) return
    const p = d.profile
    if (!(p.can_manage_islam || p.is_superuser || p.is_staff)) return
    let alive = true
    apiAdminIslamOverview()
      .then((ov) => {
        if (alive) setIslamQueue({
          certificates: ov.counts.certificates_pending,
          drafts: Math.max(0, ov.counts.units - ov.counts.published_units),
        })
      })
      .catch(() => {})
    return () => { alive = false }
  }, [d])

  if (!ready || !user) return <PageLoading label="Loading your Exco panel…" />
  if (error) return <p className="text-danger">{error}</p>
  if (!d) return <PageLoading label="Loading your Exco panel…" />

  const p = d.profile
  const offices = p.offices ?? []
  const apps = d.applications
  const pendingApps = apps.tutor.length + apps.membership.length + apps.islamiyya.length
  const firstName = (p.full_name || '').split(/\s+/)[0]
  const roleLabel = p.is_superuser ? 'Superadmin' : p.is_staff ? 'Staff'
    : offices[0]?.label || offices[0]?.name || (p.is_exco ? 'Executive' : 'Member')

  const canCommunity = Boolean(p.can_manage_community || p.is_superuser || p.is_staff)
  const canIslam = Boolean(p.can_manage_islam || p.is_superuser || p.is_staff)
  const canPeople = Boolean(p.can_assign_offices)
  const canSettings = Boolean(p.can_manage_settings || p.is_superuser || p.is_staff)
  const canData = Boolean(p.can_use_datahub || canPeople)

  const tools: { to: string; icon: string; title: string; desc: string; show: boolean; tint: string }[] = [
    { to: '/exco/executives', icon: 'fa-users', title: 'Executives & manifestos', desc: 'Photos, bios, manifestos and contributions.', show: canCommunity, tint: 'mint' },
    { to: '/exco/islam', icon: 'fa-mosque', title: 'Islam Center studio', desc: 'Modules, lessons, quizzes, learners and certificates.', show: canIslam, tint: 'sand' },
    { to: '/exco/members', icon: 'fa-user-shield', title: 'Members & offices', desc: 'Grant offices and review the people serving.', show: canPeople, tint: 'sky' },
    { to: '/exco/tutorials', icon: 'fa-user-graduate', title: 'Tutorial rosters', desc: 'Every student in each tutorial, by course.', show: canPeople, tint: 'lilac' },
    { to: '/exco/roles', icon: 'fa-key', title: 'Roles & permissions', desc: 'The office-to-permission map behind every page.', show: canPeople, tint: 'mint' },
    { to: '/exco/data', icon: 'fa-database', title: 'Data Hub', desc: 'Export Excel datasets, import safely, read the audit.', show: canData, tint: 'sand' },
    { to: '/exco/settings', icon: 'fa-sliders', title: 'Workspace settings', desc: 'Application windows, theme defaults and print identity.', show: canSettings, tint: 'sky' },
    { to: '/notifications', icon: 'fa-bell', title: 'Notifications', desc: 'Applications, results and reminders.', show: true, tint: 'lilac' },
  ]

  const appRows = [
    { label: 'Tutor applications', count: apps.tutor.length, to: '/exco/members', icon: 'fa-chalkboard-user' },
    { label: 'Membership applications', count: apps.membership.length, to: '/exco/members', icon: 'fa-id-card' },
    { label: 'Islamiyya registrations', count: apps.islamiyya.length, to: '/exco/members', icon: 'fa-book-open-reader' },
    ...(canIslam && islamQueue ? [
      { label: 'Certificates awaiting decision', count: islamQueue.certificates, to: '/exco/islam?tab=certificates', icon: 'fa-award' },
      { label: 'Draft lessons not yet live', count: islamQueue.drafts, to: '/exco/islam', icon: 'fa-book-open' },
    ] : []),
  ]

  return (
    <DashboardShell title="Exco Panel">
      <div className="exco-overview">
        <section className="exco-hero">
          <div className="exco-hero-main">
            <span className="exco-eyebrow">Executive workspace</span>
            <h1>{firstName ? `Assalamu Alaikum, ${firstName}` : 'Exco studio'}</h1>
            <p>
              {[p.department, p.level ? `Level ${p.level}` : '', p.matric_number].filter(Boolean).join(' · ') || p.email}
            </p>
            <div className="exco-hero-pills">
              <span className="exco-chip accent"><i className="fas fa-user-tie" aria-hidden="true" /> {roleLabel}</span>
              {offices.map((o) => (
                <span key={o.id} className="exco-chip">{o.label || o.name}</span>
              ))}
              {!offices.length && <span className="exco-chip">No office assigned yet</span>}
            </div>
          </div>
          <div className="exco-hero-stats">
            <div><strong>{pendingApps}</strong><span>Applications</span></div>
            <div><strong>{d.notifications.unread}</strong><span>Unread</span></div>
            <div><strong>{d.tutorials.length}</strong><span>Tutorials</span></div>
          </div>
        </section>

        <div className="exco-section-head">
          <div><h2>Your studio</h2><p>Everything you can change, in one place.</p></div>
          <Link to="/exco/settings" className="exco-btn ghost small">Preferences</Link>
        </div>

        <div className="exco-tool-grid">
          {tools.filter((t) => t.show).map((tool) => (
            <Link key={tool.to} to={tool.to} className={`exco-tool ${tool.tint}`}>
              <span className="exco-tool-icon"><i className={`fas ${tool.icon}`} aria-hidden="true" /></span>
              <span className="exco-tool-body">
                <strong>{tool.title}</strong>
                <span>{tool.desc}</span>
              </span>
              <i className="fas fa-arrow-right exco-tool-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>

        <div className="exco-split">
          <section className="exco-panel">
            <div className="exco-panel-head">
              <div><h2>Applications</h2><p>Open items that need an executive decision.</p></div>
              <Link to="/exco/members" className="exco-chip-btn">Open queue</Link>
            </div>
            <div className="exco-app-list">
              {appRows.map((row) => (
                <Link key={row.label} to={row.to} className="exco-app-row">
                  <span className="exco-app-icon"><i className={`fas ${row.icon}`} aria-hidden="true" /></span>
                  <span><strong>{row.label}</strong><small>{row.count ? 'Awaiting review' : 'Nothing pending'}</small></span>
                  <b>{row.count}</b>
                </Link>
              ))}
            </div>
          </section>

          <section className="exco-panel">
            <div className="exco-panel-head">
              <div><h2>Recent notifications</h2><p>The last five updates.</p></div>
              <Link to="/notifications" className="exco-chip-btn">All</Link>
            </div>
            {d.notifications.items.length ? (
              <ul className="exco-notif-list">
                {d.notifications.items.slice(0, 5).map((n) => (
                  <li key={n.id} className={n.is_read ? '' : 'unread'}>
                    <Link to="/notifications">
                      <span className="exco-notif-dot" aria-hidden="true" />
                      <span><strong>{n.title}</strong>{n.message && <small>{n.message}</small>}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon="" title="No notifications yet" message="Application alerts and reminders will appear here." />
            )}
          </section>
        </div>

        <section className="exco-panel exco-quiet">
          <div className="exco-panel-head">
            <div><h2>Shortcuts</h2><p>Public surfaces and the legacy console.</p></div>
          </div>
          <div className="exco-link-grid">
            <a href="/app/executives" target="_blank" rel="noreferrer">Public executives <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/app/islam" target="_blank" rel="noreferrer">Public Islam Center <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/accounts/namets-exco/" target="_blank" rel="noreferrer">Legacy Exco panel <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/dashboard/datahub/" target="_blank" rel="noreferrer">DataHub archive <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
          </div>
        </section>
      </div>
    </DashboardShell>
  )
}
