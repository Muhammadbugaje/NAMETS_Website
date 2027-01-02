import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AuthForm from './AuthForm'

const ModalCtx = createContext<{ openSignIn: () => void; signInHere: () => void }>({ openSignIn: () => {}, signInHere: () => {} })
export const useAuthModal = () => useContext(ModalCtx)

const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled])',
  'select:not([disabled])', 'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const cardRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const stayRef = useRef(false)
  const openSignIn = useCallback(() => { stayRef.current = false; setOpen(true) }, [])
  /** Sign in without leaving the page, for pages that show more to members. */
  const signInHere = useCallback(() => { stayRef.current = true; setOpen(true) }, [])
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    restoreRef.current = document.activeElement as HTMLElement | null

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close(); return }
      if (e.key !== 'Tab') return
      const root = cardRef.current
      if (!root) return
      const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (!nodes.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'

    // Move focus into the dialog once it has mounted.
    const timer = window.setTimeout(() => {
      const root = cardRef.current
      const target = root?.querySelector<HTMLElement>('input, button')
      target?.focus()
    }, 60)

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      window.clearTimeout(timer)
      const previous = restoreRef.current
      if (previous && typeof previous.focus === 'function') {
        window.setTimeout(() => previous.focus(), 0)
      }
    }
  }, [open, close])

  return (
    <ModalCtx.Provider value={{ openSignIn, signInHere }}>
      {children}
      {open && (
        <div className="auth-modal-backdrop" role="presentation" onClick={close}>
          <div
            ref={cardRef}
            className="auth-modal-card glass-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="auth-modal-close" onClick={close} aria-label="Close sign-in">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
            <h2 id="auth-modal-title" className="sr-only">Sign in to NAMETS</h2>
            <div className="auth-modal-brand">
              <span className="brand-logo has-dark"><img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light logo-icon" alt="" /><img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark logo-icon" alt="" /></span>
              <span>NAMETS</span>
            </div>
            <AuthForm onSuccess={() => { close(); if (!stayRef.current) navigate('/dashboard') }} />
          </div>
        </div>
      )}
    </ModalCtx.Provider>
  )
}
