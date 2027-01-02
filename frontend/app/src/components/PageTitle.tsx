import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

const HOME = 'NAMETS, Ahmadu Bello University'

/**
 * Names the browser tab after the page's own heading, and tells screen
 * readers which page has opened. The server names the first page; this takes
 * over once someone moves around inside the app.
 */
export default function PageTitle() {
  const { pathname } = useLocation()
  const said = useRef<HTMLParagraphElement>(null)
  const first = useRef(true)
  useEffect(() => {
    const opening = first.current
    first.current = false
    let timer = 0
    const before = document.title
    const name = () => {
      timer = 0
      const heading = pathname === '/' ? '' : document.querySelector<HTMLElement>('main h1, .ps-main h1, h1')?.textContent?.trim()
      const title = pathname === '/' ? HOME : heading ? `${heading.slice(0, 90)} | NAMETS` : ''
      if (!title || title === document.title) return
      document.title = title
      if (!opening && said.current) said.current.textContent = title
    }
    const later = () => { if (!timer) timer = window.setTimeout(name, 200) }
    // A page shows its heading only after its data arrives.
    const watch = new MutationObserver(later)
    const root = document.getElementById('root')
    if (root) watch.observe(root, { childList: true, subtree: true })
    const stop = window.setTimeout(() => {
      watch.disconnect()
      if (!opening && document.title === before && pathname !== '/') name()
    }, 8000)
    later()
    return () => { watch.disconnect(); window.clearTimeout(timer); window.clearTimeout(stop) }
  }, [pathname])
  return <p ref={said} className="sr-only" role="status" aria-live="polite" />
}
