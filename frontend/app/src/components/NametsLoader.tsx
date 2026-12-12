import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'

/**
 * Branded, personalised loading screen.
 *
 * Used as the Suspense fallback for code-split routes and by pages whose
 * first data request is still in flight. It stays invisible for the first
 * ~160ms so instant navigations never flash it, then shows one of three
 * geometric animations (orbit, halo, star) picked per mount, greets the
 * signed-in member by first name and names the place they are opening.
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
