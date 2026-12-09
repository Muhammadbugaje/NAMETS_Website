import { createContext, ReactNode, useContext, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { apiWorkspaceProfile, peekWorkspaceProfile, WorkspaceProfile } from '../lib/api'

type Mini = WorkspaceProfile

/** Profile shared by every /exco page so none of them refetch the dashboard. */
export const ExcoProfileContext = createContext<Mini | null>(null)
export const useExcoProfile = () => useContext(ExcoProfileContext)

const TITLES: Record<string, { eyebrow: string; title: string }> = {
  '/exco': { eyebrow: 'Executive workspace', title: 'Overview' },
  '/exco/executives': { eyebrow: 'Community', title: 'Executives & manifestos' },
  '/exco/members': { eyebrow: 'People', title: 'Members & offices' },
  '/exco/tutorials': { eyebrow: 'Academics', title: 'Tutorial rosters' },
  '/exco/islam': { eyebrow: 'Islam Center', title: 'Content studio' },
  '/exco/roles': { eyebrow: 'Access', title: 'Roles & permissions' },
  '/exco/settings': { eyebrow: 'Workspace', title: 'Settings' },
  '/exco/data': { eyebrow: 'Data Hub', title: 'Export, import & audit' },
  '/admin/members': { eyebrow: 'People', title: 'Members & offices' },
  '/admin/tutorials': { eyebrow: 'Academics', title: 'Tutorial rosters' },
  '/admin/data': { eyebrow: 'Data Hub', title: 'Export, import & audit' },
}

interface NavItem { to: string; icon: string; label: string; note?: string }
interface NavGroup { label: string; items: NavItem[]; permission?: keyof Mini }

export default function ExcoShell({ children }: { children: ReactNode }) {
  const { user, ready, signOut } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<Mini | null>(() => peekWorkspaceProfile())
  const [menu, setMenu] = useState(false)
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('namets:theme') === 'dark' }
    catch { return false }
  })

  useEffect(() => {
    if (!ready) return
    if (!user) { navigate('/login'); return }
    let alive = true
    apiWorkspaceProfile()
      .then((d) => { if (alive) setProfile(d.profile) })
      .catch((e) => {
        if (!alive) return
        if (String(e).includes('401')) {
          try { localStorage.removeItem('namets.djangoToken') } catch { /* noop */ }
          navigate('/login', { replace: true })
        }
      })
    return () => { alive = false }
  }, [ready, user, navigate])

  useEffect(() => { setMenu(false) }, [pathname])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try { localStorage.setItem('namets:theme', dark ? 'dark' : 'light') } catch { /* ignore */ }
  }, [dark])

  const meta = TITLES[pathname] || { eyebrow: 'Executive workspace', title: 'Workspace' }
  const p = profile
  const canPeople = Boolean(p?.can_assign_offices)
  const canCommunity = Boolean(p?.can_manage_community || p?.is_superuser || p?.is_staff)
  const canIslam = Boolean(p?.can_manage_islam || p?.is_superuser || p?.is_staff)
  const canRoles = Boolean(p?.can_assign_offices)
  const canSettings = Boolean(p?.can_manage_settings || p?.is_superuser || p?.is_staff)
  const canData = Boolean(p?.can_use_datahub || canPeople)
  const isSuper = Boolean(p?.is_superuser)

  const groups: NavGroup[] = [
    {
      label: 'Workspace',
      items: [
        { to: '/exco', icon: 'fas fa-table-cells-large', label: 'Overview' },
        { to: '/notifications', icon: 'fas fa-bell', label: 'Notifications' },
      ],
    },
    {
      label: 'Community',
      permission: canCommunity || canPeople ? undefined : 'is_superuser',
      items: [
        ...(canCommunity ? [{ to: '/exco/executives', icon: 'fas fa-users', label: 'Executives', note: 'Manifestos' }] : []),
        ...(canPeople ? [{ to: '/exco/members', icon: 'fas fa-user-shield', label: 'Members & offices' }] : []),
        ...(canPeople ? [{ to: '/exco/tutorials', icon: 'fas fa-user-graduate', label: 'Tutorial rosters' }] : []),
      ],
    },
    {
      label: 'Islam Center',
      items: canIslam ? [
        { to: '/exco/islam', icon: 'fas fa-mosque', label: 'Content studio', note: 'Modules · lessons' },
        { to: '/exco/islam?tab=learners', icon: 'fas fa-chart-line', label: 'Learners', note: 'XP · certificates' },
      ] : [],
    },
    {
      label: 'Operations',
      items: [
        ...(canData ? [{ to: '/exco/data', icon: 'fas fa-database', label: 'Data Hub', note: 'Excel · audit' }] : []),
        ...(canRoles ? [{ to: '/exco/roles', icon: 'fas fa-key', label: 'Roles & permissions' }] : []),
        ...(canSettings ? [{ to: '/exco/settings', icon: 'fas fa-sliders', label: 'Workspace settings' }] : []),
      ],
    },
  ]

  const name = p?.full_name || user?.email || ''
  const initials = (name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase()
  const roleLabel = p?.is_superuser ? 'Superadmin' : p?.is_staff ? 'Staff' : p?.offices?.[0]?.label || p?.offices?.[0]?.name || (p?.is_exco ? 'Executive' : 'Member')

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <div className={`exco-shell${menu ? ' menu-open' : ''}`}>
      <div className="exco-scrim" onClick={() => setMenu(false)} aria-hidden="true" />
      <aside className="exco-side" aria-label="Exco workspace menu">
        <div className="exco-brand">
          <img src="/static/images/logo/namets-mark.svg" alt="" width={38} height={38} />
          <span>
            <strong>NAMETS</strong>
            <small>EXCO STUDIO</small>
          </span>
          <button type="button" className="exco-side-close" aria-label="Close menu"
                  onClick={() => setMenu(false)}>×</button>
        </div>

        {p && (
          <div className="exco-me">
            <span className="exco-avatar" aria-hidden="true">{initials}</span>
            <span className="exco-me-text">
              <strong>{name}</strong>
              <small>{roleLabel}</small>
            </span>
            <span className={`exco-role-dot${isSuper ? ' super' : ''}`} title={roleLabel} />
          </div>
        )}

        <nav className="exco-nav">
          {!p && (
            <div className="exco-nav-skeleton" aria-hidden="true">
              {Array.from({ length: 7 }).map((_, i) => <span key={i} />)}
            </div>
          )}
          {p && groups.filter((g) => g.items.length).map((group) => (
            <div key={group.label} className="exco-nav-group">
              <span className="exco-nav-label">{group.label}</span>
              {group.items.map((item) => {
                const base = item.to.split('?')[0]
                const active = pathname === base || (base !== '/exco' && pathname.startsWith(base + '/'))
                return (
                  <Link key={item.to + item.label} to={item.to}
                        className={`exco-nav-link${active ? ' active' : ''}`}>
                    <span className="exco-nav-icon" aria-hidden="true"><i className={item.icon} /></span>
                    <span className="exco-nav-text">{item.label}</span>
                    {item.note && <span className="exco-nav-note">{item.note}</span>}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="exco-side-foot">
          <Link to="/dashboard" className="exco-side-quiet">
            <i className="fas fa-arrow-left" aria-hidden="true" /> Member portal
          </Link>
          <button type="button" className="exco-side-quiet" onClick={handleSignOut}>
            <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" /> Sign out
          </button>
          <span className="exco-build">NAMETS · Exco Studio v2</span>
        </div>
      </aside>

      <div className="exco-main">
        <header className="exco-top">
          <button type="button" className="exco-menu-btn" aria-label="Open menu"
                  onClick={() => setMenu(true)}>
            <span /><span /><span />
          </button>
          <div className="exco-top-title">
            <small>{meta.eyebrow}</small>
            <strong>{meta.title}</strong>
          </div>
          <div className="exco-top-actions">
            <a href="/app/" className="exco-top-link" title="Open the public site">
              <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /> <span>Public site</span>
            </a>
            <button type="button" className="exco-icon-btn" aria-label="Toggle dark mode"
                    onClick={() => setDark((v) => !v)}>
              <i className={dark ? 'fas fa-sun' : 'fas fa-moon'} aria-hidden="true" />
            </button>
            <Link to="/notifications" className="exco-icon-btn" aria-label="Notifications">
              <i className="fas fa-bell" aria-hidden="true" />
            </Link>
            <Link to="/profile" className="exco-top-user">
              <span className="exco-avatar small">{initials}</span>
              <span>{name.split(/\s+/)[0] || 'Profile'}</span>
            </Link>
          </div>
        </header>

        <main className="exco-content">
          <ExcoProfileContext.Provider value={profile}>{children}</ExcoProfileContext.Provider>
        </main>
      </div>
    </div>
  )
}
