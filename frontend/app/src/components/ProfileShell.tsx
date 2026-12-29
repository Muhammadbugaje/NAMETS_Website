import { ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { applyUiPrefs, UiPrefs } from '../lib/prefs'
import { apiSaveSettings } from '../lib/api'

const SIDE_LINKS: { to: string; label: string; icon: string; end?: boolean }[] = [
  { to: '/', label: 'Home', icon: 'fas fa-house' },
  { to: '/dashboard', label: 'Dashboard', icon: 'fas fa-grip' },
  { to: '/profile', label: 'Profile', icon: 'fas fa-user' },
  { to: '/settings', label: 'Settings', icon: 'fas fa-gear' },
  { to: '/islam', label: 'Islam Center', icon: 'fas fa-mosque' },
  { to: '/academics', label: 'Academics', icon: 'fas fa-graduation-cap' },
  { to: '/events', label: 'Events', icon: 'fas fa-calendar-days' },
  { to: '/announcements', label: 'Announcements', icon: 'fas fa-bullhorn' },
  { to: '/awards', label: 'Awards', icon: 'fas fa-award' },
  { to: '/business', label: 'Business', icon: 'fas fa-bag-shopping' },
  { to: '/prayer-times', label: 'Prayer Times', icon: 'fas fa-clock' },
  { to: '/gallery', label: 'Gallery', icon: 'fas fa-images' },
  { to: '/about', label: 'About', icon: 'fas fa-circle-info' },
  { to: '/mosque', label: 'Mosque', icon: 'fas fa-place-of-worship' },
  { to: '/guide', label: 'Student Guide', icon: 'fas fa-compass' },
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
  function toggle() {
    const next = dark ? 'light' : 'dark'
    let stored: Partial<UiPrefs> = {}
    try { stored = JSON.parse(localStorage.getItem('namets.prefs') || '{}') } catch { /* noop */ }
    applyUiPrefs({ ...stored, theme: next as UiPrefs['theme'] })
    if (user) apiSaveSettings(undefined, { theme: next as UiPrefs['theme'] }).catch(() => {})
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

/**
 * Standalone premium shell for the public profile page. It deliberately does
 * NOT inherit the general site header/footer: it has its own liquid-glass
 * sidebar (which becomes the floating glass drawer on phones), its own slim
 * top bar and a bespoke premium footer.
 */
export default function ProfileShell({ name, email, children }: {
  name: string
  email: string
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const { user, signOut } = useAuth()
  const [drawer, setDrawer] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  const displayName = name || user?.user_metadata?.full_name as string || email || user?.email || 'NAMETS Member'
  const displayEmail = email || user?.email || ''
  const initials = (displayName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase()

  useEffect(() => { setDrawer(false) }, [pathname])

  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false) }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.setTimeout(() => closeRef.current?.focus?.(), 80)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [drawer])

  async function handleSignOut() {
    setDrawer(false)
    await signOut()
  }

  return (
    <div className={`ps-shell${drawer ? ' ps-drawer-open' : ''}`}>
      <div className={`ps-overlay${drawer ? ' open' : ''}`} onClick={() => setDrawer(false)} aria-hidden="true" />

      <aside id="ps-sidebar" className={`ps-side${drawer ? ' open' : ''}`} role="dialog" aria-modal={drawer ? 'true' : undefined} aria-label="Profile navigation">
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
            <Link to="/dashboard" className="ps-pill ps-pill--primary">Dashboard</Link>
            <Link to="/profile" className="ps-pill ps-pill--ghost is-current" aria-current="page">Profile</Link>
          </span>
        </div>

        <nav className="ps-side-nav" aria-label="Profile pages">
          {SIDE_LINKS.map((l) => (
            <Link key={l.to} to={l.to}
                  className={`ps-side-link${pathname === l.to || (l.to !== '/' && pathname.startsWith(l.to + '/')) ? ' active' : ''}`}
                  onClick={() => setDrawer(false)}>
              <i className={l.icon} aria-hidden="true" />
              <span>{l.label}</span>
            </Link>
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
          <button type="button" className="ps-menu-btn" aria-label="Open profile menu"
                  aria-controls="ps-sidebar" aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <span className="ps-menu-bars" aria-hidden="true"><span /><span /><span /></span>
          </button>
          <Link to="/" className="ps-topbar-brand" aria-label="NAMETS home">
            <span className="brand-logo has-dark">
              <img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light" alt="" />
              <img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark" alt="" />
            </span>
            <strong>NAMETS</strong>
          </Link>
          <div className="ps-topbar-title">
            <small>Member profile</small>
            <strong>My Profile</strong>
          </div>
          <div className="ps-topbar-actions">
            <Link to="/" className="ps-top-btn ps-top-btn--ghost"><i className="fas fa-house" aria-hidden="true" /> <span>Home</span></Link>
            <Link to="/dashboard" className="ps-top-btn ps-top-btn--primary"><i className="fas fa-grip" aria-hidden="true" /> <span>Dashboard</span></Link>
            <ThemeButton />
          </div>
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
