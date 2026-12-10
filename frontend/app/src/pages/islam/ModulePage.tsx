import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { useAuth } from '../../lib/auth'
import { apiIslam, IslamProgress } from '../../lib/islam'
import Icon from './Icon'
import Markdown from './Markdown'
import LessonQuiz from './LessonQuiz'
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

export function UnitPage() {
  const { moduleSlug = '', unitSlug = '' } = useParams()
  const lesson = useCachedData(
    `islam:lesson:${moduleSlug}:${unitSlug}`,
    () => apiIslam.lesson(moduleSlug, unitSlug),
  )
  const moduleData = useCachedData(`islam:module:${moduleSlug}`, () => apiIslam.module(moduleSlug))
  const [showSlowLesson, setShowSlowLesson] = useState(false)
  useEffect(() => {
    if (!lesson.loading) { setShowSlowLesson(false); return }
    const t = window.setTimeout(() => setShowSlowLesson(true), 700)
    return () => window.clearTimeout(t)
  }, [lesson.loading])
  const modulesData = useCachedData('islam:modules', () => apiIslam.modules())
  // All hooks must run before the loading/error returns below — calling them
  // after `l` exists (as before) changes the hook count between renders and
  // crashes the page the moment data arrives (React error #310).
  const { user } = useAuth()
  const [progress, setProgress] = useState<IslamProgress | null>(null)
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const l = lesson.data
  const lid = l?.id
  const lprogress = l?.progress

  useEffect(() => {
    setDone(lprogress === 'completed')
  }, [lid, lprogress])

  useEffect(() => {
    if (!user || !lid) { setProgress(null); return }
    let alive = true
    apiIslam.progress().then((p) => {
      if (!alive) return
      setProgress(p)
      if (p.completed_units.includes(lid)) setDone(true)
    }).catch(() => { /* progress is optional */ })
    return () => { alive = false }
  }, [user, lid])

  if (lesson.loading) {
    return (
      <div className="islam-fade">
        <div className="skeleton" style={{ height: 120, marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 260 }} />
        {showSlowLesson && (
          <div className="islam-loading-pill" role="status" aria-live="polite">
            <span className="islam-loading-spinner" aria-hidden="true" />
            Loading lesson… please wait
          </div>
        )}
      </div>
    )
  }
  if (lesson.error || !l) {
    return (
      <div className="islam-empty">
        <strong>Lesson not found</strong>
        <p><Link to={`/islam/${moduleSlug}`}>Back to the module</Link>.</p>
      </div>
    )
  }

  const sources = l.blocks.map((b) => b.source).filter(Boolean)
  const unitList = ((moduleData.data?.units ?? []) as { slug: string; title: string }[])
  const unitIndex = unitList.findIndex((u) => u.slug === unitSlug)
  const nextUnit = unitIndex >= 0 && unitIndex < unitList.length - 1 ? unitList[unitIndex + 1] : null
  // After the last lesson of a module, continue into the next module.
  const moduleList = (modulesData.data?.results ?? []) as { slug: string; title: string }[]
  const moduleIndex = moduleList.findIndex((m) => m.slug === moduleSlug)
  const nextModule = !nextUnit && moduleIndex >= 0 && moduleIndex < moduleList.length - 1
    ? moduleList[moduleIndex + 1] : null
  const ld = l

  const narrationText = [
    ld.title,
    ld.summary,
    ld.body_md,
    ...ld.blocks.map((b) => {
      if (b.kind === 'ayah' && b.ayahs?.length) {
        return b.ayahs.map((a) => a.translations?.[0]?.text || '').join(' ')
      }
      if (b.kind === 'hadith' && b.hadith) return b.hadith.translation || ''
      if (b.kind === 'dua' && b.dua) return [b.dua.title, b.dua.translation].filter(Boolean).join('. ')
      const p = b.payload || {}
      return [p.text, p.content_summary, p.body, p.md].find(
        (v): v is string => typeof v === 'string' && v.trim().length > 0) || ''
    }),
  ].filter(Boolean).join('\n\n')

  async function completeLesson() {
    if (!user || done || saving) return
    setSaving(true)
    setNotice('')
    try {
      const r = await apiIslam.markUnit(ld.module.slug, ld.slug, 'completed')
      setDone(true)
      setNotice(`+${Math.max(0, (r.xp || 0) - (progress?.xp || 0))} XP · ${r.streak || 1}-day streak`)
      setProgress((p) => p ? { ...p, xp: r.xp, streak: r.streak, completed_units: [...p.completed_units, ld.id] } : p)
    } catch (e) {
      setNotice(String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="islam-fade" style={{ maxWidth: 860, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, fontSize: 13 }}>
        <Link to="/islam/learn" style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>Learn</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <Link to={`/islam/${l.module.slug}`} style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>{l.module.title}</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <span style={{ fontWeight: 600 }}>{l.title}</span>
      </div>

      <header style={{ marginBottom: 22 }}>
        <span className="islam-hero-kicker">{l.content_type} · {l.est_minutes} min</span>
        <h2 style={{ fontFamily: 'Merriweather, Georgia, serif', fontSize: 30, lineHeight: 1.2, margin: '8px 0 10px' }}>
          {l.title}
        </h2>
        {l.summary && <p className="islam-lede">{l.summary}</p>}
        <div className="islam-chip-row" style={{ marginTop: 14 }}>
          {done && <span className="islam-chip accent"><Icon name="check" size={12} /> Completed</span>}
          {progress && <span className="islam-chip">{progress.xp} XP · level {progress.level}</span>}
          {progress && <span className="islam-chip">{progress.streak}-day streak</span>}
          {sources.map((s, i) => (
            <span key={i} className="islam-chip gold">
              <Icon name="quote" size={11} /> {s!.citation}
            </span>
          ))}
        </div>
        <div style={{ marginTop: 16 }}>
          <ListenButton className="islam-btn ghost" label="Narrate this lesson" text={narrationText} />
        </div>
      </header>

      {l.body_md && (
        <section className="islam-card" style={{ padding: '26px 30px', marginBottom: 18 }}>
          <Markdown text={l.body_md} />
        </section>
      )}

      {l.blocks.map((b) => {
        if (b.kind === 'ayah' && b.ayahs?.length) {
          return (
            <section key={b.id} className="islam-card" style={{ padding: '24px 28px', marginBottom: 16 }}>
              {b.ayahs.map((a) => (
                <div key={`${a.surah}-${a.number}`} style={{ marginBottom: 18 }}>
                  <div className="arabic" dir="rtl">{a.text_uthmani}</div>
                  {a.translations?.map((t) => (
                    <p key={t.edition} className="translation muted" style={{ marginTop: 8 }}>{t.text}</p>
                  ))}
                  <span className="cite" style={{ marginTop: 6, display: 'inline-flex' }}>
                    Quran {a.surah}:{a.number}
                  </span>
                </div>
              ))}
            </section>
          )
        }
        if (b.kind === 'hadith' && b.hadith) {
          const h = b.hadith
          return (
            <section key={b.id} className="islam-card" style={{ padding: '24px 28px', marginBottom: 16 }}>
              <div className="hadith-card-top">
                <span className="islam-chip accent">{h.collection_name} #{h.number}</span>
                {h.grade && <span className="islam-chip grade-sahih">{h.grade}</span>}
              </div>
              <div className="arabic small" dir="rtl">{h.arabic}</div>
              <p className="translation" style={{ marginTop: 12 }}>{h.translation}</p>
              {h.source_url && (
                <a href={h.source_url} target="_blank" rel="noreferrer noopener" className="cite" style={{ marginTop: 12, display: 'inline-flex' }}>
                  sunnah.com <Icon name="external" size={12} />
                </a>
              )}
            </section>
          )
        }
        if (b.kind === 'dua' && b.dua) {
          return (
            <section key={b.id} className="islam-card" style={{ padding: '24px 28px', marginBottom: 16 }}>
              <h3 style={{ marginBottom: 10 }}>{b.dua.title}</h3>
              <div className="arabic small" dir="rtl">{b.dua.arabic}</div>
              {b.dua.translation && <p className="translation muted" style={{ marginTop: 10 }}>{b.dua.translation}</p>}
            </section>
          )
        }
        if ((b.kind === 'callout' || b.kind === 'markdown') && typeof b.payload?.text === 'string') {
          return (
            <section key={b.id} className={b.kind === 'callout' ? 'islam-note' : 'islam-card'} style={{ marginBottom: 16, padding: '18px 22px' }}>
              {b.kind === 'callout' && <Icon name="info" size={17} />}
              <Markdown text={b.payload.text as string} />
            </section>
          )
        }
        if (b.media) {
          return (
            <figure key={b.id} className="islam-card" style={{ padding: 16, marginBottom: 16 }}>
              {b.media.kind === 'image' && <img src={b.media.url} alt={b.media.alt || ''} loading="lazy" style={{ borderRadius: 12 }} />}
              {b.media.kind === 'audio' && <audio controls src={b.media.url} style={{ width: '100%' }} />}
              {(b.media.credit || b.media.license) && (
                <figcaption style={{ fontSize: 11.5, color: 'var(--is-faint)', marginTop: 8 }}>
                  {b.media.credit}{b.media.license ? ` · ${b.media.license}` : ''}
                </figcaption>
              )}
            </figure>
          )
        }
        // Sirah/imported blocks carry prose under other keys (subbab +
        // content_summary). Render them instead of dropping the lesson body.
        const p = (b.payload || {}) as Record<string, unknown>
        const text = [p.text, p.content_summary, p.body, p.md].find(
          (v): v is string => typeof v === 'string' && v.trim().length > 0)
        if (text) {
          const heading = [p.subbab, p.heading, p.title].find(
            (v): v is string => typeof v === 'string' && v.trim().length > 0)
          return (
            <section key={b.id} className="islam-card" style={{ padding: '24px 28px', marginBottom: 16 }}>
              {heading && <h3 style={{ margin: '0 0 12px' }}>{heading}</h3>}
              <Markdown text={text} />
            </section>
          )
        }
        return null
      })}

      {l.quiz && (
        <LessonQuiz
          quizId={l.quiz.id}
          next={nextUnit
            ? { href: `/islam/lesson/${l.module.slug}/${nextUnit.slug}`, label: nextUnit.title }
            : nextModule
              ? { href: `/islam/${nextModule.slug}`, label: nextModule.title }
              : null}
        />
      )}

      <section className={`lesson-complete${done ? ' is-done' : ''}`}>
        <div>
          <strong>{done ? 'Lesson complete' : 'Finished this lesson?'}</strong>
          <span>
            {done
              ? 'Your progress is saved. Keep the streak going with the next lesson.'
              : user
                ? 'Mark it complete to earn XP and keep your learning streak.'
                : 'Sign in to save your progress, XP and streak across devices.'}
          </span>
        </div>
        <div className="lesson-complete-actions">
          {notice && <span className="lesson-toast">{notice}</span>}
          {user ? (
            <button type="button" className="islam-btn primary" disabled={done || saving}
                    onClick={completeLesson}>
              <Icon name="check" size={15} /> {done ? 'Completed' : saving ? 'Saving…' : 'Mark complete'}
            </button>
          ) : (
            <Link to="/login" className="islam-btn primary">Sign in to save progress</Link>
          )}
        </div>
      </section>

      <div className="islam-pager" style={{ justifyContent: 'space-between' }}>
        <Link to={`/islam/${l.module.slug}`} className="islam-btn ghost">
          <Icon name="arrow-left" size={15} /> All {l.module.title} lessons
        </Link>
        {nextUnit ? (
          <Link to={`/islam/lesson/${l.module.slug}/${nextUnit.slug}`} className="islam-btn primary">
            Next: {nextUnit.title} <Icon name="arrow-right" size={15} />
          </Link>
        ) : nextModule ? (
          <Link to={`/islam/${nextModule.slug}`} className="islam-btn primary">
            Next module: {nextModule.title} <Icon name="arrow-right" size={15} />
          </Link>
        ) : (
          <Link to="/islam/learn" className="islam-btn ghost">
            More learning paths <Icon name="arrow-right" size={15} />
          </Link>
        )}
      </div>
    </div>
  )
}
