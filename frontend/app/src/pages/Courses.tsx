import { useEffect, useState } from 'react'
import { api, Course } from '../lib/api'

export default function Courses() {
  const [items, setItems] = useState<Course[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    api.courses().then((p) => setItems(p.results)).catch((e) => setError(String(e)))
  }, [])
  return (
    <section>
      <h1>Courses</h1>
      {error && <p className="error">{error}</p>}
      <ul className="cards">
        {items.map((c) => (
          <li key={c.id} className="card"><strong>{c.name}</strong></li>
        ))}
      </ul>
    </section>
  )
}
