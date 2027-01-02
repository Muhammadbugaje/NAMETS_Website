import { ReactNode, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import gsap from 'gsap'
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { cancelSmoothScroll, recallScroll, rememberScroll, restoreScroll } from '../lib/scrollMemory'
import { useAuth } from '../lib/auth'
import { cacheAge, prefetch, readCache, userCacheKey, writeCache } from '../lib/cache'
import {
  api, apiAbout, apiBusiness, apiCompetitionResults, apiDonations,
  apiContact, apiExecutives, apiGallery, apiHome, apiLostFound, apiMosque, apiPatrons,
  apiPrayerTimes, apiQuestions, apiResources, apiSaveSettings, apiSettings,
  apiWorkspaceProfile, SettingsPayload, WorkspaceProfile,
} from '../lib/api'
import { applyUiPrefs, UiPrefs } from '../lib/prefs'
import { runThemeReveal } from '../lib/themeReveal'
import { I18nProvider, LANGUAGES, LangCode, useI18n } from '../lib/i18n'
import { useAuthModal } from './SignInModal'
import NotificationBell from './NotificationBell'
import PrayerBar from './PrayerBar'
import TopLoader from './TopLoader'
import NametsWordmark from './NametsWordmark'
import { phone } from '../native/phone'
import { isApp } from '../native/bridge'

type ProfileMini = WorkspaceProfile

/** Signed-in member pages render the unified MemberShell (its own sidebar,
    top bar, mobile drawer and footer) instead of the public site header and
    footer. Keeping the list here guarantees the global chrome never wraps a
    member page, so there is never a second nav bar or duplicate toggle. */
const MEMBER_ROUTE_PREFIXES = [
  '/profile', '/dashboard', '/settings', '/admin', '/tutor/cbt',
  '/notifications', '/messages', '/tasks', '/exco', '/memos',
  '/cbt-studio', '/islam-studio', '/settings-studio',
  '/executives-studio', '/roles-studio',
]

function isMemberRoute(pathname: string): boolean {
  return MEMBER_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + '/'))
}

/** Replays a soft fade/rise on every route change without remounting the
    page (so in-page state such as Qur'an playback survives navigation). */
const DETAIL_ROUTE_RE = /^\/(events|announcements|academics\/courses|academics\/exams|gallery|executives|patrons|developers|articles|magazines|islam|mosque)\/[^/]+/

function RouteFade({ children, pathname, variant }: { children: ReactNode; pathname: string; variant?: 'profile' }) {
  const ref = useRef<HTMLDivElement>(null)
  const isDetail = DETAIL_ROUTE_RE.test(pathname)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.classList.remove('route-fade', 'gsap-managed', 'route-fade--detail')
    if (phone) return // the app slides its pages instead
    void el.offsetWidth
    el.classList.add('route-fade')
    if (isDetail) el.classList.add('route-fade--detail')

    const root = document.documentElement
    let reduce = false
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { /* noop */ }
    if (reduce || root.getAttribute('data-motion') === 'off' || root.getAttribute('data-motion') === 'reduced') return
    // Member shells host a position:fixed drawer; keep their entrance fade-only.
    if (variant === 'profile') return
    if (typeof gsap === 'undefined') return

    el.classList.add('gsap-managed')
    const ctx = gsap.context(() => {
      gsap.fromTo(el, {
        opacity: 0, y: isDetail ? 20 : 12, scale: isDetail ? .994 : 1,
      }, {
        opacity: 1, y: 0, scale: 1,
        duration: isDetail ? .66 : .54, ease: 'power3.out',
        clearProps: 'transform,opacity',
      })
      const hero = el.querySelectorAll<HTMLElement>(
        ':scope > .page-hero, :scope > .page-her, :scope > .hero-carousel, :scope > .page-header, :scope > .acad-hero, :scope > .container > .page-header')
      if (hero.length) {
        gsap.fromTo(hero, { opacity: 0, y: 26, scale: .985 }, {
          opacity: 1, y: 0, scale: 1, duration: .78, ease: 'power3.out',
          stagger: .07, delay: .04, clearProps: 'transform,opacity',
        })
      }
      if (isDetail) {
        const head = el.querySelectorAll<HTMLElement>('.detail-hero-head, .page-header, .acad-hero')
        if (head.length) {
          gsap.fromTo(head, { opacity: 0, y: 22 }, {
            opacity: 1, y: 0, duration: .7, ease: 'power3.out',
            clearProps: 'transform,opacity',
          })
        }
      }
    }, el)
    return () => { ctx.revert() }
  }, [pathname, variant, isDetail])
  const cls = variant === 'profile' ? 'route-fade route-fade--profile' : 'route-fade'
  return <div ref={ref} className={cls}>{children}</div>
}

function initials(name: string, email: string): string {
  const words = (name || '').trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase()
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (email[0] || '?').toUpperCase()
}

function MenuIcon({ kind }: { kind: 'home' | 'user' | 'settings' | 'shield' | 'book' | 'data' | 'building' | 'logout' }) {
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const }
  switch (kind) {
    case 'home': return <svg {...common}><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.8V21h13V9.8"/><path d="M10 21v-5h4v5"/></svg>
    case 'user': return <svg {...common}><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
    case 'settings': return <svg {...common}><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2.1-1.6-1.8-3.1-2.4 1a7 7 0 0 0-1.7-1l-.3-2.6h-3.6l-.3 2.6c-.6.2-1.2.6-1.7 1l-2.4-1-1.8 3.1L5.1 11a7 7 0 0 0 0 2l-2.1 1.6 1.8 3.1 2.4-1c.5.4 1.1.8 1.7 1l.3 2.6h3.6l.3-2.6c.6-.2 1.2-.6 1.7-1l2.4 1 1.8-3.1L18.9 13c.1-.3.1-.7.1-1Z"/></svg>
    case 'shield': return <svg {...common}><path d="M12 3 20 6v5c0 5.25-3.4 8.74-8 10-4.6-1.26-8-4.75-8-10V6l8-3Z"/><path d="m9 12 2 2 4-5"/></svg>
    case 'book': return <svg {...common}><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v14H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 6.5v14A2.5 2.5 0 0 1 6.5 18H20"/></svg>
    case 'data': return <svg {...common}><ellipse cx="12" cy="5" rx="7" ry="2.5"/><path d="M5 5v7c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V5"/><path d="M5 12v7c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-7"/></svg>
    case 'building': return <svg {...common}><path d="M4 21h16"/><path d="M7 21V7l5-3 5 3v14"/><path d="M9 10h2m2 0h2M9 14h2m2 0h2"/></svg>
    case 'logout': return <svg {...common}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>
  }
}

function UserMenu({ profile, email, onSignOut }: {
  profile: ProfileMini | null
  email: string
  onSignOut: () => void
}) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const wrapRef = useRef<HTMLSpanElement>(null)
  const name = profile?.full_name || email
  const pct = profile?.profile_completion ?? 0
  const isAdmin = Boolean(profile?.can_assign_offices)
  const isExco = Boolean(profile?.is_exco || isAdmin || profile?.can_manage_support)

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [])

  useEffect(() => {
    if (open) { setMounted(true); return }
    const t = window.setTimeout(() => setMounted(false), 180)
    return () => window.clearTimeout(t)
  }, [open])

  const close = () => setOpen(false)

  return (
    <span className={`menu-wrap user-menu-wrap topbar-menu-wrap${open ? ' is-open' : ''}`} ref={wrapRef}>
      <button type="button" className="avatar-btn topbar-avatar" aria-label="Your account menu"
              aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}
              title={name}>
        {initials(name, email)}
      </button>
      {mounted && (
        <div className={`menu-pop user-pop${open ? ' is-open' : ''}`} role="menu" aria-hidden={!open}>
          <div className="user-pop-head">
            <span className="avatar-btn avatar-static" aria-hidden="true">{initials(name, email)}</span>
            <span className="user-pop-id">
              <strong>{name}</strong>
              <span>{email}</span>
            </span>
          </div>
          <div className="user-pop-progress">
            <div className="user-pop-progress-row">
              <span>Profile complete</span>
              <strong>{pct}%</strong>
            </div>
            <span className="user-pop-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
            {pct < 100 && (
              <Link to="/profile" onClick={close} className="user-pop-complete">Complete your profile</Link>
            )}
          </div>
          <nav className="user-pop-items" aria-label="Account">
            <Link to="/dashboard" onClick={close} className="user-pop-item"><span className="user-pop-ico"><MenuIcon kind="home" /></span><span>My Dashboard</span></Link>
            <Link to="/profile" onClick={close} className="user-pop-item"><span className="user-pop-ico"><MenuIcon kind="user" /></span><span>Edit Profile</span></Link>
            <Link to="/settings" onClick={close} className="user-pop-item"><span className="user-pop-ico"><MenuIcon kind="settings" /></span><span>Settings</span></Link>
            {(isAdmin || isExco) && <div className="user-pop-divider" role="separator" />}
            {isAdmin && <Link to="/admin/members" onClick={close} className="user-pop-item"><span className="user-pop-ico"><MenuIcon kind="shield" /></span><span>Manage Members</span></Link>}
            {isAdmin && <Link to="/admin/tutorials" onClick={close} className="user-pop-item"><span className="user-pop-ico"><MenuIcon kind="book" /></span><span>Tutorial Rosters</span></Link>}
            {isAdmin && <Link to="/admin/data" onClick={close} className="user-pop-item"><span className="user-pop-ico"><MenuIcon kind="data" /></span><span>Data Centre</span></Link>}
            {isExco && <a href="/dashboard/" className="user-pop-item"><span className="user-pop-ico"><MenuIcon kind="building" /></span><span>NAMETS Exco Dashboard</span></a>}
          </nav>
          <div className="user-pop-footer">
            <button type="button" className="user-pop-signout" onClick={() => { close(); onSignOut() }}>
              <span className="user-pop-ico"><MenuIcon kind="logout" /></span>
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </span>
  )
}

function ThemeToggle({ className = '' }: { className?: string }) {
  const { user } = useAuth()
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark')

  useEffect(() => {
    const root = document.documentElement
    const obs = new MutationObserver(
      () => setDark(root.getAttribute('data-theme') === 'dark'))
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
    <button type="button" className={`icon-btn theme-toggle-btn${className ? ' ' + className : ''}`} onClick={toggle}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={dark ? 'Light theme' : 'Dark theme'}>
      {dark ? (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  )
}

// Warm the data cache as soon as the user hovers a nav link.
// key must equal the cache key the page itself uses
const PREFETCH: Record<string, { key: string; load: () => Promise<unknown> }> = {
  '/': { key: 'home', load: () => apiHome() },
  '/events': { key: 'events', load: async () => { const [up, past] = await Promise.all([api.events('upcoming'), api.events('past')]); return [...up.results, ...past.results] } },
  '/announcements': { key: 'announcements', load: async () => (await api.announcements()).results },
  '/academics': { key: 'academics-courses', load: () => api.courses() },
  '/patrons': { key: 'patrons', load: () => apiPatrons() },
  '/executives': { key: 'executives', load: () => apiExecutives() },
  '/about': { key: 'about', load: () => apiAbout() },
  '/questions': { key: 'questions', load: () => apiQuestions() },
  '/gallery': { key: 'gallery', load: () => apiGallery() },
  '/lostfound': { key: 'lostfound', load: () => apiLostFound() },
  '/mosque': { key: 'mosque', load: () => apiMosque() },
  '/contact': { key: 'contact', load: () => apiContact() },
  '/prayer-times': { key: 'prayer-times', load: () => apiPrayerTimes() },
  '/business': { key: 'business', load: () => apiBusiness() },
  '/donations': { key: 'donations', load: () => apiDonations() },
  '/competition-results': { key: 'competition-results', load: () => apiCompetitionResults() },
  '/resources': { key: 'resources', load: () => apiResources('') },
}

type NavLink = { label: string; to?: string; href?: string; compact?: boolean }
type NavGroup = { label: string; to?: string; children: NavLink[]; compact?: boolean }

const NAV: (NavGroup | NavLink)[] = [
  { label: 'Home', to: '/' },
  {
    label: 'About',
    to: '/about',
    children: [
      { label: 'About NAMETS', to: '/about' },
      { label: 'Awards & Certificates', to: '/awards' },
      { label: 'Student Guide', to: '/guide' },
      { label: 'Executives', to: '/executives' },
      { label: 'Patrons', to: '/patrons' },
      { label: 'Developers', to: '/developers' },
    ],
  },
  { label: 'Announcements', to: '/announcements', compact: false },
  { label: 'Events', to: '/events' },
  {
    label: 'Academics',
    to: '/academics',
    children: [
      { label: 'Tutorials', to: '/academics/tutorials' },
      { label: 'Islamiyya', to: '/academics/islamiyya' },
      { label: 'CBT Test', to: '/academics/cbt' },
      { label: 'Competition Results', to: '/competition-results' },
      { label: 'More Resources', to: '/resources' },
      { label: 'Library', to: '/academics/library' },
    ],
  },
  {
    label: 'Islam Center',
    to: '/islam',
    children: [
      { label: 'Islam Hub', to: '/islam' },
      { label: 'Quran', to: '/islam/quran' },
      { label: 'Hadith', to: '/islam/hadith' },
      { label: 'Study Hub', to: '/islam/studyhub' },
      { label: 'Arabic letters', to: '/islam/letters' },
      { label: 'Tajweed course', to: '/islam/tajweed' },
      { label: 'Miracles', to: '/islam/miracles' },
      { label: 'Duas & Dhikr', to: '/islam/duas' },
      { label: 'Sirah & History', to: '/islam/sirah' },
      { label: 'The Prophets', to: '/islam/prophets' },
      { label: 'Sources & Credits', to: '/islam/sources' },
    ],
  },
  { label: 'Lost & Found', to: '/lostfound', compact: false },
  { label: 'Business', to: '/business' },
  { label: 'Gallery', to: '/gallery', compact: false },
  { label: 'Mosque', to: '/mosque', compact: false },
]

/** Secondary destinations fold into a "More" menu on narrower desktops. */
const MORE_NAV: NavLink[] = NAV.flatMap((item): NavLink[] => {
  if (item.compact !== false) return []
  if ('children' in item && item.children) return [{ label: item.label, to: item.to }]
  return [item as NavLink]
})

/** Flat mobile drawer navigation (restored pre-redesign layout). */
const DRAWER: NavLink[] = [
  { label: 'Home', to: '/' },
  { label: 'Islam Center', to: '/islam' },
  { label: 'Events', to: '/events' },
  { label: 'Announcements', to: '/announcements' },
  { label: 'Awards', to: '/awards' },
  { label: 'Academics', to: '/academics' },
  { label: 'Business', to: '/business' },
  { label: 'Prayer Times', to: '/prayer-times' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'About', to: '/about' },
  { label: 'Mosque', to: '/mosque' },
  { label: 'Contact', to: '/contact' },
  { label: 'Developers', to: '/developers' },
  { label: 'Student Guide', to: '/guide' },
  // The website has these at the foot of each page.
  ...(isApp ? [{ label: 'Lost & Found', to: '/lostfound' }, { label: 'Support', to: '/support' }] : []),
]

function isActivePath(pathname: string, to?: string): boolean {
  if (!to) return false
  if (to === '/') return pathname === '/'
  return pathname === to || pathname.startsWith(to + '/')
}

function TopNavLink({ item, className = '', onNavigate, active: forceActive }: {
  item: NavLink; className?: string; onNavigate?: () => void; active?: boolean
}) {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const exactActive = isActivePath(pathname, item.to)
  const active = forceActive ?? exactActive
  const warm = item.to ? PREFETCH[item.to] : undefined
  const cls = `${className}${active ? ' is-active' : ''}`.trim()
  if (item.to) {
    return (
      <Link to={item.to} className={cls} onClick={onNavigate}
            aria-current={exactActive ? 'page' : undefined}
            onMouseEnter={() => warm && prefetch(warm.key, warm.load)}
            onTouchStart={() => warm && prefetch(warm.key, warm.load)}>{t(item.label)}</Link>
    )
  }
  return <a href={item.href} className={cls} onClick={onNavigate}>{t(item.label)}</a>
}

function NavGroupItem({ item, variant = 'bar', className = '', onNavigate }: {
  item: NavGroup; variant?: 'bar' | 'more'; className?: string; onNavigate?: () => void
}) {
  const { t } = useI18n()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const hoverOpened = useRef(false)
  const selfActive = isActivePath(pathname, item.to)
  const childActive = item.children.some((c) => isActivePath(pathname, c.to))
  const active = selfActive || childActive
  const wide = item.children.length > 5

  useEffect(() => { setOpen(false) }, [pathname])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector<HTMLElement>('.topbar-group-main, .topbar-more-btn')?.focus()
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const closeAndNavigate = () => { setOpen(false); onNavigate?.() }
  const hoverProps = {
    onPointerEnter: (e: ReactPointerEvent) => {
      if (e.pointerType !== 'mouse') return
      hoverOpened.current = true
      setOpen(true)
    },
    onPointerLeave: (e: ReactPointerEvent) => {
      if (e.pointerType !== 'mouse') return
      hoverOpened.current = false
      setOpen(false)
    },
  }
  const toggleOpen = () => {
    // The first click on a menu already opened by hover should keep it open
    // instead of immediately closing it; a second click (or moving away) closes.
    if (hoverOpened.current) {
      hoverOpened.current = false
      setOpen(true)
      return
    }
    setOpen((v) => !v)
  }

  if (variant === 'more') {
    return (
      <div ref={ref}
           className={`topbar-group topbar-group--more${open ? ' is-open' : ''}${active ? ' is-active' : ''} ${className}`.trim()}
           {...hoverProps}>
        <button type="button" className="topbar-link topbar-more-btn" aria-haspopup="menu"
                aria-expanded={open} onClick={toggleOpen}>
          {t(item.label)}
          <svg className="topbar-caret-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        {open && (
          <div className="topbar-pop topbar-pop--more" role="menu" aria-label={t(item.label)}>
            {item.children.map((c) => (
              <TopNavLink key={c.label} item={c} className="topbar-pop-link" onNavigate={closeAndNavigate} />
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div ref={ref}
         className={`topbar-group${open ? ' is-open' : ''}${active ? ' is-active' : ''} ${className}`.trim()}
         {...hoverProps}>
      <div className="topbar-group-trigger">
        {item.to ? (
          <TopNavLink item={{ label: item.label, to: item.to }} className="topbar-link topbar-group-main"
                      active={active} onNavigate={closeAndNavigate} />
        ) : (
          <button type="button" className="topbar-link topbar-group-main" onClick={() => setOpen((v) => !v)}>
            {t(item.label)}
          </button>
        )}
        <button type="button" className={`topbar-caret${open ? ' is-open' : ''}`}
                aria-label={`${t(item.label)} menu`} aria-haspopup="menu" aria-expanded={open}
                onClick={toggleOpen}>
          <svg className="topbar-caret-ico" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </div>
      {open && (
        <div className={`topbar-pop${wide ? ' topbar-pop--wide' : ''}`} role="menu" aria-label={t(item.label)}>
          {item.children.map((c) => (
            <TopNavLink key={c.label} item={c} className="topbar-pop-link" onNavigate={closeAndNavigate} />
          ))}
        </div>
      )}
    </div>
  )
}

function NavLinkItem({ item, className, onNavigate }: {
  item: NavLink; className?: string; onNavigate?: () => void
}) {
  const { t } = useI18n()
  if (item.to) {
    const warm = PREFETCH[item.to]
    return <Link to={item.to} className={className} onClick={onNavigate}
      onMouseEnter={() => warm && prefetch(warm.key, warm.load)}
      onTouchStart={() => warm && prefetch(warm.key, warm.load)}>{t(item.label)}</Link>
  }
  return <a href={item.href} className={className} onClick={onNavigate}>{t(item.label)}</a>
}

function GlobeIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 3.9 5.7 3.9 9s-1.4 6.5-3.9 9c-2.5-2.5-3.9-5.7-3.9-9S9.5 5.5 12 3Z" />
    </svg>
  )
}

function LanguageMenu({ variant = 'header' }: { variant?: 'header' | 'drawer' | 'footer' }) {
  const { lang, setLang, t } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function choose(code: LangCode) {
    setLang(code)
    setOpen(false)
  }

  return (
    <div className={`lang-menu lang-menu-${variant}${open ? ' open' : ''}`} ref={ref}>
      <button
        type="button"
        className={variant === 'footer' ? 'lang-footer-btn' : variant === 'header' ? 'icon-btn topbar-icon lang-trigger' : 'icon-btn lang-trigger'}
        aria-label={`${t('Language')}: ${t('Choose a language')}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={t('Choose a language')}
        onClick={() => setOpen((v) => !v)}
      >
        <GlobeIcon size={variant === 'footer' ? 16 : 18} />
        {variant === 'footer' && <span>{LANGUAGES.find((l) => l.code === lang)?.label}</span>}
      </button>
      {open && (
        <div className="lang-pop" role="listbox" aria-label={t('Choose a language')}>
          <span className="lang-pop-head"><GlobeIcon size={14} /> {t('Choose a language')}</span>
          <div className="lang-grid">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                role="option"
                aria-selected={l.code === lang}
                lang={l.code}
                className={`lang-option${l.code === lang ? ' active' : ''}`}
                onClick={() => choose(l.code)}
              >
                <span className="lang-flag" aria-hidden="true">{l.flag}</span>
                <span className="lang-names"><strong dir="auto">{l.label}</strong><small>{l.english}</small></span>
                {l.code === lang && <i className="fas fa-check" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function LayoutInner({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const [drawer, setDrawer] = useState(false)
  // Pulling a page down in the app opens it afresh.
  const [round, setRound] = useState(0)
  useEffect(() => {
    const again = () => setRound((n) => n + 1)
    window.addEventListener('namets:refresh', again)
    return () => window.removeEventListener('namets:refresh', again)
  }, [])
  const location = useLocation()
  const navigate = useNavigate()
  const { pathname, search } = location
  const navigationType = useNavigationType()
  const urlNow = `${pathname}${search}`
  const urlRef = useRef(urlNow)
  urlRef.current = urlNow
  /** True while an eased restore is gliding; during that window scroll events
      are the animation's own and must not overwrite the remembered offset. */
  const restoringRef = useRef(false)
  const { user, ready, signOut } = useAuth()
  const { openSignIn } = useAuthModal()
  const [profileMini, setProfileMini] = useState<ProfileMini | null>(null)
  const isHome = pathname === '/'
  const [homeScrolled, setHomeScrolled] = useState(false)

  // Homepage topbar floats over the hero; once the page scrolls it condenses
  // into a frosted light/dark bar so it stays readable over light sections.
  useEffect(() => {
    if (!isHome) { setHomeScrolled(false); return }
    const onScroll = () => setHomeScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [isHome])

  // Lightweight identity for the avatar menu (name, completeness, admin flags).
  useEffect(() => {
    if (!user) { setProfileMini(null); return }
    let alive = true
    apiWorkspaceProfile()
      .then((d) => {
        if (!alive) return
        setProfileMini(d.profile)
        try { localStorage.setItem('namets.displayName', d.profile.full_name || '') } catch { /* noop */ }
      })
      .catch(() => {})
    return () => { alive = false }
  }, [user])

  // Data for routes is warmed on hover/touch (and read from the persistent
  // cache on repeat visits). Warming all 18 routes after first paint caused a
  // burst of background requests that competed with the visible page, so the
  // visible page always goes first.

  // Remember where the reader was on every URL; browser Back/Forward
  // (POP) returns to that exact spot, fresh navigations land at the top,
  // and in-page query changes (pagination/filters) keep position.
  useEffect(() => {
    try { window.history.scrollRestoration = 'manual' } catch { /* ignore */ }

    let raf = 0
    const rememberNow = () => {
      if (restoringRef.current) return
      rememberScroll(urlRef.current, window.scrollY)
    }
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(rememberNow)
    }

    /* Explicit in-app Back-to-list links must restore, not always scroll top.
       Browser Back already uses POP; ordinary Links inside the app are PUSH.
       We mark just those links with location.state.restoreScroll. */
    const BACK_CLASS = /(^|\s)(back-link|btn-back|bd-back|lf-back-link|pth-reader-back|hadith-nav-list|auth-back-home|back-home)(\s|$)/i
    const BACK_TEXT = /(^|\s)(back\s+to\b|back\s*$|all\s+\w+|return\s+to\b|prophets\s*$)/i
    const BACK_ARROW = /^(←|<-|‹|←)\s*/
    const routerUrl = (a: HTMLAnchorElement): string | null => {
      const raw = a.getAttribute('href') || ''
      if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:')) return null
      let u: URL
      try { u = new URL(raw, window.location.href) } catch { return null }
      if (u.origin !== window.location.origin) return null
      let path = u.pathname
      const appBase = '/app'
      if (path.startsWith(appBase + '/')) path = path.slice(appBase.length)
      else if (path === appBase) path = '/'
      return `${path}${u.search}${u.hash}`
    }
    const isBackLink = (a: HTMLAnchorElement) => {
      const text = (a.textContent || '').replace(/\s+/g, ' ').trim().replace(BACK_ARROW, '')
      const cls = String(a.getAttribute('class') || '')
      return BACK_CLASS.test(cls) || BACK_TEXT.test(text) || /back/i.test(cls)
    }
    const onDocClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const target = e.target as Element | null
      const a = target?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return
      if (!isBackLink(a)) return
      const dest = routerUrl(a)
      if (!dest) return
      // Only take over when there is a remembered list position to restore.
      const remembered = recallScroll(dest)
      if (remembered <= 0) return
      rememberScroll(urlRef.current, window.scrollY)
      e.preventDefault()
      e.stopPropagation()
      navigate(dest, { state: { restoreScroll: true, restoreScrollY: remembered } })
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('click', onDocClick, true)
    return () => {
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('click', onDocClick, true)
      cancelAnimationFrame(raf)
    }
  }, [navigate])

  // Restore positions on Back/Forward (POP) or explicit "back to list" links.
  // A short eased glide replaces the old retry loop, and it yields instantly
  // to any tap, scroll or keypress so the page never fights the reader.
  useEffect(() => {
    setDrawer(false)
    if (window.location.hash) return
    const url = `${pathname}${search}`
    const state = (location.state ?? null) as { restoreScroll?: boolean; restoreScrollY?: number } | null
    const jumpTop = () => {
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior }) }
      catch { window.scrollTo(0, 0) }
    }
    const startRestore = (y: number) => {
      if (y <= 0) { jumpTop(); return }
      restoringRef.current = true
      restoreScroll(y, () => { restoringRef.current = false }, () => { restoringRef.current = false })
    }
    cancelSmoothScroll()
    restoringRef.current = false
    if (navigationType === 'POP') {
      startRestore(recallScroll(url))
    } else if (navigationType === 'PUSH' && state?.restoreScroll === true) {
      const remembered = typeof state.restoreScrollY === 'number' ? state.restoreScrollY : recallScroll(url)
      startRestore(remembered)
    } else if (navigationType === 'PUSH') {
      jumpTop()
    }
    return () => {
      cancelSmoothScroll()
      restoringRef.current = false
    }
  }, [pathname, search, navigationType, location.state])

  // Mobile menu: lock body scroll while open, close with Escape.
  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false) }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.classList.add('nav-drawer-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      document.body.classList.remove('nav-drawer-open')
    }
  }, [drawer])

  // Signed-in appearance follows the account; guests keep their local choice.
  // Uses the shared user settings cache: paint at once, refetch only when old.
  useEffect(() => {
    if (!ready || !user) return
    const key = userCacheKey(user.email, 'settings')
    const cached = readCache<SettingsPayload>(key)
    if (cached?.ui) applyUiPrefs(cached.ui)
    const age = cacheAge(key)
    if (cached && age !== null && age < 5 * 60_000) return
    apiSettings().then((s) => {
      writeCache(key, s)
      applyUiPrefs(s.ui)
    }).catch(() => {})
  }, [ready, user])

  if (isMemberRoute(pathname)) {
    return (
      <>
        <TopLoader />
        <div id="scroll-progress" aria-hidden="true"></div>
        <RouteFade key={round} pathname={pathname} variant="profile">{children}</RouteFade>
      </>
    )
  }

  return (
    <>
      <TopLoader />
      <div id="scroll-progress" aria-hidden="true"></div>
      <div className={isHome
        ? `home-top-chrome${homeScrolled ? ' is-scrolled' : ''}`
        : 'site-top-chrome-passthrough'}>
      {isHome && <PrayerBar />}
      <header className="site-header namets-topbar">
        <div className="topbar-inner">
          {phone && <button type="button" className="app-back" aria-label="Back" onClick={() => window.dispatchEvent(new Event('namets:back'))}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>}
          <Link to="/" className="topbar-brand" aria-label="NAMETS home">
            <span className="brand-logo has-dark topbar-brand-mark">
              <img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light" alt="" />
              <img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark" alt="" />
            </span>
            <NametsWordmark className="topbar-brand-wordmark" />
          </Link>

          <nav className="topbar-nav" aria-label="Main navigation">
            {NAV.map((item) => {
              if ('children' in item && item.children) {
                return (
                  <NavGroupItem key={item.label} item={item}
                    className={`topbar-item${item.compact === false ? ' topbar-item--extra' : ''}`} />
                )
              }
              const link = item as NavLink
              return (
                <TopNavLink key={link.label} item={link}
                  className={`topbar-link topbar-item${link.compact === false ? ' topbar-item--extra' : ''}`} />
              )
            })}
            <NavGroupItem item={{ label: 'More', children: MORE_NAV }} variant="more" className="topbar-more" />
          </nav>

          <div className="topbar-actions">
            <LanguageMenu variant="header" />
            <ThemeToggle className="topbar-icon" />
            {ready && user && (
              <>
                <NotificationBell />
                <span className="topbar-divider" aria-hidden="true" />
                <Link to="/dashboard" className="topbar-cta topbar-cta--gold">{t('Dashboard')}</Link>
                <UserMenu profile={profileMini} email={user.email || ''} onSignOut={signOut} />
              </>
            )}
            {ready && !user && (
              <>
                <span className="topbar-divider" aria-hidden="true" />
                <Link to="/signup" className="topbar-cta topbar-cta--ghost">{t('Join NAMETS')}</Link>
                <button type="button" className="topbar-cta topbar-cta--primary" onClick={openSignIn}>
                  {t('Sign in')}
                </button>
              </>
            )}
          </div>

          <button type="button" className={`menu-btn hamburger${drawer ? ' open' : ''}`}
                  aria-label={drawer ? 'Close menu' : 'Open menu'} aria-expanded={drawer}
                  aria-controls="namets-drawer" onClick={() => setDrawer((v) => !v)}>
            <span className="hamburger-line" aria-hidden="true" />
            <span className="hamburger-line" aria-hidden="true" />
            <span className="hamburger-line" aria-hidden="true" />
          </button>
        </div>
      </header>
      </div>

      <div className={`drawer-overlay ${drawer ? 'open' : ''}`}
           onClick={() => setDrawer(false)} aria-hidden="true"></div>
      <aside id="namets-drawer" className={`drawer${drawer ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label="Menu">
        <div className="drawer-header">
          <span className="logo">
            <span className="brand-logo has-dark"><img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light logo-icon" alt="" /><img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark logo-icon" alt="" /></span>
            <NametsWordmark className="drawer-brand-wordmark" />
          </span>
          <span className="drawer-header-actions">
            <span className="drawer-theme-mini" title="Light / dark theme"><ThemeToggle /></span>
            <button type="button" className="drawer-close" onClick={() => setDrawer(false)} aria-label="Close menu">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </span>
        </div>
        <div className="drawer-account">
          {user ? (<>
            <span className="drawer-account-id">
              <span className="avatar-btn avatar-static">{initials(profileMini?.full_name || user.email || '', user.email || '')}</span>
              <span className="drawer-account-text">
                <strong>{profileMini?.full_name || user.email}</strong>
                <span>{user.email}</span>
              </span>
            </span>
            <span className="drawer-account-actions">
              <Link to="/dashboard" className="drawer-pill drawer-pill--primary" onClick={() => setDrawer(false)}>{t('Dashboard')}</Link>
              <Link to="/profile" className="drawer-pill drawer-pill--ghost" onClick={() => setDrawer(false)}>{t('Profile')}</Link>
            </span>
          </>) : (<>
            <span className="drawer-account-id">
              <span className="drawer-account-text">
                <strong>{t('Assalamu Alaikum')}</strong>
                <span>{t('Sign in for your dashboard, results & reminders')}</span>
              </span>
            </span>
            <span className="drawer-account-actions">
              <button type="button" className="drawer-pill drawer-pill--primary"
                      onClick={() => { setDrawer(false); openSignIn() }}>{t('Sign in')}</button>
              <Link to="/signup" className="drawer-pill drawer-pill--ghost" onClick={() => setDrawer(false)}>{t('Create account')}</Link>
            </span>
          </>)}
        </div>
        <nav className="drawer-nav" aria-label="Mobile navigation">
          {DRAWER.map((d) => (
            <NavLinkItem key={d.label} item={d} className={pathname === d.to ? 'active' : undefined}
                         onNavigate={() => setDrawer(false)} />
          ))}
          {user && (
            <Link to="/settings" className={pathname === '/settings' ? 'active' : undefined}
                  onClick={() => setDrawer(false)}>{t('Settings')}</Link>
          )}
          {user && (
            <button type="button" className="drawer-signout-row"
                    onClick={() => { setDrawer(false); signOut() }}>
              <MenuIcon kind="logout" />
              <span>{t('Sign out')}</span>
            </button>
          )}
        </nav>
        <div className="drawer-footer">
          <p>{t('Assalamu Alaikum')}</p>
        </div>
      </aside>

      <main className={`main-content${isHome ? ' main-content--home' : ''}`}><div className="container"><RouteFade key={round} pathname={pathname}>{children}</RouteFade></div></main>

      <footer className="site-footer site-footer--premium">
        <div className="footer-aurora" aria-hidden="true" />
        <img className="footer-seal-wm" src="/static/images/logo/namets-watermark.svg" alt="" aria-hidden="true" />
        <div className="container footer-grid footer-grid--premium">
          <div className="footer-col footer-brand-col">
            <Link to="/" className="footer-brand-row" aria-label="NAMETS home">
              <img className="footer-brand-mark" src="/static/images/logo/namets-mark-light.svg" alt="" />
              <span>
                <h3 className="footer-heading">NAMETS</h3>
                <small>National Association of Muslim Engineering &amp; Technology Students</small>
              </span>
            </Link>
            <div className="footer-socials">
              <a href="mailto:nametsabu@gmail.com" aria-label="Email NAMETS"><i className="fas fa-envelope"></i></a>
              <a href="https://www.nametsabu.com.ng" target="_blank" rel="noreferrer" aria-label="Official NAMETS website"><i className="fas fa-globe"></i></a>
              <a href="https://www.google.com/maps/search/Ahmadu+Bello+University+Zaria" target="_blank" rel="noreferrer" aria-label="Find ABU Zaria on the map"><i className="fas fa-map-marker-alt"></i></a>
              <Link to="/guide" aria-label="Student guide"><i className="fas fa-book-open"></i></Link>
            </div>
            <div className="footer-lang"><LanguageMenu variant="footer" /></div>
          </div>
          <div className="footer-col">
            <h3 className="footer-heading">{t('Explore')}</h3>
            <ul>
              <li><Link to="/">{t('Home')}</Link></li>
              <li><Link to="/about">{t('About')}</Link></li>
              <li><Link to="/events">{t('Events')}</Link></li>
              <li><Link to="/announcements">{t('Announcements')}</Link></li>
              <li><Link to="/awards">{t('Awards & Certificates')}</Link></li>
              <li><Link to="/gallery">{t('Gallery')}</Link></li>
              <li><Link to="/mosque">{t('Mosque')}</Link></li>
              <li><Link to="/prayer-times">{t('Prayer Times')}</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h3 className="footer-heading">{t('Islam Center')}</h3>
            <ul>
              <li><Link to="/islam">{t('Islam Hub')}</Link></li>
              <li><Link to="/islam/quran">Qur’an</Link></li>
              <li><Link to="/islam/hadith">{t('Hadith')}</Link></li>
              <li><Link to="/islam/studyhub">{t('Study Hub')}</Link></li>
              <li><Link to="/islam/learn">{t('Learning Paths')}</Link></li>
              <li><Link to="/islam/duas">{t('Duas & Dhikr')}</Link></li>
              <li><Link to="/islam/prophets">{t('The Prophets')}</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h3 className="footer-heading">{t('Students')}</h3>
            <ul>
              <li><Link to="/academics">{t('Academics')}</Link></li>
              <li><Link to="/academics/tutorials">{t('Tutorials')}</Link></li>
              <li><Link to="/academics/islamiyya">{t('Islamiyya')}</Link></li>
              <li><Link to="/academics/cbt">CBT</Link></li>
              <li><Link to="/academics/library">{t('Library')}</Link></li>
              <li><Link to="/business">{t('Business')}</Link></li>
              <li><Link to="/lostfound">{t('Lost & Found')}</Link></li>
              <li><Link to="/support">{t('ICT Support')}</Link></li>
            </ul>
          </div>
          <div className="footer-col footer-contact-col">
            <h3 className="footer-heading">{t('Account')}</h3>
            <ul>
              <li><Link to="/login">{t('Sign In')}</Link></li>
              <li><Link to="/signup">{t('Register')}</Link></li>
              <li><Link to="/dashboard">{t('My Dashboard')}</Link></li>
              <li><Link to="/profile">{t('Complete Profile')}</Link></li>
              <li><Link to="/guide">{t('Student Guide')}</Link></li>
              <li><Link to="/tutorial-videos">Tutorial Videos</Link></li>
            </ul>
            <h3 className="footer-heading footer-heading--contact">{t('Contact')}</h3>
            <p>Faculty of Engineering, Main Campus<br />Ahmadu Bello University, Zaria</p>
            <p>
              <a href="mailto:nametsabu@gmail.com">nametsabu@gmail.com</a><br />
              <Link to="/contact">All contacts &amp; social media →</Link>
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="container footer-bottom-inner">
            <p>&copy; {new Date().getFullYear()} NAMETS. {t('All rights reserved.')}</p>
            <p className="footer-motto">“{t('Technology for Creative Islamic Life')}”</p>
            <p className="footer-legal">
              <Link to="/terms">{t('Terms of Service')}</Link>
              <span aria-hidden="true">·</span>
              <Link to="/privacy">{t('Privacy Policy')}</Link>
            </p>
          </div>
        </div>
      </footer>
    </>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <LayoutInner>{children}</LayoutInner>
      {phone && <phone.default />}
    </I18nProvider>
  )
}
