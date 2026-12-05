import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="empty-state glass card-reveal">
      <span className="empty-state-icon">🧭</span>
      <h3>Page not found</h3>
      <p>The page you are looking for does not exist or has moved.</p>
      <Link to="/" className="btn btn-primary">Back to Home</Link>
    </div>
  )
}
