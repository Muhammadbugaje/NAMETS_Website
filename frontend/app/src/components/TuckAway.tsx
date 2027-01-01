import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../pages/islam/Icon'
import '../styles/TuckAway.css'

/**
 * Lets any floating card be pushed to the side of the screen, the way a phone
 * tucks away a small video window. A tab stays on the edge; tap it, or pull it,
 * and the card comes back exactly as it was, still playing.
 */
const CARDS: [selector: string, name: string, icon: string][] = [
  ['.pw-panel', 'the story card', 'book-open'],
  ['.pth-player', 'the narrator', 'volume'],
  ['.quran-console', 'the player', 'volume'],
  ['.quran-sheet', 'the ayah card', 'book-open'],
  ['.quran-picker', 'the list', 'menu'],
  ['.sh-narrate-player', 'the narrator', 'volume'],
  ['.lesson-glossary-pop', 'the key term', 'book'],
  ['.mem-tray', 'the recitation controls', 'volume'],
  ['.guide-panel', 'the guide', 'compass'],
]
const ALL = CARDS.map((c) => c[0]).join(',')
const CONTROL = 'input, select, textarea, [contenteditable]'
const HANDLE = '[class*="head"], [class*="grab"], [class*="mini-title"], h2'

interface Tab { el: HTMLElement; side: 1 | -1; y: number; name: string; icon: string }

export const cardMoved = () => window.dispatchEvent(new Event('namets:tuck'))

/** Something inside the card scrolls sideways itself, so the swipe is not ours. */
function scrollsSideways(from: HTMLElement, card: HTMLElement) {
  for (let el: HTMLElement | null = from; el && el !== card; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true
  }
  return false
}

export default function TuckAway() {
  const [tabs, setTabs] = useState<Tab[]>([])
  const [hint, setHint] = useState(false)
  const held = useRef(tabs)
  held.current = tabs

  const bring = (tab: Tab) => {
    const { el } = tab
    el.inert = false
    delete el.dataset.tucked
    el.style.transition = 'translate .38s cubic-bezier(.2, .9, .25, 1)'
    el.style.translate = ''
    setTimeout(() => { el.style.transition = '' }, 400)
    setTabs((all) => all.filter((t) => t.el !== el))
    setTimeout(cardMoved, 20)
  }

  useEffect(() => {
    let card: HTMLElement | null = null
    let x = 0, y = 0, at = 0, dx = 0, axis: '' | 'x' | 'y' = ''

    const begin = (target: EventTarget | null, px: number, py: number, mouse: boolean) => {
      const from = target as HTMLElement | null
      card = null
      const found = from?.closest?.<HTMLElement>(ALL)
      if (!found || from!.closest(CONTROL) || (mouse && (!from!.closest(HANDLE) || from!.closest('button, a'))) || scrollsSideways(from!, found)) return
      card = found; x = px; y = py; at = performance.now(); dx = 0; axis = ''
    }
    const drag = (px: number, py: number, stop: () => void) => {
      if (!card) return
      dx = px - x
      const dy = py - y
      if (!axis) {
        if (Math.hypot(dx, dy) < 9) return
        axis = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y'
        if (axis === 'y') { card = null; return }
        card.style.transition = 'none'
      }
      stop()
      card.style.translate = `${dx}px 0`
    }
    const end = () => {
      const el = card
      card = null
      if (!el || axis !== 'x') return
      const box = el.getBoundingClientRect(), quick = Math.abs(dx) / Math.max(1, performance.now() - at) > .45
      if (Math.abs(dx) < Math.min(110, box.width * .3) && !(quick && Math.abs(dx) > 34)) {
        el.style.transition = 'translate .3s cubic-bezier(.2, .9, .25, 1)'; el.style.translate = ''
        return
      }
      const side = dx > 0 ? 1 : -1, left = box.left - dx
      el.style.transition = 'translate .28s cubic-bezier(.4, 0, .6, 1)'
      el.style.translate = `${side > 0 ? window.innerWidth - left + 20 : -(left + box.width + 20)}px 0`
      el.dataset.tucked = side > 0 ? 'right' : 'left'
      el.inert = true
      const kind = CARDS.find((c) => el.matches(c[0]))!
      const middle = Math.max(90, Math.min(window.innerHeight - 150, box.top + Math.min(box.height / 2, 160)))
      setTabs((all) => [...all.filter((t) => t.el !== el), { el, side, y: middle, name: kind[1], icon: kind[2] }])
      setTimeout(cardMoved, 290)
      // The tap that ends a swipe must not press whatever was under the finger.
      const swallow = (e: Event) => { e.stopPropagation(); e.preventDefault() }
      window.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => window.removeEventListener('click', swallow, true), 60)
    }

    const ts = (e: TouchEvent) => { if (e.touches.length === 1) begin(e.target, e.touches[0].clientX, e.touches[0].clientY, false); else card = null }
    const tm = (e: TouchEvent) => drag(e.touches[0].clientX, e.touches[0].clientY, () => { if (e.cancelable) e.preventDefault() })
    const md = (e: MouseEvent) => { if (e.button === 0) begin(e.target, e.clientX, e.clientY, true) }
    const mm = (e: MouseEvent) => { if (card) drag(e.clientX, e.clientY, () => e.preventDefault()) }
    document.addEventListener('touchstart', ts, { passive: true }); document.addEventListener('touchmove', tm, { passive: false })
    document.addEventListener('touchend', end); document.addEventListener('touchcancel', end)
    document.addEventListener('mousedown', md); document.addEventListener('mousemove', mm); document.addEventListener('mouseup', end)
    return () => {
      document.removeEventListener('touchstart', ts); document.removeEventListener('touchmove', tm)
      document.removeEventListener('touchend', end); document.removeEventListener('touchcancel', end)
      document.removeEventListener('mousedown', md); document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', end)
    }
  }, [])

  /* a card that was closed or replaced takes its tab with it */
  useEffect(() => {
    if (!tabs.length) return
    const t = setInterval(() => { if (held.current.some((x) => !x.el.isConnected)) setTabs((all) => all.filter((x) => x.el.isConnected)) }, 400)
    return () => clearInterval(t)
  }, [tabs.length])

  /* shown once: the first card a phone visitor meets leans aside and back */
  useEffect(() => {
    const KEY = 'namets:tuck-hint'
    try { if (localStorage.getItem(KEY)) return } catch { return }
    if (!window.matchMedia('(pointer: coarse)').matches) return
    const t = setInterval(() => {
      const el = [...document.querySelectorAll<HTMLElement>(ALL)].find((x) => x.offsetHeight > 40)
      if (!el) return
      clearInterval(t)
      try { localStorage.setItem(KEY, '1') } catch { /* private window */ }
      setTimeout(() => {
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ translate: '0' }, { translate: '34px' }, { translate: '0' }, { translate: '20px' }, { translate: '0' }], { duration: 1500, easing: 'ease-in-out' })
        setHint(true); setTimeout(() => setHint(false), 4600)
      }, 1600)
    }, 1500)
    return () => clearInterval(t)
  }, [])

  return createPortal(<>
    {tabs.map((t) => <TuckTab key={`${t.name}${t.side}`} tab={t} onBring={() => bring(t)} />)}
    {hint && <p className="tuck-hint" role="status">Swipe a card sideways to tuck it away</p>}
  </>, document.body)
}

function TuckTab({ tab, onBring }: { tab: Tab; onBring: () => void }) {
  const [y, setY] = useState(tab.y)
  const from = useRef<{ x: number; y: number; top: number } | null>(null)
  return (
    <button type="button" className={`tuck-tab ${tab.side > 0 ? 'is-right' : 'is-left'}`} style={{ top: y }} aria-label={`Bring back ${tab.name}`}
            onClick={onBring}
            onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY, top: y } }}
            onPointerMove={(e) => {
              const f = from.current
              if (!f || Math.abs(e.clientY - f.y) < 8) return
              e.currentTarget.setPointerCapture(e.pointerId)
              setY(Math.max(70, Math.min(window.innerHeight - 110, f.top + e.clientY - f.y)))
            }}
            onPointerUp={(e) => { const f = from.current; from.current = null; if (f && (e.clientX - f.x) * tab.side < -18) onBring() }}
            onPointerCancel={() => { from.current = null }}>
      <Icon name={tab.side > 0 ? 'arrow-left' : 'arrow-right'} size={14} />
      <Icon name={tab.icon as never} size={19} />
    </button>
  )
}
