/**
 * Liquid-glass circular theme reveal.
 *
 * Expands a frosted, wave-rippled circle from the exact point the theme
 * button was pressed, swaps the theme while the glass sheet covers the page,
 * then lets the new theme settle underneath. Falls back to an instant swap
 * for reduced-motion users and browsers without the Web Animations API.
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

export function runThemeReveal({ event, element, to, apply }: ThemeRevealOptions) {
  const root = document.documentElement
  const reduce = prefersReducedMotion()
    || root.getAttribute('data-motion') === 'off'
    || root.getAttribute('data-motion') === 'reduced'

  if (reduce || revealing || typeof document === 'undefined' || typeof document.body?.append !== 'function') {
    if (!reduce && revealing) return
    apply()
    return
  }

  const rect = element?.getBoundingClientRect?.()
  const vw = window.innerWidth || 1
  const vh = window.innerHeight || 1
  let x = event && typeof event.clientX === 'number' && (event.clientX || event.clientY)
    ? event.clientX
    : rect ? rect.left + rect.width / 2 : vw - 44
  let y = event && typeof event.clientY === 'number' && (event.clientX || event.clientY)
    ? event.clientY
    : rect ? rect.top + rect.height / 2 : 44
  x = Math.max(0, Math.min(vw, x))
  y = Math.max(0, Math.min(vh, y))
  const radius = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) + 28)

  const overlay = document.createElement('div')
  overlay.className = `theme-reveal theme-reveal--to-${to}`
  overlay.setAttribute('aria-hidden', 'true')
  overlay.style.setProperty('--tx', `${x}px`)
  overlay.style.setProperty('--ty', `${y}px`)
  overlay.style.setProperty('--tr', `${radius}px`)
  overlay.innerHTML = '<span class="theme-reveal-glass"></span>'
    + '<span class="theme-reveal-wave theme-reveal-wave--a"></span>'
    + '<span class="theme-reveal-wave theme-reveal-wave--b"></span>'
    + '<span class="theme-reveal-wave theme-reveal-wave--c"></span>'

  revealing = true
  element?.classList.add('is-theme-flipping')
  document.body.appendChild(overlay)

  let applied = false
  const applyOnce = () => {
    if (applied) return
    applied = true
    apply()
  }

  const finish = () => {
    applyOnce()
    overlay.remove()
    element?.classList.remove('is-theme-flipping')
    revealing = false
  }

  // Start the theme swap once the glass sheet covers most of the viewport.
  const swapTimer = window.setTimeout(applyOnce, 280)

  const from = `circle(0px at ${x}px ${y}px)`
  const toClip = `circle(${radius}px at ${x}px ${y}px)`

  if (typeof overlay.animate !== 'function') {
    window.setTimeout(() => {
      window.clearTimeout(swapTimer)
      finish()
    }, 40)
    return
  }

  const anim = overlay.animate(
    [
      { clipPath: from, opacity: 1 },
      { clipPath: toClip, opacity: 1 },
    ],
    {
      duration: 860,
      easing: 'cubic-bezier(.22,.78,.22,1)',
      fill: 'forwards',
    },
  )

  const done = () => {
    window.clearTimeout(swapTimer)
    finish()
  }
  if (anim && anim.finished && typeof anim.finished.then === 'function') {
    anim.finished.then(done).catch(done)
  } else {
    window.setTimeout(done, 900)
  }
}
