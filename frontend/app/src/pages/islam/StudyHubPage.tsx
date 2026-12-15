import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { useCachedData } from '../../lib/cache'
import { apiIslam, ContinueLesson } from '../../lib/islam'
import { useAuth } from '../../lib/auth'
import Icon from './Icon'
import ListenButton from './ListenButton'
import {
  HERO_VERSE, KNOWLEDGE_HADITH, LEVEL_META, LEVEL_MODULES, LEVEL_IMAGE,
  LEVEL_OUTCOMES, PASS_MARK, VERSE_CAROUSEL,
} from './studyHubContent'
import { assetUrl } from './storyLoader'

/**
 * Study Hub — NAMETS learning experience.
 *
 * Six colour worlds, GSAP cinematic entrances, Framer Motion throughout,
 * per-level illustrations from your generated art, Qur'anic verses on every
 * level, narrate player that follows you, placement test, level exams,
 * certificates, and progress saved to your profile database.
 *
 * Source labels: [Q] Qur'an · [H] Hadith · [T] Tradition · [C] Modern claim.
 */

interface PlacementState {
  level: number
  asked: number
  perLevel: Record<number, { correct: number; total: number }>
  current: { id: number; text: string; options: string[]; order: number } | null
  seen: number[]
  done: boolean
  placed: number | null
  nextLevel: number | null
}

function placementLevel(perLevel: Record<number, { correct: number; total: number }>): number {
  let best = 1
  let found = false
  for (let lvl = 1; lvl <= 6; lvl++) {
    const s = perLevel[lvl]
    if (s && s.total >= 4 && s.correct >= 3) { best = lvl; found = true }
  }
  return found ? best : 1
}

function ProgressRing({ pct, accent, size = 62 }: { pct: number; accent: string; size?: number }) {
  const radius = size / 2 - 6
  const circumference = 2 * Math.PI * radius
  return (
    <div className="sh-ring" style={{ ['--ring' as string]: accent }} aria-label={`${pct}% complete`}>
      <svg viewBox="0 0 100 100" style={{ width: size, height: size }}>
        <circle className="sh-ring-track" cx="50" cy="50" r={radius} />
        <motion.circle
          className="sh-ring-fill"
          cx="50" cy="50" r={radius}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          whileInView={{ strokeDashoffset: circumference - (pct / 100) * circumference }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span className="sh-ring-label"><b>{pct}%</b><small>done</small></span>
    </div>
  )
}

function VerseTicker() {
  const [index, setIndex] = useState(0)
  const verse = VERSE_CAROUSEL[index]
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % VERSE_CAROUSEL.length), 9000)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <aside className="sh-verse-card" aria-label="Verses on knowledge">
      <span className="sh-verse-tasbih" aria-hidden="true">۞</span>
      <span className="sh-verse-kicker"><Icon name="quote" size={13} /> Verse of the moment</span>
      <div className="sh-verse-stage">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={verse.ref}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="sh-verse-ar" dir="rtl" lang="ar">{verse.ar}</p>
            <p className="sh-verse-en">“{verse.en}”</p>
            <span className="sh-verse-ref">{verse.surah} · {verse.ref.replace(`${verse.surah} `, '')}</span>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="sh-verse-dots" role="tablist" aria-label="Choose a verse">
        {VERSE_CAROUSEL.map((v, i) => (
          <button
            key={v.ref}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={v.ref}
            className={i === index ? 'is-active' : ''}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </aside>
  )
}

function ContinueCard({ data }: { data: ContinueLesson | null | undefined }) {
  if (!data) return null
  const meta = LEVEL_META[data.level] ?? LEVEL_META[1]
  const href = `/islam/lesson/${data.module}/${data.unit}`
  const lead = data.reason === 'start'
    ? 'Begin at the beginning'
    : data.reason === 'next'
      ? 'Your next lesson'
      : data.reason === 'complete'
        ? 'You finished the path'
        : 'Pick up where you stopped'
  const detail = data.reason === 'complete'
    ? 'Every lesson in this level is complete. Sit the exam to earn the certificate.'
    : data.reason === 'next'
      ? `${meta.name} · the next lesson opens here.`
      : data.percent > 0
        ? `${data.percent}% into ${data.section_title || data.title}.`
        : `${meta.name} · ready when you are.`
  return (
    <motion.section
      className="sh-continue"
      aria-label="Continue learning"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={{ ['--accent' as string]: meta.accent, ['--soft' as string]: meta.soft }}
    >
      <span className="sh-continue-mark" aria-hidden="true">۞</span>
      <div className="sh-continue-copy">
        <span className="sh-kicker light">{lead}</span>
        <h3>{data.title}</h3>
        <p>{detail}</p>
        {data.percent > 0 && (
          <span className="sh-continue-bar" role="progressbar" aria-valuenow={data.percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${data.percent}% read`}>
            <i style={{ width: `${data.percent}%` }} />
          </span>
        )}
      </div>
      <Link to={href} className="sh-continue-btn">
        <Icon name={data.reason === 'complete' ? 'graduation' : 'play'} size={15} />
        {data.reason === 'complete' ? 'Go to the exam' : data.reason === 'start' ? 'Start Level 1' : 'Continue reading'}
        <Icon name="arrow-right" size={14} />
      </Link>
    </motion.section>
  )
}

export function StudyHubPage() {
  const { user, ready } = useAuth()
  const reduce = useReducedMotion()
  const paths = useCachedData('islam:paths', apiIslam.paths)
  // Private payloads wait for auth to hydrate, and use a non-public cache
  // prefix so progress is never written to localStorage.
  const progress = useCachedData(
    `progress:hub:${user?.id ?? 'anon'}`,
    () => (ready && user ? apiIslam.progress() : Promise.resolve(null)),
  )
  const cont = useCachedData(`continue:${user?.id ?? 'anon'}`, () =>
    (ready && user ? apiIslam.continueLearning() : Promise.resolve({ continue: null })))
  const modules = useMemo(() => {
    return (paths.data?.results ?? [])
      .filter((p) => p.slug.startsWith('study-level-'))
      .sort((a, b) => a.slug.localeCompare(b.slug))
  }, [paths.data])

  const completedUnits = useMemo(() => new Set(progress.data?.completed_units ?? []), [progress.data])
  const studyLessonCount = useMemo(
    () => modules.reduce((sum, m) => sum + (m.lesson_count ?? 0), 0),
    [modules],
  )

  useEffect(() => {
    document.body.classList.add('studyhub-immersive')
    return () => document.body.classList.remove('studyhub-immersive')
  }, [])
  const [levelUnits, setLevelUnits] = useState<Record<string, number[]>>({})
  const [levelPreview, setLevelPreview] = useState<Record<string, string[]>>({})
  useEffect(() => {
    modules.forEach((p) => {
      if (levelUnits[p.slug]) return
      void apiIslam.path(p.slug).then((detail) => {
        // Count lessons only: the level-exam unit lives in the same module.
        const units = (detail.modules[0]?.units ?? []).filter(
          (u: { content_type?: string; slug?: string; title?: string }) =>
            u.content_type !== 'quiz' && !/exam/i.test(`${u.slug ?? ''} ${u.title ?? ''}`),
        )
        const ids = units.map((u: { id: number }) => u.id)
        setLevelUnits((cur) => ({ ...cur, [p.slug]: ids }))
        setLevelPreview((cur) => ({ ...cur, [p.slug]: units.slice(0, 4).map((u: { title: string }) => u.title) }))
      }).catch(() => {})
    })
  }, [modules])
  const certificates = progress.data?.certificates ?? []
  const doneTotal = completedUnits.size
  // Anonymous readers have no progress payload, so their zeros are real;
  // signed-in readers get em-dashes until the request lands.
  const progressPending = Boolean(user) && progress.loading
  const motionProps = reduce
    ? {}
    : {
        initial: { opacity: 0, y: 26 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-60px' },
      }

  /* Decorative entrance only. The hero copy is the page's first paint and
   * must never be invisible while a timeline runs; the cards already reveal
   * themselves with Framer's whileInView, so animating them here as well made
   * the two libraries fight over opacity. */
  useEffect(() => {
    if (reduce) return
    const tl = gsap.timeline()
    tl.from('.sh-hero-calligraphy', { duration: 1.4, y: 40, opacity: 0, ease: 'power3.out' })
    tl.from('.sh-node-ring', { duration: 0.7, scale: 0.7, opacity: 0, stagger: 0.09, ease: 'back.out(1.7)' }, '-=1')
  }, [reduce])

  /* Floating narrate player state — follows the reader across the page. */
  const [narrateOpen, setNarrateOpen] = useState(false)
  const [narrateText, setNarrateText] = useState('')
  const [narrateLabel, setNarrateLabel] = useState('Study Hub')
  const [narratePlaying, setNarratePlaying] = useState(false)

  const openNarrate = useCallback((label: string, text: string) => {
    setNarrateLabel(label)
    setNarrateText(text)
    setNarrateOpen(true)
  }, [])

  const heroText = `Welcome to the Study Hub. Six levels, ${studyLessonCount || 204} lessons, from Foundations to History and Civilization.
Level 1, Foundations: what Islam is and how its daily life works.
Level 2, Beliefs: God, angels, books, messengers, the Last Day and decree.
Level 3, Worship and Daily Life: purification, prayer, fasting, charity and family.
Level 4, the Qur'an: revelation, compilation, recitation and tafsir.
Level 5, the Prophets: why prophets were sent, and their stories from Adam to Muhammad.
Level 6, History and Civilization: from Arabia to Hausaland, fourteen hundred years.
Take the placement test to find your starting point, then work through each level, sit the exam, and earn a certificate.
Every claim is labelled Qur'an, hadith or tradition.`

  return (
    <div className="islam-fade studyhub sh-page">
      {/* ---------------------------------------------------------------- hero */}
      <header className="sh-hero">
        <div className="sh-aurora" aria-hidden="true"><i /><i /><i /></div>
        <div className="sh-spark-field" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => <b key={i} style={{ ['--i' as string]: i }} />)}
        </div>
        <span className="sh-hero-calligraphy" dir="rtl" lang="ar" aria-hidden="true">وَقُل رَّبِّ زِدْنِي عِلْمًا</span>

        <div className="sh-hero-grid">
          <div className="sh-hero-main">
            <span className="sh-eyebrow"><i aria-hidden="true" /> NAMETS · Study Hub · {studyLessonCount || '—'} lessons · 6 levels</span>
            <h2>Learn Islam,<br /><em>level by level.</em></h2>
            <p className="sh-hero-lede">
              From the first questions of faith to the scholars of Kano and Katsina: six levels trace one
              tradition across creed, worship, the Qur'an, the prophets and fourteen centuries of civilisation —
              every claim labelled Qur'an [Q] · ḥadīth [H] · tradition [T].
            </p>
            <div className="sh-hero-actions">
              <a href="#placement" className="sh-cta">
                <span className="sh-cta-shine" aria-hidden="true" />
                <Icon name="compass" size={16} /> Find my starting level
              </a>
              <button
                type="button"
                className="islam-btn ghost light"
                onClick={() => openNarrate('Welcome to the Study Hub', heroText)}
                aria-label="Narrate the guide"
              >
                <Icon name={narratePlaying ? 'pause' : 'volume'} size={15} />
                {narratePlaying ? 'Pause narration' : 'Narrate the guide'}
              </button>
              <Link to="/islam/quran" className="islam-btn ghost light"><Icon name="book-open" size={15} /> Open the Qur'an</Link>
            </div>
            <div className="sh-stats" aria-label="Your progress">
              <span><Icon name="sparkle" size={14} /><b>{progressPending ? '—' : progress.data?.xp ?? 0}</b><small>XP</small></span>
              <span><Icon name="award" size={14} /><b>{progressPending ? '—' : `Level ${progress.data?.level ?? 1}`}</b><small>learner</small></span>
              <span><Icon name="flame" size={14} /><b>{progressPending ? '—' : progress.data?.streak ?? 0}</b><small>day streak</small></span>
              <span><Icon name="book" size={14} /><b>{progressPending ? '—' : doneTotal}</b><small>lessons read</small></span>
              <span><Icon name="graduation" size={14} /><b>{progressPending ? '—' : certificates.length}</b><small>certificates</small></span>
            </div>
            <p className="sh-hero-source">
              <Icon name="quote" size={12} />
              <a href="/islam/sources" className="sh-source-link">Sources &amp; citations</a>
              · Every story and lesson claim carries its source label
            </p>
          </div>
          <VerseTicker />
        </div>
      </header>

      {user && cont.data?.continue && <ContinueCard data={cont.data.continue} />}

      {/* ---------------------------------------------------------------- journey */}
      <section className="sh-journey" aria-label="The six levels">
        <div className="sh-journey-head">
          <span className="sh-kicker">Your ascent</span>
          <p>Start where you stand. Climb as far as you can.</p>
        </div>
        <div className="sh-journey-rail">
          {[1, 2, 3, 4, 5, 6].map((l, i) => {
            const meta = LEVEL_META[l]
            return (
              <a
                key={l}
                href={`#level-${l}`}
                className="sh-node"
                style={{ ['--c1' as string]: meta.gradient[0], ['--c2' as string]: meta.gradient[1], ['--d' as string]: `${i * 0.06}s` }}
              >
                <span className="sh-node-ring"><b>{String(l).padStart(2, '0')}</b></span>
                <span className="sh-node-name">{meta.ar}</span>
                <span className="sh-node-en">{meta.blurb}</span>
              </a>
            )
          })}
        </div>
      </section>

      {/* ---------------------------------------------------------------- curriculum */}
      <div className="sh-section-head">
        <div>
          <span className="sh-kicker">The curriculum</span>
          <h3>Six levels, <em>one path</em></h3>
        </div>
        <p>Each level ends with a 20-question exam. Pass 16 and the certificate is yours.</p>
      </div>

      {paths.loading && <div className="skeleton" style={{ height: 220 }} />}

      <div className="sh-level-grid">
        {[1, 2, 3, 4, 5, 6].map((lvl, i) => {
          const meta = LEVEL_META[lvl]
          const mod = modules.find((m) => Number(m.slug.replace('study-level-', '')) === lvl)
          const unitIds = mod ? (levelUnits[mod.slug] ?? []) : []
          const doneCount = unitIds.filter((id) => completedUnits.has(id)).length
          const pct = unitIds.length ? Math.round((doneCount / unitIds.length) * 100) : 0
          const cert = certificates.find((c) => String((c as { metadata?: { study_level?: number } }).metadata?.study_level ?? '') === String(lvl))
          const complete = cert != null
          const imageSrc = assetUrl(LEVEL_IMAGE[lvl] || '')
          return (
            <motion.article
              key={lvl}
              id={`level-${lvl}`}
              className={`sh-level-card${complete ? ' is-complete' : ''}`}
              style={{
                ['--c1' as string]: meta.gradient[0],
                ['--c2' as string]: meta.gradient[1],
                ['--accent' as string]: meta.accent,
                ['--soft' as string]: meta.soft,
              }}
              {...motionProps}
              transition={{ duration: 0.6, delay: reduce ? 0 : i * 0.07 + 0.04, ease: [0.22, 1, 0.36, 1] }}
              whileHover={reduce ? undefined : { y: -8 }}
              whileTap={{ scale: 0.985 }}
            >
              <header className="sh-level-hero">
                {/* Level illustration — your generated art, with a CSS disc fallback */}
                <div className="sh-level-image-wrap">
                  {imageSrc ? (
                    <img
                      src={imageSrc}
                      alt={`Level ${lvl}: ${meta.name}`}
                      className="sh-level-image"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />
                  ) : (
                    <div className="sh-level-image-fallback" />
                  )}
                  <span className="sh-level-overlay" />
                </div>
                <span className="sh-level-pattern" aria-hidden="true" />
                <span className="sh-level-calligraphy" dir="rtl" lang="ar" aria-hidden="true">{meta.calligraphy}</span>
                <span className="sh-level-shine" aria-hidden="true" />
                <span className="sh-level-ghostnum" aria-hidden="true">{String(lvl).padStart(2, '0')}</span>
                <div className="sh-level-hero-top">
                  <span className="sh-level-badge">Level {String(lvl).padStart(2, '0')}</span>
                  <span className="sh-level-ar-name" dir="rtl" lang="ar">{meta.ar}</span>
                  {cert && <span className="sh-cert-chip"><Icon name="award" size={12} /> Certificate {cert.number}</span>}
                  {progress.data?.placement_level === lvl && !cert && (
                    <span className="sh-start-chip"><Icon name="compass" size={12} /> Start here</span>
                  )}
                </div>
                <div className="sh-level-hero-main">
                  <span className="sh-level-icon"><Icon name={meta.icon} size={21} /></span>
                  <div className="sh-level-hero-title">
                    <h3>{meta.name}</h3>
                    <p className="sh-level-blurb">{meta.blurb}</p>
                  </div>
                  <ProgressRing pct={pct} accent={meta.accent} size={66} />
                </div>
              </header>

              <div className="sh-level-body">
                <p className="sh-level-detail">{meta.detail}</p>

                <div className="sh-level-preview-row">
                  <span className="sh-preview-label">In this level</span>
                  {meta.preview.map((t) => <span key={t}>{t}</span>)}
                </div>

                {meta && (
                  <blockquote className="sh-level-verse">
                    <span className="sh-verse-ornament" aria-hidden="true">۞</span>
                    <p dir="rtl" lang="ar">{meta.verse.ar}</p>
                    <footer>“{meta.verse.en}” <cite>{meta.verse.ref}</cite></footer>
                  </blockquote>
                )}

                <div className="sh-level-themes">
                  {meta.themes.map((t) => <span key={t}>{t}</span>)}
                </div>

                {(levelPreview[mod?.slug ?? '']?.length ?? 0) > 0 && (
                  <p className="sh-level-preview">
                    <span>First lessons</span>
                    {levelPreview[mod?.slug ?? ''].map((t) => <em key={t}>{t}</em>)}
                  </p>
                )}

                <div className="sh-level-progress">
                  <div className="studyhub-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Level ${lvl} progress`}>
                    <motion.i
                      initial={{ width: 0 }}
                      whileInView={{ width: `${pct}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, ease: 'easeOut' }}
                    />
                  </div>
                  <span>
                    {progressPending || !unitIds.length
                      ? '— lessons'
                      : `${doneCount}/${unitIds.length} lessons · ${pct}%`}
                  </span>
                </div>

                <div className="sh-level-actions">
                  {mod && (
                    <Link to={`/islam/learn/${mod.slug}`} className="sh-level-start">
                      <span className="sh-cta-shine" aria-hidden="true" />
                      <Icon name="play" size={14} /> {doneCount > 0 ? 'Continue level' : 'Start level'}
                    </Link>
                  )}
                  <Link to={`/islam/learn/study-level-${lvl}#exam`} className="sh-level-exam">
                    <Icon name="graduation" size={14} /> Exam · 80% to pass
                  </Link>
                  {complete && lvl < 6 && (
                    <button
                      type="button"
                      className="sh-level-next"
                      onClick={() => {
                        const el = document.getElementById(`level-${lvl + 1}`)
                        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }}
                    >
                      <Icon name="arrow-right" size={13} /> Next: Level {lvl + 1}
                    </button>
                  )}
                  {complete && lvl === 6 && (
                    <button
                      type="button"
                      className="sh-level-next sh-level-next-final"
                      onClick={() => openNarrate('Hub complete', 'You have finished all six levels of the Study Hub. May Allah bless your seeking of knowledge.')}
                    >
                      <Icon name="award" size={13} /> All complete
                    </button>
                  )}
                </div>
                {complete && (
                  <p className="sh-level-done">
                    <Icon name="award" size={13} /> <strong>Level complete — certificate earned.</strong>
                    {cert && <span> Certificate no. {cert.number}</span>}
                  </p>
                )}
              </div>
            </motion.article>
          )
        })}
      </div>

      {!paths.loading && modules.length === 0 && (
        <div className="islam-empty">
          <strong>The Study Hub is being prepared</strong>
          <p>Run <code>python3 manage.py seed_study_hub</code> to plant all {studyLessonCount || 204} lessons.</p>
        </div>
      )}

      {/* ---------------------------------------------------------------- hadith */}
      <motion.section className="sh-hadith" {...motionProps} transition={{ duration: 0.7 }}>
        <span className="sh-hadith-mark" aria-hidden="true">۞</span>
        <p className="sh-hadith-ar" dir="rtl" lang="ar">{KNOWLEDGE_HADITH.ar}</p>
        <p className="sh-hadith-en">“{KNOWLEDGE_HADITH.en}”</p>
        <cite>{KNOWLEDGE_HADITH.ref}</cite>
      </motion.section>

      {/* ---------------------------------------------------------------- library */}
      <section className="sh-library" aria-label="Explore the rest of the Islam Center">
        <div className="sh-library-head">
          <span className="sh-kicker">Beyond the levels</span>
          <h3>The whole library, one tap away</h3>
        </div>
        <div className="sh-library-grid">
          {([
            ['/islam/quran', 'book-open', 'Qur’an', '114 surahs, recitation and tafsir', 'quran', 'القرآن'],
            ['/islam/hadith', 'scroll', 'Hadith', 'Collections, chain and matn', 'hadith', 'الحديث'],
            ['/islam/prophets', 'users', '25 Prophets', 'Full narrated stories', 'prophets', 'الأنبياء'],
            ['/islam/sirah', 'route', 'Seerah', 'The life of the Prophet ﷺ', 'sirah', 'السيرة'],
          ] as const).map(([to, icon, name, note, cls, ar]) => (
            <Link key={to} to={to} className={`sh-library-card sh-library-${cls}`} data-ar={ar}>
              <span className="sh-library-watermark" aria-hidden="true">{ar}</span>
              <span className="sh-library-icon"><Icon name={icon} size={19} /></span>
              <strong>{name}</strong>
              <small>{note}</small>
              <Icon name="arrow-right" size={15} />
            </Link>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------- placement */}
      <motion.section
        id="placement"
        className="sh-placement"
        aria-label="Placement test"
        {...motionProps}
        transition={{ duration: 0.65 }}
      >
        <div className="sh-placement-head">
          <div>
            <span className="sh-kicker light">Placement · 30 questions</span>
            <h3>Find your starting level</h3>
            <p className="sh-placement-lede">
              Questions adapt as you answer — right answers climb a level, wrong ones step down.
              Your starting level is the highest where you answer 3 of 4 correctly. You can always override it.
            </p>
          </div>
          <span className="sh-placement-ar" dir="rtl" lang="ar">اِبْدَأْ مِنْ حَيْثُ أَنْتَ</span>
        </div>
        <div className="sh-placement-panel">
          {user ? <PlacementTest onPlaced={() => { /* progress refreshes on next visit */ }} /> : (
            <div className="sh-placement-signin">
              <p>Sign in to save your placement, XP and certificates to your profile.</p>
              <Link to="/login" className="sh-cta"><Icon name="compass" size={15} /> Sign in and begin</Link>
            </div>
          )}
        </div>
      </motion.section>

      {/* ---------------------------------------------------------------- certificates */}
      {certificates.length > 0 && (
        <section className="studyhub-certs" aria-label="Your certificates">
          <h3><Icon name="award" size={17} /> Your certificates</h3>
          <div className="studyhub-cert-grid">
            {certificates.map((c) => (
              <article key={c.id} className="studyhub-cert namets-glass">
                <span className="sh-cert-seal" aria-hidden="true"><Icon name="graduation" size={20} /></span>
                <div>
                  <strong>{c.number}</strong>
                  <small>{c.path || `Level ${(c as { metadata?: { study_level?: number } }).metadata?.study_level ?? ''}`} · course completion · {c.status}</small>
                </div>
                {(() => {
                  const lvl = Number((c as { metadata?: { study_level?: number } }).metadata?.study_level || 0)
                  const outcomes = LEVEL_OUTCOMES[lvl] ?? []
                  return outcomes.length ? (
                    <details className="studyhub-cert-outcomes">
                      <summary>What this level certifies</summary>
                      <ul>{outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
                    </details>
                  ) : null
                })()}
              </article>
            ))}
          </div>
          <p className="studyhub-note">Certificates confirm course completion only — they make no claim to religious authority.</p>
        </section>
      )}

      {/* ---------------------------------------------------------------- floating narrate */}
      {createPortal(
        narrateOpen ? (
          <>
            <div className="sh-narrate-backdrop" onClick={() => setNarrateOpen(false)} />
            <motion.aside
              className="sh-narrate-player"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <header className="sh-narrate-head">
                <strong>{narrateLabel}</strong>
                <button type="button" className="sh-narrate-close" onClick={() => setNarrateOpen(false)}>
                  <Icon name="close" size={17} />
                </button>
              </header>
              <div className="sh-narrate-body">
                <p className="sh-narrate-text">{narrateText}</p>
              </div>
              <div className="sh-narrate-actions">
                <ListenButton
                  className="islam-btn primary"
                  label={narratePlaying ? 'Pause narration' : 'Play narration'}
                  text={narrateText}
                />
                <button type="button" className="islam-btn ghost" onClick={() => setNarrateOpen(false)}>
                  Close
                </button>
              </div>
            </motion.aside>
          </>
        ) : null,
        document.body,
      )}
    </div>
  )
}

function PlacementTest({ onPlaced }: { onPlaced?: () => void }) {
  const reduce = useReducedMotion()
  const [st, setSt] = useState<PlacementState>({
    level: 3, asked: 0, perLevel: {}, current: null, seen: [], done: false, placed: null, nextLevel: null,
  })
  const [picked, setPicked] = useState<number | null>(null)
  const [revealed, setRevealed] = useState<{ correct: boolean; correctIndex: number; explanation: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [overrideLevel, setOverrideLevel] = useState<number | null>(null)
  const [error, setError] = useState('')
  const runRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!revealed) return
    document.querySelector('.placement-reveal')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [revealed])
  useEffect(() => {
    if (st.asked === 0 || !st.current) return
    runRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [st.current?.id, st.asked])

  async function fetchQ(level: number, perLevel: PlacementState['perLevel'], asked: number, seen: number[]) {
    setBusy(true); setError(''); setPicked(null); setRevealed(null)
    try {
      const r = await apiIslam.placementQuestion(level, seen)
      if (!r.question) throw new Error('no questions')
      setSt({ level, asked, perLevel, current: r.question, seen: [...seen, r.question.id], done: false, placed: null, nextLevel: null })
    } catch (e) {
      setError('Placement questions are not seeded yet — run seed_study_hub.')
      setSt((s) => ({ ...s, current: null, done: true }))
      void e
    } finally { setBusy(false) }
  }

  useEffect(() => {
    if (!st.current && !st.done && st.asked === 0) void fetchQ(3, {}, 0, [])
  }, [])

  async function answer(idx: number) {
    if (!st.current || revealed) return
    setPicked(idx)
    setBusy(true)
    try {
      const r = await apiIslam.placementAnswer(st.current.id, idx, st.level)
      setRevealed({ correct: r.correct, correctIndex: r.correct_index, explanation: r.explanation })
      const perLevel = { ...st.perLevel }
      const cur = perLevel[st.level] ?? { correct: 0, total: 0 }
      perLevel[st.level] = { correct: cur.correct + (r.correct ? 1 : 0), total: cur.total + 1 }
      const asked = st.asked + 1
      const done = asked >= 30
      const placed = done ? placementLevel(perLevel) : null
      setSt({ ...st, perLevel, asked, done, placed: placed ?? st.placed, nextLevel: r.next_level })
      if (done) {
        void apiIslam.placementResult(placed ?? 1).catch(() => { /* optional */ })
        onPlaced?.()
      }
    } catch (e) {
      setError(String(e))
    } finally { setBusy(false) }
  }

  function nextQuestion() {
    if (!st.nextLevel || st.done) return
    void fetchQ(st.nextLevel, st.perLevel, st.asked, st.seen)
  }

  if (error && !st.current) return <p className="studyhub-error" role="alert">{error}</p>

  if (st.done) {
    const lvl = overrideLevel ?? st.placed ?? 1
    return (
      <div className="placement-done" role="status">
        <span className="placement-done-badge">Placement complete</span>
        <p className="placement-big">Start at <b>Level {st.placed ?? 1}</b></p>
        <p className="studyhub-note">{LEVEL_META[st.placed ?? 1]?.name} — {LEVEL_META[st.placed ?? 1]?.blurb}. You can start exactly there, or override below.</p>
        <div className="quran-seg" role="group" aria-label="Override starting level">
          {[1, 2, 3, 4, 5, 6].map((l) => (
            <button key={l} type="button" aria-pressed={lvl === l} className={lvl === l ? 'active' : ''} onClick={() => setOverrideLevel(l)}>{l}</button>
          ))}
        </div>
        <div className="studyhub-row">
          <Link to={`/islam/learn/study-level-${lvl}`} className="islam-btn primary">Start Level {lvl}: {LEVEL_META[lvl]?.name}</Link>
          <button type="button" className="islam-btn ghost" onClick={() => { setSt({ level: 3, asked: 0, perLevel: {}, current: null, seen: [], done: false, placed: null, nextLevel: null }); void fetchQ(3, {}, 0, []) }}>
            Retake placement
          </button>
        </div>
      </div>
    )
  }

  if (!st.current) return <p className="studyhub-note">Preparing your first question…</p>

  return (
    <div className="placement-run" ref={runRef}>
      <div className="placement-meta">
        <span>Question {st.asked + (revealed ? 0 : 1)} of 30</span>
        <span>Level {st.level}</span>
        <span>{Object.values(st.perLevel).reduce((n, s) => n + s.correct, 0)} correct</span>
      </div>
      <div className="studyhub-bar" role="progressbar" aria-valuenow={st.asked} aria-valuemin={0} aria-valuemax={30}>
        <i style={{ width: `${(st.asked / 30) * 100}%` }} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={st.current.id}
          className="placement-q"
          role="group"
          aria-labelledby="placement-question"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -12 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          <p id="placement-question" className="placement-question">{st.current.text}</p>
          <div className="placement-opts">
            {st.current.options.map((o: string, i: number) => {
              const isPicked = picked === i
              const isRight = revealed && i === revealed.correctIndex
              const isWrongPick = revealed && isPicked && !revealed.correct
              return (
                <button key={i} type="button" disabled={!!revealed || busy}
                        className={`placement-opt${isPicked ? ' picked' : ''}${isRight ? ' right' : ''}${isWrongPick ? ' wrong' : ''}`}
                        onClick={() => void answer(i)}>
                  <b>{'ABCD'[i]}</b> {o}
                </button>
              )
            })}
          </div>
        </motion.div>
      </AnimatePresence>
      {revealed && (
        <motion.div
          className={`placement-reveal ${revealed.correct ? 'ok' : 'bad'}`}
          role="status"
          initial={reduce ? false : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <strong>{revealed.correct ? '✓ Correct' : 'Not quite'}</strong>
          <p>{revealed.explanation}</p>
          {!st.done ? (
            <button type="button" className="islam-btn primary placement-next" onClick={nextQuestion} disabled={busy}>
              Next question <Icon name="arrow-right" size={16} />
            </button>
          ) : (
            <span className="placement-finishing">Working out your level…</span>
          )}
        </motion.div>
      )}
    </div>
  )
}
