import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useGlobalLoading } from '../lib/cache'

/**
 * Global page/data loader. It never shifts layout: a 3px progress rail at the
 * top of the viewport appears whenever a route chunk or an uncached payload
 * is loading. Cached pages paint instantly and show nothing.
 */
export default function TopLoader() {
  const active = useGlobalLoading()
  const { pathname } = useLocation()
  const [routeBusy, setRouteBusy] = useState(false)
  const [visible, setVisible] = useState(false)

  // Navigating to a lazy route: flash the rail while the chunk resolves.
  useEffect(() => {
    setRouteBusy(true)
    const timer = window.setTimeout(() => setRouteBusy(false), 500)
    return () => window.clearTimeout(timer)
  }, [pathname])

  const busy = active || routeBusy

  useEffect(() => {
    if (!busy) {
      const hide = window.setTimeout(() => setVisible(false), 200)
      return () => window.clearTimeout(hide)
    }
    const show = window.setTimeout(() => setVisible(true), 120)
    return () => window.clearTimeout(show)
  }, [busy])

  return (
    <div className={`top-loader${visible ? ' show' : ''}`} role="progressbar" aria-label="Loading">
      <span className="top-loader-bar" />
    </div>
  )
}
