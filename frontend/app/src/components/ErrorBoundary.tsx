import { Component, ReactNode } from 'react'

interface State { error: Error | null }

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error) {
    // Surface to the console; Sentry on the Django side captures server errors.
    console.error('SPA error boundary:', error)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="empty-state glass card-reveal">
          <span className="empty-state-icon">⚠️</span>
          <h3>Something went wrong</h3>
          <p>{this.state.error.message}</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
