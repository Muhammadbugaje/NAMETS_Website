import {
  ReactNode, createContext, useContext, useEffect, useState,
} from 'react'
import type { Session, User as SupaUser } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { apiWorkspaceProfile, invalidateWorkspaceProfile } from '../lib/api'
import { clearUserCache } from './cache'

interface AuthState {
  session: Session | null
  user: SupaUser | null
  ready: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  session: null, user: null, ready: false, signOut: async () => {},
})

function djangoUserFromToken(): SupaUser | null {
  try {
    const token = localStorage.getItem('namets.djangoToken')
    if (!token) return null
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    if (!payload?.email) return null
    return {
      email: payload.email,
      user_metadata: {},
      app_metadata: { provider: 'namets' },
    } as unknown as SupaUser
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [djangoUser, setDjangoUser] = useState<SupaUser | null>(() => djangoUserFromToken())
  // A NAMETS token is enough to render the app; do not make studio pages wait
  // for a Supabase session check that may involve a network round-trip.
  const [ready, setReady] = useState<boolean>(() => Boolean(djangoUserFromToken()))

  useEffect(() => {
    const refresh = () => setDjangoUser(djangoUserFromToken())
    window.addEventListener('namets-django-auth', refresh)
    if (!supabase) { setReady(true); return () => window.removeEventListener('namets-django-auth', refresh) }
    supabase.auth.getSession()
      .then(async ({ data }) => {
        setSession(data.session)
        if (!data.session?.user && !djangoUserFromToken()
            && window.location.pathname.startsWith('/dashboard')) {
          // Mounted inside the Exco portal (/dashboard/...): the Django
          // session cookie is the credential — adopt its identity so the
          // studio works with the same login as the portal. On public /app/
          // pages an anonymous visitor must not probe an authenticated
          // endpoint (it only produced a 401 on every page load).
          try {
            const { profile } = await apiWorkspaceProfile()
            setDjangoUser({
              email: profile.email,
              user_metadata: { full_name: profile.full_name },
              app_metadata: { provider: 'django-session' },
            } as unknown as SupaUser)
          } catch { /* anonymous visitor */ }
        }
      })
      .catch(() => {})
      .finally(() => setReady(true))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      setReady(true)
    })
    return () => {
      sub.subscription.unsubscribe()
      window.removeEventListener('namets-django-auth', refresh)
    }
  }, [])

  const signOut = async () => {
    const hasToken = (() => { try { return Boolean(localStorage.getItem('namets.djangoToken')) } catch { return false } })()
    try { localStorage.removeItem('namets.djangoToken') } catch { /* noop */ }
    invalidateWorkspaceProfile()
    clearUserCache()
    setDjangoUser(null)
    await supabase?.auth.signOut()
    // Session-only (portal) sign-in: end the Django session too.
    if (!hasToken && !session) {
      try {
        await fetch('/accounts/logout/', { method: 'POST', credentials: 'same-origin' }).catch(() => {})
      } catch { /* ignore */ }
      window.location.assign('/accounts/namets-exco/')
    }
  }

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? djangoUser, ready, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
