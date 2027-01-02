/**
 * The website and the phone app are the same code. The app opens these pages from
 * inside the phone and sets `window.NAMETS_APP`; this file is how the two talk.
 * On the website every function here does nothing.
 */
interface AppInfo {
  version: string; site: string; local: boolean
  /** Whether the phone lets the app show notices. Missing when this build has none. */
  news?: NotificationPermission
}
declare global {
  interface Window {
    NAMETS_APP?: AppInfo
    NametsApp?: { postMessage: (m: string) => void }
    nametsBack?: () => boolean
    nametsNews?: (said: NotificationPermission) => void
  }
}

export const app: AppInfo | null = typeof window === 'undefined' ? null : window.NAMETS_APP ?? null
export const isApp = app !== null

export function tellApp(t: string, more: Record<string, unknown> = {}) {
  if (!isApp) return
  try { window.NametsApp?.postMessage(JSON.stringify({ t, ...more })) } catch { /* an older app */ }
}

/** Asks the phone to allow notices. */
export function askForNews(): Promise<NotificationPermission> {
  return new Promise((ok) => {
    window.nametsNews = (said) => { if (app) app.news = said; ok(said) }
    tellApp('news-ask')
  })
}

export type Feel = 'tick' | 'light' | 'medium' | 'heavy' | 'right' | 'wrong' | 'done'
/** A small knock in the hand. */
export const feel = (k: Feel) => tellApp('feel', { k })

/** An address other people can open, in place of the one only this phone knows. */
export function publicUrl(url: string): string {
  return app ? url.split(window.location.origin).join(app.site) : url
}

const toBase64 = (blob: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1] || '')
  r.onerror = () => no(r.error)
  r.readAsDataURL(blob)
})

/** Hands a finished file to the phone, which offers to open, save or send it. */
export async function giveFile(url: string, name: string) {
  const blob = await (await fetch(url)).blob()
  tellApp('file', { name: name || 'NAMETS', mime: blob.type, data: await toBase64(blob) })
}

/** Fills in what a page inside an app is missing: sharing, downloads, new windows. */
export function startBridge() {
  if (!app) return
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: async (d: ShareData) => { tellApp('share', { title: d.title || '', text: d.text || '', url: publicUrl(d.url || '') }) },
  })
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: () => { feel('tick'); return true } })
  const clip = navigator.clipboard
  if (clip?.writeText) {
    const write = clip.writeText.bind(clip)
    clip.writeText = (s: string) => write(publicUrl(s)).then(() => feel('right'))
  }
  window.open = ((url?: string | URL) => { if (url) leave(String(url), ''); return null }) as typeof window.open

  /** Anything that is not one of our own pages. Returns false when it is ours. */
  function leave(href: string, download: string): boolean {
    let u: URL
    try { u = new URL(href, window.location.href) } catch { return false }
    if (u.protocol === 'blob:' || u.protocol === 'data:') { giveFile(u.href, download).catch(() => {}); return true }
    if (u.origin !== window.location.origin) { tellApp('open', { url: u.href }); return true }
    if (download || /\.(pdf|docx?|xlsx?|pptx?|zip|csv)$/i.test(u.pathname)) { giveFile(u.href, download || u.pathname.split('/').pop() || '').catch(() => {}); return true }
    return false
  }
  // Registered on the window, so a download made by code and never added to the page is not missed by React.
  window.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!a || e.defaultPrevented) return
    if (leave(a.href, a.download || (a.hasAttribute('download') ? 'NAMETS' : ''))) e.preventDefault()
    else if (a.target === '_blank') a.target = ''
  })
  // Two files the site makes click a link that is not on the page.
  const press = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) {
    if (!this.isConnected && leave(this.href, this.download)) return
    press.call(this)
  }

  // The clock and battery are drawn over the page: say whether they need light or dark ink.
  const root = document.documentElement
  let was: boolean | null = null
  const ink = () => {
    // The first page has a dark photograph behind the clock in both themes.
    const dark = root.dataset.theme === 'dark' || root.classList.contains('nm-booting') || !/app-(deep|tab|whole)/.test(root.className)
    if (dark !== was) tellApp('ink', { dark: (was = dark) })
  }
  new MutationObserver(ink).observe(root, { attributes: true, attributeFilter: ['data-theme', 'class'] })
  ink()
}
