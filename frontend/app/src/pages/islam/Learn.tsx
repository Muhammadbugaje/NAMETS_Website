import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { useCachedData } from '../../lib/cache'
import { useAuth } from '../../lib/auth'
import { apiIslam, IslamProgress, LearningPath } from '../../lib/islam'
import {
  downloadLevel, formatBytes, offlineLevel, removeLevel,
  type DownloadProgress, type OfflineLevel,
} from '../../lib/offlineLessons'
import Icon from './Icon'
import Markdown from './Markdown'
import ListenButton from './ListenButton'
import { LEVEL_CHAPTERS, LEVEL_IMAGE, LEVEL_META, LEVEL_OUTCOMES } from './studyHubContent'
import { assetUrl } from './storyLoader'
import { TutorialVideoCard, VideoModal, useTutorialVideos } from '../../components/VideoKit'
import type { IslamVideoItem } from '../../lib/islam'

function levelLabel(level?: string) {
  const lv = (level || '').trim()
  if (!lv) return 'All levels'
  return lv.charAt(0).toUpperCase() + lv.slice(1).toLowerCase()
}

export function LearnIndex() {
  const paths = useCachedData('islam:paths', apiIslam.paths)
  const studyPaths = (paths.data?.results ?? []).filter((p) => p.slug.startsWith('study-level-'))
  const studyLessons = studyPaths.reduce((sum, p) => sum + (p.lesson_count ?? 0), 0)
  const studyModules = studyPaths.reduce((sum, p) => sum + (p.modules?.length ?? 0), 0)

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
          <span className="islam-hero-kicker">{studyLessons || '—'} lessons · 6 levels · placement test</span>
          <h2 style={{ marginTop: 8 }}>The Study Hub</h2>
          <p>Foundations → Beliefs → Worship → Qur’an → Prophets → History. The placement test finds your level; exams earn certificates. All saved to your profile.</p>
          <div style={{ marginTop: 14 }}>
            <Link to="/islam/studyhub" className="islam-btn primary">
              Open the Study Hub <Icon name="arrow-right" size={15} />
            </Link>
          </div>
        </div>
        <div className="path-side"><b>6</b><span>levels</span><b>{studyLessons || '—'}</b><span>lessons</span></div>
      </article>

      {paths.loading && <div className="skeleton" style={{ height: 190 }} />}

      {paths.data?.results.map((p) => (
        <article key={p.slug} className="path-card" style={{ marginBottom: 16 }}>
          <div>
            <span className="islam-hero-kicker">{p.est_weeks} weeks · {p.audience ? `${p.audience} audience` : 'open to all'}</span>
            <h2 style={{ marginTop: 8 }}>{p.title}</h2>
            <Markdown text={p.description_md} />
            <div className="path-meta">
              <span className="islam-chip gold path-level-chip">{levelLabel(p.level)}</span>
              <span className="islam-chip accent">{p.lesson_count ?? p.modules.length} lessons</span>
              <span className="islam-chip">{p.modules.filter((m) => m.required).length} required</span>
            </div>
            <div style={{ marginTop: 16 }}>
              <Link to={`/islam/learn/${p.slug}`} className="islam-btn primary">
                Start the path <Icon name="arrow-right" size={15} />
              </Link>
            </div>
          </div>
          <div className="path-side">
            <b>{p.lesson_count ?? p.modules.length}</b>
            <span>lessons</span>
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

/* -------------------------------------------------------------------------
 * Offline download
 * ---------------------------------------------------------------------- */

function OfflineLevelButton({ path, moduleSlug }: { path: LearningPath; moduleSlug: string }) {
  const [record, setRecord] = useState<OfflineLevel | null>(() => offlineLevel(path.slug))
  const [progress, setProgress] = useState<DownloadProgress | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setRecord(offlineLevel(path.slug))
  }, [path.slug])

  async function start() {
    setError('')
    try {
      const saved = await downloadLevel(path, moduleSlug, setProgress)
      setRecord(saved)
      if (saved.lessons === 0 || saved.bytes === 0) setError('Nothing could be saved. Check your connection.')
    } catch {
      setError('The download did not finish. Try again on a better connection.')
    } finally {
      setProgress(null)
    }
  }

  async function forget() {
    await removeLevel(path, moduleSlug)
    setRecord(null)
  }

  if (progress) {
    const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0
    return (
      <span className="path-offline-btn is-busy" role="status" aria-live="polite">
        <Icon name="download" size={15} />
        Saving {pct}% · {formatBytes(progress.bytes)}
      </span>
    )
  }

  if (record) {
    return (
      <span className="path-offline-done">
        <Icon name="download" size={14} />
        <span>Offline ready · {record.lessons} lessons · {formatBytes(record.bytes)}</span>
        <button type="button" onClick={forget} aria-label={`Remove saved Level ${moduleSlug.replace('study-level-', '')} from this device`}>
          Remove
        </button>
      </span>
    )
  }

  return (
    <>
      <button type="button" className="path-ghost-btn" onClick={start}
              aria-label="Download this level to read offline">
        <Icon name="download" size={15} /> Download level
      </button>
      {error && <span className="path-offline-error" role="alert">{error}</span>}
    </>
  )
}

/* -------------------------------------------------------------------------
 * Level / path page
 * ---------------------------------------------------------------------- */

function levelFromPath(slug: string, level: string): number {
  const m = slug.match(/study-level-(\d+)/)
  if (m) return Math.min(6, Math.max(1, Number(m[1])))
  if (/advanced/i.test(level)) return 5
  if (/intermediate/i.test(level)) return 3
  return 1
}

export function LearnPathPage() {
  const { slug = '' } = useParams()
  const path = useCachedData(`islam:path:${slug}`, () => apiIslam.path(slug))
  const { user } = useAuth()
  const reduce = useReducedMotion()
  const [progress, setProgress] = useState<IslamProgress | null>(null)
  const heroRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!user) { setProgress(null); return }
    let alive = true
    apiIslam.progress().then((r) => { if (alive) setProgress(r) }).catch(() => { /* optional */ })
    return () => { alive = false }
  }, [user])

  const p = path.data
  const level = p ? levelFromPath(p.slug, p.level) : 1
  const meta = LEVEL_META[level] ?? LEVEL_META[1]
  const image = assetUrl(LEVEL_IMAGE[level] ?? LEVEL_IMAGE[1])

  const units = useMemo(() => {
    if (!p) return []
    return p.modules.flatMap((m) =>
      (m.units ?? []).map((u) => ({
        ...u,
        moduleSlug: m.slug,
        moduleTitle: m.title,
        required: m.required,
      })),
    )
  }, [p])

  const lessons = useMemo(() => units.filter((u) => !/exam/i.test(`${u.slug} ${u.title}`)), [units])
  const exam = useMemo(() => units.find((u) => /exam/i.test(`${u.slug} ${u.title}`)), [units])
  const completed = useMemo(() => new Set(progress?.completed_units ?? []), [progress])
  const doneCount = lessons.filter((u) => completed.has(u.id)).length
  const pct = lessons.length ? Math.round((doneCount / lessons.length) * 100) : 0
  const next = lessons.find((u) => !completed.has(u.id)) ?? lessons[0]
  const nextHref = next ? `/islam/lesson/${next.moduleSlug}/${next.slug}` : null
  const examHref = exam ? `/islam/lesson/${exam.moduleSlug}/${exam.slug}` : null
  const totalMinutes = lessons.reduce((n, u) => n + (u.est_minutes || 0), 0)
  const isStudyLevel = /^study-level-\d+$/.test(slug)
  const allDone = lessons.length > 0 && doneCount === lessons.length
  const ctaHref = allDone && examHref ? examHref : nextHref

  const chapters = useMemo(() => {
    if (!p) return []
    /* The six study levels have a hand-written chapter rhythm. Any other
       path (e.g. the short Foundations sampler) simply uses its modules as
       chapters, so the same design works without invented groupings. */
    if (!isStudyLevel) {
      return p.modules
        .map((m) => {
          const items = lessons.filter((u) => u.moduleSlug === m.slug)
          return {
            index: 0,
            title: m.title,
            note: m.subtitle || `${items.length} short lesson${items.length === 1 ? '' : 's'}`,
            items,
            done: items.filter((u) => completed.has(u.id)).length,
          }
        })
        .filter((c) => c.items.length > 0)
        .map((c, i) => ({ ...c, index: i + 1 }))
    }
    const map = LEVEL_CHAPTERS[level] ?? []
    return map.map((c, i) => {
      const items = lessons.slice(c.range[0] - 1, c.range[1])
      const chapterDone = items.filter((u) => completed.has(u.id)).length
      return { ...c, index: i + 1, items, done: chapterDone }
    }).filter((c) => c.items.length > 0)
  }, [p, isStudyLevel, level, lessons, completed])

  /* Admin-curated tutorial videos (no keyword YouTube searches). */
  const tutorials = useTutorialVideos()
  const [playingVideo, setPlayingVideo] = useState<IslamVideoItem | null>(null)
  const pathVideos = tutorials.videos.slice(0, 3)

  useEffect(() => {
    if (reduce || path.loading || !heroRef.current) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline()
      tl.from('.path-hero-copy > *', { duration: 0.75, y: 22, opacity: 0, stagger: 0.08, ease: 'power3.out' })
      tl.from('.path-hero-panel', { duration: 0.7, y: 26, opacity: 0, ease: 'power3.out' }, '-=0.45')
    }, heroRef)
    return () => ctx.revert()
  }, [reduce, slug, path.loading])

  if (path.loading) {
    return (
      <div className="islam-fade path-page">
        <div className="skeleton" style={{ height: 300, borderRadius: 28, marginBottom: 20 }} />
        <div className="skeleton" style={{ height: 90, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 90 }} />
      </div>
    )
  }
  if (path.error || !p) {
    return (
      <div className="islam-empty">
        <strong>Path not found</strong>
        <p><Link to="/islam/learn">Back to all learning paths</Link>.</p>
      </div>
    )
  }

  return (
    <div className="islam-fade path-page">
      <nav className="path-crumbs" aria-label="Breadcrumb">
        <Link to="/islam/learn">Learn</Link>
        <span aria-hidden="true">/</span>
        <Link to="/islam/studyhub">Study Hub</Link>
        <span aria-hidden="true">/</span>
        <b>{p.title}</b>
      </nav>

      <header
        className="path-hero"
        ref={heroRef}
        style={{
          ['--p1' as string]: meta.gradient[0],
          ['--p2' as string]: meta.gradient[1],
          ['--pa' as string]: meta.accent,
        }}
      >
        <div className="path-hero-media" aria-hidden="true">
          <img src={image} alt="" loading="eager" decoding="async" />
        </div>
        <span className="path-hero-wash" aria-hidden="true" />
        <span className="path-hero-calligraphy" dir="rtl" lang="ar" aria-hidden="true">{meta.calligraphy}</span>

        <div className="path-hero-copy">
          <span className="path-hero-kicker">
            <i aria-hidden="true" />
            {isStudyLevel ? `Level ${String(level).padStart(2, '0')} · ${p.level}` : `Learning path · ${p.audience || p.level}`}
            {' '}· {p.est_weeks} weeks
          </span>
          <div className="path-hero-title">
            <span className="path-hero-ar" dir="rtl" lang="ar">{meta.ar}</span>
            <h1>{p.title}</h1>
          </div>
          <p className="path-hero-lede">{p.description_md}</p>
          <div className="path-hero-actions">
            {ctaHref && (
              <Link to={ctaHref} className="path-cta">
                <span className="sh-cta-shine" aria-hidden="true" />
                <Icon name={allDone ? 'graduation' : doneCount > 0 ? 'play' : 'compass'} size={16} />
                {allDone ? 'Sit the level exam' : doneCount > 0 ? 'Continue the level' : 'Begin the level'}
              </Link>
            )}
            {examHref && (
              <Link to={examHref} className="path-ghost-btn">
                <Icon name="graduation" size={15} /> Level exam
              </Link>
            )}
            <ListenButton
              className="path-ghost-btn"
              label="Listen to the level"
              text={`${p.title}. ${p.description_md || ''} This level has ${p.modules.length} modules and ${lessons.length} lessons, about ${totalMinutes} minutes of reading.`}
            />
            {isStudyLevel && <OfflineLevelButton path={p} moduleSlug={slug} />}
          </div>
          <div className="path-hero-stats">
            <span><b>{p.modules.length}</b><small>module{p.modules.length === 1 ? '' : 's'}</small></span>
            <span><b>{lessons.length}</b><small>lessons</small></span>
            <span><b>{Math.round(totalMinutes / 60)}</b><small>hours of reading</small></span>
            <span><b>{p.est_weeks}</b><small>weeks</small></span>
          </div>
        </div>

        <aside className="path-hero-panel" aria-label="Your progress">
          <div className="path-progress-ring" style={{ ['--pct' as string]: `${pct}%` }}>
            <span><b>{pct}%</b><small>complete</small></span>
          </div>
          <div className="path-panel-copy">
            <strong>{user ? (allDone ? 'Level complete' : doneCount ? 'Keep climbing' : 'Your first step') : 'Your progress'}</strong>
            <p>
              {user
                ? allDone
                  ? `All ${lessons.length} lessons read.${exam ? ' Sit the exam to earn the certificate.' : ''}`
                  : `${doneCount} of ${lessons.length} lessons complete. ${next ? 'Next: ' + next.title : ''}`
                : 'Sign in to save progress, XP and your place across devices.'}
            </p>
            {!user && <Link to="/login" className="path-panel-link">Sign in <Icon name="arrow-right" size={13} /></Link>}
          </div>
          {chapters.length > 1 && (
            <nav className="path-chapter-jump" aria-label="Chapters in this level">
              {chapters.map((c) => (
                <a key={c.index} href={`#chapter-${c.index}`} className={c.done === c.items.length ? 'is-done' : ''}>
                  <span>{String(c.index).padStart(2, '0')}</span>
                  {c.title}
                  {c.done === c.items.length && <Icon name="check" size={11} />}
                </a>
              ))}
            </nav>
          )}
        </aside>
      </header>

      <div className="path-mobile-jump">
        {chapters.map((c) => (
          <a key={c.index} href={`#chapter-${c.index}`} className={c.done === c.items.length ? 'is-done' : ''}>
            {String(c.index).padStart(2, '0')} · {c.title}
          </a>
        ))}
      </div>

      <section className="path-route" aria-labelledby="path-route-heading">
        <div className="path-section-head">
          <div>
            <span className="sh-kicker">The route</span>
            <h2 id="path-route-heading">{isStudyLevel ? <>One level, <em>step by step</em></> : <>Your path, <em>step by step</em></>}</h2>
          </div>
          <p>
            {lessons.length} lessons in {chapters.length} chapter{chapters.length === 1 ? '' : 's'}
            {exam ? ', then the level exam.' : '.'} Every lesson is short enough for one sitting.
          </p>
        </div>

        <div className="path-chapters">
          {chapters.map((c, ci) => (
            <motion.section
              key={c.index}
              id={`chapter-${c.index}`}
              className="path-chapter"
              initial={reduce ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: reduce ? 0 : Math.min(ci * 0.03, 0.12), ease: [0.22, 1, 0.36, 1] }}
            >
              <header className="path-chapter-head">
                <span className="path-chapter-num">{String(c.index).padStart(2, '0')}</span>
                <div className="path-chapter-title">
                  <h3>{c.title}</h3>
                  <p>{c.note}</p>
                </div>
                <span className={`path-chapter-progress${c.done === c.items.length ? ' is-done' : ''}`}>
                  {c.done === c.items.length
                    ? <><Icon name="check" size={12} /> Chapter complete</>
                    : <>{c.done}/{c.items.length} read</>}
                </span>
              </header>
              <div className="path-lesson-list">
                {c.items.map((u, i) => {
                  const isDone = completed.has(u.id)
                  const isNext = next?.id === u.id
                  return (
                    <Link
                      key={u.id}
                      to={`/islam/lesson/${u.moduleSlug}/${u.slug}`}
                      className={`path-lesson${isDone ? ' is-done' : ''}${isNext ? ' is-next' : ''}`}
                      aria-current={isNext ? 'step' : undefined}
                    >
                      <span className="path-lesson-num">
                        {isDone ? <Icon name="check" size={14} /> : String(ci === 0 ? i + 1 : lessons.findIndex((x) => x.id === u.id) + 1).padStart(2, '0')}
                      </span>
                      <span className="path-lesson-body">
                        <strong>{u.title}</strong>
                        <span>{u.est_minutes} min read · {isDone ? 'Completed' : isNext ? 'Up next' : 'Lesson'}</span>
                      </span>
                      {isNext && <span className="path-lesson-now">Continue</span>}
                      <Icon name="arrow-right" size={15} />
                    </Link>
                  )
                })}
              </div>
            </motion.section>
          ))}
        </div>

        {isStudyLevel && (
          <div className="path-destination" id="exam">
            <div className="path-destination-mark" aria-hidden="true">۞</div>
            <div className="path-destination-copy">
              <span className="sh-kicker light">The destination</span>
              <h3>Level {level} exam</h3>
              <p>
                Twenty questions across the level, drawn from all {lessons.length} lessons. Pass mark 16/20.
                Retake as many times as you need; the certificate records completion, not authority.
              </p>
              <div className="path-destination-tags">
                <span><Icon name="award" size={13} /> Certificate on completion</span>
                <span><Icon name="route" size={13} /> Unlimited retakes</span>
              </div>
            </div>
            {examHref ? (
              <Link to={examHref} className="path-destination-btn">
                <Icon name="graduation" size={16} />
                Sit the exam <Icon name="arrow-right" size={15} />
              </Link>
            ) : (
              <Link to={`/islam/${p.modules[0]?.slug ?? ''}`} className="path-destination-btn">
                Open the module <Icon name="arrow-right" size={15} />
              </Link>
            )}
          </div>
        )}
      </section>

      {pathVideos.length > 0 && (
        <section className="lesson-video-panel path-video-panel" aria-label="Tutorial videos">
          <div className="lesson-video-panel-head path-video-panel-head">
            <div>
              <span className="lesson-video-kicker"><Icon name="play" size={12} /> Tutorial videos</span>
              <h3>{isStudyLevel ? `Watch & learn — Level ${level} in practice` : 'Watch & learn'}</h3>
              <p>Short recordings published by the NAMETS team to pair with this path.</p>
            </div>
            <Link to="/tutorial-videos" className="islam-chip path-video-all">
              All tutorials <Icon name="arrow-right" size={13} />
            </Link>
          </div>
          <div className="lesson-video-grid">
            {pathVideos.map((v) => (
              <TutorialVideoCard key={v.id} video={v} onPlay={setPlayingVideo} />
            ))}
          </div>
        </section>
      )}
      <VideoModal video={playingVideo} onClose={() => setPlayingVideo(null)} />

      <section className="path-outcomes" aria-labelledby="path-outcomes-heading">
        <div className="path-outcomes-head">
          <span className="sh-kicker">By the end</span>
          <h2 id="path-outcomes-heading">What you will be able to do</h2>
        </div>
        <div className="path-outcomes-grid">
          {(LEVEL_OUTCOMES[level] ?? []).map((o, i) => (
            <div key={o} className="path-outcome">
              <span>{String(i + 1).padStart(2, '0')}</span>
              <p>{o}</p>
            </div>
          ))}
        </div>
        <blockquote className="path-verse">
          <p dir="rtl" lang="ar">{meta.verse.ar}</p>
          <footer>“{meta.verse.en}” <cite>{meta.verse.ref}</cite></footer>
        </blockquote>
        <p className="path-source-note">
          <Icon name="quote" size={12} />
          Every claim {isStudyLevel ? 'in this level' : 'on this path'} is labelled <b>[Q]</b> Qur’an, <b>[H]</b> hadith or <b>[T]</b> tradition.
          {' '}<Link to="/islam/sources">Read the sources &amp; credits</Link>.
        </p>
      </section>
    </div>
  )
}
