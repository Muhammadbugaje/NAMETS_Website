import { Link } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'

const ACCENTS: Record<string, string> = {
  emerald: '#0f3d2e',
  gold: '#a9853a',
  sand: '#b07a3a',
  sky: '#2f6fa8',
  violet: '#6b4bb2',
  teal: '#0f7f86',
  rose: '#b24a6a',
  amber: '#b9822c',
  coral: '#c2553f',
}

const MODULE_LINKS: Record<string, string> = {
  quran: '/islam/quran',
  hadith: '/islam/hadith',
  duas: '/islam/duas',
  learn: '/islam/learn',
}

function fmt(n: number | undefined) {
  return typeof n === 'number' ? n.toLocaleString() : '—'
}

export default function IslamHub() {
  const stats = useCachedData('islam:stats', apiIslam.stats)
  const modules = useCachedData('islam:modules', apiIslam.modules)
  const daily = useCachedData('islam:daily-hadith', apiIslam.dailyHadith)

  const s = stats.data
  // The API returns `{error: 'empty'}` (HTTP 200) when no daily hadith is
  // seeded; hide the card instead of linking to /hadith/undefined/undefined.
  const d = daily.data
    && !(daily.data as unknown as { error?: string }).error
    && daily.data.collection && daily.data.number
    ? daily.data : null

  return (
    <div className="islam-fade">
      <section className="islam-hero">
        <div className="islam-hero-main">
          <span className="islam-hero-kicker">The single place to learn</span>
          <h2>Begin with the Book, then follow the Prophet ﷺ</h2>
          <p>
            Read the Quran with trusted translations, browse the nine hadith collections
            with their grades, and study the deen through sourced lessons. Your progress,
            streaks and certificates live here too.
          </p>
          <div className="islam-hero-actions">
            <Link to="/islam/quran" className="islam-btn primary">
              <Icon name="book-open" size={17} /> Open the Quran
            </Link>
            <Link to="/islam/learn" className="islam-btn ghost">
              <Icon name="graduation" size={17} /> Learning paths
            </Link>
            <Link to="/islam/hadith" className="islam-btn ghost">
              <Icon name="scroll" size={17} /> Hadith
            </Link>
            <Link to="/islam/miracles" className="islam-btn ghost">
              <Icon name="sparkle" size={17} /> Miracles
            </Link>
          </div>
        </div>

        <div className="islam-stat-grid">
          <div className="islam-stat">
            <b>{fmt(s?.surahs)}</b>
            <span>Surahs · {fmt(s?.ayahs)} ayahs</span>
          </div>
          <div className="islam-stat">
            <b>{fmt(s?.hadith)}</b>
            <span>Hadith across {s?.collections ?? 9} collections</span>
          </div>
          <div className="islam-stat">
            <b>{fmt(s?.duas)}</b>
            <span>Duas &amp; adhkar</span>
          </div>
          <div className="islam-stat">
            <b>{fmt(s?.modules)}</b>
            <span>Modules · {s?.paths ?? 1} path</span>
          </div>
        </div>
      </section>

      {d && (
        <section className="islam-section">
          <div className="islam-section-head">
            <h2>Hadith of the day</h2>
            <div className="islam-rule" />
            <Link to={`/islam/hadith/${d.collection}/${d.number}`}>Open →</Link>
          </div>
          <article className="islam-daily">
            <span className="islam-daily-label">
              <Icon name="sun" size={13} /> {d.collection_name} · {d.number}
            </span>
            <div className="arabic small islam-daily-clip" dir="rtl">{d.arabic}</div>
            <p className="translation muted islam-daily-clip">{d.translation}</p>
            <Link to={`/islam/hadith/${d.collection}/${d.number}`} className="islam-daily-more">
              Read the full hadith <Icon name="arrow-right" size={13} />
            </Link>
            <div className="islam-daily-foot">
              <div className="islam-chip-row">
                {d.grade && <span className="islam-chip grade-sahih">{d.grade}</span>}
                {d.chapter && <span className="islam-chip">{d.chapter}</span>}
              </div>
              <a href={d.source_url} target="_blank" rel="noreferrer noopener" className="cite">
                Read on sunnah.com <Icon name="external" size={12} />
              </a>
            </div>
          </article>
        </section>
      )}

      <section className="islam-section">
        <div className="islam-section-head">
          <h2>Explore the Center</h2>
          <div className="islam-rule" />
        </div>

        {modules.loading && (
          <div className="islam-module-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton sk-card" />
            ))}
          </div>
        )}

        {modules.data && (
          <div className="islam-module-grid">
            {modules.data.results.map((m) => {
              const to = MODULE_LINKS[m.slug] || `/islam/${m.slug}`
              return (
                <Link
                  key={m.slug}
                  to={to}
                  className="islam-module"
                  style={{ ['--accent' as string]: ACCENTS[m.accent] || ACCENTS.emerald }}
                >
                  <span className="islam-module-icon"><Icon name={m.icon} size={20} /></span>
                  <h3>{m.title}</h3>
                  <p>{m.subtitle || m.description_md}</p>
                  <div className="islam-module-meta">
                    <span>
                      {m.unit_count ? `${m.unit_count} lesson${m.unit_count === 1 ? '' : 's'}` : 'Reference'}
                    </span>
                    <span className="go">Open <Icon name="arrow-right" size={13} /></span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      <section className="islam-section">
        <div className="islam-note">
          <Icon name="info" size={17} />
          <span>
            Every published lesson must carry a source before it can go live. If a citation
            is missing, the content stays in draft — the gate is enforced in code, not by
            promise.
          </span>
        </div>
      </section>
    </div>
  )
}
