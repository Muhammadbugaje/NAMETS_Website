/**
 * Moving between pages the way a phone does: a new page slides over the old one,
 * going back uncovers it, tabs cross over, and a picture that is on both pages
 * travels from one place to the other.
 */
import { prefersReducedMotion } from '../lib/config'
import { preloadPage } from '../lib/pages'

export type Way = 'push' | 'pop' | 'tab'
type Doc = Document & { startViewTransition?: (f: () => Promise<void>) => { finished: Promise<void>; ready: Promise<void>; skipTransition: () => void } }

let arrived: (() => void) | null = null
let moving: { skipTransition: () => void } | null = null
/** Called once the new page is on the screen. */
export function onArrive() { const f = arrived; arrived = null; f?.() }

const bare = (src: string) => src.replace(/(\/upload\/)(?:[a-z]{1,3}_[^/]+\/)+/, '$1').replace(/^.*?u=/, '')
const shown = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 60 && r.height > 60 && r.bottom > 70 && r.top < innerHeight - 40 }

let touched: HTMLImageElement | null = null
export function rememberTouch(e: Event) {
  const a = (e.target as Element | null)?.closest?.('a[href], button, article, [role=button]')
  const img = a?.querySelector('img')
  touched = img && shown(img) ? img : null
}
/** Which picture led to which page, to send it home again. */
const pictures = new Map<string, string>()

function twin(src: string): HTMLImageElement | null {
  const want = bare(src)
  return [...document.querySelectorAll<HTMLImageElement>('main img')].find((i) => bare(i.currentSrc || i.src) === want && shown(i)) ?? null
}

export async function travel(way: Way, from: string, to: string, go: () => void) {
  const doc = document as Doc, root = document.documentElement
  if (!doc.startViewTransition || prefersReducedMotion() || document.hidden) { go(); return }
  moving?.skipTransition()
  const picture = way === 'push' ? touched : way === 'pop' ? (pictures.has(from) ? twin(pictures.get(from)!) : null) : null
  touched = null
  await Promise.race([preloadPage(to), new Promise((r) => setTimeout(r, 900))])
  const src = picture?.isConnected ? picture.currentSrc || picture.src : ''
  if (src) { picture!.style.viewTransitionName = 'app-picture'; if (way === 'push') pictures.set(to, src) }
  root.dataset.way = way
  let landed: HTMLImageElement | null = null
  const t = doc.startViewTransition(() => new Promise<void>((done) => {
    const timer = setTimeout(finish, 700)
    function finish() {
      clearTimeout(timer)
      if (src) {
        if (picture!.isConnected) picture!.style.viewTransitionName = ''
        landed = twin(src)
        if (landed) landed.style.viewTransitionName = 'app-picture'
      }
      done()
    }
    arrived = finish
    go()
  }))
  moving = t
  await t.finished.catch(() => {})
  if (moving === t) { moving = null; delete root.dataset.way }
  ;(landed as HTMLImageElement | null)?.style.removeProperty('view-transition-name')
}
