import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { guideWaiting, liveGuide } from '../lib/liveGuide'
import { useAuth } from '../lib/auth'

const ASKED = 'namets.guide.asked'

/** The round button that opens the live guides, and the link between the player and the router. */
export default function GuideDock() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [ducked, setDucked] = useState(false)
  const [invite, setInvite] = useState(false)
  const [failed, setFailed] = useState(false)
  const go = useRef(navigate)
  go.current = navigate

  useEffect(() => {
    const move = (e: Event) => { e.preventDefault(); go.current((e as CustomEvent<string>).detail.replace(/^\/app(?=\/|$)/, '') || '/') }
    window.addEventListener('namets:go', move)
    if (guideWaiting()) liveGuide().catch(() => {})
    return () => window.removeEventListener('namets:go', move)
  }, [])

  useEffect(() => {
    let timer = 0
    const wake = () => { setDucked(false); window.clearTimeout(timer); timer = window.setTimeout(() => setDucked(true), 6000) }
    const key = (e: KeyboardEvent) => {
      if (e.key !== '?' || window.NametsGuide || (e.target as HTMLElement)?.matches?.('input, textarea, select')) return
      e.preventDefault(); open()
    }
    wake()
    window.addEventListener('pointerdown', wake, { passive: true }); window.addEventListener('pointermove', wake, { passive: true }); window.addEventListener('keydown', key)
    return () => { window.clearTimeout(timer); window.removeEventListener('pointerdown', wake); window.removeEventListener('pointermove', wake); window.removeEventListener('keydown', key) }
  }, [])

  // Offered once, on a new member's own dashboard.
  useEffect(() => {
    if (!user || pathname !== '/dashboard') { setInvite(false); return }
    try { if (localStorage.getItem(ASKED) || localStorage.getItem('namets.guide.done')) return } catch { return }
    const t = window.setTimeout(() => setInvite(true), 2500)
    return () => window.clearTimeout(t)
  }, [user, pathname])
  const answered = () => { setInvite(false); try { localStorage.setItem(ASKED, '1') } catch { /* private window */ } }

  function open() { setFailed(false); liveGuide().then((g) => g.open()).catch(() => setFailed(true)) }

  if (pathname === '/') return null
  return (
    <div className={`guide-dock${ducked && !invite ? ' ducked' : ''}`}>
      {invite && (
        <div className="guide-invite" role="status">
          <p>New here? See your dashboard explained in one minute.</p>
          <div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { answered(); liveGuide().then((g) => g.start('dashboard', 'watch')).catch(() => setFailed(true)) }}>Show me</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={answered}>No, thanks</button>
          </div>
        </div>
      )}
      {failed && <p className="guide-invite" role="alert">The guides did not load. Check your connection and try again.</p>}
      <button type="button" className="guide-dock-btn" aria-haspopup="dialog" aria-label="Open the live guides" onClick={open}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      </button>
    </div>
  )
}
