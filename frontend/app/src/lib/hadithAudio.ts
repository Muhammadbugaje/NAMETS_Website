/**
 * Shared hadith narration (browser voices). Every hadith in the library —
 * all 40,000+ across the nine collections plus Umdat al-Ahkam — is
 * listenable in Arabic and English from its card and detail page, using
 * the device's own voices (no per-hadith audio files to host). Only one
 * narration plays at a time: starting a new one stops the previous.
 */
export type HadithAudioKind = 'ar' | 'en' | 'both'

let runId = 0

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

function chunksOf(text: string): string[] {
  const sentences = text.split(/(?<=[.!؟?:؛])\s+/)
  const out: string[] = []
  let cur = ''
  for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
    if ((cur + ' ' + s).trim().length > 180 && cur) { out.push(cur); cur = s }
    else cur = (cur + ' ' + s).trim()
    if (cur.length > 220) { out.push(cur); cur = '' }
  }
  if (cur) out.push(cur)
  return out.length ? out : [text]
}

export function stopHadithAudio() {
  runId += 1
  if (speechSupported()) window.speechSynthesis.cancel()
}

/** Speak Arabic (and optionally then English). Returns a stop function. */
export function speakHadith(opts: {
  arabic: string
  english: string
  kind?: HadithAudioKind
  rate?: number
  onDone?: () => void
}): () => void {
  stopHadithAudio()
  const myRun = runId
  const rate = opts.rate ?? 1
  const kind = opts.kind ?? 'both'
  let finished = false
  const finish = () => {
    if (finished) return
    finished = true
    if (runId === myRun) opts.onDone?.()
  }

  function speak(text: string, lang: 'ar' | 'en', onDone?: () => void) {
    if (runId !== myRun) return
    if (!text.trim()) { onDone?.(); return }
    const parts = chunksOf(text)
    let i = 0
    const next = () => {
      if (runId !== myRun) return
      if (i >= parts.length) { onDone?.(); return }
      const u = new SpeechSynthesisUtterance(parts[i])
      i += 1
      u.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
      u.rate = rate
      const voices = window.speechSynthesis.getVoices()
      const voice = voices.find((v) => v.lang?.toLowerCase().startsWith(lang === 'ar' ? 'ar' : 'en'))
      if (voice) u.voice = voice
      u.onend = next
      u.onerror = next
      window.speechSynthesis.speak(u)
    }
    next()
  }

  const ar = (opts.arabic || '').trim()
  const en = (opts.english || '').trim()
  // Small tick so a just-cancelled utterance doesn't swallow the first word.
  window.setTimeout(() => {
    if (runId !== myRun) return
    if (kind === 'ar') speak(ar, 'ar', finish)
    else if (kind === 'en') speak(en, 'en', finish)
    else speak(ar, 'ar', () => speak(en, 'en', finish))
  }, 60)

  return () => {
    if (runId === myRun) stopHadithAudio()
    opts.onDone?.()
  }
}
