import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Icon from './Icon'
import './islam.css'

const TABS: { to: string; label: string; icon: string; end?: boolean }[] = [
  { to: '/islam', label: 'Hub', icon: 'sparkle', end: true },
  { to: '/islam/quran', label: 'Quran', icon: 'book-open' },
  { to: '/islam/hadith', label: 'Hadith', icon: 'scroll' },
  { to: '/islam/duas', label: 'Duas', icon: 'hands' },
  { to: '/islam/learn', label: 'Learn', icon: 'graduation' },
  { to: '/islam/sirah', label: 'Sirah', icon: 'route' },
  { to: '/islam/prophets', label: 'Prophets', icon: 'users' },
  { to: '/islam/tauheed', label: 'Tauheed', icon: 'compass' },
  { to: '/islam/fiqh', label: 'Fiqh', icon: 'scale' },
  { to: '/islam/tajweed', label: 'Tajweed', icon: 'wave' },
  { to: '/islam/sources', label: 'Sources', icon: 'info' },
]

/** Shared chrome for every Islam Center route. */
export default function IslamShell() {
  const { pathname } = useLocation()

  // Each Islam page starts at the top; a reader jump is handled inside the page.
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'auto' }) }, [pathname])

  return (
    <div className="islam-app">
      <header className="islam-masthead">
        <div className="islam-masthead-pattern" aria-hidden="true" />
        <div className="islam-masthead-inner">
          <div className="islam-masthead-mark" aria-hidden="true">
            <span className="islam-star">۞</span>
          </div>
          <div className="islam-masthead-copy">
            <span className="islam-eyebrow">NAMETS · Islam Center</span>
            <h1>Knowledge, with its source</h1>
            <p>
              Quran, hadith, sirah and structured study — every claim traceable,
              every module editable, every certificate earned.
            </p>
          </div>
          <div className="islam-masthead-arabic" aria-hidden="true" dir="rtl">
            <span>المركز الإسلامي</span>
            <small>وَقُل رَّبِّ زِدْنِي عِلْمًا</small>
          </div>
        </div>
      </header>

      <nav className="islam-tabs" aria-label="Islam Center sections">
        <div className="islam-tabs-track">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) => `islam-tab${isActive ? ' is-active' : ''}`}
            >
              <Icon name={t.icon} size={16} />
              <span>{t.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="islam-body">
        <Outlet />
      </div>

      <footer className="islam-foot">
        <div className="islam-foot-row">
          <span>
            Quran text: Tanzil (CC BY 3.0). Hadith: the nine collections, as distributed by
            the ISC <em>hadith-json</em> dataset. Duas: Hisn al-Muslim.
          </span>
          <NavLink to="/islam/sources">Full source register →</NavLink>
        </div>
        <p className="islam-foot-note">
          NAMETS is an academic society, not a fatwa authority. Fiqh entries name their
          school and reviewer; nothing here is machine-generated religious advice.
        </p>
      </footer>
    </div>
  )
}
