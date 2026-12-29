import { ReactNode } from 'react'
import MemberShell from './MemberShell'

/**
 * Thin compatibility adapter for existing member pages. Every member page
 * now renders the single unified MemberShell (one sidebar, one top bar, one
 * mobile menu toggle, one footer) instead of the old separate "MEMBER PORTAL"
 * frame. `legacyDashboard` only scopes the established dashboard content
 * styling; the shell itself is identical everywhere.
 */
export default function DashboardShell({ title, children }: {
  title: string
  children: ReactNode
}) {
  return (
    <MemberShell title={title} legacyDashboard>
      {children}
    </MemberShell>
  )
}
