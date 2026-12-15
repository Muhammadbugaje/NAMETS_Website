import { Link, useParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { useAuth } from '../../lib/auth'
import { apiIslam, IslamProgress } from '../../lib/islam'
import Icon from './Icon'
import Markdown from './Markdown'
import ListenButton from './ListenButton'

interface ModuleUnit {
  id: number
  slug: string
  title: string
  summary: string
  content_type: string
  est_minutes: number
  language: string
}

const DEDICATED: Record<string, string> = {
  quran: '/islam/quran',
  hadith: '/islam/hadith',
  duas: '/islam/duas',
}

const READY_NOTE: Record<string, string> = {
  sirah: 'The sourced timeline is being prepared from the CC BY 4.0 Sirah dataset. Lessons appear here as they pass review.',
  prophets: 'Twenty-five prophets, each paragraph typed as Quran, Ibn Kathir or hadith. The library is being imported now.',
  tauheed: 'The foundations of tawhid, with Quranic proof for every point.',
  fiqh: 'Rulings are labelled by madhab and reviewed before publication. NAMETS does not issue fatwas.',
  tajweed: 'Rule-by-rule guidance with live annotation, powered by a Rust engine compiled to WebAssembly.',
  kids: 'A gentler track for young learners: stories, facts and short quizzes.',
  history: 'Islamic history, sourced and dated.',
}

export function ModulePage() {
  const { moduleSlug = '' } = useParams()
  const mod = useCachedData(`islam:module:${moduleSlug}`, () => apiIslam.module(moduleSlug))

  if (mod.loading) {
    return (
      <div className="islam-fade">
        <div className="skeleton" style={{ height: 140, marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 90, marginBottom: 10 }} />
        <div className="skeleton" style={{ height: 90 }} />
      </div>
    )
  }
  if (mod.error || !mod.data) {
    return (
      <div className="islam-empty">
        <strong>Module not available</strong>
        <p>It may be switched off or not yet published. <Link to="/islam">Return to the hub</Link>.</p>
      </div>
    )
  }

  const m = mod.data
  const units = (m.units as ModuleUnit[]) || []
  const dedicated = DEDICATED[m.slug]

  return (
    <div className="islam-fade">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, fontSize: 13 }}>
        <Link to="/islam" style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>Islam Center</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <span style={{ fontWeight: 600 }}>{m.title}</span>
      </div>

      <article className="islam-hero-main" style={{ marginBottom: 20 }}>
        <span className="islam-hero-kicker">{m.kind} · module</span>
        <h2 style={{ marginTop: 8 }}>{m.title}</h2>
        <p>{m.subtitle}</p>
        <div className="islam-chip-row" style={{ marginTop: 14 }}>
          {m.est_minutes > 0 && <span className="islam-chip">{m.est_minutes} min</span>}
          {units.length > 0 && <span className="islam-chip accent">{units.length} lessons</span>}
          <span className="islam-chip">v1.0</span>
        </div>
        <div style={{ marginTop: 16 }}>
          <ListenButton
            className="islam-btn ghost light"
            label="Listen to this module"
            text={`${m.title}. ${m.subtitle || ''} ${m.description_md || ''}`}
          />
        </div>
        {dedicated && (
          <div style={{ marginTop: 20 }}>
            <Link to={dedicated} className="islam-btn primary">
              Open {m.title} <Icon name="arrow-right" size={15} />
            </Link>
          </div>
        )}
      </article>

      {m.description_md && (
        <section className="islam-card" style={{ padding: '24px 26px', marginBottom: 20 }}>
          <Markdown text={m.description_md} />
        </section>
      )}

      <section className="islam-section" style={{ marginTop: 0 }}>
        <div className="islam-section-head">
          <h2>Lessons</h2>
          <div className="islam-rule" />
        </div>

        {units.length > 0 ? (
          <div className="unit-list">
            {units.map((u, i) => (
              <Link key={u.id} to={`/islam/lesson/${m.slug}/${u.slug}`} className="unit-row">
                <span className="unit-row-icon">{i + 1}</span>
                <span className="unit-row-body">
                  <strong>{u.title}</strong>
                  <span>{u.summary || `${u.est_minutes} min · ${u.content_type}`}</span>
                </span>
                <Icon name="arrow-right" size={15} />
              </Link>
            ))}
          </div>
        ) : (
          <div className="islam-empty">
            <strong>This module is being written</strong>
            <p>{READY_NOTE[m.slug] || 'Lessons will appear here as they are reviewed and published.'}</p>
            {dedicated && (
              <div style={{ marginTop: 16 }}>
                <Link to={dedicated} className="islam-btn ghost">Browse what is live now</Link>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="islam-note" style={{ marginTop: 22 }}>
        <Icon name="info" size={17} />
        <span>
          Modules can be switched off by an administrator without a deploy. When a module is
          off, its lessons return 404 and its nav entry disappears — progress is kept.
        </span>
      </div>
    </div>
  )
}
