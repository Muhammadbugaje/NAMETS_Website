import { Link, useLocation, useParams } from 'react-router-dom'
import { apiEvent, EventDetail as Detail } from '../lib/api'
import { useCachedData } from '../lib/cache'
import PageLoading from '../components/PageSkeleton'
import ShareButton from '../components/ShareButton'
import '../styles/EventDetail.css'

export default function EventDetail() {
  const { slug } = useParams()
  const location = useLocation()
  const fromTab = ((location.state as { fromTab?: string } | null)?.fromTab)
    || (() => { try { return sessionStorage.getItem('namets.eventsTab') } catch { return null } })()
    || 'upcoming'
  const backTo = `/events?tab=${fromTab}`
  const { data: e, error } = useCachedData<Detail>(`event-${slug}`, () => apiEvent(String(slug)))

  if (error) return <p className="text-danger">{error}</p>
  if (!e) return <PageLoading label="Loading this event…" />

  const overlay = e.hero_layout === 'overlay' && e.image
  const nowMs = Date.now()
  const startMs = new Date(e.start_datetime).getTime()
  const endMs = e.end_datetime ? new Date(e.end_datetime).getTime() : startMs
  const status = startMs > nowMs ? 'upcoming' : endMs < nowMs ? 'past' : 'ongoing'
  const statusLabel = status === 'upcoming' ? 'Upcoming' : status === 'ongoing' ? 'Ongoing' : 'Past'
  const fmtDay = new Date(e.start_datetime).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const fmtTime = (d: string) => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const meta = (
    <div className="meta">
      <span><i className="far fa-calendar-alt"></i> {new Date(e.start_datetime).toLocaleString()}</span>
      <span><i className="fas fa-map-marker-alt"></i> {e.location}</span>
    </div>
  )
  return (
    <div className="event-detail-page detail-page detail-enter">
      {overlay ? (<>
        <section className="detail-hero overlay detail-stagger">
          <img src={e.image} alt={e.title} className="hero-image" />
          <div className="hero-overlay"></div>
          <div className="hero-content">
            <span className={`status-badge ${status}`}>{statusLabel}</span>
            <h1>{e.title}</h1>
            <div className="meta">
              <span><i className="far fa-calendar-alt"></i> {fmtDay}</span>
              <span><i className="far fa-clock"></i> {fmtTime(e.start_datetime)}{e.end_datetime ? ` – ${fmtTime(e.end_datetime)}` : ''}</span>
              <span><i className="fas fa-map-marker-alt"></i> {e.location || 'TBA'}</span>
              {e.category && <span><i className="fas fa-tag"></i> {e.category}</span>}
            </div>
            <div className="hero-actions-row">
              {status === 'upcoming' && (
                <a href={`/events/calendar/${e.slug}/`} className="hero-outline-btn">
                  <i className="fas fa-calendar-plus"></i> Add to Calendar
                </a>
              )}
              <ShareButton title={e.title} text={`NAMETS event: ${e.title}`} />
            </div>
          </div>
        </section>
        <article className="glass-card card-reveal detail-body">
          <div className="card-body">
            <div className="content-text" dangerouslySetInnerHTML={{ __html: e.description }} />
          </div>
        </article>
      </>) : (<>
        <div className="page-header detail-hero-head">
          {e.category && <span className="badge">{e.category}</span>}
          <h1 className="page-title">{e.title}</h1>
          <div className="title-underline"></div>
        </div>
        <article className="glass-card card-reveal detail-body">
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
      <div className="detail-actions detail-stagger">
        <Link to={backTo} className="btn btn-secondary">← Back to Events</Link>
        <ShareButton title={e.title} text={`NAMETS event: ${e.title}`} />
      </div>
    </div>
  )
}
