/**
 * Instant-feel data layer.
 *
 * Three levels, cheapest first:
 *   1. In-memory map (same component tree / repeated navigation)
 *   2. localStorage for public catalogues, sessionStorage for private data
 *   3. Supabase content cache, then Render (handled in lib/api.ts)
 *
 * A fresh entry (< 60s) is painted and NOT refetched, so normal navigation
 * never touches Supabase. Older entries still paint immediately while one
 * background request revalidates them (stale-while-revalidate). A small
 * manifest check (lib/cache-sync.ts) invalidates only the keys that changed
 * on the server, so one edit pulls one payload — not the whole catalogue.
 */
import { useEffect, useRef, useState } from 'react'

const PREFIX = 'namets:v2:'
const FRESH_MS = 60 * 1000
const MAX_AGE_MS = 24 * 60 * 60 * 1000
export const CACHE_INVALIDATED_EVENT = 'namets:cache-invalidated'

/**
 * Keys whose payload is safe to persist across tabs/reloads. Account data
 * (bookings, claims, shop orders, CBT papers, results) deliberately stays in
 * sessionStorage so signing out / closing the tab removes it.
 */
const PUBLIC_PREFIXES = [
  'home', 'events', 'courses', 'course-', 'timetables', 'prayer-times', 'contact', 'about',
  'mosque', 'gallery', 'lostfound', 'patrons', 'patron-', 'executives',
  'executive-', 'developers', 'developer-', 'contributors', 'resources',
  'library', 'library-', 'islam:', 'islam-', 'announcements', 'announcement-',
  'competition-results', 'exams', 'questions', 'apply', 'business',
  'donations', 'islamiyya', 'public-',
  'shop-', 'booking', 'free-claims', 'sellable-form', 'library-book-',
  'magazine-', 'article-', 'lostfound-',
]

interface Entry<T> {
  /** epoch ms when this value was written */
  t: number
  /** payload */
  d: T
}

const memory = new Map<string, Entry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()

// Lost-and-found pages saved before January 2027 included the claimer's contact.
try {
  for (const key of Object.keys(window.localStorage)) {
    if (/^namets:v2:lostfound-\d+$/.test(key)) window.localStorage.removeItem(key)
  }
} catch { /* storage blocked */ }

/* --------------------------------------------------------------- storage */
function isPublic(key: string): boolean {
  return PUBLIC_PREFIXES.some((p) => key === p || key.startsWith(p))
}

function storeFor(key: string): Storage | null {
  try {
    return isPublic(key) ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

function readEntry<T>(key: string): Entry<T> | null {
  const mem = memory.get(key) as Entry<T> | undefined
  if (mem && Date.now() - mem.t < MAX_AGE_MS) return mem
  const store = storeFor(key)
  if (!store) return null
  try {
    const raw = store.getItem(PREFIX + key)
    if (!raw) return null
    const entry = JSON.parse(raw) as Entry<T>
    if (!entry || typeof entry.t !== 'number' || !('d' in entry)) return null
    if (Date.now() - entry.t >= MAX_AGE_MS) {
      store.removeItem(PREFIX + key)
      return null
    }
    memory.set(key, entry)
    return entry
  } catch {
    return null
  }
}

export function readCache<T>(key: string): T | null {
  return readEntry<T>(key)?.d ?? null
}

/** Age in ms of a cached entry, or null when there is none. */
export function cacheAge(key: string): number | null {
  const entry = readEntry<unknown>(key)
  return entry ? Date.now() - entry.t : null
}

/** Build a per-user cache key. Signed-in data lives in sessionStorage only. */
export function userCacheKey(email: string | null | undefined, base: string): string {
  return `user:${(email || 'session').toLowerCase()}:${base}`
}

/** Drop every user-scoped cache entry. Call on sign-out / account switch. */
export function clearUserCache(): void {
  for (const key of [...memory.keys()]) {
    if (key.startsWith('user:')) memory.delete(key)
  }
  for (const store of [safeStorage('local'), safeStorage('session')]) {
    if (!store) continue
    try {
      const dead: string[] = []
      for (let i = 0; i < store.length; i++) {
        const rawKey = store.key(i)
        if (rawKey?.startsWith(PREFIX + 'user:')) dead.push(rawKey)
      }
      dead.forEach((k) => store.removeItem(k))
    } catch { /* ignore */ }
  }
}

export function writeCache<T>(key: string, value: T): void {
  const entry: Entry<T> = { t: Date.now(), d: value }
  memory.set(key, entry)
  const store = storeFor(key)
  if (!store) return
  try {
    store.setItem(PREFIX + key, JSON.stringify(entry))
  } catch {
    /* storage full / disabled: caching is best-effort */
  }
}

/** Drop one or more cache keys (both stores + memory) and tell mounted hooks. */
export function invalidateCache(keys: string[]): void {
  for (const key of keys) {
    memory.delete(key)
    for (const store of [safeStorage('local'), safeStorage('session')]) {
      if (!store) continue
      try {
        const prefix = PREFIX + key
        const dead: string[] = []
        for (let i = 0; i < store.length; i++) {
          const rawKey = store.key(i)
          if (rawKey && rawKey.startsWith(prefix)) dead.push(rawKey)
        }
        dead.forEach((k) => store.removeItem(k))
      } catch { /* ignore */ }
    }
  }
  try {
    window.dispatchEvent(new CustomEvent(CACHE_INVALIDATED_EVENT, { detail: { keys } }))
  } catch { /* non-browser */ }
}

/** Remove expired entries once per page load so storage cannot grow forever. */
export function pruneExpiredCache(): void {
  for (const store of [safeStorage('local'), safeStorage('session')]) {
    if (!store) continue
    try {
      const dead: string[] = []
      for (let i = 0; i < store.length; i++) {
        const rawKey = store.key(i)
        if (!rawKey?.startsWith(PREFIX)) continue
        try {
          const entry = JSON.parse(store.getItem(rawKey) || 'null') as Entry<unknown> | null
          if (!entry || typeof entry.t !== 'number' || Date.now() - entry.t >= MAX_AGE_MS) dead.push(rawKey)
        } catch {
          dead.push(rawKey)
        }
      }
      dead.forEach((k) => store.removeItem(k))
    } catch { /* ignore */ }
  }
}

function safeStorage(kind: 'local' | 'session'): Storage | null {
  try { return kind === 'local' ? window.localStorage : window.sessionStorage } catch { return null }
}

/* ------------------------------------------------------- loading signals */
let activeLoads = 0
const loadSubscribers = new Set<() => void>()

function emitLoad(): void {
  for (const fn of loadSubscribers) fn()
}

function beginLoad(): void {
  activeLoads += 1
  emitLoad()
}

function endLoad(): void {
  activeLoads = Math.max(0, activeLoads - 1)
  emitLoad()
}

/** True while a page/data fetch without a cached copy is in flight. */
export function useGlobalLoading(): boolean {
  const [busy, setBusy] = useState(activeLoads > 0)
  useEffect(() => {
    const fn = () => setBusy(activeLoads > 0)
    loadSubscribers.add(fn)
    return () => { loadSubscribers.delete(fn) }
  }, [])
  return busy
}

/* ---------------------------------------------------------- request dedupe */
function requestShared<T>(key: string, load: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key)
  if (existing) return existing as Promise<T>
  const promise = load().finally(() => { inflight.delete(key) })
  inflight.set(key, promise)
  return promise
}

/**
 * useCachedData('home', apiHome) -> { data, error, fresh, loading }
 * Cached data paints synchronously; the network copy follows only when the
 * entry is stale (or when the server manifest marks this key as changed).
 */
export function useCachedData<T>(key: string, load: () => Promise<T>, opts?: { freshMs?: number }) {
  const freshMs = opts?.freshMs ?? FRESH_MS
  const [data, setData] = useState<T | null>(() => readEntry<T>(key)?.d ?? null)
  const [error, setError] = useState('')
  const [fresh, setFresh] = useState(false)
  const [version, setVersion] = useState(0)
  const loadRef = useRef(load)
  loadRef.current = load

  useEffect(() => {
    let alive = true
    const entry = readEntry<T>(key)
    if (entry) setData(entry.d)

    // Fresh enough: paint from cache, skip the network entirely.
    if (entry && Date.now() - entry.t < freshMs) {
      setFresh(true)
      return () => { alive = false }
    }

    const tracked = !entry
    if (tracked) beginLoad()
    requestShared(key, () => loadRef.current())
      .then((value) => {
        if (!alive) return
        setData(value)
        setFresh(true)
        setError('')
        writeCache(key, value)
      })
      .catch((e) => { if (alive) setError(String(e)) })
      .finally(() => { if (tracked) endLoad() })

    return () => { alive = false }
  }, [key, version, freshMs])

  // A server-side edit invalidated this key: fetch just this payload again.
  useEffect(() => {
    const onInvalidate = (event: Event) => {
      const keys = (event as CustomEvent<{ keys?: string[] }>).detail?.keys
      if (!keys?.length) return
      if (!keys.some((k) => key === k || key.startsWith(k))) return
      memory.delete(key)
      setVersion((v) => v + 1)
    }
    window.addEventListener(CACHE_INVALIDATED_EVENT, onInvalidate)
    return () => window.removeEventListener(CACHE_INVALIDATED_EVENT, onInvalidate)
  }, [key])

  /** Force a fresh network read (and tell every other hook on this key). */
  const refetch = () => { invalidateCache([key]) }

  return { data, error, fresh, loading: data === null && !error, refetch }
}

/** Warm the cache for a route the user is hovering/touching. */
export function prefetch<T>(key: string, load: () => Promise<T>): void {
  const entry = readEntry<T>(key)
  if (entry && Date.now() - entry.t < FRESH_MS) return
  if (inflight.has(key)) return
  requestShared(key, load)
    .then((value) => writeCache(key, value))
    .catch(() => { /* best effort */ })
}

/** Run warm-up tasks one by one when the browser is idle. */
export function prefetchWhenIdle(tasks: Array<() => void>): void {
  const w = window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
  }
  const queue = [...tasks]
  const next = () => {
    const task = queue.shift()
    if (!task) return
    try { task() } catch { /* best effort */ }
    schedule()
  }
  const schedule = () => {
    if (!queue.length) return
    if (w.requestIdleCallback) w.requestIdleCallback(next, { timeout: 2000 })
    else setTimeout(next, 300)
  }
  schedule()
}

/** Warm a detail cache entry (e.g. event/announcement) before the click. */
export function prefetchDetail<T>(key: string, load: () => Promise<T>): void {
  prefetch(key, load)
}
