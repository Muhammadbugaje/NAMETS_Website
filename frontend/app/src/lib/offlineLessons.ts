/**
 * "Download this level" for low-bandwidth readers.
 *
 * Lesson JSON is small and changes rarely. We store the exact API responses
 * in Cache Storage under the same name the service worker reads, so an
 * offline tap on a downloaded lesson opens instantly with no network.
 */
import type { LearningPath } from './islam'

export const STUDY_CACHE = 'namets-study-json-v1'
const META_PREFIX = 'namets:offline-level:'

export interface OfflineLevel {
  slug: string
  lessons: number
  bytes: number
  savedAt: string
}

export interface DownloadProgress {
  done: number
  total: number
  bytes: number
  failed: number
}

const inflight = new Map<string, Promise<OfflineLevel>>()

function metaKey(slug: string): string {
  return META_PREFIX + slug
}

export function offlineLevel(slug: string): OfflineLevel | null {
  try {
    const raw = localStorage.getItem(metaKey(slug))
    return raw ? (JSON.parse(raw) as OfflineLevel) : null
  } catch { return null }
}

export function forgetLevel(slug: string): void {
  try { localStorage.removeItem(metaKey(slug)) } catch { /* ignore */ }
}

function absolute(url: string): string {
  try { return new URL(url, window.location.origin).href } catch { return url }
}

async function storeJson(url: string): Promise<{ bytes: number; ok: boolean }> {
  try {
    const response = await fetch(url, { headers: { accept: 'application/json' } })
    if (!response.ok) return { bytes: 0, ok: false }
    const clone = response.clone()
    const blob = await clone.blob()
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(STUDY_CACHE)
      await cache.put(absolute(url), response)
    }
    return { bytes: blob.size, ok: true }
  } catch {
    return { bytes: 0, ok: false }
  }
}

function lessonUrls(path: LearningPath, moduleSlug: string): string[] {
  const units = path.modules.flatMap((m) => m.units ?? [])
  return units
    .filter((u) => u.content_type !== 'quiz' && !/exam/i.test(`${u.slug} ${u.title}`))
    .map((u) => `/api/v1/islam/units/${encodeURIComponent(moduleSlug)}/${encodeURIComponent(u.slug)}`)
}

/**
 * Download every lesson body for one level, plus the path/module metadata.
 * Returns the bytes actually stored so the UI can show an honest estimate.
 */
export function downloadLevel(
  path: LearningPath,
  moduleSlug: string,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<OfflineLevel> {
  const running = inflight.get(path.slug)
  if (running) return running

  const task = (async () => {
    const lessonList = lessonUrls(path, moduleSlug)
    const urls = [
      // The hub's catalogue too, so a cold offline launch still has counts.
      `/api/v1/islam/learn/paths`,
      `/api/v1/islam/learn/paths/${encodeURIComponent(path.slug)}`,
      `/api/v1/islam/modules/${encodeURIComponent(moduleSlug)}`,
      ...lessonList,
    ]
    let done = 0
    let bytes = 0
    let failed = 0
    onProgress?.({ done, total: urls.length, bytes, failed })
    const queue = [...urls]
    const workers = Array.from({ length: 3 }, async () => {
      for (;;) {
        const url = queue.shift()
        if (!url) return
        const result = await storeJson(url)
        if (!result.ok) failed += 1
        bytes += result.bytes
        done += 1
        onProgress?.({ done, total: urls.length, bytes, failed })
      }
    })
    await Promise.all(workers)
    const record: OfflineLevel = {
      slug: path.slug,
      lessons: lessonList.length,
      bytes,
      savedAt: new Date().toISOString(),
    }
    try { localStorage.setItem(metaKey(path.slug), JSON.stringify(record)) } catch { /* full */ }
    return record
  })().finally(() => { inflight.delete(path.slug) })

  inflight.set(path.slug, task)
  return task
}

/** Remove the downloaded lesson responses for one level. */
export async function removeLevel(path: LearningPath, moduleSlug: string): Promise<void> {
  forgetLevel(path.slug)
  if (typeof caches === 'undefined') return
  try {
    const cache = await caches.open(STUDY_CACHE)
    const urls = lessonUrls(path, moduleSlug)
    await Promise.all(urls.map((url) => cache.delete(absolute(url))))
  } catch { /* best effort */ }
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
