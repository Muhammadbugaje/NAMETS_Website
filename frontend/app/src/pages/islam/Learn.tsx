import { Link, useParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'
import Markdown from './Markdown'
import ListenButton from './ListenButton'

export function LearnIndex() {
  const paths = useCachedData('islam:paths', apiIslam.paths)

  return (
    <div className="islam-fade">
      <div className="islam-section-head">
        <h2>Learning paths</h2>
        <div className="islam-rule" />
        <span className="islam-chip">{paths.data?.results.length ?? 0} published</span>
      </div>

      <p className="islam-lede" style={{ marginBottom: 18 }}>
        A path is a sequence, not a shelf. Each module builds on the one before, ends in a
        quiz, and can earn a certificate. Sign in to have your progress saved.
      </p>

      <article className="path-card studyhub-banner" style={{ marginBottom: 16 }}>
        <div>
          <span className="islam-hero-kicker">210 modules · 6 levels · placement test</span>
          <h2 style={{ marginTop: 8 }}>The Study Hub</h2>
          <p>Foundations → Beliefs → Worship → Qur’an → Prophets → History. The placement test finds your level; exams earn certificates. All saved to your profile.</p>
          <div style={{ marginTop: 14 }}>
            <Link to="/islam/studyhub" className="islam-btn primary">
              Open the Study Hub <Icon name="arrow-right" size={15} />
            </Link>
          </div>
        </div>
        <div className="path-side"><b>6</b><span>levels</span><b>210</b><span>modules</span></div>
      </article>

      {paths.loading && <div className="skeleton" style={{ height: 190 }} />}

      {paths.data?.results.map((p) => (
        <article key={p.slug} className="path-card" style={{ marginBottom: 16 }}>
          <div>
            <span className="islam-hero-kicker">{p.level} · {p.est_weeks} weeks</span>
            <h2 style={{ marginTop: 8 }}>{p.title}</h2>
            <Markdown text={p.description_md} />
            <div className="path-meta">
              <span className="islam-chip accent">{p.modules.length} modules</span>
              <span className="islam-chip">{p.modules.filter((m) => m.required).length} required</span>
            </div>
            <div style={{ marginTop: 16 }}>
              <Link to={`/islam/learn/${p.slug}`} className="islam-btn primary">
                Start the path <Icon name="arrow-right" size={15} />
              </Link>
            </div>
          </div>
          <div className="path-side">
            <b>{p.modules.length}</b>
            <span>modules</span>
            <b>{p.est_weeks}</b>
            <span>weeks</span>
          </div>
        </article>
      ))}

      {paths.data && paths.data.results.length === 0 && (
        <div className="islam-empty">
          <strong>No paths published yet</strong>
          <p>An administrator can publish a path from the Islam Center studio.</p>
        </div>
      )}
    </div>
  )
}

export function LearnPathPage() {
  const { slug = '' } = useParams()
  const path = useCachedData(`islam:path:${slug}`, () => apiIslam.path(slug))

  if (path.loading) return <div className="skeleton" style={{ height: 320 }} />
  if (path.error || !path.data) {
    return (
      <div className="islam-empty">
        <strong>Path not found</strong>
        <p><Link to="/islam/learn">Back to all learning paths</Link>.</p>
      </div>
    )
  }

  const p = path.data
  const unitCount = p.modules.reduce((n, m) => n + (m.units?.length ?? 0), 0)

  return (
    <div className="islam-fade">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, fontSize: 13 }}>
        <Link to="/islam/learn" style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>Learn</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <span style={{ fontWeight: 600 }}>{p.title}</span>
      </div>

      <article className="path-card">
        <div>
          <span className="islam-hero-kicker">{p.level} · {p.est_weeks} weeks</span>
          <h2 style={{ marginTop: 8 }}>{p.title}</h2>
          <Markdown text={p.description_md} />
          <div style={{ marginTop: 16 }}>
            <ListenButton
              className="islam-btn ghost light"
              label="Listen to this level"
              text={`${p.title}. ${p.description_md || ''} This level has ${p.modules.length} modules and ${unitCount} lessons.`}
            />
          </div>
        </div>
        <div className="path-side">
          <b>{p.modules.length}</b><span>modules</span>
          <b>{unitCount}</b><span>lessons</span>
        </div>
      </article>

      <div className="islam-section">
        <div className="islam-section-head">
          <h2>Modules in this path</h2>
          <div className="islam-rule" />
        </div>
        <div className="path-steps">
          {p.modules.map((m, i) => (
            <div key={m.slug} style={{ display: 'grid', gap: 8 }}>
              <Link to={`/islam/${m.slug}`} className="path-step">
                <span className="path-step-num">{i + 1}</span>
                <span className="path-step-body">
                  <strong>{m.title}</strong>
                  <span>{m.subtitle || (m.required ? 'Required module' : 'Optional module')}</span>
                </span>
                <Icon name="arrow-right" size={16} />
              </Link>
              {m.units && m.units.length > 0 && (
                <div style={{ display: 'grid', gap: 6, marginLeft: 24 }}>
                  {m.units.map((u) => (
                    <Link key={u.id} to={`/islam/lesson/${m.slug}/${u.slug}`} className="unit-row">
                      <span className="unit-row-icon"><Icon name="book-open" size={16} /></span>
                      <span className="unit-row-body">
                        <strong>{u.title}</strong>
                        <span>{u.est_minutes} min read</span>
                      </span>
                      <Icon name="arrow-right" size={14} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
