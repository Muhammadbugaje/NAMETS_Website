import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

const SECTIONS: { icon: string; title: string; to: string; cta: string; steps: string[] }[] = [
  {
    icon: '👤', title: 'Account & profile', to: '/signup', cta: 'Create an account',
    steps: [
      'Tap Sign in (top right) — Continue with Google or register by email.',
      'Complete your name, matric number, department, level, gender and phone on your profile so results link to you automatically.',
    ],
  },
  {
    icon: '📬', title: 'Subscriptions & notifications', to: '/dashboard', cta: 'My dashboard',
    steps: [
      'On your dashboard, toggle announcements, events and prayer-time changes.',
      'The bell at the top shows results releases and class reminders instantly.',
    ],
  },
  {
    icon: '🎓', title: 'Tutorials & classes', to: '/academics/tutorials', cta: 'Browse tutorials',
    steps: [
      'Open a course and press “Register for this tutorial”.',
      'Upcoming classes appear under Class Reminders on your dashboard.',
    ],
  },
  {
    icon: '🧠', title: 'CBT practice', to: '/academics/cbt', cta: 'Start CBT',
    steps: [
      'Pick a course, difficulty and question count — every test is randomised.',
      'Scores stay on your dashboard until you clear them.',
    ],
  },
  {
    icon: '📊', title: 'Results', to: '/academics/exams', cta: 'Exam Centre',
    steps: [
      'Published exam and competition results appear on your dashboard automatically.',
      'Use “Print results” for a copy — the seal watermark prints with it.',
    ],
  },
  {
    icon: '📖', title: 'Islamiyya', to: '/academics/islamiyya/register', cta: 'Register',
    steps: [
      'Registration opens per session; your details prefill from your profile when signed in.',
      'Application ID and payment status stay on your dashboard.',
    ],
  },
  {
    icon: '🙋', title: 'Applications', to: '/dashboard', cta: 'Quick actions',
    steps: [
      'Tutor and membership applications show “● Open” on your dashboard when available.',
      'Track status and dates under Applications.',
    ],
  },
  {
    icon: '🏛️', title: 'Executives', to: '/dashboard', cta: 'Open dashboard',
    steps: [
      'Office holders get the Exco Panel, Data Centre and Tutorial Rosters in their account menu.',
      'Grant offices only to existing registered members — search finds them by email.',
    ],
  },
]

export default function GuideDock() {
  const [panelOpen, setPanelOpen] = useState(false)
  const [ducked, setDucked] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [query, setQuery] = useState('')
  const [viewed, setViewed] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('namets.guideViewed') || '[]') } catch { return [] }
  })
  const timer = useRef<number | null>(null)
  const dockRef = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()

  // Never carry an open guide over the next page's buttons.
  useEffect(() => { setPanelOpen(false) }, [pathname])

  useEffect(() => {
    const wake = () => {
      setDucked(false)
      if (timer.current) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setDucked(true), 6000)
    }
    wake()
    window.addEventListener('mousemove', wake)
    window.addEventListener('keydown', wake)
    window.addEventListener('touchstart', wake, { passive: true })
    return () => {
      window.removeEventListener('mousemove', wake)
      window.removeEventListener('keydown', wake)
      window.removeEventListener('touchstart', wake)
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?') return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      e.preventDefault()
      setDismissed(false)
      setPanelOpen((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function markViewed(title: string) {
    setViewed((prev) => {
      if (prev.includes(title)) return prev
      const next = [...prev, title]
      try { localStorage.setItem('namets.guideViewed', JSON.stringify(next)) } catch { /* noop */ }
      return next
    })
  }

  const visibleSections = SECTIONS.filter((sec) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return sec.title.toLowerCase().includes(q)
      || sec.steps.some((st) => st.toLowerCase().includes(q))
  })

  useEffect(() => {
    if (!panelOpen) return
    const onDoc = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) setPanelOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [panelOpen])

  if (dismissed || pathname === '/') return null

  return (
    <div ref={dockRef} className={`guide-dock${ducked && !panelOpen ? ' ducked' : ''}`}>
      {panelOpen && (
        <div className="guide-panel glass-card" role="dialog" aria-label="Student guide">
          <div className="guide-panel-head">
            <div>
              <strong>Student Guide</strong>
              <span>Walkthroughs for everything on NAMETS</span>
              <input className="guide-search" type="search" placeholder="Search help…  ( ? )"
                     value={query} onChange={(e) => setQuery(e.target.value)}
                     aria-label="Search the guide" />
            </div>
            <div className="guide-panel-actions">
              <Link to="/guide" className="linklike" onClick={() => setPanelOpen(false)}>Full guide →</Link>
              <button type="button" className="guide-close" aria-label="Close guide"
                      onClick={() => setPanelOpen(false)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>
          </div>
          <div className="guide-panel-body">
            {!visibleSections.length && (
              <p className="guide-nosearch">No help topics match “{query}”. Try “tutorial”, “results” or “sign in”.</p>
            )}
            {visibleSections.map((s, i) => (
              <details key={s.title} className="guide-sec" open={i === 0 && !query}
                       onToggle={(e) => { if (e.currentTarget.open) markViewed(s.title) }}>
                <summary>{s.icon} {s.title}
                  {viewed.includes(s.title) && <span className="guide-viewed" aria-label="viewed">✓</span>}
                </summary>
                <ol className="guide-steps">
                  {s.steps.map((step) => <li key={step}>{step}</li>)}
                </ol>
                <Link to={s.to} className="btn btn-primary btn-sm mt-md"
                      onClick={(e) => { setPanelOpen(false); if (s.to === '/academics/islamiyya/register') { e.preventDefault(); window.location.href = '/academics/islamiyya/register/' } }}>
                  {s.cta} →
                </Link>
              </details>
            ))}
          </div>
        </div>
      )}
      <div className="guide-dock-row">
        {panelOpen && (
          <button type="button" className="guide-hide-btn" onClick={() => setDismissed(true)}>
            Hide for now
          </button>
        )}
        <button type="button" className="guide-dock-btn"
                aria-expanded={panelOpen}
                aria-label="Open student guide"
                onClick={() => setPanelOpen((v) => !v)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
          </svg>
          <span className="guide-dock-label">Guide</span><span className="guide-dot" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
