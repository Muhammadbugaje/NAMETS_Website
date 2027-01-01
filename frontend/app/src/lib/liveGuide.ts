/** Loads the live guide player (static/guide/) the first time someone needs it. */
export interface GuideStep { title: string; say: string }
export interface LiveTour { id: string; title: string; sum: string; group: string; steps: GuideStep[]; who?: string }
interface GuideApi {
  start: (id: string, mode?: 'watch' | 'try') => boolean
  open: () => void
  list: () => LiveTour[]
  done: () => string[]
  time: (t: LiveTour) => string
  match: (t: LiveTour, q: string) => boolean
}
declare global { interface Window { NametsGuide?: GuideApi; NAMETS_TOURS?: LiveTour[] } }

const files: { css: string; tours: string; js: string } = (window as any).NAMETS_CONFIG?.guide
  ?? { css: '/static/guide/live-guide.css', tours: '/static/guide/tours.js', js: '/static/guide/live-guide.js' }

const script = (src: string) => new Promise<void>((ok, fail) => {
  const s = document.createElement('script')
  s.src = src
  s.onload = () => ok()
  s.onerror = () => { s.remove(); fail(new Error('The guide could not be loaded.')) }
  document.head.append(s)
})

let ready: Promise<GuideApi> | null = null
export function liveGuide(): Promise<GuideApi> {
  if (window.NametsGuide) return Promise.resolve(window.NametsGuide)
  ready ??= (async () => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = files.css
    const styled = new Promise<void>((ok) => { link.onload = () => ok(); link.onerror = () => ok() })
    document.head.append(link)
    await script(files.tours)
    await Promise.all([styled, script(files.js)])
    return window.NametsGuide!
  })().catch((e) => { ready = null; throw e })
  return ready
}

/** A guide was under way before this page loaded, or the address asks for one. */
export function guideWaiting() {
  try { return !!localStorage.getItem('namets.guide.run') || /[?&]guide=/.test(location.search) } catch { return false }
}
