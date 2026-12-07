import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiEvent, EventDetail as Detail } from '../lib/api'
import ShareButton from '../components/ShareButton'

export default function EventDetail() {
  const { slug } = useParams()
  const [e, setE] = useState<Detail | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (slug) apiEvent(slug).then(setE).catch((err) => setError(String(err)))
  }, [slug])

  if (error) return <p className="text-danger">{error}</p>
  if (!e) return <p>Loading…</p>

  return (
    <div className="event-detail-page">
      <div className="page-header">
        {e.category && <span className="badge">{e.category}</span>}
        <h1 className="page-title">{e.title}</h1>
        <div className="title-underline"></div>
      </div>
      <article className="glass-card card-reveal">
        {e.image && <img src={e.image} alt={e.title} className="content-image" />}
        <div className="card-body">
          <div className="meta">
            <span><i className="far fa-calendar-alt"></i> {new Date(e.start_datetime).toLocaleString()}</span>
            <span><i className="fas fa-map-marker-alt"></i> {e.location}</span>
          </div>
          <div className="content-text" dangerouslySetInnerHTML={{ __html: e.description }} />
        </div>
      </article>
      <div className="detail-actions">
        <Link to="/events" className="btn btn-secondary">← Back to Events</Link>
        <ShareButton title={e.title} text={`NAMETS event: ${e.title}`} />
      </div>
    </div>
  )
}
