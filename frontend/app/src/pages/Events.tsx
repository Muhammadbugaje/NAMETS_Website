import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, EventItem } from '../lib/api'
import { useCachedData } from '../lib/cache'

type Tab = 'upcoming' | 'ongoing' | 'past'

export default function Events() {
  const [tab, setTab] = useState<Tab>('upcoming')
  const { data, error: loadError } = useCachedData<EventItem[]>('events', async () => {
    const [up, past] = await Promise.all([api.events('upcoming'), api.events('past')])
    return [...up.results, ...past.results]
  })
  const items = data ?? []
  const error = loadError

  const now = Date.now()
  const filtered = useMemo(() => items.filter((e) => {
    const start = new Date(e.start_datetime).getTime()
    const end = (e as EventItem & { end_datetime?: string }).end_datetime
      ? new Date((e as EventItem & { end_datetime?: string }).end_datetime!).getTime()
      : start + 3 * 3600 * 1000
    if (tab === 'upcoming') return start > now
    if (tab === 'ongoing') return start <= now && end >= now
    return end < now
  }), [items, tab, now])

  return (
    <div className="events-page">
      <div className="events-hero">
        <div className="hero-glow" aria-hidden="true"></div>
        <div className="hero-content">
          <span className="hero-badge">Our Programs</span>
          <h1>📅 Events</h1>
          <p>Discover upcoming events, join ongoing programs, and revisit past activities.</p>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-tabs">
          {(['upcoming', 'ongoing', 'past'] as Tab[]).map((t) => (
            <button key={t} className={`filter-tab ${tab === t ? 'active' : ''}`}
                    onClick={() => setTab(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <span className="result-count">{filtered.length} event{filtered.length === 1 ? '' : 's'}</span>
      </div>

      {error && <p className="text-danger">{error}</p>}

      <div className="event-grid">
        {filtered.map((e) => (
          <div key={e.id} className="event-card">
            <div className="card-image">
              <div className="no-image-placeholder">📅</div>
            </div>
            <div className="card-body">
              <div className="meta-top">
                <span className="date-badge">{new Date(e.start_datetime).toLocaleDateString(undefined, { month: 'short', day: '2-digit' })}</span>
              </div>
              <div className="title"><Link to={`/events/${e.slug}`}>{e.title}</Link></div>
              <div className="meta">
                <span><i className="far fa-clock"></i> {new Date(e.start_datetime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                <span><i className="fas fa-map-marker-alt"></i> {e.location || 'TBA'}</span>
              </div>
              <div className="footer">
                <Link to={`/events/${e.slug}`} className="btn-detail">Details <i className="fas fa-arrow-right"></i></Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
