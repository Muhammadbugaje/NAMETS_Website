import { Link } from 'react-router-dom'
import { useCachedData } from '../lib/cache'
import { apiIslam, lastSurah } from '../lib/islam'
import './islam-dash.css'

/**
 * Dashboard doorway into the Islam Center. Shows the reader's saved place and
 * today's hadith reference rather than repeating the whole hub — the dashboard
 * stays a summary, the Center stays the place you study.
 */
export default function IslamQuick() {
  const surah = lastSurah()
  const { data: daily } = useCachedData('islam:daily', apiIslam.dailyHadith)

  return (
    <section className="di" aria-labelledby="di-title">
      <div className="di-head">
        <div>
          <span className="di-eyebrow">NAMETS · Islam Center</span>
          <h2 id="di-title">Continue your study</h2>
          <p>Your place is saved on this device; lessons and certificates are tied to your account.</p>
        </div>
        <Link to="/islam" className="di-all">Open the Center <span aria-hidden="true">→</span></Link>
      </div>

      <div className="di-grid">
        <Link to={`/islam/quran/${surah}`} className="di-card">
          <span className="di-icon" aria-hidden="true">۩</span>
          <span className="di-label">The Quran</span>
          <strong>{surah === 1 ? 'Start from Al-Fatihah' : `Continue at Surah ${surah}`}</strong>
          <span className="di-meta">Arabic, translation and tafsir</span>
        </Link>

        <Link to={daily ? `/islam/hadith/${daily.collection}/${daily.number}` : '/islam/hadith'} className="di-card">
          <span className="di-icon" aria-hidden="true">۞</span>
          <span className="di-label">Hadith of the day</span>
          <strong>{daily ? `${daily.collection_name} · ${daily.number}` : 'Nine graded collections'}</strong>
          <span className="di-meta">{daily?.grade || 'Sahih and hasan reports, cited'}</span>
        </Link>

        <Link to="/islam/learn" className="di-card">
          <span className="di-icon" aria-hidden="true">✦</span>
          <span className="di-label">Learning path</span>
          <strong>Foundations of Islam</strong>
          <span className="di-meta">Lessons, streaks and certificates</span>
        </Link>
      </div>
    </section>
  )
}
