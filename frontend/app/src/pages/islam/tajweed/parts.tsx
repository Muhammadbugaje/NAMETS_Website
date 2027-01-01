import { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { prefersReducedMotion } from '../../../lib/config'
import type { Box, Example, Exercise } from '../../../lib/tajweed'
import Icon from '../Icon'
import Mouth from './Mouth'
import { hush, play, sayLetter, tell, useClip } from './sound'

export const GRADED = ['pick', 'tap', 'sort', 'build', 'mouth']

/** Arabic with one part coloured. */
export function Ar({ ex, text, mark = true }: { ex?: Example; text?: string; mark?: boolean }) {
  const t = ex ? ex.t : text || '', [a, b] = ex && mark ? ex.h : [0, 0]
  // The Qur'an font leaves the dots off a final yaa. A bare letter being taught needs them.
  return <span className={`tj-ar${!ex && t.includes('ي') ? ' has-dots' : ''}`} lang="ar" dir="rtl">{b > a ? <>{t.slice(0, a)}<em>{t.slice(a, b)}</em>{t.slice(b)}</> : t}</span>
}

export function Listen({ ex, auto, big }: { ex: Example; auto?: boolean; big?: boolean }) {
  const { state, run } = useClip(ex, auto)
  return (
    <span className={`tj-listen${big ? ' is-big' : ''}${state === 'on' ? ' is-on' : ''}`}>
      <button type="button" className="tj-play" data-no-ripple onClick={() => run()} aria-label="Hear it"><Icon name="volume" size={big ? 30 : 18} /><i /><i /><i /></button>
      {big && <button type="button" className="tj-slow" onClick={() => run(true)}>Slower</button>}
      {state === 'failed' && <small role="status">The recitation did not load. Check your connection and try again.</small>}
    </span>
  )
}

/** Hear a letter: its name, or the letter with a short vowel. */
export function Sound({ c, kind = 'n', name, auto, big, text }: { c: string; kind?: 'n' | 'a' | 'i' | 'u'; name: string; auto?: boolean; big?: boolean; text?: string }) {
  const [state, setState] = useState<'idle' | 'on' | 'failed'>('idle')
  const alive = useRef(true)
  // A browser may refuse a sound nobody asked for yet; that is not worth a message.
  const run = (asked: boolean) => { setState('on'); sayLetter(c, kind, (ok) => { if (alive.current) setState(ok || !asked ? 'idle' : 'failed') }) }
  useEffect(() => {
    alive.current = true
    const t = auto ? setTimeout(() => run(false), 500) : 0
    return () => { clearTimeout(t); alive.current = false; if (auto) hush() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c, kind, auto])
  return (
    <span className={`tj-listen${big ? ' is-big' : ''}${state === 'on' ? ' is-on' : ''}${text ? ' has-text' : ''}`}>
      <button type="button" className="tj-play" data-no-ripple onClick={() => run(true)} aria-label={`Hear ${name}`}>{text ? <Ar text={text} /> : <Icon name="volume" size={big ? 30 : 18} />}<i /><i /><i /></button>
      {state === 'failed' && <small role="status">The sound did not play. Tap again.</small>}
    </span>
  )
}

/** A letter wearing a short vowel. Hamzah sits on its seat. */
export const voiced = (c: string, v: 'a' | 'i' | 'u') => (c === 'ء' ? { a: 'أَ', i: 'إِ', u: 'أُ' }[v] : c + { a: 'َ', i: 'ِ', u: 'ُ' }[v])

function Face({ box }: { box: Box }) {
  if (box.ex) return <Ar ex={box.ex} />
  if (box.ar) return <Ar text={box.ar} />
  return <span>{box.t}</span>
}
const label = (b: Box) => b.t || b.ar || b.ex?.t || ''

export interface Play { ex: Exercise; value: any; set: (v: any) => void; locked: boolean; onDone: () => void }

/* ---------------------------------------------------------------- teach */
export function Teach({ ex }: { ex: Exercise }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const c = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.fromTo('.tj-big', { clipPath: 'inset(-30% 0% -30% 100%)' }, { clipPath: 'inset(-30% 0% -30% -10%)', duration: 1.1, ease: 'power2.inOut', clearProps: 'clipPath' })
        .from('.tj-teach h2', { y: 16, opacity: 0, duration: .45 }, .25).from('.tj-teach p', { y: 14, opacity: 0, duration: .45 }, .35)
      if (root.current?.querySelector('.tj-form')) tl.from('.tj-form', { scale: .6, opacity: 0, stagger: .09, duration: .4, ease: 'back.out(2)' }, .6)
      if (root.current?.querySelector('.tj-big em')) tl.fromTo('.tj-big em', { scale: 1 }, { scale: 1.18, duration: .28, yoyo: true, repeat: 1 }, 1.1)
    }, root)
    return () => c.revert()
  }, [ex])
  const l = ex.letter
  return (
    <div className="tj-teach" ref={root}>
      <div className={`tj-big${l ? ' is-letter' : ''}`}>{l ? <Ar text={l.t} /> : ex.ex ? <Ar ex={ex.ex} /> : <Ar text={(ex as Box).ar} />}</div>
      {l && <div className="tj-voices"><Sound c={l.t} name={l.name} auto big />{l.t !== 'ا' && (['a', 'i', 'u'] as const).map((v) => <Sound key={v} c={l.t} kind={v} name={`${l.name} with ${{ a: 'fatḥah', i: 'kasrah', u: 'ḍammah' }[v]}`} text={voiced(l.t, v)} />)}</div>}
      {ex.ex?.c && <Listen ex={ex.ex} auto big />}
      <h2>{ex.title}{l && <small lang="ar" dir="rtl">{l.ar}</small>}</h2>
      <p dir="auto">{ex.text}</p>
      {l && (
        <div className="tj-letter">
          <Mouth zone={l.zone} label={`Where ${l.name} is made`} />
          <div>
            <h3>Alone, start, middle, end</h3>
            <div className="tj-forms" dir="rtl">{l.forms.map((f, i) => <span className="tj-form" key={i}><Ar text={f} /></span>)}</div>
            {l.words.length > 0 && <><h3>Hear it in the Qur’an</h3><ul className="tj-words">{l.words.map((w) => <li key={w.t}><Listen ex={w} /><Ar ex={w} /></li>)}</ul></>}
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- pick */
function Choose({ ex, value, set, locked }: Play) {
  const long = ex.options!.some((o) => (o.t || '').length > 34)
  const big = ex.options!.every((o) => o.ar && o.ar.length <= 4)
  return (
    <>
      {ex.hear && <div className="tj-show">{ex.see && <div className="tj-word"><Ar ex={ex.hear} /></div>}<Listen ex={ex.hear} auto big />{locked && !ex.see && ex.hear.t && <div className="tj-word is-in"><Ar ex={ex.hear} /></div>}</div>}
      {ex.show && <div className="tj-show"><div className={`tj-word${ex.show.ar && ex.show.ar.length <= 5 ? ' is-letter' : ''}`}><Face box={ex.show} /></div>{ex.show.ex?.c && <Listen ex={ex.show.ex} auto />}</div>}
      {ex.zone && <Mouth zone={ex.zone} />}
      <div className={`tj-options${long ? ' is-long' : ''}${big ? ' is-letters' : ''}`} role="radiogroup" aria-label={ex.q}>
        {ex.options!.map((o, i) => (
          <button key={i} type="button" role="radio" aria-checked={value === i} disabled={locked} data-no-ripple
            className={`tj-opt${value === i ? ' is-on' : ''}${locked && ex.a != null ? (i === ex.a ? ' is-right' : value === i ? ' is-wrong' : ' is-dim') : ''}`}
            onClick={() => { set(i); tell('tap'); if (o.ex?.c && !ex.hear) play(o.ex) }}>
            <kbd>{i + 1}</kbd><Face box={o} />
          </button>
        ))}
      </div>
      {locked && ex.reveal && <div className="tj-reveal"><Ar ex={ex.reveal} />{ex.reveal.c && <Listen ex={ex.reveal} auto />}</div>}
    </>
  )
}

/* ---------------------------------------------------------------- match */
function Match({ ex, onDone, locked }: Play) {
  const right = useMemo(() => ex.pairs!.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % 5) - ((b * 7 + 3) % 5) || b - a), [ex])
  const [on, setOn] = useState<[number, number] | null>(null)
  const [got, setGot] = useState<number[]>([])
  const [bad, setBad] = useState<string>('')
  const tap = (side: 0 | 1, i: number) => {
    if (locked || got.includes(i)) return
    tell('tap')
    if (!on || on[0] === side) { setOn([side, i]); return }
    if (on[1] === i) {
      const all = [...got, i]; setGot(all); setOn(null); tell('right')
      if (all.length === ex.pairs!.length) setTimeout(onDone, 450)
    } else { setBad(`${on[0]}${on[1]},${side}${i}`); tell('wrong'); setOn(null); setTimeout(() => setBad(''), 480) }
  }
  const cell = (side: 0 | 1, i: number) => (
    <button key={i} type="button" data-no-ripple disabled={got.includes(i)} onClick={() => tap(side, i)}
      className={`tj-opt${on?.[0] === side && on[1] === i ? ' is-on' : ''}${got.includes(i) ? ' is-right' : ''}${bad.includes(`${side}${i}`) ? ' is-wrong' : ''}`}><Face box={ex.pairs![i][side]} /></button>
  )
  return <div className="tj-match"><div>{ex.pairs!.map((_, i) => cell(0, i))}</div><div>{right.map((i) => cell(1, i))}</div></div>
}

/* ---------------------------------------------------------------- sort */
function Sort({ ex, value, set, locked }: Play) {
  const v: (number | null)[] = value || ex.items!.map(() => null)
  const next = v.findIndex((x) => x == null)
  const box = useRef<HTMLDivElement>(null)
  const put = (bin: number) => {
    if (locked || next < 0) return
    const el = box.current?.querySelector('.tj-sort-now'), to = box.current?.querySelectorAll('.tj-bin')[bin]
    tell('tap')
    const go = () => set(v.map((x, i) => i === next ? bin : x))
    if (!el || !to || prefersReducedMotion()) { go(); return }
    const a = el.getBoundingClientRect(), b = to.getBoundingClientRect()
    gsap.to(el, { x: b.left + b.width / 2 - a.left - a.width / 2, y: b.top + 30 - a.top, scale: .4, opacity: 0, duration: .26, ease: 'power2.in', onComplete: () => { gsap.set(el, { clearProps: 'all' }); go() } })
  }
  const back = (i: number) => { if (!locked) set(v.map((x, j) => j === i ? null : x)) }
  return (
    <div className="tj-sort" ref={box}>
      <div className="tj-sort-deck">{next >= 0
        ? <div className="tj-sort-now" key={next}><div className="tj-word"><Face box={ex.items![next]} /></div>{ex.items![next].ex?.c && <Listen ex={ex.items![next].ex!} auto />}</div>
        : <p className="tj-hint">{locked ? '' : 'All sorted. Tap a card to take it back.'}</p>}</div>
      <div className="tj-bins" style={{ gridTemplateColumns: `repeat(${ex.bins!.length}, 1fr)` }}>
        {ex.bins!.map((b, bin) => (
          <div className="tj-bin" key={b}>
            <button type="button" data-no-ripple disabled={locked || next < 0} onClick={() => put(bin)}><kbd>{bin + 1}</kbd>{b}</button>
            <div>{v.map((x, i) => x === bin && <button key={i} type="button" data-no-ripple disabled={locked} onClick={() => back(i)} aria-label={`Take back ${label(ex.items![i])}`}
              className={`tj-chip${locked && ex.a ? (ex.a[i] === bin ? ' is-right' : ' is-wrong') : ''}`}><Face box={ex.items![i]} /></button>)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- build */
function Build({ ex, value, set, locked }: Play) {
  const v: number[] = value || []
  const toggle = (i: number) => { if (locked) return; tell('tap'); set(v.includes(i) ? v.filter((x) => x !== i) : [...v, i]) }
  return (
    <>
      <div className="tj-show"><Listen ex={ex.hear!} auto big /></div>
      <div className={`tj-line${ex.join ? '' : ' is-word'}`} dir="rtl" aria-live="polite">
        {ex.join ? v.map((i) => <button key={i} type="button" className="tj-tile" data-no-ripple disabled={locked} onClick={() => toggle(i)}><Face box={ex.tiles![i]} /></button>)
          : <button type="button" className="tj-joined" data-no-ripple disabled={locked || !v.length} onClick={() => toggle(v[v.length - 1])} aria-label="Take back the last letter"><Ar text={v.map((i) => ex.tiles![i].ar).join('')} /></button>}
      </div>
      <div className="tj-tiles" dir="rtl">{ex.tiles!.map((t, i) => <button key={i} type="button" data-no-ripple className={`tj-tile${v.includes(i) ? ' is-used' : ''}`} disabled={locked || v.includes(i)} onClick={() => toggle(i)}><Face box={t} /></button>)}</div>
      {locked && ex.a && !isRight(ex, value) && <div className="tj-reveal"><Ar text={ex.a.map((i: number) => ex.tiles![i].ar).join(ex.join || '')} /></div>}
    </>
  )
}

/* ---------------------------------------------------------------- tap */
function Tap({ ex, value, set, locked }: Play) {
  const v: number[] = value || []
  const groups: number[][] | undefined = ex.a, ok = new Set(groups?.flat()), n = groups?.length ?? ex.count ?? 1
  return (
    <>
      <div className="tj-show"><Listen ex={ex.hear!} big /></div>
      <p className="tj-hint">{n === 1 ? 'One place' : `${n} places`}{locked ? '' : `, ${v.length} tapped`}</p>
      <div className="tj-ayah" dir="rtl">
        {ex.words!.map((w, i) => <button key={i} type="button" data-no-ripple disabled={locked} aria-pressed={v.includes(i)} onClick={() => { tell('tap'); set(v.includes(i) ? v.filter((x) => x !== i) : [...v, i]) }}
          className={`${v.includes(i) ? 'is-on' : ''}${locked && groups ? (ok.has(i) ? ' is-right' : v.includes(i) ? ' is-wrong' : '') : ''}`}><Ar text={w} /></button>)}
      </div>
    </>
  )
}

/* ---------------------------------------------------------------- mouth */
function Place({ ex, value, set, locked, zones }: Play & { zones: Record<string, { title: string }> }) {
  return (
    <div className="tj-place">
      <div className="tj-place-art"><Mouth pins={ex.zones} chosen={value} answer={locked && ex.a != null ? ex.a : null} onPick={(i) => { if (!locked) { tell('tap'); set(i) } }} /><span className="tj-place-letter"><Ar text={ex.show?.ar} /></span></div>
      <div className="tj-options is-long" role="radiogroup" aria-label={ex.q}>
        {ex.zones!.map((z, i) => <button key={z} type="button" role="radio" aria-checked={value === i} disabled={locked} data-no-ripple onClick={() => { tell('tap'); set(i) }}
          className={`tj-opt${value === i ? ' is-on' : ''}${locked && ex.a != null ? (i === ex.a ? ' is-right' : value === i ? ' is-wrong' : ' is-dim') : ''}`}><kbd>{i + 1}</kbd><span>{zones[z]?.title}</span></button>)}
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- trace */
export function Trace({ ex, onDone, locked }: Pick<Play, 'ex' | 'onDone' | 'locked'>) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [msg, setMsg] = useState('Trace over the grey letter')
  const wipe = useRef(() => {})
  const done = useRef(onDone); done.current = onDone
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d', { willReadFrequently: true })!, S = 300, R = 17
    cv.width = cv.height = S * 2; c.scale(2, 2)
    let goal: [number, number][] = [], hit = new Set<number>(), stray = 0, total = 0, last: [number, number] | null = null, over = false, alive = true
    const glyph = document.createElement('canvas'); glyph.width = glyph.height = S
    const g = glyph.getContext('2d', { willReadFrequently: true })!
    const paint = () => { c.clearRect(0, 0, S, S); c.globalAlpha = .2; c.drawImage(glyph, 0, 0, S, S); c.globalAlpha = 1 }
    const begin = () => {
      if (!alive) return
      g.clearRect(0, 0, S, S); g.fillStyle = getComputedStyle(cv).color; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '190px Hafs20, Amiri, serif'
      const m = g.measureText(ex.ar!), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight
      const fit = Math.min(1.5, 250 / Math.max(up + dn, l + r))
      g.save(); g.translate(S / 2, S / 2); g.scale(fit, fit); g.fillText(ex.ar!, (l - r) / 2, (up - dn) / 2); g.restore()
      const px = g.getImageData(0, 0, S, S).data
      goal = []
      for (let y = 3; y < S; y += 6) for (let x = 3; x < S; x += 6) if (px[(y * S + x) * 4 + 3] > 100) goal.push([x, y])
      hit = new Set(); stray = total = 0; paint()
    }
    wipe.current = () => { begin(); setMsg('Trace over the grey letter') }
    void document.fonts.load('190px Hafs20', ex.ar).then(begin, begin)
    const at = (e: PointerEvent): [number, number] => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * S, (e.clientY - b.top) / b.height * S] }
    const mark = (p: [number, number], q: [number, number]) => {
      c.strokeStyle = getComputedStyle(cv).getPropertyValue('--ink-stroke') || '#c9962f'; c.lineWidth = 21; c.lineCap = 'round'
      c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke()
      const steps = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6))
      for (let i = 1; i <= steps; i++) {
        const x = p[0] + (q[0] - p[0]) * i / steps, y = p[1] + (q[1] - p[1]) * i / steps
        let near = false
        goal.forEach(([a, b], k) => { if (Math.abs(a - x) < R && Math.abs(b - y) < R) { near = true; hit.add(k) } })
        total++; if (!near) stray++
      }
    }
    const down = (e: PointerEvent) => { if (over) return; cv.setPointerCapture(e.pointerId); last = at(e); mark(last, [last[0] + .1, last[1]]) }
    const move = (e: PointerEvent) => { if (!last || over) return; const p = at(e); mark(last, p); last = p }
    const up = () => {
      if (!last || over) return
      last = null
      const full = goal.length ? hit.size / goal.length : 0
      if (stray / total > .45 && total > 20) { setMsg('Stay on the letter. Clear it and try again.'); return }
      if (full > .86) { over = true; setMsg('Well written'); tell('right'); if (!prefersReducedMotion()) gsap.fromTo(cv, { scale: 1 }, { scale: 1.07, duration: .18, yoyo: true, repeat: 1 }); done.current() } else setMsg(`${Math.round(full * 100)}% covered. Keep going.`)
    }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
    return () => { alive = false; cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up) }
  }, [ex])
  return <div className="tj-trace"><canvas ref={ref} aria-label={`Trace ${ex.q?.replace('Write ', '')} with your finger or mouse`} /><p className="tj-hint" role="status">{msg}</p>{!locked && <button type="button" className="tj-text" onClick={() => wipe.current()}>Clear</button>}</div>
}

/* ---------------------------------------------------------------- hold */
const BEAT = 620
function Hold({ ex, onDone, locked }: Play) {
  const [n, setN] = useState(0), [msg, setMsg] = useState('Press and hold. Let go on the last count.')
  const from = useRef(0), timer = useRef(0), ring = useRef<SVGCircleElement>(null), want = ex.counts!
  const stop = () => { clearInterval(timer.current); gsap.killTweensOf(ring.current) }
  useEffect(() => stop, [])
  const down = () => {
    if (locked || from.current) return
    hush(); from.current = performance.now(); setN(1); tell('count'); setMsg('Say it and hold…')
    gsap.fromTo(ring.current, { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: want * BEAT / 1000, ease: 'none' })
    timer.current = window.setInterval(() => setN((x) => { tell('count'); return x + 1 }), BEAT)
  }
  const up = () => {
    if (!from.current) return
    const held = (performance.now() - from.current) / BEAT
    from.current = 0; stop()
    if (Math.abs(held - want) <= .75) { setMsg(`${want} counts. Just right.`); tell('right'); onDone() } else { setMsg(held < want ? `That was about ${Math.max(1, Math.round(held))}. Hold it longer.` : `That was about ${Math.round(held)}. Let go sooner.`); tell('wrong'); setN(0); gsap.set(ring.current, { strokeDashoffset: 100 }) }
  }
  return (
    <div className="tj-hold">
      <div className="tj-word"><Ar ex={ex.ex} /></div><Listen ex={ex.ex!} auto />
      <div className="tj-beats" aria-hidden="true">{Array.from({ length: want }, (_, i) => <i key={i} className={i < n ? 'is-on' : ''} />)}</div>
      <button type="button" data-no-ripple className="tj-press" disabled={locked} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down() }} onPointerUp={up} onPointerCancel={up}
        onKeyDown={(e) => { if (e.key === ' ') { e.preventDefault(); if (!e.repeat) down() } }} onKeyUp={(e) => { if (e.key === ' ') up() }} onContextMenu={(e) => e.preventDefault()}>
        <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" /><circle ref={ring} cx="60" cy="60" r="54" pathLength={100} strokeDasharray="100" strokeDashoffset="100" /></svg><b>{n || 'Hold'}</b>
      </button>
      <p className="tj-hint" role="status">{msg}</p>
    </div>
  )
}

/* ---------------------------------------------------------------- say */
function Say({ ex, onDone }: Play) {
  const [state, setState] = useState<'idle' | 'on' | 'have' | 'no'>('idle')
  const rec = useRef<MediaRecorder | null>(null), url = useRef(''), bars = useRef<HTMLDivElement>(null), tidy = useRef(() => {})
  useEffect(() => () => { tidy.current(); if (url.current) URL.revokeObjectURL(url.current) }, [])
  const start = async () => {
    hush()
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(mic), bits: Blob[] = [], ac = new AudioContext(), an = ac.createAnalyser()
      an.fftSize = 64; ac.createMediaStreamSource(mic).connect(an)
      const d = new Uint8Array(an.frequencyBinCount); let raf = 0
      const draw = () => { an.getByteFrequencyData(d); [...(bars.current?.children || [])].forEach((b, i) => { (b as HTMLElement).style.transform = `scaleY(${.12 + d[i * 2 + 1] / 255})` }); raf = requestAnimationFrame(draw) }
      draw()
      const limit = window.setTimeout(() => r.state === 'recording' && r.stop(), 15000)
      tidy.current = () => { clearTimeout(limit); cancelAnimationFrame(raf); mic.getTracks().forEach((t) => t.stop()); void ac.close().catch(() => {}); tidy.current = () => {} }
      r.ondataavailable = (e) => bits.push(e.data)
      r.onstop = () => { tidy.current(); if (url.current) URL.revokeObjectURL(url.current); url.current = URL.createObjectURL(new Blob(bits, { type: r.mimeType })); setState('have'); onDone() }
      rec.current = r; r.start(); setState('on')
    } catch { setState('no'); onDone() }
  }
  const mine = () => { hush(); void new Audio(url.current).play() }
  return (
    <div className="tj-say">
      <div className="tj-word"><Ar ex={ex.ex} /></div>
      <Listen ex={ex.ex!} auto big />
      <div className="tj-bars" ref={bars} data-on={state === 'on'} aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
      <div className="tj-row">
        {state === 'on' ? <button type="button" className="tj-btn is-red" onClick={() => rec.current?.stop()}><Icon name="stop" size={18} /> Stop</button>
          : <button type="button" className="tj-btn is-plain" onClick={() => void start()}><Icon name="mic" size={18} /> {state === 'have' ? 'Record again' : 'Record yourself'}</button>}
        {state === 'have' && <button type="button" className="tj-btn is-plain" onClick={mine}><Icon name="play" size={18} /> Hear yourself</button>}
      </div>
      <p className="tj-hint">{state === 'no' ? 'The microphone is not available. Say it out loud, then continue.' : state === 'have' ? 'Compare the two. Is the length the same? Is the letter as clear?' : 'Your recording stays on this device. Nothing is sent.'}</p>
    </div>
  )
}

const KINDS: Record<string, (p: any) => ReactNode> = { pick: Choose, match: Match, sort: Sort, build: Build, tap: Tap, mouth: Place, trace: Trace, hold: Hold, say: Say }
export function Exercise_({ zones, ...p }: Play & { zones: Record<string, { title: string }> }) {
  const K = KINDS[p.ex.k] as any
  return p.ex.k === 'teach' ? <Teach ex={p.ex} /> : <><h2 className="tj-q" dir="auto">{p.ex.q}</h2><K {...p} zones={zones} /></>
}

export function ready(ex: Exercise, v: any): boolean {
  if (ex.k === 'sort') return Array.isArray(v) && v.every((x) => x != null)
  if (ex.k === 'build' || ex.k === 'tap') return Array.isArray(v) && v.length > 0
  return v != null
}
export function isRight(ex: Exercise, v: any): boolean {
  if (ex.k === 'tap') { const ok = new Set(ex.a.flat()); return v.every((x: number) => ok.has(x)) && ex.a.every((g: number[]) => g.some((x) => v.includes(x))) }
  if (ex.k === 'build') return v.map((i: number) => ex.tiles![i].ar).join('|') === ex.a.map((i: number) => ex.tiles![i].ar).join('|')
  return JSON.stringify(v) === JSON.stringify(ex.a)
}
export function pickByNumber(ex: Exercise, v: any, n: number, set: (v: any) => void) {
  if ((ex.k === 'pick' && n < ex.options!.length) || (ex.k === 'mouth' && n < ex.zones!.length)) { set(n); tell('tap') }
  if (ex.k === 'sort' && n < ex.bins!.length) { const a = v || ex.items!.map(() => null), i = a.findIndex((x: any) => x == null); if (i >= 0) { set(a.map((x: any, j: number) => j === i ? n : x)); tell('tap') } }
}
