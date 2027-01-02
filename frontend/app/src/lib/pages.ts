import { lazy, type ComponentType } from 'react'

/**
 * Lazily loaded pages, and the code that makes them feel instant.
 *
 * `page()` declares a page with the addresses it answers. When a visitor
 * hovers, focuses or touches a link, its download starts then, usually a few
 * hundred milliseconds before the click lands. The build reads the same
 * declarations so Django can preload the first page (see vite.config.ts).
 */
type Load = () => Promise<Record<string, unknown>>

/** Frames around a group of pages, declared with a trailing `/*`. */
const frames: { prefix: string; load: Load }[] = []
const pages: { pattern: RegExp; load: Load }[] = []
const RELOADED = 'namets:chunk-reload'

/** After a deploy an open tab may ask for a file that is gone: reload once. */
async function loadOrReload(load: Load) {
  try {
    const module = await load()
    try { sessionStorage.removeItem(RELOADED) } catch { /* storage blocked */ }
    return module
  } catch (error) {
    let reloaded = true
    try {
      reloaded = sessionStorage.getItem(RELOADED) === '1'
      sessionStorage.setItem(RELOADED, '1')
    } catch { /* storage blocked: show the error rather than loop */ }
    if (reloaded || !navigator.onLine) throw error
    window.location.reload()
    return new Promise<never>(() => {})
  }
}

export function page(load: Load, name = 'default', ...paths: string[]) {
  for (const path of paths) {
    if (path.endsWith('/*')) frames.push({ prefix: path.slice(0, -2), load })
    else pages.push({ pattern: new RegExp(`^${path.replace(/:\w+/g, '[^/]+')}/?$`), load })
  }
  return lazy(async () => {
    const module = await loadOrReload(load)
    return { default: module[name] as ComponentType }
  })
}

export function preloadPage(pathname: string) {
  const path = pathname.replace(/^\/app(?=\/|$)/, '') || '/'
  const frame = frames.find((f) => path === f.prefix || path.startsWith(`${f.prefix}/`))
  const match = pages.find((p) => p.pattern.test(path))
  return Promise.all([frame, match].map((part) => part?.load().catch(() => { /* the click will report it */ })))
}

export function startLinkPreloading() {
  const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  if (saver) return () => {}
  const onIntent = (event: Event) => {
    const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (link && link.origin === window.location.origin && link.pathname.startsWith('/app')) {
      preloadPage(link.pathname)
    }
  }
  const events = ['pointerover', 'touchstart', 'focusin'] as const
  events.forEach((e) => document.addEventListener(e, onIntent, { passive: true }))
  return () => events.forEach((e) => document.removeEventListener(e, onIntent))
}
