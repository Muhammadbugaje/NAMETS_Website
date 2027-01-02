/**
 * Global micro-interaction layer (progressive enhancement).
 *
 *  - liquid ripple on every button / nav item / card action (pointerdown)
 *  - automatic "busy" feedback on plain form submits (dots + shimmer)
 *  - lightweight brand confetti for celebratory moments (orders, applications)
 *
 * Everything is delegated from document, respects reduced motion and never
 * blocks the underlying action.
 */

import { feel } from '../native/bridge'

let started = false

const RIPPLE_SELECTOR = [
  '.btn', '.icon-btn', '.topbar-cta', '.topbar-link', '.topbar-pop-link',
  '.hero-btn', '.hero-dot', '.hero-static-btn', '.ps-pill', '.ps-top-btn',
  '.ps-side-link', '.ps-side-signout', '.ps-menu-btn', '.ps-theme-btn',
  '.drawer-nav a', '.drawer-account a', '.auth-google', '.pw-eye',
  '.linklike', '.doc-download', '.exco-btn', '.exco-tab', '.ss-tab',
  '.ss-save-btn', '.ss-save-btn-bottom', '.ss-cancel-btn', '.dj-theme-btn',
  '.site-logo', '.drawer-close', '.menu-btn', '.order-form button[type="submit"]',
  '.apply-save button[type="submit"]', 'button[type="submit"]', '.choice-card',
  '.sd-theme-option',
].join(',')

function reducedMotion(): boolean {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

function visible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false
  if (el.closest('[disabled], [aria-disabled="true"], [data-no-ripple]')) return false
  return true
}

function spawnRipple(target: HTMLElement, clientX: number, clientY: number) {
  const rect = target.getBoundingClientRect()
  const size = Math.max(rect.width, rect.height) * 1.75
  const ripple = document.createElement('span')
  ripple.className = 'mi-ripple'
  ripple.setAttribute('aria-hidden', 'true')
  ripple.style.width = `${size}px`
  ripple.style.height = `${size}px`
  ripple.style.left = `${clientX - rect.left}px`
  ripple.style.top = `${clientY - rect.top}px`
  target.classList.add('mi-ripple-host')
  target.appendChild(ripple)
  const remove = () => ripple.remove()
  if (typeof ripple.animate === 'function') {
    ripple.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0)', opacity: 0.42 },
        { transform: 'translate(-50%, -50%) scale(.55)', opacity: 0.26, offset: 0.45 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
      ],
      { duration: 680, easing: 'cubic-bezier(.22,.8,.22,1)' },
    ).finished.then(remove, remove)
    window.setTimeout(remove, 900)
  } else {
    window.setTimeout(remove, 20)
  }
}

/** Spray a short burst of brand-coloured paper pieces from a screen point. */
export function burstConfetti(origin?: { x?: number; y?: number }) {
  feel('done')
  if (reducedMotion() || typeof document === 'undefined') return
  const x = origin?.x ?? window.innerWidth / 2
  const y = origin?.y ?? window.innerHeight * 0.4
  const layer = document.createElement('div')
  layer.className = 'mi-confetti-layer'
  layer.setAttribute('aria-hidden', 'true')
  document.body.appendChild(layer)
  const colors = ['#c8a951', '#f3e2b0', '#2f8f6b', '#0f3d2e', '#e8c66f', '#ffffff', '#7ad9b6']
  const count = 36
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span')
    piece.className = 'mi-confetti-piece'
    piece.style.left = `${x}px`
    piece.style.top = `${y}px`
    piece.style.background = colors[i % colors.length]
    piece.style.width = `${5 + Math.random() * 6}px`
    piece.style.height = `${8 + Math.random() * 8}px`
    piece.style.borderRadius = i % 4 === 0 ? '50%' : '2px'
    layer.appendChild(piece)
    if (typeof piece.animate !== 'function') continue
    const angle = (-Math.PI / 2) + (Math.random() - 0.5) * 2.5
    const power = 110 + Math.random() * 230
    const dx = Math.cos(angle) * power
    const dy = Math.sin(angle) * power - 40
    const fall = 180 + Math.random() * 160
    const rot = (Math.random() - 0.5) * 780
    const dur = 760 + Math.random() * 520
    piece.animate(
      [
        { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(.6)', opacity: 1 },
        { transform: `translate3d(${dx}px, ${dy}px, 0) rotate(${rot * 0.5}deg) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate3d(${dx * 0.92}px, ${dy + fall}px, 0) rotate(${rot}deg) scale(.85)`, opacity: 0 },
      ],
      { duration: dur, easing: 'cubic-bezier(.16,.72,.28,1)' },
    ).finished.catch(() => {})
  }
  window.setTimeout(() => layer.remove(), 1550)
}

function bindAutoLoading(btn: HTMLButtonElement) {
  if (btn.classList.contains('mi-action-btn') || btn.dataset.miStatic !== undefined) return
  if (btn.classList.contains('mi-auto-loading')) return
  btn.classList.add('mi-auto-loading')
  const fx = document.createElement('span')
  fx.className = 'mi-auto-fx'
  fx.setAttribute('aria-hidden', 'true')
  fx.innerHTML = '<i></i><i></i><i></i>'
  btn.appendChild(fx)
  let cleaned = false
  const done = (flash: boolean) => {
    if (cleaned) return
    cleaned = true
    btn.classList.remove('mi-auto-loading')
    fx.remove()
    if (flash) {
      btn.classList.add('mi-auto-done')
      window.setTimeout(() => btn.classList.remove('mi-auto-done'), 900)
    }
  }
  const timer = window.setTimeout(() => done(false), 12000)
  if (typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver(() => {
      if (!btn.disabled && btn.getAttribute('aria-disabled') !== 'true') {
        mo.disconnect()
        window.clearTimeout(timer)
        window.setTimeout(() => done(false), 120)
      }
    })
    mo.observe(btn, { attributes: true, attributeFilter: ['disabled', 'aria-disabled'] })
  }
}

export function initMicroInteractions() {
  if (started || typeof document === 'undefined') return
  started = true

  /* ---- Liquid ripple + elastic press ---- */
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    const target = (e.target as Element | null)?.closest?.(RIPPLE_SELECTOR) ?? null
    if (!visible(target)) return
    if (reducedMotion()) return
    spawnRipple(target, e.clientX, e.clientY)
  }, { passive: true })

  /* ---- Plain form submits get automatic busy dots + shimmer ---- */
  document.addEventListener('submit', (e) => {
    const form = e.target as HTMLFormElement | null
    if (!(form instanceof HTMLFormElement)) return
    if (form.dataset.miStatic !== undefined) return
    const ev = e
    const submitter = (e as SubmitEvent).submitter as HTMLElement | null
    let btn: HTMLButtonElement | null = null
    if (submitter instanceof HTMLButtonElement) btn = submitter
    else if (submitter instanceof HTMLInputElement && submitter.type === 'submit') {
      // Input submits are rare; skip (cannot append children).
      return
    } else btn = form.querySelector<HTMLButtonElement>('button[type="submit"]')
    if (!btn) return
    // Defer so React handlers can preventDefault() for async/validated flows.
    window.setTimeout(() => {
      if (ev.defaultPrevented || !form.isConnected) return
      bindAutoLoading(btn as HTMLButtonElement)
    }, 0)
  }, true)

  /* ---- Scroll progress bar (both shells render #scroll-progress) ---- */
  let progressRaf = 0
  const updateProgress = () => {
    progressRaf = 0
    const bar = document.getElementById('scroll-progress')
    if (!bar) return
    const doc = document.documentElement
    const max = doc.scrollHeight - window.innerHeight
    const pct = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0
    // scaleX runs on the compositor; animating width forced a layout/paint
    // on every scroll frame.
    bar.style.transform = `scaleX(${pct.toFixed(4)})`
  }
  const queueProgress = () => {
    if (!progressRaf) progressRaf = requestAnimationFrame(updateProgress)
  }
  window.addEventListener('scroll', queueProgress, { passive: true })
  window.addEventListener('resize', queueProgress, { passive: true })
  window.setTimeout(queueProgress, 60)

  /* ---- Search inputs: gentle focus lift feedback class ---- */
  document.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement | null
    if (el instanceof HTMLInputElement && (el.type === 'search' || el.getAttribute('role') === 'searchbox')) {
      el.closest('.search-box, .search-wrap, form')?.classList.add('mi-searching')
    }
  })
  document.addEventListener('focusout', (e) => {
    const el = e.target as HTMLElement | null
    if (el instanceof HTMLInputElement && (el.type === 'search' || el.getAttribute('role') === 'searchbox')) {
      el.closest('.search-box, .search-wrap, form')?.classList.remove('mi-searching')
    }
  })
}
