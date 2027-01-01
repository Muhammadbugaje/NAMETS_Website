import { CSSProperties, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import KaabaScene from './KaabaScene'
import NightKaaba from './NightKaaba'
import OpeningCanvas from './OpeningCanvas'
import type { Scene } from '../lib/opening'

/**
 * Loading screens.
 *
 * - The landing page gets the full Three.js night courtyard / Kaaba brand
 *   entrance (`BrandLoader`, shown once per tab by `HomeBootLoader`).
 * - Every inner page / route change gets the light, simple NAMETS crest
 *   loader with an orbit/halo/star ring, a personal greeting and the place
 *   it is opening. It stays invisible for the first ~160ms so instant
 *   navigations never flash it.
 */

type Variant = 'orbit' | 'halo' | 'star'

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

/** Landing-page / admin-preview brand entrance: the night courtyard with
 *  the Kaaba at its heart. Never used for inner-page route loading. */
export function BrandLoader({
  scene,
  speed = 100,
  timingScale = 1,
  label = 'Loading NAMETS…',
  leaving = false,
  layer = false,
  embedded = false,
  onReady,
  onSkip,
}: {
  scene: Scene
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
      className={`nm-brand-loader nm-night nm-scene-${scene}${layer ? ' is-layer' : ''}${embedded ? ' is-embedded' : ''}${leaving ? ' is-leaving' : ''}`}
      style={speedStyle(speed, timingScale)}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="nm-night-stage" aria-hidden="true">
        {scene === 'lanterns' || scene === 'pattern' ? <OpeningCanvas scene={scene} speed={speed} onReady={onReady} /> : <>
        <NightKaaba />
        <KaabaScene sky={scene} speed={speed} leaving={leaving} interactive={!leaving} className="nm-night-scene" onReady={onReady} />
        </>}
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
  show, leaving, scene, speed, timeFactor = 1, onReady, onSkip,
}: {
  show: boolean
  leaving: boolean
  scene: Scene
  speed: number
  timeFactor?: number
  onReady?: () => void
  onSkip?: () => void
}) {
  if (!show) return null
  return createPortal(
    <BrandLoader scene={scene} speed={speed} timingScale={timeFactor} leaving={leaving} layer
                 onReady={onReady} onSkip={onSkip} label="Loading the NAMETS homepage…" />,
    document.body,
  )
}

/** Inner-page / route-change loader: simple NAMETS crest with orbiting rings. */
export default function NametsLoader({ label }: { label?: string }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [shown, setShown] = useState(false)
  const [step, setStep] = useState(0)
  const variant = useMemo<Variant>(() => {
    const all: Variant[] = ['orbit', 'halo', 'star']
    return all[Math.floor(Math.random() * all.length)]
  }, [])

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

  return createPortal(
    <div className={`nm-loader nm-loader--${variant}${shown ? ' is-shown' : ''}`} role="status" aria-live="polite">
      <div className="nm-loader-badge" aria-hidden="true">
        <span className="nm-loader-ring nm-loader-ring--a" />
        <span className="nm-loader-ring nm-loader-ring--b" />
        <span className="nm-loader-ring nm-loader-ring--c" />
        <span className="nm-loader-star" />
        <img className="nm-loader-mark" src="/static/images/logo/namets-mark.svg" alt="" />
      </div>
      <div className="nm-loader-copy">
        <span className="nm-loader-eyebrow">NAMETS</span>
        <strong className="nm-loader-title">
          <span key={step} className="nm-loader-title-line">{messages[step % messages.length]}</span>
        </strong>
        <span className="nm-loader-route">A little patience is part of the path.</span>
      </div>
      <div className="nm-loader-dots" aria-hidden="true">
        <span /><span /><span />
      </div>
      <span className="sr-only">Loading…</span>
    </div>,
    document.body,
  )
}
