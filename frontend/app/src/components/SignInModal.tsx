import { ReactNode, createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AuthForm from './AuthForm'

const ModalCtx = createContext<{ openSignIn: () => void }>({ openSignIn: () => {} })
export const useAuthModal = () => useContext(ModalCtx)

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const openSignIn = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, close])

  return (
    <ModalCtx.Provider value={{ openSignIn }}>
      {children}
      {open && (
        <div className="auth-modal-backdrop" role="dialog" aria-modal="true" aria-label="Sign in to NAMETS"
             onClick={close}>
          <div className="auth-modal-card glass-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="auth-modal-close" onClick={close} aria-label="Close sign-in">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
            <div className="auth-modal-brand">
              <span className="brand-logo has-dark"><img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light logo-icon" alt="" /><img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark logo-icon" alt="" /></span>
              <span>NAMETS</span>
            </div>
            <AuthForm onSuccess={() => { close(); navigate('/dashboard') }} />
          </div>
        </div>
      )}
    </ModalCtx.Provider>
  )
}
