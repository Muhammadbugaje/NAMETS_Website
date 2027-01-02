/**
 * Scroll memory + cancellable smooth scrolling for the whole SPA.
 *
 * Every visited URL (path + search) remembers its scroll offset for the
 * tab session. Browser Back/Forward (POP) returns to exactly where the
 * reader left off — page 2 of a list, mid-article, and so on — instead of
 * always landing at the top. Restorations glide with an eased animation
 * that stops the instant the reader touches, scrolls or presses a key, so
 * the page never fights the user for control.
 */
const KEY = 'namets:scroll-memory:v1'
const MAX_ENTRIES = 60

type ScrollMap = Record<string, number>
type StopFn = () => void
type GlideOutcome = 'done' | 'abort'

export interface SmoothScrollOptions {
  /** Duration in milliseconds (auto-scaled by distance when omitted). */
  duration?: number
  onDone?: () => void
  /** Fired when the animation was aborted by a user gesture or cancellation. */
  onInterrupt?: () => void
}

export interface ElementScrollOptions extends SmoothScrollOptions {
  block?: 'start' | 'center' | 'end' | 'nearest'
  offset?: number
}

/** Internal handle for the one active scroll animation/restore (if any). */
let activeStop: StopFn | null = null

function read(): ScrollMap {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as ScrollMap) : {}
  } catch { return {} }
}

export function rememberScroll(url: string, y: number) {
  if (!url || !Number.isFinite(y)) return
  try {
    const map = read()
    map[url] = Math.round(y)
    const keys = Object.keys(map)
    if (keys.length > MAX_ENTRIES) {
      for (const k of keys.slice(0, keys.length - MAX_ENTRIES)) delete map[k]
    }
    sessionStorage.setItem(KEY, JSON.stringify(map))
  } catch { /* ignore */ }
}

export function recallScroll(url: string): number {
  try {
    return read()[url] || 0
  } catch { return 0 }
}

function prefersReducedMotion(): boolean {
  try { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false } catch { return false }
}

function maxScrollY(): number {
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
}

function jumpTo(y: number) {
  const top = Math.max(0, Math.min(Number.isFinite(y) ? y : 0, maxScrollY()))
  try { window.scrollTo({ top, left: 0, behavior: 'instant' as ScrollBehavior }) }
  catch { window.scrollTo(0, top) }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** The user gestures that immediately hand control back to the reader. */
const USER_EVENTS: (keyof WindowEventMap)[] = ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown']

/** Cancel any in-flight eased scroll without landing at the target. */
export function cancelSmoothScroll() {
  const stop = activeStop
  activeStop = null
  stop?.()
}

/**
 * Core eased glide. Registers capture-phase user-gesture listeners so any
 * tap, touch-drag, wheel or key press aborts it on the spot. When
 * `manageActive` is false the caller (restoreScroll) owns `activeStop`.
 */
function startGlide(
  targetY: number,
  opts: SmoothScrollOptions,
  manageActive: boolean,
): StopFn {
  const startY = window.scrollY
  const distance = Math.abs(targetY - startY)
  // In the app the old place has to be there before the page slides in.
  if (prefersReducedMotion() || distance < 2 || (!manageActive && document.documentElement.classList.contains('is-app'))) {
    jumpTo(targetY)
    opts.onDone?.()
    return () => {}
  }

  const duration = Math.max(180, opts.duration ?? Math.min(640, 240 + distance * 0.22))
  let raf = 0
  let stopped = false
  let startedAt = 0

  const cleanup = () => {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    for (const ev of USER_EVENTS) window.removeEventListener(ev, onUser, true)
  }

  const abort = () => stop('abort')
  const onUser = () => stop('abort')

  const stop = (outcome: GlideOutcome) => {
    if (stopped) return
    stopped = true
    cleanup()
    if (manageActive && activeStop === abort) activeStop = null
    if (outcome === 'done') opts.onDone?.()
    else opts.onInterrupt?.()
  }

  const step = (now: number) => {
    if (stopped) return
    if (!startedAt) startedAt = now
    const t = Math.min(1, (now - startedAt) / duration)
    // Recompute the endpoint so lazy images/content expanding the page mid-flight
    // do not leave the reader short of the requested position.
    const liveEnd = Math.max(0, Math.min(targetY, maxScrollY()))
    const y = startY + (liveEnd - startY) * easeInOutCubic(t)
    try { window.scrollTo({ top: y, left: 0, behavior: 'instant' as ScrollBehavior }) }
    catch { window.scrollTo(0, y) }
    if (t >= 1) {
      stop('done')
      return
    }
    raf = requestAnimationFrame(step)
  }

  for (const ev of USER_EVENTS) {
    window.addEventListener(ev, onUser, { capture: true, passive: ev !== 'keydown' })
  }
  if (manageActive) activeStop = abort
  raf = requestAnimationFrame(step)
  return abort
}

/**
 * Smoothly scroll the window to `targetY`. The endpoint is re-clamped every
 * frame so pages that finish loading/growing mid-flight still land correctly.
 * Any pointer down, touch, wheel or key press cancels the animation on the
 * spot and leaves the page exactly where the reader interrupted it.
 *
 * Returns a manual cancel function.
 */
export function scrollToY(targetY: number, opts: SmoothScrollOptions = {}): () => void {
  cancelSmoothScroll()
  if (!Number.isFinite(targetY)) {
    opts.onDone?.()
    return () => {}
  }
  return startGlide(targetY, opts, true)
}

/** Glide an element into view (center by default) with the same abort-on-tap behaviour. */
export function scrollElementIntoView(el: Element, opts: ElementScrollOptions = {}): () => void {
  const rect = el.getBoundingClientRect()
  const viewport = window.innerHeight || document.documentElement.clientHeight
  const offset = opts.offset ?? 0
  const block = opts.block ?? 'center'
  const top = window.scrollY + rect.top
  const bottom = window.scrollY + rect.bottom
  if (block === 'nearest' && rect.top >= 0 && rect.bottom <= viewport) return () => {}
  let target: number
  if (block === 'center') target = top + rect.height / 2 - viewport / 2 + offset
  else if (block === 'end') target = bottom - viewport + offset
  else if (block === 'nearest') target = rect.top < 0 ? top + offset : bottom - viewport + offset
  else target = top + offset
  return scrollToY(target, opts)
}

/**
 * Restore a remembered offset with a smooth glide. Zero resets to the top
 * instantly. If the page was still shorter than the destination when the
 * glide ended (data still loading), we wait briefly for content to grow and
 * finish the glide — but only while the reader has not touched the page.
 * Any tap, touch, wheel or keypress cancels everything permanently for this
 * restore, so the remembered offset is never forced back afterwards.
 */
export function restoreScroll(y: number, onDone?: () => void, onInterrupt?: () => void): () => void {
  cancelSmoothScroll()
  if (!y || !Number.isFinite(y) || y <= 0) {
    jumpTo(0)
    onDone?.()
    return () => {}
  }
  const target = Math.round(y)
  let settled = false
  let stopGlide: StopFn | null = null
  let observer: ResizeObserver | null = null
  let timer = 0

  const waitUser = () => {
    /* While waiting for content to grow there is no glide listener yet;
       any reader gesture aborts the pending restore. */
    abortRestore()
  }

  const cleanupWait = () => {
    if (observer) { observer.disconnect(); observer = null }
    if (timer) { window.clearTimeout(timer); timer = 0 }
    for (const ev of USER_EVENTS) window.removeEventListener(ev, waitUser, true)
  }

  const settle = () => {
    if (settled) return
    settled = true
    cleanupWait()
    if (activeStop === cancel) activeStop = null
    onDone?.()
  }

  const abortRestore = () => {
    if (settled) return
    settled = true
    cleanupWait()
    if (activeStop === cancel) activeStop = null
    const g = stopGlide
    stopGlide = null
    if (g) g()
    onInterrupt?.()
  }
  const cancel = () => abortRestore()

  const beginGlide = (duration?: number) => {
    if (settled) return
    stopGlide = startGlide(target, {
      duration,
      onDone: () => {
        stopGlide = null
        if (settled) return
        // Page shorter than the destination? Wait briefly for content to grow.
        if (maxScrollY() + 2 < target) waitForGrowth()
        else settle()
      },
      onInterrupt: () => {
        stopGlide = null
        if (settled) return
        settled = true
        cleanupWait()
        if (activeStop === cancel) activeStop = null
        onInterrupt?.()
      },
    }, false)
  }

  const waitForGrowth = () => {
    if (settled) return
    if (typeof ResizeObserver === 'undefined') { settle(); return }
    for (const ev of USER_EVENTS) window.addEventListener(ev, waitUser, { capture: true, passive: ev !== 'keydown' })
    const maybeFinish = () => {
      if (settled) return
      if (maxScrollY() + 2 >= target) {
        cleanupWait()
        beginGlide(260)
      }
    }
    observer = new ResizeObserver(maybeFinish)
    observer.observe(document.body)
    observer.observe(document.documentElement)
    timer = window.setTimeout(() => {
      if (settled) return
      cleanupWait()
      if (maxScrollY() + 2 >= target) beginGlide(200)
      else settle()
    }, 1600)
  }

  activeStop = cancel
  beginGlide()
  return cancel
}
