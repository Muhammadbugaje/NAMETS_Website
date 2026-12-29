import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Global motion layer: scroll reveals, subtle scroll parallax and an ambient
 * cursor glow. Everything is progressive enhancement — if JavaScript is slow,
 * the user prefers reduced motion, or the device is touch-only, the page is
 * fully usable with static content.
 */
const REVEAL_SELECTOR = [
  '.home-block',
  '.home-card',
  '.glass-card',
  '.path-card',
  '.path-chapter',
  '.section-heading',
  '.about-section-heading',
  '.awards-grid > *',
  '.split-visual',
  '.mvh-card',
  '.dev-card',
  '.pub-card',
  '.lead-card',
  '.doc-card',
  '.patron-card',
  '.event-card',
  '.announcement-card',
  '.gallery-item',
  '.award-card',
].join(',')

const SKIP_SELECTOR = '.lesson-column, .sh-lesson, .hero-slide, .page-hero, .page-her, .no-motion'

export default function MotionLayer() {
  const { pathname } = useLocation()

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) return

    const root = document.documentElement
    root.classList.add('motion-ready')

    let io: IntersectionObserver | null = null
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            io?.unobserve(entry.target)
          }
        }
      }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 })
    }

    const seen = new WeakSet<Element>()
    const scan = () => {
      const nodes = document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)
      let visibleIndex = 0
      nodes.forEach((el) => {
        if (seen.has(el)) return
        seen.add(el)
        if (el.closest(SKIP_SELECTOR)) return
        // Never hide large overlays or elements already opted into their own animation.
        if (el.classList.contains('route-fade') || el.classList.contains('ps-side')) return
        el.classList.add('motion-reveal')
        const rect = el.getBoundingClientRect()
        const inView = rect.top < window.innerHeight * 0.92 && rect.bottom > 0
        if (inView || !io) {
          // Already on screen — keep it visible, but stagger the entrance slightly.
          el.style.setProperty('--reveal-delay', `${Math.min(visibleIndex, 6) * 55}ms`)
          visibleIndex += 1
          requestAnimationFrame(() => el.classList.add('is-visible'))
        } else {
          const siblings = el.parentElement
            ? Array.from(el.parentElement.children).filter((c) => c.classList.contains('motion-reveal'))
            : [el]
          const idx = Math.max(0, siblings.indexOf(el))
          el.style.setProperty('--reveal-delay', `${Math.min(idx, 5) * 70}ms`)
          io.observe(el)
        }
      })
    }

    let scanRaf = 0
    const scheduleScan = () => {
      cancelAnimationFrame(scanRaf)
      scanRaf = requestAnimationFrame(scan)
    }

    // Wait one frame so pages that fetch data can render their cards first.
    const initialTimer = window.setTimeout(scheduleScan, 80)

    // Re-scan when data-driven content (cards, chapters) mounts later.
    let mutationRaf = 0
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(mutationRaf)
      mutationRaf = requestAnimationFrame(scheduleScan)
    })
    const main = document.querySelector('.main-content') ?? document.body
    mo.observe(main, { childList: true, subtree: true })

    /* ---- Subtle scroll parallax for elements opted in with data-parallax ---- */
    let parallaxRaf = 0
    const updateParallax = () => {
      parallaxRaf = 0
      const els = document.querySelectorAll<HTMLElement>('[data-parallax]')
      const vh = window.innerHeight || 1
      els.forEach((el) => {
        const rect = el.getBoundingClientRect()
        if (rect.bottom < -120 || rect.top > vh + 120) return
        const speed = Number(el.dataset.parallax) || 0.12
        const center = rect.top + rect.height / 2 - vh / 2
        const offset = Math.max(-90, Math.min(90, -center * speed))
        el.style.setProperty('--parallax-y', `${offset.toFixed(1)}px`)
      })
    }
    const onScroll = () => {
      if (!parallaxRaf) parallaxRaf = requestAnimationFrame(updateParallax)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    onScroll()

    /* ---- Drag-tilt: cards lean gently toward the pointer (fine pointers) ---- */
    const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
    let tiltEl: HTMLElement | null = null
    const TILT_SELECTOR = '.home-card, .mvh-card, .dev-card, .pub-card, .lead-card, .exco-panel, .doc-card, .patron-card'
    const clearTilt = () => {
      if (!tiltEl) return
      tiltEl.style.removeProperty('--mi-tilt-x')
      tiltEl.style.removeProperty('--mi-tilt-y')
      tiltEl = null
    }
    const onTiltMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const card = (e.target as Element | null)?.closest?.(TILT_SELECTOR) as HTMLElement | null
      if (card !== tiltEl) {
        clearTilt()
        tiltEl = card
      }
      if (!card) return
      const r = card.getBoundingClientRect()
      if (!r.width || !r.height) return
      const px = (e.clientX - r.left) / r.width - 0.5
      const py = (e.clientY - r.top) / r.height - 0.5
      card.style.setProperty('--mi-tilt-x', px.toFixed(3))
      card.style.setProperty('--mi-tilt-y', py.toFixed(3))
    }
    if (finePointer) document.addEventListener('pointermove', onTiltMove, { passive: true })

    /* ---- Ambient cursor glow (fine pointers only) ---- */
    let glow: HTMLDivElement | null = null
    let glowRaf = 0
    let targetX = window.innerWidth / 2
    let targetY = window.innerHeight / 3
    let curX = targetX
    let curY = targetY
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !glow) return
      targetX = e.clientX
      targetY = e.clientY
      glow.classList.add('is-active')
    }
    const onPointerLeave = () => glow?.classList.remove('is-active')
    const tick = () => {
      if (glow) {
        curX += (targetX - curX) * 0.12
        curY += (targetY - curY) * 0.12
        glow.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`
      }
      glowRaf = requestAnimationFrame(tick)
    }
    if (finePointer) {
      glow = document.createElement('div')
      glow.className = 'cursor-glow'
      glow.setAttribute('aria-hidden', 'true')
      document.body.appendChild(glow)
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      document.addEventListener('mouseleave', onPointerLeave)
      glowRaf = requestAnimationFrame(tick)
    }

    return () => {
      window.clearTimeout(initialTimer)
      cancelAnimationFrame(scanRaf)
      cancelAnimationFrame(mutationRaf)
      cancelAnimationFrame(parallaxRaf)
      mo.disconnect()
      io?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(glowRaf)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointermove', onTiltMove)
      clearTilt()
      document.removeEventListener('mouseleave', onPointerLeave)
      glow?.remove()
      root.classList.remove('motion-ready')
    }
  }, [pathname])

  return null
}
