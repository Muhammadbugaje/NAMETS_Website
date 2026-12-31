import { CSSProperties, useEffect, useId, useMemo, useState } from 'react'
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
 * configured NAMETS brand animation: a single cinematic sequence shared by
 * both the "cube" and "sweep" styles — the NAMETS letters arrive in 3D, the
 * Bismillah orbits the wordmark in a circle, the lockup rotates and stretches,
 * slowly contracts to a compact crest, and finally the backdrop opens from
 * the centre like an iris while the crest rushes toward the viewer, expanding
 * into the homepage.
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

/** The superadmin-configurable homepage brand animation (cube or sweep). */
export function BrandLoader({
  style,
  speed = 100,
  timingScale = 1,
  label = 'Loading NAMETS…',
  leaving = false,
  layer = false,
}: {
  style: 'cube' | 'sweep'
  speed?: number
  timingScale?: number
  label?: string
  leaving?: boolean
  layer?: boolean
}) {
  const rawId = useId()
  const ringId = `nm-bismillah-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const letters = 'NAMETS'.split('')
  const ringText = `${BISMILLAH} ۞ ${BISMILLAH} ۞ ${BISMILLAH} ۞`

  return (
    <div
      className={`nm-brand-loader nm-brand-loader--${style}${layer ? ' is-layer' : ''}${leaving ? ' is-leaving' : ''}`}
      style={speedStyle(speed, timingScale)}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="nm-brand-bg" aria-hidden="true" />
      <div className="nm-brand-ambient" aria-hidden="true">
        <span className="nm-brand-orb nm-brand-orb--a" />
        <span className="nm-brand-orb nm-brand-orb--b" />
        <span className="nm-brand-orb nm-brand-orb--c" />
        <span className="nm-brand-rays" />
      </div>
      <span className="nm-cine-iris" aria-hidden="true" />

      <div className="nm-cine" aria-hidden="true">
        <span className="nm-cine-glow" />
        <div className="nm-cine-orbit">
          <div className="nm-cine-orbit-spin">
            <svg className="nm-cine-ring" viewBox="0 0 480 480" focusable="false">
              <defs>
                <path
                  id={ringId}
                  d="M 240,240 m -188,0 a 188,188 0 1,1 376,0 a 188,188 0 1,1 -376,0"
                />
              </defs>
              <circle className="nm-orbit-track" cx="240" cy="240" r="188" />
              <circle className="nm-orbit-dash" cx="240" cy="240" r="160" />
              <text className="nm-orbit-text" unicode-bidi="plaintext">
                <textPath href={`#${ringId}`} startOffset="0%">{ringText}</textPath>
              </text>
            </svg>
          </div>
        </div>

        <span className="nm-cine-flare" />

        <div className="nm-cine-lockup">
          <div className="nm-cine-emblem">
            {style === 'cube' ? (
              <div className="nm-cine-cube" role="img" aria-label="The Kaaba">
                <span className="nm-cine-cube-face nm-cine-cube-face--front">
                  <span className="nm-kiswah-sheen" />
                  <span className="nm-kiswah-band">
                    <span className="nm-kiswah-embroider" />
                  </span>
                  <span className="nm-kiswah-calligraphy" lang="ar" dir="rtl">الله</span>
                  <span className="nm-kiswah-door">
                    <span className="nm-kiswah-door-panel" />
                  </span>
                </span>
                <span className="nm-cine-cube-face nm-cine-cube-face--back">
                  <span className="nm-kiswah-sheen" />
                  <span className="nm-kiswah-band">
                    <span className="nm-kiswah-embroider" />
                  </span>
                  <span className="nm-kiswah-calligraphy" lang="ar" dir="rtl">محمد</span>
                </span>
                <span className="nm-cine-cube-face nm-cine-cube-face--right">
                  <span className="nm-kiswah-sheen" />
                  <span className="nm-kiswah-band">
                    <span className="nm-kiswah-embroider" />
                  </span>
                  <span className="nm-kiswah-calligraphy" lang="ar" dir="rtl">الله</span>
                </span>
                <span className="nm-cine-cube-face nm-cine-cube-face--left">
                  <span className="nm-kiswah-sheen" />
                  <span className="nm-kiswah-band">
                    <span className="nm-kiswah-embroider" />
                  </span>
                  <span className="nm-kiswah-calligraphy" lang="ar" dir="rtl">محمد</span>
                </span>
                <span className="nm-cine-cube-face nm-cine-cube-face--top" />
                <span className="nm-cine-cube-face nm-cine-cube-face--bottom" />
              </div>
            ) : (
              <span className="nm-cine-tile">
                <img src="/static/images/logo/namets-mark.svg" alt="" />
                <span className="nm-cine-tile-shine" />
              </span>
            )}
          </div>

          <div className="nm-cine-word" aria-label="NAMETS">
            {letters.map((ch, i) => (
              <span
                key={`${ch}-${i}`}
                className="nm-cine-letter"
                style={{ '--i': i } as CSSProperties}
              >
                {ch}
              </span>
            ))}
          </div>

          <div className="nm-cine-sub">
            <span>National Association of Muslim</span>
            <span>Engineering &amp; Technology Students</span>
          </div>
        </div>
      </div>

      <span className="nm-cine-caption">{label}</span>
      <span className="sr-only">Loading…</span>
    </div>
  )
}

/** Full-viewport homepage boot loader with entrance/exit lifecycle. */
export function HomeBootLoader({
  show, leaving, style, speed, timeFactor = 1,
}: {
  show: boolean
  leaving: boolean
  style: 'cube' | 'sweep'
  speed: number
  timeFactor?: number
}) {
  if (!show) return null
  return createPortal(
    <BrandLoader style={style} speed={speed} timingScale={timeFactor} leaving={leaving} layer label="Loading the NAMETS homepage…" />,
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
