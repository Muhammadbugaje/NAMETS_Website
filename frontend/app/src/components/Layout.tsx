import { ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { prefetch, prefetchWhenIdle } from '../lib/cache'
import {
  api, apiAbout, apiExecutives, apiGallery, apiHome, apiLostFound, apiMosque,
  apiPatrons, apiPrayerTimes, apiQuestions, apiSettings,
} from '../lib/api'
import { applyUiPrefs } from '../lib/prefs'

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
  '/prayer-times': { key: 'prayer-times', load: () => apiPrayerTimes() },
}

const NAV = [
  { label: 'Home', to: '/' },
  {
    label: 'About',
    children: [
      { label: 'Executives', href: '/app/executives' },
      { label: 'Patrons', href: '/app/patrons' },
      { label: 'Developers', href: '/app/developers' },
    ],
  },
  { label: 'Announcements', to: '/announcements' },
  { label: 'Events', to: '/events' },
  {
    label: 'Academics',
    to: '/academics',
    children: [
      { label: 'Tutorials', href: '/academics/tutorials/' },
      { label: 'Islamiyya', href: '/academics/islamiyya/' },
      { label: 'CBT Test', href: '/academics/cbt/' },
      { label: 'Competition Results', href: '/academics/competition-results/' },
      { label: 'More Resources', href: '/academics/resources/' },
      { label: 'Library', href: '/academics/library/' },
    ],
  },
  { label: 'Lost & Found', to: '/lostfound' },
  { label: 'Business', href: '/business/' },
  { label: 'Q&A', to: '/questions' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Mosque', to: '/mosque' },
]

const DRAWER = [
  { label: 'Home', to: '/' },
  { label: 'Events', to: '/events' },
  { label: 'Announcements', to: '/announcements' },
  { label: 'Academics', href: '/academics/' },
  { label: 'Lost & Found', to: '/lostfound' },
  { label: 'Business', href: '/business/' },
  { label: 'Prayer Times', to: '/prayer-times' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'About', to: '/about' },
  { label: 'Mosque', to: '/mosque' },
  { label: 'Developers', href: '/app/developers' },
]

function NavItem({ item }: { item: (typeof NAV)[number] }) {
  if ('children' in item && item.children) {
    return (
      <div className="dropdown">
        <a href={item.children[0].href} className="dropbtn">{item.label}</a>
        <div className="dropdown-content">
          {item.children.map((c) => <a key={c.href} href={c.href}>{c.label}</a>)}
        </div>
      </div>
    )
  }
  if ('to' in item && item.to) {
    const warm = PREFETCH[item.to]
    return <Link to={item.to}
      onMouseEnter={() => warm && prefetch(warm.key, warm.load)}
      onTouchStart={() => warm && prefetch(warm.key, warm.load)}>{item.label}</Link>
  }
  return <a href={(item as { href: string }).href}>{item.label}</a>
}

export default function Layout({ children }: { children: ReactNode }) {
  const [drawer, setDrawer] = useState(false)
  const { user, ready, signOut } = useAuth()

  // After first paint, warm every main page so navigation is instant.
  useEffect(() => {
    prefetchWhenIdle(Object.values(PREFETCH).map(
      (t) => () => prefetch(t.key, t.load)))
  }, [])

  // Signed-in appearance follows the account; guests keep their local choice.
  useEffect(() => {
    if (!ready || !user) return
    apiSettings().then((s) => applyUiPrefs(s.ui)).catch(() => {})
  }, [ready, user])
  return (
    <>
      <div id="scroll-progress" aria-hidden="true"></div>
      <header className="site-header">
        <div className="container header-inner">
          <div>
            <Link to="/" className="logo">
              <img src="/static/images/Namets.jpg" className="logo-icon" alt="" />
              <span className="logo-text">NAMETS</span>
            </Link>
          </div>
          <nav className={`desktop-nav ${user ? 'signed-in' : ''}`} aria-label="Main navigation">
            {NAV.map((item) => <NavItem key={item.label} item={item} />)}
            {ready && (user ? (
              <span className="auth-nav">
                <Link to="/dashboard" className="nav-dashboard">Dashboard</Link>
                <Link to="/settings" className="nav-dashboard">Settings</Link>
                <button className="nav-signout" onClick={signOut}
                        title={user.email}>Sign out</button>
              </span>
            ) : (
              <Link to="/login" className="nav-signin">Sign in</Link>
            ))}
          </nav>
          <button className="menu-btn" aria-label="Open menu"
                  onClick={() => setDrawer(true)}>
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
        </div>
      </header>

      <div className={`drawer-overlay ${drawer ? 'open' : ''}`}
           onClick={() => setDrawer(false)} aria-hidden="true"></div>
      <aside className={`drawer ${drawer ? 'open' : ''}`} role="dialog" aria-modal="true">
        <div className="drawer-header">
          <span className="logo">
            <img src="/static/images/Namets.jpg" className="logo-icon" alt="" />
            <span>NAMETS</span>
          </span>
          <button className="drawer-close" onClick={() => setDrawer(false)} aria-label="Close menu">
            <img src="/static/images/close_nav.svg" alt="Close menu" style={{ width: 35, height: 30 }} />
          </button>
        </div>
        <nav className="drawer-nav">
          {DRAWER.map((d) => d.to
            ? <Link key={d.label} to={d.to} onClick={() => setDrawer(false)}>{d.label}</Link>
            : <a key={d.label} href={d.href}>{d.label}</a>)}
          {user
            ? <Link to="/dashboard" onClick={() => setDrawer(false)}>Dashboard</Link>
            : <Link to="/login" onClick={() => setDrawer(false)}>Sign in</Link>}
        </nav>
        <div className="drawer-footer"><p>Assalamu Alaikum</p></div>
      </aside>

      <main className="main-content"><div className="container">{children}</div></main>

      <footer className="site-footer card-reveal">
        <div className="container footer-grid">
          <div className="footer-col">
            <h3 className="footer-heading">NAMETS</h3>
            <p>The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.</p>
          </div>
          <div className="footer-col">
            <h3 className="footer-heading">Quick Links</h3>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><a href="/community/questions/">Q&amp;A</a></li>
              <li><a href="/community/about/">About</a></li>
              <li><Link to="/events">Events</Link></li>
              <li><a href="/gallery/">Gallery</a></li>
              <li><a href="/community/patrons/">Patrons</a></li>
              <li><a href="/communications/mosque/">Mosque</a></li>
              <li><a href="/community/executives/">Executive</a></li>
              <li><a href="/business/">Business</a></li>
              <li><a href="/communications/donations/">Donations</a></li>
              <li><a href="/academics/">Academics</a></li>
              <li><a href="/academics/cbt/">CBT Test</a></li>
              <li><a href="/community/developers/">Developers</a></li>
              <li><a href="/communications/unsubscribe/">Unsubscribe</a></li>
              <li><a href="/communications/prayer-times/">Prayer Times</a></li>
              <li><a href="/lostfound/">Lost &amp; Found</a></li>
              <li><Link to="/announcements">Announcements</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h3 className="footer-heading">Contact</h3>
            <p>Ahmadu Bello University, Faculty of Engineering, Main Campus</p>
            <p><a href="mailto:nametsabu@gmail.com">nametsabu@gmail.com</a> | <a href="mailto:namets.notifications@gmail.com">namets.notifications@gmail.com</a></p>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="container">
            <p>&copy; {new Date().getFullYear()} NAMETS. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </>
  )
}
