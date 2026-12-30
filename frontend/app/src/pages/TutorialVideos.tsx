import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { TutorialVideoCard, VideoFrame, VideoMeta, VideoModal, useTutorialVideos, videoDownloadLabel } from '../components/VideoKit'
import { apiIslam, type IslamVideoItem } from '../lib/islam'
import './tutorialVideos.css'

export default function TutorialVideos() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [playing, setPlaying] = useState<IslamVideoItem | null>(null)
  const { loading, error, videos, categories } = useTutorialVideos(query.trim(), category)

  const featured = useMemo(() => videos.filter((v) => v.is_featured).slice(0, 2), [videos])
  return (
    <>
      <PageHero
        badge="Student Guide · Tutorial Videos"
        title="Tutorial Videos"
        subtitle="Short screen recordings that walk through NAMETS step by step — account setup, the dashboard, CBT, Islam Center and more."
      />
      <section className="tut-videos tv-page" aria-label="Tutorial videos library">
        <div className="tv-toolbar glass-card">
          <div className="tv-search">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tutorials, labels or categories…"
              aria-label="Search tutorial videos"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search">×</button>
            )}
          </div>
          <label className="tv-filter">
            <span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
              <option value="">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>

        {!loading && !error && featured.length > 0 && !query && !category && (
          <div className="tv-featured">
            <h2 className="tv-section-title">Start here</h2>
            <div className="vk-grid">
              {featured.map((v) => <TutorialVideoCard key={v.id} video={v} onPlay={setPlaying} />)}
            </div>
          </div>
        )}

        <div className="tv-head-row">
          <h2 className="tv-section-title">{query || category ? 'Matching tutorials' : 'All tutorial videos'}</h2>
          <span className="tv-count">{loading ? 'Loading…' : `${videos.length} video${videos.length === 1 ? '' : 's'}`}</span>
        </div>

        {loading ? (
          <div className="vk-grid" aria-hidden="true">
            {[0, 1, 2].map((i) => <div key={i} className="tv-skeleton glass-card" />)}
          </div>
        ) : error ? (
          <div className="tv-empty glass-card"><strong>Could not load videos</strong><p>{error}</p></div>
        ) : videos.length === 0 ? (
          <div className="tv-empty glass-card">
            <strong>No tutorial videos found</strong>
            <p>{query || category ? 'Try a different search or category.' : 'Tutorial videos will appear here as soon as the team publishes them.'}</p>
          </div>
        ) : (
          <div className="vk-grid">
            {videos.map((v) => <TutorialVideoCard key={v.id} video={v} onPlay={setPlaying} />)}
          </div>
        )}

        <div className="tv-foot glass-card">
          <p>Prefer reading? The written walkthrough covers the same steps in order.</p>
          <Link to="/guide" className="btn btn-secondary btn-sm">← Back to Student Guide</Link>
        </div>
      </section>
      <VideoModal video={playing} onClose={() => setPlaying(null)} />
    </>
  )
}

export function TutorialVideoDetail() {
  const { slug = '' } = useParams()
  const [video, setVideo] = useState<IslamVideoItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    setLoading(true); setError('')
    apiIslam.video(slug)
      .then((d) => { if (alive) { setVideo(d.video); setLoading(false) } })
      .catch(() => { if (alive) { setError('This video could not be found or is no longer published.'); setLoading(false) } })
    return () => { alive = false }
  }, [slug])
  return (
    <>
      <PageHero
        badge="Tutorial Video"
        title={loading ? 'Loading video…' : video?.title || 'Tutorial video'}
        subtitle={video?.description || 'A short screen recording from the NAMETS Student Guide.'}
      />
      <section className="tv-page tv-detail">
        {loading ? (
          <div className="tv-skeleton tv-skeleton-wide glass-card" />
        ) : error || !video ? (
          <div className="tv-empty glass-card">
            <strong>Video unavailable</strong>
            <p>{error || 'Please try again later.'}</p>
            <Link to="/tutorial-videos" className="btn btn-secondary btn-sm">Browse all tutorial videos</Link>
          </div>
        ) : (
          <article className="tv-detail-card glass-card">
            <VideoFrame video={video} autoPlay={false} />
            <div className="tv-detail-body">
              <VideoMeta video={video} />
              <h2>{video.title}</h2>
              {video.description && <p>{video.description}</p>}
              {video.labels?.length > 0 && (
                <div className="tv-detail-labels">
                  {video.labels.map((l) => <span key={l}>{l}</span>)}
                </div>
              )}
              <div className="tv-detail-actions">
                <a className="vk-btn primary" href={video.download_url || video.url} target="_blank" rel="noopener noreferrer"
                   download={video.provider === 'drive' || video.provider === 'cloudinary' ? '' : undefined}>
                  {videoDownloadLabel(video)}
                </a>
                <a className="vk-btn ghost" href={video.url} target="_blank" rel="noopener noreferrer">Open original</a>
                {video.unit && (
                  <Link className="vk-btn ghost" to={`/islam/lesson/${encodeURIComponent(video.unit.module_slug)}/${encodeURIComponent(video.unit.slug)}`}>
                    Go to lesson
                  </Link>
                )}
              </div>
            </div>
          </article>
        )}
        <div className="tv-foot glass-card">
          <Link to="/tutorial-videos" className="btn btn-secondary btn-sm">← All tutorial videos</Link>
          <Link to="/guide" className="btn btn-ghost btn-sm">Student Guide</Link>
        </div>
      </section>
    </>
  )
}
