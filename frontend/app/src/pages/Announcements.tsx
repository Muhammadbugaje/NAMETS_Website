import { useEffect, useState } from 'react'
import { Announcement, api } from '../lib/api'

export default function Announcements() {
  const [items, setItems] = useState<Announcement[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    api.announcements().then((p) => setItems(p.results)).catch((e) => setError(String(e)))
  }, [])
  return (
    <section>
      <h1>Announcements</h1>
      {error && <p className="error">{error}</p>}
      <ul className="cards">
        {items.map((a) => (
          <li key={a.id} className="card"><strong>{a.title}</strong></li>
        ))}
      </ul>
    </section>
  )
}
