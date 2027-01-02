import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { UNSAFE_NavigationContext, useLocation, useNavigate } from 'react-router-dom'
import { invalidateCache } from '../lib/cache'
import { useI18n } from '../lib/i18n'
import { recallScroll } from '../lib/scrollMemory'
import { feel, startBridge, tellApp } from './bridge'
import { glass } from './glass'
import { onArrive, rememberTouch, travel } from './travel'
import './app.css'

startBridge()

/* ------------------------------------------------------------------ tabs */
const line = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
const TABS = [
  { name: 'Home', root: '/', icon: <svg {...line}><path d="M4 11.2 12 4l8 7.2V20h-5.2v-4.6a2.8 2.8 0 0 0-5.6 0V20H4z" /></svg> },
  { name: 'Quran', root: '/islam/quran', icon: <svg {...line}><path d="M12 6.4C10 4.9 7 4.4 3.5 4.8v13.4c3.5-.4 6.5.1 8.5 1.6 2-1.5 5-2 8.5-1.6V4.8C17 4.4 14 4.9 12 6.4zM12 6.4v13.4" /></svg> },
  { name: 'Islam', root: '/islam', icon: <svg {...line}><path d="M12 3c-3.8 2.7-6 4.9-6 8h12c0-3.1-2.2-5.3-6-8zM6 11v9h12v-9M10 20v-3.2a2 2 0 0 1 4 0V20M3 20h18M12 1.6V3" /></svg> },
  { name: 'Academics', root: '/academics', icon: <svg {...line}><path d="M2.5 9 12 4.5 21.5 9 12 13.5zM6.5 11.2V16c0 1.4 2.5 2.8 5.5 2.8s5.5-1.4 5.5-2.8v-4.8M21.5 9v5.5" /></svg> },
  { name: 'Menu', root: '', icon: <svg {...line}><rect x="4" y="4" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="3.25" /></svg> },
]
const MENU = TABS.length - 1

function tabOf(path: string): number {
  if (path === '/') return 0
  if (/^\/islam\/(quran|memorize)(\/|$)/.test(path)) return 1
  if (/^\/islam(\/|$)/.test(path)) return 2
  if (/^\/(academics|courses|competition-results|resources|tutor)(\/|$)/.test(path)) return 3
  return MENU
}
/** Pages that take the whole screen: a lesson or a test in progress. */
const whole = (path: string) => /^\/islam\/tajweed\/.+|^\/academics\/cbt\/.+/.test(path)
const isRoot = (path: string) => TABS.some((t) => t.root && t.root === path.replace(/(.)\/$/, '$1'))

/* --------------------------------------------------------------- history */
const indexNow = () => (window.history.state as { idx?: number } | null)?.idx ?? 0
const trail: string[] = []

/** Sits between the pages and the router, so every link and every button moves like a phone. */
export function PhoneRouter({ children }: { children: ReactNode }) {
  const ctx = useContext(UNSAFE_NavigationContext)
  const { pathname, search } = useLocation()
  useLayoutEffect(() => { trail[indexNow()] = pathname + search; trail.length = indexNow() + 1; onArrive() }, [pathname, search])
  const navigator = useMemo(() => {
    const real = ctx.navigator, n = Object.create(real) as typeof real
    n.push = (to, state, opts) => {
      const next = typeof to === 'string' ? to : `${to.pathname || ''}${to.search || ''}`
      const path = next.split(/[?#]/)[0], here = window.location.pathname.replace(/^\/app(?=\/|$)/, '') || '/'
      const go = () => real.push(to, state, opts)
      if (path === here) return go()
      // A "Back to …" link that leads where the reader came from really goes back.
      if (trail[indexNow() - 1]?.split('?')[0] === path && (state as { restoreScroll?: boolean } | null)?.restoreScroll) return void travel('pop', here, path, () => real.go(-1))
      void travel((state as { tab?: boolean } | null)?.tab ? 'tab' : 'push', here, path, go)
    }
    return n
  }, [ctx.navigator])
  return <UNSAFE_NavigationContext.Provider value={{ ...ctx, navigator }}>{children}</UNSAFE_NavigationContext.Provider>
}

/* ------------------------------------------------- what is open on the page */
const SHUT = '.drawer.open .drawer-close, .ps-side.open .ps-side-close, .auth-modal-close, .lbx-close, .hg-modal [aria-label^="Close"], .quran-picker [aria-label^="Close"], .quran-sheet [aria-label^="Close"], [role=dialog][aria-modal=true] [aria-label^="Close"], [role=dialog][aria-modal=true] [aria-label^="Leave"]'
const visible = (e: HTMLElement) => e.offsetWidth > 0 && getComputedStyle(e).visibility !== 'hidden'
function closeTop(): boolean {
  const all = [...document.querySelectorAll<HTMLElement>(SHUT)].filter(visible)
  const last = all.pop()
  if (last) { last.click(); return true }
  if (document.querySelector('[role=dialog][aria-modal=true]:not(.drawer)')) { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true }
  return false
}

/* ------------------------------------------------------------- pull down */
function Pull({ onPull }: { onPull: () => Promise<void> }) {
  const ref = useRef<HTMLDivElement>(null)
  const pull = useRef(onPull)
  pull.current = onPull
  useEffect(() => {
    const el = ref.current!, star = el.querySelector<SVGElement>('svg')!
    const main = () => document.querySelector<HTMLElement>('.main-content, .ps-main')
    let y0 = 0, x0 = 0, d = 0, on = false, busy = false, ready = false
    const draw = (v: number) => {
      el.style.setProperty('--d', `${v}px`); el.style.opacity = String(Math.min(1, v / 46))
      star.style.transform = `rotate(${v * 2.4}deg) scale(${Math.min(1, .5 + v / 150)})`
      star.style.setProperty('--fill', String(Math.min(1, v / 76)))
      const m = main(); if (m) m.style.translate = v ? `0 ${v * .62}px` : ''
    }
    const down = (e: TouchEvent) => {
      const t = e.target as Element
      on = !busy && e.touches.length === 1 && window.scrollY <= 0 && !document.querySelector('[aria-modal=true]:not(.drawer), .drawer.open') && !t.closest('input, textarea, select, canvas, [data-no-pull], .app-tabs')
      // A list inside the page that is scrolled down keeps the gesture.
      for (let p: Element | null = t; on && p && p !== document.body; p = p.parentElement) if (p.scrollTop > 0) on = false
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; ready = false
    }
    const move = (e: TouchEvent) => {
      if (!on) return
      const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0)
      if (d === 0 && (dy < 8 || dx > dy)) { if (dy < -4 || dx > 12) on = false; return }
      d = Math.max(0, 130 * (1 - Math.exp(-(dy - 8) / 170)))
      if (e.cancelable) e.preventDefault()
      if (d > 76 !== ready) { ready = d > 76; if (ready) feel('medium') }
      el.classList.remove('is-loose'); main()?.classList.remove('is-loose'); draw(d)
    }
    const up = async () => {
      if (!on || !d) return
      on = false; el.classList.add('is-loose'); main()?.classList.add('is-loose')
      if (ready) {
        busy = true; draw(60); el.classList.add('is-busy')
        await Promise.all([pull.current(), new Promise((r) => setTimeout(r, 900))]).catch(() => {})
        el.classList.remove('is-busy'); feel('light'); busy = false
      }
      draw(0)
    }
    window.addEventListener('touchstart', down, { passive: true }); window.addEventListener('touchmove', move, { passive: false })
    window.addEventListener('touchend', up); window.addEventListener('touchcancel', up)
    return () => { window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up) }
  }, [])
  return (
    <div className="app-pull" ref={ref} aria-hidden="true">
      <svg viewBox="-24 -24 48 48" width="34" height="34">
        <rect x="-13" y="-13" width="26" height="26" rx="1.5" /><rect x="-13" y="-13" width="26" height="26" rx="1.5" transform="rotate(45)" /><circle r="5" />
      </svg>
    </div>
  )
}

/** A sheet can be pulled down and thrown away. */
function dragSheets(): () => void {
  let el: HTMLElement | null = null, y0 = 0, d = 0, at = 0
  const down = (e: TouchEvent) => {
    const s = (e.target as Element).closest<HTMLElement>('.auth-modal-card, .quran-picker, .quran-sheet, .exco-modal')
    el = s && s.scrollTop <= 0 && e.touches[0].clientY - s.getBoundingClientRect().top < 84 && !(e.target as Element).closest('input, select, textarea') ? s : null
    y0 = e.touches[0].clientY; d = 0; at = e.timeStamp
  }
  const move = (e: TouchEvent) => {
    if (!el) return
    d = Math.max(0, e.touches[0].clientY - y0)
    if (d > 4) { if (e.cancelable) e.preventDefault(); el.style.transition = 'none'; el.style.translate = `0 ${d}px` }
  }
  const up = (e: TouchEvent) => {
    const s = el
    el = null
    if (!s || d <= 4) return
    const go = d > 130 || d / Math.max(1, e.timeStamp - at) > .55
    s.style.transition = 'translate .32s cubic-bezier(.2,.85,.25,1)'; s.style.translate = go ? '0 100%' : '0 0'
    if (go) { feel('light'); setTimeout(() => { if (s.isConnected) closeTop() }, 200) }
  }
  window.addEventListener('touchstart', down, { passive: true }); window.addEventListener('touchmove', move, { passive: false })
  window.addEventListener('touchend', up); window.addEventListener('touchcancel', up)
  return () => { window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up) }
}

/* --------------------------------------------------------------- the bar */
function Tabs({ at, menu, onPick, onMenu }: { at: number; menu: boolean; onPick: (i: number) => void; onMenu: () => void }) {
  const { t } = useI18n()
  const bar = useRef<HTMLElement>(null), drop = useRef<HTMLSpanElement>(null)
  const spring = useRef({ x: 0, v: 0, to: 0, raf: 0, width: 0, held: false })
  const now = menu ? MENU : at

  const run = () => {
    const s = spring.current
    if (s.raf) return
    let last = performance.now()
    const step = (time: number) => {
      const dt = Math.min(.032, (time - last) / 1000); last = time
      // Firmer while a finger holds it, looser when let go, so it settles like a drop.
      const k = s.held ? 620 : 300, c = s.held ? 42 : 24
      s.v += (k * (s.to - s.x) - c * s.v) * dt; s.x += s.v * dt
      const pull = Math.min(.34, Math.abs(s.v) / 3200), big = s.held ? 1.12 : 1
      if (drop.current) drop.current.style.transform = `translateX(${s.x}px) scale(${big * (1 + pull)}, ${big * (1 - pull * .55)})`
      if (Math.abs(s.to - s.x) < .2 && Math.abs(s.v) < 4 && !s.held) { s.x = s.to; s.v = 0; s.raf = 0; if (drop.current) drop.current.style.transform = `translateX(${s.x}px)`; return }
      s.raf = requestAnimationFrame(step)
    }
    s.raf = requestAnimationFrame(step)
  }
  useLayoutEffect(() => {
    const el = bar.current!, s = spring.current
    const fit = () => { s.width = (el.clientWidth - 8) / TABS.length; el.style.setProperty('--w', `${s.width}px`); s.to = now * s.width; if (!s.x && !s.v) s.x = s.to; run() }
    fit()
    const see = new ResizeObserver(fit)
    see.observe(el)
    return () => see.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now])
  useEffect(() => glass(bar.current!, { rim: 22, bend: 64, blur: 7 }), [])

  const hold = useRef<{ x: number; i: number; slid: boolean } | null>(null)
  const which = (x: number) => Math.max(0, Math.min(MENU, Math.floor((x - bar.current!.getBoundingClientRect().left - 4) / spring.current.width)))
  const pick = (i: number) => { if (i === MENU) onMenu(); else onPick(i) }
  return createPortal(
    <nav className="app-tabs" ref={bar} aria-label="Main navigation" data-no-ripple=""
      onPointerDown={(e) => { hold.current = { x: e.clientX, i: which(e.clientX), slid: false } }}
      onPointerMove={(e) => {
        const h = hold.current, s = spring.current
        if (!h) return
        if (!h.slid && Math.abs(e.clientX - h.x) > 10) { h.slid = true; s.held = true; bar.current!.setPointerCapture(e.pointerId); bar.current!.classList.add('is-held') }
        if (!h.slid) return
        const left = bar.current!.getBoundingClientRect().left + 4
        s.to = Math.max(-6, Math.min(MENU * s.width + 6, e.clientX - left - s.width / 2)); run()
        const i = which(e.clientX); if (i !== h.i) { h.i = i; feel('tick') }
      }}
      onPointerUp={(e) => {
        const h = hold.current, s = spring.current
        hold.current = null
        if (!h?.slid) return
        s.held = false; bar.current!.classList.remove('is-held'); s.to = h.i * s.width; run()
        e.preventDefault(); if (h.i !== now) pick(h.i)
      }}
      onPointerCancel={() => { hold.current = null; spring.current.held = false; bar.current!.classList.remove('is-held'); spring.current.to = now * spring.current.width; run() }}>
      <span className="app-drop" ref={drop} aria-hidden="true" />
      {TABS.map((x, i) => (
        <button key={x.name} type="button" className={i === now ? 'is-on' : ''} aria-current={i === now ? 'page' : undefined}
          aria-expanded={i === MENU ? menu : undefined} onClick={() => { feel('tick'); pick(i) }}>
          {x.icon}<span>{t(x.name)}</span>
        </button>
      ))}
    </nav>, document.body)
}

/* ------------------------------------------------------------- everything */
export default function PhoneChrome() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const go = useRef(navigate)
  go.current = navigate
  const at = tabOf(pathname), deep = !isRoot(pathname)
  const [menu, setMenu] = useState(false)
  const lastIn = useRef<Record<number, string>>({})
  useEffect(() => { if (at !== MENU) lastIn.current[at] = pathname + search }, [at, pathname, search])
  useEffect(() => { const r = document.documentElement; r.classList.toggle('app-whole', whole(pathname)); r.classList.toggle('app-deep', deep); r.classList.toggle('app-tab', !deep && pathname !== '/') }, [pathname, deep])

  useEffect(() => {
    tellApp('ready')
    const root = document.documentElement
    const back = () => {
      if (closeTop()) { feel('light'); return true }
      const here = window.location.pathname.replace(/^\/app(?=\/|$)/, '') || '/'
      if (here === '/') return false // the first page: the next step back leaves the app
      if (indexNow() > 0) {
        void travel('pop', here, (trail[indexNow() - 1] || '/').split('?')[0], () => window.history.back())
        return true
      }
      go.current('/', { replace: true, state: { tab: true } })
      return true
    }
    window.nametsBack = back
    const onBack = () => back()
    window.addEventListener('namets:back', onBack)

    // The bar makes itself small while reading, and comes back on the way up.
    let was = window.scrollY, sum = 0
    const scroll = () => {
      const y = window.scrollY, d = y - was; was = y
      sum = Math.sign(d) === Math.sign(sum) ? sum + d : d
      if (y < 60 || sum < -24) root.classList.remove('app-small'); else if (sum > 40) root.classList.add('app-small')
    }
    const typing = () => root.classList.toggle('app-typing', !!document.activeElement?.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea, [contenteditable=true]'))
    // Every button answers the finger.
    const press = (e: Event) => {
      const b = (e.target as Element | null)?.closest?.('button, .btn, [role=switch], [role=tab], input[type=checkbox], input[type=radio], summary, select')
      if (b && !b.closest('.app-tabs') && !(b as HTMLButtonElement).disabled) feel(b.matches('.btn-primary, [type=submit]') ? 'medium' : 'light')
    }
    window.addEventListener('scroll', scroll, { passive: true })
    document.addEventListener('focusin', typing); document.addEventListener('focusout', typing)
    document.addEventListener('click', press, true); document.addEventListener('pointerdown', rememberTouch, { capture: true, passive: true })
    // The menu is the site's own drawer, so its state is read from it.
    const drawer = new MutationObserver(() => setMenu(!!document.querySelector('.drawer.open, .ps-side.open')))
    drawer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] })
    const sheets = dragSheets()
    return () => {
      sheets(); delete window.nametsBack; window.removeEventListener('namets:back', onBack); window.removeEventListener('scroll', scroll); drawer.disconnect()
      document.removeEventListener('focusin', typing); document.removeEventListener('focusout', typing); document.removeEventListener('click', press, true); document.removeEventListener('pointerdown', rememberTouch, true)
    }
  }, [])

  const toggle = () => document.querySelector<HTMLElement>('.site-header .menu-btn, .ps-menu-btn')?.click()
  const pick = (i: number) => {
    if (menu) toggle()
    const root = TABS[i].root, last = lastIn.current[i]
    if (i === at) { if (isRoot(pathname)) window.scrollTo({ top: 0, behavior: 'smooth' }); else navigate(root, { state: { tab: true } }); return }
    // A tab remembers where its reader was.
    const to = last && !whole(last) ? last : root
    navigate(to, { state: { tab: true, restoreScroll: true, restoreScrollY: recallScroll(to) } })
  }
  return <>
    <Tabs at={at} menu={menu} onPick={pick} onMenu={toggle} />
    <Pull onPull={async () => { invalidateCache(['']); window.dispatchEvent(new Event('namets:refresh')) }} />
  </>
}
