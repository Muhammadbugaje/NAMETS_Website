import { ReactNode } from 'react'
import MemberShell from './MemberShell'

/**
 * Thin compatibility adapter for the profile page. It uses the same unified
 * MemberShell as every other signed-in page so the sidebar, top bar and
 * mobile drawer stay identical everywhere.
 */
export default function ProfileShell({ name, email, children }: {
  name: string
  email: string
  children: ReactNode
}) {
  return (
    <MemberShell title="My Profile" name={name} email={email}>
      {children}
    </MemberShell>
  )
}
