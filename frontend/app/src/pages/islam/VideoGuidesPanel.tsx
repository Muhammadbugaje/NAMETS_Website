import Icon from './Icon'
import type { VideoGuide } from './videoGuides'

/**
 * Curated video companions rendered inside Islam Center paths and lessons.
 * Opens in a new tab; the lesson text stays the primary source.
 */
export default function VideoGuidesPanel({ guides, kicker = 'Visual guides', title, subtitle }: {
  guides: VideoGuide[]
  kicker?: string
  title?: string
  subtitle?: string
}) {
  if (!guides.length) return null
  return (
    <section className="video-guides" aria-label="Curated video guides">
      <div className="video-guides-head">
        <span className="video-guides-kicker"><Icon name="play" size={12} /> {kicker}</span>
        <h3>{title || 'Watch & learn step by step'}</h3>
      </div>
      <p className="video-guides-sub">
        {subtitle || 'Curated video guides from trusted teachers and institutions to support your reading. They open in a new tab on YouTube — use them alongside the lesson, not instead of it.'}
      </p>
      <div className="video-guides-grid">
        {guides.map((g) => (
          <a key={g.id} className="video-guide-card" href={g.url} target="_blank" rel="noopener noreferrer">
            <div className="video-guide-top">
              <span className="video-guide-play" aria-hidden="true"><Icon name="play" size={13} /></span>
              <span className="video-guide-src">{g.source}</span>
            </div>
            <strong>{g.title}</strong>
            <span className="video-guide-desc">{g.description}</span>
            <em>Open video guide <Icon name="external" size={12} /></em>
          </a>
        ))}
      </div>
    </section>
  )
}
