import { useEffect, useState } from 'react'
import {
  loadNotifyPrefs, saveNotifyPrefs, notifyPermission, requestNotifyPermission,
  notifyNow, NOTIFY_EVENT, NotifyPrefs, NotifyCategory,
} from '../lib/notify'

/**
 * Notification preferences for the member dashboard — the same shared
 * preferences (localStorage + account sync) the Settings page uses, so
 * both places always agree.
 */
const CATEGORIES: { key: NotifyCategory; label: string; hint: string }[] = [
  { key: 'prayer', label: 'Prayer times', hint: 'An alert as each prayer time enters.' },
  { key: 'announcements', label: 'Announcements', hint: 'Association notices for members.' },
  { key: 'events', label: 'Events', hint: 'New events and programmes.' },
  { key: 'reminders', label: 'Reminders', hint: 'Applications and account reminders.' },
  { key: 'islam', label: 'Islam Center', hint: 'Lessons, memorization and certificates.' },
]

export default function NotificationSettings() {
  const [prefs, setPrefs] = useState<NotifyPrefs>(() => loadNotifyPrefs())
  const [perm, setPerm] = useState(() => notifyPermission())

  useEffect(() => {
    const sync = () => { setPrefs(loadNotifyPrefs()); setPerm(notifyPermission()) }
    window.addEventListener(NOTIFY_EVENT, sync)
    return () => window.removeEventListener(NOTIFY_EVENT, sync)
  }, [])

  if (perm === 'unsupported') return null

  async function enable() {
    const result = await requestNotifyPermission()
    setPerm(result)
    if (result === 'granted') saveNotifyPrefs({ ...prefs, enabled: true })
  }

  function toggle(key: keyof NotifyPrefs, value: boolean) {
    const next = { ...prefs, [key]: value }
    setPrefs(next)
    saveNotifyPrefs(next)
  }

  return (
    <div className="glass-card card-reveal">
      <div className="card-body">
        <h3 className="card-title"><i className="fas fa-bell" aria-hidden="true" /> Notification preferences</h3>
        <p className="card-desc">
          Allow NAMETS to send browser notifications — prayer times, announcements,
          events and Islam Center updates — while you are signed in here.
        </p>

        {perm === 'granted' ? (
          <>
            <label className="pref-toggle">
              <input type="checkbox" checked={prefs.enabled}
                     onChange={(e) => toggle('enabled', e.target.checked)} />
              <span>
                <strong>Allow NAMETS to send notifications</strong>
                <small>{prefs.enabled ? 'On for this device.' : 'Off — no browser alerts from NAMETS.'}</small>
              </span>
            </label>
            <div className="section-toggles" style={{ marginTop: 10 }}>
              {CATEGORIES.map((row) => (
                <label key={row.key} className="pref-toggle">
                  <input type="checkbox" checked={prefs[row.key]} disabled={!prefs.enabled}
                         onChange={(e) => toggle(row.key, e.target.checked)} />
                  <span><strong>{row.label}</strong><small>{row.hint}</small></span>
                </label>
              ))}
            </div>
            <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}
                    onClick={() => { void notifyNow('Test notification', 'NAMETS notifications are working on this device.', '/app/notifications') }}>
              Send test notification
            </button>
          </>
        ) : perm === 'denied' ? (
          <p className="card-desc">
            Your browser is blocking NAMETS notifications. Re-enable them in your
            browser site settings, then reload this page.
          </p>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={enable}>
            Allow NAMETS to send notifications
          </button>
        )}
      </div>
    </div>
  )
}
