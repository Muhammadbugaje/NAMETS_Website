import { CSSProperties, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { loaderConfig, prefersReducedMotion } from '../lib/config'

/**
 * Branded, personalised loading screen.
 *
 * Used as the Suspense fallback for code-split routes and by pages whose
 * first data request is still in flight. It stays invisible for the first
 * ~160ms so instant navigations never flash it, then shows one of three
 * geometric animations (orbit, halo, star) picked per mount, greets the
 * signed-in member by first name and names the place they are opening.
 *
 * On the homepage (and on first boot) it instead renders the superadmin-
 * configured NAMETS brand animation: either a 3D glass cube carrying the
 * NAMETS emblem or an emerald-and-gold gradient sweep across the wordmark.
 */

type Variant = 'orbit' | 'halo' | 'star'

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

/** CSS speed multiplier: speed 200 → .5 (twice as fast), speed 50 → 2. */
function speedStyle(speed: number): CSSProperties {
  return { '--nm-speed': String(100 / Math.max(50, Math.min(200, speed))) } as CSSProperties
}

/** The superadmin-configurable homepage brand animation (cube or sweep). */
export function BrandLoader({
  style,
  speed = 100,
  label = 'Loading NAMETS…',
  leaving = false,
  layer = false,
}: {
  style: 'cube' | 'sweep'
  speed?: number
  label?: string
  leaving?: boolean
  layer?: boolean
}) {
  const body = (
    <div
      className={`nm-brand-loader nm-brand-loader--${style}${layer ? ' is-layer' : ''}${leaving ? ' is-leaving' : ''}`}
      style={speedStyle(speed)}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="nm-brand-ambient" aria-hidden="true">
        <span className="nm-brand-orb nm-brand-orb--a" />
        <span className="nm-brand-orb nm-brand-orb--b" />
        <span className="nm-brand-orb nm-brand-orb--c" />
      </div>

      {style === 'cube' ? (
        <div className="nm-cube-stage" aria-hidden="true">
          <span className="nm-cube-halo" />
          <span className="nm-cube-shadow" />
          <div className="nm-cube">
            <span className="nm-cube-face nm-cube-face--front">
              <img src="/static/images/logo/namets-mark.svg" alt="" />
              <b>NAMETS</b>
            </span>
            <span className="nm-cube-face nm-cube-face--back">
              <img src="/static/images/logo/namets-mark-light.svg" alt="" />
            </span>
            <span className="nm-cube-face nm-cube-face--right"><span className="nm-cube-orn">✦</span></span>
            <span className="nm-cube-face nm-cube-face--left"><span>NAMETS</span></span>
            <span className="nm-cube-face nm-cube-face--top"><span className="nm-cube-gem" /></span>
            <span className="nm-cube-face nm-cube-face--bottom"><span className="nm-cube-gem" /></span>
          </div>
        </div>
      ) : (
        <div className="nm-sweep-stage" aria-hidden="true">
          <div className="nm-sweep-mark">
            <img src="/static/images/logo/namets-mark.svg" alt="" />
          </div>
          <div className="nm-sweep-word">
            <span className="nm-sweep-word-text">NAMETS</span>
            <span className="nm-sweep-band" />
          </div>
          <div className="nm-sweep-track"><span className="nm-sweep-progress" /></div>
        </div>
      )}

      <div className="nm-brand-copy">
        <span className="nm-brand-eyebrow">National Association of Muslim Engineering &amp; Technology Students</span>
        <strong className="nm-brand-title">
          {style === 'cube' ? 'Preparing your NAMETS experience' : 'Assembling the latest from NAMETS'}
        </strong>
        <span className="nm-brand-sub">{label}</span>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
  return body
}

/** Full-viewport homepage boot loader with entrance/fade-out lifecycle. */
export function HomeBootLoader({
  show, leaving, style, speed,
}: {
  show: boolean
  leaving: boolean
  style: 'cube' | 'sweep'
  speed: number
}) {
  if (!show) return null
  return createPortal(
    <BrandLoader style={style} speed={speed} leaving={leaving} layer label="Loading the NAMETS homepage…" />,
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

  if (homeBrand) {
    return createPortal(
      <BrandLoader style={cfg.style} speed={cfg.speed} label={label || 'Loading the latest from NAMETS…'} layer />,
      document.body,
    )
  }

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
