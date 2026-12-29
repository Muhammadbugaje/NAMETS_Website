/**
 * Element-aware theme wave.
 *
 * Instead of flooding the page with a single full-screen overlay, every
 * visible element on the page switches its own colours (text, background,
 * border, shadow, icon fill) in a wavy order radiating from the clicked
 * toggle. Each element flips its text + surfaces together, so nothing is
 * ever hidden or covered — the page itself is the transition. A thin,
 * softly wobbling glow ring traces the wave front.
 */
export interface ThemeRevealOptions {
  event?: { clientX?: number; clientY?: number } | null
  element?: HTMLElement | null
  to: 'light' | 'dark'
  apply: () => void
}

let revealing = false

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'BR', 'WBR'])

export function runThemeReveal({ event, element, to, apply }: ThemeRevealOptions) {
  const root = document.documentElement
  const reduce = prefersReducedMotion()
    || root.getAttribute('data-motion') === 'off'
    || root.getAttribute('data-motion') === 'reduced'

  if (reduce || typeof document === 'undefined' || typeof document.body?.append !== 'function') {
    apply()
    return
  }
  if (revealing) return

  const vw = window.innerWidth || 1
  const vh = window.innerHeight || 1
  const rect = element?.getBoundingClientRect?.()
  let x = event && typeof event.clientX === 'number' && (event.clientX || event.clientY)
    ? event.clientX
    : rect ? rect.left + rect.width / 2 : vw - 44
  let y = event && typeof event.clientY === 'number' && (event.clientX || event.clientY)
    ? event.clientY
    : rect ? rect.top + rect.height / 2 : 44
  // Start at the edge of the pressed button nearest to where the finger landed.
  if (rect && element && event && typeof event.clientX === 'number' && !(event.clientX || event.clientY)) {
    x = rect.left + rect.width / 2
    y = rect.top + rect.height / 2
  }
  x = Math.max(0, Math.min(vw, x))
  y = Math.max(0, Math.min(vh, y))

  /* ---- 1. Measure every visible element and give it a wavy delay ---- */
  const SPREAD = 0.9    // seconds for the wave to reach the farthest element
  const DURATION = 420  // ms per-element colour fade
  const touched: HTMLElement[] = []
  const entries: Array<{ el: HTMLElement; travel: number; angle: number }> = []
  let maxTravel = 1

  const nodes = document.body.querySelectorAll<HTMLElement>('*')
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i]
    if (SKIP_TAGS.has(el.tagName)) continue
    if (el.closest('.nm-theme-front, .theme-reveal, .nm-brand-loader, .nm-loader')) continue
    // SVG internals inherit currentColor from their root; animate the root only.
    if ((el as unknown as { ownerSVGElement?: SVGElement | null }).ownerSVGElement) continue
    if (el.classList.contains('is-theme-flipping')) continue
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) continue
    if (r.bottom < -80 || r.top > vh + 80 || r.right < -80 || r.left > vw + 80) continue

    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const dx = cx - x
    const dy = cy - y
    const dist = Math.hypot(dx * 1.08, dy)
    const angle = Math.atan2(dy, dx)
    // Wobbling front: two low-frequency waves make the leading edge curl.
    const wobble = Math.sin(angle * 3 + dist / 96) * 26 + Math.sin(angle * 5 - dist / 54) * 10
    const travel = Math.max(0, dist + wobble)
    entries.push({ el, travel, angle })
    if (travel > maxTravel) maxTravel = travel
  }

  root.classList.add('nm-theme-wave')
  root.style.setProperty('--nm-wave-dur', `${DURATION}ms`)
  for (let i = 0; i < entries.length; i++) {
    const { el, travel } = entries[i]
    const delay = (travel / maxTravel) * SPREAD
    el.style.setProperty('--nm-wave-delay', `${delay.toFixed(3)}s`)
    touched.push(el)
  }

  /* ---- 2. Thin wavy glow ring tracing the wave front (not a fill) ---- */
  const radius = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) + 36)
  const front = document.createElement('div')
  front.className = `nm-theme-front nm-theme-front--to-${to}`
  front.setAttribute('aria-hidden', 'true')
  front.style.left = `${x}px`
  front.style.top = `${y}px`
  front.style.width = `${radius * 2}px`
  front.style.height = `${radius * 2}px`
  front.style.setProperty('--nm-front-dur', `${Math.round(SPREAD * 1000 + 260)}ms`)
  front.innerHTML = '<span class="nm-theme-front-ring nm-theme-front-ring--a"></span>'
    + '<span class="nm-theme-front-ring nm-theme-front-ring--b"></span>'

  revealing = true
  element?.classList.add('is-theme-flipping')
  document.body.appendChild(front)

  /* ---- 3. Switch theme right after delays are committed, so each
     element begins its own colour transition when the wave reaches it. ---- */
  let applied = false
  const applyOnce = () => {
    if (applied) return
    applied = true
    try { apply() } catch { /* theme swap must never stall */ }
  }
  const raf = typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame
    : (cb: FrameRequestCallback) => window.setTimeout(() => cb(0), 16)
  raf(() => raf(() => applyOnce()))
  const swapTimer = window.setTimeout(applyOnce, 80)

  let finished = false
  const total = Math.round(SPREAD * 1000 + DURATION + 160)
  const finish = () => {
    if (finished) return
    finished = true
    applyOnce()
    window.clearTimeout(swapTimer)
    root.classList.remove('nm-theme-wave')
    root.style.removeProperty('--nm-wave-dur')
    for (let i = 0; i < touched.length; i++) {
      touched[i].style.removeProperty('--nm-wave-delay')
    }
    if (front.parentNode) front.parentNode.removeChild(front)
    element?.classList.remove('is-theme-flipping')
    revealing = false
  }
  window.setTimeout(finish, total)
}
