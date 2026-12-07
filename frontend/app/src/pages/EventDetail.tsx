import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { apiEvent, EventDetail as Detail } from '../lib/api'
import ShareButton from '../components/ShareButton'

export default function EventDetail() {
  const { slug } = useParams()
  const location = useLocation()
  const fromTab = ((location.state as { fromTab?: string } | null)?.fromTab)
    || (() => { try { return sessionStorage.getItem('namets.eventsTab') } catch { return null } })()
    || 'upcoming'
  const backTo = `/events?tab=${fromTab}`
  const [e, setE] = useState<Detail | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (slug) apiEvent(slug).then(setE).catch((err) => setError(String(err)))
  }, [slug])

  if (error) return <p className="text-danger">{error}</p>
  if (!e) return <p>Loading…</p>

  const overlay = e.hero_layout === 'overlay' && e.image
  const meta = (
    <div className="meta">
      <span><i className="far fa-calendar-alt"></i> {new Date(e.start_datetime).toLocaleString()}</span>
      <span><i className="fas fa-map-marker-alt"></i> {e.location}</span>
    </div>
  )
  return (
    <div className="event-detail-page">
      {overlay ? (<>
        <section className="event-hero-split">
          <div className="event-hero-media">
            <img src={e.image} alt={e.title} />
          </div>
          <div className="event-hero-panel">
            {e.category && <span className="badge">{e.category}</span>}
            <h1 className="page-title">{e.title}</h1>
            {meta}
            <div className="event-hero-actions">
              <Link to={backTo} className="btn btn-secondary btn-sm">← All Events</Link>
              <ShareButton title={e.title} text={`NAMETS event: ${e.title}`} />
            </div>
          </div>
        </section>
        <article className="glass-card card-reveal">
          <div className="card-body">
            <div className="content-text" dangerouslySetInnerHTML={{ __html: e.description }} />
          </div>
        </article>
      </>) : (<>
        <div className="page-header">
          {e.category && <span className="badge">{e.category}</span>}
          <h1 className="page-title">{e.title}</h1>
          <div className="title-underline"></div>
        </div>
        <article className="glass-card card-reveal">
          <div className="card-body event-detail-split">
            {e.image && (
              <div className="event-detail-media">
                <img src={e.image} alt={e.title} className="content-image" />
              </div>
            )}
            <div className="event-detail-body">
              {meta}
              <div className="content-text" dangerouslySetInnerHTML={{ __html: e.description }} />
            </div>
          </div>
        </article>
      </>)}
      <div className="detail-actions">
        <Link to={backTo} className="btn btn-secondary">← Back to Events</Link>
        <ShareButton title={e.title} text={`NAMETS event: ${e.title}`} />
      </div>
    </div>
  )
}
