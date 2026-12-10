import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { speakHadith, stopHadithAudio, ARABIC_VOICES, ENGLISH_VOICES, NarrationVoice } from '../../lib/hadithAudio'
import Icon from './Icon'

/**
 * Duolingo-style story narrator: an animated Arab-styled avatar (SVG
 * character — turban, beard, robe, expressive face) that pops up,
 * narrates the current scene with streamed TTS, gestures while speaking,
 * and can be paused / speed-changed / voice-swapped mid-story.
 * Narration follows the visible scene and auto-advances the page.
 */
export type NarratorMood = 'idle' | 'happy' | 'serious' | 'awe' | 'warm' | 'sad'

export interface NarratorConfig {
  arabicVoice: NarrationVoice
  englishVoice: NarrationVoice
  rate: number
}

export interface NarratorSegment {
  text: string        // English (or Arabic when lang==='ar')
  arabicText?: string
  mood?: NarratorMood
  image?: string       // unsplash scene image (optional enhancement)
}

export interface NarratorHandle {
  play: () => void
  pause: () => void
  resume: () => void
  stop: () => void
  seek: (index: number) => void
}

const CONFIG_KEY = 'namets:narrator:config'

export function loadNarratorConfig(): NarratorConfig {
  try {
    const raw = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}')
    const ar = ARABIC_VOICES.find((v) => v.id === raw.arabic) ?? ARABIC_VOICES[0]
    const en = ENGLISH_VOICES.find((v) => v.id === raw.english) ?? ENGLISH_VOICES[0]
    const rate = typeof raw.rate === 'number' && raw.rate >= 0.6 && raw.rate <= 1.8 ? raw.rate : 1
    return { arabicVoice: ar, englishVoice: en, rate }
  } catch {
    return { arabicVoice: ARABIC_VOICES[0], englishVoice: ENGLISH_VOICES[0], rate: 1 }
  }
}

export function saveNarratorConfig(cfg: NarratorConfig) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify({ arabic: cfg.arabicVoice.id, english: cfg.englishVoice.id, rate: cfg.rate }))
  } catch { /* ignore */ }
}

/** Rough spoken-time estimate: English ~150 wpm at 1x; Arabic ~110 wpm. */
export function estimateMinutes(text: string, rate: number, isArabic = false): number {
  const words = text.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
  const wpm = (isArabic ? 110 : 150) * Math.max(0.5, rate)
  return Math.max(0.2, words / wpm)
}

/* ---------------------------------------------------------- avatar (SVG) */
const MOOD_FACE: Record<NarratorMood, { brows: string; mouth: string; eyes: string }> = {
  idle: { brows: 'M30 52 Q36 49 42 52 M58 52 Q64 49 70 52', mouth: 'M42 76 Q50 79 58 76', eyes: 'M32 60 Q36 63 40 60 M60 60 Q64 63 68 60' },
  happy: { brows: 'M30 51 Q36 48 42 51 M58 51 Q64 48 70 51', mouth: 'M40 74 Q50 84 60 74', eyes: 'M32 60 Q36 57 40 60 M60 60 Q64 57 68 60' },
  serious: { brows: 'M30 50 L42 55 M70 50 L58 55', mouth: 'M42 77 L58 77', eyes: 'M32 61 L40 61 M60 61 L68 61' },
  awe: { brows: 'M30 48 Q36 44 42 48 M58 48 Q64 44 70 48', mouth: 'M45 75 Q50 82 55 75', eyes: 'M32 59 Q36 56 40 59 M60 59 Q64 56 68 59' },
  warm: { brows: 'M30 52 Q36 50 42 52 M58 52 Q64 50 70 52', mouth: 'M41 75 Q50 81 59 75', eyes: 'M32 61 Q36 58 40 61 M60 61 Q64 58 68 61' },
  sad: { brows: 'M30 55 Q36 51 42 53 M70 55 Q64 51 58 53', mouth: 'M43 79 Q50 75 57 79', eyes: 'M32 62 Q36 60 40 62 M60 62 Q64 60 68 62' },
}

export function NarratorAvatar({ mood, speaking, size = 92 }: { mood: NarratorMood; speaking: boolean; size?: number }) {
  const face = MOOD_FACE[mood] ?? MOOD_FACE.idle
  return (
    <svg viewBox="0 0 100 118" width={size} height={size * 1.18} role="img" aria-label={`Narrator is ${mood}`} className={`narrator-avatar${speaking ? ' is-speaking' : ''}`}>
      {/* robe */}
      <path d="M14 118 C16 92 26 80 50 80 C74 80 84 92 86 118 Z" fill="#0f3d2e" />
      <path d="M14 118 C16 92 26 80 50 80 C74 80 84 92 86 118 Z" fill="url(#narrGlow)" opacity="0.35" />
      <path d="M44 84 L50 104 L56 84 L54 118 L46 118 Z" fill="#c8a951" opacity="0.85" />
      {/* neck + face */}
      <rect x="44" y="66" width="12" height="16" rx="4" fill="#c9a186" />
      <ellipse cx="50" cy="46" rx="21" ry="24" fill="#dcb394" />
      {/* beard */}
      <path d="M31 52 C32 70 40 82 50 83 C60 82 68 70 69 52 C64 66 57 72 50 72 C43 72 36 66 31 52 Z" fill="#3a2c20" />
      {/* turban */}
      <path d="M27 40 C27 22 38 12 50 12 C62 12 73 22 73 40 L73 44 L27 44 Z" fill="#f4ecd8" />
      <path d="M27 40 C27 22 38 12 50 12 C62 12 73 22 73 40 L73 44 L27 44 Z" fill="none" stroke="#c8a951" strokeWidth="1.6" />
      <path d="M30 30 C40 24 60 24 70 30" fill="none" stroke="#c8a951" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="50" cy="14" r="3.2" fill="#c8a951" />
      {/* face */}
      <g stroke="#2e2118" strokeWidth="2.1" fill="none" strokeLinecap="round">
        <path d={face.brows} />
        <path d={face.eyes} />
        <path d={face.mouth} className={speaking ? 'narrator-mouth' : ''} />
      </g>
      <ellipse cx="50" cy="66" rx="3" ry="4.5" fill="#b98d68" opacity="0.7" />
      {/* gesturing hands when speaking */}
      {speaking && (
        <g className="narrator-hands">
          <ellipse cx="18" cy="96" rx="7" ry="5" fill="#dcb394" transform="rotate(-24 18 96)" />
          <ellipse cx="82" cy="96" rx="7" ry="5" fill="#dcb394" transform="rotate(24 82 96)" />
        </g>
      )}
      <defs>
        <linearGradient id="narrGlow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c8a951" />
          <stop offset="100%" stopColor="#0f3d2e" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/* ------------------------------------------------------------- component */
interface Props {
  segments: NarratorSegment[]
  lang: 'en' | 'ar'
  onSegmentChange?: (index: number) => void
  onFinish?: () => void
  compact?: boolean
}

export default function Narrator({ segments, lang, onSegmentChange, onFinish, compact = false }: Props) {
  const [cfg, setCfg] = useState<NarratorConfig>(() => loadNarratorConfig())
  const [phase, setPhase] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [index, setIndex] = useState(0)
  const [mood, setMood] = useState<NarratorMood>('idle')
  const [error, setError] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [showHint, setShowHint] = useState(true)

  const stopRef = useRef<(() => void) | null>(null)
  const playingRef = useRef(false)
  const idxRef = useRef(0)
  const cfgRef = useRef(cfg)
  cfgRef.current = cfg
  const segmentsRef = useRef(segments)
  segmentsRef.current = segments
  const langRef = useRef(lang)
  langRef.current = lang
  const onSegRef = useRef(onSegmentChange)
  onSegRef.current = onSegmentChange
  const onFinRef = useRef(onFinish)
  onFinRef.current = onFinish

  const totalText = useMemo(
    () => segments.map((sg) => (lang === 'ar' && sg.arabicText ? sg.arabicText : sg.text)).join(' '),
    [segments, lang],
  )
  const totalMins = useMemo(() => estimateMinutes(totalText, cfg.rate, lang === 'ar'), [totalText, cfg.rate, lang])
  const segMins = useMemo(() => {
    const seg = segments[index]
    return seg ? estimateMinutes(lang === 'ar' && seg.arabicText ? seg.arabicText : seg.text, cfg.rate, lang === 'ar') : 0
  }, [segments, index, cfg.rate, lang])

  const stopAll = useCallback(() => {
    playingRef.current = false
    stopRef.current?.()
    stopRef.current = null
    stopHadithAudio()
    setPhase('idle')
    setMood('idle')
  }, [])

  const speakSegment = useCallback((i: number, c: NarratorConfig) => {
    const segs = segmentsRef.current
    const seg = segs[i]
    if (!seg) { stopAll(); onFinRef.current?.(); return }
    idxRef.current = i
    setIndex(i)
    setMood(seg.mood ?? 'warm')
    onSegRef.current?.(i)
    setPhase('playing')
    playingRef.current = true
    stopRef.current = speakHadith({
      arabic: seg.arabicText ?? seg.text,
      english: seg.text,
      kind: langRef.current === 'ar' ? 'ar' : 'en',
      rate: c.rate,
      arabicVoice: c.arabicVoice,
      englishVoice: c.englishVoice,
      onDone: () => {
        if (!playingRef.current) return
        const next = i + 1
        if (next < segmentsRef.current.length) speakSegment(next, cfgRef.current)
        else { stopAll(); onFinRef.current?.() }
      },
      onError: (msg) => setError(msg),
    })
  }, [stopAll])

  const play = useCallback(() => {
    setError('')
    setShowHint(false)
    speakSegment(idxRef.current || 0, cfgRef.current)
  }, [speakSegment])

  const pause = useCallback(() => {
    playingRef.current = false
    stopRef.current?.()
    stopRef.current = null
    stopHadithAudio()
    setPhase('paused')
    setMood('idle')
  }, [])

  const resume = useCallback(() => {
    setError('')
    speakSegment(idxRef.current, cfgRef.current)
  }, [speakSegment])

  const changeVoice = useCallback((next: NarratorConfig) => {
    setCfg(next)
    saveNarratorConfig(next)
    if (playingRef.current) {
      // restart current segment with the new voice/rate mid-story
      speakSegment(idxRef.current, next)
    }
  }, [speakSegment])

  useEffect(() => () => { stopAll() }, [stopAll])
  useEffect(() => { setIndex(0); idxRef.current = 0 }, [segments])

  function sampleVoice(voice: NarrationVoice) {
    stopHadithAudio()
    stopRef.current = speakHadith({
      arabic: 'بسم الله الرحمن الرحيم. كان يا ما كان، في قديم الزمان',
      english: 'In the name of Allah, the Most Merciful. Once upon a time, in a land long ago…',
      kind: voice.lang,
      rate: cfg.rate,
      arabicVoice: voice,
      englishVoice: voice,
      onDone: () => { /* sample only */ },
    })
  }

  const seg = segments[index]
  const progress = segments.length ? Math.round(((index + 1) / segments.length) * 100) : 0

  return (
    <section className={`narrator${compact ? ' narrator-compact' : ''}`} aria-label="Story narrator">
      <div className="narrator-stage">
        <div className={`narrator-bubble${showHint && phase === 'idle' ? ' has-hint' : ''}`}>
          <p className="narrator-line">
            {phase === 'idle'
              ? (showHint ? 'As-salamu alaikum! I am your storyteller. Press Listen and I will guide you through this story, scene by scene.' : 'Press play whenever you are ready — I will follow the scenes and turn the pages with you.')
              : seg ? (lang === 'ar' && seg.arabicText ? seg.arabicText : seg.text) : ''}
          </p>
          {error && <p className="narrator-error" role="alert">{error}</p>}
          <div className="narrator-meta">
            <span>Scene {Math.min(index + 1, Math.max(1, segments.length))} of {segments.length}</span>
            <span>·</span>
            <span>~{totalMins.toFixed(1)} min at {cfg.rate}×</span>
            {phase === 'playing' && <><span>·</span><span>this scene ~{segMins.toFixed(1)} min</span></>}
          </div>
          <div className="narrator-progress" role="progressbar" aria-valuenow={index + 1} aria-valuemin={1} aria-valuemax={segments.length}>
            <i style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className="narrator-fig">
          <NarratorAvatar mood={mood} speaking={phase === 'playing'} size={compact ? 64 : 92} />
          <span className="narrator-name">Shaykh Storyteller</span>
        </div>
      </div>

      <div className="narrator-controls" role="group" aria-label="Narrator controls">
        {phase !== 'playing' ? (
          <button type="button" className="narrator-play" onClick={phase === 'paused' ? resume : play}>
            <Icon name="play" size={16} /> {phase === 'paused' ? 'Resume narration' : `Listen to the story (~${totalMins.toFixed(1)} min)`}
          </button>
        ) : (
          <button type="button" className="narrator-play is-pause" onClick={pause}>
            <Icon name="pause" size={16} /> Pause
          </button>
        )}
        <button type="button" className="narrator-ghost" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((v) => !v)}>
          <Icon name="sliders" size={15} /> Voice &amp; speed {settingsOpen ? '▴' : '▾'}
        </button>
        {phase !== 'idle' && (
          <button type="button" className="narrator-ghost" onClick={stopAll}>Stop</button>
        )}
      </div>

      {settingsOpen && (
        <div className="narrator-settings namets-glass-soft">
          <label>
            <span>Arabic voice</span>
            <select value={cfg.arabicVoice.id} onChange={(e) => {
              const v = ARABIC_VOICES.find((x) => x.id === e.target.value) ?? ARABIC_VOICES[0]
              changeVoice({ ...cfg, arabicVoice: v })
            }} aria-label="Arabic narrator voice">
              {ARABIC_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
            <button type="button" className="narrator-sample" onClick={() => sampleVoice(cfg.arabicVoice)}>▶ Sample</button>
          </label>
          <label>
            <span>English voice</span>
            <select value={cfg.englishVoice.id} onChange={(e) => {
              const v = ENGLISH_VOICES.find((x) => x.id === e.target.value) ?? ENGLISH_VOICES[0]
              changeVoice({ ...cfg, englishVoice: v })
            }} aria-label="English narrator voice">
              {ENGLISH_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
            <button type="button" className="narrator-sample" onClick={() => sampleVoice(cfg.englishVoice)}>▶ Sample</button>
          </label>
          <div className="narrator-speed">
            <span>Speed · {cfg.rate}× · ~{totalMins.toFixed(1)} min total</span>
            <div className="quran-seg" role="group" aria-label="Narration speed">
              {[0.75, 0.9, 1, 1.1, 1.25, 1.5].map((r) => (
                <button key={r} type="button" aria-pressed={cfg.rate === r} className={cfg.rate === r ? 'active' : ''}
                        onClick={() => changeVoice({ ...cfg, rate: r })}>{r}×</button>
              ))}
            </div>
          </div>
          <p className="narrator-settings-note">Changing anything mid-story restarts the current scene in the new voice — no losing your place.</p>
        </div>
      )}
    </section>
  )
}
