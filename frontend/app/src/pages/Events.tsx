import { useEffect, useState } from 'react'
import { api, EventItem } from '../lib/api'

export default function Events() {
  const [items, setItems] = useState<EventItem[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    api.events().then((p) => setItems(p.results)).catch((e) => setError(String(e)))
  }, [])
  return (
    <section>
      <h1>Events</h1>
      {error && <p className="error">{error}</p>}
      <ul className="cards">
        {items.map((e) => (
          <li key={e.id} className="card">
            <strong>{e.title}</strong>
            <span>{new Date(e.start_datetime).toLocaleString()} · {e.location}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
