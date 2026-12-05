import {
  ReactNode, createContext, useContext, useEffect, useState,
} from 'react'
import type { Session, User as SupaUser } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface AuthState {
  session: Session | null
  user: SupaUser | null
  ready: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  session: null, user: null, ready: false, signOut: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!supabase) { setReady(true); return }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const signOut = async () => { await supabase?.auth.signOut() }

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, ready, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
