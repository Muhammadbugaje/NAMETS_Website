/**
 * Reading-position sync and the offline write queue.
 *
 * The profile is the source of truth across devices; localStorage is the
 * immediate cache so a page can paint the right section before the network
 * answers. Writes that fail (offline, tab closed) go into a tiny queue and
 * are replayed when the browser comes back online.
 */
import { postKeepalive } from './api'
import { apiIslam, type ReadingPosition } from './islam'

const QUEUE_KEY = 'namets:progress-queue'
const LAST_KEY = 'namets:reading-position:'
const FLUSH_MS = 20_000

export interface PositionInput {
  section: string
  sectionTitle: string
  sectionIndex: number
  /** 0–100, as the reader displays it. */
  percent: number
  offset: number
}

export function makePosition(input: PositionInput): ReadingPosition {
  return {
    section: input.section,
    section_title: input.sectionTitle,
    section_index: Math.max(0, Math.round(input.sectionIndex)),
    percent: Math.min(1, Math.max(0, input.percent / 100)),
    offset_px: Math.max(0, Math.round(input.offset)),
    updated_at: new Date().toISOString(),
  }
}

function storage(): Storage | null {
  try { return window.localStorage } catch { return null }
}

export function rememberLocal(key: string, position: ReadingPosition): void {
  const store = storage()
  if (!store) return
  try { store.setItem(LAST_KEY + key, JSON.stringify(position)) } catch { /* full */ }
}

export function localPosition(key: string): ReadingPosition | null {
  const store = storage()
  if (!store) return null
  try {
    const raw = store.getItem(LAST_KEY + key)
    if (!raw) return null
    const value = JSON.parse(raw) as ReadingPosition
    return value && typeof value.section === 'string' ? value : null
  } catch { return null }
}

interface QueueRow {
  module: string
  unit: string
  status: 'in_progress' | 'completed'
  position: ReadingPosition
}

function readQueue(): QueueRow[] {
  const store = storage()
  if (!store) return []
  try {
    const raw = store.getItem(QUEUE_KEY)
    return raw ? (JSON.parse(raw) as QueueRow[]) : []
  } catch { return [] }
}

function writeQueue(rows: QueueRow[]): void {
  const store = storage()
  if (!store) return
  try { store.setItem(QUEUE_KEY, JSON.stringify(rows.slice(-80))) } catch { /* full */ }
}

function enqueue(row: QueueRow): void {
  const rows = readQueue().filter((r) => !(r.module === row.module && r.unit === row.unit))
  rows.push(row)
  writeQueue(rows)
}

export async function flushProgressQueue(): Promise<void> {
  const rows = readQueue()
  if (!rows.length) return
  const remaining: QueueRow[] = []
  for (const row of rows) {
    try {
      if (row.status === 'completed') {
        await apiIslam.markUnit(row.module, row.unit, 'completed', row.position)
      } else {
        await apiIslam.saveSession(row.module, row.unit, row.position)
      }
    } catch {
      remaining.push(row)
    }
  }
  writeQueue(remaining)
}

/**
 * Save a cursor now; if the network is down, queue it. `completed` is only
 * sent when the learner explicitly finishes the lesson.
 */
export async function saveReadingPosition(
  module: string,
  unit: string,
  position: ReadingPosition,
  status: 'in_progress' | 'completed' = 'in_progress',
): Promise<boolean> {
  rememberLocal(`${module}/${unit}`, position)
  try {
    if (status === 'completed') {
      await apiIslam.markUnit(module, unit, 'completed', position)
    } else {
      await apiIslam.saveSession(module, unit, position)
    }
    return true
  } catch {
    enqueue({ module, unit, status, position })
    return false
  }
}

/** Pagehide/visibilitychange path: one synchronous keepalive request. */
export function saveReadingPositionOnHide(
  module: string,
  unit: string,
  position: ReadingPosition,
  status: 'in_progress' | 'completed' = 'in_progress',
): void {
  rememberLocal(`${module}/${unit}`, position)
  const ok = postKeepalive('/islam/progress/session', {
    module, unit, status, position,
  })
  if (!ok) enqueue({ module, unit, status, position })
}

let started = false

export function initProgressSync(): void {
  if (started || typeof window === 'undefined') return
  started = true
  const kick = () => { void flushProgressQueue() }
  window.addEventListener('online', kick)
  window.setInterval(() => {
    if (navigator.onLine) kick()
  }, FLUSH_MS)
  if (navigator.onLine) window.setTimeout(kick, 4000)
}
