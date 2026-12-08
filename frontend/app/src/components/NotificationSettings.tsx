import { useMemo } from 'react'
import { useAuth } from '../lib/auth'
import { useNotification } from '../lib/useNotification'

/**
 * Notification settings panel for the user dashboard.
 * Allows users to select which event types they want notifications for.
 * Preferences are saved in localStorage and synced with browser Notification API.
 */
export default function NotificationSettings() {
  const { user } = useAuth()
  const { permission, requestPermission, sendNotification } = useNotification()

  // Load saved preferences from localStorage
  const prefKey = 'namets:notificationPrefs'
  const rawPrefs = localStorage.getItem(prefKey)
  const defaultPrefs = {
    prayer: true,
    announcement: true,
    event: true,
    reminder: true,
    islam_center: true,
    other: false,
  }
  const prefs: Record<string, boolean> = useMemo(() => {
    try {
      const parsed = rawPrefs ? JSON.parse(rawPrefs) : {}
      return { ...defaultPrefs, ...parsed }
    } catch {
      return { ...defaultPrefs }
    }
  }, [rawPrefs])

  const handleToggle = (type: keyof typeof prefs) => {
    const newPrefs = { ...prefs, [type]: !prefs[type] }
    localStorage.setItem(prefKey, JSON.stringify(newPrefs))
    // Update the hooks state
    // Note: in a real app, we'd use context or state management
    // For now, just update localStorage
  }

  return (
    <div className="ns" aria-labelledby="ns-title">
      <h3 id="ns-title">Notification Preferences</h3>

      {permission === 'denied' && (
        <p className="ns-permission-lost">
          Notifications disabled. <a
            href="javascript:void(0)"
            onClick={() => requestPermission()}
            className="ns-retry"
          >
            Re-enable notifications
          </a>
        </p>
      )}

      {permission === 'default' && (
        <p className="ns-permission-prompt">
          <button
            onClick={() => requestPermission()}
            className="ns-btn"
          >
            Allow NAMETS to send notifications
          </button>
          <span className="ns-desc">
            You'll receive alerts for prayer times, announcements, events, and
            Islamic Center updates.
          </span>
        </p>
      )}

      {permission === 'granted' && (
        <>
        <div className="ns-grid">
          <label className="ns-label">
            <input
              type="checkbox"
              checked={prefs.prayer}
              onChange={() => handleToggle('prayer')}
              className="ns-checkbox"
            />
            <span>Prayer times</span>
          </label>

          <label className="ns-label">
            <input
              type="checkbox"
              checked={prefs.announcement}
              onChange={() => handleToggle('announcement')}
              className="ns-checkbox"
            />
            <span>Announcements</span>
          </label>

          <label className="ns-label">
            <input
              type="checkbox"
              checked={prefs.event}
              onChange={() => handleToggle('event')}
              className="ns-checkbox"
            />
            <span>Events</span>
          </label>

          <label className="ns-label">
            <input
              type="checkbox"
              checked={prefs.reminder}
              onChange={() => handleToggle('reminder')}
              className="ns-checkbox"
            />
            <span>Reminders</span>
          </label>

          <label className="ns-label">
            <input
              type="checkbox"
              checked={prefs.islam_center}
              onChange={() => handleToggle('islam_center')}
              className="ns-checkbox"
            />
            <span>Islam Center</span>
          </label>

          <label className="ns-label">
            <input
              type="checkbox"
              checked={prefs.other}
              onChange={() => handleToggle('other')}
              className="ns-checkbox"
            />
            <span>Other</span>
          </label>
        </div>

        <div className="ns-footer">
          <button
            onClick={() => {
              // Test notification
              sendNotification(
                'Test Notification',
                  {
                    body: 'This is a test notification from NAMETS.',
                    icon: '/static/images/logo/namets-mark-light.svg',
                    tag: 'namets-test',
                  },
                'reminder'
              )
            }}
            className="ns-test-btn"
          >
            Test notification
          </button>

          <span className="ns-info">
            <a
              href="javascript:void(0)"
              onClick={() => {
                // Brief explanation
                alert(
                  'Notifications use the browser\'s native Notification API. ' +
                    'You may need to refresh the page after changing preferences.'
                )
              }}
            >
              Learn more
            </a>
          </span>
        </div>
        </>
      )}
    </div>
  )
}
