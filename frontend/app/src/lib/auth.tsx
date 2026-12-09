import {
  ReactNode, createContext, useContext, useEffect, useState,
} from 'react'
import type { Session, User as SupaUser } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { invalidateWorkspaceProfile } from '../lib/api'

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
      .then(({ data }) => { setSession(data.session) })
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
    try { localStorage.removeItem('namets.djangoToken') } catch { /* noop */ }
    invalidateWorkspaceProfile()
    setDjangoUser(null)
    await supabase?.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? djangoUser, ready, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
