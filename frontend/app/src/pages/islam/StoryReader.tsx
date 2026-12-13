import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import gsap from 'gsap'
import { Link, useParams } from 'react-router-dom'
import { ENGLISH_VOICES, narrationUrls, speakHadith, stopHadithAudio } from '../../lib/hadithAudio'
import { prefetchAudio } from '../../lib/audioStore'
import { flushPlayback, loadPlayback, savePlayback } from '../../lib/playback'
import { startAmbience } from './ambience'
import { loadProgress, loadStory, saveProgress, type ProphetStory, type StoryChapter } from './storyLoader'
import { assetUrl } from './storyLoader'
import Icon from './Icon'

/* ============================================================ helpers */
function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
}

function initialPosition(story: ProphetStory): { chapter: number; para: number } {
  const p = loadProgress(story.slug)
  if (p) {
    const ci = Math.min(p.chapter, story.chapters.length - 1)
    return { chapter: ci, para: Math.min(p.paragraph, Math.max(0, story.chapters[ci].paragraphs.length - 1)) }
  }
  return { chapter: 0, para: 0 }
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
  const [chapterIdx, setChapterIdx] = useState(() => initialPosition(story).chapter)
  const [paraIdx, setParaIdx] = useState(() => initialPosition(story).para)
  const [playing, setPlaying] = useState(false)
  const [paraProgress, setParaProgress] = useState(0)
  const [activeChunk, setActiveChunk] = useState<string | null>(null)
  const [cfg, setCfg] = useState(() => ({
    rate: 1,
    englishVoice: ENGLISH_VOICES[0],
  }))
  const [autoScroll, setAutoScroll] = useState(true)
  const [sleep, setSleep] = useState<'off' | '5' | '10' | '15' | '30' | 'end'>('off')
  const [ambientOn, setAmbientOn] = useState(false)
  const [pauseMs, setPauseMs] = useState(600)
  const [dockOpen, setDockOpen] = useState(false)
  const [dockView, setDockView] = useState<'player' | 'more'>('player')
  const [artCopied, setArtCopied] = useState(false)
  const [offline, setOffline] = useState<{ done: number; total: number }>({ done: 0, total: 0 })
  const userMovedRef = useRef(false)

  const chapter: StoryChapter = story.chapters[chapterIdx]
  const para = chapter?.paragraphs[paraIdx] ?? null
  const offlinePct = offline.total
    ? Math.min(100, Math.round((offline.done / offline.total) * 100))
    : 0
  const sleepRef = useRef(sleep)
  const advanceTimer = useRef<number | null>(null)

  useEffect(() => { sleepRef.current = sleep }, [sleep])

  // persist position locally + in the database
  useEffect(() => {
    if (chapterIdx >= 0 && chapterIdx < story.chapters.length) {
      saveProgress(story.slug, chapterIdx, paraIdx, chapterIdx)
      savePlayback('prophet', story.slug, { chapter: chapterIdx, paragraph: paraIdx })
    }
  }, [story.slug, chapterIdx, paraIdx])

  useEffect(() => () => flushPlayback('prophet', story.slug), [story.slug])

  /* A newer stop from another device wins — but never yank the page after
   * the reader has already moved. */
  useEffect(() => {
    let alive = true
    void loadPlayback('prophet', story.slug).then((stop) => {
      if (!alive || !stop || userMovedRef.current) return
      const local = loadProgress(story.slug)
      if (local && stop.updatedAt <= local.updatedAt + 1000) return
      const nextChapter = Math.max(0, Math.min(story.chapters.length - 1,
        Math.floor(Number(stop.position.chapter) || 0)))
      const paras = story.chapters[nextChapter]?.paragraphs.length ?? 1
      const nextPara = Math.max(0, Math.min(paras - 1,
        Math.floor(Number(stop.position.paragraph) || 0)))
      setChapterIdx(nextChapter)
      setParaIdx(nextPara)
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

  // auto-scroll to the passage being narrated (GSAP glide)
  useEffect(() => {
    if (!autoScroll || !para) return
    const el = document.getElementById(`p-${chapterIdx}-${paraIdx}`)
    if (!el) return
    const y = el.getBoundingClientRect().top + window.scrollY - 110
    gsap.to(window, { scrollTop: y, duration: 0.55, ease: 'power3.out' })
  }, [chapterIdx, paraIdx, autoScroll, para])

  const clearAdvance = () => {
    if (advanceTimer.current != null) {
      window.clearTimeout(advanceTimer.current)
      advanceTimer.current = null
    }
  }

  // narration: speak the current passage, breathe, then advance
  useEffect(() => {
    if (!playing || !chapter || !para) return
    clearAdvance()
    const run = speakHadith({
      arabic: '',
      english: para.en,
      kind: 'en',
      englishVoice: cfg.englishVoice,
      rate: cfg.rate,
      onDone: () => {
        const atChapterEnd = paraIdx + 1 >= chapter.paragraphs.length
        if (atChapterEnd && sleepRef.current === 'end') {
          setPlaying(false)
          setSleep('off')
          return
        }
        advanceTimer.current = window.setTimeout(() => {
          if (paraIdx + 1 < chapter.paragraphs.length) {
            setParaIdx(paraIdx + 1)
          } else if (chapterIdx + 1 < story.chapters.length) {
            setChapterIdx(chapterIdx + 1)
            setParaIdx(0)
          } else {
            setPlaying(false)
          }
        }, pauseMs)
      },
      onProgress: (ratio: number) => setParaProgress(ratio),
      onChunkStart: (text: string) => setActiveChunk(text),
    })
    return () => { clearAdvance(); run() }
  }, [playing, paraIdx, chapterIdx, chapter, cfg, pauseMs, story.chapters.length])

  // chapter change -> reset paragraph progress
  useEffect(() => {
    setParaProgress(0)
    setActiveChunk(null)
  }, [chapterIdx])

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

  useEffect(() => () => { stopHadithAudio() }, [])

  const goChapter = useCallback((i: number) => {
    if (i < 0 || i >= story.chapters.length) return
    userMovedRef.current = true
    setChapterIdx(i)
    setParaIdx(0)
  }, [story.chapters.length])

  /** Step a passage, crossing chapter boundaries in either direction. */
  const jumpPassage = useCallback((delta: number) => {
    if (!chapter) return
    userMovedRef.current = true
    const next = paraIdx + delta
    if (next >= 0 && next < chapter.paragraphs.length) { setParaIdx(next); return }
    if (next < 0 && chapterIdx > 0) {
      const ci = chapterIdx - 1
      setChapterIdx(ci)
      setParaIdx(Math.max(0, story.chapters[ci].paragraphs.length - 1))
    } else if (next >= chapter.paragraphs.length && chapterIdx + 1 < story.chapters.length) {
      setChapterIdx(chapterIdx + 1)
      setParaIdx(0)
    }
  }, [chapter, paraIdx, chapterIdx, story.chapters])

  const togglePlay = () => {
    if (!para) return
    if (playing) {
      setPlaying(false)
    } else {
      setPlaying(true)
      setDockOpen(true)
      setDockView('player')
    }
  }

  const stopAll = () => {
    setPlaying(false)
    stopHadithAudio()
    clearAdvance()
    setParaProgress(0)
    setActiveChunk(null)
  }

  const currentRatio = para ? Math.min(1, Math.max(0, paraProgress)) : 0
  const paraCount = chapter?.paragraphs.length || 0
  const chapterPct = paraCount
    ? Math.min(100, ((paraIdx + (playing ? currentRatio : 0)) / paraCount) * 100)
    : 0
  const stepDisabledPrev = chapterIdx === 0 && paraIdx === 0
  const stepDisabledNext = chapterIdx >= story.chapters.length - 1 && paraIdx >= paraCount - 1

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
                 setParaIdx(Number(e.target.value) - 1)
               }}
               aria-label="Seek to passage" />
        <i style={{ width: `${currentRatio * 100}%` }} aria-hidden="true" />
      </div>
      <div className="qc-times">
        <span>{playing && currentRatio === 0 ? 'Preparing voice…' : `${Math.round(currentRatio * 100)}%`}</span>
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
                aria-label={playing ? 'Pause narration' : 'Play narration'}>
          <Icon name={playing ? 'pause' : 'play'} size={28} />
        </button>
        <button type="button" className="qc-ctl qc-ctl-stop" onClick={stopAll}
                disabled={!playing && paraProgress === 0} aria-label="Stop narration">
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
      {offline.total > 0 && (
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
                 onChange={(e) => setCfg((c) => ({ ...c, rate: Number(e.target.value) }))}
                 aria-label="Narration speed" />
          <div className="qc-speed-scale" aria-hidden="true">
            <span>0.5×</span><span>1×</span><span>2×</span><span>3×</span>
          </div>
          <div className="qc-seg qc-seg-wrap" role="group" aria-label="Speed presets" style={{ marginTop: 8 }}>
            {([[0.8, 'Gentle'], [1, 'Measured'], [1.15, 'Storyteller'], [1.35, 'Brisk']] as const).map(([r, l]) => (
              <button key={r} type="button" aria-pressed={Math.abs(cfg.rate - r) < 0.03}
                      className={Math.abs(cfg.rate - r) < 0.03 ? 'active' : ''}
                      onClick={() => setCfg((c) => ({ ...c, rate: r }))}>{l}</button>
            ))}
          </div>
        </section>

        <section className="qc-section">
          <h4>Storyteller voice</h4>
          <select className="qc-select" value={cfg.englishVoice.id}
                  onChange={(e) => setCfg((c) => ({
                    ...c,
                    englishVoice: ENGLISH_VOICES.find((v) => v.id === e.target.value) ?? c.englishVoice,
                  }))}
                  aria-label="Choose a narrator voice">
            {ENGLISH_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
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
            {story.chapters.map((c, i) => <option key={c.id} value={i}>{i + 1}. {c.title}</option>)}
          </select>
          <button type="button" className="islam-btn ghost pth-reader-listen" onClick={togglePlay}
                  aria-label={playing ? 'Pause narration' : 'Listen to this chapter'}>
            <Icon name={playing ? 'pause' : 'play'} size={15} />
            <span className="pth-reader-listen-label">{playing ? 'Pause' : 'Listen'}</span>
          </button>
        </div>
        <div className="pth-reader-progress"><i style={{ width: `${((chapterIdx + 1) / story.chapters.length) * 100}%` }} /></div>
      </div>

      <div className="pth-reader-layout">
        {/* chapter rail */}
        <aside className="pth-rail" aria-label="Chapters">
          {story.chapters.map((c, i) => (
            <button key={c.id} type="button"
                    className={`pth-rail-item${i === chapterIdx ? ' is-current' : ''}`}
                    onClick={() => goChapter(i)}>
              <span className="pth-rail-num">{i + 1}</span>
              <span className="pth-rail-body">
                <span className="pth-rail-title">{c.title}</span>
                <span className="pth-rail-meta">{c.minutes} min{c.extra ? ' · deep dive' : ''}</span>
              </span>
            </button>
          ))}
        </aside>

        {/* main */}
        <main className="pth-reader-main">
          {/* chapter hero */}
          <motion.section className="pth-chapter-hero"
                          initial={{ opacity: 0, y: 22 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.7, ease: 'easeOut' }}>
            <img src={assetUrl(chapter?.image || story.cover)} alt={chapter?.title} />
            <div className="pth-chapter-veil" />
            <div className="pth-chapter-info">
              <span className="islam-eyebrow">Chapter {chapterIdx + 1} of {story.chapters.length}{chapter?.extra ? ' · deep dive' : ''}</span>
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
              <section key={i} id={`p-${chapterIdx}-${i}`} className={`pth-para${i === paraIdx ? ' is-current' : ''}`}>
                {splitSentences(p.en).map((s, j) => {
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
          </article>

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
                          if (playing) { setPlaying(false); return }
                          setDockOpen(true)
                          setDockView('player')
                          if (para) setPlaying(true)
                        }}
                        disabled={!para}
                        aria-label={playing ? 'Pause narration' : 'Play narration'}>
                  <Icon name={playing ? 'pause' : 'play'} size={24} />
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
