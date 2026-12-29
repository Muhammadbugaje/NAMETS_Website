import { Link, useParams } from 'react-router-dom'
import { AnnouncementDetail as Detail, apiAnnouncement } from '../lib/api'
import { useCachedData } from '../lib/cache'
import PageLoading from '../components/PageSkeleton'
import ShareButton from '../components/ShareButton'

const CATEGORIES: Record<string, string> = {
  general: 'General', ramadan: 'Ramadan', taaleem: 'Ta\u2019aleem', sale: 'Lapcoat / Sales',
}

export default function AnnouncementDetail() {
  const { slug } = useParams()
  const { data: a, error } = useCachedData<Detail>(`announcement-${slug}`, () => apiAnnouncement(String(slug)))

  if (error) return <p className="text-danger">{error}</p>
  if (!a) return <PageLoading label="Loading this announcement…" />

  return (
    <div className="announcement-detail-page detail-page detail-enter">
      <div className="page-header detail-hero-head">
        <span className={`badge badge-${a.category}`}>{CATEGORIES[a.category] || a.category}</span>
        <h1 className="page-title">{a.title}</h1>
        <div className="title-underline"></div>
        <p className="publish-date">{String(a.publish_at).slice(0, 10)}</p>
      </div>

      <article className="glass-card announcement-content card-reveal editorial-flow detail-body">
        {a.image && (
          <div className="content-image-wrapper editorial-media">
            <img src={a.image} alt={a.title} className="content-image" />
          </div>
        )}
        <div className="content-text" dangerouslySetInnerHTML={{ __html: a.content }} />
      </article>

      <div className="detail-actions detail-stagger">
        <Link to="/announcements" className="btn btn-secondary">← Back to Announcements</Link>
        <ShareButton title={a.title} text={`NAMETS announcement: ${a.title}`} />
      </div>

    </div>
  )
}
