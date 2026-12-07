import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, apiEvent, apiPinEvent, EventItem } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCachedData, prefetchDetail } from '../lib/cache'
import { CardSkeletonGrid } from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'

type Tab = 'upcoming' | 'ongoing' | 'past'
const TABS: Tab[] = ['upcoming', 'ongoing', 'past']

function eventTab(e: EventItem, now: number): Tab {
  if (e.status === 'upcoming' || e.status === 'ongoing' || e.status === 'past') return e.status
  const start = new Date(e.start_datetime).getTime()
  const end = e.end_datetime ? new Date(e.end_datetime).getTime() : start + 3 * 3600 * 1000
  if (start > now) return 'upcoming'
  if (end >= now) return 'ongoing'
  return 'past'
}

const EMPTY_COPY: Record<Tab, { title: string; message: string }> = {
  upcoming: {
    title: 'No upcoming events right now',
    message: 'New programs are added regularly — check the Ongoing tab, or pin an event from here when the next one is announced.',
  },
  ongoing: {
    title: 'Nothing ongoing at the moment',
    message: 'There are no events happening right now. Upcoming events will appear here as soon as they start.',
  },
  past: {
    title: 'No past events to show yet',
    message: 'Completed events will be archived here so you can revisit what NAMETS has done.',
  },
}

function isTab(v: string | null): v is Tab {
  return v === 'upcoming' || v === 'ongoing' || v === 'past'
}

export default function Events() {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramTab = searchParams.get('tab')
  const [tabState, setTabState] = useState<Tab>(() => (isTab(paramTab) ? paramTab : 'upcoming'))
  // Keep the URL in sync so Back from a detail page returns to this tab.
  const tab = isTab(paramTab) ? paramTab : tabState
  const setTab = (next: Tab) => {
    setTabState(next)
    setSearchParams({ tab: next }, { replace: true })
    try { sessionStorage.setItem('namets.eventsTab', next) } catch { /* noop */ }
  }
  const [now] = useState(() => Date.now())
  const { user } = useAuth()
  const [pinMsg, setPinMsg] = useState('')
  const { data, error } = useCachedData<EventItem[]>('events', async () => {
    const [up, past] = await Promise.all([api.events('upcoming'), api.events('past')])
    return [...up.results, ...past.results]
  })
  const items = data ?? []

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { upcoming: 0, ongoing: 0, past: 0 }
    items.forEach((e) => { c[eventTab(e, now)] += 1 })
    return c
  }, [items, now])

  const filtered = useMemo(
    () => items.filter((e) => eventTab(e, now) === tab),
    [items, tab, now],
  )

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
        <div className="filter-tabs" role="tablist" aria-label="Filter events">
          {TABS.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t}
                    className={`filter-tab ${tab === t ? 'active' : ''}`}
                    onClick={() => setTab(t)}>
              {t[0].toUpperCase() + t.slice(1)}
              {tab !== t && counts[t] > 0 && (
                <span className="tab-count" aria-label={`${counts[t]} events`}>{counts[t]}</span>
              )}
            </button>
          ))}
        </div>
        <span className="result-count">{filtered.length} event{filtered.length === 1 ? '' : 's'}</span>
      </div>

      {error && <p className="text-danger">{error}</p>}
      {pinMsg && <p className="subscription-note">{pinMsg}</p>}

      {!data ? <CardSkeletonGrid count={6} /> : !filtered.length ? (
        <EmptyState
          icon="📅"
          title={EMPTY_COPY[tab].title}
          message={EMPTY_COPY[tab].message}
        />
      ) : (
        <div className="event-grid">
          {filtered.map((e) => (
            <div key={e.id} className={`event-card${e.hero_layout === 'overlay' && e.image ? ' event-card-overlay' : ''}`}>
              <Link to={`/events/${e.slug}`} state={{ fromTab: tab }} className="card-image" aria-label={`View ${e.title}`}
                    onMouseEnter={() => prefetchDetail(`event-${e.slug}`, () => apiEvent(e.slug))}
                    onFocus={() => prefetchDetail(`event-${e.slug}`, () => apiEvent(e.slug))}
                    onTouchStart={() => prefetchDetail(`event-${e.slug}`, () => apiEvent(e.slug))}>
                {e.image
                  ? <img src={e.image} alt={e.title} loading="lazy"
                         onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
                  : <div className="no-image-placeholder">📅</div>}
              </Link>
              <div className="card-body">
                <div className="meta-top">
                  <span className="date-badge">{new Date(e.start_datetime).toLocaleDateString(undefined, { month: 'short', day: '2-digit' })}</span>
                </div>
                <div className="title"><Link to={`/events/${e.slug}`} state={{ fromTab: tab }}
                    onMouseEnter={() => prefetchDetail(`event-${e.slug}`, () => apiEvent(e.slug))}
                    onFocus={() => prefetchDetail(`event-${e.slug}`, () => apiEvent(e.slug))}>{e.title}</Link></div>
                <div className="meta">
                  <span><i className="far fa-clock"></i> {new Date(e.start_datetime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                  <span><i className="fas fa-map-marker-alt"></i> {e.location || 'TBA'}</span>
                </div>
                <div className="footer">
                  <Link to={`/events/${e.slug}`} state={{ fromTab: tab }} className="btn-detail">Details <i className="fas fa-arrow-right"></i></Link>
                  <button className="btn btn-secondary btn-sm" style={{ marginLeft: 8 }}
                          onClick={async () => {
                            if (!user) { setPinMsg('Sign in to pin events.'); return }
                            const r = await apiPinEvent(e.id)
                            setPinMsg(r.pinned ? 'Pinned to your dashboard.' : 'Unpinned.')
                          }}>📌 Pin</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
