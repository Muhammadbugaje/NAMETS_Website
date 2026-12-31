import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Global motion layer: scroll reveals, subtle scroll parallax and an ambient
 * cursor glow. Everything is progressive enhancement — if JavaScript is slow,
 * the user prefers reduced motion, or the device is touch-only, the page is
 * fully usable with static content.
 *
 * Performance notes (Dec 2026 polish):
 * - The cursor glow is created once and its rAF loop stops as soon as the
 *   pointer settles, leaves the window, or the tab is hidden.
 * - New reveal targets are picked up incrementally from mutation records
 *   instead of re-querying the whole document on every DOM change.
 * - Parallax targets are cached per route, so pages that do not use
 *   `data-parallax` never attach a scroll listener.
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
const TILT_SELECTOR = '.home-card, .mvh-card, .dev-card, .pub-card, .lead-card, .exco-panel, .doc-card, .patron-card'

function prefersReducedMotion(): boolean {
  try { return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) } catch { return false }
}

export default function MotionLayer() {
  const { pathname } = useLocation()

  /* ---- Route-scoped reveal + parallax ---- */
  useEffect(() => {
    if (prefersReducedMotion()) return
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
    let visibleBatch = 0
    let batchRaf = 0
    const pendingVisible: HTMLElement[] = []

    const register = (el: HTMLElement) => {
      if (seen.has(el)) return
      seen.add(el)
      if (el.closest(SKIP_SELECTOR)) return
      // Never hide large overlays or elements already opted into their own animation.
      if (el.classList.contains('route-fade') || el.classList.contains('ps-side')) return
      el.classList.add('motion-reveal')
      const rect = el.getBoundingClientRect()
      const inView = rect.top < window.innerHeight * 0.92 && rect.bottom > 0
      if (inView || !io) {
        el.style.setProperty('--reveal-delay', `${Math.min(visibleBatch, 6) * 55}ms`)
        visibleBatch += 1
        pendingVisible.push(el)
        if (!batchRaf) {
          batchRaf = requestAnimationFrame(() => {
            batchRaf = 0
            const batch = pendingVisible.splice(0)
            for (const node of batch) node.classList.add('is-visible')
          })
        }
      } else {
        const siblings = el.parentElement
          ? Array.from(el.parentElement.children).filter((c) => c.classList.contains('motion-reveal'))
          : [el]
        const idx = Math.max(0, siblings.indexOf(el))
        el.style.setProperty('--reveal-delay', `${Math.min(idx, 5) * 70}ms`)
        io?.observe(el)
      }
    }

    // Wait one frame so pages that fetch data can render their cards first.
    const initialTimer = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach(register)
    }, 80)

    // Re-scan only nodes added after mount (data-driven cards, chapters…).
    const pendingNodes = new Set<HTMLElement>()
    let mutationRaf = 0
    const flushAdded = () => {
      mutationRaf = 0
      if (!pendingNodes.size) return
      const nodes = Array.from(pendingNodes)
      pendingNodes.clear()
      for (const el of nodes) register(el)
    }
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue
          const el = node as HTMLElement
          if (el.matches(REVEAL_SELECTOR)) pendingNodes.add(el)
          el.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((hit) => pendingNodes.add(hit))
        }
      }
      if (pendingNodes.size && !mutationRaf) mutationRaf = requestAnimationFrame(flushAdded)
    })
    const main = document.querySelector('.main-content') ?? document.body
    mo.observe(main, { childList: true, subtree: true })

    /* ---- Subtle scroll parallax for elements opted in with data-parallax ---- */
    const parallaxEls = Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]'))
    let parallaxRaf = 0
    const updateParallax = () => {
      parallaxRaf = 0
      const vh = window.innerHeight || 1
      for (const el of parallaxEls) {
        const rect = el.getBoundingClientRect()
        if (rect.bottom < -120 || rect.top > vh + 120) continue
        const speed = Number(el.dataset.parallax) || 0.12
        const center = rect.top + rect.height / 2 - vh / 2
        const offset = Math.max(-90, Math.min(90, -center * speed))
        el.style.setProperty('--parallax-y', `${offset.toFixed(1)}px`)
      }
    }
    const onScroll = () => {
      if (!parallaxRaf) parallaxRaf = requestAnimationFrame(updateParallax)
    }
    if (parallaxEls.length) {
      window.addEventListener('scroll', onScroll, { passive: true })
      window.addEventListener('resize', onScroll, { passive: true })
      onScroll()
    }

    return () => {
      window.clearTimeout(initialTimer)
      cancelAnimationFrame(batchRaf)
      cancelAnimationFrame(mutationRaf)
      cancelAnimationFrame(parallaxRaf)
      mo.disconnect()
      io?.disconnect()
      if (parallaxEls.length) {
        window.removeEventListener('scroll', onScroll)
        window.removeEventListener('resize', onScroll)
      }
      // Reveal classes are intentionally left in place: resetting them here
      // would flash the outgoing view during its own leave transition.
      root.classList.remove('motion-ready')
    }
  }, [pathname])

  /* ---- Global fine-pointer effects (tilt + ambient glow), created once ---- */
  useEffect(() => {
    if (prefersReducedMotion()) return
    let finePointer = false
    try { finePointer = Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) } catch { /* noop */ }
    if (!finePointer) return

    /* ---- Drag-tilt: cards lean gently toward the pointer ---- */
    let tiltEl: HTMLElement | null = null
    let tiltRect: DOMRect | null = null
    const clearTilt = () => {
      if (!tiltEl) return
      tiltEl.style.removeProperty('--mi-tilt-x')
      tiltEl.style.removeProperty('--mi-tilt-y')
      tiltEl = null
      tiltRect = null
    }
    const onTiltMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const card = (e.target as Element | null)?.closest?.(TILT_SELECTOR) as HTMLElement | null
      if (card !== tiltEl) {
        clearTilt()
        tiltEl = card
        tiltRect = card ? card.getBoundingClientRect() : null
      }
      // Scrolling moves the card, so its place is measured again when needed.
      if (card && !tiltRect) tiltRect = card.getBoundingClientRect()
      if (!card || !tiltRect || !tiltRect.width || !tiltRect.height) return
      const px = (e.clientX - tiltRect.left) / tiltRect.width - 0.5
      const py = (e.clientY - tiltRect.top) / tiltRect.height - 0.5
      card.style.setProperty('--mi-tilt-x', px.toFixed(3))
      card.style.setProperty('--mi-tilt-y', py.toFixed(3))
    }
    const onTiltGeometry = () => { tiltRect = null }
    document.addEventListener('pointermove', onTiltMove, { passive: true })
    window.addEventListener('scroll', onTiltGeometry, { passive: true, capture: true })
    window.addEventListener('resize', onTiltGeometry, { passive: true })

    /* ---- Ambient cursor glow ---- */
    let glow: HTMLDivElement | null = null
    let glowCreated = false
    let glowRaf = 0
    let active = false
    let targetX = window.innerWidth / 2
    let targetY = window.innerHeight / 3
    let curX = targetX
    let curY = targetY
    const tick = () => {
      glowRaf = 0
      if (!glow || !active || document.hidden) return
      curX += (targetX - curX) * 0.14
      curY += (targetY - curY) * 0.14
      glow.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`
      if (Math.abs(targetX - curX) > 0.15 || Math.abs(targetY - curY) > 0.15) {
        glowRaf = requestAnimationFrame(tick)
      }
    }
    const startGlow = () => {
      if (!glowRaf && glow && active && !document.hidden) glowRaf = requestAnimationFrame(tick)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      if (!glow) {
        glow = document.createElement('div')
        glow.className = 'cursor-glow'
        glow.setAttribute('aria-hidden', 'true')
        document.body.appendChild(glow)
        glowCreated = true
        curX = e.clientX
        curY = e.clientY
      }
      targetX = e.clientX
      targetY = e.clientY
      if (!active) {
        active = true
        glow.classList.add('is-active')
      }
      startGlow()
    }
    const onPointerLeave = () => {
      active = false
      glow?.classList.remove('is-active')
    }
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(glowRaf)
        glowRaf = 0
      } else {
        startGlow()
      }
    }
    // Lazy-create the glow on the first pointer move so touch users and
    // static readers never pay for an extra composited layer.
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('mouseleave', onPointerLeave)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelAnimationFrame(glowRaf)
      document.removeEventListener('pointermove', onTiltMove)
      window.removeEventListener('scroll', onTiltGeometry, { capture: true } as EventListenerOptions)
      window.removeEventListener('resize', onTiltGeometry)
      clearTilt()
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('mouseleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      if (glowCreated) glow?.remove()
    }
  }, [])

  return null
}
