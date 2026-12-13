/**
 * Resume-anywhere positions for narrated surfaces.
 *
 * Every medium (hadith, prophet story, study lesson) writes a tiny JSON blob
 * to localStorage immediately and mirrors it to the database on a short
 * throttle. On mount the newer of the two wins, so a lost browser profile or
 * a second device still resumes on the exact passage/chunk.
 *
 * The Qur'an keeps its own richer listening-position endpoint.
 */
import { apiIslam } from './islam'

export type PlaybackMedium = 'hadith' | 'prophet' | 'study' | 'sirah'

export interface PlaybackStop {
  position: Record<string, unknown>
  updatedAt: number
  source: 'local' | 'remote' | 'remote+local'
}

const LOCAL_PREFIX = 'namets:playback:'
const REMOTE_EVERY_MS = 15_000

const keyOf = (medium: PlaybackMedium, key: string) => `${LOCAL_PREFIX}${medium}:${key}`
const lastRemote = new Map<string, number>()
const timers = new Map<string, number>()

function readLocal(medium: PlaybackMedium, key: string): PlaybackStop | null {
  try {
    const raw = localStorage.getItem(keyOf(medium, key))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || typeof parsed.position !== 'object') return null
    return {
      position: parsed.position ?? {},
      updatedAt: Number(parsed.updatedAt) || 0,
      source: 'local',
    }
  } catch {
    return null
  }
}

export function loadLocalPlayback(medium: PlaybackMedium, key: string): PlaybackStop | null {
  return readLocal(medium, key)
}

/** Save locally now; the network copy follows on a throttle. */
export function saveLocalPlayback(
  medium: PlaybackMedium,
  key: string,
  position: Record<string, unknown>,
): PlaybackStop {
  const stop: PlaybackStop = {
    position,
    updatedAt: Date.now(),
    source: 'local',
  }
  try {
    localStorage.setItem(keyOf(medium, key), JSON.stringify(stop))
  } catch { /* storage full / private mode */ }
  return stop
}

function pushRemote(medium: PlaybackMedium, key: string, position: Record<string, unknown>) {
  const id = `${medium}:${key}`
  lastRemote.set(id, Date.now())
  void apiIslam.playbackSave({ medium, key, position }).catch(() => {
    // Offline or signed out: the local copy is authoritative until next time.
    lastRemote.delete(id)
  })
}

/** Local write + throttled remote mirror. */
export function savePlayback(
  medium: PlaybackMedium,
  key: string,
  position: Record<string, unknown>,
  opts: { immediate?: boolean } = {},
): void {
  const stop = saveLocalPlayback(medium, key, position)
  const id = `${medium}:${key}`
  if (timers.has(id)) {
    window.clearTimeout(timers.get(id))
    timers.delete(id)
  }
  const due = (lastRemote.get(id) ?? 0) + REMOTE_EVERY_MS
  const wait = opts.immediate ? 0 : Math.max(0, due - stop.updatedAt)
  if (wait === 0) {
    pushRemote(medium, key, position)
    return
  }
  timers.set(id, window.setTimeout(() => {
    timers.delete(id)
    const latest = readLocal(medium, key)
    if (latest) pushRemote(medium, key, latest.position)
  }, wait))
}

/** Send the newest local copy right away (pause, stop, route change). */
export function flushPlayback(medium: PlaybackMedium, key: string): void {
  const id = `${medium}:${key}`
  if (timers.has(id)) {
    window.clearTimeout(timers.get(id))
    timers.delete(id)
  }
  const latest = readLocal(medium, key)
  if (latest) pushRemote(medium, key, latest.position)
}

/**
 * Newer of local vs database. A remote read failure is silent — local still
 * resumes. Never throws, so callers can await it on mount safely.
 */
export async function loadPlayback(
  medium: PlaybackMedium,
  key: string,
): Promise<PlaybackStop | null> {
  const local = readLocal(medium, key)
  try {
    const res = await apiIslam.playbackPosition(medium, key)
    const row = res.position
    if (!row) return local
    const remote: PlaybackStop = {
      position: row.position ?? {},
      updatedAt: Date.parse(row.updated_at) || 0,
      source: 'remote',
    }
    if (!local) return remote
    if (local.updatedAt > remote.updatedAt + 1000) {
      // This device is ahead; seed the database with it.
      pushRemote(medium, key, local.position)
      return { ...local, source: 'remote+local' }
    }
    return { ...remote, source: 'remote+local' }
  } catch {
    return local
  }
}

export function clearPlayback(medium: PlaybackMedium, key: string): void {
  try { localStorage.removeItem(keyOf(medium, key)) } catch { /* ignore */ }
  const id = `${medium}:${key}`
  const timer = timers.get(id)
  if (timer) window.clearTimeout(timer)
  timers.delete(id)
}
