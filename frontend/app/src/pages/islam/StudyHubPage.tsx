import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam, type HubLevel, type HubLesson } from '../../lib/islam'
import { useAuth } from '../../lib/auth'
import { useAuthModal } from '../../components/SignInModal'
import Icon from './Icon'
import ListenButton from './ListenButton'
import StudyHubCertificates from './StudyHubCertificates'
import { readRun } from './placementRun'
import { HERO_VERSE, LEVEL_CHAPTERS, LEVEL_IMAGE, LEVEL_META } from './studyHubContent'
import { assetUrl } from './storyLoader'
import './studyHub.css'

/**
 * Study Hub: six levels climbed one lesson at a time.
 *
 * The page answers "what do I read next?" first, then lays out the climb.
 * Every level opens in place, so any lesson is one tap away.
 */
const PlacementTest = lazy(() => import('./PlacementTest'))

const lessonHref = (level: HubLevel, lesson: { slug: string }) => `/islam/lesson/${level.module}/${lesson.slug}`
const hours = (minutes: number) => {
  const h = Math.max(1, Math.round(minutes / 60))
  return `${h} hour${h === 1 ? '' : 's'}`
}

/** An arched doorway whose frame fills as the level is read. */
function Arch({ level, share }: { level: number; share: number }) {
  const small = assetUrl(LEVEL_IMAGE[level]).replace('.webp', '-sm.webp')
  const outline = 'M6 154 V60 A54 54 0 0 1 114 60 V154'
  return (
    <span className="hub-arch" aria-hidden="true">
      <img src={small} alt="" width={640} height={360} loading={level > 2 ? 'lazy' : 'eager'} decoding="async" />
      <svg viewBox="0 0 120 160" preserveAspectRatio="none">
        <path className="hub-arch-frame" d={outline} pathLength={1} />
        {share > 0 && <path className="hub-arch-fill" d={outline} pathLength={1} strokeDasharray={`${share} 1`} />}
      </svg>
    </span>
  )
}

function LessonRow({ level, lesson, number, done, next }: {
  level: HubLevel; lesson: HubLesson; number: number; done: boolean; next: boolean
}) {
  return (
    <li>
      <Link to={lessonHref(level, lesson)} aria-current={next ? 'step' : undefined}
            className={`hub-lesson${done ? ' is-done' : ''}${next ? ' is-next' : ''}`}>
        <span className="hub-lesson-mark">{done ? <Icon name="check" size={13} /> : number}</span>
        <span className="hub-lesson-title">{lesson.title}</span>
        <span className="hub-lesson-time">
          {done && <span className="sr-only">Read. </span>}{next ? 'Next' : `${lesson.minutes} min`}
        </span>
      </Link>
    </li>
  )
}

function LevelStep({ level, read, open, onToggle, certificate, suggested }: {
  level: HubLevel
  read: Set<number>
  open: boolean
  onToggle: () => void
  certificate?: string
  suggested: boolean
}) {
  const meta = LEVEL_META[level.level]
  const done = level.lessons.filter((l) => read.has(l.id)).length
  const next = level.lessons.find((l) => !read.has(l.id))
  const total = level.lessons.length
  const chapters = LEVEL_CHAPTERS[level.level] ?? []
  const listId = `level-${level.level}-lessons`
  return (
    <li id={`level-${level.level}`} className={`hub-level${open ? ' is-open' : ''}`}
        style={{ ['--level' as string]: meta.gradient[1] }}>
      <div className="hub-level-head">
        <Arch level={level.level} share={total ? done / total : 0} />
        <div className="hub-level-copy">
          <h3><span>Level {level.level}</span> {meta.name}</h3>
          <p>{meta.blurb}.</p>
          <p className="hub-level-facts">
            {done > 0 ? `${done} of ${total} lessons read` : `${total} lessons, about ${hours(level.minutes)}`}
            {suggested && !certificate && <strong>Your placement level</strong>}
            {certificate && <strong><Icon name="award" size={14} /> Certificate {certificate}</strong>}
          </p>
        </div>
        <div className="hub-level-actions">
          {next ? (
            <Link className="hub-btn" to={lessonHref(level, next)}>{done ? 'Continue' : 'Start'}</Link>
          ) : level.exam && !certificate ? (
            <Link className="hub-btn" to={lessonHref(level, { slug: level.exam })}>Take the exam</Link>
          ) : null}
          <button type="button" className="hub-btn is-quiet" aria-expanded={open} aria-controls={listId} onClick={onToggle}>
            {open ? 'Hide lessons' : 'See lessons'}
            <Icon name="chevron-down" size={15} />
          </button>
        </div>
      </div>
      {open && (
        <div className="hub-chapters" id={listId}>
          {chapters.map((chapter) => {
            const [from, to] = chapter.range
            const lessons = level.lessons.slice(from - 1, to)
            return lessons.length > 0 && (
              <section key={chapter.title}>
                <h4>{chapter.title}</h4>
                <p>{chapter.note}</p>
                <ol>
                  {lessons.map((lesson, i) => (
                    <LessonRow key={lesson.id} level={level} lesson={lesson} number={from + i}
                               done={read.has(lesson.id)} next={lesson.id === next?.id} />
                  ))}
                </ol>
              </section>
            )
          })}
          <div className="hub-level-end">
            {level.exam && (
              <Link to={lessonHref(level, { slug: level.exam })}>
                <Icon name="graduation" size={17} /> Level {level.level} exam: 20 questions, 16 to pass
              </Link>
            )}
            <Link to={`/islam/learn/${level.module}`}><Icon name="book" size={17} /> About this level</Link>
          </div>
        </div>
      )}
    </li>
  )
}

export function StudyHubPage() {
  const { user, ready } = useAuth()
  const { openSignIn } = useAuthModal()
  const hub = useCachedData('islam:hub', apiIslam.hub)
  // Personal keys are not public prefixes, so they never reach localStorage.
  const who = user?.id ?? 'anon'
  const progress = useCachedData(`progress:hub:${who}`,
    () => (ready && user ? apiIslam.progress() : Promise.resolve(null)))
  const resume = useCachedData(`continue:${who}`,
    () => (ready && user ? apiIslam.continueLearning() : Promise.resolve({ continue: null })))

  const levels = useMemo(() => hub.data?.levels ?? [], [hub.data])
  const read = useMemo(() => new Set(progress.data?.completed_units ?? []), [progress.data])
  const all = useMemo(() => levels.flatMap((level) => level.lessons.map((lesson) => ({ level, lesson }))), [levels])
  const readCount = all.filter(({ lesson }) => read.has(lesson.id)).length
  const minutes = levels.reduce((n, l) => n + l.minutes, 0)
  const placement = progress.data?.placement_level ?? null

  const certificates = useMemo(() => {
    const byLevel = new Map<number, string>()
    for (const c of progress.data?.certificates ?? []) {
      const level = Number((c as { metadata?: { study_level?: number } }).metadata?.study_level)
      if (level) byLevel.set(level, c.number)
    }
    return byLevel
  }, [progress.data])

  /* What to read next: the lesson they stopped in, else the first unread
     lesson of their placement level, else lesson one. */
  const current = resume.data?.continue
  const next = useMemo(() => {
    // A lesson opened but not begun does not outrank a placement result.
    const begun = readCount > 0 || (current?.percent ?? 0) > 0
    if (current && current.reason !== 'start' && (begun || !placement)) {
      const found = all.find(({ level, lesson }) => level.module === current.module && lesson.slug === current.unit)
      if (found) return { ...found, percent: current.percent, finished: current.reason === 'complete' }
    }
    const from = all.filter(({ level }) => level.level >= (placement ?? 1))
    const found = from.find(({ lesson }) => !read.has(lesson.id)) ?? from[0]
    return found ? { ...found, percent: 0, finished: false } : null
  }, [all, current, placement, read, readCount])

  const [open, setOpen] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [testing, setTesting] = useState(false)
  const [resumeCount, setResumeCount] = useState(0)
  const testRef = useRef<HTMLElement>(null)
  useEffect(() => { setResumeCount(user ? readRun(user.id)?.asked ?? 0 : 0) }, [user, testing])

  // Old links and the level pages point at #placement and #level-3.
  useEffect(() => {
    const go = () => {
      const hash = window.location.hash
      const level = Number(/^#level-([1-6])$/.exec(hash)?.[1])
      if (level) setOpen(level)
      if (hash === '#placement' && user) setTesting(true)
    }
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [user])
  useEffect(() => {
    if (testing) testRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [testing])

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = words.length
    ? all.filter(({ lesson, level }) => {
      const text = `${lesson.title} ${LEVEL_META[level.level].name}`.toLowerCase()
      return words.every((w) => text.includes(w))
    })
    : []

  // Signed-in readers wait a moment for their place rather than see lesson one flash by.
  const waiting = hub.loading || !ready || (Boolean(user) && (progress.loading || resume.loading))
  const guide = `The Study Hub has six levels. ${[1, 2, 3, 4, 5, 6].map((l) =>
    `Level ${l}, ${LEVEL_META[l].name}: ${LEVEL_META[l].blurb}.`).join(' ')} Read the lessons in order, then sit the exam at the end of each level to earn its certificate. If you already know some of this, the placement test finds your starting level.`

  return (
    <div className="hub">
      <header className="hub-top">
        <img className="hub-top-art" src={assetUrl('/art/study-hub/path-hero.webp')} alt=""
             width={1600} height={900} fetchPriority="high" decoding="async" />
        <div className="hub-top-copy">
          <h1>Learn Islam, level by level</h1>
          <p>
            {all.length > 0 ? `${all.length} short lessons in six levels, about ${hours(minutes)} in all. ` : ''}
            Each claim is marked as Qur’an, hadith or tradition, so you always know where it comes from.
          </p>
          <div className="hub-next" aria-live="polite">
            {waiting ? <div className="skeleton hub-next-wait" aria-label="Finding your place" /> : next && (
              <>
                <p className="hub-next-where">
                  {next.finished ? 'You have read every lesson' : readCount || current?.percent ? 'Your next lesson' : 'Your first lesson'}
                  {!next.finished && `, level ${next.level.level}`}
                </p>
                <p className="hub-next-title">{next.lesson.title}</p>
                {next.percent > 0 && (
                  <span className="hub-next-bar" role="progressbar" aria-label="Read so far" aria-valuemin={0}
                        aria-valuemax={100} aria-valuenow={next.percent}>
                    <i style={{ transform: `scaleX(${next.percent / 100})` }} />
                  </span>
                )}
                <div className="hub-next-actions">
                  <Link className="hub-btn is-gold" to={lessonHref(next.level, next.lesson)}>
                    {next.finished ? 'Read it again' : next.percent > 0 ? 'Continue reading' : `Read it, ${next.lesson.minutes} minutes`}
                  </Link>
                  {!placement && !testing && (
                    <button type="button" className="hub-btn is-glass" onClick={() => (user ? setTesting(true) : openSignIn())}>
                      {resumeCount ? `Resume the placement test (${resumeCount} of 30)` : 'Find my level'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          {user && progress.data && (
            <p className="hub-top-stats">
              <span><b>{readCount}</b> of {all.length} lessons read</span>
              <span><b>{progress.data.streak}</b> day streak</span>
              <span><b>{progress.data.xp}</b> XP</span>
            </p>
          )}
        </div>
      </header>

      {hub.error && !hub.data && (
        <div className="hub-notice" role="alert">
          <p>The lessons did not load. Check your connection.</p>
          <button type="button" className="hub-btn" onClick={hub.refetch}>Try again</button>
        </div>
      )}
      {hub.data && !levels.length && (
        <div className="hub-notice"><p>The lessons are being prepared. Please come back soon.</p></div>
      )}

      {testing && user && (
        <section className="hub-placement" id="placement" ref={testRef} aria-label="Placement test">
          <div className="hub-placement-head">
            <div>
              <h2>Find your level</h2>
              <p>Right answers bring harder questions, wrong ones easier. Leave whenever you like; your place is kept on this device.</p>
            </div>
            <button type="button" className="hub-close" onClick={() => setTesting(false)} aria-label="Close the placement test">
              <Icon name="close" size={18} />
            </button>
          </div>
          <Suspense fallback={<div className="skeleton hub-test-wait" />}>
            <PlacementTest userId={user.id} onPlaced={() => progress.refetch()} />
          </Suspense>
        </section>
      )}

      <section aria-labelledby="hub-climb">
        <div className="hub-climb-head">
          <h2 id="hub-climb">The six levels</h2>
          <label className="hub-find">
            <Icon name="search" size={17} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                   placeholder="Find a lesson, such as wudu" aria-label="Find a lesson" />
          </label>
        </div>
        {words.length > 0 && (
          <div className="hub-found" role="status">
            <p>{found.length ? `${found.length} lesson${found.length === 1 ? '' : 's'}` : `No lesson title contains “${query.trim()}”. Try one word.`}</p>
            <ol>
              {found.slice(0, 20).map(({ level, lesson }) => (
                <LessonRow key={lesson.id} level={level} lesson={lesson} number={level.lessons.indexOf(lesson) + 1}
                           done={read.has(lesson.id)} next={false} />
              ))}
            </ol>
          </div>
        )}
        {hub.loading ? (
          <div className="hub-levels" aria-label="Loading the levels">
            {[1, 2, 3].map((n) => <div key={n} className="skeleton hub-level-wait" />)}
          </div>
        ) : (
          <ol className="hub-levels">
            {levels.map((level) => (
              <LevelStep key={level.level} level={level} read={read} open={open === level.level}
                         onToggle={() => setOpen((o) => (o === level.level ? null : level.level))}
                         certificate={certificates.get(level.level)} suggested={placement === level.level} />
            ))}
          </ol>
        )}
      </section>

      <StudyHubCertificates />

      <footer className="hub-foot">
        <blockquote>
          <p dir="rtl" lang="ar">{HERO_VERSE.ar}</p>
          <footer>{HERO_VERSE.en} <cite>{HERO_VERSE.ref}</cite></footer>
        </blockquote>
        <div className="hub-foot-links">
          <ListenButton className="hub-btn is-quiet" label="Listen to the guide" text={guide} />
          <Link className="hub-btn is-quiet" to="/islam/sources">Sources and citations</Link>
          {user && placement && !testing && (
            <button type="button" className="hub-btn is-quiet" onClick={() => setTesting(true)}>Retake the placement test</button>
          )}
        </div>
      </footer>
    </div>
  )
}
