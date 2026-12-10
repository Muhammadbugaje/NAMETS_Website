import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { Link, useParams } from 'react-router-dom'
import { ENGLISH_VOICES, speakHadith } from '../../lib/hadithAudio'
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
  const [showVoice, setShowVoice] = useState(false)
  const [ambientOn, setAmbientOn] = useState(false)

  const chapter: StoryChapter = story.chapters[chapterIdx]
  const para = chapter?.paragraphs[paraIdx] ?? null

  // persist position
  useEffect(() => {
    if (chapterIdx >= 0 && chapterIdx < story.chapters.length) {
      saveProgress(story.slug, chapterIdx, paraIdx, chapterIdx)
    }
  }, [story.slug, chapterIdx, paraIdx])

  // ambient for the current scene
  useEffect(() => {
    if (ambientOn) startAmbience(chapter?.ambience || 'wind')
    return () => { /* stop handled by unmount of next ambience start */ }
  }, [chapter?.ambience, ambientOn])

  // auto-scroll to the paragraph being narrated (GSAP tween for a smooth glide)
  useEffect(() => {
    if (!autoScroll || !para) return
    const el = document.getElementById(`p-${chapterIdx}-${paraIdx}`)
    if (!el) return
    const y = el.getBoundingClientRect().top + window.scrollY - 110
    gsap.to(window, { scrollTop: y, duration: 0.55, ease: 'power3.out' })
  }, [chapterIdx, paraIdx, autoScroll, para])

  // narration: speak the current paragraph, advance on done
  useEffect(() => {
    if (!playing || !chapter || !para) return
    let stop: (() => void) | undefined
    const run = speakHadith({
      arabic: '',
      english: para.en,
      kind: 'en',
      englishVoice: cfg.englishVoice,
      rate: cfg.rate,
      onDone: () => {
        if (paraIdx + 1 < chapter.paragraphs.length) {
          setParaIdx(paraIdx + 1)
        } else if (chapterIdx + 1 < story.chapters.length) {
          setChapterIdx(chapterIdx + 1)
          setParaIdx(0)
        } else {
          setPlaying(false)
        }
      },
      onProgress: (ratio: number) => setParaProgress(ratio),
      onChunkStart: (text: string) => setActiveChunk(text),
    })
    stop = run
    return () => { stop?.() }
  }, [playing, paraIdx, chapterIdx, chapter, cfg])

  // chapter change -> reset paragraph progress
  useEffect(() => {
    setParaProgress(0)
    setActiveChunk(null)
  }, [chapterIdx])

  const goChapter = useCallback((i: number) => {
    if (i < 0 || i >= story.chapters.length) return
    setChapterIdx(i)
    setParaIdx(0)
  }, [story.chapters.length])

  const stepPara = useCallback((delta: number) => {
    if (!chapter) return
    const next = paraIdx + delta
    if (next < 0 || next >= chapter.paragraphs.length) return
    setParaIdx(next)
  }, [chapter, paraIdx])

  const currentRatio = para ? Math.min(1, Math.max(0, paraProgress)) : 0

  return (
    <div className="pth-reader">
      {/* top bar */}
      <div className="pth-reader-top">
        <div className="pth-reader-top-inner">
          <Link to="/islam/prophets" className="pth-reader-back"><Icon name="arrow-left" size={15} /> Prophets</Link>
          <div className="pth-reader-title">
            <strong>{story.nameEn}</strong>
            <span>Chapter {chapterIdx + 1} of {story.chapters.length} · {chapter?.title}</span>
          </div>
          <button type="button" className="islam-btn ghost" onClick={() => setPlaying((v) => !v)}>
            <Icon name={playing ? 'pause' : 'play'} size={15} /> {playing ? 'Pause' : 'Listen'}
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
                {p.ref && <span className="pth-ref">{p.ref}</span>}
              </section>
            ))}
          </article>

          {/* lessons + sources */}
          <section className="pth-lessons namets-glass-soft">
            <h3>Five lessons for today</h3>
            <ol>{story.lessons.map((l) => <li key={l}>{l}</li>)}</ol>
            <p className="pth-age"><b>Age &amp; death:</b> {story.ageNote}</p>
            <p className="pth-sources"><b>Sources:</b> {story.sources.join(' · ')}</p>
          </section>
        </main>
      </div>

      {/* narrator dock */}
      <div className="pth-dock">
        <div className="pth-dock-inner">
          <button type="button" className="pth-dock-btn" onClick={() => stepPara(-1)} disabled={paraIdx <= 0} aria-label="Previous passage"><Icon name="arrow-left" size={16} /></button>
          <button type="button" className="pth-dock-play" onClick={() => setPlaying((v) => !v)} aria-label={playing ? 'Pause narration' : 'Play narration'}>
            <Icon name={playing ? 'pause' : 'play'} size={18} />
          </button>
          <button type="button" className="pth-dock-btn" onClick={() => stepPara(1)} disabled={!para || paraIdx >= chapter?.paragraphs.length - 1} aria-label="Next passage"><Icon name="arrow-right" size={16} /></button>
          <div className="pth-dock-progress" aria-hidden="true">
            <i style={{ width: `${currentRatio * 100}%` }} />
          </div>
        </div>
        <div className="pth-dock-controls">
          <button type="button" className="pth-dock-btn" onClick={() => setShowVoice((v) => !v)} aria-expanded={showVoice}><Icon name="sliders" size={15} /> Voice &amp; speed</button>
          <div className="quran-seg" role="group" aria-label="Narration speed">
            {[0.75, 0.9, 1, 1.1, 1.25, 1.5].map((r) => (
              <button key={r} type="button" aria-pressed={cfg.rate === r} className={cfg.rate === r ? 'active' : ''} onClick={() => setCfg({ ...cfg, rate: r })}>{r}×</button>
            ))}
          </div>
          <div className="quran-seg" role="group" aria-label="Sleep timer">
            {(['off', '5', '10', '15', '30', 'end'] as const).map((s) => (
              <button key={s} type="button" aria-pressed={sleep === s} className={sleep === s ? 'active' : ''} onClick={() => setSleep(s)}>
                {s === 'off' ? 'Sleep off' : s === 'end' ? 'Sleep · end chapter' : `Sleep ${s}m`}
              </button>
            ))}
          </div>
          <button type="button" className={`pth-dock-btn${ambientOn ? ' is-on' : ''}`} onClick={() => setAmbientOn((v) => !v)} aria-pressed={ambientOn}>
            <Icon name="volume" size={15} /> Ambience
          </button>
          <button type="button" className="pth-dock-btn" onClick={() => setAutoScroll((v) => !v)} aria-pressed={autoScroll}>Follow text</button>
        </div>
        {showVoice && (
          <div className="pth-voice-sheet namets-glass-soft">
            <label>
              <span>English voice</span>
              <select value={cfg.englishVoice.id} onChange={(e) => setCfg({ ...cfg, englishVoice: ENGLISH_VOICES.find((v) => v.id === e.target.value) ?? cfg.englishVoice })}>
                {ENGLISH_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </label>
            <div className="quran-seg">
              {[0.75, 0.9, 1, 1.1, 1.25, 1.5].map((r) => (
                <button key={r} type="button" aria-pressed={cfg.rate === r} className={cfg.rate === r ? 'active' : ''} onClick={() => setCfg({ ...cfg, rate: r })}>{r}×</button>
              ))}
            </div>
            <p className="pth-voice-note">Aura documentary voices take priority; if the Worker AI binding is unavailable the app falls back to Google TTS automatically.</p>
          </div>
        )}
      </div>
    </div>
  )
}
