import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { useCachedData } from '../../lib/cache'
import { useAuth } from '../../lib/auth'
import { apiIslam, IslamProgress, IslamVideoItem, ReadingPosition } from '../../lib/islam'
import {
  localPosition, makePosition, saveReadingPosition, saveReadingPositionOnHide,
} from '../../lib/progress'
import { speakHadith, stopHadithAudio, chunkSpansOf, narrationUrls, ENGLISH_VOICES, type NarrationVoice } from '../../lib/hadithAudio'
import { prefetchAudio } from '../../lib/audioStore'
import { flushPlayback, loadPlayback, savePlayback } from '../../lib/playback'
import { scrollElementIntoView } from '../../lib/scrollMemory'
import { loadNarratorConfig, saveNarratorConfig } from './Narrator'
import Icon from './Icon'
import Markdown from './Markdown'
import LessonQuiz from './LessonQuiz'
import ListenButton from './ListenButton'
import NarrationProgressRing from './NarrationProgressRing'
import {
  KNOWLEDGE_HADITH, LEVEL_IMAGE, LEVEL_META, LEVEL_OUTCOMES,
} from './studyHubContent'
import { assetUrl } from './storyLoader'
import { TutorialVideoCard, VideoModal } from '../../components/VideoKit'

const NARRATE_SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3]

interface ModuleUnit {
  id: number
  slug: string
  title: string
  summary: string
  content_type: string
  est_minutes: number
  language: string
}

interface LessonSection {
  id: string
  title: string
  kind: 'opening' | 'core' | 'sunnah' | 'mistake' | 'practice' | 'check' | 'deeper' | 'prose'
  md: string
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

function sectionKind(title: string): LessonSection['kind'] {
  const t = title.toLowerCase()
  if (/sunnah|hadith/.test(t)) return 'sunnah'
  if (/mistake|misconception|warning/.test(t)) return 'mistake'
  if (/practice|rhythm|apply|this week/.test(t)) return 'practice'
  if (/check yourself|review|test yourself|questions/.test(t)) return 'check'
  if (/going deeper|further reading|sources/.test(t)) return 'deeper'
  if (/before you begin|opening|invitation/.test(t)) return 'opening'
  if (/heart|question|belongs|changes|why|read the/.test(t)) return 'core'
  return 'prose'
}

/** Split the lesson body at H2 boundaries; the opening block keeps its H3. */
function parseLessonSections(md: string): LessonSection[] {
  if (!md.trim()) return []
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const raw: { title: string; body: string[] }[] = []
  let current: { title: string; body: string[] } = { title: '', body: [] }
  for (const line of lines) {
    if (line.startsWith('## ')) {
      raw.push(current)
      current = { title: line.slice(3).trim(), body: [] }
    } else {
      current.body.push(line)
    }
  }
  raw.push(current)
  return raw
    .map((s, i) => {
      let title = s.title
      let body = s.body.join('\n').trim()
      if (!title) {
        const h3 = body.match(/^###\s+(.+)$/m)
        title = h3?.[1]?.trim() ?? 'Before you begin'
        if (h3) body = body.replace(/^###\s+.+\n?/m, '').trim()
      }
      return { id: `lesson-sec-${i}`, title, md: body, kind: sectionKind(title) }
    })
    .filter((s) => s.md.length > 0)
}

const BLOCK_ICON: Record<LessonSection['kind'], string> = {
  opening: 'sparkle',
  core: 'book-open',
  sunnah: 'scroll',
  mistake: 'info',
  practice: 'hands',
  check: 'check',
  deeper: 'compass',
  prose: 'book',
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
  const isExamOnly = l?.content_type === 'quiz'
  const [resume, setResume] = useState<ReadingPosition | null>(null)
  const [resumeDismissed, setResumeDismissed] = useState(false)
  const [glossaryTerm, setGlossaryTerm] = useState<{ term: string; definition: string } | null>(null)
  // Opening a lesson must not overwrite a saved cursor with "0% at the top".
  // Only start syncing after the reader has actually moved the page.
  const engagedRef = useRef(false)

  useEffect(() => {
    setDone(false)
    setResume(null)
    setResumeDismissed(false)
    setGlossaryTerm(null)
    engagedRef.current = false
  }, [unitSlug])

  useEffect(() => {
    const local = localPosition(`${moduleSlug}/${unitSlug}`)
    if (local && local.percent > 0.02) setResume(local)
  }, [moduleSlug, unitSlug])

  useEffect(() => {
    if (!user || !lid) { setProgress(null); return }
    let alive = true
    apiIslam.progress().then((p) => {
      if (!alive) return
      setProgress(p)
      if (p.completed_units.includes(lid)) setDone(true)
      const saved = (p.positions ?? []).find(
        (row) => row.module === moduleSlug && row.slug === unitSlug,
      )?.position as ReadingPosition | undefined
      const local = localPosition(`${moduleSlug}/${unitSlug}`) ?? undefined
      // Prefer the furthest point: a stale "top of page" cursor from another
      // tab must not hide a real position from this device (or vice versa).
      const best = [saved, local]
        .filter((pos): pos is ReadingPosition => !!pos && typeof pos.percent === 'number')
        .sort((a, b) => b.percent - a.percent)[0]
      if (best && best.percent > 0.02) setResume(best)
    }).catch(() => { /* progress is optional */ })
    return () => { alive = false }
  }, [user, lid, moduleSlug, unitSlug])

  /* A passed quiz already marks the unit complete server-side. Reflect it
     immediately instead of leaving the "Mark complete" card behind. */
  useEffect(() => {
    if (!l?.slug) return
    const onCompleted = (event: Event) => {
      const detail = (event as CustomEvent<{ unit?: string }>).detail
      if (detail?.unit === l.slug) setDone(true)
    }
    window.addEventListener('namets:unit-completed', onCompleted)
    return () => window.removeEventListener('namets:unit-completed', onCompleted)
  }, [l?.slug])

  /* Sections are parsed from the body so the page can give each one its own
     card, icon and outline entry — and so narration can follow them. */
  const sections = useMemo(() => parseLessonSections(l?.body_md ?? ''), [l?.body_md])
  const [playingVideo, setPlayingVideo] = useState<IslamVideoItem | null>(null)
  const level = useMemo(() => {
    const m = moduleSlug.match(/study-level-(\d+)/)
    return m ? Math.min(6, Math.max(1, Number(m[1]))) : 1
  }, [moduleSlug])
  const meta = LEVEL_META[level] ?? LEVEL_META[1]
  const heroImage = assetUrl(LEVEL_IMAGE[level] ?? LEVEL_IMAGE[1])
  const isStudyLevel = /^study-level-\d+$/.test(moduleSlug)
  const backHref = isStudyLevel ? `/islam/learn/${moduleSlug}` : `/islam/${moduleSlug}`

  /* Reading progress + active section, for the top rail and side outline. */
  const [readPct, setReadPct] = useState(0)
  const [activeSection, setActiveSection] = useState<string | null>(sections[0]?.id ?? null)
  useEffect(() => {
    setActiveSection(sections[0]?.id ?? null)
  }, [sections])
  useEffect(() => {
    if (!sections.length) return
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        if (window.scrollY > 0) engagedRef.current = true
        const max = document.documentElement.scrollHeight - window.innerHeight
        setReadPct(max > 0 ? Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100))) : 0)
        let current = sections[0]?.id ?? null
        for (const s of sections) {
          const el = document.getElementById(s.id)
          if (el && el.getBoundingClientRect().top <= 200) current = s.id
        }
        setActiveSection(current)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [sections])

  const jumpToSection = useCallback((id: string) => {
    const el = document.getElementById(id)
    if (el) scrollElementIntoView(el, { block: 'start' })
  }, [])

  /* The reading cursor is a section anchor plus a percent, not a pixel
     offset: font size and viewport differ between devices. It is saved to
     the profile every twenty seconds and again when the tab is hidden. */
  const buildPosition = useCallback((): ReadingPosition | null => {
    if (!sections.length) return null
    const index = Math.max(0, sections.findIndex((s) => s.id === activeSection))
    const section = sections[index] ?? sections[0]
    if (!section) return null
    return makePosition({
      section: section.id,
      sectionTitle: section.title,
      sectionIndex: index,
      percent: readPct,
      offset: window.scrollY,
    })
  }, [sections, activeSection, readPct])
  const buildPositionRef = useRef(buildPosition)
  useEffect(() => { buildPositionRef.current = buildPosition }, [buildPosition])

  useEffect(() => {
    if (!user || !l || isExamOnly) return
    const timer = window.setInterval(() => {
      if (!engagedRef.current) return
      const pos = buildPositionRef.current()
      if (pos) void saveReadingPosition(moduleSlug, unitSlug, pos)
    }, 20_000)
    const flushHide = () => {
      if (!engagedRef.current) return
      const pos = buildPositionRef.current()
      if (pos) saveReadingPositionOnHide(moduleSlug, unitSlug, pos)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushHide()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flushHide)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flushHide)
    }
  }, [user, l, moduleSlug, unitSlug, isExamOnly])

  /* Every hook below must run on both the loading and the loaded render:
     an early return above them changes the hook count and React throws
     "Rendered more hooks than during the previous render" on a cold load. */
  const narrationPreface = l
    ? speakable([l.title, l.summary].filter(Boolean).join('\n\n'))
    : ''
  const sectionTexts = useMemo(() => sections.map((s) => speakable(s.md)), [sections])
  const blockTexts = useMemo(() => (l ? l.blocks.map((b) => speakable(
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
  )) : []), [l])
  const narrationText = useMemo(
    () => [narrationPreface, ...sectionTexts, ...blockTexts].filter(Boolean).join('\n\n'),
    [narrationPreface, sectionTexts, blockTexts],
  )

  interface Boundary { start: number; end: number; id: string; label: string }
  const blockBoundaries = useMemo(() => {
    const out: Boundary[] = []
    let pos = narrationPreface.length ? narrationPreface.length + 2 : 0
    sections.forEach((s, i) => {
      const text = sectionTexts[i] ?? ''
      if (!text) return
      out.push({ start: pos, end: pos + text.length, id: s.id, label: s.title })
      pos += text.length + 2
    })
    ;(l?.blocks ?? []).forEach((b, i) => {
      const text = blockTexts[i] ?? ''
      if (!text) return
      out.push({ start: pos, end: pos + text.length, id: `lesson-block-${b.id ?? i}`, label: 'Source excerpt' })
      pos += text.length + 2
    })
    return out
  }, [l, sections, sectionTexts, blockTexts, narrationPreface])

  const [narrating, setNarrating] = useState(false)
  const [narratePaused, setNarratePaused] = useState(false)
  const [narratingBlock, setNarratingBlock] = useState<string | null>(null)
  const [narratingText, setNarratingText] = useState<string | null>(null)
  const [narrateProgress, setNarrateProgress] = useState({ index: 0, total: 0 })
  const [narrateRatio, setNarrateRatio] = useState(0)
  const [narrateLabel, setNarrateLabel] = useState('Lesson narration')
  const [narrateOpen, setNarrateOpen] = useState(false)
  const [narrateRate, setNarrateRate] = useState(() => loadNarratorConfig().rate || 1)
  const [narrateVoiceId, setNarrateVoiceId] = useState(() => loadNarratorConfig().englishVoice?.id || '')
  const [userTouching, setUserTouching] = useState(false)
  const [narrateBuffering, setNarrateBuffering] = useState(false)
  const [voiceLoad, setVoiceLoad] = useState<{ voiceId: string; pct: number } | null>(null)
  const exactPosRef = useRef<{
    chunk: number; offset: number; chunkRatio: number; charOffset: number; ratio: number; voiceId?: string
  } | null>(null)
  const voiceLoadTokenRef = useRef(0)
  const lastExactSaveRef = useRef(0)
  const stopNarrateRef = useRef<(() => void) | null>(null)
  const narrateRefs = useRef<Map<string, HTMLElement>>(new Map())
  const touchTimerRef = useRef<number>(0)

  const narratorVoices = ENGLISH_VOICES
  const activeNarrateVoice = useMemo(
    () => narratorVoices.find((v) => v.id === narrateVoiceId) || narratorVoices[0] || loadNarratorConfig().englishVoice,
    [narratorVoices, narrateVoiceId],
  )

  const registerNarrateRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) narrateRefs.current.set(id, el)
  }, [])

  // Pause auto-scroll while the user is touching/scrolling the page.
  useEffect(() => {
    const onTouchStart = () => { window.clearTimeout(touchTimerRef.current); setUserTouching(true) }
    const onTouchEnd = () => { window.clearTimeout(touchTimerRef.current); touchTimerRef.current = window.setTimeout(() => setUserTouching(false), 1200) }
    const onWheel = () => { setUserTouching(true); window.clearTimeout(touchTimerRef.current); touchTimerRef.current = window.setTimeout(() => setUserTouching(false), 1200) }
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('wheel', onWheel)
      window.clearTimeout(touchTimerRef.current)
    }
  }, [])

  const userTouchingRef = useRef(false)
  useEffect(() => { userTouchingRef.current = userTouching }, [userTouching])

  const scrollToBlock = useCallback((id: string, force = false) => {
    if (!force && userTouchingRef.current) return
    const el = narrateRefs.current.get(id)
    if (el) scrollElementIntoView(el, { block: 'center' })
  }, [])

  // The speech queue chunks with the selected voice's own limit (Aura 320,
  // Google 190). Chunk here with the same limit or the follow cursor and the
  // seek slider would drift for Aura voices.
  const allChunks = useMemo(
    () => chunkSpansOf(narrationText.slice(0, 16000), activeNarrateVoice?.maxChunk ?? 190),
    [narrationText, activeNarrateVoice],
  )
  const totalChunks = allChunks.length || 1

  // Map a section to the first chunk index that falls inside it.
  const sectionCheckpoints = useMemo(() => {
    const points: { id: string; label: string; chunkIndex: number }[] = []
    for (const b of blockBoundaries) {
      let chunkIndex = allChunks.findIndex((c) => c.start >= b.start)
      if (chunkIndex < 0) chunkIndex = Math.max(0, totalChunks - 1)
      points.push({ id: b.id, label: b.label, chunkIndex })
    }
    // ensure first is 0
    if (points.length && points[0].chunkIndex !== 0) points[0].chunkIndex = 0
    return points
  }, [blockBoundaries, allChunks, totalChunks])

  const allChunksRef = useRef(allChunks)
  const blockBoundariesRef = useRef(blockBoundaries)
  const narratingBlockRef = useRef<string | null>(null)
  useEffect(() => { allChunksRef.current = allChunks }, [allChunks])
  useEffect(() => { blockBoundariesRef.current = blockBoundaries }, [blockBoundaries])

  const playbackKey = `${moduleSlug}/${unitSlug}`
  const [offline, setOffline] = useState<{ done: number; total: number } | null>(null)
  const resumeLoadedRef = useRef('')
  const resumeTokenRef = useRef(0)
  const userNarratedRef = useRef(false)

  const offlinePct = offline && offline.total
    ? Math.min(100, Math.round((offline.done / offline.total) * 100))
    : 0

  /* Warm the whole lesson's narration straight away. This runs in the
   * background while the reader is still scrolling; nothing waits for it. */
  useEffect(() => {
    if (!narrationText.trim()) return
    const urls = narrationUrls(narrationText.slice(0, 16000), activeNarrateVoice)
    if (!urls.length) return
    let alive = true
    setOffline({ done: 0, total: urls.length })
    void prefetchAudio(urls, {
      concurrency: 2,
      onProgress: (p) => {
        if (alive) setOffline({ done: p.done + p.failed, total: p.total })
      },
    }).then((p) => {
      if (alive) setOffline({ done: p.done + p.failed, total: p.total })
    })
    return () => { alive = false }
  }, [narrationText, activeNarrateVoice])

  const saveNarratePosition = useCallback((chunkIndex: number, exact?: {
    offset?: number; chunkRatio?: number; charOffset?: number; ratio?: number; voiceId?: string
  }) => {
    const span = allChunksRef.current[chunkIndex]
    const boundary = span
      ? blockBoundariesRef.current.find((b) => span.start >= b.start && span.start < b.end)
      : null
    savePlayback('study', playbackKey, {
      chunk: chunkIndex,
      section: boundary?.id ?? '',
      label: boundary?.label ?? '',
      total: allChunksRef.current.length,
      offset: Math.max(0, Number(exact?.offset) || 0),
      chunkRatio: Math.max(0, Math.min(1, Number(exact?.chunkRatio) || 0)),
      charOffset: Math.max(0, Math.floor(Number(exact?.charOffset) || 0)),
      ratio: Math.max(0, Math.min(1, Number(exact?.ratio) || 0)),
      voiceId: exact?.voiceId ?? '',
    })
  }, [playbackKey])

  /* Restore the exact chunk + mid-word offset from the database/local copy.
   * It opens paused so autoplay policies never fight the reader; pressing
   * play continues at the very word where narration stopped. */
  useEffect(() => {
    if (!narrationText.trim() || !allChunks.length || resumeLoadedRef.current === playbackKey) return
    const token = ++resumeTokenRef.current
    let alive = true
    void loadPlayback('study', playbackKey).then((stop) => {
      if (!alive || token !== resumeTokenRef.current || userNarratedRef.current) return
      if (resumeLoadedRef.current === playbackKey) return
      if (!stop) return
      const chunk = Number(stop.position.chunk)
      const offset = Math.max(0, Number(stop.position.offset) || 0)
      const chunkRatio = Math.max(0, Math.min(1, Number(stop.position.chunkRatio) || 0))
      const charOffset = Math.max(0, Math.floor(Number(stop.position.charOffset) || 0))
      const ratio = Math.max(0, Math.min(1, Number(stop.position.ratio) || 0))
      if (!Number.isFinite(chunk) || (chunk <= 0 && offset <= 0 && charOffset <= 0 && ratio <= 0)) {
        resumeLoadedRef.current = playbackKey
        return
      }
      resumeLoadedRef.current = playbackKey
      const clamped = Math.max(0, Math.min(totalChunks - 1, Math.floor(chunk)))
      const span = allChunks[clamped]
      const boundary = span
        ? blockBoundaries.find((b) => span.start >= b.start && span.start < b.end)
        : null
      exactPosRef.current = {
        chunk: clamped,
        offset,
        chunkRatio,
        charOffset: charOffset || (span ? span.start : 0),
        ratio,
        voiceId: typeof stop.position.voiceId === 'string' && stop.position.voiceId
          ? stop.position.voiceId
          : activeNarrateVoice?.id,
      }
      setNarrateProgress({ index: clamped, total: totalChunks })
      setNarrating(false)
      setNarratePaused(true)
      setNarrateOpen(false)
      setNarratingText(span?.text ?? null)
      if (boundary) {
        setNarratingBlock(boundary.id)
        setNarrateLabel(boundary.label)
        narratingBlockRef.current = boundary.id
      }
    })
    return () => { alive = false }
  }, [playbackKey, narrationText, totalChunks, allChunks, blockBoundaries, activeNarrateVoice, user?.email])

  useEffect(() => () => {
    flushPlayback('study', playbackKey)
  }, [playbackKey])

  const chunkToBlock = useCallback(
    (chunkIndex: number, total: number, sourceStart?: number, exact?: {
      chunk?: number; offset?: number; chunkRatio?: number; charOffset?: number; ratio?: number; voiceId?: string
    }) => {
      setNarrateProgress({ index: chunkIndex, total })
      setNarrateRatio(0)
      const span = allChunksRef.current[chunkIndex]
      const at = sourceStart ?? span?.start ?? 0
      const boundary = blockBoundariesRef.current.find((b) => at >= b.start && at < b.end)
      if (boundary) {
        if (narratingBlockRef.current !== boundary.id) {
          narratingBlockRef.current = boundary.id
          scrollToBlock(boundary.id)
        }
        setNarratingBlock(boundary.id)
        setNarrateLabel(boundary.label)
      }
      if (span) setNarratingText(span.text)
      saveNarratePosition(chunkIndex, exact)
    },
    [scrollToBlock, saveNarratePosition],
  )

  const stopNarrate = useCallback((keepPaused = false) => {
    // speakHadith emits its final position synchronously on stop, so the
    // exact mid-word checkpoint is already captured when we tear down.
    stopNarrateRef.current?.()
    stopNarrateRef.current = null
    stopHadithAudio()
    if (keepPaused && exactPosRef.current) {
      // Flush the exact pause point immediately: the throttled progress save
      // can be up to 800ms behind when the reader pauses mid-word.
      const exact = exactPosRef.current
      saveNarratePosition(exact.chunk, exact)
    }
    if (!keepPaused) {
      voiceLoadTokenRef.current += 1
      setVoiceLoad(null)
    }
    setNarrating(false)
    setNarratePaused(keepPaused)
    setNarratingText(null)
    setNarrateBuffering(false)
    narratingBlockRef.current = null
    if (!keepPaused) {
      setNarratingBlock(null)
      setNarrateOpen(false)
      setNarrateRatio(0)
      exactPosRef.current = null
    }
  }, [saveNarratePosition])

  /* Follow the spoken sentence itself, not just the section: find the block
     Markdown highlighted for the current chunk and glide it to the middle of
     the viewport. Touch/wheel pauses this so the reader stays in control. */
  const lastFollowElRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!narratingBlock || !narratingText) return
    const sectionEl = narrateRefs.current.get(narratingBlock)
    if (!sectionEl) return
    const target = sectionEl.querySelector('.md-follow') as HTMLElement | null
    if (!target || lastFollowElRef.current === target) return
    if (userTouchingRef.current) return
    lastFollowElRef.current = target
    scrollElementIntoView(target, { block: 'center' })
  }, [narratingBlock, narratingText])

  const startNarrateAt = useCallback((chunkIndex: number, opts?: {
    rate?: number
    voiceId?: string
    offsetSeconds?: number
    offsetRatio?: number
    charOffset?: number
    fresh?: boolean
  }) => {
    userNarratedRef.current = true
    const rate = opts?.rate ?? narrateRate
    const voice = narratorVoices.find((v) => v.id === (opts?.voiceId ?? narrateVoiceId)) || activeNarrateVoice
    const cfgBase = loadNarratorConfig()
    const fullText = narrationText.slice(0, 16000)
    // Chunk with the target voice's own limit so offsets never drift when the
    // voice (and therefore the chunk boundaries) changes.
    const voiceChunks = chunkSpansOf(fullText, voice.maxChunk ?? 190)
    const totalVoiceChunks = voiceChunks.length || 1
    let targetChunk = Math.max(0, Math.min(totalVoiceChunks - 1, Math.floor(chunkIndex)))
    let offsetSeconds = opts?.offsetSeconds ?? 0
    let offsetRatio = opts?.offsetRatio ?? 0
    const exact = opts?.fresh ? null : exactPosRef.current
    if (opts?.fresh) {
      exactPosRef.current = {
        chunk: targetChunk,
        offset: offsetSeconds,
        chunkRatio: offsetRatio,
        charOffset: opts?.charOffset ?? (voiceChunks[targetChunk]?.start ?? 0),
        ratio: 0,
        voiceId: voice.id,
      }
    } else if (exact && offsetSeconds === 0 && offsetRatio === 0) {
      if (exact.voiceId === voice.id && exact.chunk === targetChunk) {
        offsetSeconds = exact.offset
        offsetRatio = exact.chunkRatio
      } else if (exact.charOffset > 0) {
        const charAt = Math.max(0, Math.min(Math.max(0, fullText.length - 1), exact.charOffset))
        let ci = voiceChunks.findIndex((s) => charAt >= s.start && charAt < s.end)
        if (ci < 0) ci = Math.min(totalVoiceChunks - 1, targetChunk)
        targetChunk = ci
        const sp = voiceChunks[ci]
        offsetRatio = sp && sp.end > sp.start ? Math.min(1, Math.max(0, (charAt - sp.start) / (sp.end - sp.start))) : 0
      }
    }
    const offset = voiceChunks[targetChunk]?.start ?? 0
    const textFrom = fullText.slice(offset)
    if (!textFrom.trim()) return
    stopNarrateRef.current?.()
    const myVoice = voice
    const baseChunk = targetChunk
    let lastSaved = 0
    stopNarrateRef.current = speakHadith({
      arabic: '',
      english: textFrom,
      kind: 'en',
      rate,
      englishVoice: voice,
      arabicVoice: cfgBase.arabicVoice,
      startChunk: 0,
      startOffsetSeconds: offsetSeconds,
      startOffsetRatio: offsetRatio,
      onChunkStart: (chunkText, idx, total) => {
        // idx is relative to textFrom; map back to the full-lesson chunk list.
        const local = voiceChunks[idx]
        const resumingMidChunk = idx === 0 && (offsetSeconds > 0 || offsetRatio > 0)
          ? exactPosRef.current
          : null
        chunkToBlock(
          baseChunk + idx,
          Math.max(totalVoiceChunks, baseChunk + total),
          local ? offset + local.start : undefined,
          resumingMidChunk ?? undefined,
        )
        if (!exactPosRef.current || exactPosRef.current.voiceId !== myVoice.id) {
          exactPosRef.current = {
            chunk: baseChunk + idx,
            offset: idx === 0 ? offsetSeconds : 0,
            chunkRatio: idx === 0 ? offsetRatio : 0,
            charOffset: local ? offset + local.start : offset,
            ratio: (baseChunk + idx) / totalVoiceChunks,
            voiceId: myVoice.id,
          }
        }
      },
      onPosition: (idx, _total, currentTime, duration) => {
        if (idx < 0) return
        const local = voiceChunks[idx]
        if (!local) return
        const ct = currentTime ?? 0
        const dur = duration && duration > 0 ? duration : 0
        const chunkRatio = dur > 0 ? Math.min(1, Math.max(0, ct / dur)) : 0
        setNarrateRatio(chunkRatio)
        const absStart = offset + local.start
        const charOffset = Math.min(fullText.length, absStart + (dur > 0 ? chunkRatio * (local.end - local.start) : 0))
        const globalChunk = baseChunk + idx
        exactPosRef.current = {
          chunk: globalChunk,
          offset: ct,
          chunkRatio,
          charOffset,
          ratio: Math.min(1, (globalChunk + chunkRatio) / Math.max(1, totalVoiceChunks)),
          voiceId: myVoice.id,
        }
        const now = Date.now()
        if (now - lastSaved > 800) {
          lastSaved = now
          saveNarratePosition(globalChunk, exactPosRef.current)
        }
      },
      onBuffering: (on) => setNarrateBuffering(on),
      onDone: () => {
        stopNarrateRef.current = null
        exactPosRef.current = null
        setNarrating(false)
        setNarratePaused(false)
        setNarrateBuffering(false)
        setNarratingBlock(null)
        setNarratingText(null)
        setNarrateRatio(0)
        narratingBlockRef.current = null
        setNarrateOpen(false)
      },
    })
    setNarrateProgress({ index: targetChunk, total: totalVoiceChunks })
    setNarrating(true)
    setNarratePaused(false)
  }, [narrateRate, narrateVoiceId, narratorVoices, activeNarrateVoice, narrationText, chunkToBlock, saveNarratePosition])

  const openNarrate = useCallback(() => {
    if (voiceLoad) return
    if (narrating) { stopNarrate(true); return }
    startNarrateAt(narratePaused ? narrateProgress.index : 0)
  }, [voiceLoad, narrating, narratePaused, narrateProgress.index, startNarrateAt, stopNarrate])

  const seekNarrate = useCallback((chunkIndex: number) => {
    userNarratedRef.current = true
    const clamped = Math.max(0, Math.min(totalChunks - 1, chunkIndex))
    setNarrateProgress((p) => ({ ...p, index: clamped, total: totalChunks }))
    const span = allChunks[clamped]
    exactPosRef.current = {
      chunk: clamped,
      offset: 0,
      chunkRatio: 0,
      charOffset: span?.start ?? 0,
      ratio: clamped / Math.max(1, totalChunks),
      voiceId: activeNarrateVoice?.id,
    }
    if (narrating) {
      startNarrateAt(clamped, { fresh: true })
    } else {
      // move marker while paused/stopped
      const boundary = span ? blockBoundaries.find((b) => span.start >= b.start && span.start < b.end) : null
      if (boundary) {
        setNarratingBlock(boundary.id)
        setNarrateLabel(boundary.label)
        narratingBlockRef.current = boundary.id
        setNarratingText(span?.text ?? null)
      }
      saveNarratePosition(clamped)
      setNarratePaused(true)
    }
  }, [narrating, startNarrateAt, totalChunks, allChunks, blockBoundaries, saveNarratePosition, activeNarrateVoice])

  const nextSection = useCallback(() => {
    const cur = narrateProgress.index
    const next = sectionCheckpoints.find((p) => p.chunkIndex > cur + 1)
    if (next) { seekNarrate(next.chunkIndex); scrollToBlock(next.id, true) }
  }, [narrateProgress.index, sectionCheckpoints, seekNarrate, scrollToBlock])

  const prevSection = useCallback(() => {
    const cur = narrateProgress.index
    const prev = [...sectionCheckpoints].reverse().find((p) => p.chunkIndex < cur - 1)
    seekNarrate(prev ? prev.chunkIndex : 0)
    if (prev) scrollToBlock(prev.id, true)
  }, [narrateProgress.index, sectionCheckpoints, seekNarrate, scrollToBlock])

  const changeRate = useCallback((rate: number) => {
    setNarrateRate(rate)
    const cfg = loadNarratorConfig(); saveNarratorConfig({ ...cfg, rate } as any)
    if (narrating) startNarrateAt(narrateProgress.index, { rate })
  }, [narrating, narrateProgress.index, startNarrateAt])

  const changeVoice = useCallback((voiceId: string) => {
    const v = narratorVoices.find((x) => x.id === voiceId)
    if (!v) return
    if (voiceLoad) return
    const wasActive = narrating || narratePaused
    const token = ++voiceLoadTokenRef.current
    // Capture the exact word where the old voice is stopping.
    stopNarrateRef.current?.()
    stopNarrateRef.current = null
    stopHadithAudio()
    setNarrating(false)
    setNarrateBuffering(false)
    if (wasActive) setNarratePaused(true)
    const captured = exactPosRef.current
    setNarrateVoiceId(voiceId)
    const cfg = loadNarratorConfig(); saveNarratorConfig({ ...cfg, englishVoice: v } as any)
    if (!wasActive) return
    const urls = narrationUrls(narrationText.slice(0, 16000), v)
    if (!urls.length) {
      startNarrateAt(captured?.chunk ?? narrateProgress.index, { voiceId, fresh: true, charOffset: captured?.charOffset })
      return
    }
    setVoiceLoad({ voiceId, pct: 0 })
    void prefetchAudio(urls, {
      concurrency: 2,
      onProgress: (p) => {
        if (voiceLoadTokenRef.current !== token) return
        const pct = p.total ? Math.round(((p.done + p.failed) / p.total) * 100) : 100
        setVoiceLoad({ voiceId, pct })
      },
    }).then((p) => {
      if (voiceLoadTokenRef.current !== token) return
      setVoiceLoad({ voiceId, pct: 100 })
      window.setTimeout(() => {
        if (voiceLoadTokenRef.current !== token) return
        setVoiceLoad(null)
        // Map the exact character offset onto the new voice's chunk grid.
        const fullText = narrationText.slice(0, 16000)
        const newChunks = chunkSpansOf(fullText, v.maxChunk ?? 190)
        const targetChar = Math.max(0, Math.min(Math.max(0, fullText.length - 1), captured?.charOffset ?? 0))
        let ci = newChunks.findIndex((s) => targetChar >= s.start && targetChar < s.end)
        if (ci < 0) ci = 0
        const sp = newChunks[ci]
        const ratio = sp && sp.end > sp.start ? Math.min(1, Math.max(0, (targetChar - sp.start) / (sp.end - sp.start))) : 0
        exactPosRef.current = {
          chunk: ci,
          offset: 0,
          chunkRatio: ratio,
          charOffset: targetChar,
          ratio: (ci + ratio) / Math.max(1, newChunks.length),
          voiceId: v.id,
        }
        startNarrateAt(ci, { voiceId, offsetRatio: ratio, charOffset: targetChar, fresh: true })
      }, 180)
    })
  }, [narrating, narratePaused, voiceLoad, narratorVoices, narrationText, narrateProgress.index, startNarrateAt])

  useEffect(() => {
    const active = narrating || narratePaused
    document.body.classList.toggle('sh-narrating', active)
    return () => { document.body.classList.remove('sh-narrating') }
  }, [narrating, narratePaused])

  useEffect(() => () => { stopNarrateRef.current?.(); stopHadithAudio() }, [])

  /* GSAP entrance animations for the lesson shell. Wait for the lesson to
     render first — otherwise the selectors do not exist yet and GSAP logs
     "target not found" warnings while nothing animates. */
  useEffect(() => {
    if (reduceMotion || lesson.loading) return
    const copy = document.querySelector('.lesson-hero-copy')
    const art = document.querySelector('.lesson-hero-art')
    if (!copy || !art) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline()
      tl.from('.lesson-hero-copy > *', {
        duration: 0.7, y: 24, opacity: 0, stagger: 0.08, ease: 'power3.out',
      })
      tl.from('.lesson-hero-art', {
        duration: 1, scale: 1.06, opacity: 0.4, ease: 'power2.out',
      }, 0)
    })
    return () => ctx.revert()
  }, [reduceMotion, moduleSlug, unitSlug, lesson.loading])

  async function completeLesson() {
    if (!user || !l || done || saving) return
    setSaving(true)
    setNotice('')
    try {
      const pos = buildPositionRef.current() ?? undefined
      const r = await apiIslam.markUnit(l.module.slug, l.slug, 'completed', pos)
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
  const lessonVideos = ld.videos ?? []
  const lessonLevelVideos = lessonVideos.filter((v) => v.section_index == null)
  const sectionVideos = (index: number) => lessonVideos.filter((v) => v.section_index === index)
  const sources = ld.blocks.map((b) => b.source).filter(Boolean)
  // Authored packs carry their verse and hadith inside the prose, where the
  // author's translation and note sit next to the point they support. The
  // linked blocks are still used for the source ledger, but rendering their
  // appendix too would print the same text twice.
  const hasInlinePrimary = /^## (?:The text itself|From the Sunnah)\s*$/m.test(ld.body_md)
  const unitList = ((moduleData.data?.units ?? []) as { id?: number; slug: string; title: string; content_type?: string }[])
  const lessonUnits = unitList.filter((u) => (u.content_type ?? 'lesson') !== 'quiz' && !/exam/i.test(`${u.slug} ${u.title}`))
  const lessonIndex = lessonUnits.findIndex((u) => u.slug === unitSlug)
  const unitIndex = unitList.findIndex((u) => u.slug === unitSlug)
  const nextUnit = unitIndex >= 0 && unitIndex < unitList.length - 1 ? unitList[unitIndex + 1] : null
  const moduleList = (modulesData.data?.results ?? []) as { slug: string; title: string }[]
  const moduleIndex = moduleList.findIndex((m) => m.slug === moduleSlug)
  const nextModule = !nextUnit && moduleIndex >= 0 && moduleIndex < moduleList.length - 1
    ? moduleList[moduleIndex + 1] : null
  const nextLevel = unitIndex === unitList.length - 1 && isStudyLevel && level < 6 ? level + 1 : null
  const nextLevelPath = nextLevel ? LEVEL_META[nextLevel] : null
  const moduleDone = progress ? unitList.filter((u) => progress.completed_units.includes((u as unknown as { id?: number }).id ?? -1)).length : 0
  const modulePct = unitList.length ? Math.round((moduleDone / unitList.length) * 100) : 0
  const quranRefs = Array.from(new Set(
    (ld.body_md.match(/\(?\b\d{1,3}:\d{1,3}(?:\s*[-–]\s*\d{1,3})?\)?/g) ?? [])
      .map((s) => s.replace(/[()]/g, '').replace(/\s+/g, '')),
  )).slice(0, 5)
  const hadithRefs = Array.from(new Set(
    (ld.body_md.match(/Sahih (?:al-)?(?:Bukhari|Muslim)[^.;\]\n]*/gi) ?? [])
      .map((s) => s.trim().replace(/\s+/g, ' ')),
  )).slice(0, 3)
  const outline = [
    ...sections.map((s) => ({ id: s.id, title: s.title, kind: s.kind })),
    ...(ld.glossary.length ? [{ id: 'lesson-glossary', title: 'Key terms', kind: 'prose' as const }] : []),
    ...(ld.quiz ? [{ id: 'lesson-check', title: 'Check your understanding', kind: 'check' as const }] : []),
  ]
  // Long lessons get one deliberate pause at the midpoint. The cursor saves
  // automatically anyway; the note tells the reader it is safe to stop.
  const checkpointAt = !isExamOnly && sections.length >= 10
    ? Math.floor(sections.length / 2)
    : -1
  const narrationSection = narratingBlock
    ? Math.max(0, outline.findIndex((o) => o.id === narratingBlock) + 1)
    : 0
  const narrationStatus = narratingBlock && outline.length
    ? `Section ${narrationSection} of ${outline.length}`
    : (narratePaused ? 'Paused' : 'Preparing…')
  const seekPercent = totalChunks > 1
    ? Math.min(100, Math.max(0, (narrateProgress.index / (totalChunks - 1)) * 100))
    : 0
  const loadRingPct = voiceLoad ? voiceLoad.pct : offlinePct
  const showLoadRing = !!voiceLoad || (narrating && (narrateBuffering || (offline !== null && offlinePct < 100)))
  const loadRingIndeterminate = !voiceLoad && narrateBuffering && offlinePct >= 100
  const voiceLoadLabel = voiceLoad
    ? narratorVoices.find((v) => v.id === voiceLoad.voiceId)?.label.split('—')[0].replace('(recommended)', '').trim() || 'New voice'
    : ''
  const panelStatus = voiceLoad
    ? `Downloading ${voiceLoadLabel}… ${voiceLoad.pct}%`
    : narrating && narrateBuffering
      ? (offline && offlinePct < 100 ? `Loading narration… ${offlinePct}%` : 'Buffering narration…')
      : narrationStatus

  return (
    <div className={`islam-fade lesson-shell sh-lesson level-${level}${narrating ? ' is-narrating' : ''}`}>
      <div className="lesson-progress-track" aria-hidden="true">
        <i style={{ width: `${readPct}%` }} />
      </div>

      <nav className="lesson-crumbs" aria-label="Breadcrumb">
        <Link to="/islam/learn">Learn</Link>
        <span aria-hidden="true">/</span>
        <Link to={backHref}>{isStudyLevel ? `Level ${level}: ${meta.name}` : ld.module.title}</Link>
        <span aria-hidden="true">/</span>
        <b>{ld.title}</b>
        <span className="lesson-crumb-progress">
          <Icon name="clock" size={12} /> {readPct}% read
        </span>
      </nav>

      {resume && !resumeDismissed && !isExamOnly && (
        <div className="lesson-resume" role="status">
          <Icon name="bookmark" size={15} />
          <div>
            <strong>You stopped here</strong>
            <span>
              {resume.section_title || 'Saved place'} · {Math.round((resume.percent || 0) * 100)}% read
            </span>
          </div>
          <button
            type="button"
            className="lesson-resume-jump"
            onClick={() => {
              jumpToSection(resume.section || sections[0]?.id || '')
              setResumeDismissed(true)
            }}
          >
            Jump back in <Icon name="arrow-right" size={13} />
          </button>
          <button
            type="button"
            className="lesson-resume-dismiss"
            aria-label="Dismiss the resume prompt"
            onClick={() => setResumeDismissed(true)}
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

      <header
        className="lesson-hero"
        style={{
          ['--lh1' as string]: meta.gradient[0],
          ['--lh2' as string]: meta.gradient[1],
          ['--lha' as string]: meta.accent,
        }}
      >
        <div className="lesson-hero-art" aria-hidden="true">
          <img src={heroImage} alt="" loading="eager" decoding="async" />
        </div>
        <span className="lesson-hero-wash" aria-hidden="true" />
        <span className="lesson-hero-grain" aria-hidden="true" />
        <span className="lesson-hero-ar" aria-hidden="true">{isStudyLevel ? meta.calligraphy : 'اقرأ'}</span>

        <div className="lesson-hero-copy">
          <span className="lesson-hero-kicker">
            <i aria-hidden="true" /> {isStudyLevel ? `Level ${String(level).padStart(2, '0')} · ${meta.name}` : ld.module.title}
            <span className="lesson-hero-kicker-meta">
              <em>·</em> {ld.content_type} <em>·</em> {ld.est_minutes} min
            </span>
          </span>
          <div className="lesson-hero-title-row">
            {isStudyLevel && <span className="lesson-hero-ar-name" dir="rtl" lang="ar">{meta.ar}</span>}
            <h1>{ld.title}</h1>
          </div>
          {ld.summary && <p className="lesson-hero-lede">{ld.summary}</p>}
          <div className="lesson-hero-chips">
            {isStudyLevel && <span className="lesson-hero-chip"><Icon name="book-open" size={12} /> {lessonIndex >= 0 ? `Lesson ${lessonIndex + 1} of ${lessonUnits.length}` : 'Level exam'}</span>}
            {done && <span className="lesson-hero-chip is-done"><Icon name="check" size={12} /> Completed</span>}
            {progress && <span className="lesson-hero-chip"><Icon name="sparkle" size={12} /> {progress.xp} XP · Level {progress.level}</span>}
            {progress && <span className="lesson-hero-chip"><Icon name="flame" size={12} /> {progress.streak}-day streak</span>}
            {!progress && <span className="lesson-hero-chip"><Icon name="quote" size={12} /> Sources labelled [Q] · [H] · [T]</span>}
          </div>
          <div className="lesson-hero-actions">
            <Link to={backHref} className="lesson-ghost-btn">
              <Icon name="arrow-left" size={15} /> {isStudyLevel ? `Level ${level} route` : 'All lessons'}
            </Link>
            {ld.quiz && (
              <button type="button" className="lesson-ghost-btn" onClick={() => jumpToSection('lesson-check')}>
                <Icon name="graduation" size={15} /> Jump to quiz
              </button>
            )}
          </div>
        </div>
        <span className="lesson-art-credit">Illustration · NAMETS art collection</span>
      </header>

      <div className="lesson-layout">
        <main className="lesson-column">
          {ld.objectives.length > 0 && (
            <section className="lesson-objectives" id="lesson-objectives" aria-labelledby="lesson-objectives-title">
              <span className="lesson-objectives-kicker">
                <Icon name="star" size={14} /> What you will learn
              </span>
              <h2 id="lesson-objectives-title">By the end of this lesson</h2>
              <ul>
                {ld.objectives.map((o) => <li key={o}>{o}</li>)}
              </ul>
            </section>
          )}

          {!isExamOnly && lessonLevelVideos.length > 0 && (
            <section className="lesson-video-panel" aria-label="Lesson video guides">
              <div className="lesson-video-panel-head">
                <span className="lesson-video-kicker"><Icon name="play" size={12} /> Visual guides</span>
                <h3>Watch this lesson step by step</h3>
                <p>Short recordings attached to this lesson by the NAMETS team. The lesson text stays the primary source.</p>
              </div>
              <div className="lesson-video-grid">
                {lessonLevelVideos.map((v) => (
                  <TutorialVideoCard key={v.id} video={v} onPlay={setPlayingVideo} />
                ))}
              </div>
            </section>
          )}

          <details className="lesson-toc-mobile">
            <summary>
              <span><Icon name="book-open" size={15} /> In this lesson</span>
              <Icon name="chevron-down" size={16} />
            </summary>
            <ol>
              {outline.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} onClick={(e) => { e.preventDefault(); jumpToSection(s.id) }}>
                    <span>{String(i + 1).padStart(2, '0')}</span>{s.title}
                  </a>
                </li>
              ))}
            </ol>
          </details>

          {sections.map((s, i) => {
            const sVideos = sectionVideos(i)
            return (
              <Fragment key={s.id}>
                {i === checkpointAt && (
                  <div className="lesson-checkpoint" role="note">
                    <Icon name="bookmark" size={16} />
                    <div>
                      <strong>A good place to pause</strong>
                      <span>
                        You are halfway through. Your place saves automatically — close the tab and
                        pick up here whenever you are ready.
                      </span>
                    </div>
                  </div>
                )}
                <motion.section
                  id={s.id}
                  className={`lesson-block lesson-block-${s.kind}`}
                  initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  ref={(el) => { if (el) registerNarrateRef(s.id, el) }}
                  data-narrate={narratingBlock === s.id || undefined}
                >
                  <header className="lesson-block-head">
                    <span className="lesson-block-icon"><Icon name={BLOCK_ICON[s.kind]} size={17} /></span>
                    <div className="lesson-block-title">
                      <small>Section {String(i + 1).padStart(2, '0')}</small>
                      <h2>{s.title}</h2>
                    </div>
                    {i === 0 && (
                      <button
                        type="button"
                        className={`lesson-recite-btn${narrating || narratePaused ? ' is-active' : ''}`}
                        onClick={openNarrate}
                        aria-pressed={narrating}
                        aria-label={narrating ? 'Pause recitation' : narratePaused ? 'Resume recitation' : 'Recite this lesson'}
                      >
                        <span className="lesson-recite-ico" aria-hidden="true">
                          <Icon name={narrating ? 'pause' : 'volume'} size={14} />
                        </span>
                        <span>{narrating ? 'Pause' : narratePaused ? 'Resume' : 'Recite'}</span>
                      </button>
                    )}
                  </header>
                  {sVideos.length > 0 && (
                    <div className="lesson-section-videos">
                      {sVideos.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          className="lesson-video-chip"
                          onClick={() => setPlayingVideo(v)}
                        >
                          <span className="lesson-video-chip-thumb">
                            <img src={v.thumbnail_url} alt="" loading="lazy" />
                            <i aria-hidden="true"><Icon name="play" size={11} /></i>
                          </span>
                          <span className="lesson-video-chip-copy">
                            <small>Section video · {v.provider_label}{v.duration_label ? ` · ${v.duration_label}` : ''}</small>
                            <strong>{v.title}</strong>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  <Markdown
                    text={s.md}
                    follow={narratingBlock === s.id ? narratingText : null}
                    followRatio={narratingBlock === s.id ? narrateRatio : undefined}
                  />
                </motion.section>
              </Fragment>
            )
          })}

          {ld.blocks.length > 0 && !hasInlinePrimary && (
            <section className="lesson-block lesson-block-appendix" id="lesson-sources">
              <header className="lesson-block-head">
                <span className="lesson-block-icon"><Icon name="scroll" size={17} /></span>
                <div><small>Appendix</small><h2>Source excerpts</h2></div>
              </header>
              {ld.blocks.map((b, bi) => {
                const blockId = `lesson-block-${b.id ?? bi}`
                if (b.kind === 'ayah' && b.ayahs?.length) {
                  return (
                    <div key={blockId} ref={(el) => { if (el) registerNarrateRef(blockId, el) }} data-narrate={narratingBlock === blockId || undefined} className="lesson-excerpt">
                      {b.ayahs.map((a) => (
                        <div key={`${a.surah}-${a.number}`}>
                          <div className="arabic" dir="rtl" lang="ar">{a.text_uthmani}</div>
                          {a.translations?.map((t) => (
                            <p key={t.edition} className="translation muted">{t.text}</p>
                          ))}
                          <span className="cite">Qur’an {a.surah}:{a.number}</span>
                        </div>
                      ))}
                    </div>
                  )
                }
                if (b.kind === 'hadith' && b.hadith) {
                  const h = b.hadith
                  return (
                    <div key={blockId} ref={(el) => { if (el) registerNarrateRef(blockId, el) }} data-narrate={narratingBlock === blockId || undefined} className="lesson-excerpt lesson-excerpt-hadith">
                      <div className="hadith-card-top">
                        <span className="islam-chip accent">{h.collection_name} #{h.number}</span>
                        {h.grade && <span className="islam-chip grade-sahih">{h.grade}</span>}
                      </div>
                      <div className="arabic small" dir="rtl" lang="ar">{h.arabic}</div>
                      <p className="translation">{h.translation}</p>
                      {h.source_url && (
                        <a href={h.source_url} target="_blank" rel="noreferrer noopener" className="cite">
                          sunnah.com <Icon name="external" size={12} />
                        </a>
                      )}
                    </div>
                  )
                }
                if (b.kind === 'dua' && b.dua) {
                  return (
                    <div key={blockId} ref={(el) => { if (el) registerNarrateRef(blockId, el) }} data-narrate={narratingBlock === blockId || undefined} className="lesson-excerpt">
                      <h3>{b.dua.title}</h3>
                      <div className="arabic small" dir="rtl" lang="ar">{b.dua.arabic}</div>
                      {b.dua.translation && <p className="translation muted">{b.dua.translation}</p>}
                    </div>
                  )
                }
                if ((b.kind === 'callout' || b.kind === 'markdown') && typeof b.payload?.text === 'string') {
                  return (
                    <div key={blockId} ref={(el) => { if (el) registerNarrateRef(blockId, el) }} data-narrate={narratingBlock === blockId || undefined} className={b.kind === 'callout' ? 'islam-note' : 'lesson-excerpt'}>
                      {b.kind === 'callout' && <Icon name="info" size={17} />}
                      <Markdown
                        text={b.payload.text as string}
                        follow={narratingBlock === blockId ? narratingText : null}
                        followRatio={narratingBlock === blockId ? narrateRatio : undefined}
                      />
                    </div>
                  )
                }
                if (b.media) {
                  return (
                    <figure key={blockId} ref={(el) => { if (el) registerNarrateRef(blockId, el) }} data-narrate={narratingBlock === blockId || undefined} className="lesson-excerpt">
                      {b.media.kind === 'image' && <img src={b.media.url} alt={b.media.alt || ''} loading="lazy" />}
                      {b.media.kind === 'audio' && <audio controls src={b.media.url} />}
                      {(b.media.credit || b.media.license) && (
                        <figcaption>{b.media.credit}{b.media.license ? ` · ${b.media.license}` : ''}</figcaption>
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
                    <div key={blockId} ref={(el) => { if (el) registerNarrateRef(blockId, el) }} data-narrate={narratingBlock === blockId || undefined} className="lesson-excerpt">
                      {heading && <h3>{heading}</h3>}
                      <Markdown
                        text={text}
                        follow={narratingBlock === blockId ? narratingText : null}
                        followRatio={narratingBlock === blockId ? narrateRatio : undefined}
                      />
                    </div>
                  )
                }
                return null
              })}
            </section>
          )}

          {ld.glossary.length > 0 && (
            <section className="lesson-block lesson-block-glossary" id="lesson-glossary">
              <header className="lesson-block-head">
                <span className="lesson-block-icon"><Icon name="book" size={17} /></span>
                <div><small>Reference</small><h2>Key terms</h2></div>
              </header>
              <p className="lesson-glossary-lede">Tap a term to see its working definition.</p>
              <div className="lesson-glossary-grid">
                {ld.glossary.map((g) => (
                  <details key={g.term} className="lesson-glossary-item">
                    <summary>{g.term}</summary>
                    <p>{g.definition}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {ld.quiz && (
            <div id="lesson-check" className="lesson-quiz-wrap">
              <LessonQuiz
                moduleSlug={ld.module.slug}
                unitSlug={ld.slug}
                next={nextUnit
                  ? { href: `/islam/lesson/${ld.module.slug}/${nextUnit.slug}`, label: nextUnit.title }
                  : nextModule
                    ? { href: `/islam/${nextModule.slug}`, label: nextModule.title }
                    : null}
              />
            </div>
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

          {nextLevel && nextLevelPath && (
            <section className="lesson-next-level">
              <span className="lesson-next-level-mark" aria-hidden="true">۞</span>
              <span className="sh-kicker light">Level {level} complete</span>
              <h2>Continue to Level {nextLevel}: {nextLevelPath.name}</h2>
              <p>{nextLevelPath.blurb}. {nextLevelPath.detail}</p>
              <div className="lesson-next-level-actions">
                <Link to={`/islam/learn/study-level-${nextLevel}`} className="path-cta">
                  <span className="sh-cta-shine" aria-hidden="true" />
                  Next level <Icon name="arrow-right" size={15} />
                </Link>
                <Link to="/islam/learn/study-level-6" className="lesson-ghost-btn">See the full ascent</Link>
              </div>
            </section>
          )}

          <div className="islam-pager lesson-pager">
            <Link to={backHref} className="islam-btn ghost">
              <Icon name="arrow-left" size={15} /> {isStudyLevel ? `Level ${level} route` : 'All lessons'}
            </Link>
            {nextUnit ? (
              <Link to={`/islam/lesson/${ld.module.slug}/${nextUnit.slug}`} className="islam-btn primary">
                Next lesson <Icon name="arrow-right" size={15} />
              </Link>
            ) : nextLevel ? (
              <Link to={`/islam/learn/study-level-${nextLevel}`} className="islam-btn primary">
                Next level <Icon name="arrow-right" size={15} />
              </Link>
            ) : nextModule ? (
              <Link to={`/islam/${nextModule.slug}`} className="islam-btn primary">
                Next module <Icon name="arrow-right" size={15} />
              </Link>
            ) : (
              <Link to="/islam/learn" className="islam-btn ghost">
                More learning paths <Icon name="arrow-right" size={15} />
              </Link>
            )}
          </div>
        </main>

        <aside className="lesson-rail" aria-label="Lesson tools">
          <div className="lesson-rail-card lesson-rail-outline">
            <span className="lesson-rail-kicker"><Icon name="book-open" size={13} /> In this lesson</span>
            <ol>
              {outline.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={activeSection === s.id ? 'is-active' : ''}
                    onClick={() => jumpToSection(s.id)}
                  >
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    {s.title}
                  </button>
                </li>
              ))}
            </ol>
            <div className="lesson-rail-read">
              <div className="studyhub-bar" role="progressbar" aria-valuenow={readPct} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress">
                <i style={{ width: `${readPct}%` }} />
              </div>
              <span>{readPct}% read</span>
            </div>
          </div>

          {isStudyLevel && (
            <div className="lesson-rail-card lesson-rail-progress">
              <span className="lesson-rail-kicker"><Icon name="route" size={13} /> Your place in Level {level}</span>
              <div className="lesson-rail-progress-head">
                <strong>{lessonIndex >= 0 ? lessonIndex + 1 : '۞'}</strong>
                <span>{lessonIndex >= 0 ? `of ${lessonUnits.length} · current` : 'Level exam'}</span>
                {progress && <em>{modulePct}% complete</em>}
              </div>
              <div className="studyhub-bar" role="progressbar" aria-valuenow={modulePct} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ width: `${modulePct}%` }} />
              </div>
              {nextUnit ? (
                <Link to={`/islam/lesson/${ld.module.slug}/${nextUnit.slug}`} className="lesson-rail-next">
                  Up next · {nextUnit.title} <Icon name="arrow-right" size={13} />
                </Link>
              ) : nextLevel ? (
                <Link to={`/islam/learn/study-level-${nextLevel}`} className="lesson-rail-next">
                  Next level · {nextLevelPath?.name} <Icon name="arrow-right" size={13} />
                </Link>
              ) : (
                <Link to="/islam/learn" className="lesson-rail-next">
                  More paths <Icon name="arrow-right" size={13} />
                </Link>
              )}
            </div>
          )}

          <div className="lesson-rail-card lesson-rail-sources">
            <span className="lesson-rail-kicker"><Icon name="quote" size={13} /> Source ledger</span>
            {sources.length > 0 ? (
              <ul>
                {sources.map((s, i) => (
                  <li key={i}>
                    {s!.url ? <a href={s!.url} target="_blank" rel="noreferrer noopener">{s!.citation} <Icon name="external" size={11} /></a> : <span>{s!.citation}</span>}
                    {s!.grade && <small>{s!.grade}</small>}
                  </li>
                ))}
              </ul>
            ) : (
              <>
                {quranRefs.length > 0 && (
                  <div className="lesson-rail-refgroup">
                    <b>Qur’an</b>
                    <span>{quranRefs.map((r) => <em key={r}>{r}</em>)}</span>
                  </div>
                )}
                {hadithRefs.length > 0 && (
                  <div className="lesson-rail-refgroup">
                    <b>Hadith</b>
                    <span>{hadithRefs.map((r) => <em key={r}>{r}</em>)}</span>
                  </div>
                )}
                {quranRefs.length === 0 && hadithRefs.length === 0 && (
                  <div className="lesson-rail-refgroup">
                    <b>This level</b>
                    <span><em>{meta.verse.ref}</em><em>{KNOWLEDGE_HADITH.ref}</em></span>
                  </div>
                )}
              </>
            )}
            <p className="lesson-rail-legend"><b>[Q]</b> Qur’an · <b>[H]</b> hadith · <b>[T]</b> tradition · <b>[C]</b> modern claim.</p>
            <Link to="/islam/sources" className="lesson-rail-link">Sources &amp; credits <Icon name="arrow-right" size={12} /></Link>
          </div>

          {ld.glossary.length > 0 && (
            <div className="lesson-rail-card lesson-rail-glossary">
              <span className="lesson-rail-kicker"><Icon name="book" size={13} /> Key terms</span>
              <div className="lesson-glossary-list">
                {ld.glossary.map((g) => (
                  <button key={g.term} type="button" onClick={() => setGlossaryTerm(g)}>
                    {g.term} <Icon name="arrow-right" size={11} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {LEVEL_OUTCOMES[level]?.length > 0 && (
            <div className="lesson-rail-card lesson-rail-outcomes">
              <span className="lesson-rail-kicker"><Icon name="star" size={13} /> By the end of Level {level}</span>
              <ul>
                {LEVEL_OUTCOMES[level].slice(0, 3).map((o) => <li key={o}>{o}</li>)}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {createPortal(
        <AnimatePresence>
          {glossaryTerm && (
            <motion.div
              className="lesson-glossary-backdrop"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setGlossaryTerm(null)}
            >
              <motion.div
                className="lesson-glossary-pop"
                role="dialog"
                aria-modal="true"
                aria-label={glossaryTerm.term}
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.22 }}
                onClick={(e) => e.stopPropagation()}
              >
                <span className="lesson-rail-kicker"><Icon name="book" size={13} /> Key term</span>
                <h3>{glossaryTerm.term}</h3>
                <p>{glossaryTerm.definition}</p>
                <button type="button" className="islam-btn primary" onClick={() => setGlossaryTerm(null)}>
                  Close
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* Floating narrate player — portalled so fixed positioning escapes the
          transformed page wrapper, highlighting and scrolling as it reads. */}
      {createPortal(
        <AnimatePresence>
          {(narrating || narratePaused) && (
            <motion.aside
              className={`sh-narrate-player sh-narrate-player-lesson ${narrateOpen ? 'is-open' : 'is-mini'}`}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.3 }}
              aria-label="Lesson narration player"
            >
              {narrateOpen ? (
                <div className="sh-narrate-panel">
                  <header className="sh-narrate-head">
                    <div className="sh-narrate-head-copy">
                      <span className="sh-narrate-live" aria-live="polite"><i aria-hidden="true" /> {voiceLoad ? 'Changing voice' : narrating ? 'Following along' : 'Paused'}</span>
                      <strong>{narrateLabel || 'Lesson narration'}</strong>
                      <small>{panelStatus} · {Math.min(narrateProgress.index + 1, totalChunks)} of {totalChunks}</small>
                    </div>
                    <div className="sh-narrate-head-actions">
                      <button type="button" className="sh-narrate-icon-btn" onClick={() => setNarrateOpen(false)} aria-label="Minimise narration" title="Minimise">
                        <Icon name="chevron-down" size={16} />
                      </button>
                      <button type="button" className="sh-narrate-icon-btn is-close" onClick={() => stopNarrate(false)} aria-label="Stop narration" title="Stop narration">
                        <Icon name="close" size={15} />
                      </button>
                    </div>
                  </header>
                  <div className="sh-narrate-seek">
                    <input
                      type="range"
                      className="sh-narrate-slider"
                      min={0}
                      max={Math.max(0, totalChunks - 1)}
                      value={Math.min(narrateProgress.index, Math.max(0, totalChunks - 1))}
                      onChange={(e) => seekNarrate(Number(e.target.value))}
                      style={{ background: `linear-gradient(90deg, #e8cf8c ${seekPercent}%, rgba(255,255,255,.16) ${seekPercent}%)` }}
                      aria-label="Narration position"
                    />
                    <div className="sh-narrate-checkpoints" aria-label="Jump to a section">
                      {sectionCheckpoints.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={`sh-narrate-checkpoint${narratingBlock === p.id ? ' active' : ''}`}
                          style={{ left: `${(p.chunkIndex / Math.max(1, totalChunks - 1)) * 100}%` }}
                          title={p.label}
                          aria-label={p.label}
                          onClick={() => { seekNarrate(p.chunkIndex); scrollToBlock(p.id, true) }}
                        >
                          <span />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="sh-narrate-meta">
                    <span>{panelStatus}</span>
                    <span>{Math.min(narrateProgress.index + 1, totalChunks)} of {totalChunks}</span>
                    {offline && (
                      <span className="sh-narrate-offline" title="Narration is saved on this device for offline listening">
                        {offlinePct >= 100 ? 'Offline ready' : `Saving ${offlinePct}%`}
                      </span>
                    )}
                  </div>
                  {voiceLoad && (
                    <div className="pth-voice-loading" role="status" aria-live="polite">
                      <NarrationProgressRing pct={voiceLoad.pct} size={28} stroke={3} />
                      <span><b>{voiceLoadLabel}</b> — downloading {voiceLoad.pct}%. Playback starts automatically when ready.</span>
                    </div>
                  )}
                  <p className="sh-narrate-text">
                    {narrating
                      ? (userTouching ? 'Auto-scroll pauses while you read — the voice keeps going.' : 'The highlighted passage follows the voice.')
                      : 'Paused. Play to continue, or jump to any section.'}
                  </p>
                  <div className="sh-narrate-controls">
                    <button type="button" className="sh-narrate-ctrl" onClick={prevSection} aria-label="Previous section"><Icon name="chevron-left" size={16} /></button>
                    <button type="button" className="sh-narrate-ctrl sh-narrate-ctrl-main" onClick={openNarrate}
                            disabled={!!voiceLoad}
                            aria-label={voiceLoad ? `Downloading new voice ${voiceLoad.pct}%` : narrating ? 'Pause narration' : 'Play narration'}>
                      {voiceLoad
                        ? <NarrationProgressRing pct={voiceLoad.pct} size={30} stroke={3} className="on-btn" label={`Downloading new voice ${voiceLoad.pct}%`} />
                        : <Icon name={narrating ? 'pause' : 'play'} size={18} />}
                    </button>
                    <button type="button" className="sh-narrate-ctrl" onClick={nextSection} aria-label="Next section"><Icon name="chevron-right" size={16} /></button>
                    <div className="sh-narrate-selects">
                      <label className="sh-narrate-select">
                        <span>Speed</span>
                        <select value={String(narrateRate)} onChange={(e) => changeRate(Number(e.target.value))}>
                          {NARRATE_SPEEDS.map((r) => <option key={r} value={r}>{r}×</option>)}
                        </select>
                      </label>
                      <label className="sh-narrate-select">
                        <span>Voice</span>
                        <select value={narrateVoiceId} disabled={!!voiceLoad} onChange={(e) => changeVoice(e.target.value)}>
                          {narratorVoices.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label.replace(' (recommended)', ' ✦').split(' — ')[0]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="sh-narrate-mini">
                  <span className="sh-narrate-mini-progress" aria-hidden="true">
                    <i style={{ width: `${seekPercent}%` }} />
                    <em style={{ left: `${seekPercent}%` }} />
                  </span>
                  {showLoadRing && (
                    <NarrationProgressRing
                      pct={loadRingPct}
                      size={44}
                      stroke={4}
                      className="narr-ring-dock"
                      indeterminate={loadRingIndeterminate}
                      label={voiceLoad
                        ? `Downloading ${voiceLoadLabel} ${voiceLoad.pct}%`
                        : loadRingIndeterminate ? 'Loading narration' : `Narration downloaded ${loadRingPct}%`}
                    />
                  )}
                  <div className="sh-narrate-mini-top">
                    <button type="button" className="sh-narrate-mini-kicker" onClick={() => setNarrateOpen(true)} aria-label="Open lesson narration player">
                      <span className={`sh-narrate-eq${narrating ? ' is-live' : ''}`} aria-hidden="true"><i /><i /><i /><i /></span>
                      <span>{voiceLoad ? 'Changing voice' : narrating ? 'Reciting' : 'Paused'}</span>
                      <em>{Math.min(narrateProgress.index + 1, totalChunks)} / {totalChunks}</em>
                    </button>
                    <button type="button" className="sh-narrate-mini-close" onClick={() => stopNarrate(false)} aria-label="Close narration" title="Close">
                      <Icon name="close" size={13} />
                    </button>
                  </div>
                  <button type="button" className="sh-narrate-mini-title" onClick={() => setNarrateOpen(true)} aria-label="Open lesson narration player">
                    <strong>{narrateLabel || 'Lesson narration'}</strong>
                    <small>
                      {voiceLoad
                        ? `Downloading ${voiceLoadLabel}… ${voiceLoad.pct}%`
                        : narrateBuffering && narrating
                          ? (offline && offlinePct < 100 ? `Loading narration… ${offlinePct}%` : 'Buffering narration…')
                          : narrationStatus}
                      {!voiceLoad && !narrateBuffering && (offlinePct >= 100 ? ' · offline' : offlinePct > 0 ? ` · saving ${offlinePct}%` : '')}
                    </small>
                  </button>
                  <div className="sh-narrate-mini-main">
                    <button type="button" className="sh-narrate-mini-ctrl" onClick={prevSection} aria-label="Previous section" title="Previous section">
                      <Icon name="chevron-left" size={17} />
                    </button>
                    <button type="button" className="sh-narrate-mini-play" onClick={openNarrate}
                            disabled={!!voiceLoad}
                            aria-label={voiceLoad ? `Downloading new voice ${voiceLoad.pct}%` : narrating ? 'Pause narration' : 'Play narration'}>
                      {voiceLoad
                        ? <NarrationProgressRing pct={voiceLoad.pct} size={34} stroke={3.5} className="on-btn" label={`Downloading new voice ${voiceLoad.pct}%`} />
                        : <Icon name={narrating ? 'pause' : 'play'} size={20} />}
                    </button>
                    <button type="button" className="sh-narrate-mini-ctrl" onClick={nextSection} aria-label="Next section" title="Next section">
                      <Icon name="chevron-right" size={17} />
                    </button>
                  </div>
                  <div className="sh-narrate-mini-tools">
                    <label className="sh-narrate-mini-speed">
                      <span>Speed</span>
                      <select value={String(narrateRate)} onChange={(e) => changeRate(Number(e.target.value))} aria-label="Narration speed">
                        {NARRATE_SPEEDS.map((r) => <option key={r} value={r}>{r}×</option>)}
                      </select>
                    </label>
                    <button type="button" className="sh-narrate-mini-expand" onClick={() => setNarrateOpen(true)} aria-label="Expand narration player" title="Expand">
                      <Icon name="chevron-up" size={15} />
                    </button>
                  </div>
                </div>
              )}
            </motion.aside>
          )}
        </AnimatePresence>,
        document.body,
      )}
      <VideoModal video={playingVideo} onClose={() => setPlayingVideo(null)} />
    </div>
  )
}
