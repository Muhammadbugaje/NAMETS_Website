import { ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiWorkspaceProfile, WorkspaceProfile } from '../lib/api'
import { useAuth } from '../lib/auth'
import EmptyState from './EmptyState'
import PageLoading from './PageSkeleton'

/** The API enforces every permission; this only replaces the empty admin
 *  screen an ordinary member used to see with a plain explanation. */
export default function AdminGate({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const [profile, setProfile] = useState<WorkspaceProfile | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!ready || !user) return
    let alive = true
    apiWorkspaceProfile().then((d) => { if (alive) setProfile(d.profile) }).catch(() => { if (alive) setError(true) })
    return () => { alive = false }
  }, [ready, user])

  if (!ready || (user && !profile && !error)) return <PageLoading label="Checking your access…" />
  if (error) return <>{children}</>
  if (!user) return (
    <EmptyState icon="🔒" title="Sign in to continue" message="This page is for NAMETS executives.">
      <Link to="/login" className="btn btn-primary">Sign in</Link>
    </EmptyState>
  )
  if (!profile?.is_exco && !profile?.is_staff && !profile?.is_superuser) return (
    <EmptyState icon="🔒" title="You don't have access to this page"
                message="It is for NAMETS executives. If you hold an office, ask the ICT Head to assign it to your account.">
      <Link to="/dashboard" className="btn btn-primary">Go to my dashboard</Link>
    </EmptyState>
  )
  return <>{children}</>
}
