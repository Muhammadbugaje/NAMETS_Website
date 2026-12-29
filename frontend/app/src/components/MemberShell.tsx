import { ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { apiDashboard, apiSaveSettings, DashboardPayload } from '../lib/api'
import { useCachedData, userCacheKey } from '../lib/cache'
import { applyUiPrefs, UiPrefs } from '../lib/prefs'
import { runThemeReveal } from '../lib/themeReveal'

type ShellLink = {
  to: string
  label: string
  icon: string
  end?: boolean
  external?: boolean
}

type ShellGroup = {
  label: string
  links: ShellLink[]
}

const BASE_GROUPS: ShellGroup[] = [
  {
    label: 'Start here',
    links: [
      { to: '/', label: 'Home', icon: 'fas fa-house', end: true },
      { to: '/dashboard', label: 'Dashboard', icon: 'fas fa-grip', end: true },
      { to: '/profile', label: 'My Profile', icon: 'fas fa-user' },
      { to: '/settings', label: 'Settings', icon: 'fas fa-gear' },
      { to: '/notifications', label: 'Notifications', icon: 'fas fa-bell' },
      { to: '/guide', label: 'Student Guide', icon: 'far fa-compass' },
    ],
  },
  {
    label: 'My NAMETS',
    links: [
      { to: '/academics/tutorials', label: 'Tutorials', icon: 'fas fa-chalkboard-user' },
      { to: '/academics/islamiyya', label: 'Islamiyya', icon: 'fas fa-book-quran' },
      { to: '/academics/cbt', label: 'CBT Practice', icon: 'fas fa-brain' },
      { to: '/academics/exams', label: 'Exam Centre', icon: 'fas fa-chart-bar' },
      { to: '/business', label: 'Business Hub', icon: 'fas fa-bag-shopping' },
      { to: '/donations', label: 'Donations', icon: 'fas fa-heart' },
    ],
  },
  {
    label: 'Explore',
    links: [
      { to: '/islam', label: 'Islam Center', icon: 'fas fa-mosque' },
      { to: '/academics', label: 'Academics', icon: 'fas fa-graduation-cap', end: true },
      { to: '/events', label: 'Events', icon: 'fas fa-calendar-days' },
      { to: '/announcements', label: 'Announcements', icon: 'fas fa-bullhorn' },
      { to: '/awards', label: 'Awards', icon: 'fas fa-award' },
      { to: '/prayer-times', label: 'Prayer Times', icon: 'fas fa-clock' },
      { to: '/gallery', label: 'Gallery', icon: 'fas fa-images' },
      { to: '/mosque', label: 'Mosque', icon: 'fas fa-place-of-worship' },
      { to: '/about', label: 'About', icon: 'fas fa-circle-info' },
    ],
  },
]

function ThemeButton() {
  const { user } = useAuth()
  const [dark, setDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark')
  useEffect(() => {
    const root = document.documentElement
    const obs = new MutationObserver(() => setDark(root.getAttribute('data-theme') === 'dark'))
    obs.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])
  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const nextTheme: 'light' | 'dark' = dark ? 'light' : 'dark'
    const apply = () => {
      let stored: Partial<UiPrefs> = {}
      try { stored = JSON.parse(localStorage.getItem('namets.prefs') || '{}') } catch { /* noop */ }
      applyUiPrefs({ ...stored, theme: nextTheme })
      if (user) apiSaveSettings(undefined, { theme: nextTheme }).catch(() => {})
    }
    runThemeReveal({ event, element: event.currentTarget, to: nextTheme, apply })
  }
  return (
    <button type="button" className="ps-theme-btn" onClick={toggle}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={dark ? 'Light theme' : 'Dark theme'}>
      {dark ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  )
}

function isActiveLink(pathname: string, link: ShellLink): boolean {
  if (link.external) return false
  if (link.to === '/') return pathname === '/'
  if (link.end) return pathname === link.to
  return pathname === link.to || pathname.startsWith(link.to + '/')
}

/**
 * The one premium shell shared by every signed-in member page (Dashboard,
 * Profile, Settings, Notifications, admin tools and tutor tools).
 *
 * It intentionally renders its own sidebar, top bar, mobile drawer and footer
 * instead of the public site chrome — Layout.tsx early-returns bare children
 * for these routes, so there is exactly one nav bar and one menu toggle on
 * both desktop and phones.
 */
export default function MemberShell({ title, name, email, legacyDashboard = false, children }: {
  title: string
  name?: string
  email?: string
  /** Keep the established dashboard card / form look on legacy DashboardShell
      pages while they share the unified sidebar, top bar and footer. */
  legacyDashboard?: boolean
  children: ReactNode
}) {
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const sideRef = useRef<HTMLElement | null>(null)
  const sideNavRef = useRef<HTMLElement | null>(null)
  const toggleRef = useRef<HTMLButtonElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const sideScrollRaf = useRef(0)
  const [drawer, setDrawer] = useState(false)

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
  useEffect(() => { setDrawer(false) }, [pathname])

  // Close the mobile menu if the viewport grows back to desktop.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = () => { if (mq.matches) setDrawer(false) }
    onChange()
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  // Escape to close, lock page scroll, move focus into the drawer and trap Tab.
  useEffect(() => {
    if (!drawer) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusFirst = window.setTimeout(() => {
      const focusable = sideRef.current?.querySelector<HTMLElement>(
        'button, [href], [tabindex]:not([tabindex="-1"])')
      ;(closeRef.current || focusable || sideRef.current)?.focus?.()
    }, 80)

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setDrawer(false)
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
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [drawer])

  // Profile snapshot shares the Dashboard cache key, so opening a member page
  // does not trigger a second request inside the 60 s freshness window.
  const cacheKey = userCacheKey(user?.email, 'dashboard')
  const { data } = useCachedData<DashboardPayload>(
    cacheKey,
    () => (user ? apiDashboard() : Promise.reject(new Error('signed out'))),
  )
  const profile = !user ? null : (data?.profile ?? null)

  const displayName = name
    || profile?.full_name
    || (user?.user_metadata?.full_name as string | undefined)
    || email
    || user?.email
    || 'NAMETS Member'
  const displayEmail = email || user?.email || ''
  const initials = (displayName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase()

  const isAdmin = Boolean(profile?.can_assign_offices)
  const canSupport = Boolean(profile?.can_manage_support)
  const isExco = Boolean(profile?.is_exco || isAdmin)

  const groups: ShellGroup[] = [...BASE_GROUPS]
  if (isAdmin) {
    groups.push({
      label: 'Administration',
      links: [
        { to: '/admin/members', label: 'Members & offices', icon: 'fas fa-users-gear' },
        { to: '/admin/tutorials', label: 'Tutorial rosters', icon: 'fas fa-clipboard-list' },
        { to: '/admin/data', label: 'Data centre', icon: 'fas fa-database' },
      ],
    })
  }
  if (isExco || canSupport) {
    groups.push({
      label: 'Executives',
      links: [
        { to: '/dashboard/', label: 'Exco Portal', icon: 'fas fa-landmark', external: true },
      ],
    })
  }

  async function handleSignOut() {
    setDrawer(false)
    await signOut()
    navigate('/login')
  }

  const onDashboard = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const onProfile = pathname === '/profile' || pathname.startsWith('/profile/')

  return (
    <div className={`ps-shell${legacyDashboard ? ' ps-legacy' : ''}${drawer ? ' ps-drawer-open' : ''}`}>
      <div className={`ps-overlay${drawer ? ' open' : ''}`} onClick={() => setDrawer(false)} aria-hidden="true" />

      <aside id="ps-sidebar" ref={sideRef}
             className={`ps-side${drawer ? ' open' : ''}`}
             role={drawer ? 'dialog' : undefined}
             aria-modal={drawer ? 'true' : undefined}
             aria-label="Member portal navigation">
        <div className="ps-side-header">
          <Link to="/" className="ps-side-logo" aria-label="NAMETS home">
            <span className="brand-logo has-dark">
              <img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light logo-icon" alt="" />
              <img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark logo-icon" alt="" />
            </span>
            <span className="ps-side-brand-text">NAMETS</span>
          </Link>
          <span className="ps-side-header-actions">
            <span className="ps-theme-mini"><ThemeButton /></span>
            <button ref={closeRef} type="button" className="ps-side-close" onClick={() => setDrawer(false)} aria-label="Close menu">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </span>
        </div>

        <div className="ps-side-account">
          <span className="ps-side-account-id">
            <span className="avatar-btn avatar-static ps-side-avatar" aria-hidden="true">{initials}</span>
            <span className="ps-side-account-text">
              <strong>{displayName}</strong>
              <span>{displayEmail}</span>
            </span>
          </span>
          <span className="ps-side-account-actions">
            <Link to="/dashboard" className={`ps-pill ${onDashboard ? 'ps-pill--ghost is-current' : 'ps-pill--primary'}`}>Dashboard</Link>
            <Link to="/profile" className={`ps-pill ${onProfile ? 'ps-pill--ghost is-current' : onDashboard ? 'ps-pill--primary' : 'ps-pill--ghost'}`}>Profile</Link>
          </span>
        </div>

        <nav className="ps-side-nav" ref={sideNavRef} onScroll={rememberSideScroll} aria-label="Member portal pages">
          {groups.map((group) => (
            <div key={group.label} className="ps-side-group">
              <span className="ps-side-group-label">{group.label}</span>
              <div className="ps-side-links">
                {group.links.map((l) => {
                  const active = isActiveLink(pathname, l)
                  if (l.external) {
                    return (
                      <a key={l.to} href={l.to} className="ps-side-link" onClick={() => setDrawer(false)}>
                        <i className={l.icon} aria-hidden="true" />
                        <span>{l.label}</span>
                      </a>
                    )
                  }
                  return (
                    <Link key={l.to} to={l.to}
                          className={`ps-side-link${active ? ' active' : ''}`}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setDrawer(false)}>
                      <i className={l.icon} aria-hidden="true" />
                      <span>{l.label}</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
          {user && (
            <button type="button" className="ps-side-signout" onClick={() => void handleSignOut()}>
              <i className="fas fa-arrow-right-from-bracket" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </nav>

        <div className="ps-side-footer">
          <p>Assalamu Alaikum</p>
        </div>
      </aside>

      <div className="ps-view">
        <header className="ps-topbar">
          <Link to="/" className="ps-topbar-brand" aria-label="NAMETS home">
            <span className="brand-logo has-dark">
              <img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light" alt="" />
              <img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark" alt="" />
            </span>
            <strong>NAMETS</strong>
          </Link>
          <div className="ps-topbar-title">
            <small>Member Portal</small>
            <strong>{title}</strong>
          </div>
          <div className="ps-topbar-actions">
            <Link to="/" className="ps-top-btn ps-top-btn--ghost"><i className="fas fa-house" aria-hidden="true" /> <span>Home</span></Link>
            {onDashboard ? (
              <Link to="/profile" className="ps-top-btn ps-top-btn--primary"><i className="fas fa-user" aria-hidden="true" /> <span>My Profile</span></Link>
            ) : (
              <Link to="/dashboard" className="ps-top-btn ps-top-btn--primary"><i className="fas fa-grip" aria-hidden="true" /> <span>Dashboard</span></Link>
            )}
            <ThemeButton />
          </div>
          <button ref={toggleRef} type="button" className={`ps-menu-btn${drawer ? ' is-open' : ''}`}
                  aria-label={drawer ? 'Close menu' : 'Open menu'}
                  aria-controls="ps-sidebar" aria-expanded={drawer}
                  onClick={() => setDrawer((v) => !v)}>
            <span className="ps-menu-bars" aria-hidden="true"><span /><span /><span /></span>
          </button>
        </header>

        <main className="ps-main">{children}</main>

        <footer className="ps-footer">
          <div className="ps-footer-glow" aria-hidden="true" />
          <div className="ps-footer-inner">
            <div className="ps-footer-brand">
              <div className="ps-footer-brand-row">
                <img src="/static/images/logo/namets-mark-light.svg" alt="" />
                <strong>NAMETS</strong>
              </div>
              <p>National Association of Muslim Engineering and Technology Students — Ahmadu Bello University, Zaria.</p>
            </div>
            <div className="ps-footer-col">
              <h4>Member</h4>
              <Link to="/dashboard">Dashboard</Link>
              <Link to="/profile">My Profile</Link>
              <Link to="/settings">Settings</Link>
              <Link to="/guide">Student Guide</Link>
            </div>
            <div className="ps-footer-col">
              <h4>Explore</h4>
              <Link to="/">Home</Link>
              <Link to="/islam">Islam Center</Link>
              <Link to="/academics">Academics</Link>
              <Link to="/events">Events</Link>
            </div>
            <div className="ps-footer-col">
              <h4>Contact</h4>
              <a href="mailto:nametsabu@gmail.com">nametsabu@gmail.com</a>
              <Link to="/contact">All contacts</Link>
              <Link to="/support">ICT Support</Link>
            </div>
          </div>
          <div className="ps-footer-bottom">
            <span>&copy; {new Date().getFullYear()} NAMETS. All rights reserved.</span>
            <span className="ps-footer-motto">“Technology for Creative Islamic Life”</span>
            <span className="ps-footer-legal">
              <Link to="/terms">Terms</Link>
              <Link to="/privacy">Privacy</Link>
            </span>
          </div>
        </footer>
      </div>
    </div>
  )
}
