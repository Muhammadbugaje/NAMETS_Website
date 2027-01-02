import { useEffect, useRef, useState } from 'react'
import type { Example } from '../../../lib/tajweed'
import { app, feel } from '../../../native/bridge'

/**
 * Plays single words out of Shaykh al-Husary's teaching recitation by moving
 * to the right moment of the ayah. Feedback sounds are soft knocks, not music.
 */
const pad = (n: number) => String(n).padStart(3, '0')
const src = (s: number, a: number) => `https://everyayah.com/data/Husary_Muallim_128kbps/${pad(s)}${pad(a)}.mp3`

let audio: HTMLAudioElement | null = null
let raf = 0
let ended: (() => void) | null = null

export function hush() {
  cancelAnimationFrame(raf)
  audio?.pause()
  const f = ended
  ended = null
  f?.()
}

/** The phone app carries every word of the course as its own small file. */
const absent = new Set<string>()
function clip(name: string, slow: boolean, done: (found: boolean) => void) {
  audio = audio || new Audio()
  const el = audio
  let over = false
  const finish = (found: boolean) => { if (over) return; over = true; ended = null; el.pause(); el.onerror = el.onended = el.onloadedmetadata = null; if (!found) absent.add(name); done(found) }
  ended = () => finish(true)
  el.onloadedmetadata = null; el.onerror = () => finish(false); el.onended = () => finish(true)
  el.src = `/app-word/${name}`; el.playbackRate = slow ? 0.7 : 1
  el.play().catch((e) => { if (e?.name !== 'AbortError') finish(e?.name === 'NotAllowedError') })
}

export function play(ex: Example, slow = false, done?: (ok: boolean) => void) {
  hush()
  if (!ex.c) { done?.(false); return }
  const [s, a, from, to] = ex.c
  if (app?.local && !absent.has(ex.c.join('-'))) { clip(ex.c.join('-'), slow, (found) => (found ? done?.(true) : play(ex, slow, done))); return }
  audio = audio || new Audio()
  const el = audio, url = src(s, a), start = Math.max(0, from - 40) / 1000, stop = (to + 70) / 1000
  let over = false
  const finish = (ok: boolean) => { if (over) return; over = true; ended = null; cancelAnimationFrame(raf); el.pause(); el.onerror = null; done?.(ok) }
  ended = () => finish(true)
  const go = () => {
    el.currentTime = start
    el.playbackRate = slow ? 0.7 : 1
    el.play().then(() => {
      const watch = () => { if (over) return; if (el.currentTime >= stop || el.ended) finish(true); else raf = requestAnimationFrame(watch) }
      watch()
    }).catch(() => finish(false))
  }
  el.onerror = () => finish(false)
  if (el.src !== url) { el.src = url; el.preload = 'auto'; el.onloadedmetadata = go; el.load() } else if (el.readyState >= 1) go(); else el.onloadedmetadata = go
}

/** The name of a letter, or the letter with a short vowel: 'n', 'a', 'i' or 'u'. A computer voice, kept with the site. */
export function sayLetter(c: string, kind: 'n' | 'a' | 'i' | 'u' = 'n', done?: (ok: boolean) => void) {
  hush()
  audio = audio || new Audio()
  const el = audio
  let over = false
  const finish = (ok: boolean) => { if (over) return; over = true; ended = null; el.pause(); el.onerror = el.onended = null; done?.(ok) }
  ended = () => finish(true)
  el.onloadedmetadata = null; el.onerror = () => finish(false); el.onended = () => finish(true)
  el.src = `/static/audio/letters/${c.codePointAt(0)!.toString(16)}-${kind}.mp3`
  el.playbackRate = 1
  el.play().catch(() => finish(false))
}

export function useClip(ex?: Example | null, auto = false) {
  const [state, setState] = useState<'idle' | 'on' | 'failed'>('idle')
  const alive = useRef(true)
  const run = (slow = false) => {
    if (!ex?.c) return
    setState('on')
    play(ex, slow, (ok) => { if (alive.current) setState(ok ? 'idle' : 'failed') })
  }
  useEffect(() => {
    alive.current = true
    if (auto && ex?.c) { const t = setTimeout(() => run(), 350); return () => { clearTimeout(t); alive.current = false; hush() } }
    return () => { alive.current = false; hush() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ex?.r, ex?.t, auto])
  return { state, run }
}

/* ---------------------------------------------------------------- knocks */
let ctx: AudioContext | null = null
export const quiet = { get: () => localStorage.getItem('namets.tajweed.quiet') === '1', set: (v: boolean) => localStorage.setItem('namets.tajweed.quiet', v ? '1' : '0') }
function knock(at: number, hz: number, loud: number, len = .07) {
  const c = ctx!
  const n = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = n.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6)
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
  s.buffer = n; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 7; g.gain.value = loud
  s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + at)
}
export function tell(what: 'tap' | 'right' | 'wrong' | 'done' | 'count') {
  feel(what === 'right' ? 'right' : what === 'wrong' ? 'wrong' : what === 'done' ? 'done' : 'light')
  if (quiet.get()) return
  try {
    ctx = ctx || new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    if (what === 'tap') knock(0, 1500, .5)
    if (what === 'count') knock(0, 900, .8)
    if (what === 'right') { knock(0, 1300, 1.3); knock(.09, 1900, 1.5) }
    if (what === 'wrong') { knock(0, 260, 2.6, .14); knock(.13, 190, 2.6, .16) }
    if (what === 'done') [0, .1, .2, .34, .38].forEach((t, i) => knock(t, 1000 + i * 260, 1.5))
  } catch { /* no sound on this device */ }
}
