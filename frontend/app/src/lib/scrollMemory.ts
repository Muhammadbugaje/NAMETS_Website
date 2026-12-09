/**
 * Back/forward scroll restoration for the whole SPA.
 *
 * Every visited URL (path + search) remembers its scroll offset for the
 * tab session. Browser Back (POP navigation) returns to exactly where
 * the reader left off — page 2 of a list, mid-article, and so on —
 * instead of always landing at the top. Page-local memories (e.g. the
 * hadith list page parameters) complement this for in-app "Back" links.
 */
const KEY = 'namets:scroll-memory:v1'
const MAX_ENTRIES = 60

type ScrollMap = Record<string, number>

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

/** Scroll to `y`, retrying briefly while lazy content is still arriving. */
export function restoreScroll(y: number) {
  if (!y || y <= 0) return
  let attempts = 0
  const tick = () => {
    try { window.scrollTo({ top: y, left: 0, behavior: 'auto' }) } catch { window.scrollTo(0, y) }
    attempts += 1
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    if (Math.abs(window.scrollY - y) > 4 && maxY < y && attempts < 12) {
      window.setTimeout(tick, 180)
    }
  }
  tick()
}
