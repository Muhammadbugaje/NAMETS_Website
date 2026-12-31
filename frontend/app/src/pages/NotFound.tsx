import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="empty-state namets-empty glass card-reveal">
      <span className="empty-state-icon">🧭</span>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or has moved.</p>
      <Link to="/" className="btn btn-primary">Back to Home</Link>
    </div>
  )
}
