import { ReactNode } from 'react'

/**
 * Shared "nothing here yet" placeholder. Every list/filter view that can
 * legitimately be empty renders this instead of a blank gap, so the page
 * always keeps its shape with a friendly explanation.
 */
export default function EmptyState({
  icon = '🕊️',
  title,
  message,
  children,
}: {
  icon?: string
  title: string
  message?: string
  children?: ReactNode
}) {
  return (
    <div className="empty-state namets-empty card-reveal" role="status">
      <span className="empty-state-icon namets-empty-icon" aria-hidden="true">{icon}</span>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {children}
    </div>
  )
}
