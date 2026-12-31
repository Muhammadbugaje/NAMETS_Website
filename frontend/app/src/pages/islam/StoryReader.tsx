import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, useParams } from 'react-router-dom'
import {
  ENGLISH_VOICES, chunkSpansOf, narrationUrls, speakHadith, stopHadithAudio,
  type NarrationVoice,
} from '../../lib/hadithAudio'
import { prefetchAudio } from '../../lib/audioStore'
import { flushPlayback, loadPlayback, savePlayback } from '../../lib/playback'
import { startAmbience } from './ambience'
import {
  loadProgress, loadStory, markChapterDone, saveProgress, type ProphetStory, type StoryChapter,
} from './storyLoader'
import { assetUrl } from './storyLoader'
import { PLACES, VERSION } from './world/places'
import { loadNarratorConfig, saveNarratorConfig } from './Narrator'
import NarrationProgressRing from './NarrationProgressRing'
import { scrollElementIntoView, scrollToY } from '../../lib/scrollMemory'
import Icon from './Icon'

/* ============================================================ helpers */
/** The picture for a chapter: its own place, or the last one the story passed. */
function chapterPicture(slug: string, chapters: { title: string }[], index: number): string {
  const places = PLACES[slug] ?? []
  const own = (i: number) => places.find((p) => p.chapter === chapters[i]?.title)
  let place = own(index)
  for (let i = index - 1; !place && i >= 0; i--) place = own(i)
  return assetUrl(`world/posters/${(place ?? places[0])?.id ?? 'tree'}.webp?v=${VERSION}`)
}

const isArabic = (text: string) => {
  const letters = text.match(/\p{L}/gu) ?? []
  return letters.length > 0 && letters.filter((c) => /\p{Script=Arabic}/u.test(c)).length > letters.length * .8
}
const headingOf = (text: string) => /^—\s*([^—]+?)\s*—$/.exec(text.trim())?.[1]

function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
}

interface ExactPos {
  chapter: number
  paragraph: number
  /** Chunk index for the paragraph's current voice. */
  chunk: number
  /** Seconds into the current chunk (exact mid-word resume). */
  offset: number
  /** Fraction 0–1 of the current chunk already heard. */
  chunkRatio: number
  /** Character offset inside the paragraph — survives voice changes. */
  charOffset: number
  /** Overall paragraph progress 0–1, for the visible progress bar. */
  ratio: number
  /** Voice the chunk/offset values belong to. */
  voiceId?: string
}

function blankPos(chapter: number, paragraph: number): ExactPos {
  return { chapter, paragraph, chunk: 0, offset: 0, chunkRatio: 0, charOffset: 0, ratio: 0 }
}

function initialPosition(story: ProphetStory): ExactPos {
  // A link from the 3D world names the chapter to open.
  const named = new URLSearchParams(window.location.search).get('chapter')
  const at = named ? story.chapters.findIndex((c) => c.title === named) : -1
  if (at >= 0) return blankPos(at, 0)
  const p = loadProgress(story.slug)
  if (p) {
    const ci = Math.min(p.chapter, story.chapters.length - 1)
    const para = Math.min(p.paragraph, Math.max(0, story.chapters[ci].paragraphs.length - 1))
    return {
      chapter: ci,
      paragraph: para,
      chunk: Math.max(0, Math.floor(Number(p.chunk) || 0)),
      offset: Math.max(0, Number(p.offset) || 0),
      chunkRatio: Math.max(0, Math.min(1, Number(p.chunkRatio) || 0)),
      charOffset: Math.max(0, Math.floor(Number(p.charOffset) || 0)),
      ratio: Math.max(0, Math.min(1, Number(p.ratio) || 0)),
    }
  }
  return blankPos(0, 0)
}

function activeSentenceIndex(paraEn: string, chunk: string | null): number {
  if (!chunk) return -1
  const sentences = splitSentences(paraEn)
  for (let i = 0; i < sentences.length; i++) {
    if (chunk.startsWith(sentences[i]) || sentences[i].startsWith(chunk)) return i
  }
  return sentences.length ? sentences.length - 1 : -1
}

function fmtRate(rate: number): string {
  return `${Number(rate.toFixed(2))}×`
}

/** Turn "Qur'an 20:9-98" into a quran.com deep link, when possible. */
function quranLink(ref: string): string | null {
  const m = ref.match(/(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/)
  if (!m) return null
  return `https://quran.com/${m[1]}/${m[2]}${m[3] ? `-${m[3]}` : ''}`
}

function firstSurah(refs: string[]): string | null {
  for (const ref of refs) {
    const m = ref.match(/(\d{1,3})\s*:/)
    if (m) return m[1]
  }
  return null
}

const PAUSES: [number, string][] = [[0, 'Straight'], [600, '0.6s'], [1000, '1s'], [1800, '1.8s']]
const SLEEPS: ['off' | '5' | '10' | '15' | '30' | 'end', string][] = [
  ['off', 'Off'], ['5', '5 min'], ['10', '10 min'], ['15', '15 min'], ['30', '30 min'], ['end', 'End of chapter'],
]

/* ============================================================ reader */
export function ProphetStoryPage() {
  const { slug = '' } = useParams()
  const [story, setStory] = useState<ProphetStory | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    setStory(null)
    setError('')
    loadStory(slug)
      .then((s) => { if (live) setStory(s) })
      .catch(() => { if (live) setError('Story not found or unavailable.') })
    return () => { live = false }
  }, [slug])

  if (error) {
    return <div className="islam-empty"><strong>Story unavailable</strong><p><Link to="/islam/prophets">Back to the prophets</Link>.</p></div>
  }
  if (!story) {
    return <div className="islam-empty"><strong>Loading story…</strong></div>
  }
  return <StoryReaderInner key={story.slug} story={story} />
}

function StoryReaderInner({ story }: { story: ProphetStory }) {
  const [initial] = useState(() => initialPosition(story))
  const [chapterIdx, setChapterIdx] = useState(initial.chapter)
  const [paraIdx, setParaIdx] = useState(initial.paragraph)
  const [playing, setPlaying] = useState(false)
  const [paraProgress, setParaProgress] = useState(() => initial.ratio || 0)
  const [activeChunk, setActiveChunk] = useState<string | null>(null)
  const [cfg, setCfg] = useState(() => {
    const saved = loadNarratorConfig()
    return {
      rate: saved.rate || 1,
      englishVoice: ENGLISH_VOICES.find((v) => v.id === saved.englishVoice?.id) ?? ENGLISH_VOICES[0],
    }
  })
  const [autoScroll, setAutoScroll] = useState(true)
  const [sleep, setSleep] = useState<'off' | '5' | '10' | '15' | '30' | 'end'>('off')
  const [ambientOn, setAmbientOn] = useState(false)
  const [pauseMs, setPauseMs] = useState(600)
  const [dockOpen, setDockOpen] = useState(false)
  const [dockView, setDockView] = useState<'player' | 'more'>('player')
  const [artCopied, setArtCopied] = useState(false)
  const [offline, setOffline] = useState<{ done: number; total: number }>({ done: 0, total: 0 })
  const [completed, setCompleted] = useState(() => loadProgress(story.slug)?.completed ?? -1)
  const [buffering, setBuffering] = useState(false)
  const [voiceLoad, setVoiceLoad] = useState<{ voiceId: string; pct: number } | null>(null)
  const userMovedRef = useRef(false)
  const posRef = useRef<ExactPos>({
    ...initial,
    voiceId: initial.chunk || initial.offset ? loadNarratorConfig().englishVoice?.id : undefined,
  })
  const completedRef = useRef(completed)
  const cfgRef = useRef(cfg)
  const lastSaveRef = useRef(0)
  const voiceTokenRef = useRef(0)

  const chapter: StoryChapter = story.chapters[chapterIdx]
  const para = chapter?.paragraphs[paraIdx] ?? null
  const offlinePct = offline.total
    ? Math.min(100, Math.round((offline.done / offline.total) * 100))
    : 0
  const sleepRef = useRef(sleep)
  const advanceTimer = useRef<number | null>(null)

  useEffect(() => { sleepRef.current = sleep }, [sleep])
  useEffect(() => { completedRef.current = completed }, [completed])
  useEffect(() => { cfgRef.current = cfg }, [cfg])

  const persistNow = useCallback((force = true) => {
    const pos = posRef.current
    if (pos.chapter < 0 || pos.chapter >= story.chapters.length) return
    const now = Date.now()
    if (!force && now - lastSaveRef.current < 600) return
    lastSaveRef.current = now
    saveProgress(story.slug, pos.chapter, pos.paragraph, completedRef.current, {
      chunk: pos.chunk,
      offset: pos.offset,
      chunkRatio: pos.chunkRatio,
      charOffset: pos.charOffset,
      ratio: pos.ratio,
    })
    savePlayback('prophet', story.slug, {
      chapter: pos.chapter,
      paragraph: pos.paragraph,
      chunk: pos.chunk,
      offset: pos.offset,
      chunkRatio: pos.chunkRatio,
      charOffset: pos.charOffset,
      ratio: pos.ratio,
      voiceId: pos.voiceId ?? cfgRef.current.englishVoice.id,
    })
  }, [story.slug, story.chapters.length])

  // persist position locally + in the database whenever the passage changes
  useEffect(() => {
    if (posRef.current.chapter !== chapterIdx || posRef.current.paragraph !== paraIdx) {
      posRef.current = blankPos(chapterIdx, paraIdx)
    }
    persistNow(true)
  }, [story.slug, chapterIdx, paraIdx, persistNow])

  useEffect(() => () => {
    voiceTokenRef.current += 1
    persistNow(true)
    flushPlayback('prophet', story.slug)
  }, [story.slug, persistNow])

  /* A newer stop from another device wins — but never yank the page after
   * the reader has already moved. */
  useEffect(() => {
    let alive = true
    void loadPlayback('prophet', story.slug).then((stop) => {
      if (!alive || !stop || userMovedRef.current) return
      const local = loadProgress(story.slug)
      if (local && stop.updatedAt <= local.updatedAt + 1000) return
      const s = stop.position
      const nextChapter = Math.max(0, Math.min(story.chapters.length - 1,
        Math.floor(Number(s.chapter) || 0)))
      const paras = story.chapters[nextChapter]?.paragraphs.length ?? 1
      const nextPara = Math.max(0, Math.min(paras - 1,
        Math.floor(Number(s.paragraph) || 0)))
      const exact: ExactPos = {
        chapter: nextChapter,
        paragraph: nextPara,
        chunk: Math.max(0, Math.floor(Number(s.chunk) || 0)),
        offset: Math.max(0, Number(s.offset) || 0),
        chunkRatio: Math.max(0, Math.min(1, Number(s.chunkRatio) || 0)),
        charOffset: Math.max(0, Math.floor(Number(s.charOffset) || 0)),
        ratio: Math.max(0, Math.min(1, Number(s.ratio) || 0)),
        voiceId: typeof s.voiceId === 'string' ? s.voiceId : undefined,
      }
      posRef.current = exact
      setChapterIdx(nextChapter)
      setParaIdx(nextPara)
      setParaProgress(exact.ratio || 0)
    })
    return () => { alive = false }
  }, [story.slug, story.chapters])

  /* Save the current and next chapter for offline listening as soon as the
   * story opens. Runs behind the reader, never blocking the page. */
  useEffect(() => {
    const chapters = [story.chapters[chapterIdx], story.chapters[chapterIdx + 1]].filter(Boolean)
    const urls = chapters.flatMap((ch) => ch.paragraphs.flatMap((p) =>
      p.en ? narrationUrls(p.en, cfg.englishVoice) : []))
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
  }, [story, chapterIdx, cfg.englishVoice])

  // ambient for the current scene
  useEffect(() => {
    if (ambientOn) startAmbience(chapter?.ambience || 'wind')
    return () => { /* stop handled by unmount of next ambience start */ }
  }, [chapter?.ambience, ambientOn])

  // continuous reading: a new chapter opens at the top of the page
  const prevChapterRef = useRef(chapterIdx)
  useEffect(() => {
    if (prevChapterRef.current !== chapterIdx) {
      prevChapterRef.current = chapterIdx
      scrollToY(0)
    }
  }, [chapterIdx])

  // auto-scroll to the passage being narrated — cancellable on any tap/scroll
  const lastScrollRef = useRef({ chapter: -1, para: -1 })
  useEffect(() => {
    if (!autoScroll || !para) return
    const last = lastScrollRef.current
    lastScrollRef.current = { chapter: chapterIdx, para: paraIdx }
    // A fresh chapter starts at the top; don't yank the reader to its first passage.
    if (last.chapter !== chapterIdx && paraIdx === 0) return
    if (last.chapter === -1 && paraIdx === 0) return
    const el = document.getElementById(`p-${chapterIdx}-${paraIdx}`)
    if (!el) return
    scrollElementIntoView(el, { block: 'start', offset: -110 })
  }, [chapterIdx, paraIdx, autoScroll, para])

  const clearAdvance = () => {
    if (advanceTimer.current != null) {
      window.clearTimeout(advanceTimer.current)
      advanceTimer.current = null
    }
  }

  const markDone = useCallback((ch: number) => {
    if (ch < 0 || ch >= story.chapters.length) return
    const p = markChapterDone(story.slug, ch)
    completedRef.current = p.completed
    setCompleted(p.completed)
  }, [story.slug, story.chapters.length])

  const moveTo = useCallback((ch: number, para: number) => {
    const targetPara = Math.max(0, para)
    posRef.current = blankPos(ch, targetPara)
    setChapterIdx(ch)
    setParaIdx(targetPara)
    setParaProgress(0)
    setActiveChunk(null)
  }, [])

  // narration: speak the current passage, breathe, then advance
  useEffect(() => {
    if (!playing || !chapter || !para) return
    clearAdvance()
    let cancelled = false
    const voice = cfg.englishVoice
    const spans = chunkSpansOf(para.en, voice.maxChunk ?? 190)
    const pos = posRef.current
    const samePara = pos.chapter === chapterIdx && pos.paragraph === paraIdx
    let startChunk = 0
    let offsetSeconds = 0
    let offsetRatio = 0
    if (samePara && (pos.chunk > 0 || pos.offset > 0 || pos.chunkRatio > 0 || pos.charOffset > 0)) {
      if (pos.voiceId === voice.id && pos.chunk < spans.length) {
        startChunk = pos.chunk
        offsetSeconds = pos.offset
        offsetRatio = pos.chunkRatio
      } else if (spans.length) {
        const charAt = Math.max(0, Math.min(Math.max(0, para.en.length - 1), pos.charOffset || 0))
        let ci = spans.findIndex((s) => charAt >= s.start && charAt < s.end)
        if (ci < 0) ci = Math.max(0, spans.length - 1)
        startChunk = ci
        const span = spans[ci]
        offsetRatio = span.end > span.start
          ? Math.min(1, Math.max(0, (charAt - span.start) / (span.end - span.start)))
          : 0
      }
    }
    const run = speakHadith({
      arabic: '',
      english: para.en,
      kind: 'en',
      englishVoice: voice,
      rate: cfg.rate,
      startChunk,
      startOffsetSeconds: offsetSeconds,
      startOffsetRatio: offsetRatio,
      onDone: () => {
        if (cancelled) return
        const atChapterEnd = paraIdx + 1 >= chapter.paragraphs.length
        if (atChapterEnd && sleepRef.current === 'end') {
          markDone(chapterIdx)
          setPlaying(false)
          setSleep('off')
          return
        }
        advanceTimer.current = window.setTimeout(() => {
          if (paraIdx + 1 < chapter.paragraphs.length) {
            moveTo(chapterIdx, paraIdx + 1)
          } else if (chapterIdx + 1 < story.chapters.length) {
            markDone(chapterIdx)
            moveTo(chapterIdx + 1, 0)
          } else {
            markDone(chapterIdx)
            setPlaying(false)
          }
        }, pauseMs)
      },
      onProgress: (ratio: number) => { if (!cancelled) setParaProgress(ratio) },
      onChunkStart: (text: string) => { if (!cancelled) setActiveChunk(text) },
      onPosition: (index, total, currentTime, duration) => {
        if (cancelled) return
        const span = spans[index]
        if (!span) return
        if (posRef.current.chapter !== chapterIdx || posRef.current.paragraph !== paraIdx) return
        const ct = currentTime ?? 0
        const dur = duration && duration > 0 ? duration : 0
        const chunkRatio = dur > 0 ? Math.min(1, Math.max(0, ct / dur)) : 0
        const charOffset = Math.min(
          para.en.length,
          span.start + Math.floor((dur > 0 ? chunkRatio : 0) * (span.end - span.start)),
        )
        posRef.current = {
          chapter: chapterIdx,
          paragraph: paraIdx,
          chunk: index,
          offset: ct,
          chunkRatio,
          charOffset,
          ratio: total > 0 ? Math.min(1, (index + chunkRatio) / total) : 0,
          voiceId: voice.id,
        }
        persistNow(false)
      },
      onBuffering: (on) => { if (!cancelled) setBuffering(on) },
    })
    return () => {
      clearAdvance()
      setBuffering(false)
      // stop() reports the final audio time synchronously, so a pause saves
      // the exact mid-word position before the effect tears down.
      run()
      persistNow(true)
      cancelled = true
    }
  }, [playing, paraIdx, chapterIdx, chapter, cfg, pauseMs, story.chapters.length,
      markDone, moveTo, persistNow])

  // chapter change -> reset paragraph progress
  useEffect(() => {
    if (posRef.current.chapter === chapterIdx && posRef.current.paragraph === paraIdx) {
      setParaProgress(posRef.current.ratio || 0)
    } else {
      setParaProgress(0)
      setActiveChunk(null)
    }
  }, [chapterIdx, paraIdx])

  // mark a chapter complete when the reader reaches the end-of-chapter nav
  const chapterEndRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const el = chapterEndRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let marked = -1
    const observer = new IntersectionObserver((entries) => {
      if (marked === chapterIdx) return
      if (entries.some((e) => e.isIntersecting)) {
        marked = chapterIdx
        markDone(chapterIdx)
      }
    }, { threshold: 0.25 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [chapterIdx, markDone])

  // timed sleep
  useEffect(() => {
    if (!playing || sleep === 'off' || sleep === 'end') return
    const minutes = Number(sleep)
    const t = window.setTimeout(() => {
      setPlaying(false)
      setSleep('off')
    }, minutes * 60_000)
    return () => window.clearTimeout(t)
  }, [playing, sleep])

  useEffect(() => () => {
    voiceTokenRef.current += 1
    stopHadithAudio()
  }, [])

  const goChapter = useCallback((i: number) => {
    if (i < 0 || i >= story.chapters.length) return
    userMovedRef.current = true
    moveTo(i, 0)
  }, [story.chapters.length, moveTo])

  const goNextChapter = useCallback(() => {
    if (chapterIdx + 1 >= story.chapters.length) return
    markDone(chapterIdx)
    goChapter(chapterIdx + 1)
  }, [chapterIdx, story.chapters.length, markDone, goChapter])

  /** Step a passage, crossing chapter boundaries in either direction. */
  const jumpPassage = useCallback((delta: number) => {
    if (!chapter) return
    userMovedRef.current = true
    const next = paraIdx + delta
    if (next >= 0 && next < chapter.paragraphs.length) { moveTo(chapterIdx, next); return }
    if (next < 0 && chapterIdx > 0) {
      const ci = chapterIdx - 1
      moveTo(ci, Math.max(0, story.chapters[ci].paragraphs.length - 1))
    } else if (next >= chapter.paragraphs.length && chapterIdx + 1 < story.chapters.length) {
      markDone(chapterIdx)
      moveTo(chapterIdx + 1, 0)
    }
  }, [chapter, paraIdx, chapterIdx, story.chapters, moveTo, markDone])

  const togglePlay = () => {
    if (!para || voiceLoad) return
    if (playing) {
      setPlaying(false)
    } else {
      setPlaying(true)
      setDockOpen(true)
      setDockView('player')
    }
  }

  const stopAll = () => {
    voiceTokenRef.current += 1
    setVoiceLoad(null)
    setPlaying(false)
    stopHadithAudio()
    clearAdvance()
    posRef.current = blankPos(chapterIdx, paraIdx)
    persistNow(true)
    setParaProgress(0)
    setActiveChunk(null)
  }

  const updateRate = (rate: number) => {
    setCfg((c) => {
      const next = { ...c, rate }
      const base = loadNarratorConfig()
      saveNarratorConfig({ ...base, englishVoice: next.englishVoice, rate })
      return next
    })
  }

  const selectVoice = (nextVoice: NarrationVoice) => {
    if (!nextVoice || voiceLoad) return
    if (nextVoice.id === cfg.englishVoice.id) return
    const token = ++voiceTokenRef.current
    // Stop the current voice; its final position is captured synchronously.
    setPlaying(false)
    setBuffering(false)
    const currentPara = para
    if (!currentPara) {
      setCfg((c) => ({ ...c, englishVoice: nextVoice }))
      return
    }
    const urls = narrationUrls(currentPara.en, nextVoice)
    if (!urls.length) {
      setCfg((c) => ({ ...c, englishVoice: nextVoice }))
      return
    }
    setVoiceLoad({ voiceId: nextVoice.id, pct: 0 })
    // Show the live download progress on the main play button right away.
    setDockView('player')
    void prefetchAudio(urls, {
      concurrency: 2,
      onProgress: (p) => {
        if (voiceTokenRef.current !== token) return
        const pct = p.total ? Math.round(((p.done + p.failed) / p.total) * 100) : 100
        setVoiceLoad({ voiceId: nextVoice.id, pct })
      },
    }).then((p) => {
      if (voiceTokenRef.current !== token) return
      const pct = p.total ? Math.round(((p.done + p.failed) / p.total) * 100) : 100
      setVoiceLoad({ voiceId: nextVoice.id, pct })
      setCfg((c) => ({ ...c, englishVoice: nextVoice }))
      const base = loadNarratorConfig()
      saveNarratorConfig({ ...base, englishVoice: nextVoice, rate: cfgRef.current.rate })
      setVoiceLoad(null)
      setDockView('player')
      setPlaying(true)
    })
  }

  const currentRatio = para ? Math.min(1, Math.max(0, paraProgress)) : 0
  const paraCount = chapter?.paragraphs.length || 0
  const chapterPct = paraCount
    ? Math.min(100, ((paraIdx + (playing ? currentRatio : 0)) / paraCount) * 100)
    : 0
  const stepDisabledPrev = chapterIdx === 0 && paraIdx === 0
  const stepDisabledNext = chapterIdx >= story.chapters.length - 1 && paraIdx >= paraCount - 1
  const completedCount = Math.max(0, Math.min(story.chapters.length, completed + 1))
  const ringVisible = !!voiceLoad || (playing && (buffering || (paraProgress === 0 && offline.total > 0 && offlinePct < 100)))
  const ringPct = voiceLoad ? voiceLoad.pct : offlinePct
  const ringIndeterminate = !voiceLoad && buffering && offlinePct >= 100
  const voiceLoadLabel = voiceLoad
    ? ENGLISH_VOICES.find((v) => v.id === voiceLoad.voiceId)?.label.split('·')[0].trim() || 'New voice'
    : ''

  // The story reader is an immersive surface: on phones the floating guide
  // button would sit on top of the narration dock, so hide it while reading.
  useEffect(() => {
    document.body.classList.add('story-immersive')
    return () => document.body.classList.remove('story-immersive')
  }, [])

  const artPrompt = chapter
    ? `Cinematic wide landscape for "${chapter.title}" — ${chapter.summary} Scene: ${story.sceneTitle}, ${story.period}. No people, no faces, no figures, no text or lettering. Painterly realism with Islamic geometric and architectural detail, warm golden light, deep atmospheric depth, 16:9 composition suitable for a story cover.`
    : ''

  const copyArtPrompt = async () => {
    try {
      await navigator.clipboard.writeText(artPrompt)
      setArtCopied(true)
      window.setTimeout(() => setArtCopied(false), 2200)
    } catch { /* clipboard blocked — the prompt remains selectable */ }
  }

  const playerView = (
    <motion.div key="player" className="qc-view"
                initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }} transition={{ duration: .18 }}>
      <div className="qc-head">
        <div className="qc-title" role="group" aria-label="Now narrating">
          <strong>{chapter?.title || story.nameEn}</strong>
          <small>Chapter {chapterIdx + 1} of {story.chapters.length} · Passage {paraIdx + 1} of {paraCount}</small>
        </div>
        <button type="button" className="qc-circle qc-collapse" aria-label="Collapse player"
                onClick={() => setDockOpen(false)}>
          <Icon name="chevron-down" size={19} />
        </button>
      </div>

      <div className="qc-progress">
        <input type="range" min={1} max={Math.max(1, paraCount)} step={1}
               value={paraIdx + 1}
               onChange={(e) => {
                 userMovedRef.current = true
                 moveTo(chapterIdx, Number(e.target.value) - 1)
               }}
               aria-label="Seek to passage" />
        <i style={{ width: `${currentRatio * 100}%` }} aria-hidden="true" />
      </div>
      <div className="qc-times">
        <span>
          {voiceLoad
            ? `Downloading voice… ${voiceLoad.pct}%`
            : playing && currentRatio === 0
              ? (offlinePct > 0 && offlinePct < 100 ? `Loading narration… ${offlinePct}%` : 'Preparing voice…')
              : `${Math.round(currentRatio * 100)}%`}
        </span>
        <span>Passage {paraIdx + 1} / {paraCount}</span>
        <span>{chapter?.minutes ?? 0} min chapter</span>
      </div>

      <div className="qc-controls" role="group" aria-label="Narration controls">
        <button type="button" className="qc-ctl" onClick={() => jumpPassage(-1)}
                disabled={stepDisabledPrev} aria-label="Previous passage">
          <Icon name="arrow-left" size={19} /><span>Prev</span>
        </button>
        <button type="button" className={`qc-ctl qc-ctl-speed${cfg.rate !== 1 ? ' is-alt' : ''}`}
                onClick={() => setDockView('more')}
                aria-label={`Narration speed ${fmtRate(cfg.rate)}. Open settings`}>
          <b>{fmtRate(cfg.rate)}</b><span>Speed</span>
        </button>
        <button type="button" className="qc-play" onClick={togglePlay}
                disabled={!para}
                aria-label={voiceLoad ? `Downloading new voice ${voiceLoad.pct}%` : playing ? 'Pause narration' : 'Play narration'}>
          {voiceLoad
            ? <NarrationProgressRing pct={voiceLoad.pct} size={40} stroke={4} className="on-btn" label={`Downloading new voice ${voiceLoad.pct}%`} />
            : <Icon name={playing ? 'pause' : 'play'} size={28} />}
        </button>
        <button type="button" className="qc-ctl qc-ctl-stop" onClick={stopAll}
                disabled={!playing && paraProgress === 0 && !voiceLoad} aria-label="Stop narration">
          <Icon name="stop" size={17} /><span>Stop</span>
        </button>
        <button type="button" className="qc-ctl" onClick={() => setDockView('more')}
                aria-label="More narration settings">
          <Icon name="more" size={20} /><span>More</span>
        </button>
        <button type="button" className="qc-ctl" onClick={() => jumpPassage(1)}
                disabled={stepDisabledNext} aria-label="Next passage">
          <Icon name="arrow-right" size={19} /><span>Next</span>
        </button>
      </div>
      {voiceLoad && (
        <p className="qc-note" role="status" aria-live="polite">
          Downloading {voiceLoadLabel}… {voiceLoad.pct}% · starts automatically when ready.
        </p>
      )}
      {!voiceLoad && offline.total > 0 && (
        <p className="qc-note">
          {offlinePct >= 100
            ? 'This chapter is saved for offline listening.'
            : `Saving this chapter for offline… ${offlinePct}%`}
        </p>
      )}
    </motion.div>
  )

  const moreView = (
    <motion.div key="more" className="qc-view qc-more"
                initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 18 }} transition={{ duration: .18 }}>
      <div className="qc-head">
        <button type="button" className="qc-circle" aria-label="Back to the player"
                onClick={() => setDockView('player')}>
          <Icon name="arrow-left" size={18} />
        </button>
        <div className="qc-head-body">
          <strong>Narration settings</strong>
          <span>{cfg.englishVoice.label.split('·')[0].trim()} · {fmtRate(cfg.rate)} · {sleep === 'off' ? 'no sleep timer' : `sleep ${sleep === 'end' ? 'at chapter end' : `${sleep} min`}`}</span>
        </div>
        <button type="button" className="qc-circle qc-collapse" aria-label="Collapse player"
                onClick={() => setDockOpen(false)}>
          <Icon name="chevron-down" size={19} />
        </button>
      </div>

      <div className="qc-more-scroll">
        <section className="qc-section qc-speed-section">
          <h4>Narration speed</h4>
          <div className="qc-speed-value">{fmtRate(cfg.rate)}</div>
          <input type="range" className="quran-speed-range qc-speed-slider" min={0.5} max={3} step={0.05}
                 value={cfg.rate}
                 onChange={(e) => updateRate(Number(e.target.value))}
                 aria-label="Narration speed" />
          <div className="qc-speed-scale" aria-hidden="true">
            <span>0.5×</span><span>1×</span><span>2×</span><span>3×</span>
          </div>
          <div className="qc-seg qc-seg-wrap" role="group" aria-label="Speed presets" style={{ marginTop: 8 }}>
            {([[0.8, 'Gentle'], [1, 'Measured'], [1.15, 'Storyteller'], [1.35, 'Brisk']] as const).map(([r, l]) => (
              <button key={r} type="button" aria-pressed={Math.abs(cfg.rate - r) < 0.03}
                      className={Math.abs(cfg.rate - r) < 0.03 ? 'active' : ''}
                      onClick={() => updateRate(r)}>{l}</button>
            ))}
          </div>
        </section>

        <section className="qc-section">
          <h4>Storyteller voice</h4>
          <select className="qc-select" value={voiceLoad?.voiceId ?? cfg.englishVoice.id}
                  disabled={!!voiceLoad}
                  onChange={(e) => {
                    const v = ENGLISH_VOICES.find((x) => x.id === e.target.value)
                    if (v) selectVoice(v)
                  }}
                  aria-label="Choose a narrator voice">
            {ENGLISH_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
          {voiceLoad && (
            <div className="pth-voice-loading" role="status" aria-live="polite">
              <NarrationProgressRing pct={voiceLoad.pct} size={26} stroke={3} />
              <span><b>{voiceLoadLabel}</b> — downloading {voiceLoad.pct}%. Playback will start automatically when ready.</span>
            </div>
          )}
          <p className="pth-dock-hint">Aura documentary voices carry emotion and pacing. If the voice service is unreachable the reader falls back to your device voice automatically.</p>
        </section>

        <section className="qc-section">
          <h4>Between passages</h4>
          <div className="qc-seg qc-seg-wrap" role="group" aria-label="Pause between passages">
            {PAUSES.map(([v, l]) => (
              <button key={v} type="button" aria-pressed={pauseMs === v}
                      className={pauseMs === v ? 'active' : ''}
                      onClick={() => setPauseMs(v)}>{l}</button>
            ))}
          </div>
          <p className="pth-dock-hint">A short breath after each passage lets the scene settle before the next one begins.</p>
        </section>

        <section className="qc-section">
          <h4>Sleep timer</h4>
          <div className="qc-seg qc-seg-wrap" role="group" aria-label="Sleep timer">
            {SLEEPS.map(([v, l]) => (
              <button key={v} type="button" aria-pressed={sleep === v}
                      className={sleep === v ? 'active' : ''}
                      onClick={() => setSleep(v)}>{l}</button>
            ))}
          </div>
        </section>

        <section className="qc-section">
          <h4>While you listen</h4>
          <div className="qc-seg qc-seg-wrap" role="group" aria-label="Listening companions">
            <button type="button" aria-pressed={ambientOn}
                    className={ambientOn ? 'active' : ''}
                    onClick={() => setAmbientOn((v) => !v)}>
              <Icon name="volume" size={13} /> Scene sound {ambientOn ? 'on' : 'off'}
            </button>
            <button type="button" aria-pressed={autoScroll}
                    className={autoScroll ? 'active' : ''}
                    onClick={() => setAutoScroll((v) => !v)}>
              <Icon name="book-open" size={13} /> Follow text {autoScroll ? 'on' : 'off'}
            </button>
          </div>
        </section>

        <div className="qc-more-actions">
          <button type="button" className="islam-btn ghost"
                  onClick={() => { setDockView('player'); setDockOpen(false) }}>
            <Icon name="book-open" size={14} /> Back to the story
          </button>
        </div>
      </div>
    </motion.div>
  )

  const prevChapter = chapterIdx > 0 ? story.chapters[chapterIdx - 1] : null
  const nextChapter = chapterIdx + 1 < story.chapters.length ? story.chapters[chapterIdx + 1] : null

  return (
    <div className="pth-reader">
      {/* top bar */}
      <div className="pth-reader-top">
        <div className="pth-reader-top-inner">
          <Link to="/islam/prophets" className="pth-reader-back"><Icon name="arrow-left" size={15} /> Prophets</Link>
          <div className="pth-reader-title">
            <strong>{story.nameEn}<em className="pth-reader-ar" dir="rtl" lang="ar">{story.nameAr}</em></strong>
            <span>Chapter {chapterIdx + 1} of {story.chapters.length} · {chapter?.title}</span>
          </div>
          <select className="pth-reader-chapters" value={chapterIdx}
                  onChange={(e) => goChapter(Number(e.target.value))}
                  aria-label="Choose a chapter">
            {story.chapters.map((c, i) => (
              <option key={c.id} value={i}>
                {completed >= i ? '✓ ' : ''}{i + 1}. {c.title}
              </option>
            ))}
          </select>
          <button type="button" className="islam-btn ghost pth-reader-listen" onClick={togglePlay}
                  aria-label={playing ? 'Pause narration' : 'Listen to this chapter'}>
            <Icon name={voiceLoad ? 'clock' : playing ? 'pause' : 'play'} size={15} />
            <span className="pth-reader-listen-label">
              {voiceLoad ? `${voiceLoad.pct}%` : playing ? 'Pause' : 'Listen'}
            </span>
          </button>
        </div>
        <div className="pth-reader-progress"><i style={{ width: `${((chapterIdx + 1) / story.chapters.length) * 100}%` }} /></div>
      </div>

      <div className="pth-reader-layout">
        {/* chapter rail */}
        <aside className="pth-rail" aria-label="Chapters">
          <div className="pth-rail-head">
            <span>Chapters</span>
            <small>{completedCount} of {story.chapters.length} read</small>
          </div>
          {story.chapters.map((c, i) => {
            const done = completed >= i
            return (
              <button key={c.id} type="button"
                      className={`pth-rail-item${i === chapterIdx ? ' is-current' : ''}${done ? ' is-done' : ''}`}
                      aria-current={i === chapterIdx ? 'page' : undefined}
                      onClick={() => goChapter(i)}>
                <span className="pth-rail-num">{done && i !== chapterIdx ? <Icon name="check" size={12} /> : i + 1}</span>
                <span className="pth-rail-body">
                  <span className="pth-rail-title">{c.title}</span>
                  <span className="pth-rail-meta">
                    {c.minutes} min{c.extra ? ' · deep dive' : ''}{done ? ' · read' : ''}
                  </span>
                </span>
              </button>
            )
          })}
        </aside>

        {/* main */}
        <main className="pth-reader-main">
          {/* chapter hero */}
          <motion.section className="pth-chapter-hero"
                          initial={{ opacity: 0, y: 22 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}>
            <img src={chapterPicture(story.slug, story.chapters, chapterIdx)} alt="" width={960} height={600} />
            <div className="pth-chapter-veil" />
            <div className="pth-chapter-info">
              <span className="pth-chapter-count">Chapter {chapterIdx + 1} of {story.chapters.length}</span>
              <h2 className="pth-chapter-title">{chapter?.title}</h2>
              <p className="pth-chapter-summary">{chapter?.summary}</p>
              <div className="pth-chapter-meta">
                <span>{chapter?.minutes} min</span>
                <span>·</span>
                <span>{chapter?.paragraphs.length} passages</span>
                {chapter?.quranRefs?.map((r) => <span key={r} className="islam-chip gold">{`Q ${r}`}</span>)}
              </div>
            </div>
          </motion.section>

          {/* paragraphs */}
          <article className="pth-chapter-body">
            {chapter?.paragraphs.map((p, i) => (
              <section key={i} id={`p-${chapterIdx}-${i}`} className={`pth-para${i === paraIdx ? ' is-current' : ''}${headingOf(p.en) ? ' is-title' : ''}`}>
                {chapter.extra && p.ar && <p className="pth-verse-ar" dir="rtl" lang="ar">{p.ar}</p>}
                {headingOf(p.en) ? <h3 className="pth-para-title">{headingOf(p.en)}</h3>
                  : isArabic(p.en) ? <p className="pth-verse-ar" dir="rtl" lang="ar">{p.en}</p>
                  : splitSentences(p.en).map((s, j) => {
                  const active = i === paraIdx && j === activeSentenceIndex(p.en, activeChunk)
                  return (
                    <p key={j} className={`pth-sentence${active ? ' is-active' : ''}`}>{s}</p>
                  )
                })}
                {p.ref && (quranLink(p.ref)
                  ? <a className="pth-ref" href={quranLink(p.ref)!} target="_blank" rel="noreferrer noopener">{p.ref} <Icon name="external" size={10} /></a>
                  : <span className="pth-ref">{p.ref}</span>)}
              </section>
            ))}
            {chapter?.sourceNote && <p className="pth-source-note">Sources: {chapter.sourceNote}</p>}
          </article>

          {/* continuous reading: chapter checkpoints + Previous / Next cards */}
          <nav className="pth-chapter-nav" aria-label="Chapter navigation" ref={chapterEndRef}>
            <div className="pth-chapter-nav-head">
              <span className="islam-eyebrow">Continue reading</span>
              <span className="pth-chapter-nav-progress">
                <i style={{ width: `${((chapterIdx + 1) / story.chapters.length) * 100}%` }} />
              </span>
              <small>Chapter {chapterIdx + 1} of {story.chapters.length} · {completedCount} read</small>
            </div>
            <div className="pth-chapter-nav-grid">
              {prevChapter ? (
                <button type="button" className="pth-chapter-nav-card is-prev"
                        onClick={() => goChapter(chapterIdx - 1)}>
                  <span className="pth-chapter-nav-kicker"><Icon name="arrow-left" size={14} /> Previous chapter</span>
                  <strong>{prevChapter.title}</strong>
                  <small>{prevChapter.minutes} min · Chapter {chapterIdx}</small>
                </button>
              ) : (
                <span className="pth-chapter-nav-card is-prev is-disabled" aria-disabled="true">
                  <span className="pth-chapter-nav-kicker"><Icon name="arrow-left" size={14} /> Previous chapter</span>
                  <strong>You are at the beginning</strong>
                  <small>{story.nameEn}</small>
                </span>
              )}
              {nextChapter ? (
                <button type="button" className="pth-chapter-nav-card is-next"
                        onClick={goNextChapter}>
                  <span className="pth-chapter-nav-kicker">Next chapter <Icon name="arrow-right" size={14} /></span>
                  <strong>{nextChapter.title}</strong>
                  <small>Chapter {chapterIdx + 2} · {nextChapter.minutes} min</small>
                </button>
              ) : (
                <Link to="/islam/prophets" className="pth-chapter-nav-card is-next is-finish">
                  <span className="pth-chapter-nav-kicker">Story complete <Icon name="check" size={14} /></span>
                  <strong>Return to the prophets</strong>
                  <small>May peace be upon him</small>
                </Link>
              )}
            </div>
            {chapterIdx > 0 && (
              <button type="button" className="pth-chapter-nav-restart"
                      onClick={() => goChapter(0)}>
                <Icon name="book-open" size={13} /> Start from the beginning
              </button>
            )}
          </nav>

          {/* art direction: every scene is illustrated without human figures */}
          <section className="pth-art namets-glass-soft">
            <div className="pth-art-intro">
              <span className="islam-eyebrow">Art direction</span>
              <h3>Picture this chapter</h3>
              <p>Every story image is a landscape, a place or an object — never a face. Copy a ready-made prompt to commission your own cover in the same visual language.</p>
            </div>
            <details className="pth-art-prompt">
              <summary>View art prompt</summary>
              <p>{artPrompt}</p>
              <button type="button" className="islam-btn ghost" onClick={copyArtPrompt}>
                <Icon name={artCopied ? 'check' : 'copy'} size={14} /> {artCopied ? 'Copied' : 'Copy prompt'}
              </button>
            </details>
          </section>

          {/* lessons + sources */}
          <section className="pth-lessons namets-glass-soft">
            <h3>Five lessons for today</h3>
            <ol>{story.lessons.map((l) => <li key={l}>{l}</li>)}</ol>
            <p className="pth-age"><b>Age &amp; death:</b> {story.ageNote}</p>
            <p className="pth-sources"><b>Sources:</b> {story.sources.join(' · ')}</p>
            <div className="pth-source-links">
              {firstSurah(story.quranRefs) && (
                <a href={`https://quran.com/${firstSurah(story.quranRefs)}`} target="_blank" rel="noreferrer noopener">
                  <Icon name="book-open" size={14} /> Read the passages on Qur’an.com <Icon name="external" size={11} />
                </a>
              )}
              <a href={`https://sunnah.com/search?q=${encodeURIComponent(story.nameEn)}`} target="_blank" rel="noreferrer noopener">
                <Icon name="scroll" size={14} /> Search the hadith on Sunnah.com <Icon name="external" size={11} />
              </a>
            </div>
          </section>
        </main>
      </div>

      {/* narrator dock — same six-slot glass strip as the Qur'an console */}
      {createPortal((
        <>
          {dockOpen && dockView === 'more' && (
            <motion.div className="qc-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setDockView('player')} aria-hidden="true" />
          )}
          <motion.div
            layout
            transition={{ type: 'spring', stiffness: 420, damping: 38, mass: 0.9 }}
            className={`pth-player${dockOpen ? ' is-open' : ''}${dockView === 'more' ? ' is-more' : ''}`}
            role="region" aria-label="Story narration player">
            {ringVisible && !(dockOpen && voiceLoad) && (
              <NarrationProgressRing
                pct={ringPct}
                size={48}
                stroke={4}
                className="narr-ring-dock"
                indeterminate={ringIndeterminate}
                label={voiceLoad
                  ? `Downloading ${voiceLoadLabel} ${voiceLoad.pct}%`
                  : ringIndeterminate
                    ? 'Loading narration'
                    : `Narration downloaded ${ringPct}%`}
              />
            )}
            {!dockOpen ? (
              <motion.div key="mini" className="qc-collapsed"
                          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 40 }}>
                <button type="button" className="qc-mini-title" onClick={() => setDockOpen(true)}
                        aria-label="Open the narration player">
                  <strong>{chapter?.title || story.nameEn}</strong>
                  <small>Chapter {chapterIdx + 1} · Passage {paraIdx + 1} of {paraCount}</small>
                </button>
                <button type="button" className="qc-collapsed-play" onClick={() => {
                          if (voiceLoad) return
                          if (playing) { setPlaying(false); return }
                          setDockOpen(true)
                          setDockView('player')
                          if (para) setPlaying(true)
                        }}
                        disabled={!para}
                        aria-label={voiceLoad ? `Downloading new voice ${voiceLoad.pct}%` : playing ? 'Pause narration' : 'Play narration'}>
                  {voiceLoad
                    ? <NarrationProgressRing pct={voiceLoad.pct} size={34} stroke={3.5} className="on-btn" label={`Downloading new voice ${voiceLoad.pct}%`} />
                    : <Icon name={playing ? 'pause' : 'play'} size={24} />}
                </button>
                <button type="button" className="qc-expand" onClick={() => setDockOpen(true)}
                        aria-label="Open the player">
                  <Icon name="chevron-up" size={18} />
                </button>
                <span className="qc-mini-progress" aria-hidden="true"><i style={{ width: `${chapterPct}%` }} /></span>
              </motion.div>
            ) : (
              <motion.div key="panel" className="qc-panel" layout
                          initial={{ opacity: 0, y: 14, scale: .98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 14, scale: .98 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
                <AnimatePresence mode="wait" initial={false}>
                  {dockView === 'player' ? playerView : moreView}
                </AnimatePresence>
              </motion.div>
            )}
          </motion.div>
        </>
      ), document.body)}
    </div>
  )
}
