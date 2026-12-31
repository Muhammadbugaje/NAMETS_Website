/**
 * Persistent narration audio store.
 *
 * Every spoken chunk is a normal GET /api/tts?… response. We keep completed
 * responses in Cache Storage (shared with the service worker), so once a
 * lesson, story or hadith has been fetched it plays again with no network.
 *
 * Downloads start immediately and run in the background with a small
 * concurrency window. Nothing waits on them: the current chunk can stream
 * while the rest of the narration fills the cache behind it.
 */
export const AUDIO_STORE_CACHE = 'namets-audio-store-v1'

export type AudioStoreEvent =
  | { kind: 'progress'; total: number; done: number; failed: number; cached: number; active: number }
  | { kind: 'done'; total: number; done: number; failed: number; cached: number; aborted: boolean }
  | { kind: 'quota'; message: string }

type Listener = (event: AudioStoreEvent) => void
const listeners = new Set<Listener>()

export function subscribeAudioStore(fn: Listener): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function emit(event: AudioStoreEvent) {
  for (const fn of listeners) {
    try { fn(event) } catch { /* a bad subscriber must not stop downloads */ }
  }
}

function absolute(url: string): string {
  try { return new URL(url, window.location.origin).href } catch { return url }
}

function cacheSupported(): boolean {
  return typeof caches !== 'undefined'
}

async function openCache(): Promise<Cache | null> {
  if (!cacheSupported()) return null
  try { return await caches.open(AUDIO_STORE_CACHE) } catch { return null }
}

export async function isAudioCached(url: string): Promise<boolean> {
  const cache = await openCache()
  if (!cache) return false
  try {
    return Boolean(await cache.match(absolute(url), { ignoreVary: true }))
  } catch {
    return false
  }
}

export async function cachedAudioResponse(url: string): Promise<Response | null> {
  const cache = await openCache()
  if (!cache) return null
  try {
    return (await cache.match(absolute(url), { ignoreVary: true })) ?? null
  } catch {
    return null
  }
}

export async function cachedAudioBlob(url: string): Promise<Blob | null> {
  const res = await cachedAudioResponse(url)
  if (!res) return null
  try { return await res.blob() } catch { return null }
}

/* One blob URL per cached chunk, reused for the life of the page. */
const objectUrls = new Map<string, string>()

/** A blob: URL for an already-cached chunk, or null when not cached yet. */
export async function cachedAudioObjectUrl(url: string): Promise<string | null> {
  const key = absolute(url)
  const existing = objectUrls.get(key)
  if (existing) return existing
  const blob = await cachedAudioBlob(key)
  if (!blob) return null
  const objectUrl = URL.createObjectURL(blob)
  objectUrls.set(key, objectUrl)
  return objectUrl
}

const inflight = new Map<string, Promise<boolean>>()

/**
 * Fetch one chunk and store the complete response. Returns true when the
 * chunk is available offline afterwards. Safe to call repeatedly.
 */
export async function downloadAudio(url: string): Promise<boolean> {
  const key = absolute(url)
  if (await isAudioCached(key)) return true
  const existing = inflight.get(key)
  if (existing) return existing

  const task = (async () => {
    const cache = await openCache()
    try {
      const res = await fetch(key, { credentials: 'same-origin' })
      if (!res.ok) return false
      if (cache) {
        const copy = res.clone()
        try {
          await cache.put(key, copy)
        } catch (e) {
          const message = e instanceof Error ? e.message : String(e)
          if (/quota|space|storage/i.test(message)) {
            emit({ kind: 'quota', message: 'Offline audio storage is full. Older narrations stay playable online.' })
          }
          // The download still succeeded for this listen even if the copy
          // could not be persisted.
        }
      }
      return true
    } catch {
      return false
    } finally {
      inflight.delete(key)
    }
  })()
  inflight.set(key, task)
  return task
}

export interface PrefetchProgress {
  total: number
  done: number
  failed: number
  cached: number
  aborted: boolean
}

export interface PrefetchOptions {
  concurrency?: number
  signal?: AbortSignal
  onProgress?: (progress: PrefetchProgress) => void
}

/**
 * Download a whole narration's chunks in the background.
 *
 * Already-cached chunks are skipped without a network request. Failures never
 * throw: playback can still stream/cache the missed chunk when it is reached.
 */
export async function prefetchAudio(
  urls: string[],
  opts: PrefetchOptions = {},
): Promise<PrefetchProgress> {
  const unique = Array.from(new Set(urls.filter(Boolean).map(absolute)))
  const total = unique.length
  const progress: PrefetchProgress = { total, done: 0, failed: 0, cached: 0, aborted: false }
  if (!total) {
    opts.onProgress?.(progress)
    return progress
  }

  const cache = await openCache()
  const queue: string[] = []
  let quotaFull = false
  let active = 0

  const publish = (kind: 'progress' | 'done' = 'progress') => {
    const payload = { total, done: progress.done, failed: progress.failed, cached: progress.cached, active }
    if (kind === 'progress') {
      emit({ kind, ...payload })
    } else {
      emit({ kind: 'done', ...payload, aborted: progress.aborted })
    }
    opts.onProgress?.(progress)
  }

  // Sort cached from pending before starting workers.
  for (const url of unique) {
    if (opts.signal?.aborted) { progress.aborted = true; break }
    let hit = false
    if (cache) {
      try { hit = Boolean(await cache.match(url, { ignoreVary: true })) } catch { hit = false }
    }
    if (hit) progress.cached += 1
    else queue.push(url)
  }
  progress.done = progress.cached
  publish()

  // A voice that is down fails every sentence; three misses in a row are
  // enough to know, so a long lesson does not send hundreds of requests.
  let missesInARow = 0
  const take = () => queue.shift()
  const worker = async () => {
    for (;;) {
      if (opts.signal?.aborted) { progress.aborted = true; return }
      if (quotaFull || missesInARow >= 3) return
      const url = take()
      if (!url) return
      active += 1
      publish()
      let ok = false
      try {
        const res = await fetch(url, { credentials: 'same-origin' })
        if (res.ok) {
          ok = true
          if (cache) {
            try { await cache.put(url, res.clone()) } catch (e) {
              const message = e instanceof Error ? e.message : String(e)
              if (/quota|space|storage/i.test(message)) {
                quotaFull = true
                emit({ kind: 'quota', message: 'Offline audio storage is full. Older narrations stay playable online.' })
              }
            }
          }
        }
      } catch { ok = false }
      active -= 1
      missesInARow = ok ? 0 : missesInARow + 1
      if (ok) progress.done += 1
      else progress.failed += 1
      publish()
    }
  }

  const width = Math.max(1, Math.min(4, opts.concurrency ?? 3))
  await Promise.all(Array.from({ length: width }, worker))
  if (queue.length && !opts.signal?.aborted) {
    progress.failed += queue.length
    queue.length = 0
  }
  progress.aborted = Boolean(opts.signal?.aborted)
  publish('done')
  return progress
}

/** Fire-and-forget helper that keeps call sites tidy. */
export function prefetchInBackground(urls: string[], opts: PrefetchOptions = {}): void {
  void prefetchAudio(urls, opts).catch(() => { /* best-effort */ })
}

export interface AudioStoreStats {
  count: number
  supported: boolean
  usage?: number
  quota?: number
}

export async function audioStoreStats(): Promise<AudioStoreStats> {
  const cache = await openCache()
  if (!cache) return { count: 0, supported: false }
  let count = 0
  try { count = (await cache.keys()).length } catch { count = 0 }
  let usage: number | undefined
  let quota: number | undefined
  try {
    const estimate = await navigator.storage?.estimate?.()
    usage = estimate?.usage
    quota = estimate?.quota
  } catch { /* not available */ }
  return { count, supported: true, usage, quota }
}
