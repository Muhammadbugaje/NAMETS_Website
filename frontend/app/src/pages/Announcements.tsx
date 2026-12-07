import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Announcement, api, apiAnnouncement } from '../lib/api'
import { useCachedData, prefetchDetail } from '../lib/cache'
import { CardSkeletonGrid } from '../components/PageSkeleton'

const CATEGORIES: Record<string, string> = {
  general: 'General', ramadan: 'Ramadan', taaleem: 'Ta\u2019aleem', sale: 'Lapcoat / Sales',
}

export default function Announcements() {
  const { data, error: loadError, loading } = useCachedData<Announcement[]>(
    'announcements', async () => (await api.announcements()).results)
  const items = data ?? []
  const error = loadError
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')

  const filtered = useMemo(() => items.filter((a) =>
    (!q || a.title.toLowerCase().includes(q.toLowerCase())) &&
    (!category || a.category === category)
  ), [items, q, category])

  return (
    <>
      <section className="page-her card-reveal" data-bg="dark" style={{ backgroundColor: '#0F3D2E' }}>
        <div className="page-her-deco page-her-deco-1" aria-hidden="true"></div>
        <div className="page-her-deco page-her-deco-2" aria-hidden="true"></div>
        <span className="page-her-badge">Stay Informed</span>
        <h1 className="page-her-title">Announcements</h1>
        <p className="page-her-subtitle">Latest news, updates, and important notices from NAMETS.</p>
        <div className="page-her-divider"></div>
      </section>

      <div className="filter-bar">
        <input type="text" className="search-input" placeholder="Search announcements..."
               value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          {Object.entries(CATEGORIES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {(q || category) && (
          <button className="btn-clear" onClick={() => { setQ(''); setCategory('') }}>
            <i className="fas fa-times"></i> Clear
          </button>
        )}
        <span className="result-count">
          {filtered.length} announcement{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {error && <p className="text-danger">{error}</p>}

      {loading ? <CardSkeletonGrid count={6} /> : (<>
      <div className="announcement-grid">
        {filtered.length ? filtered.map((a) => (
          <div key={a.id} className="announcement-card card-reveal">
            {a.image && (
              <Link to={`/announcements/${a.slug}`} aria-label={`Read: ${a.title}`}
                    onMouseEnter={() => prefetchDetail(`announcement-${a.slug}`, () => apiAnnouncement(a.slug))}
                    onFocus={() => prefetchDetail(`announcement-${a.slug}`, () => apiAnnouncement(a.slug))}
                    onTouchStart={() => prefetchDetail(`announcement-${a.slug}`, () => apiAnnouncement(a.slug))}>
                <img className="announcement-thumb" src={a.image} alt={a.title} loading="lazy"
                     onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
              </Link>
            )}
            <div className="card-content">
              <div>
                <div className="card-header">
                  <span className={`badge badge-${a.category || 'general'}`}>
                    {CATEGORIES[a.category || 'general']}
                  </span>
                </div>
                <h3 className="card-title">
                  <Link to={`/announcements/${a.slug}`}>{a.title}</Link>
                </h3>
                <p className="card-desc">{(a.content || '').replace(/<[^>]+>/g, ' ').slice(0, 220)}</p>
              </div>
              <div className="card-footer">
                <span className="date"><i className="far fa-calendar-alt"></i> {a.publish_at?.slice(0, 10) || ''}</span>
                <div className="actions">
                  <Link to={`/announcements/${a.slug}`} className="btn-read-more">
                    Read More <i className="fas fa-arrow-right"></i>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )) : (
          <div className="empty-state card-reveal">
            <span className="empty-state-icon">📢</span>
            <h3>No announcements found</h3>
            <p>{q || category ? 'Try adjusting your search or filters.' : 'Announcements will appear here once they are published. Check back soon!'}</p>
          </div>
        )}
      </div>
      </>)}
    </>
  )
}
