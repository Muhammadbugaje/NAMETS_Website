import { ReactNode, createContext, useContext, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { apiWorkspaceProfile, peekWorkspaceProfile, WorkspaceProfile } from './api'
import { useAuth } from './auth'

/** Every route rendered inside the Exco studio frame. Kept in sync with
 *  DashboardShell so the shared profile provider fetches only for the studio. */
export const STUDIO_PREFIXES = [
  '/exco', '/islam-studio', '/settings-studio', '/executives-studio',
  '/roles-studio', '/cbt-studio', '/memos', '/notifications', '/messages', '/tasks',
]

export const ExcoProfileContext = createContext<WorkspaceProfile | null>(null)
export const useExcoProfile = () => useContext(ExcoProfileContext)

/**
 * Fetches the workspace permission snapshot once for every studio page.
 *
 * The provider sits above the router outlet because pages call
 * `useExcoProfile()` in their own body before they render DashboardShell /
 * ExcoShell. If the provider lived inside ExcoShell, the page component would
 * be an ancestor of its own provider and would always read the default null.
 */
export function ExcoProfileProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<WorkspaceProfile | null>(() => peekWorkspaceProfile())
  const inStudio = STUDIO_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/'))

  useEffect(() => {
    if (!ready) return
    if (!user) {
      setProfile(null)
      return
    }
    if (!inStudio) return
    let alive = true
    apiWorkspaceProfile()
      .then((d) => { if (alive) setProfile(d.profile) })
      .catch((e) => {
        if (!alive) return
        if (String(e).includes('401')) {
          try { localStorage.removeItem('namets.djangoToken') } catch { /* noop */ }
          navigate('/login', { replace: true })
        }
      })
    return () => { alive = false }
  }, [ready, user, inStudio, navigate])

  return <ExcoProfileContext.Provider value={profile}>{children}</ExcoProfileContext.Provider>
}
