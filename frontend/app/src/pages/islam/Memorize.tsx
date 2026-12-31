import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import { useAuth } from '../../lib/auth'
import Icon from './Icon'

/**
 * Guided memorization session for today's chunk of a surah plan:
 * word-by-word highlighting while the reciter reads, repeat-each-ayah
 * practice, tick off ayahs as you recite them from memory, then bank
 * the chunk for XP. Layout mirrors the reader's Cards/Book styles.
 */
function PlayGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8.5 5.2v13.6c0 .9 1 1.5 1.8 1L20 13a1.15 1.15 0 0 0 0-2L10.3 4.2c-.8-.5-1.8.1-1.8 1Z" />
    </svg>
  )
}
function PauseGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="4.5" width="4.4" height="15" rx="2.2" />
      <rect x="13.6" y="4.5" width="4.4" height="15" rx="2.2" />
    </svg>
  )
}
function MicGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
      <rect x="9" y="2.5" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5M8.5 21.5h7" />
    </svg>
  )
}
function CheckGlyph() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12.5 9.5 18 20 6.5" />
    </svg>
  )
}
function StepGlyph({ dir }: { dir: 'prev' | 'next' }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={dir === 'prev' ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M6 5.5v13a1 1 0 0 0 1.55.83l8.5-6.5a1 1 0 0 0 0-1.66L7.55 4.67A1 1 0 0 0 6 5.5Z" />
      <rect x="3.4" y="4.8" width="2.6" height="14.4" rx="1.3" />
    </svg>
  )
}

export default function MemorizePage() {
  const { surah } = useParams()
  const number = Math.min(114, Math.max(1, Number(surah) || 1))
  const { user } = useAuth()
  const plansQuery = useCachedData('islam:memorize-plans', () => apiIslam.memorizePlans())
  const detail = useCachedData(
    `islam:surah:${number}:en.saheeh:`,
    () => apiIslam.surah(number, 'en.saheeh'),
  )
  const reciters = useCachedData('islam:reciters', () => apiIslam.reciters())
  const audioBase = reciters.data?.base || 'https://cdn.islamic.network/quran/audio/128'
  const [reciter, setReciter] = useState<string>(() => {
    try { return localStorage.getItem('islam:reciter') || 'ar.alafasy' } catch { return 'ar.alafasy' }
  })
  useEffect(() => {
    try { localStorage.setItem('islam:reciter', reciter) } catch { /* ignore */ }
  }, [reciter])

  const plan = plansQuery.data?.results?.find((p) => p.surah === number && p.is_active)
  const hiddenBismillah = number === 1
  const displayAyahNumber = (n: number) => (hiddenBismillah ? Math.max(1, n - 1) : n)
  const [checked, setChecked] = useState<Set<number>>(new Set())
  const [playing, setPlaying] = useState<number | null>(null)
  const [wordIdx, setWordIdx] = useState(-1)
  const [repeat, setRepeat] = useState(3)
  const [learnMode, setLearnMode] = useState<'ayah' | 'word'>('ayah')
  const [learnSpeed, setLearnSpeed] = useState<number>(() => {
    try { return Number(localStorage.getItem('namets:learnSpeed')) || 1 } catch { return 1 }
  })
  const [wordRepeat, setWordRepeat] = useState<number>(() => {
    try { return Number(localStorage.getItem('namets:learnWordRepeat')) || 2 } catch { return 2 }
  })
  const [recState, setRecState] = useState<Record<number, { status: 'listening' | 'scored' | 'manual'; score?: number; passed?: boolean }>>({})
  const [applied, setApplied] = useState(() => ({
    mode: 'ayah' as 'ayah' | 'word', speed: learnSpeed, wordRepeat, repeat, reciter,
  }))
  const appliedRef = useRef(applied)
  appliedRef.current = applied
  const [appliedMsg, setAppliedMsg] = useState('')
  const settingsDirty = applied.mode !== learnMode || applied.speed !== learnSpeed
    || applied.wordRepeat !== wordRepeat || applied.repeat !== repeat || applied.reciter !== reciter
  const wordRef = useRef<{ words: string[]; weights: number[]; total: number; idx: number; repsLeft: number; starts: number[]; ends: number[] } | null>(null)
  const [layout, setLayout] = useState<'cards' | 'book'>('cards')
  const [immersive, setImmersive] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('quran-immersive'))
  const [doneMsg, setDoneMsg] = useState('')
  const [justBanked, setJustBanked] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const playCountRef = useRef(0)
  const timerRef = useRef(0)
  const celebrateTimer = useRef(0)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  const chunkAyahs = useMemo(() => {
    if (justBanked || !detail.data || !plan?.today_range) return []
    const [lo, hi] = plan.today_range
    return detail.data.ayahs.filter((a: any) => a.number >= lo && a.number <= hi)
  }, [detail.data, plan, justBanked])

  useEffect(() => {
    try { localStorage.setItem('namets:learnSpeed', String(learnSpeed)) } catch { /* ignore */ }
  }, [learnSpeed])
  useEffect(() => {
    try { localStorage.setItem('namets:learnWordRepeat', String(wordRepeat)) } catch { /* ignore */ }
  }, [wordRepeat])

  useEffect(() => () => {
    window.clearInterval(timerRef.current)
    window.clearTimeout(celebrateTimer.current)
    audioRef.current?.pause()
    document.documentElement.classList.remove('quran-immersive')
  }, [])

  function wordsOf(a: any): string[] {
    return (a.text_uthmani || '').split(/\s+/).filter(Boolean)
  }

  function stopAudio() {
    window.clearInterval(timerRef.current)
    wordRef.current = null
    audioRef.current?.pause()
    playingRef.current = null
    setPlaying(null)
    setWordIdx(-1)
  }

  function playWordByWord(a: any) {
    if (recordingRef.current) return
    const el = audioRef.current
    if (!el) return
    stopAudio()
    const words = wordsOf(a)
    const weights = words.map((w) => w.length)
    const total = weights.reduce((x, y) => x + y, 0) || 1
    const starts: number[] = []
    const ends: number[] = []
    let acc = 0
    for (const w of weights) { starts.push(acc); acc += w; ends.push(acc) }
    wordRef.current = { words, weights, total, idx: 0, repsLeft: appliedRef.current.wordRepeat, starts, ends }
    playingRef.current = a.number
    setPlaying(a.number)
    setWordIdx(0)
    el.src = `${audioBase}/${appliedRef.current.reciter}/${a.global}.mp3`
    el.playbackRate = appliedRef.current.speed
    const seekToWord = () => {
      const st = wordRef.current
      if (!st || !el.duration || Number.isNaN(el.duration)) return
      el.currentTime = (st.starts[st.idx] / st.total) * el.duration
      el.play().catch(() => {})
    }
    el.onloadedmetadata = () => {
      seekToWord()
      window.clearInterval(timerRef.current)
      timerRef.current = window.setInterval(() => {
        const st = wordRef.current
        if (!st || !el.duration) return
        const posChars = (el.currentTime / el.duration) * st.total
        if (posChars >= st.ends[st.idx]) {
          el.pause()
          if (st.repsLeft > 1) {
            st.repsLeft -= 1
            el.currentTime = (st.starts[st.idx] / st.total) * el.duration
            el.play().catch(() => {})
          } else if (st.idx < st.words.length - 1) {
            st.idx += 1
            st.repsLeft = appliedRef.current.wordRepeat
            setWordIdx(st.idx)
            el.currentTime = (st.starts[st.idx] / st.total) * el.duration
            el.play().catch(() => {})
          } else {
            stopAudio()
          }
        } else {
          setWordIdx(st.idx)
        }
      }, 60)
    }
    el.play().catch(() => { setPlaying(null) })
  }

  function playAyah(a: any) {
    if (recordingRef.current) return
    const el = audioRef.current
    if (!el) return
    if (playing === a.number) { stopAudio(); return }
    if (appliedRef.current.mode === 'word') { playWordByWord(a); return }
    window.clearInterval(timerRef.current)
    wordRef.current = null
    playCountRef.current = 0
    playingRef.current = a.number
    setPlaying(a.number)
    setWordIdx(0)
    el.src = `${audioBase}/${appliedRef.current.reciter}/${a.global}.mp3`
    el.playbackRate = appliedRef.current.speed
    el.play().catch(() => { setPlaying(null) })
    const words = wordsOf(a)
    const weights = words.map((w) => w.length)
    const total = weights.reduce((x, y) => x + y, 0) || 1
    timerRef.current = window.setInterval(() => {
      if (!el.duration || Number.isNaN(el.duration)) return
      const target = (el.currentTime / el.duration) * total
      let acc = 0
      let idx = words.length - 1
      for (let i = 0; i < weights.length; i++) {
        acc += weights[i]
        if (target <= acc) { idx = i; break }
      }
      setWordIdx(idx)
    }, 110)
  }

  function onEnded(a: any) {
    if (wordRef.current) return
    playCountRef.current += 1
    const el = audioRef.current
    if (el && playCountRef.current < appliedRef.current.repeat) {
      el.currentTime = 0
      setWordIdx(0)
      el.play().catch(() => {})
      return
    }
    stopAudio()
    void a
  }

  function normalizeArabic(t: string): string {
    return t
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[إأآ]/g, 'ا')
      .replace(/\s+/g, ' ')
      .trim()
  }

  function recitationScore(spoken: string, expected: string): number {
    const exp = normalizeArabic(expected).split(' ').filter(Boolean)
    const got = normalizeArabic(spoken).split(' ').filter(Boolean)
    if (!exp.length) return 0
    const gotSet = new Set(got)
    const hits = exp.filter((w) => gotSet.has(w)).length
    const recall = hits / exp.length
    const precision = got.length ? hits / got.length : 0
    if (recall + precision === 0) return 0
    return Math.round((2 * recall * precision) / (recall + precision) * 100)
  }

  async function handleReciteScore(a: any, score: number) {
    const passed = score >= 70
    setRecState((m) => ({ ...m, [a.number]: { status: 'scored', score, passed } }))
    if (passed) {
      setChecked((prev) => new Set(prev).add(a.number))
      apiIslam.validateMemorization(number, a.number, score).catch(() => {})
    }
  }

  /* ---------- microphone: shared stream, level + waveform ---------- */
  const micStreamRef = useRef<MediaStream | null>(null)
  const micCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef(0)
  const recogRef = useRef<any>(null)
  const recStopRef = useRef<(() => void) | null>(null)
  const recordingRef = useRef(false)
  const silenceTimerRef = useRef(0)
  const lastSpeechRef = useRef(0)
  const heardAnyRef = useRef(false)
  const [silenceLeft, setSilenceLeft] = useState(0)
  const playingRef = useRef<number | null>(null)
  const [activeRecAyah, setActiveRecAyah] = useState<number | null>(null)
  const [micTest, setMicTest] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle')
  const [micLevel, setMicLevel] = useState(0)
  const [micHeard, setMicHeard] = useState(false)
  const [micMsg, setMicMsg] = useState('')
  const micRunRef = useRef(false)
  const micMaxRef = useRef(0)
  const testCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const recCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const [audioError, setAudioError] = useState('')

  useEffect(() => () => {
    micRunRef.current = false
    cancelAnimationFrame(rafRef.current)
    try { recogRef.current?.stop() } catch { /* ignore */ }
    micStreamRef.current?.getTracks().forEach((t) => t.stop())
    void micCtxRef.current?.close().catch(() => {})
  }, [])

  async function ensureMic(): Promise<AnalyserNode | null> {
    if (analyserRef.current) return analyserRef.current
    if (!navigator.mediaDevices?.getUserMedia) return null
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const Ctx = window.AudioContext || (window as any).webkitAudioContext
      const ctx: AudioContext = new Ctx()
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      source.connect(analyser)
      micStreamRef.current = stream
      micCtxRef.current = ctx
      analyserRef.current = analyser
      return analyser
    } catch {
      return null
    }
  }

  function micLevelOf(analyser: AnalyserNode | null): number {
    if (!analyser) return 0
    const data = new Uint8Array(analyser.fftSize)
    analyser.getByteTimeDomainData(data)
    let sum = 0
    for (let i = 0; i < data.length; i += 4) {
      const v = (data[i] - 128) / 128
      sum += v * v
    }
    return Math.sqrt(sum / Math.max(1, data.length / 4))
  }

  function drawWave(canvas: HTMLCanvasElement | null, analyser: AnalyserNode | null) {
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)
    const dark = document.documentElement.getAttribute('data-theme') === 'dark'
    ctx.strokeStyle = dark ? '#35c08a' : '#166e4e'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    if (analyser) {
      const data = new Uint8Array(analyser.fftSize)
      analyser.getByteTimeDomainData(data)
      const step = Math.max(1, Math.floor(data.length / w))
      for (let x = 0; x < w; x += 1) {
        const v = (data[x * step] - 128) / 128
        const y = h / 2 + v * (h / 2 - 3)
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
    } else {
      ctx.moveTo(0, h / 2)
      ctx.lineTo(w, h / 2)
    }
    ctx.stroke()
  }

  function startWaveLoop(canvas: () => HTMLCanvasElement | null, onLevel?: (level: number) => void) {
    cancelAnimationFrame(rafRef.current)
    const tick = () => {
      const analyser = analyserRef.current
      drawWave(canvas(), analyser)
      onLevel?.(micLevelOf(analyser))
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  function finishRecording() {
    if (!recordingRef.current) return
    recordingRef.current = false
    window.clearTimeout(silenceTimerRef.current)
    silenceTimerRef.current = 0
    setSilenceLeft(0)
    setActiveRecAyah(null)
    cancelAnimationFrame(rafRef.current)
    try { recogRef.current?.stop() } catch { /* ignore */ }
    recogRef.current = null
  }

  async function runMicTest() {
    setMicTest('testing')
    setMicHeard(false)
    setMicLevel(0)
    setMicMsg('Say: “Bismillah ir-Rahman ir-Rahim” — بسم الله الرحمن الرحيم')
    micMaxRef.current = 0
    micRunRef.current = true
    const analyser = await ensureMic()
    if (!micRunRef.current) return
    if (!analyser) {
      micRunRef.current = false
      setMicTest('fail')
      setMicMsg('Microphone permission was denied, or no microphone was found. Allow mic access in your browser settings, then test again.')
      return
    }
    const started = Date.now()
    startWaveLoop(() => testCanvasRef.current, (level) => {
      setMicLevel(level)
      if (level > micMaxRef.current) micMaxRef.current = level
      if (level > 0.06) setMicHeard(true)
      if (Date.now() - started > 6000 && micRunRef.current) finishMicTest()
    })
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (SR) {
      try {
        const rec = new SR()
        rec.lang = 'ar-SA'
        rec.interimResults = true
        rec.maxAlternatives = 1
        recogRef.current = rec
        rec.onresult = (ev: any) => {
          const transcript = ev.results?.[0]?.[0]?.transcript || ''
          if (transcript) { setMicHeard(true); setMicMsg(`Heard: “${transcript}”`) }
        }
        rec.onerror = () => { /* level meter still proves the mic */ }
        rec.onend = () => { if (recogRef.current === rec) recogRef.current = null }
        rec.start()
      } catch { /* ignore */ }
    } else {
      setMicMsg('Say: “Bismillah ir-Rahman ir-Rahim” — بسم الله الرحمن الرحيم (this browser has no speech check; the meter proves your mic)')
    }
  }

  function finishMicTest() {
    if (!micRunRef.current) return
    micRunRef.current = false
    cancelAnimationFrame(rafRef.current)
    try { recogRef.current?.stop() } catch { /* ignore */ }
    recogRef.current = null
    if (micMaxRef.current > 0.05 || micHeard) {
      setMicTest('ok')
      setMicMsg('Your microphone works ✓ You can recite with confidence.')
    } else {
      setMicTest('fail')
      setMicMsg('We couldn’t hear much. Move closer to the mic, check your input device, then test again — or keep using manual tick-off.')
    }
  }

  function stopMicTest() { finishMicTest() }

  function startRecitation(a: any) {
    // Recording and playback are mutually exclusive, always: stop the
    // recitation first, and while recording every play path is blocked.
    stopAudio()
    finishRecording()
    recordingRef.current = true
    heardAnyRef.current = false
    lastSpeechRef.current = Date.now()
    setActiveRecAyah(a.number)
    setRecState((m) => ({ ...m, [a.number]: { status: 'listening' } }))
    void ensureMic().then((analyser) => {
      if (!recordingRef.current) return
      startWaveLoop(() => recCanvasRef.current, (level) => {
        if (level > 0.05) heardAnyRef.current = true
      })
      void analyser
    })
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } }))
      finishRecording()
      return
    }

    let transcript = ''
    let scored = false
    const scoreNow = () => {
      if (scored || !recordingRef.current) return
      scored = true
      recordingRef.current = false
      window.clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = 0
      setSilenceLeft(0)
      cancelAnimationFrame(rafRef.current)
      setActiveRecAyah(null)
      try { recogRef.current?.stop() } catch { /* ignore */ }
      recogRef.current = null
      const heard = transcript.trim() || (heardAnyRef.current ? '' : '')
      if (heard) {
        void handleReciteScore(a, recitationScore(heard, a.text_uthmani))
      } else if (heardAnyRef.current) {
        // We heard a voice but no words were recognised — ask to retry
        // rather than scoring silence as a fail.
        setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } }))
      } else {
        setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } }))
      }
    }
    // Auto-submit only after a genuine 5 seconds of silence (reset by any
    // interim/final result). Manual stop scores immediately.
    const armSilence = () => {
      window.clearTimeout(silenceTimerRef.current)
      lastSpeechRef.current = Date.now()
      setSilenceLeft(5)
      const tick = () => {
        if (!recordingRef.current || scored) return
        const left = Math.max(0, 5 - (Date.now() - lastSpeechRef.current) / 1000)
        setSilenceLeft(Math.ceil(left))
        if (left <= 0) { scoreNow(); return }
        silenceTimerRef.current = window.setTimeout(tick, 250)
      }
      silenceTimerRef.current = window.setTimeout(tick, 250)
    }

    const rec = new SR()
    recogRef.current = rec
    rec.lang = 'ar-SA'
    rec.interimResults = true
    rec.continuous = true
    rec.maxAlternatives = 1
    rec.onresult = (ev: any) => {
      let interim = ''
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        const alt = ev.results[i]?.[0]?.transcript || ''
        if (ev.results[i]?.isFinal) transcript = `${transcript} ${alt}`.trim()
        else interim += alt
      }
      if (interim.trim() || transcript) {
        heardAnyRef.current = true
        armSilence()
      }
    }
    rec.onerror = (ev: any) => {
      // 'aborted' fires when WE stop it — ignore. 'no-speech' is handled
      // by the silence timer, not an instant close.
      if (ev?.error === 'aborted' || ev?.error === 'no-speech') return
      if (!scored) {
        finishRecording()
        setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } }))
      }
    }
    rec.onend = () => {
      // Chrome ends sessions on its own after pauses/errors. While the
      // user is still reciting (not scored, not manually stopped),
      // restart silently instead of closing on them.
      if (!recordingRef.current || scored) return
      try { rec.start() } catch { /* already starting */ }
    }
    try { rec.start() } catch {
      finishRecording()
      setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } }))
      return
    }
    armSilence()
    recStopRef.current = scoreNow
  }

  function applySettings() {
    const next = { mode: learnMode, speed: learnSpeed, wordRepeat, repeat, reciter }
    appliedRef.current = next
    setApplied(next)
    const cur = chunkAyahs.find((a: any) => a.number === playingRef.current)
    if (cur) {
      stopAudio()
      window.setTimeout(() => playAyah(cur), 60)
      setAppliedMsg(`Updated ✓ — restarting ayah ${displayAyahNumber(cur.number)} with the new settings.`)
    } else {
      setAppliedMsg('Updated ✓ — your new settings apply from the next ayah you play.')
    }
  }

  function stepAyah(dir: 1 | -1) {
    if (recordingRef.current) return
    const list = chunkAyahs
    if (!list.length) return
    const idx = list.findIndex((a: any) => a.number === playingRef.current)
    const target = idx === -1
      ? list[dir > 0 ? 0 : list.length - 1]
      : list[Math.max(0, Math.min(list.length - 1, idx + dir))]
    if (target) playAyah(target)
  }

  function toggleChecked(n: number) {
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })
  }

  async function completeChunk() {
    if (!plan?.today_range) return
    const [lo, hi] = plan.today_range
    const result = await apiIslam.updateMemorizationProgress(plan.id, lo, hi).catch(() => null)
    if (result) {
      setJustBanked(true)
      setChecked(new Set())
      setDoneMsg(
        result.added_ayahs > 0
          ? `Masha Allah! Chunk complete — +${result.awarded_xp} XP. ${result.pct >= 100 ? 'Surah finished!' : 'See you tomorrow for the next chunk.'}`
          : 'Already banked — Masha Allah, keep going.',
      )
      setCelebrate(true)
      window.clearTimeout(celebrateTimer.current)
      celebrateTimer.current = window.setTimeout(() => setCelebrate(false), 1400)
    }
  }

  function toggleImmersive() {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return }
    if (immersive) {
      document.documentElement.classList.remove('quran-immersive')
      setImmersive(false)
      return
    }
    const enter = () => {
      document.documentElement.classList.add('quran-immersive')
      setImmersive(true)
    }
    const el = wrapRef.current
    if (el?.requestFullscreen) {
      // Some browsers resolve requestFullscreen without firing the event
      // after a gesture; enter() is idempotent so calling it here is safe.
      el.requestFullscreen().then(enter).catch(enter)
    } else {
      enter()
    }
  }

  useEffect(() => {
    const onFs = () => {
      if (document.fullscreenElement) {
        document.documentElement.classList.add('quran-immersive')
        setImmersive(true)
      } else {
        // Native fullscreen was dismissed (Esc / system back): mirror it.
        document.documentElement.classList.remove('quran-immersive')
        setImmersive(false)
      }
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  if (!user) {
    return (
      <div className="islam-fade">
        <div className="islam-empty">
          <strong>Sign in to start memorizing</strong>
          <p>Your plan, progress and XP are saved to your profile.</p>
          <Link to="/login" className="islam-btn primary">Sign in</Link>
        </div>
      </div>
    )
  }

  if (plansQuery.loading && !plansQuery.data) {
    return <div className="islam-fade"><div className="skeleton" style={{ height: 180 }} /></div>
  }

  if (!plan) {
    return (
      <div className="islam-fade">
        <div className="islam-empty">
          <strong>No active plan for this surah yet</strong>
          <p>Open the surah and tap <b>Learn</b> to choose your pace — beginner, intermediate or experienced.</p>
          <Link to={`/islam/quran/${number}`} className="islam-btn primary">
            <Icon name="graduation" size={15} /> Open Surah {number}
          </Link>
        </div>
      </div>
    )
  }

  const allChecked = chunkAyahs.length > 0 && chunkAyahs.every((a: any) => checked.has(a.number))
  const playingAyah = chunkAyahs.find((a: any) => a.number === playing) ?? null
  const playingIdx = playingAyah ? chunkAyahs.indexOf(playingAyah) : -1
  const playingReciterName = reciters.data?.results?.find((r: any) => r.id === applied.reciter)?.name || applied.reciter

  return (
    <div className="islam-fade memorize-wrap" ref={wrapRef}>
      {immersive && (
        <button type="button" className="quran-immersive-exit" onClick={toggleImmersive} aria-label="Exit focus mode">
          <Icon name="close" size={16} /><span>Exit focus</span>
        </button>
      )}
      <header style={{ marginBottom: 16 }}>
        <span className="islam-hero-kicker">Memorization · {plan.pace} pace · ~{plan.chunk_size} ayahs a day</span>
        <h2 style={{ margin: '6px 0 4px', fontSize: 26 }}>
          {plan.surah_name} <span className="muted" style={{ fontSize: 15 }}>({plan.completed_ayahs}/{plan.total_verses} · {plan.pct}%)</span>
        </h2>
        {plan.today_range ? (
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            Today: ayahs {displayAyahNumber(plan.today_range[0])}–{displayAyahNumber(plan.today_range[1])}. Listen word by word, repeat aloud, then tick each ayah.
          </p>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>Plan complete — Masha Allah! Review any ayah, or start another surah.</p>
        )}
      </header>

      <div className="quran-toolbar" style={{ marginTop: 0 }}>
        <div className="quran-tool">
          <span>Layout</span>
          <div className="quran-seg">
            <button type="button" aria-pressed={layout === 'cards'} className={layout === 'cards' ? 'active' : ''} onClick={() => setLayout('cards')}>Cards</button>
            <button type="button" aria-pressed={layout === 'book'} className={layout === 'book' ? 'active' : ''} onClick={() => setLayout('book')}>Book</button>
          </div>
        </div>
        <div className="quran-tool">
          <span>Repeat each ayah</span>
          <div className="quran-seg">
            {([1, 2, 3, 5, 10] as const).map((v) => (
              <button key={v} type="button" aria-pressed={repeat === v}
                      className={repeat === v ? 'active' : ''}
                      onClick={() => setRepeat(v)}>{v}×</button>
            ))}
          </div>
        </div>
        <div className="quran-tool">
          <span>Recitation style</span>
          <div className="quran-seg">
            <button type="button" aria-pressed={learnMode === 'ayah'} className={learnMode === 'ayah' ? 'active' : ''} onClick={() => setLearnMode('ayah')}>Whole ayah</button>
            <button type="button" aria-pressed={learnMode === 'word'} className={learnMode === 'word' ? 'active' : ''} onClick={() => setLearnMode('word')}>Word by word</button>
          </div>
        </div>
        <div className="quran-tool">
          <span>Speed</span>
          <div className="quran-seg">
            {([0.5, 0.75, 1, 1.25, 1.5] as const).map((v) => (
              <button key={v} type="button" aria-pressed={learnSpeed === v}
                      className={learnSpeed === v ? 'active' : ''}
                      onClick={() => setLearnSpeed(v)}>{v}×</button>
            ))}
          </div>
        </div>
        {learnMode === 'word' && (
          <div className="quran-tool">
            <span>Repeat each word</span>
            <div className="quran-seg">
              {([1, 2, 3, 5] as const).map((v) => (
                <button key={v} type="button" aria-pressed={wordRepeat === v}
                        className={wordRepeat === v ? 'active' : ''}
                        onClick={() => setWordRepeat(v)}>{v}×</button>
              ))}
            </div>
          </div>
        )}
        <div className="quran-tool">
          <span>Reciter</span>
          <select className="islam-select" value={reciter} onChange={(e) => setReciter(e.target.value)}
                  aria-label="Choose a reciter">
            {(reciters.data?.results ?? []).map((r: any) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
        <div className="quran-tool">
          <span>Apply changes</span>
          <div className="quran-seg">
            <button type="button" className={settingsDirty ? 'mem-update-needs' : ''}
                    disabled={!settingsDirty} onClick={applySettings}
                    aria-label="Apply the settings above">
              {settingsDirty ? '⟳ Update settings' : '✓ Settings applied'}
            </button>
          </div>
          <span className="quran-tool-note" role="status">
            {appliedMsg || (settingsDirty ? 'Changed something? Tap Update — the current ayah restarts with the new settings.' : 'Speed, repeats, style and reciter are live.')}
          </span>
        </div>
        <div className="quran-tool quran-tool-actions">
          <span>Session</span>
          <div className="quran-seg">
            <button type="button" disabled={!chunkAyahs.length} onClick={() => stepAyah(-1)} aria-label="Previous ayah">⏮ Prev ayah</button>
            <button type="button" disabled={!chunkAyahs.length} onClick={() => stepAyah(1)} aria-label="Next ayah">Next ayah ⏭</button>
            <button type="button" onClick={toggleImmersive}>
              <Icon name="expand" size={13} /> Immerse
            </button>
            <Link to={`/islam/quran/${number}`} className="islam-chip">Open in reader</Link>
          </div>
        </div>
      </div>

      {plan.today_range && (
        <section className="mem-micpanel" aria-label="Microphone test">
          <div className="mem-micpanel-top">
            <strong>🎤 Microphone check</strong>
            {micTest === 'ok' && <span className="mem-mic-badge ok">Works ✓</span>}
            {micTest === 'fail' && <span className="mem-mic-badge fail">Not heard yet</span>}
            {micTest === 'testing' ? (
              <button type="button" className="islam-btn ghost btn-sm" onClick={stopMicTest}>Stop test</button>
            ) : (
              <button type="button" className="islam-btn primary btn-sm" onClick={() => void runMicTest()}>Test my microphone</button>
            )}
          </div>
          <p className="mem-micprompt">
            Say: “Bismillah ir-Rahman ir-Rahim”{' '}
            <span dir="rtl" lang="ar">بسم الله الرحمن الرحيم</span>
          </p>
          {micTest === 'testing' && (
            <>
              <canvas ref={testCanvasRef} width={640} height={64} className="mem-wave" aria-hidden="true" />
              <div className="mem-miclevel" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.round(micLevel * 400))}%` }} /></div>
              <p className="mem-recite-status listening" role="status">
                {micHeard ? 'I can hear you ✓ — keep going…' : 'Listening… speak up a little.'}
              </p>
            </>
          )}
          {micMsg && <p className={`mem-recite-status ${micTest === 'ok' ? 'pass' : micTest === 'fail' ? 'retry' : 'manual'}`} role="status">{micMsg}</p>}
          <p className="mem-mic-note">When you press Recite, playback stops automatically — the mic never records the reciter. Audio stays on your device.</p>
        </section>
      )}

      {detail.loading && <div className="skeleton" style={{ height: 160, marginBottom: 14 }} />}

      {!plan.today_range && !detail.loading && (
        <div className="islam-empty">
          <strong>Surah plan complete 🎉</strong>
          <p>Review your verses any time, or begin another surah from the Quran reader.</p>
        </div>
      )}

      {layout === 'book' && plan.today_range ? (
        <div className="quran-book" dir="rtl">
          <p className="quran-book-text" style={{ fontSize: 27 }}>
            {chunkAyahs.map((a: any) => (
              <span key={a.number} className={`quran-book-ayah${playing === a.number ? ' is-playing' : ''}`}>
                {wordsOf(a).map((w: string, i: number) => (
                  <span key={i} className={`mem-word${playing === a.number && wordIdx === i ? ' is-on' : ''}`}>{w} </span>
                ))}
                <button type="button" className="quran-ayah-end" onClick={() => playAyah(a)}
                        aria-label={`Play ayah ${displayAyahNumber(a.number)}`}>۝ {displayAyahNumber(a.number)}</button>{' '}
              </span>
            ))}
          </p>
          {playingAyah && (
            <div className="mem-card-actions">
              <button type="button" className="mem-act mem-act-recite" onClick={() => startRecitation(playingAyah)}>
                <span className="mem-act-icon gold" aria-hidden="true"><MicGlyph /></span>
                <span>Recite ayah {displayAyahNumber(playingAyah.number)}</span>
              </button>
              <label className={`mem-act mem-act-check${checked.has(playingAyah.number) ? ' on' : ''}`}>
                <input type="checkbox" checked={checked.has(playingAyah.number)}
                       onChange={() => toggleChecked(playingAyah.number)} aria-label={`Mark ayah ${displayAyahNumber(playingAyah.number)} as recited`} />
                <span className="mem-check-box" aria-hidden="true">{checked.has(playingAyah.number) && <CheckGlyph />}</span>
                <span>I can recite this</span>
              </label>
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {chunkAyahs.map((a: any) => (
            <article key={a.number} className={`quran-ayah${playing === a.number ? ' is-playing' : ''}`}>
              <div className="quran-ayah-top">
                <span className="quran-ayah-num"><b>{displayAyahNumber(a.number)}</b></span>
                <span className={`mem-card-status${checked.has(a.number) ? ' done' : ''}${activeRecAyah === a.number ? ' listening' : ''}`}>
                  {activeRecAyah === a.number ? '● Listening…' : checked.has(a.number) ? '✓ Recited' : 'Ayah ' + displayAyahNumber(a.number)}
                </span>
              </div>
              <div className="mem-words" dir="rtl">
                {wordsOf(a).map((w: string, i: number) => (
                  <span key={i} className={`mem-word${playing === a.number && wordIdx === i ? ' is-on' : ''}`}>{w}</span>
                ))}
              </div>
              {a.translations?.[0]?.text && (
                <div className="translation">
                  <span className="edition">{a.translations[0].name}</span>
                  {a.translations[0].text}
                </div>
              )}
              {recState[a.number]?.status === 'listening' && (
                <div className="mem-listen">
                  <canvas ref={recCanvasRef} width={640} height={64} className="mem-wave" aria-hidden="true" />
                  <p className="mem-recite-status listening" role="status">
                    Listening… recite aloud — the wave follows your voice (quiet = flat line). Playback is paused while recording.
                  </p>
                  <button type="button" className="islam-btn ghost btn-sm"
                          onClick={() => { if (recStopRef.current) recStopRef.current(); else { finishRecording(); setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } })) } }}>
                    {silenceLeft > 0 ? `Stop & check now (${silenceLeft}s of silence left)` : 'Stop & check now'}
                  </button>
                </div>
              )}
              {recState[a.number]?.status === 'scored' && recState[a.number].passed && (
                <p className="mem-recite-status pass">✓ Recited — {recState[a.number].score}% match. Masha Allah!</p>
              )}
              {recState[a.number]?.status === 'scored' && !recState[a.number].passed && (
                <p className="mem-recite-status retry">
                  {recState[a.number].score}% match — almost. Listen once more and try again,
                  or tick “I can recite this” if you still want to move on.
                </p>
              )}
              {checked.has(a.number) && recState[a.number]?.status !== 'scored' && (
                <p className="mem-recite-status manual">Marked by you — awaiting audio confirmation.</p>
              )}
              {recState[a.number]?.status === 'manual' && !checked.has(a.number) && (
                <p className="mem-recite-status manual">No microphone check available here — tick “I can recite this” when ready.</p>
              )}
              <div className="mem-card-actions">
                <button type="button"
                        className={`mem-act mem-act-play${playing === a.number ? ' is-playing' : ''}`}
                        onClick={() => playAyah(a)}
                        aria-label={playing === a.number ? 'Stop recitation' : `Listen to ayah ${displayAyahNumber(a.number)}`}>
                  <span className="mem-act-icon" aria-hidden="true">{playing === a.number ? <PauseGlyph /> : <PlayGlyph />}</span>
                  <span>{playing === a.number ? 'Pause' : 'Listen'}</span>
                </button>
                <button type="button"
                        className={`mem-act mem-act-recite${activeRecAyah === a.number ? ' is-recording' : ''}`}
                        onClick={() => startRecitation(a)}
                        aria-label={`Recite ayah ${displayAyahNumber(a.number)} aloud for checking`}
                        title="Recite aloud — checked in your browser (audio never leaves your device)">
                  <span className="mem-act-icon gold" aria-hidden="true"><MicGlyph /></span>
                  <span>{activeRecAyah === a.number ? 'Listening…' : 'Recite'}</span>
                </button>
                <label className={`mem-act mem-act-check${checked.has(a.number) ? ' on' : ''}`}>
                  <input type="checkbox" checked={checked.has(a.number)}
                         onChange={() => toggleChecked(a.number)} aria-label={`Mark ayah ${displayAyahNumber(a.number)} as recited`} />
                  <span className="mem-check-box" aria-hidden="true">{checked.has(a.number) && <CheckGlyph />}</span>
                  <span>I can recite this</span>
                </label>
              </div>
            </article>
          ))}
        </div>
      )}

      {plan.today_range && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 18 }}>
          <button type="button" className="islam-btn primary" disabled={!allChecked} onClick={completeChunk}>
            <Icon name="check" size={15} /> Complete today's chunk
          </button>
          <span className="quran-tool-note">
            {checked.size}/{chunkAyahs.length} ayahs recited{allChecked ? ' — Masha Allah, bank it!' : ''}
          </span>
        </div>
      )}

      {doneMsg && <p className="quran-tool-note" role="status" style={{ marginTop: 12, fontSize: 14 }}>{doneMsg}</p>}

      {playingAyah && (
        <div className="mem-tray" role="region" aria-label="Now playing">
          <button type="button" disabled={playingIdx <= 0} onClick={() => stepAyah(-1)} aria-label="Previous ayah"><StepGlyph dir="prev" /></button>
          <button type="button" onClick={() => playAyah(playingAyah)}
                  aria-label={playing === playingAyah.number ? 'Stop recitation' : 'Play recitation'}>
            {playing === playingAyah.number ? <PauseGlyph /> : <PlayGlyph />}
          </button>
          <button type="button" disabled={playingIdx >= chunkAyahs.length - 1} onClick={() => stepAyah(1)} aria-label="Next ayah"><StepGlyph dir="next" /></button>
          <span className="mem-tray-label">
            Surah {number} · Ayah {displayAyahNumber(playingAyah.number)} · {playingReciterName} ·{' '}
            {applied.mode === 'word' ? 'Word by word' : 'Whole ayah'}
            {applied.mode === 'word' && wordIdx >= 0 ? ` · word ${wordIdx + 1}/${wordsOf(playingAyah).length}` : ''}
            {audioError ? ` · ⚠ ${audioError}` : ''}
          </span>
          <span className="mem-tray-progress">{checked.size}/{chunkAyahs.length} recited</span>
          <button type="button" className="mem-tray-recite" onClick={() => startRecitation(playingAyah)}>
            <MicGlyph /> Recite
          </button>
        </div>
      )}

      <audio ref={audioRef} preload="none"
             onPlay={() => { if (recordingRef.current) audioRef.current?.pause() }}
             onError={() => setAudioError('reciter audio failed to load — check your connection and tap play again')}
             onEnded={() => { const a = chunkAyahs.find((x: any) => x.number === playing); if (a) onEnded(a) }} />
      {celebrate && (
        <div className="masha-overlay" aria-hidden="true">
          <div className="masha-text">Masha Allah!</div>
        </div>
      )}
    </div>
  )
}
