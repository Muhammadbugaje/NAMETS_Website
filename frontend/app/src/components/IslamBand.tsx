import { Link } from 'react-router-dom'
import { useCachedData } from '../lib/cache'
import { apiIslam } from '../lib/islam'
import './islam-band.css'

function count(n: number | undefined) {
  return typeof n === 'number' ? n.toLocaleString('en-US') : '—'
}

/**
 * Site-wide doorway into the Islam Center. Deliberately small and static —
 * one request for counts, no imagery — so it costs almost nothing on a slow
 * connection. The heavy centre is code-split behind /islam.
 */
export default function IslamBand() {
  const { data } = useCachedData('islam:stats', apiIslam.stats)

  return (
    <section className="ib" aria-labelledby="ib-title">
      <div className="ib-pattern" aria-hidden="true" />
      <div className="ib-inner">
        <div className="ib-copy">
          <span className="ib-eyebrow">NAMETS · Islam Center</span>
          <h2 id="ib-title" className="ib-title">Knowledge, with its source</h2>
          <p className="ib-lede">
            The Quran in full, nine hadith collections with their grades, duas, and
            structured lessons — every claim traceable to a named source, every
            certificate earned.
          </p>
          <div className="ib-actions">
            <Link to="/islam" className="ib-cta">Enter the Center <span aria-hidden="true">→</span></Link>
            <Link to="/islam/sources" className="ib-link">Sources &amp; credits</Link>
          </div>
        </div>

        <div className="ib-tiles">
          <Link to="/islam/quran" className="ib-tile">
            <span className="ib-tile-label">The Quran</span>
            <strong>{count(data?.surahs)} surahs</strong>
            <span className="ib-tile-meta">{count(data?.ayahs)} ayahs · Arabic + translation</span>
          </Link>
          <Link to="/islam/hadith" className="ib-tile">
            <span className="ib-tile-label">Hadith</span>
            <strong>{count(data?.hadith)} reports</strong>
            <span className="ib-tile-meta">Across {data?.collections ?? 9} collections, graded</span>
          </Link>
          <Link to="/islam/learn" className="ib-tile">
            <span className="ib-tile-label">Learn</span>
            <strong>{data?.paths ?? 1} learning {(data?.paths ?? 1) === 1 ? 'path' : 'paths'}</strong>
            <span className="ib-tile-meta">Lessons, streaks and certificates</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
