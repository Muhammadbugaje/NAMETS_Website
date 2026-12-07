import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnnouncementDetail as Detail, apiAnnouncement } from '../lib/api'
import ShareButton from '../components/ShareButton'

const CATEGORIES: Record<string, string> = {
  general: 'General', ramadan: 'Ramadan', taaleem: 'Ta\u2019aleem', sale: 'Lapcoat / Sales',
}

export default function AnnouncementDetail() {
  const { slug } = useParams()
  const [a, setA] = useState<Detail | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (slug) apiAnnouncement(slug).then(setA).catch((e) => setError(String(e)))
  }, [slug])

  if (error) return <p className="text-danger">{error}</p>
  if (!a) return <p>Loading…</p>

  return (
    <div className="announcement-detail-page">
      <div className="page-header">
        <span className={`badge badge-${a.category}`}>{CATEGORIES[a.category] || a.category}</span>
        <h1 className="page-title">{a.title}</h1>
        <div className="title-underline"></div>
        <p className="publish-date">{String(a.publish_at).slice(0, 10)}</p>
      </div>

      <article className="glass-card announcement-content card-reveal editorial-flow">
        {a.image && (
          <div className="content-image-wrapper editorial-media">
            <img src={a.image} alt={a.title} className="content-image" />
          </div>
        )}
        <div className="content-text" dangerouslySetInnerHTML={{ __html: a.content }} />
      </article>

      <div className="detail-actions">
        <Link to="/announcements" className="btn btn-secondary">← Back to Announcements</Link>
        <ShareButton title={a.title} text={`NAMETS announcement: ${a.title}`} />
      </div>

    </div>
  )
}
