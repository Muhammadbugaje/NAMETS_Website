import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Icon from './Icon'
import '../../styles/IslamShell.css'
import './islam.css'
import './prophetsExperience.css'
import './studyhubPolish.css'
import './studyHubBase.css'

/* The Islam Center tab rail. Order is deliberate: study first, sources last.
   The hub itself is reached from the masthead, so it does not need a tab. */
const TABS: { to: string; label: string; icon: string }[] = [
  { to: '/islam/studyhub', label: 'Study Hub', icon: 'graduation' },
  { to: '/islam/quran', label: 'Quran', icon: 'book-open' },
  { to: '/islam/letters', label: 'Arabic letters', icon: 'pen' },
  { to: '/islam/tajweed', label: 'Tajweed', icon: 'mic' },
  { to: '/islam/hadith', label: 'Hadith', icon: 'scroll' },
  { to: '/islam/prophets', label: 'Prophets', icon: 'users' },
  { to: '/islam/sirah', label: 'Sirah', icon: 'route' },
  { to: '/islam/duas', label: 'Duas', icon: 'hands' },
  { to: '/islam/miracles', label: 'Miracles', icon: 'sparkle' },
  { to: '/islam/sources', label: 'Sources', icon: 'info' },
]

/** Shared chrome for every Islam Center route. */
export default function IslamShell() {
  // Scroll position (incl. Back restoration) is owned by Layout.
  const { pathname } = useLocation()
  const isHub = pathname === '/islam' || pathname === '/islam/'
  const isStudyHub = pathname.startsWith('/islam/studyhub')
  // The story reader is an immersive reading surface with its own top bar.
  const isStory = pathname.startsWith('/islam/prophets/')
  // These pages open with their own banner.
  const ownsHero = pathname.startsWith('/islam/tajweed') || pathname.startsWith('/islam/letters') || pathname.startsWith('/islam/leaderboard')
  // Lessons are a focused reader; on phones their own hero replaces the banner.
  const isLesson = pathname.startsWith('/islam/lesson/')
  const trackRef = useRef<HTMLDivElement>(null)
  const [glider, setGlider] = useState({ x: 0, y: 0, w: 0, h: 0, ready: false })

  const measure = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const active = track.querySelector<HTMLElement>('.islam-tab.is-active')
    if (!active || !track.clientWidth) {
      setGlider((g) => (g.ready ? { ...g, ready: false } : g))
      return
    }
    const x = active.offsetLeft
    const y = active.offsetTop
    const w = active.offsetWidth
    const h = active.offsetHeight
    setGlider((g) => (
      g.ready && g.x === x && g.y === y && g.w === w && g.h === h
        ? g
        : { x, y, w, h, ready: true }
    ))
  }, [])

  // Glide the highlight pill to the newly active tab and bring it into view
  // on phones (where the rail scrolls sideways). No trailing spacer is used,
  // so the rail stops cleanly at Sources with no blank overscroll.
  useEffect(() => {
    const track = trackRef.current
    const active = track?.querySelector<HTMLElement>('.islam-tab.is-active')
    if (track && active) {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
      const target = Math.min(maxScroll, Math.max(0, active.offsetLeft - 12))
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (Math.abs(track.scrollLeft - target) > 2) {
        track.scrollTo({ left: target, behavior: reduce ? 'auto' : 'smooth' })
      }
    }
    let raf2 = 0
    const raf1 = window.requestAnimationFrame(() => {
      measure()
      raf2 = window.requestAnimationFrame(measure)
    })
    return () => {
      window.cancelAnimationFrame(raf1)
      window.cancelAnimationFrame(raf2)
    }
  }, [pathname, measure])

  // Re-measure when the layout changes (resize, fonts, shell class changes).
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const onResize = () => measure()
    window.addEventListener('resize', onResize)
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measure())
      ro.observe(track)
    }
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => measure()).catch(() => { /* ignore */ })
    }
    // The mobile rail is hidden on Study Hub / lessons; measure once visible.
    const raf = window.requestAnimationFrame(measure)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      ro?.disconnect()
    }
  }, [measure, isStudyHub, isLesson])

  // The reader owns the phone screen: the marketing header would otherwise
  // sit on top of its sticky title bar and hide the chapter picker.
  useEffect(() => {
    document.body.classList.toggle('islam-story', isStory)
    return () => { document.body.classList.remove('islam-story') }
  }, [isStory])

  return (
    <div className={`islam-app${isStudyHub ? ' is-studyhub' : ''}${isStory ? ' is-story' : ''}${isLesson ? ' is-lesson' : ''}`}>
      {!ownsHero && <header className="islam-masthead">
        <div className="islam-masthead-pattern" aria-hidden="true" />
        <div className="islam-masthead-inner">
          <div className="islam-masthead-top">
            <div className="page-hero-brand">
              <img src="/static/images/logo/namets-mark-light.svg" alt="" width={44} height={44} />
              <span>Islamic Centre</span>
            </div>
            <Link
              to="/islam"
              className={`islam-masthead-hub${isHub ? ' is-current' : ''}`}
              aria-current={isHub ? 'page' : undefined}
            >
              <span>Islam Hub</span>
              {!isHub && <Icon name="arrow-right" size={12} />}
            </Link>
          </div>
          <div className="islam-masthead-copy">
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
      </header>}

      <nav className="islam-tabs" aria-label="Islam Center sections">
        <div className="islam-tabs-track" ref={trackRef}>
          <span
            className={`islam-tab-glider${glider.ready ? ' is-ready' : ''}`}
            aria-hidden="true"
            style={{
              transform: `translate3d(${glider.x}px, ${glider.y}px, 0)`,
              width: glider.w,
              height: glider.h,
            }}
          />
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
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
