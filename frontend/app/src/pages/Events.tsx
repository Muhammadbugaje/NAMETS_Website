import { useEffect, useState } from 'react'
import { api, EventItem } from '../lib/api'

export default function Events() {
  const [items, setItems] = useState<EventItem[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    api.events().then((p) => setItems(p.results)).catch((e) => setError(String(e)))
  }, [])
  return (
    <>
      <div className="section-heading reveal"><h2>Events</h2><div className="section-heading-line"></div></div>
      {error && <p className="text-danger">{error}</p>}
      <div className="card-grid-2">
        {items.map((e) => (
          <div key={e.id} className="glass-card hover-lift card-reveal-s">
            <div className="card-body">
              <span className="card-meta">{new Date(e.start_datetime).toLocaleDateString()}</span>
              <h3 className="card-title"><a href={`/events/${e.slug}/`}>{e.title}</a></h3>
              <p className="card-desc"><i className="fas fa-location-dot"></i> {e.location}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
