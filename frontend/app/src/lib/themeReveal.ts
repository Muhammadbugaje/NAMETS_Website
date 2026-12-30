/**
 * Element-aware theme wave (v2).
 *
 * Primary path: the View Transitions API. The browser snapshots the page in
 * the old theme, we swap the theme inside the transition callback, and the
 * snapshot of the NEW theme is revealed on top through an expanding, softly
 * wobbling clip-path that starts at the pressed toggle. Because the entire
 * new rendering is revealed behind that one front, every element — cards,
 * text, gradients, SVG internals, pseudo-elements, shadows, borders — flips
 * at the exact moment the wave crosses it. Nothing lags, nothing snaps.
 *
 * The toggle itself is a named view-transition group, so it stays above the
 * wave and performs its squash / icon-morph animation while the page flips.
 * A glowing wobbly ring (another named group) traces the wave front.
 *
 * Fallback (browsers without same-document View Transitions): every visible
 * element, including SVG children and ::before/::after pseudo-elements,
 * keeps its old colours until the wave reaches it, then morphs to the new
 * colours with a per-element Web Animation. Reduced motion applies at once.
 */
export interface ThemeRevealOptions {
  event?: { clientX?: number; clientY?: number } | null
  element?: HTMLElement | null
  to: 'light' | 'dark'
  apply: () => void
}

let revealing = false
let waveSeq = 0

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

interface Origin { x: number; y: number }

function resolveOrigin(
  event: ThemeRevealOptions['event'],
  element: HTMLElement | null | undefined,
  vw: number,
  vh: number,
): Origin {
  const rect = element?.getBoundingClientRect?.()
  const hasEvent = !!event && typeof event.clientX === 'number' && typeof event.clientY === 'number'
    && (event.clientX !== 0 || event.clientY !== 0)
  let x = vw / 2
  let y = vh / 2
  if (hasEvent) {
    x = Number(event!.clientX)
    y = Number(event!.clientY)
  }
  // Anchor on the toggle itself: if the event point is missing (keyboard
  // activation) use the button centre; if it fell oddly, clamp into the button.
  if (rect && rect.width > 0 && rect.height > 0) {
    const pad = 2
    if (!hasEvent) {
      x = rect.left + rect.width / 2
      y = rect.top + rect.height / 2
    } else {
      x = Math.max(rect.left - pad, Math.min(rect.right + pad, x))
      y = Math.max(rect.top - pad, Math.min(rect.bottom + pad, y))
    }
  }
  return {
    x: Math.max(0, Math.min(vw, x)),
    y: Math.max(0, Math.min(vh, y)),
  }
}

const easeWave = (p: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 2.15)

/** Build a wobbly polygon clip-path covering an expanding wave front. */
function wavePolygon(
  progress: number, x: number, y: number, maxR: number, points = 64,
): string {
  const p = Math.max(0, Math.min(1, progress))
  const eased = easeWave(p)
  const radius = Math.max(0.5, maxR * eased)
  // Wobble grows with the front, softens away at the very end so the final
  // keyframe cleanly covers the whole viewport.
  const wobbleAmp = radius * (0.042 * Math.sin(Math.PI * Math.min(1, p * 1.15)) + 0.018 * (1 - p))
  const pts: string[] = []
  for (let i = 0; i < points; i++) {
    const theta = (i / points) * Math.PI * 2
    const wobble = (
      Math.sin(theta * 3 + p * 5.2) * 0.62
      + Math.sin(theta * 5 - p * 4.1 + 1.3) * 0.28
      + Math.sin(theta * 8 + p * 2.4) * 0.10
    ) * wobbleAmp
    const r = Math.max(0.5, radius + wobble)
    pts.push(`${(x + Math.cos(theta) * r).toFixed(1)}px ${(y + Math.sin(theta) * r).toFixed(1)}px`)
  }
  return `polygon(${pts.join(', ')})`
}

function buildVtStylesheet(
  id: string, x: number, y: number, vw: number, vh: number,
  maxR: number, ringBaseR: number, duration: number, steps = 30,
): string {
  const frames: string[] = []
  const ringFrames: string[] = []
  for (let i = 0; i <= steps; i++) {
    const p = i / steps
    const pct = (p * 100).toFixed(2)
    frames.push(`${pct}% { clip-path: ${wavePolygon(p, x, y, maxR)}; }`)
    const eased = easeWave(p)
    const scale = Math.max(0.001, (maxR * eased) / ringBaseR)
    const rot = (-10 + 26 * p).toFixed(2)
    ringFrames.push(`${pct}% { transform: scale(${scale.toFixed(4)}) rotate(${rot}deg); }`)
  }
  const ringOpacityFrames = [
    '0% { opacity: 0; }',
    '7% { opacity: .95; }',
    '55% { opacity: .72; }',
    '86% { opacity: .42; }',
    '100% { opacity: 0; }',
  ].join('\n  ')
  return `
@keyframes nmVtWaveClip_${id} {
  ${frames.join('\n  ')}
}
@keyframes nmVtRingScale_${id} {
  ${ringFrames.join('\n  ')}
}
@keyframes nmVtRingFade_${id} {
  ${ringOpacityFrames}
}
@keyframes nmVtToggleOld_${id} {
  0% { opacity: 1; transform: rotate(0deg) scale(1); }
  30% { opacity: .55; transform: rotate(-70deg) scale(.52); }
  62% { opacity: 0; transform: rotate(-110deg) scale(.3); }
  100% { opacity: 0; transform: rotate(-110deg) scale(.3); }
}
@keyframes nmVtToggleNew_${id} {
  0% { opacity: 0; transform: rotate(80deg) scale(.45); }
  34% { opacity: .7; transform: rotate(30deg) scale(.85); }
  66% { opacity: 1; transform: rotate(-6deg) scale(1.14); filter: drop-shadow(0 0 12px rgba(200,169,81,.85)); }
  84% { transform: rotate(2deg) scale(.97); filter: drop-shadow(0 0 6px rgba(200,169,81,.4)); }
  100% { opacity: 1; transform: rotate(0deg) scale(1); filter: drop-shadow(0 0 0 rgba(200,169,81,0)); }
}
::view-transition-old(root),
::view-transition-new(root) {
  animation: none !important;
  mix-blend-mode: normal !important;
}
::view-transition-old(root) { z-index: 1; }
::view-transition-new(root) {
  z-index: 2;
  animation: nmVtWaveClip_${id} ${duration}ms linear both !important;
  will-change: clip-path;
}
::view-transition-group(nm-theme-toggle) { z-index: 2147483002; }
::view-transition-image-pair(nm-theme-toggle) { isolation: auto; }
::view-transition-old(nm-theme-toggle),
::view-transition-new(nm-theme-toggle) {
  mix-blend-mode: normal !important;
  animation-duration: ${Math.round(duration * 1.02)}ms !important;
  animation-timing-function: cubic-bezier(.34, 1.56, .64, 1) !important;
  animation-fill-mode: both !important;
}
::view-transition-old(nm-theme-toggle) { animation-name: nmVtToggleOld_${id} !important; }
::view-transition-new(nm-theme-toggle) { animation-name: nmVtToggleNew_${id} !important; }
::view-transition-group(nm-wave-ring) {
  z-index: 2147483001;
  transform-origin: ${x}px ${y}px;
  animation: nmVtRingScale_${id} ${duration}ms linear both !important;
}
::view-transition-old(nm-wave-ring),
::view-transition-new(nm-wave-ring) {
  animation: nmVtRingFade_${id} ${duration}ms linear both !important;
  mix-blend-mode: normal !important;
}
::view-transition-image-pair(nm-wave-ring) { isolation: auto; }
.nm-vt-ring-a {
  fill: none; stroke: rgba(200, 169, 81, .9); stroke-width: 2.5;
  filter: drop-shadow(0 0 10px rgba(200, 169, 81, .75)) drop-shadow(0 0 26px rgba(47, 143, 107, .5));
}
.nm-vt-ring-b {
  fill: none; stroke: rgba(255, 255, 255, .66); stroke-width: 1.4;
  stroke-dasharray: 16 12; stroke-linecap: round;
}
.nm-theme-front--vt {
  border-radius: 0 !important;
  transform: none !important;
  opacity: 0;
  animation: nmVtRealRing_${id} ${duration}ms linear both;
}
@keyframes nmVtRealRing_${id} {
  0%, 98% { opacity: 1; }
  100% { opacity: 0; }
}
.nm-theme-front--to-light .nm-vt-ring-a {
  stroke: rgba(15, 61, 46, .42);
  filter: drop-shadow(0 0 8px rgba(255, 255, 255, .7)) drop-shadow(0 0 22px rgba(47, 143, 107, .35));
}
.nm-theme-front--to-light .nm-vt-ring-b { stroke: rgba(169, 133, 58, .62); }
.nm-theme-front--to-dark .nm-vt-ring-b { stroke: rgba(122, 220, 180, .46); }
`
}

function runViewTransition(
  id: string, origin: Origin, to: 'light' | 'dark', element: HTMLElement | null | undefined,
  apply: () => void,
): void {
  const vw = window.innerWidth || 1
  const vh = window.innerHeight || 1
  const { x, y } = origin
  const maxR = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) * 1.06 + 48
  const duration = window.innerWidth < 640 ? 820 : 940
  const ringBaseR = Math.max(24, Math.min(vw, vh) * 0.34)

  const style = document.createElement('style')
  style.id = `nm-theme-vt-style-${id}`
  style.textContent = buildVtStylesheet(id, x, y, vw, vh, maxR, ringBaseR, duration)
  document.head.appendChild(style)

  // Glowing wobbly rings travel with the wave front as their own named group.
  const ring = document.createElement('div')
  ring.className = `nm-theme-front nm-theme-front--vt nm-theme-front--to-${to}`
  ring.setAttribute('aria-hidden', 'true')
  ring.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:2147483000;transform:none;border-radius:0;view-transition-name:nm-wave-ring;`
  ring.innerHTML = `<svg width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}" style="position:absolute;inset:0;width:${vw}px;height:${vh}px;overflow:visible" aria-hidden="true">`
    + `<circle class="nm-vt-ring-a" cx="${x}" cy="${y}" r="${ringBaseR}"/>`
    + `<circle class="nm-vt-ring-b" cx="${x}" cy="${y}" r="${ringBaseR - 7}"/>`
    + `</svg>`
  document.body.appendChild(ring)

  const toggle = element && element.style ? element : null
  if (toggle) toggle.style.viewTransitionName = 'nm-theme-toggle'
  if (toggle) toggle.classList.add('is-theme-flipping')
  document.documentElement.classList.add('nm-theme-wave')

  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    revealing = false
    try { if (toggle) toggle.style.removeProperty('view-transition-name') } catch { /* noop */ }
    if (toggle) toggle.classList.remove('is-theme-flipping')
    document.documentElement.classList.remove('nm-theme-wave')
    if (ring.parentNode) ring.parentNode.removeChild(ring)
    if (style.parentNode) style.parentNode.removeChild(style)
  }

  revealing = true
  let applied = false
  const applyOnce = () => {
    if (applied) return
    applied = true
    try { apply() } catch { /* theme swap must never stall */ }
    try { window.dispatchEvent(new CustomEvent('namets:theme-wave', { detail: { to } })) } catch { /* noop */ }
  }
  try {
    const vt = (document as unknown as {
      startViewTransition: (cb: () => void) => { finished: Promise<void>; ready: Promise<void>; updateCallbackDone: Promise<void> }
    }).startViewTransition(() => applyOnce())
    vt.finished.then(cleanup).catch(cleanup)
  } catch {
    // If the browser refuses the transition, apply immediately.
    applyOnce()
    cleanup()
    return
  }
  // Safety net: never leave the toggle/ring stuck if the tab was hidden.
  window.setTimeout(() => {
    applyOnce()
    if (document.visibilityState === 'hidden') cleanup()
  }, duration + 900)
}

/* ------------------------------------------------------------------ */
/* Web Animations fallback (no View Transitions support)               */
/* ------------------------------------------------------------------ */
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'BR', 'WBR'])
const COLOR_PROPS = [
  'color', 'background-color', 'border-top-color', 'border-right-color',
  'border-bottom-color', 'border-left-color', 'outline-color',
  'text-decoration-color', 'fill', 'stroke', 'stop-color', 'flood-color',
  'lighting-color', 'box-shadow', 'caret-color', 'accent-color',
]

interface FallbackEntry {
  el: HTMLElement | SVGElement
  pseudo: '::before' | '::after' | null
  travel: number
  old: Record<string, string>
}

function snapshotStyle(cs: CSSStyleDeclaration): Record<string, string> {
  const out: Record<string, string> = {}
  for (let i = 0; i < COLOR_PROPS.length; i++) {
    const p = COLOR_PROPS[i]
    const v = cs.getPropertyValue(p)
    if (v) out[p] = v
  }
  return out
}

function runFallback(
  id: string, origin: Origin, to: 'light' | 'dark', element: HTMLElement | null | undefined,
  apply: () => void,
): void {
  const root = document.documentElement
  const vw = window.innerWidth || 1
  const vh = window.innerHeight || 1
  const { x, y } = origin
  const SPREAD = 860
  const DURATION = 460
  const maxR = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y))
  const dur = window.innerWidth < 640 ? 820 : 940
  const entries: FallbackEntry[] = []
  let maxTravel = 1

  const consider = (el: HTMLElement | SVGElement, pseudo: '::before' | '::after' | null, r: DOMRect) => {
    if (r.width === 0 && r.height === 0) return
    if (r.bottom < -60 || r.top > vh + 60 || r.right < -60 || r.left > vw + 60) return
    let cs: CSSStyleDeclaration
    try { cs = window.getComputedStyle(el, pseudo) } catch { return }
    if (pseudo && cs.content === 'none') return
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const dx = cx - x
    const dy = cy - y
    const dist = Math.hypot(dx * 1.06, dy)
    const angle = Math.atan2(dy, dx)
    const wobble = Math.sin(angle * 3 + dist / 96) * 24 + Math.sin(angle * 5 - dist / 54) * 9
    const travel = Math.max(0, dist + wobble)
    const old = snapshotStyle(cs)
    if (!Object.keys(old).length) return
    entries.push({ el, pseudo, travel, old })
    if (travel > maxTravel) maxTravel = travel
  }

  const nodes = document.body.querySelectorAll<HTMLElement | SVGElement>('*')
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i]
    if (SKIP_TAGS.has(el.tagName)) continue
    if (el.closest && el.closest('.nm-theme-front, .theme-reveal, .nm-brand-loader, .nm-loader')) continue
    const r = el.getBoundingClientRect()
    consider(el, null, r)
    // Pseudo-elements use the element's box for wave timing.
    if (r.width > 0 || r.height > 0) {
      consider(el, '::before', r)
      consider(el, '::after', r)
    }
  }

  // Build the fallback ring overlay.
  const radius = Math.ceil(maxR + 60)
  const front = document.createElement('div')
  front.className = `nm-theme-front nm-theme-front--to-${to}`
  front.setAttribute('aria-hidden', 'true')
  front.style.left = `${x}px`
  front.style.top = `${y}px`
  front.style.width = `${radius * 2}px`
  front.style.height = `${radius * 2}px`
  front.style.setProperty('--nm-front-dur', `${dur}ms`)
  front.innerHTML = '<span class="nm-theme-front-ring nm-theme-front-ring--a"></span>'
    + '<span class="nm-theme-front-ring nm-theme-front-ring--b"></span>'

  const toggle = element && element.style ? element : null
  revealing = true
  root.classList.add('nm-theme-fallback')
  if (toggle) toggle.classList.add('is-theme-flipping')
  document.body.appendChild(front)

  // Swap the theme first, then morph every element from its captured old
  // colours to the live new colours. `fill: backwards` holds the old look
  // during each element's wave delay, so nothing flips before its turn.
  try { apply() } catch { /* noop */ }
  try { window.dispatchEvent(new CustomEvent('namets:theme-wave', { detail: { to } })) } catch { /* noop */ }

  const animations: Animation[] = []
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]
    const delay = (entry.travel / maxTravel) * SPREAD
    let cs: CSSStyleDeclaration
    try { cs = window.getComputedStyle(entry.el, entry.pseudo) } catch { continue }
    const from: Record<string, string> = {}
    const toKf: Record<string, string> = {}
    let changed = false
    for (const p in entry.old) {
      const nv = cs.getPropertyValue(p)
      if (!nv || nv === entry.old[p]) continue
      from[p] = entry.old[p]
      toKf[p] = nv
      changed = true
    }
    if (!changed) continue
    try {
      const opts: KeyframeAnimationOptions & { pseudoElement?: string } = {
        duration: DURATION,
        delay,
        easing: 'cubic-bezier(.22,.78,.22,1)',
        fill: 'backwards',
      }
      if (entry.pseudo) opts.pseudoElement = entry.pseudo
      const anim = entry.el.animate([from, toKf], opts as KeyframeAnimationOptions)
      animations.push(anim)
    } catch { /* element cannot animate; it already shows the new theme */ }
  }

  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    revealing = false
    root.classList.remove('nm-theme-fallback')
    for (let i = 0; i < animations.length; i++) {
      try { animations[i].cancel() } catch { /* noop */ }
    }
    if (front.parentNode) front.parentNode.removeChild(front)
    if (toggle) toggle.classList.remove('is-theme-flipping')
    void id
  }
  window.setTimeout(finish, Math.round(SPREAD + DURATION + 180))
}

/* ------------------------------------------------------------------ */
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
  const origin = resolveOrigin(event, element, vw, vh)
  const id = String(++waveSeq)
  revealing = true
  const hasVt = typeof (document as unknown as { startViewTransition?: unknown }).startViewTransition === 'function'
  if (hasVt) {
    revealing = false // runViewTransition owns the flag
    runViewTransition(id, origin, to, element, apply)
  } else {
    revealing = false // runFallback owns the flag
    runFallback(id, origin, to, element, apply)
  }
}
