import { ButtonHTMLAttributes, ReactNode } from 'react'

interface ActionButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  loading?: boolean
  done?: boolean
  children: ReactNode
}

/**
 * Submit/action button with the NAMETS loading choreography:
 * three bouncing dots → expanding shimmer bar → cycling ring → check mark.
 * The label stays in layout (hidden while busy) so the button never jumps.
 */
export default function ActionButton({
  loading = false,
  done = false,
  className = 'btn btn-primary',
  children,
  ...rest
}: ActionButtonProps) {
  return (
    <button
      {...rest}
      className={`${className} mi-action-btn${loading ? ' is-loading' : ''}${done ? ' is-done' : ''}`}
      aria-busy={loading || undefined}
    >
      <span className="mi-action-label">{children}</span>
      <span className="mi-action-fx" aria-hidden="true">
        <span className="mi-dots"><i /><i /><i /></span>
        <span className="mi-bar"><i /></span>
        <span className="mi-cycle" />
        <span className="mi-check">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>
      </span>
    </button>
  )
}
