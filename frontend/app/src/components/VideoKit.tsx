import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { apiIslam, type IslamVideoItem } from '../lib/islam'
import './videoKit.css'

/** Fetch published tutorial videos with optional search/category filter. */
export function useTutorialVideos(q = '', category = '') {
  const [state, setState] = useState<{ loading: boolean; error: string; videos: IslamVideoItem[]; categories: string[] }>({
    loading: true, error: '', videos: [], categories: [],
  })
  useEffect(() => {
    let alive = true
    setState((s) => ({ ...s, loading: true, error: '' }))
    const t = window.setTimeout(() => {
      apiIslam.videos('tutorial', q, category)
        .then((d) => {
          if (!alive) return
          setState({ loading: false, error: '', videos: d.results || [], categories: d.categories || [] })
        })
        .catch(() => {
          if (!alive) return
          setState((s) => ({ ...s, loading: false, error: 'Tutorial videos could not load right now. Please try again shortly.' }))
        })
    }, q ? 220 : 0)
    return () => { alive = false; window.clearTimeout(t) }
  }, [q, category])
  return state
}

/** Inline player: iframe for YouTube / Google Drive, native <video> for
    Cloudinary / direct files, and an external-open card for Telegram/WhatsApp. */
export function VideoFrame({ video, autoPlay = true, className = '' }: {
  video: IslamVideoItem
  autoPlay?: boolean
  className?: string
}) {
  const embed = video.embed_url || ''
  if ((video.provider === 'youtube' || video.provider === 'drive') && embed) {
    return (
      <div className={`vk-frame ${className}`}>
        <iframe
          src={embed + (autoPlay && video.provider === 'youtube' ? '&autoplay=1' : '')}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    )
  }
  if ((video.provider === 'cloudinary' || video.provider === 'direct') && embed) {
    return (
      <div className={`vk-frame ${className}`}>
        <video
          controls
          playsInline
          preload="metadata"
          poster={video.thumbnail_url || undefined}
          src={video.url}
        />
      </div>
    )
  }
  return (
    <a className={`vk-frame vk-frame-external ${className}`} href={video.url} target="_blank" rel="noopener noreferrer">
      <img src={video.thumbnail_url} alt="" />
      <span className="vk-ext-badge">Open in {video.provider_label} ↗</span>
    </a>
  )
}

export function videoDownloadLabel(v: IslamVideoItem) {
  if (v.provider === 'youtube') return 'Open on YouTube'
  if (v.provider === 'telegram' || v.provider === 'whatsapp') return `Open in ${v.provider_label}`
  if (v.provider === 'drive') return 'Download from Drive'
  return 'Download video'
}

export function VideoMeta({ video }: { video: IslamVideoItem }) {
  return (
    <div className="vk-meta">
      <span className="vk-pill vk-pill-provider">{video.provider_label}</span>
      {video.category && <span className="vk-pill">{video.category}</span>}
      {video.duration_label && <span className="vk-pill vk-pill-dur">{video.duration_label}</span>}
      {(video.labels || []).slice(0, 3).map((l) => <span key={l} className="vk-pill vk-pill-label">{l}</span>)}
    </div>
  )
}

/** Lightweight clickable card used on the Guide section and the video hub. */
export function TutorialVideoCard({ video, onPlay }: { video: IslamVideoItem; onPlay: (v: IslamVideoItem) => void }) {
  return (
    <article className={`vk-card${video.is_featured ? ' is-featured' : ''}`}>
      <button type="button" className="vk-card-thumb" onClick={() => onPlay(video)} aria-label={`Play ${video.title}`}>
        <img src={video.thumbnail_url} alt="" loading="lazy" />
        <span className="vk-card-play" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
        </span>
        {video.duration_label && <span className="vk-card-dur">{video.duration_label}</span>}
      </button>
      <div className="vk-card-body">
        <VideoMeta video={video} />
        <h3>{video.title}</h3>
        {video.description && <p>{video.description}</p>}
        <div className="vk-card-actions">
          <button type="button" className="vk-btn primary" onClick={() => onPlay(video)}>Watch here</button>
          <Link className="vk-btn ghost" to={`/tutorial-videos/${encodeURIComponent(video.slug)}`}>Details</Link>
          <a className="vk-icon-link" href={video.download_url || video.url} target="_blank" rel="noopener noreferrer" download={video.provider === 'drive' || video.provider === 'cloudinary' ? '' : undefined} title={videoDownloadLabel(video)} aria-label={videoDownloadLabel(video)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" /></svg>
          </a>
        </div>
      </div>
    </article>
  )
}

/** Accessible inline-watch modal. */
export function VideoModal({ video, onClose }: { video: IslamVideoItem | null; onClose: () => void }) {
  useEffect(() => {
    if (!video) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [video, onClose])
  if (!video) return null
  return createPortal(
    <AnimatePresence>
      <motion.div
        className="vk-modal-scrim"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="vk-modal"
          role="dialog" aria-modal="true" aria-label={video.title}
          initial={{ opacity: 0, y: 22, scale: .97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: .97 }}
          transition={{ duration: .22 }}
          onClick={(e) => e.stopPropagation()}
        >
          <header className="vk-modal-head">
            <div>
              <VideoMeta video={video} />
              <h3>{video.title}</h3>
            </div>
            <button type="button" className="vk-modal-close" onClick={onClose} aria-label="Close video">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          </header>
          <VideoFrame video={video} autoPlay />
          {video.description && <p className="vk-modal-desc">{video.description}</p>}
          <footer className="vk-modal-foot">
            <a className="vk-btn ghost" href={video.url} target="_blank" rel="noopener noreferrer">Open original</a>
            <a className="vk-btn primary" href={video.download_url || video.url} target="_blank" rel="noopener noreferrer"
               download={video.provider === 'drive' || video.provider === 'cloudinary' ? '' : undefined}>
              {videoDownloadLabel(video)}
            </a>
          </footer>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  )
}
