import { PointerEvent, ReactNode, useCallback, useRef } from 'react'

/**
 * Persistent inner-page hero.
 *
 * A single, Apple-like "bento" hero used across Awards, Announcements,
 * Academics, SubmitResource, Exams, Gallery, Contact and the profile shell.
 * It layers a deep emerald gradient, drifting gold/jade orbs, a fine grid,
 * a seal watermark and a soft pointer spotlight that follows the cursor.
 * Motion is disabled automatically for `prefers-reduced-motion` users via CSS.
 */
export default function PageHero({ badge, title, subtitle, children }: {
  badge?: string
  title: ReactNode
  subtitle?: string
  children?: ReactNode
}) {
  // Section names used to carry a leading emoji; the crest replaces it.
  const label = (badge || 'NAMETS').replace(/^[^\p{L}\p{N}]+/u, '')
  const ref = useRef<HTMLElement | null>(null)
  const frame = useRef(0)

  const onMove = useCallback((event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = (event.clientX - rect.left) / Math.max(1, rect.width)
    const y = (event.clientY - rect.top) / Math.max(1, rect.height)
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty('--ph-x', `${(x * 100).toFixed(1)}%`)
      el.style.setProperty('--ph-y', `${(y * 100).toFixed(1)}%`)
      el.style.setProperty('--ph-rx', `${((0.5 - y) * 2.2).toFixed(2)}deg`)
      el.style.setProperty('--ph-ry', `${((x - 0.5) * 2.6).toFixed(2)}deg`)
    })
  }, [])

  const onLeave = useCallback(() => {
    const el = ref.current
    if (!el) return
    cancelAnimationFrame(frame.current)
    el.style.setProperty('--ph-x', '50%')
    el.style.setProperty('--ph-y', '0%')
    el.style.setProperty('--ph-rx', '0deg')
    el.style.setProperty('--ph-ry', '0deg')
  }, [])

  return (
    <section
      ref={ref}
      className="page-hero page-hero--next card-reveal"
      data-bg="dark"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <img className="crest-watermark" src="/static/images/logo/namets-watermark.svg" alt="" aria-hidden="true" />
      <span className="page-hero-grid" aria-hidden="true" />
      <span className="page-hero-orb page-hero-orb--1" aria-hidden="true" />
      <span className="page-hero-orb page-hero-orb--2" aria-hidden="true" />
      <span className="page-hero-orb page-hero-orb--3" aria-hidden="true" />
      <div className="page-hero-inner">
        <div className="page-hero-brand">
          <img src="/static/images/logo/namets-mark-light.svg" alt="" width={44} height={44} />
          <span>{label}</span>
        </div>
        <h1 className="page-hero-title">{title}</h1>
        {subtitle && <p className="page-hero-subtitle">{subtitle}</p>}
        {children && <div className="page-hero-actions">{children}</div>}
      </div>
    </section>
  )
}
