import { ReactNode, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { apiDashboard, DashboardPayload } from '../lib/api'

type Mini = DashboardPayload['profile']

const GROUPS: { label: string; links: { to: string; icon: string; label: string }[] }[] = [
  {
    label: 'Start here',
    links: [
      { to: '/dashboard', icon: '🏠', label: 'Home' },
      { to: '/profile', icon: '👤', label: 'My Profile' },
      { to: '/settings', icon: '⚙️', label: 'Settings' },
      { to: '/guide', icon: '🧭', label: 'Student Guide' },
    ],
  },
  {
    label: 'My NAMETS',
    links: [
      { to: '/academics/tutorials', icon: '🎓', label: 'Tutorials' },
      { to: '/academics/cbt', icon: '🧠', label: 'CBT Practice' },
      { to: '/academics/exams', icon: '📊', label: 'Exam Centre' },
      { to: '/donations', icon: '🤲', label: 'Donations' },
    ],
  },
]

/**
 * NBTE-style dashboard frame (copied from the NBTE ICT project): green
 * grouped sidebar, top bar, and a light content area. Wraps every
 * signed-in page (Dashboard, Profile, Settings, admin tools).
 */
export default function DashboardShell({ title, children }: { title: string; children: ReactNode }) {
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Mini | null>(null)

  useEffect(() => {
    if (!user) { setProfile(null); return }
    let alive = true
    apiDashboard().then((d) => { if (alive) setProfile(d.profile) }).catch(() => {})
    return () => { alive = false }
  }, [user])

  const name = profile?.full_name || user?.email || ''
  const initials = (name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase()
  const pct = profile?.profile_completion ?? 0
  const isAdmin = Boolean(profile?.can_assign_offices)
  const isExco = Boolean(profile?.is_exco || isAdmin)

  const groups = [...GROUPS]
  if (isAdmin) {
    groups.push({
      label: 'Administration',
      links: [
        { to: '/admin/members', icon: '🛡️', label: 'Members & Offices' },
        { to: '/admin/tutorials', icon: '🎓', label: 'Tutorial Rosters' },
        { to: '/admin/data', icon: '🗄️', label: 'Data Centre' },
      ],
    })
  }

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="dash-shell">
      <aside className="dash-side" aria-label="Dashboard menu">
        <div className="dash-side-brand">
          <span className="brand-logo has-dark">
            <img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light" alt="" />
            <img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark" alt="" />
          </span>
          <span className="dash-side-brand-text">
            <strong>NAMETS</strong>
            <small>MEMBER PORTAL</small>
          </span>
        </div>

        {user && (
          <div className="dash-side-user">
            <span className="dash-side-avatar" aria-hidden="true">{initials}</span>
            <span className="dash-side-user-text">
              <strong>{name}</strong>
              <small>{pct}% profile complete</small>
            </span>
          </div>
        )}

        <nav className="dash-side-nav">
          {groups.map((g) => (
            <div key={g.label} className="dash-side-group">
              <span className="dash-side-group-label">{g.label}</span>
              {g.links.map((l) => (
                <Link key={l.to} to={l.to}
                      className={`dash-side-link${pathname === l.to ? ' active' : ''}`}>
                  <span className="dash-side-icon" aria-hidden="true">{l.icon}</span>
                  <span>{l.label}</span>
                </Link>
              ))}
            </div>
          ))}
          {isExco && (
            <div className="dash-side-group">
              <span className="dash-side-group-label">Executives</span>
              <a className="dash-side-link" href="/accounts/namets-exco/">
                <span className="dash-side-icon" aria-hidden="true">🏛️</span>
                <span>Exco Panel</span>
              </a>
            </div>
          )}
        </nav>

        {user && (
          <button type="button" className="dash-side-signout" onClick={handleSignOut}>
            🚪 Sign out
          </button>
        )}
      </aside>

      <div className="dash-body">
        <div className="dash-topbar">
          <div className="dash-topbar-title">
            <small>Member Portal</small>
            <strong>{title}</strong>
          </div>
          {user && (
            <Link to="/profile" className="dash-topbar-user">
              <span className="dash-side-avatar small" aria-hidden="true">{initials}</span>
              <span>{name.split(/\s+/)[0] || name}</span>
            </Link>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}
