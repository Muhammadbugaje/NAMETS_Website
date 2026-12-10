/**
 * Hadith narration — now with real recorded-quality voices.
 *
 * Primary path: streamed TTS audio from the Worker's /api/tts route
 * (Google Arabic/English voices — correct Arabic pronunciation on every
 * phone, including iPhones with no Arabic system voice). Long texts are
 * chunked sentence-by-sentence and queued through ONE hidden <audio>
 * element, so iOS (which requires a user-gesture-unlocked player)
 * just works.
 *
 * Fallback: the browser's own speechSynthesis voice when the TTS route
 * is unreachable (offline), so Listen never dead-ends.
 *
 * Voice choice (persisted): Arabic — Google Arabic (default), Egyptian,
 * Levantine, Gulf, Maghrebi; English — Google US, Google UK, Aussie.
 * The voice id becomes part of the TTS cache key, i.e. each voice is
 * cached separately at the edge.
 */
import { useEffect, useState } from 'react'

export type HadithAudioKind = 'ar' | 'en' | 'both'

export interface NarrationVoice {
  id: string
  label: string
  lang: 'ar' | 'en'
  /** Google TTS locale actually spoken (ar-EG etc. change the accent). */
  ttsLocale: string
}

export const ARABIC_VOICES: NarrationVoice[] = [
  { id: 'ar-google', label: 'Arabic · Google (Modern Standard)', lang: 'ar', ttsLocale: 'ar' },
  { id: 'ar-egypt', label: 'Arabic · Egyptian', lang: 'ar', ttsLocale: 'ar-EG' },
  { id: 'ar-levant', label: 'Arabic · Levantine', lang: 'ar', ttsLocale: 'ar-JO' },
  { id: 'ar-gulf', label: 'Arabic · Gulf', lang: 'ar', ttsLocale: 'ar-SA' },
  { id: 'ar-maghreb', label: 'Arabic · Maghrebi', lang: 'ar', ttsLocale: 'ar-MA' },
]

export const ENGLISH_VOICES: NarrationVoice[] = [
  { id: 'en-google-us', label: 'English · Google US', lang: 'en', ttsLocale: 'en-US' },
  { id: 'en-google-uk', label: 'English · Google UK', lang: 'en', ttsLocale: 'en-GB' },
  { id: 'en-google-au', label: 'English · Australian', lang: 'en', ttsLocale: 'en-AU' },
]

export const ALL_NARRATION_VOICES: NarrationVoice[] = [...ARABIC_VOICES, ...ENGLISH_VOICES]

const ARABIC_KEY = 'namets:narration:arabic-voice'
const ENGLISH_KEY = 'namets:narration:english-voice'

function storedVoice(key: string, fallback: string): string {
  try { return localStorage.getItem(key) || fallback } catch { return fallback }
}

/** React hook: remembered Arabic + English voice picks (shared site-wide). */
export function useNarrationVoices() {
  const [arabicId, setArabicId] = useState(() => storedVoice(ARABIC_KEY, 'ar-google'))
  const [englishId, setEnglishId] = useState(() => storedVoice(ENGLISH_KEY, 'en-google-us'))
  useEffect(() => {
    try { localStorage.setItem(ARABIC_KEY, arabicId) } catch { /* ignore */ }
  }, [arabicId])
  useEffect(() => {
    try { localStorage.setItem(ENGLISH_KEY, englishId) } catch { /* ignore */ }
  }, [englishId])
  const arabicVoice = ARABIC_VOICES.find((v) => v.id === arabicId) ?? ARABIC_VOICES[0]
  const englishVoice = ENGLISH_VOICES.find((v) => v.id === englishId) ?? ENGLISH_VOICES[0]
  return { arabicVoice, englishVoice, setArabicId, setEnglishId }
}

/* ------------------------------------------------------------------ queue */
let runId = 0
let sharedAudio: HTMLAudioElement | null = null

function getAudio(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = document.createElement('audio')
    sharedAudio.preload = 'auto'
    sharedAudio.setAttribute('playsinline', '')
    document.body.appendChild(sharedAudio)
  }
  return sharedAudio
}

export function stopHadithAudio() {
  runId += 1
  if (sharedAudio) {
    sharedAudio.pause()
    sharedAudio.removeAttribute('src')
    sharedAudio.load()
  }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}

export function speechSupported(): boolean {
  // Listen is supported everywhere now (streamed TTS needs no API);
  // the fallback only needs speechSynthesis, checked when used.
  return true
}

function chunksOf(text: string, maxLen = 190): string[] {
  const sentences = text.split(/(?<=[.!؟?:؛])\s+/)
  const out: string[] = []
  let cur = ''
  for (const raw of sentences.map((x) => x.trim()).filter(Boolean)) {
    let s = raw
    while (s.length > maxLen) {
      const cut = s.lastIndexOf(' ', maxLen)
      const piece = cut > 40 ? s.slice(0, cut) : s.slice(0, maxLen)
      out.push(piece.trim())
      s = s.slice(piece.length).trim()
    }
    if ((cur + ' ' + s).trim().length > maxLen && cur) { out.push(cur); cur = s }
    else cur = (cur + ' ' + s).trim()
  }
  if (cur) out.push(cur)
  return out.length ? out : [text]
}

function ttsUrl(voice: NarrationVoice, text: string): string {
  return `/api/tts?lang=${voice.lang}&voice=${encodeURIComponent(voice.id)}&text=${encodeURIComponent(text)}`
}

function speakViaBrowser(voice: NarrationVoice, text: string, rate: number, onDone?: () => void) {
  if (!('speechSynthesis' in window)) { onDone?.(); return }
  const parts = chunksOf(text, 220)
  let i = 0
  const next = () => {
    if (i >= parts.length) { onDone?.(); return }
    const u = new SpeechSynthesisUtterance(parts[i])
    i += 1
    u.lang = voice.ttsLocale
    u.rate = rate
    const voices = window.speechSynthesis.getVoices()
    const v = voices.find((x) => x.lang?.toLowerCase().startsWith(voice.lang))
    if (v) u.voice = v
    u.onend = next
    u.onerror = next
    window.speechSynthesis.speak(u)
  }
  next()
}

export interface SpeakOptions {
  arabic: string
  english: string
  kind?: HadithAudioKind
  rate?: number
  arabicVoice?: NarrationVoice
  englishVoice?: NarrationVoice
  onDone?: () => void
  onError?: (msg: string) => void
}

/** Play Arabic (and optionally English) through the shared audio element.
    Returns a stop function. Falls back to browser voices on TTS failure. */
export function speakHadith(opts: SpeakOptions): () => void {
  stopHadithAudio()
  const myRun = runId
  const rate = opts.rate ?? 1
  const kind = opts.kind ?? 'both'
  const arVoice = opts.arabicVoice ?? ARABIC_VOICES[0]
  const enVoice = opts.englishVoice ?? ENGLISH_VOICES[0]
  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    if (runId === myRun) opts.onDone?.()
  }
  const stop = () => {
    if (runId === myRun) stopHadithAudio()
    finish()
  }

  type Segment = { voice: NarrationVoice; text: string }
  const segments: Segment[] = []
  if (kind !== 'en' && opts.arabic.trim()) segments.push({ voice: arVoice, text: opts.arabic.trim() })
  if (kind !== 'ar' && opts.english.trim()) segments.push({ voice: enVoice, text: opts.english.trim() })
  if (!segments.length) { finish(); return stop }

  const audio = getAudio()
  audio.playbackRate = rate
  const queue: string[] = []
  segments.forEach((seg) => chunksOf(seg.text).forEach((chunk) => queue.push(ttsUrl(seg.voice, chunk))))
  let usedFallback = false

  const fallbackAll = () => {
    if (usedFallback || runId !== myRun) return
    usedFallback = true
    audio.pause()
    opts.onError?.('Voice stream unavailable — using your device voice instead.')
    const run = segments.map((seg) => (done: () => void) => speakViaBrowser(seg.voice, seg.text, rate, done))
    let i = 0
    const next = () => { if (i < run.length) run[i++] (next); else finish() }
    next()
  }

  let idx = 0
  const playNext = () => {
    if (runId !== myRun) return
    if (idx >= queue.length) { finish(); return }
    const url = queue[idx]
    idx += 1
    audio.onended = playNext
    audio.onerror = () => fallbackAll()
    audio.src = url
    const p = audio.play()
    if (p) p.catch(() => fallbackAll())
  }

  // Preheat the first chunk (still inside the click gesture on iOS).
  const first = new Audio()
  first.preload = 'auto'
  first.src = queue[0]
  void first.load()
  window.setTimeout(() => { if (runId === myRun) playNext() }, 30)

  return stop
}
