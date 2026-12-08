import { useEffect, useState } from 'react'

/**
 * Hook for managing browser notifications.
 * Usage: const { hasPermission, requestPermission, sendNotification } = useNotification()
 *
 * Returns:
 *  - hasPermission: 'granted' | 'denied' | 'default' (based on localStorage)
 *  - requestPermission: () => Promise<'granted' | 'denied'>
 *  - sendNotification: (title, options, eventType) => Promise<void>
 */
export function useNotification() {
  const [permission, setPermission] = useState<'granted' | 'denied' | 'default'>('default')

  // Load saved permission from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('namets:notificationPermissions')
    if (saved) {
      setPermission(saved as 'granted' | 'denied' | 'default')
    }
  }, [])

  // Sync permission changes back to localStorage
  useEffect(() => {
    if (window.Notification) {
      const current = window.Notification.permission
      localStorage.setItem('namets:notificationPermissions', current)
      setPermission(current)
    }
  }, [permission])

  const requestPermission = async () => {
    if (!window.Notification) return 'denied'
    const result = await window.Notification.requestPermission()
    localStorage.setItem('namets:notificationPermissions', result)
    setPermission(result)
    return result
  }

  const sendNotification = async (
    title: string,
    options: NotificationOptions,
    eventType: 'prayer' | 'announcement' | 'event' | 'reminder' | 'islam_center' | 'other' | 'general' = 'general'
  ) => {
    if (permission !== 'granted') {
      // Try to request permission first
      const newPerm = await requestPermission()
      if (newPerm !== 'granted') return
      setPermission(newPerm)
    }

    try {
      const notification = new Notification(title, options)
      // Auto-close after 10 seconds
      setTimeout(() => notification.close(), 10000)
    } catch (e) {
      console.error('Failed to send notification', e)
    }
  }

  return { permission, requestPermission, sendNotification }
}
