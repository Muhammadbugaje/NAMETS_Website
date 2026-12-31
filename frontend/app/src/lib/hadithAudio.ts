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
import { prefetchInBackground } from './audioStore'

export type HadithAudioKind = 'ar' | 'en' | 'both'

export interface NarrationVoice {
  id: string
  label: string
  lang: 'ar' | 'en'
  /** Google TTS locale actually spoken (ar-EG etc. change the accent). */
  ttsLocale: string
  /** 'aura' -> Cloudflare Workers AI (Deepgram Aura); 'google' -> Google TTS. */
  provider?: 'aura' | 'google'
  /** Max characters per audio request. Aura models take up to ~900; Google ~190. */
  maxChunk?: number
}

export const ARABIC_VOICES: NarrationVoice[] = [
  { id: 'ar-google', label: 'Arabic · Google (Modern Standard)', lang: 'ar', ttsLocale: 'ar' },
  { id: 'ar-egypt', label: 'Arabic · Egyptian', lang: 'ar', ttsLocale: 'ar-EG' },
  { id: 'ar-levant', label: 'Arabic · Levantine', lang: 'ar', ttsLocale: 'ar-JO' },
  { id: 'ar-gulf', label: 'Arabic · Gulf', lang: 'ar', ttsLocale: 'ar-SA' },
  { id: 'ar-maghreb', label: 'Arabic · Maghrebi', lang: 'ar', ttsLocale: 'ar-MA' },
]

export const ENGLISH_VOICES: NarrationVoice[] = [
  // Google speaks within ~1–2s, so it is the default that opens a story or a
  // lesson instantly. The Aura voices are richer but generate in real time and
  // are metered by Workers AI neurons; pick one in Narration settings.
  { id: 'en-google-uk', label: 'English · British narrator (recommended)', lang: 'en', ttsLocale: 'en-GB', provider: 'google' },
  { id: 'en-google-us', label: 'English · Google US', lang: 'en', ttsLocale: 'en-US', provider: 'google' },
  { id: 'en-google-au', label: 'English · Australian', lang: 'en', ttsLocale: 'en-AU', provider: 'google' },
  // TV-documentary grade voices (Deepgram Aura-2 via the Worker [ai] binding).
  // Chunks stay short and the next one is prefetched while the current plays.
  { id: 'aura-orion', label: 'Orion · Deepgram Aura — documentary baritone', lang: 'en', ttsLocale: 'en-US', provider: 'aura', maxChunk: 320 },
  { id: 'aura-atlas', label: 'Atlas · Deepgram Aura — warm elder', lang: 'en', ttsLocale: 'en-US', provider: 'aura', maxChunk: 320 },
  { id: 'aura-arcas', label: 'Arcas · Deepgram Aura — bright storyteller', lang: 'en', ttsLocale: 'en-US', provider: 'aura', maxChunk: 320 },
  { id: 'aura-zeus', label: 'Zeus · Deepgram Aura — gravitas', lang: 'en', ttsLocale: 'en-US', provider: 'aura', maxChunk: 320 },
]

export const ALL_NARRATION_VOICES: NarrationVoice[] = [...ARABIC_VOICES, ...ENGLISH_VOICES]

const ARABIC_KEY = 'namets:narration:arabic-voice'
const ENGLISH_KEY = 'namets:narration:english-voice'
// Default to the fast British narrator; Aura stays one tap away.
const DEFAULT_ENGLISH_ID = 'en-google-uk'

function storedVoice(key: string, fallback: string): string {
  try { return localStorage.getItem(key) || fallback } catch { return fallback }
}

/** React hook: remembered Arabic + English voice picks (shared site-wide). */
export function useNarrationVoices() {
  const [arabicId, setArabicId] = useState(() => storedVoice(ARABIC_KEY, 'ar-google'))
  const [englishId, setEnglishId] = useState(() => storedVoice(ENGLISH_KEY, DEFAULT_ENGLISH_ID))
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
let releasePrefetch: (() => void) | null = null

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
  releasePrefetch?.()
  releasePrefetch = null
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

export interface ChunkSpan {
  text: string
  /** Offset of the chunk in the source text, so readers can map a chunk back
      to the exact paragraph instead of guessing with indexOf (duplicate
      sentences and normalised whitespace used to break follow-along). */
  start: number
  end: number
}

/** Split text into speech chunks while retaining their exact source offsets.
    Sentences are grouped up to maxLen; over-long sentences are cut at a
    space. Chunk text is verbatim, so highlighting always lands on the words
    the narrator is speaking. */
export function chunkSpansOf(text: string, maxLen = 190): ChunkSpan[] {
  if (!text) return []
  const sentenceSpans: { start: number; end: number }[] = []
  const boundary = /[.!؟?:؛]\s+/g
  let from = 0
  let m: RegExpExecArray | null
  while ((m = boundary.exec(text)) !== null) {
    sentenceSpans.push({ start: from, end: m.index + 1 })
    from = m.index + m[0].length
  }
  if (from < text.length) sentenceSpans.push({ start: from, end: text.length })

  const out: ChunkSpan[] = []
  let cur: { start: number; end: number } | null = null
  const push = (s: { start: number; end: number }) => {
    let a = s.start
    let b = s.end
    while (a < b && /\s/.test(text[a])) a += 1
    while (b > a && /\s/.test(text[b - 1])) b -= 1
    if (b > a) out.push({ text: text.slice(a, b), start: a, end: b })
  }
  for (const sentence of sentenceSpans) {
    let start = sentence.start
    const end = sentence.end
    while (start < end && /\s/.test(text[start])) start += 1
    let s = text.slice(start, end)
    while (s.length > maxLen) {
      const cut = s.lastIndexOf(' ', maxLen)
      const size = cut > 40 ? cut : maxLen
      const pieceEnd = start + size
      push({ start, end: pieceEnd })
      start = pieceEnd
      while (start < end && /\s/.test(text[start])) start += 1
      s = text.slice(start, end)
    }
    const sentenceLength = end - start
    if (cur && (text.slice(cur.start, cur.end).length + 1 + sentenceLength) > maxLen) {
      push(cur)
      cur = { start, end }
    } else if (cur) {
      cur = { start: cur.start, end }
    } else {
      cur = { start, end }
    }
  }
  if (cur) push(cur)
  if (!out.length) {
    const trimmed = text.trim()
    const start = text.indexOf(trimmed)
    return trimmed ? [{ text: trimmed, start: Math.max(0, start), end: Math.max(0, start) + trimmed.length }] : []
  }
  return out
}

export function chunksOf(text: string, maxLen = 190): string[] {
  const spans = chunkSpansOf(text, maxLen)
  return spans.length ? spans.map((s) => s.text) : [text]
}

/* TTS engines read English transliterations of Arabic names unevenly.
   This lexicon feeds the voice a consistent phonetic spelling while the
   reader keeps the proper spelling on screen. */
const PRONUNCIATION: Array<[RegExp, string]> = [
  [/\bMuhammad\b/g, 'Mohammad'],
  [/\bMusa\b/g, 'Moo-sah'],
  [/\bIsa\b/g, 'Ee-sah'],
  [/\bNuh\b/g, 'Nooh'],
  [/\bHud\b/g, 'Hood'],
  [/\bSalih\b/g, 'Saalih'],
  [/\bIbrahim\b/g, 'Ibraaheem'],
  [/\bIsmail\b/g, 'Ismaa-eel'],
  [/\bIshaq\b/g, 'Ishaaq'],
  [/\bYaqub\b/g, 'Yaaqoob'],
  [/\bYusuf\b/g, 'Yoosuf'],
  [/\bAyyub\b/g, 'Ayy-oob'],
  [/\bYunus\b/g, 'Yoonus'],
  [/\bDawud\b/g, 'Daawood'],
  [/\bSulayman\b/g, 'Sulaymaan'],
  [/\bZakariyya\b/g, 'Zakariyyaa'],
  [/\bYahya\b/g, 'Yahyā'],
  [/\bIlyas\b/g, 'Ilyaas'],
  [/\bAlyasa\b/g, 'Alyasaa'],
  [/\bDhul-Kifl\b/g, 'Dhul Kifl'],
  [/\bFir'awn\b/g, 'Fir-own'],
  [/\bPharaoh\b/g, 'Fair-oh'],
  [/\bBani Isra'il\b/g, 'Banee Israa-eel'],
  [/\bIsra'il\b/g, 'Israa-eel'],
  [/\bTawrah\b/g, 'Taw-rah'],
  [/\bZabur\b/g, 'Zaboor'],
  [/\bInjil\b/g, 'In-jeel'],
  [/\bShaytan\b/g, 'Shay-taan'],
  [/\bJibril\b/g, 'Jibreel'],
  [/\bMika'il\b/g, 'Mikaa-eel'],
  [/\bMadyan\b/g, 'Mad-yan'],
  [/\bQuraysh\b/g, 'Qooraysh'],
  [/\bKa'bah\b/g, 'Kaaba'],
  [/\bSafa\b/g, 'Safaa'],
  [/\bMarwa\b/g, 'Marwaa'],
  [/\bZamzam\b/g, 'Zam-zam'],
  [/\bArafah\b/g, 'Arafah'],
  [/\bRamadan\b/g, 'Ramadhaan'],
  [/\bQur'an\b/g, 'Qur-aan'],
  [/\bQuran\b/g, 'Qur-aan'],
  [/\bSurah\b/g, 'Soorah'],
  [/\bAyah\b/g, 'Ayah'],
  [/\bHadith\b/g, 'Hadeeth'],
  [/\bSunnah\b/g, 'Sunnah'],
  [/\bZakat\b/g, 'Zakaat'],
  [/\bSalah\b/g, 'Salaah'],
  [/\bDu'a\b/g, 'Doo-aa'],
]

function narratable(text: string): string {
  let out = text
  for (const [re, say] of PRONUNCIATION) out = out.replace(re, say)
  return out
}

export function ttsUrl(voice: NarrationVoice, text: string): string {
  const spoken = voice.lang === 'en' ? narratable(text) : text
  return `/api/tts?lang=${voice.lang}&voice=${encodeURIComponent(voice.id)}&text=${encodeURIComponent(spoken)}`
}

/** Every chunk URL for a text in a given voice — used to warm the offline
    store before the reader presses play. */
export function narrationUrls(text: string, voice: NarrationVoice): string[] {
  if (!text.trim()) return []
  return chunksOf(text, voice.maxChunk ?? 190).map((chunk) => ttsUrl(voice, chunk))
}

/** Download a body of narration in the background, starting immediately. */
export function prefetchNarration(
  parts: Array<{ text: string; voice: NarrationVoice }>,
  opts: { concurrency?: number } = {},
): void {
  const urls: string[] = []
  for (const part of parts) urls.push(...narrationUrls(part.text, part.voice))
  if (urls.length) prefetchInBackground(urls, { concurrency: opts.concurrency ?? 2 })
}

function speakViaBrowser(voice: NarrationVoice, text: string, rate: number, onDone?: () => void) {
  if (!('speechSynthesis' in window)) { onDone?.(); return }
  const parts = chunksOf(text, 220)
  let i = 0
  const next = () => {
    if (i >= parts.length) { onDone?.(); return }
    const u = new SpeechSynthesisUtterance(voice.lang === 'en' ? narratable(parts[i]) : parts[i])
    i += 1
    u.lang = voice.ttsLocale
    u.rate = rate
    u.pitch = voice.lang === 'en' ? 0.94 : 1
    const voices = window.speechSynthesis.getVoices()
    const pool = voices.filter((x) => x.lang?.toLowerCase().startsWith(voice.lang))
    const preferred = voice.lang === 'en'
      ? pool.find((x) => /daniel|arthur|oliver|ryan|guy|male|google uk english male/i.test(x.name))
      : pool[0]
    const v = preferred ?? pool[0]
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
  onProgress?: (ratio: number) => void
  onChunkStart?: (text: string, index: number, total: number) => void
  /** Start at this queue chunk (resume from a saved position). */
  startChunk?: number
  /** Exact seconds into the starting chunk (mid-word resume). */
  startOffsetSeconds?: number
  /** Fraction (0–1) into the starting chunk when seconds are unknown
      (e.g. after switching voices and chunk boundaries changed). */
  startOffsetRatio?: number
  /** Reports the chunk that is now speaking, for resume + highlighting.
      currentTime/duration describe the position inside that chunk. */
  onPosition?: (index: number, total: number, currentTime?: number, duration?: number) => void
  /** True while the current chunk is still loading/buffering. */
  onBuffering?: (buffering: boolean) => void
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
  let currentText: string | null = null
  let chunkIndex = -1
  const prefetched = new Map<number, string>()
  const fetching = new Set<number>()
  const releaseAll = () => {
    for (const url of prefetched.values()) URL.revokeObjectURL(url)
    prefetched.clear()
  }
  releasePrefetch = releaseAll
  const finish = () => {
    if (finished) return
    finished = true
    setBuffering(false)
    if (releasePrefetch === releaseAll) releasePrefetch = null
    releaseAll()
    if (runId === myRun) opts.onDone?.()
  }
  const stop = () => {
    if (runId === myRun) {
      if (currentText) {
        const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0
        opts.onPosition?.(chunkIndex, total, audio.currentTime || 0, dur)
      }
      stopHadithAudio()
    }
    finish()
  }

  type Segment = { voice: NarrationVoice; text: string }
  const segments: Segment[] = []
  if (kind !== 'en' && opts.arabic.trim()) segments.push({ voice: arVoice, text: opts.arabic.trim() })
  if (kind !== 'ar' && opts.english.trim()) segments.push({ voice: enVoice, text: opts.english.trim() })
  if (!segments.length) { finish(); return stop }

  const audio = getAudio()
  audio.defaultPlaybackRate = rate
  audio.playbackRate = rate
  interface QItem { url: string; text: string; voice: NarrationVoice; onChunkStart?: (text: string, index: number, total: number) => void }
  const queue: QItem[] = []
  segments.forEach((seg) => chunksOf(seg.text, seg.voice.maxChunk ?? 190).forEach((chunk) => {
    queue.push({ url: ttsUrl(seg.voice, chunk), text: chunk, voice: seg.voice, onChunkStart: (text, index, total) => opts.onChunkStart?.(text, index, total) })
  }))
  const total = queue.length
  let usedFallback = false
  let usedGoogle = false
  // The source that last failed. One failure reports twice (the error event
  // and the rejected play()), and must only move to the next voice once.
  let failedSrc = ''
  let bufferingNow = false
  const setBuffering = (on: boolean) => {
    if (bufferingNow === on) return
    if (on && runId !== myRun) return
    bufferingNow = on
    opts.onBuffering?.(on)
  }
  let pendingOffset: { seconds: number; ratio: number } | null =
    (opts.startOffsetSeconds && opts.startOffsetSeconds > 0) || (opts.startOffsetRatio && opts.startOffsetRatio > 0)
      ? { seconds: Math.max(0, opts.startOffsetSeconds ?? 0), ratio: Math.min(1, Math.max(0, opts.startOffsetRatio ?? 0)) }
      : null

  /* Start filling the offline store for the whole narration now. It runs in
   * the background beside playback, so a whole hadith/lesson becomes
   * available offline without the reader waiting. */
  prefetchInBackground(queue.map((q) => q.url), { concurrency: 2 })

  /* Pull the next sentence into a blob while the current one is playing —
   * Aura needs a few seconds per chunk, and this hides that latency. */
  const prefetch = (i: number) => {
    if (runId !== myRun || i < 0 || i >= total || prefetched.has(i) || fetching.has(i)) return
    fetching.add(i)
    fetch(queue[i].url, { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => {
        const url = URL.createObjectURL(blob)
        if (runId === myRun) prefetched.set(i, url)
        else URL.revokeObjectURL(url)
      })
      .catch(() => { /* fall back to streaming this chunk when it is reached */ })
      .finally(() => fetching.delete(i))
  }

  /* Aura is metered and can be unavailable (quota, network). Rather than
   * dropping straight to the robotic device voice, rebuild every remaining
   * chunk with the Google voice and keep the narration going. */
  const switchToGoogle = () => {
    if (usedGoogle || runId !== myRun) return false
    usedGoogle = true
    audio.pause()
    releaseAll()
    for (const item of queue) {
      if (item.voice.provider !== 'aura') continue
      const alt = item.voice.lang === 'en'
        ? ENGLISH_VOICES.find((v) => v.id === 'en-google-uk') || ENGLISH_VOICES[0]
        : ARABIC_VOICES[0]
      item.voice = alt
      item.url = ttsUrl(alt, item.text)
    }
    prefetchInBackground(queue.slice(idx).map((q) => q.url), { concurrency: 2 })
    idx = Math.max(0, idx - 1)
    opts.onError?.('Cinematic voice busy — continuing with the British narrator.')
    playNext()
    return true
  }

  const fallbackAll = (src: string) => {
    if (runId !== myRun || src === failedSrc) return
    failedSrc = src
    if (!usedGoogle && queue.some((q) => q.voice.provider === 'aura')) {
      if (switchToGoogle()) return
    }
    if (usedFallback) return
    usedFallback = true
    audio.pause()
    releaseAll()
    opts.onError?.('Voice stream unavailable — using your device voice instead.')
    const run = segments.map((seg) => (done: () => void) => speakViaBrowser(seg.voice, seg.text, rate, done))
    let i = 0
    const next = () => { if (i < run.length) run[i++] (next); else finish() }
    next()
  }

  let idx = Math.max(0, Math.min(total, Math.floor(opts.startChunk ?? 0)))
  chunkIndex = Math.max(-1, idx - 1)
  let pendingSeek: { seconds: number; ratio: number } | null = null
  const applyPendingSeek = () => {
    if (!pendingSeek) return
    const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0
    let target = pendingSeek.seconds
    if (!(target > 0) && pendingSeek.ratio > 0) {
      if (!(dur > 0)) return // wait until the duration is known
      target = dur * pendingSeek.ratio
    }
    if (dur > 0) target = Math.min(target, Math.max(0, dur - 0.05))
    if (target > 0) {
      try {
        audio.currentTime = target
        pendingSeek = null
      } catch { /* metadata not ready yet — retry on the next readiness event */ }
    } else {
      pendingSeek = null
    }
  }
  audio.onloadedmetadata = () => {
    if (runId === myRun) applyPendingSeek()
  }
  audio.oncanplay = () => {
    if (runId === myRun) applyPendingSeek()
  }
  let lastPositionEmit = 0
  const emitPosition = (force = false) => {
    if (!currentText || runId !== myRun) return
    const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0
    if (!force) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
      if (now - lastPositionEmit < 200) return
      lastPositionEmit = now
    }
    opts.onPosition?.(chunkIndex, total, audio.currentTime || 0, dur)
  }
  const playNext = () => {
    if (runId !== myRun) return
    if (idx >= total) { finish(); return }
    const item = queue[idx]
    idx += 1
    currentText = item.text
    chunkIndex = idx - 1
    pendingSeek = pendingOffset
    pendingOffset = null
    if (item.onChunkStart) item.onChunkStart(item.text, chunkIndex, total)
    // When resuming inside a chunk, wait for the seek before reporting a
    // position so the saved mid-word offset isn't overwritten with zero.
    if (!pendingSeek) opts.onPosition?.(chunkIndex, total, 0, 0)
    setBuffering(true)
    audio.onended = () => {
      const used = prefetched.get(idx - 1)
      if (used) { URL.revokeObjectURL(used); prefetched.delete(idx - 1) }
      playNext()
    }
    const src = prefetched.get(idx - 1) || item.url
    audio.onerror = () => { setBuffering(false); fallbackAll(src) }
    audio.onwaiting = () => setBuffering(true)
    audio.onplaying = () => {
      setBuffering(false)
      if (pendingSeek) applyPendingSeek()
      if (idx < total) prefetch(idx)
      emitPosition(true)
    }
    audio.onstalled = () => setBuffering(true)
    audio.src = src
    // Assigning src runs the media load algorithm, which resets playbackRate
    // to defaultPlaybackRate; re-apply the selected narration speed.
    audio.playbackRate = rate
    const p = audio.play()
    if (p) p.catch((e) => {
      // Pausing while a sentence loads aborts play(); that is not a failure.
      if (e?.name === 'AbortError') return
      setBuffering(false)
      fallbackAll(src)
    })
  }
  // Progress callbacks for the story reader (word/sentence highlight).
  audio.ontimeupdate = () => {
    if (!currentText || runId !== myRun) return
    if (pendingSeek) applyPendingSeek()
    const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0
    const ratio = dur > 0 ? Math.min(1, audio.currentTime / dur) : 0
    const done = (chunkIndex < 0 ? 0 : chunkIndex) + ratio
    if (opts.onProgress) opts.onProgress(total > 0 ? Math.min(1, done / total) : 0)
    emitPosition()
  }
  audio.onpause = () => {
    if (runId !== myRun) return
    setBuffering(false)
    emitPosition(true)
    if (total > 0) opts.onProgress?.(Math.min(1, (chunkIndex < 0 ? 0 : chunkIndex) / total))
  }

  // Start synchronously, inside the click gesture (iOS blocks later plays).
  playNext()

  return stop
}
