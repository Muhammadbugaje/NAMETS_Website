import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import Icon from './Icon'
import './islam.css'
import './prophetsExperience.css'
import './studyhubPolish.css'

const TABS: { to: string; label: string; icon: string; end?: boolean }[] = [
  { to: '/islam', label: 'Hub', icon: 'sparkle', end: true },
  { to: '/islam/quran', label: 'Quran', icon: 'book-open' },
  { to: '/islam/hadith', label: 'Hadith', icon: 'scroll' },
  { to: '/islam/prophets', label: 'Prophets', icon: 'users' },
  { to: '/islam/sirah', label: 'Sirah', icon: 'route' },
  { to: '/islam/duas', label: 'Duas', icon: 'hands' },
  { to: '/islam/studyhub', label: 'Study Hub', icon: 'graduation' },
  { to: '/islam/miracles', label: 'Miracles', icon: 'sparkle' },
  { to: '/islam/sources', label: 'Sources', icon: 'info' },
]

/** Shared chrome for every Islam Center route. */
export default function IslamShell() {
  // Scroll position (incl. Back restoration) is owned by Layout.
  const { pathname } = useLocation()
  const isStudyHub = pathname.startsWith('/islam/studyhub')
  // The story reader is an immersive reading surface with its own top bar.
  const isStory = pathname.startsWith('/islam/prophets/')
  // Lessons are a focused reader; on phones their own hero replaces the banner.
  const isLesson = pathname.startsWith('/islam/lesson/')
  const trackRef = useRef<HTMLDivElement>(null)

  // On a phone the nine tabs are wider than the screen. Park the active tab
  // left-aligned inside the track padding; the 26px edge fade then covers
  // the tail of the previous tab instead of showing a stray half-word.
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const active = track.querySelector<HTMLElement>('.islam-tab.is-active')
    if (!active) return
    track.scrollTo({ left: Math.max(0, active.offsetLeft - 12), behavior: 'smooth' })
  }, [pathname])

  // The reader owns the phone screen: the marketing header would otherwise
  // sit on top of its sticky title bar and hide the chapter picker.
  useEffect(() => {
    document.body.classList.toggle('islam-story', isStory)
    return () => { document.body.classList.remove('islam-story') }
  }, [isStory])

  return (
    <div className={`islam-app${isStudyHub ? ' is-studyhub' : ''}${isStory ? ' is-story' : ''}${isLesson ? ' is-lesson' : ''}`}>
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
        <div className="islam-tabs-track" ref={trackRef}>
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
