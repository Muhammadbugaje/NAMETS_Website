import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, Course } from '../lib/api'

export default function Courses() {
  const [items, setItems] = useState<Course[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    api.courses().then((p) => setItems(p.results)).catch((e) => setError(String(e)))
  }, [])
  return (
    <>
      <div className="section-heading reveal"><h2>Academics</h2><div className="section-heading-line"></div></div>
      {error && <p className="text-danger">{error}</p>}
      <div className="card-grid-2">
        {items.map((c) => (
          <div key={c.id} className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <h3 className="card-title"><Link to={`/academics/courses/${c.slug}`}>{c.name}</Link></h3>
              <p className="card-desc">{c.description}</p>
            </div>
            <div className="card-footer">
              <Link to={`/academics/courses/${c.slug}`} className="btn btn-primary btn-sm">Open Course</Link>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
