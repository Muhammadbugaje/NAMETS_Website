import { useEffect, useState } from 'react'
import { api, Course } from '../lib/api'

export default function Home() {
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api.courses().then((p) => setCourses(p.results)).catch((e) => setError(String(e)))
  }, [])

  return (
    <section>
      <h1>NAMETS App</h1>
      <p>Technology for Creative Islamic Life.</p>
      {error && <p className="error">{error}</p>}
      <h2>Courses</h2>
      <ul className="cards">
        {courses.slice(0, 6).map((c) => (
          <li key={c.id} className="card">
            <strong>{c.name}</strong>
            <span>{c.description}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
