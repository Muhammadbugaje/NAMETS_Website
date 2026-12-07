/**
 * Instant-feel data layer.
 *
 * Every API response is cached in sessionStorage and painted IMMEDIATELY on
 * the next visit, while a fresh copy loads in the background (stale-while-
 * revalidate). This removes the "Loading…" flash the user saw: navigation
 * back to a page is painted from cache in the same frame.
 */
import { useEffect, useState } from 'react'

const PREFIX = 'namets:v1:'

export function readCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function writeCache<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* storage full / disabled: caching is best-effort */
  }
}

/**
 * useCachedData('home', apiHome) -> { data, error, fresh }
 * data is the cached copy instantly (if any), then the network copy.
 */
export function useCachedData<T>(key: string, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(() => readCache<T>(key))
  const [error, setError] = useState('')
  const [fresh, setFresh] = useState(false)

  useEffect(() => {
    let alive = true
    load()
      .then((value) => {
        if (!alive) return
        setData(value)
        setFresh(true)
        writeCache(key, value)
      })
      .catch((e) => alive && setError(String(e)))
    return () => { alive = false }
  }, [key])

  return { data, error, fresh, loading: data === null && !error }
}

/** Warm the cache for a route the user is hovering/touching. */
export function prefetch<T>(key: string, load: () => Promise<T>): void {
  if (readCache<T>(key) !== null) return
  load().then((value) => writeCache(key, value)).catch(() => { /* best effort */ })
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
