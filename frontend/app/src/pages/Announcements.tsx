import { useEffect, useState } from 'react'
import { Announcement, api } from '../lib/api'

export default function Announcements() {
  const [items, setItems] = useState<Announcement[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    api.announcements().then((p) => setItems(p.results)).catch((e) => setError(String(e)))
  }, [])
  return (
    <>
      <div className="section-heading reveal"><h2>Announcements</h2><div className="section-heading-line"></div></div>
      {error && <p className="text-danger">{error}</p>}
      <div className="card-grid-1">
        {items.map((a) => (
          <div key={a.id} className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <h3 className="card-title"><a href={`/communications/announcements/${a.slug}/`}>{a.title}</a></h3>
              <p className="card-desc">{(a.content || '').replace(/<[^>]+>/g, ' ').slice(0, 200)}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
