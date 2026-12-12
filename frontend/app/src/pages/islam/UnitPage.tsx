import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { useCachedData } from '../../lib/cache'
import { useAuth } from '../../lib/auth'
import { apiIslam, IslamProgress } from '../../lib/islam'
import { speakHadith, stopHadithAudio, chunksOf, type NarrationVoice } from '../../lib/hadithAudio'
import { loadNarratorConfig } from './Narrator'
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

/** Image per content type — falls back to a coloured disc if missing.
 *  See Downloads/study-hub-image-prompts.md for the generation prompts. */
const CONTENT_IMAGE: Record<string, string> = {
  lesson: '/art/study-hub/lesson.png',
  reading: '/art/study-hub/reading.png',
  reflection: '/art/study-hub/reflection.png',
  practice: '/art/study-hub/practice.png',
}

const DEDICATED: Record<string, string> = {
  quran: '/islam/quran',
  hadith: '/islam/hadith',
  duas: '/islam/duas',
}

/** Turn lesson markdown into prose the narrator can read: no heading marks,
 *  no source labels, no Arabic glyphs (the English translation follows them). */
function speakable(input: string): string {
  return input
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[ar\]/gi, ' ')
    .replace(/\[[QHTC]\]/g, ' ')
    .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g, ' ')
    .replace(/[·•]/g, ', ')
    .replace(/[#*_>`|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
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
  const { user } = useAuth()
  const reduceMotion = useReducedMotion()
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

  /* Every hook below must run on both the loading and the loaded render:
     an early return above them changes the hook count and React throws
     "Rendered more hooks than during the previous render" on a cold load. */
  const narrationPreface = l
    ? speakable([l.title, l.summary, l.body_md].filter(Boolean).join('\n\n'))
    : ''

  /* Map each narration chunk to the block it lives in, so we can highlight
   * + scroll to the right place as the voice reads. */
  const blockTexts = l ? l.blocks.map((b) => speakable(
    b.kind === 'ayah' && b.ayahs?.length
      ? b.ayahs.map((a) => a.translations?.[0]?.text || '').join(' ')
      : b.kind === 'hadith' && b.hadith
        ? b.hadith.translation || ''
        : b.kind === 'dua' && b.dua
          ? [b.dua.title, b.dua.translation].filter(Boolean).join('. ')
          : (() => {
              const p = b.payload || {}
              return [p.text, p.content_summary, p.body, p.md].find(
                (v): v is string => typeof v === 'string' && v.trim().length > 0) || ''
            })(),
  )) : []
  const narrationText = [narrationPreface, ...blockTexts].filter(Boolean).join('\n\n')
  const blockBoundaries = useMemo(() => {
    const out: { start: number; end: number; blockId: number }[] = []
    let pos = narrationPreface.length ? narrationPreface.length + 2 : 0
    ;(l?.blocks ?? []).forEach((b, i) => {
      const text = blockTexts[i] ?? ''
      if (!text) return
      const id = b.id ?? i
      out.push({ start: pos, end: pos + text.length, blockId: id })
      pos += text.length + 2 // +2 for the '\n\n' separator
    })
    return out
  }, [l, blockTexts, narrationPreface])

  const [narrating, setNarrating] = useState(false)
  const [narratingBlock, setNarratingBlock] = useState<number | null>(null)
  const stopNarrateRef = useRef<(() => void) | null>(null)
  const narrateRefs = useRef<Map<number, HTMLElement>>(new Map())

  const registerNarrateRef = useCallback((id: number, el: HTMLElement | null) => {
    if (el) narrateRefs.current.set(id, el)
  }, [])

  const scrollToBlock = useCallback((id: number) => {
    const el = narrateRefs.current.get(id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  const chunkToBlock = useCallback(
    (chunkText: string, chunkIndex: number, total: number) => {
      // Find where this chunk starts in the full narration text.
      const start = narrationText.indexOf(chunkText)
      if (start < 0) return
      const boundary = blockBoundaries.find(
        (b) => start >= b.start && start < b.end
      )
      if (boundary) {
        setNarratingBlock(boundary.blockId)
        scrollToBlock(boundary.blockId)
      }
    },
    [narrationText, blockBoundaries, scrollToBlock]
  )

  const startNarrate = useCallback(() => {
    const cfg = loadNarratorConfig()
    stopNarrateRef.current = speakHadith({
      arabic: '',
      english: narrationText.slice(0, 12000),
      kind: 'en',
      rate: cfg.rate,
      englishVoice: cfg.englishVoice,
      onChunkStart: chunkToBlock,
      onDone: () => {
        stopNarrateRef.current = null
        setNarrating(false)
        setNarratingBlock(null)
      },
    })
    setNarrating(true)
    setNarratingBlock(null)
  }, [narrationText, chunkToBlock])

  const stopNarrate = useCallback(() => {
    stopNarrateRef.current?.()
    stopNarrateRef.current = null
    setNarrating(false)
    setNarratingBlock(null)
  }, [])

  const openNarrate = useCallback(() => {
    if (narrating) { stopNarrate(); return }
    startNarrate()
  }, [narrating, startNarrate, stopNarrate])

  useEffect(() => () => stopNarrate(), [stopNarrate])

  /* GSAP entrance animations for the lesson blocks. */
  useEffect(() => {
    if (reduceMotion) return
    const tl = gsap.timeline()
    tl.from('.lesson-hero > *', {
      duration: 0.7, y: 20, opacity: 0, stagger: 0.08, ease: 'power3.out',
    })
    tl.from('.islam-card.lesson-body-card, .islam-card > section', {
      duration: 0.6, y: 18, opacity: 0, stagger: 0.1, ease: 'power3.out',
    }, '-=0.5')
  }, [reduceMotion])

  async function completeLesson() {
    if (!user || !l || done || saving) return
    setSaving(true)
    setNotice('')
    try {
      const r = await apiIslam.markUnit(l.module.slug, l.slug, 'completed')
      setDone(true)
      setNotice(`+${Math.max(0, (r.xp || 0) - (progress?.xp || 0))} XP · ${r.streak || 1}-day streak`)
      setProgress((p) => p ? { ...p, xp: r.xp, streak: r.streak, completed_units: [...p.completed_units, l.id] } : p)
    } catch (e) {
      setNotice(String(e))
    } finally {
      setSaving(false)
    }
  }

  if (lesson.loading) {
    return (
      <div className="islam-fade lesson-shell">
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
      <div className="islam-fade lesson-shell">
        <strong>Lesson not found</strong>
        <p><Link to={`/islam/${moduleSlug}`}>Back to the module</Link>.</p>
      </div>
    )
  }

  const ld = l
  const sources = ld.blocks.map((b) => b.source).filter(Boolean)
  const unitList = ((moduleData.data?.units ?? []) as { slug: string; title: string }[])
  const unitIndex = unitList.findIndex((u) => u.slug === unitSlug)
  const nextUnit = unitIndex >= 0 && unitIndex < unitList.length - 1 ? unitList[unitIndex + 1] : null
  const moduleList = (modulesData.data?.results ?? []) as { slug: string; title: string }[]
  const moduleIndex = moduleList.findIndex((m) => m.slug === moduleSlug)
  const nextModule = !nextUnit && moduleIndex >= 0 && moduleIndex < moduleList.length - 1
    ? moduleList[moduleIndex + 1] : null

  return (
    <div className="islam-fade lesson-shell">
      <nav className="lesson-crumbs" aria-label="Breadcrumb">
        <Link to="/islam/learn">Learn</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/islam/${l.module.slug}`}>{l.module.title}</Link>
        <span aria-hidden="true">/</span>
        <b>{l.title}</b>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--is-faint)' }}>
          {l.est_minutes} min read
        </span>
      </nav>

      <header className="lesson-hero">
        <span className="lesson-hero-ar" aria-hidden="true">اقرأ</span>
        <span className="lesson-hero-kicker">{l.content_type} · {l.est_minutes} min read · NAMETS Study Hub</span>
        <h1>{l.title}</h1>
        {l.summary && <p className="lesson-hero-lede">{l.summary}</p>}
        <div className="islam-chip-row lesson-hero-chips">
          {done && <span className="islam-chip accent"><Icon name="check" size={12} /> Completed</span>}
          {progress && <span className="islam-chip">{progress.xp} XP · level {progress.level}</span>}
          {progress && <span className="islam-chip">{progress.streak}-day streak</span>}
          {sources.map((s, i) => (
            <span key={i} className="islam-chip gold">
              <Icon name="quote" size={11} /> {s!.citation}
            </span>
          ))}
        </div>
        <div className="lesson-hero-actions">
          <button
            type="button"
            className="islam-btn ghost light"
            onClick={openNarrate}
            aria-pressed={narrating}
            title={narrating ? 'Stop narration' : 'Narrate this lesson'}
          >
            <Icon name={narrating ? 'pause' : 'volume'} size={15} />
            {narrating ? 'Stop narration' : 'Narrate this lesson'}
          </button>
          <Link to={`/islam/${l.module.slug}`} className="islam-btn ghost light">
            <Icon name="arrow-left" size={15} /> All lessons in this module
          </Link>
        </div>
      </header>

      {l.body_md && (
        <section className="islam-card lesson-body-card">
          <Markdown text={l.body_md} />
        </section>
      )}

      {l.blocks.map((b, bi) => {
        const blockId = b.id ?? bi
        if (b.kind === 'ayah' && b.ayahs?.length) {
          return (
            <section
              key={blockId}
              className="islam-card ayah-block"
              style={{ padding: '24px 28px', marginBottom: 16 }}
              ref={(el) => registerNarrateRef(blockId, el)}
              data-narrate={narratingBlock === blockId}
            >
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
            <section
              key={blockId}
              className="islam-card hadith-block"
              style={{ padding: '24px 28px', marginBottom: 16 }}
              ref={(el) => registerNarrateRef(blockId, el)}
              data-narrate={narratingBlock === blockId}
            >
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
            <section
              key={blockId}
              className="islam-card dua-block"
              style={{ padding: '24px 28px', marginBottom: 16 }}
              ref={(el) => registerNarrateRef(blockId, el)}
              data-narrate={narratingBlock === blockId}
            >
              <h3 style={{ marginBottom: 10 }}>{b.dua.title}</h3>
              <div className="arabic small" dir="rtl">{b.dua.arabic}</div>
              {b.dua.translation && <p className="translation muted" style={{ marginTop: 10 }}>{b.dua.translation}</p>}
            </section>
          )
        }
        if ((b.kind === 'callout' || b.kind === 'markdown') && typeof b.payload?.text === 'string') {
          return (
            <section
              key={blockId}
              className={`${b.kind === 'callout' ? 'islam-note' : 'islam-card'} callout-block`}
              style={{ marginBottom: 16, padding: '18px 22px' }}
              ref={(el) => registerNarrateRef(blockId, el)}
              data-narrate={narratingBlock === blockId}
            >
              {b.kind === 'callout' && <Icon name="info" size={17} />}
              <Markdown text={b.payload.text as string} />
            </section>
          )
        }
        if (b.media) {
          return (
            <figure
              key={blockId}
              className="islam-card media-block"
              style={{ padding: 16, marginBottom: 16 }}
              ref={(el) => registerNarrateRef(blockId, el)}
              data-narrate={narratingBlock === blockId}
            >
              {b.media.kind === 'image' && (
                <img
                  src={b.media.url}
                  alt={b.media.alt || ''}
                  loading="lazy"
                  style={{ borderRadius: 12, width: '100%', height: 'auto', display: 'block' }}
                />
              )}
              {b.media.kind === 'audio' && <audio controls src={b.media.url} style={{ width: '100%' }} />}
              {(b.media.credit || b.media.license) && (
                <figcaption style={{ fontSize: 11.5, color: 'var(--is-faint)', marginTop: 8 }}>
                  {b.media.credit}{b.media.license ? ` · ${b.media.license}` : ''}
                </figcaption>
              )}
            </figure>
          )
        }
        const p = (b.payload || {}) as Record<string, unknown>
        const text = [p.text, p.content_summary, p.body, p.md].find(
          (v): v is string => typeof v === 'string' && v.trim().length > 0)
        if (text) {
          const heading = [p.subbab, p.heading, p.title].find(
            (v): v is string => typeof v === 'string' && v.trim().length > 0)
          return (
            <section
              key={blockId}
              className="islam-card prose-block"
              style={{ marginBottom: 16, padding: '24px 28px' }}
              ref={(el) => registerNarrateRef(blockId, el)}
              data-narrate={narratingBlock === blockId}
            >
              {heading && <h3 style={{ margin: '0 0 12px' }}>{heading}</h3>}
              <Markdown text={text} />
            </section>
          )
        }
        return null
      })}

      {l.quiz && (
        <LessonQuiz
          moduleSlug={l.module.slug}
          unitSlug={l.slug}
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

      {/* Floating narrate player for this lesson — highlights + scrolls as it reads. */}
      {narrating && (
        <>
          <div className="sh-narrate-backdrop" onClick={stopNarrate} />
          <motion.aside
            className="sh-narrate-player sh-narrate-player-lesson"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <header className="sh-narrate-head">
              <strong>{ld.title}</strong>
              <button type="button" className="sh-narrate-close" onClick={stopNarrate}>
                <Icon name="close" size={17} />
              </button>
            </header>
            <div className="sh-narrate-body">
              <p className="sh-narrate-text">
                {narrationText.length > 900 ? narrationText.slice(0, 900) + '…' : narrationText}
              </p>
              {narratingBlock == null ? (
                <p className="sh-narrate-hint" style={{ marginTop: 10, fontSize: 11.5, color: 'var(--is-faint)' }}>
                  Preparing the voice… the first line begins in a few seconds.
                </p>
              ) : (
                <p className="sh-narrate-hint" style={{ marginTop: 10, fontSize: 11.5, color: 'var(--is-faint)' }}>
                  Reading: <strong>block {narratingBlock}</strong> — highlight follows above.
                </p>
              )}
            </div>
            <div className="sh-narrate-actions">
              <button type="button" className="islam-btn ghost" onClick={stopNarrate}>
                {narrating ? 'Stop' : 'Close'}
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </div>
  )
}
