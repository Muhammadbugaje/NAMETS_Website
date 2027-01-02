/**
 * Browser notifications (prayer times, announcements, events, reminders,
 * Islam Center) via the Web Notification / service-worker APIs.
 *
 * Honest scope: without a Web Push (VAPID) backend subscription the browser
 * can only be notified while a NAMETS tab is alive — so this scheduler
 * runs in-page on an interval, fires for prayer times as they pass, and
 * surfaces new account notifications as they arrive. A page-action in the
 * header/settings asks for permission; users pick categories in Settings;
 * the admin master switch (Exco → Settings → "Browser notifications")
 * silences everything site-wide during exams/holidays.
 */
import { app, askForNews, isApp, tellApp } from '../native/bridge'
import { apiNotifications, apiPrayerTimes, apiSaveSettings } from './api'

/** What the phone app can be told about while it is closed. The website's alerts need an open page. */
const APP_TOPICS: NotifyCategory[] = ['announcements', 'events']
export const canNotify = (key: NotifyCategory) => !isApp || APP_TOPICS.includes(key)
function followTopics(prefs: NotifyPrefs) {
  if (app?.news === 'granted') tellApp('news-follow', { topics: prefs.enabled ? APP_TOPICS.filter((t) => prefs[t]) : [] })
}

export type NotifyCategory = 'prayer' | 'announcements' | 'events' | 'reminders' | 'islam'

export interface NotifyPrefs {
  enabled: boolean
  prayer: boolean
  announcements: boolean
  events: boolean
  reminders: boolean
  islam: boolean
}

const PREFS_KEY = 'namets:notifyPrefs'
const FIRED_KEY = 'namets:notifyFired'
const SEEN_KEY = 'namets:notifySeen'
export const NOTIFY_EVENT = 'namets-notify-prefs-changed'

const DEFAULTS: NotifyPrefs = {
  enabled: false, prayer: true, announcements: true, events: true, reminders: true, islam: true,
}

export function loadNotifyPrefs(): NotifyPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveNotifyPrefs(prefs: NotifyPrefs, syncAccount = true): void {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* ignore */ }
  followTopics(prefs)
  try { window.dispatchEvent(new CustomEvent(NOTIFY_EVENT, { detail: prefs })) } catch { /* ignore */ }
  if (syncAccount) {
    const { enabled: _enabled, ...categories } = prefs
    // Fire-and-forget: localStorage is authoritative on this device; the
    // account copy lets preferences follow the student across devices.
    apiSaveSettings(undefined, undefined, categories).catch(() => {})
  }
}

export function notifyPermission(): NotificationPermission | 'unsupported' {
  if (isApp) return app?.news ?? 'unsupported'
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

export async function requestNotifyPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (isApp) return app?.news ? askForNews() : 'unsupported'
  if (typeof Notification === 'undefined') return 'unsupported'
  try { return await Notification.requestPermission() } catch { return Notification.permission }
}

export async function notifyNow(title: string, body: string, url = '/app/'): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false
  const icon = '/static/images/logo/namets-mark.svg'
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg) {
        await reg.showNotification(title, { body, icon, badge: icon, data: { url }, tag: title })
        return true
      }
    }
    new Notification(title, { body, icon })
    return true
  } catch {
    return false
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback
  } catch { return fallback }
}

let masterEnabled: boolean | null = null
let masterFetchedAt = 0

async function adminAllowsNotifications(): Promise<boolean> {
  // Login-gated /settings carries the admin master switch; anonymous
  // visitors simply follow their own preferences. Refreshed every 5 min.
  if (masterEnabled !== null && Date.now() - masterFetchedAt < 300000) return masterEnabled
  try {
    const { apiSettings } = await import('./api')
    const payload = await apiSettings() as unknown as { notifications_enabled?: boolean }
    masterEnabled = payload.notifications_enabled !== false
  } catch {
    masterEnabled = true
  }
  masterFetchedAt = Date.now()
  return masterEnabled
}

const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const

async function tickPrayer(prefs: NotifyPrefs): Promise<void> {
  if (!prefs.prayer) return
  const { schedule } = await apiPrayerTimes().catch(() => ({ schedule: null }))
  if (!schedule) return
  const fired = readJson<Record<string, boolean>>(FIRED_KEY, {})
  const today = schedule.date
  const now = new Date()
  const nowMins = now.getHours() * 60 + now.getMinutes()
  let changed = false
  for (const name of PRAYER_NAMES) {
    const adhan = schedule[name]?.adhan
    if (!adhan) continue
    const [h, m] = adhan.split(':').map(Number)
    if (Number.isNaN(h) || Number.isNaN(m)) continue
    const key = `${today}:${name}`
    if (fired[key]) continue
    if (nowMins >= h * 60 + m) {
      await notifyNow(`${name} adhan`, `It is time for ${name} at the NAMETS mosque.`, '/app/prayer-times')
      fired[key] = true
      changed = true
    }
  }
  // Prune keys from previous days.
  for (const key of Object.keys(fired)) {
    if (!key.startsWith(today)) { delete fired[key]; changed = true }
  }
  if (changed) {
    try { localStorage.setItem(FIRED_KEY, JSON.stringify(fired)) } catch { /* ignore */ }
  }
}

function categoryFor(item: { notification_type: string; title: string }): NotifyCategory {
  const t = `${item.notification_type} ${item.title}`.toLowerCase()
  if (/islam|certificate|lesson|quran|hadith/.test(t)) return 'islam'
  if (/event/.test(t)) return 'events'
  if (/announce|notice|general|membership|tutor/.test(t)) return 'announcements'
  return 'reminders'
}

async function tickInbox(prefs: NotifyPrefs): Promise<void> {
  const data = await apiNotifications(8).catch(() => null)
  if (!data) return
  const seen = readJson<{ ids: number[] }>(SEEN_KEY, { ids: [] })
  const unseen = data.results.filter((n) => !n.is_read && !seen.ids.includes(n.id))
  const fresh = data.results.map((n) => n.id)
  const firstRun = seen.ids.length === 0 && (localStorage.getItem(SEEN_KEY) === null)
  try { localStorage.setItem(SEEN_KEY, JSON.stringify({ ids: fresh.slice(0, 60) })) } catch { /* ignore */ }
  if (firstRun) return // don't flood on the very first enable
  for (const item of unseen.slice(0, 3)) {
    const category = categoryFor(item)
    if (!prefs[category]) continue
    await notifyNow(item.title, item.message || 'Open NAMETS to read more.', item.link || '/app/notifications')
  }
}

async function tickMemorize(prefs: NotifyPrefs): Promise<void> {
  if (!prefs.islam) return
  const { apiIslam } = await import('./islam')
  const data = await apiIslam.memorizePlans().catch(() => null)
  if (!data) return
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const nowHM = `${pad(now.getHours())}:${pad(now.getMinutes())}`
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const fired = readJson<Record<string, boolean>>(FIRED_KEY, {})
  let changed = false
  for (const plan of data.results) {
    if (!plan.is_active || !plan.remind_time || !plan.today_range) continue
    if (nowHM < plan.remind_time) continue
    const key = `memorize:${today}:${plan.id}`
    if (fired[key]) continue
    const [lo, hi] = plan.today_range
    await notifyNow(
      `Time to memorize ${plan.surah_name}`,
      `Today's chunk: ayahs ${lo}–${hi}. Small steps, kept daily.`,
      `/app/islam/memorize/${plan.surah}`,
    )
    fired[key] = true
    changed = true
  }
  if (changed) {
    try { localStorage.setItem(FIRED_KEY, JSON.stringify(fired)) } catch { /* ignore */ }
  }
}

let schedulerStarted = false

/** Start the in-page notification scheduler (idempotent). */
export function initBrowserNotifications(): void {
  if (schedulerStarted || typeof window === 'undefined') return
  schedulerStarted = true
  if (isApp) { followTopics(loadNotifyPrefs()); return }
  const tick = async () => {
    const prefs = loadNotifyPrefs()
    if (!prefs.enabled || Notification.permission !== 'granted') return
    if (!(await adminAllowsNotifications())) return
    await tickPrayer(prefs).catch(() => {})
    await tickInbox(prefs).catch(() => {})
    await tickMemorize(prefs).catch(() => {})
  }
  void tick()
  window.setInterval(() => { void tick() }, 30000)
}
