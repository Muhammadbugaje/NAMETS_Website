import { CSSProperties, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { loaderConfig, prefersReducedMotion } from '../lib/config'
import KaabaScene from './KaabaScene'
import NightKaaba from './NightKaaba'

/**
 * Branded loading screens, one night-courtyard look for all of them.
 *
 * Route changes and slow first requests show the light SVG courtyard with a
 * personal message (nothing appears for the first ~160ms, so instant
 * navigations never flash it). The homepage entrance adds the full Three.js
 * scene on top of the same SVG, which doubles as the no-WebGL fallback.
 */

const BISMILLAH = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ'

function firstName(full?: string | null, email?: string | null): string {
  const name = (full || '').trim().split(/\s+/)[0]
  if (name) return name
  const local = (email || '').split('@')[0] || ''
  const cleaned = local.replace(/[._-]+/g, ' ').trim().split(/\s+/)[0]
  if (!cleaned) return ''
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

function targetFor(pathname: string): { target: string; verb: string } {
  if (pathname.startsWith('/islam/quran')) return { target: 'the Qur’an reader', verb: 'Opening' }
  if (pathname.startsWith('/islam/hadith')) return { target: 'the hadith library', verb: 'Opening' }
  if (pathname.startsWith('/islam/prophets')) return { target: 'the prophets', verb: 'Opening' }
  if (pathname.startsWith('/islam/sirah')) return { target: 'the sīrah', verb: 'Opening' }
  if (pathname.startsWith('/islam/studyhub')) return { target: 'the Study Hub', verb: 'Preparing' }
  if (pathname.startsWith('/islam')) return { target: 'the Islam Center', verb: 'Opening' }
  if (pathname.startsWith('/dashboard')) return { target: 'your dashboard', verb: 'Preparing' }
  if (pathname.startsWith('/profile') || pathname.startsWith('/settings')) return { target: 'your account', verb: 'Opening' }
  if (pathname.startsWith('/academics/cbt')) return { target: 'your CBT practice', verb: 'Preparing' }
  if (pathname.startsWith('/academics')) return { target: 'your academics', verb: 'Opening' }
  if (pathname === '/') return { target: 'the NAMETS home page', verb: 'Opening' }
  return { target: 'NAMETS', verb: 'Opening' }
}

/** CSS speed multiplier: speed 200 → .5 (twice as fast), speed 50 → 2.
 *  `timingScale` folds in network-adaptive stretch (see loaderTiming). */
function speedStyle(speed: number, timingScale = 1): CSSProperties {
  const base = 100 / Math.max(50, Math.min(200, speed))
  const scale = Number.isFinite(timingScale) && timingScale > 0 ? timingScale : 1
  return { '--nm-speed': String(base * scale) } as CSSProperties
}

/** The superadmin-configurable homepage brand animation (cube or sweep).
 *  Both styles now stage the same bespoke Three.js night courtyard with the
 *  Kaaba as the centrepiece; the style flag tunes the overlay's light recipe
 *  and keeps the admin choice meaningful. */
export function BrandLoader({
  style,
  speed = 100,
  timingScale = 1,
  label = 'Loading NAMETS…',
  leaving = false,
  layer = false,
  embedded = false,
  onReady,
  onSkip,
}: {
  style: 'cube' | 'sweep'
  speed?: number
  timingScale?: number
  label?: string
  leaving?: boolean
  layer?: boolean
  embedded?: boolean
  onReady?: () => void
  onSkip?: () => void
}) {
  return (
    <div
      className={`nm-brand-loader nm-night nm-brand-loader--${style}${layer ? ' is-layer' : ''}${embedded ? ' is-embedded' : ''}${leaving ? ' is-leaving' : ''}`}
      style={speedStyle(speed, timingScale)}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="nm-night-stage" aria-hidden="true">
        <NightKaaba />
        <KaabaScene speed={speed} leaving={leaving} interactive={!leaving} className="nm-night-scene" onReady={onReady} />
        <span className="nm-night-shade" />
      </div>
      <div className="nm-night-copy" aria-hidden="true">
        <span className="nm-night-bismillah" lang="ar" dir="rtl">{BISMILLAH}</span>
        <span className="nm-night-word">
          {'NAMETS'.split('').map((ch, i) => (
            <span key={i} style={{ '--i': i } as CSSProperties}>{ch}</span>
          ))}
        </span>
        <span className="nm-night-sub">National Association of Muslim Engineering &amp; Technology Students</span>
        <span className="nm-night-bar"><i /></span>
      </div>
      {onSkip && !leaving && (
        <button type="button" className="nm-night-skip" onClick={onSkip}>Skip</button>
      )}
      <span className="sr-only">Loading…</span>
    </div>
  )
}

/** Full-viewport homepage boot loader with entrance/exit lifecycle. */
export function HomeBootLoader({
  show, leaving, style, speed, timeFactor = 1, onReady, onSkip,
}: {
  show: boolean
  leaving: boolean
  style: 'cube' | 'sweep'
  speed: number
  timeFactor?: number
  onReady?: () => void
  onSkip?: () => void
}) {
  if (!show) return null
  return createPortal(
    <BrandLoader style={style} speed={speed} timingScale={timeFactor} leaving={leaving} layer
                 onReady={onReady} onSkip={onSkip} label="Loading the NAMETS homepage…" />,
    document.body,
  )
}

export default function NametsLoader({ label }: { label?: string }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const cfg = loaderConfig()
  const homeBrand = pathname === '/' && cfg.enabled && !prefersReducedMotion()
  const [shown, setShown] = useState(false)
  const [step, setStep] = useState(0)

  const savedName = (() => {
    try { return localStorage.getItem('namets.displayName') || '' } catch { return '' }
  })()
  const name = firstName(
    (user?.user_metadata as { full_name?: string } | undefined)?.full_name || savedName,
    user?.email,
  )
  const { target, verb } = targetFor(pathname)

  const messages = useMemo(() => {
    const who = name ? `, ${name}` : ''
    const base = [
      `Almost there${who}`,
      `${verb} ${target}`,
      label || 'Gathering everything you need',
      name ? `One moment${who} — worth the wait` : 'One moment — worth the wait',
    ]
    return base.filter((m, i, a) => a.indexOf(m) === i)
  }, [name, target, verb, label])

  useEffect(() => {
    const show = window.setTimeout(() => setShown(true), 160)
    return () => window.clearTimeout(show)
  }, [])

  useEffect(() => {
    const tick = window.setInterval(() => setStep((s) => s + 1), 2100)
    return () => window.clearInterval(tick)
  }, [])

  if (homeBrand) {
    return createPortal(
      <BrandLoader style={cfg.style} speed={cfg.speed} label={label || 'Loading the latest from NAMETS…'} layer />,
      document.body,
    )
  }

  return createPortal(
    <div className={`nm-loader nm-night${shown ? ' is-shown' : ''}`} role="status" aria-live="polite">
      <div className="nm-night-stage" aria-hidden="true">
        <NightKaaba />
        <span className="nm-night-shade" />
      </div>
      <div className="nm-night-copy">
        <strong key={step} className="nm-night-message">{messages[step % messages.length]}</strong>
        <span className="nm-night-bar" aria-hidden="true"><i /></span>
      </div>
      <span className="sr-only">Loading…</span>
    </div>,
    document.body,
  )
}
