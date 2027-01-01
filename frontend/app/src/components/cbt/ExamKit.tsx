import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

export const Spinner = () => <span className="ex-spin" aria-hidden="true" />

/** Small dialog: rises from the bottom on phones, centred on larger screens. */
export function ExModal({ title, children, onClose, alert }: {
  title: string
  children: ReactNode
  /** Left out when the person has to choose one of the buttons. */
  onClose?: () => void
  alert?: boolean
}) {
  const box = useRef<HTMLDivElement | null>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const el = box.current
    if (el && !el.contains(document.activeElement)) el.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current?.()
      if (e.key !== 'Tab' || !el) return
      const items = [...el.querySelectorAll<HTMLElement>('button:not(:disabled), input, a[href], select')]
      if (!items.length) return
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); before?.focus?.() }
  }, [])
  return createPortal(
    <div className="ex ex-scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className="ex-modal" role={alert ? 'alertdialog' : 'dialog'} aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <header>
          <h2>{title}</h2>
          {onClose && (
            <button type="button" className="ex-icon" onClick={onClose} aria-label="Close">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            </button>
          )}
        </header>
        {children}
      </div>
    </div>, document.body)
}

/** Covers the page while the server works, and says what it is doing. */
export function ExBusy({ title, note }: { title: string; note?: string }) {
  return createPortal(
    <div className="ex ex-scrim ex-busy" role="status" aria-live="polite">
      <div className="ex-busy-card">
        <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
          <rect x="14" y="8" width="36" height="48" rx="6" />
          {[20, 32, 44].map((y, i) => (
            <g key={y} style={{ animationDelay: `${i * 0.35}s` }}><circle cx="23" cy={y} r="3" /><path d={`M30 ${y}h13`} /></g>
          ))}
        </svg>
        <b>{title}</b>
        {note && <span>{note}</span>}
      </div>
    </div>, document.body)
}

const POWER = /([A-Za-z0-9)\]])\^(\([^()]*\)|-?[A-Za-z0-9]+)/g

/** Question text as typed by tutors, with powers raised: x^2 becomes x². */
export function Maths({ text }: { text: string }) {
  const s = (text || '').replace(/(lim\s*\([^()]*?)->/g, '$1→')
  const out: ReactNode[] = []
  let last = 0
  for (const m of s.matchAll(POWER)) {
    const at = m.index ?? 0
    out.push(s.slice(last, at + 1), <sup key={at}>{m[2].replace(/^\((.*)\)$/, '$1')}</sup>)
    last = at + m[0].length
  }
  out.push(s.slice(last))
  return <>{out}</>
}
