import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnnouncementDetail as Detail, apiAnnouncement } from '../lib/api'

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

  const url = encodeURIComponent(window.location.href)
  const title = encodeURIComponent(a.title)
  return (
    <div className="announcement-detail-page">
      <div className="page-header">
        <span className={`badge badge-${a.category}`}>{CATEGORIES[a.category] || a.category}</span>
        <h1 className="page-title">{a.title}</h1>
        <div className="title-underline"></div>
        <p className="publish-date">{String(a.publish_at).slice(0, 10)}</p>
      </div>

      <article className="glass-card announcement-content card-reveal">
        {a.image && (
          <div className="content-image-wrapper">
            <img src={a.image} alt={a.title} className="content-image" />
          </div>
        )}
        <div className="content-text" dangerouslySetInnerHTML={{ __html: a.content }} />
      </article>

      <div className="social-share">
        <a className="share-icon whatsapp" href={`https://wa.me/?text=${title}%20${url}`} target="_blank" rel="noreferrer" aria-label="Share on WhatsApp"><i className="fab fa-whatsapp"></i></a>
        <a className="share-icon twitter" href={`https://twitter.com/intent/tweet?text=${title}&url=${url}`} target="_blank" rel="noreferrer" aria-label="Share on Twitter"><i className="fab fa-twitter"></i></a>
        <a className="share-icon facebook" href={`https://www.facebook.com/sharer/sharer.php?u=${url}`} target="_blank" rel="noreferrer" aria-label="Share on Facebook"><i className="fab fa-facebook-f"></i></a>
        <a className="share-icon linkedin" href={`https://www.linkedin.com/shareArticle?mini=true&url=${url}&title=${title}`} target="_blank" rel="noreferrer" aria-label="Share on LinkedIn"><i className="fab fa-linkedin-in"></i></a>
        <a className="share-icon telegram" href={`https://t.me/share/url?url=${url}&text=${title}`} target="_blank" rel="noreferrer" aria-label="Share on Telegram"><i className="fab fa-telegram-plane"></i></a>
      </div>

      <div className="back-link-wrapper">
        <Link to="/announcements" className="btn btn-secondary">← Back to Announcements</Link>
      </div>
    </div>
  )
}
