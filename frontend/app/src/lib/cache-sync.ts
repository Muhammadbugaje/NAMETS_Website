/**
 * Per-key cache invalidation.
 *
 * The backend rewrites one Supabase row (namets_content_cache) whenever the
 * matching catalogue changes. The Worker exposes a tiny __manifest endpoint
 * (edge-cached for a minute) listing key -> updated_at. We compare that with
 * the last manifest seen in this browser and invalidate ONLY the local keys
 * that actually changed, so an edit to one event pulls one event payload —
 * never the whole site.
 */
import { invalidateCache, pruneExpiredCache } from './cache'

const MANIFEST_KEY = 'namets:v2:manifest'
const CHECK_MS = 5 * 60 * 1000

const LOCAL_KEYS: Record<string, string[]> = {
  home: ['home'],
  'events-upcoming': ['events', 'events-', 'event-', 'home'],
  'events-past': ['events', 'events-', 'event-'],
  announcements: ['announcements', 'announcement-', 'home'],
  courses: ['courses', 'course-', 'islamiyya'],
  'prayer-times': ['prayer-times'],
  'islam-stats': ['islam:stats'],
  'islam-modules': ['islam:modules', 'islam:module:'],
  'islam-surahs': ['islam:surahs'],
  'islam-editions': ['islam:editions'],
  'islam-reciters': ['islam:reciters'],
  'islam-hadith-collections': ['islam:hadith:collections'],
  'islam-hadith-daily': ['islam:daily-hadith', 'islam:daily'],
  'islam-dua-categories': ['islam:duas:categories'],
  'islam-paths': ['islam:hub', 'islam:paths', 'islam:path:'],
}

/** Map one Supabase cache key to the local cache keys it feeds. */
function localKeysFor(key: string): string[] {
  if (LOCAL_KEYS[key]) return LOCAL_KEYS[key]

  let m = /^event-(.+)$/.exec(key)
  if (m) return [`event-${m[1]}`, 'events']
  m = /^announcement-(.+)$/.exec(key)
  if (m) return [`announcement-${m[1]}`, 'announcements']
  m = /^course-(.+)$/.exec(key)
  if (m) return [`course-${m[1]}`, 'courses']
  m = /^islam-surah-(\d+)$/.exec(key)
  if (m) return [`islam:surah:${m[1]}`]
  m = /^islam-ayah-(\d+)-(\d+)$/.exec(key)
  if (m) return [`islam:votd:${m[1]}:${m[2]}`]
  m = /^islam-module-(.+)$/.exec(key)
  if (m) return [`islam:module:${m[1]}`]
  m = /^islam-path-(.+)$/.exec(key)
  if (m) return [`islam:path:${m[1]}`]
  m = /^islam-unit-(.+)-(.+)$/.exec(key)
  if (m) return [`islam:lesson:${m[1]}:${m[2]}`]
  m = /^islam-duas-(.+)$/.exec(key)
  if (m) return [m[1] === 'all' ? 'islam:duas:' : `islam:duas:${m[1]}`]
  m = /^islam-hadith-(.+)-chapters$/.exec(key)
  if (m) return [`islam:hadith:${m[1]}:chapters`]
  m = /^islam-hadith-(.+)-p(\d+)-c(\d+)$/.exec(key)
  if (m) return [`islam:hadith:${m[1]}:${m[2]}:${m[3]}`]
  m = /^islam-hadith-(.+)-(\d+)$/.exec(key)
  if (m) return [`islam:hadith:${m[1]}:${m[2]}`]

  // Most catalogues use the same key locally.
  return [key]
}

interface ManifestRow {
  key: string
  updated_at: string
}

function readManifest(): Record<string, string> | null {
  try {
    const raw = window.localStorage.getItem(MANIFEST_KEY)
    return raw ? (JSON.parse(raw) as Record<string, string>) : null
  } catch {
    return null
  }
}

function writeManifest(map: Record<string, string>): void {
  try {
    window.localStorage.setItem(MANIFEST_KEY, JSON.stringify(map))
  } catch { /* best effort */ }
}

async function checkManifest(): Promise<void> {
  if (typeof window === 'undefined') return
  let rows: ManifestRow[] = []
  try {
    const ctl = new AbortController()
    const timer = window.setTimeout(() => ctl.abort(), 4000)
    const res = await fetch('/api/cache/__manifest', {
      headers: { accept: 'application/json' },
      signal: ctl.signal,
    })
    clearTimeout(timer)
    if (!res.ok) return
    const body = await res.json()
    rows = Array.isArray(body?.rows) ? body.rows : []
  } catch {
    return
  }

  const next: Record<string, string> = {}
  for (const row of rows) {
    if (row && typeof row.key === 'string' && typeof row.updated_at === 'string') {
      next[row.key] = row.updated_at
    }
  }

  const previous = readManifest()
  writeManifest(next)

  // First visit: record the baseline, don't throw away a warm cache.
  if (!previous) return

  const changed: string[] = []
  for (const [key, stamp] of Object.entries(next)) {
    if (previous[key] && previous[key] !== stamp) changed.push(...localKeysFor(key))
  }
  if (changed.length) invalidateCache(changed)
}

let started = false

export function startCacheSync(): void {
  if (started || typeof window === 'undefined') return
  started = true

  pruneExpiredCache()

  // Let the first paint finish before adding another network request.
  window.setTimeout(() => { void checkManifest() }, 2500)

  window.setInterval(() => {
    if (document.visibilityState === 'visible') void checkManifest()
  }, CHECK_MS)

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkManifest()
  })
}
