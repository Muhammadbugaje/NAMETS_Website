import { ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { apiDashboard, DashboardPayload } from '../lib/api'
import { useCachedData, userCacheKey } from '../lib/cache'

type Mini = DashboardPayload['profile']

const GROUPS: { label: string; links: { to: string; icon: string; label: string }[] }[] = [
  {
    label: 'Start here',
    links: [
      { to: '/dashboard', icon: 'fas fa-home', label: 'Home' },
      { to: '/profile', icon: 'fas fa-user', label: 'My Profile' },
      { to: '/settings', icon: 'fas fa-gear', label: 'Settings' },
      { to: '/guide', icon: 'far fa-compass', label: 'Student Guide' },
      { to: '/notifications', icon: 'fas fa-bell', label: 'Notifications' },
    ],
  },
  {
    label: 'My NAMETS',
    links: [
      { to: '/academics/tutorials', icon: 'fas fa-graduation-cap', label: 'Tutorials' },
      { to: '/academics/cbt', icon: 'fas fa-brain', label: 'CBT Practice' },
      { to: '/academics/exams', icon: 'fas fa-chart-bar', label: 'Exam Centre' },
      { to: '/business', icon: 'fas fa-bag-shopping', label: 'Business Hub' },
      { to: '/donations', icon: 'fas fa-heart', label: 'Donations' },
    ],
  },
]

/**
 * NBTE-style dashboard frame: green grouped sidebar, top bar, and a light
 * content area. Wraps every signed-in page (Dashboard, Profile, Settings,
 * admin tools).
 *
 * On phones the sidebar becomes an animated liquid-glass off-canvas drawer
 * opened from the top bar. ICT support management lives on the Exco
 * dashboard (/dashboard/), never in this member portal.
 *
 * The profile snapshot comes from the same user-scoped cache key as the
 * Dashboard page (`user:<email>:dashboard`), so opening a page does not make
 * a second request, and moving between routes does not refetch at all inside
 * the 60 s freshness window.
 */
export default function DashboardShell({ title, children }: { title: string; children: ReactNode }) {
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const sideNavRef = useRef<HTMLElement | null>(null)
  const sideRef = useRef<HTMLElement | null>(null)
  const toggleRef = useRef<HTMLButtonElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const sideScrollRaf = useRef(0)
  const [menuOpen, setMenuOpen] = useState(false)

  // Sidebar scroll memory: stay where you were in the menu after navigating.
  useEffect(() => {
    const el = sideNavRef.current
    if (!el) return
    try {
      const saved = parseInt(localStorage.getItem('namets-member-side-scroll') || '', 10)
      if (!Number.isNaN(saved) && saved > 0) el.scrollTop = saved
    } catch { /* ignore */ }
  }, [])

  function rememberSideScroll() {
    const el = sideNavRef.current
    if (!el || sideScrollRaf.current) return
    sideScrollRaf.current = requestAnimationFrame(() => {
      sideScrollRaf.current = 0
      try { localStorage.setItem('namets-member-side-scroll', String(el.scrollTop)) } catch { /* ignore */ }
    })
  }

  useEffect(() => {
    const id = 'namets-poppins-font'
    if (!document.getElementById(id)) {
      const link = document.createElement('link')
      link.id = id
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap'
      document.head.appendChild(link)
    }
  }, [])

  // Close the mobile menu whenever the route changes.
  useEffect(() => { setMenuOpen(false) }, [pathname])

  // Close the mobile menu if the viewport grows back to desktop.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 921px)')
    const onChange = () => { if (mq.matches) setMenuOpen(false) }
    onChange()
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  // Escape to close, lock page scroll, move focus into the drawer and trap Tab.
  useEffect(() => {
    if (!menuOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.classList.add('dash-menu-open')

    const focusFirst = window.setTimeout(() => {
      const focusable = sideRef.current?.querySelector<HTMLElement>(
        'button, [href], [tabindex]:not([tabindex="-1"])')
      ;(closeRef.current || focusable || sideRef.current)?.focus?.()
    }, 80)

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setMenuOpen(false)
        toggleRef.current?.focus()
        return
      }
      if (event.key !== 'Tab') return
      const root = sideRef.current
      if (!root) return
      const focusable = Array.from(root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'))
        .filter((el) => el.offsetParent !== null || el === document.activeElement)
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusFirst)
      document.body.style.overflow = previousOverflow
      document.body.classList.remove('dash-menu-open')
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  function closeMenu(restoreFocus = true) {
    setMenuOpen(false)
    if (restoreFocus) toggleRef.current?.focus()
  }

  const cacheKey = userCacheKey(user?.email, 'dashboard')
  const { data } = useCachedData<DashboardPayload>(
    cacheKey,
    () => (user ? apiDashboard() : Promise.reject(new Error('signed out'))),
  )
  const profile: Mini | null = !user ? null : (data?.profile ?? null)

  const name = profile?.full_name || user?.email || ''
  const initials = (name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase()
  const pct = profile?.profile_completion ?? 0
  const isAdmin = Boolean(profile?.can_assign_offices)
  const canSupport = Boolean(profile?.can_manage_support)
  const isExco = Boolean(profile?.is_exco || isAdmin)

  const groups = [...GROUPS]
  if (isAdmin) {
    groups.push({
      label: 'Administration',
      links: [
        { to: '/admin/members', icon: 'fas fa-users-gear', label: 'Members & offices' },
        { to: '/admin/tutorials', icon: 'fas fa-clipboard-list', label: 'Tutorial rosters' },
        { to: '/admin/data', icon: 'fas fa-database', label: 'Data centre' },
      ],
    })
  }
  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <div className={`dash-shell${menuOpen ? ' dash-menu-open' : ''}`}>
      <div className={`dash-side-overlay${menuOpen ? ' is-open' : ''}`}
           onClick={() => closeMenu()} aria-hidden="true" />
      <aside id="dash-sidebar" ref={sideRef}
             className={`dash-side${menuOpen ? ' is-open' : ''}`}
             aria-label="Dashboard menu">
        <div className="dash-side-brand">
          <span className="brand-logo has-dark">
            <img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light" alt="" />
            <img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark" alt="" />
          </span>
          <span className="dash-side-brand-text">
            <strong>NAMETS</strong>
            <small>MEMBER PORTAL</small>
          </span>
          <button ref={closeRef} type="button" className="dash-side-close"
                  aria-label="Close dashboard menu" onClick={() => closeMenu()}>
            <i className="fas fa-xmark" aria-hidden="true" />
          </button>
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

        <nav className="dash-side-nav" ref={sideNavRef} onScroll={rememberSideScroll} aria-label="Portal pages">
          {groups.map((g) => (
            <div key={g.label} className="dash-side-group">
              <span className="dash-side-group-label">{g.label}</span>
              {g.links.map((l) => (
                <Link key={l.to} to={l.to}
                      onClick={() => setMenuOpen(false)}
                      aria-current={pathname === l.to ? 'page' : undefined}
                      className={`dash-side-link${pathname === l.to ? ' active' : ''}`}>
                  <span className="dash-side-icon" aria-hidden="true"><i className={l.icon} /></span>
                  <span>{l.label}</span>
                </Link>
              ))}
            </div>
          ))}
          {(isExco || canSupport) && (
            <div className="dash-side-group">
              <span className="dash-side-group-label">Executives</span>
              <a className="dash-side-link" href="/dashboard/">
                <span className="dash-side-icon" aria-hidden="true"><i className="fas fa-landmark" /></span>
                <span>Exco Portal</span>
              </a>
            </div>
          )}
        </nav>

        {user && (
          <button type="button" className="dash-side-signout" onClick={handleSignOut}>
            <i className="fas fa-sign-out-alt" aria-hidden="true" /> Sign out
          </button>
        )}
      </aside>

      <div className="dash-body">
        <div className="dash-topbar">
          <div className="dash-topbar-lead">
            <button ref={toggleRef} type="button" className="dash-menu-toggle"
                    aria-label="Open dashboard menu" aria-controls="dash-sidebar"
                    aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
              <span className="dash-menu-bars" aria-hidden="true">
                <span /><span /><span />
              </span>
            </button>
            <div className="dash-topbar-title">
              <small>Member Portal</small>
              <strong>{title}</strong>
            </div>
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
