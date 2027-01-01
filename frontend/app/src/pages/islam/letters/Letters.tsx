import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { useCachedData } from '../../../lib/cache'
import { prefersReducedMotion } from '../../../lib/config'
import { Alphabet, apiTajweed, Example, Letter } from '../../../lib/tajweed'
import Icon from '../Icon'
import Mouth from '../tajweed/Mouth'
import { Ar, Listen, Sound, Trace, voiced } from '../tajweed/parts'
import { hush, sayLetter, tell } from '../tajweed/sound'
import '../tajweed/tajweed.css'
import './letters.css'

/* ---------------------------------------------------------------- what the page says */
const ALIKE: { title: string; letters: string; tell: string }[] = [
  { title: 'The boats', letters: 'بتثني', tell: 'One dot below is baa. Two above is taa, three above is thaa. At the start or in the middle, noon has one dot above and yaa has two below.' },
  { title: 'The bowls', letters: 'جحخ', tell: 'A dot inside is jeem. No dot is ḥaa. A dot above is khaa.' },
  { title: 'The corners', letters: 'دذ', tell: 'No dot is daal, one dot is dhaal. Both sit on the line.' },
  { title: 'The curves', letters: 'رزو', tell: 'Raa and zaay slide below the line, and only zaay has a dot. Waaw has a round head.' },
  { title: 'The teeth', letters: 'سش', tell: 'Seen is bare. Sheen carries three dots.' },
  { title: 'The loops', letters: 'صضطظ', tell: 'Ṣaad and ḍaad end in a tail. Ṭaa and ẓaa carry a tall stick.' },
  { title: 'The open mouths', letters: 'عغ', tell: 'ʿAyn is bare, ghayn has one dot. In the middle of a word both close into a small knot.' },
  { title: 'The round heads', letters: 'فق', tell: 'Faa has one dot and a flat boat. Qaaf has two dots and a deep bowl.' },
]
const TWINS: { a: string; b: string; tell: string }[] = [
  { a: 'ت', b: 'ط', tell: 'Taa is thin. Ṭaa is thick, because the back of the tongue rises.' },
  { a: 'س', b: 'ص', tell: 'The same place and the same whistle, but ṣaad fills the mouth.' },
  { a: 'د', b: 'ض', tell: 'Daal is the tip of the tongue. Ḍaad is the side of it, pressed on the back teeth.' },
  { a: 'ذ', b: 'ظ', tell: 'Both show the tongue between the teeth. Ẓaa is the heavy one.' },
  { a: 'ث', b: 'س', tell: 'Thaa shows the tongue. Seen hides it and whistles.' },
  { a: 'ذ', b: 'ز', tell: 'Dhaal shows the tongue. Zaay hides it and buzzes.' },
  { a: 'ه', b: 'ح', tell: 'Haa is a soft breath from deep down. Ḥaa is a strong, clean breath from the middle of the throat.' },
  { a: 'ء', b: 'ع', tell: 'Hamzah is a sudden catch. ʿAyn is a squeeze that flows.' },
  { a: 'ك', b: 'ق', tell: 'Kaaf is light, with a little breath. Qaaf is deeper and heavier.' },
  { a: 'ح', b: 'خ', tell: 'Ḥaa is smooth. Khaa scrapes.' },
  { a: 'خ', b: 'غ', tell: 'The same place. Ghayn has the voice on, khaa is only breath.' },
]
const AREAS: { title: string; zones: string[]; text: string }[] = [
  { title: 'The open space', zones: ['open'], text: 'The three long vowels come from here. Nothing touches anything.' },
  { title: 'The throat', zones: ['throat-deep', 'throat-mid', 'throat-near'], text: 'Six letters, two from each part, from the deepest to the one nearest the mouth.' },
  { title: 'The tongue', zones: ['tongue-back', 'tongue-back-2', 'tongue-mid', 'side-back', 'side-front', 'tip-gum', 'tip-gum-top', 'tip-root', 'tip-close', 'tip-edge'], text: 'Eighteen letters from ten places, starting at the very back and moving to the tip.' },
  { title: 'The lips', zones: ['lip-teeth', 'lips'], text: 'Four letters: one with the teeth, and three with both lips.' },
  { title: 'The nose', zones: ['nose'], text: 'No letter lives here alone. It is the hum inside noon and meem.' },
]
const SPECIAL: { ar: string; name: string; text: string }[] = [
  { ar: 'ة', name: 'Round taa', text: 'Taa marbūṭah. It comes only at the end of a word. Read on and it is “t”; stop and it becomes a soft “h”.' },
  { ar: 'ى', name: 'Alif that looks like yaa', text: 'Alif maqṣūrah. A yaa shape without dots at the end of a word, read as a long “aa”. In many printed copies of the Qur’an a final yaa has no dots either, so let the vowel tell you.' },
  { ar: 'أ', name: 'Hamzah on alif', text: 'Alif is only the seat here. Above it the vowel is “a” or “u”.' },
  { ar: 'إ', name: 'Hamzah under alif', text: 'The same hamzah with “i”.' },
  { ar: 'ؤ', name: 'Hamzah on waaw', text: 'Read the hamzah. The waaw is silent, a seat and nothing more.' },
  { ar: 'ئ', name: 'Hamzah on yaa', text: 'The seat is a yaa without dots, and it is silent too.' },
  { ar: 'آ', name: 'Alif with a wave', text: 'In everyday Arabic this is a hamzah and a long “aa” together. In the Qur’an the wave is the sign to stretch longer.' },
  { ar: 'ٱ', name: 'Joining hamzah', text: 'Hamzat al-waṣl. Say it when you start with the word, and skip it when you come from the word before.' },
  { ar: 'لا', name: 'Laam and alif', text: 'When alif follows laam the two are always written as one shape.' },
  { ar: 'ـٰ', name: 'Small alif', text: 'A tiny alif above a letter. Read it as a full long “aa”.' },
]
const PLACE = { s: 'At the start', m: 'In the middle', e: 'At the end' } as const
const MARK_NAME = { a: 'Fatḥah', i: 'Kasrah', u: 'Ḍammah', o: 'Sukoon', d: 'Shaddah' } as const
const SUKOON = 'ۡ', SHADDA = 'ّ'
const MARKS: { key: 'a' | 'i' | 'u' | 'o' | 'd'; name: string; mark: string; text: string }[] = [
  { key: 'a', name: 'Fatḥah', mark: 'َ', text: 'A small stroke above. Open the mouth: a short “a”.' },
  { key: 'i', name: 'Kasrah', mark: 'ِ', text: 'A small stroke below. Lower the jaw and smile a little: a short “i”.' },
  { key: 'u', name: 'Ḍammah', mark: 'ُ', text: 'A tiny waaw above. Round the lips: a short “u”.' },
  { key: 'o', name: 'Sukoon', mark: SUKOON, text: 'The letter rests. No vowel at all, so it closes the syllable before it.' },
  { key: 'd', name: 'Shaddah', mark: SHADDA, text: 'The letter is doubled: once resting, then once with its vowel. Lean on it.' },
]
const TEN = ['صفر', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة']
const TEN_EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const INDEX = [['start', 'How Arabic is written'], ['each', 'Every letter'], ['marks', 'Vowels and marks'], ['alike', 'Look alike, sound alike'], ['mouth', 'Where letters are made'], ['families', 'Families of letters'], ['special', 'Special shapes'], ['numbers', 'Numbers'], ['practise', 'Practise']]

const KEY = 'namets.letters'
const recall = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }

/* ---------------------------------------------------------------- pieces */
/** True once the element has been near the screen. */
function useNear<T extends Element>(margin = '500px') {
  const ref = useRef<T>(null), [near, setNear] = useState(false)
  useEffect(() => {
    if (!ref.current || near) return
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setNear(true); o.disconnect() } }, { rootMargin: margin })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [near, margin])
  return [ref, near] as const
}

function Word({ ex, note }: { ex: Example; note?: string }) {
  return <li><Listen ex={ex} /><Ar ex={ex} />{note && <small>{note}</small>}</li>
}

/** The wooden slate children write their first letters on, with every letter on it. */
function Slate({ data, known, lit, onPick, onAll, playing }: { data: Alphabet; known: string[]; lit: string; onPick: (c: string) => void; onAll: () => void; playing: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const c = gsap.context(() => {
      // Written one after another, from the right, as a teacher would.
      gsap.fromTo('.lt-slate button .tj-ar', { clipPath: 'inset(-20% -10% -20% 110%)' }, { clipPath: 'inset(-20% -10% -20% -10%)', duration: .5, stagger: .045, ease: 'power1.inOut', clearProps: 'clipPath' })
    }, root)
    return () => c.revert()
  }, [])
  return (
    <div className="lt-slate" ref={root}>
      <div className="lt-board" dir="rtl">
        {data.letters.map((l) => (
          <button key={l.t} type="button" data-no-ripple className={`${lit === l.t ? 'is-lit' : ''}${known.includes(l.t) ? ' is-known' : ''}`} onClick={() => onPick(l.t)} aria-label={`Hear ${l.name}`}><Ar text={l.t} /><small dir="ltr">{l.name}</small></button>
        ))}
      </div>
      <button type="button" className="lt-all" onClick={onAll}><Icon name={playing ? 'pause' : 'play'} size={18} />{playing ? 'Stop' : 'Hear them all'}</button>
    </div>
  )
}

/** Watch letters take hands: separate on the left of the slider, joined on the right. */
function Joining({ words }: { words: { letters: string[]; ex: Example }[] }) {
  const [n, setN] = useState(0), [on, setOn] = useState(false), w = words[n]
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (prefersReducedMotion() || !box.current) return
    const t = gsap.fromTo(box.current.children, { opacity: 0, x: on ? 0 : (i: number) => (i - 1) * 16, scale: on ? .8 : 1 }, { opacity: 1, x: 0, scale: 1, duration: .45, stagger: on ? 0 : .07, ease: on ? 'back.out(1.8)' : 'power2.out' })
    return () => { t.revert() }
  }, [on, n])
  return (
    <div className="lt-join">
      <div className="lt-join-show" dir="rtl" ref={box}>{on ? <Ar ex={w.ex} mark={false} /> : w.letters.map((c, i) => <Ar key={i} text={c} />)}</div>
      <div className="tj-row">
        <button type="button" className="tj-btn" onClick={() => { setOn(!on); tell('tap') }}>{on ? 'Take it apart' : 'Join the letters'}</button>
        {on && <Listen ex={w.ex} auto />}
        <button type="button" className="tj-text" onClick={() => { setOn(false); setN((n + 1) % words.length) }}>Another word</button>
      </div>
    </div>
  )
}

function LetterPage({ l, all, known, onKnow, onSeen, traits }: { l: Letter; all: Record<string, Letter>; known: boolean; onKnow: () => void; onSeen: () => void; traits: Alphabet['traits'] }) {
  const [ref, near] = useNear<HTMLElement>('900px')
  const [trace, setTrace] = useState(false), [wrote, setWrote] = useState(false)
  const seen = useRef(onSeen); seen.current = onSeen
  useEffect(() => {
    if (!ref.current) return
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) seen.current() }, { rootMargin: '-30% 0px -60% 0px' })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [ref])
  const exercise = useMemo(() => ({ k: 'trace' as const, ar: l.t, q: `Write ${l.name}` }), [l])
  const alif = l.t === 'ا'
  return (
    <article className={`lt-letter${near ? '' : ' is-far'}`} id={`letter-${l.code}`} ref={ref} aria-labelledby={`name-${l.code}`}>
      {near && <>
        <div className="lt-face">
          <div className="lt-glyph"><Ar text={l.t} /></div>
          <Sound c={l.t} name={l.name} big />
          <h3 id={`name-${l.code}`}>{l.name} <span lang="ar" dir="rtl">{l.ar}</span></h3>
          <p className="lt-write">{alif ? 'Long “aa”' : <>Written “{l.latin}” in English letters</>}</p>
          <ul className="lt-traits">{l.traits.map((t) => <li key={t}>{traits[t].title}</li>)}</ul>
        </div>

        <div className="lt-body">
          <section>
            <h4>How to say it</h4>
            <p>{l.how}</p>
            {!alif && <div className="lt-three">{(['a', 'i', 'u'] as const).map((v) => <span key={v}><Sound c={l.t} kind={v} name={`${l.name} with ${MARK_NAME[v]}`} text={voiced(l.t, v)} /><small>{MARK_NAME[v]}</small></span>)}</div>}
          </section>
          <section className="lt-two">
            <div>
              <h4>Where it is made</h4>
              <Mouth zone={l.zone} label={`Where ${l.name} is made`} />
            </div>
            <div>
              <h4>What it looks like</h4>
              <p>{l.shape}</p>
              <div className="tj-forms" dir="rtl">{l.forms.map((f, i) => <span className="tj-form" key={i}><Ar text={f} /><small dir="ltr">{['Alone', 'Start', 'Middle', 'End'][i]}</small></span>)}</div>
              <p className="tj-hint">{l.joins ? 'It joins the letters on both sides.' : l.t === 'ء' ? 'On its own it never joins. On a seat it follows the seat.' : 'It joins the letter before it, never the one after.'}</p>
            </div>
          </section>
          <section>
            <h4>Find it in the Qur’an</h4>
            <ul className="lt-words">
              {alif ? l.words.map((w) => <Word key={w.r + w.t} ex={w} />) : (Object.keys(PLACE) as (keyof typeof PLACE)[]).map((k) => l.places[k] && <Word key={k} ex={l.places[k]!} note={PLACE[k]} />)}
              {l.marks.o && <Word ex={l.marks.o} note="Resting, with sukoon" />}
              {l.marks.d && <Word ex={l.marks.d} note="Doubled, with shaddah" />}
            </ul>
          </section>
          <section>
            <h4>Do not mix it up with</h4>
            <div className="lt-mixed"><Sound c={l.t} kind={alif ? 'n' : 'a'} name={l.name} text={alif ? l.t : voiced(l.t, 'a')} />{l.mixed.filter((c) => all[c]).map((c) => <Sound key={c} c={c} kind={c === 'ا' ? 'n' : 'a'} name={all[c].name} text={c === 'ا' ? c : voiced(c, 'a')} />)}</div>
            <p className="tj-hint">Tap one after the other and listen for the difference.</p>
          </section>
          {trace && <section><h4>Write it</h4><Trace ex={exercise} locked={wrote} onDone={() => setWrote(true)} /></section>}
          <div className="tj-row">
            {!trace && <button type="button" className="tj-btn is-plain" onClick={() => setTrace(true)}><Icon name="pen" size={18} /> Write it</button>}
            <button type="button" className={`tj-btn${known ? ' is-gold' : ''}`} aria-pressed={known} onClick={() => { onKnow(); if (!known) tell('right') }}>{known && <Icon name="check" size={18} />}{known ? 'I know this one' : 'Mark as known'}</button>
          </div>
        </div>
      </>}
    </article>
  )
}

/* ---------------------------------------------------------------- practise */
interface Question { kind: 'hear' | 'name' | 'shape'; answer: string; options: string[] }
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
function makeRound(all: Letter[], only: string[]): Question[] {
  const from = shuffle(all.filter((l) => l.t !== 'ا' && (only.length < 4 || only.includes(l.t))))
  return Array.from({ length: 10 }, (_, i) => {
    const l = from[i % from.length], near = shuffle(l.mixed.filter((c) => c !== 'ا')), rest = shuffle(all.map((x) => x.t).filter((c) => c !== l.t && c !== 'ا' && !near.includes(c)))
    return { kind: (['hear', 'name', 'hear', 'shape'] as const)[i % 4], answer: l.t, options: shuffle([l.t, ...[...near, ...rest].slice(0, 3)]) }
  })
}
function Practise({ all, known, onLook }: { all: Letter[]; known: string[]; onLook: (id: string) => void }) {
  const by = useMemo(() => Object.fromEntries(all.map((l) => [l.t, l])), [all])
  const [round, setRound] = useState<Question[] | null>(null), [i, setI] = useState(0), [got, setGot] = useState<string | null>(null), [score, setScore] = useState(0), [missed, setMissed] = useState<string[]>([])
  const q = round?.[i], l = q && by[q.answer], box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (q?.kind === 'hear') { const t = setTimeout(() => sayLetter(q.answer, 'a'), 350); return () => clearTimeout(t) } }, [q])
  useLayoutEffect(() => { if (q && !prefersReducedMotion() && box.current) { const t = gsap.from(box.current.querySelectorAll('.tj-opt'), { y: 18, opacity: 0, stagger: .06, duration: .35, ease: 'back.out(1.7)', clearProps: 'all' }); return () => { t.revert() } } }, [q])
  const start = (only: string[] = []) => { setRound(makeRound(all, only)); setI(0); setGot(null); setScore(0); setMissed([]) }
  const pick = (c: string) => {
    if (got || !q) return
    setGot(c)
    if (c === q.answer) { setScore((s) => s + 1); tell('right') } else { setMissed((m) => (m.includes(q.answer) ? m : [...m, q.answer])); tell('wrong') }
  }
  if (!round) return (
    <div className="lt-quiz is-start">
      <h3>Ten quick questions</h3>
      <p>Hear a sound and find the letter, see a letter and name it, or recognise it inside a word. Nothing is saved and nobody is counting.</p>
      <div className="tj-row"><button type="button" className="tj-btn is-gold" onClick={() => start()}>Use all the letters</button>{known.length > 3 && <button type="button" className="tj-btn is-plain" onClick={() => start(known)}>Only the {known.length} I know</button>}</div>
    </div>
  )
  if (!q || !l) return (
    <div className="lt-quiz is-start" role="status">
      <h3>{score} out of 10</h3>
      <p>{missed.length ? 'These are worth another look:' : 'Every one of them right. You are ready for tajweed.'}</p>
      {missed.length > 0 && <div className="lt-mixed">{missed.map((c) => <a key={c} href={`#letter-${by[c].code}`} onClick={(e) => { e.preventDefault(); onLook(`letter-${by[c].code}`) }} className="lt-chip"><Ar text={c} /><span>{by[c].name}</span></a>)}</div>}
      <div className="tj-row"><button type="button" className="tj-btn is-gold" onClick={() => start()}>Play again</button><Link className="tj-btn is-plain" to="/islam/tajweed">Go to tajweed</Link></div>
    </div>
  )
  return (
    <div className="lt-quiz" ref={box}>
      <div className="lt-dots" aria-label={`Question ${i + 1} of 10`}>{round.map((_, k) => <i key={k} className={k < i ? 'is-done' : k === i ? 'is-now' : ''} />)}</div>
      <h3>{q.kind === 'hear' ? 'Which letter do you hear?' : q.kind === 'name' ? 'What is this letter called?' : `Which one is ${l.name} at the start of a word?`}</h3>
      {q.kind === 'hear' && <Sound key={i} c={q.answer} kind="a" name="it again" big />}
      {q.kind === 'name' && <div className="lt-glyph is-small"><Ar text={q.answer} /></div>}
      <div className={`tj-options${q.kind === 'name' ? '' : ' is-letters'}`}>
        {q.options.map((c) => <button key={c} type="button" disabled={!!got} data-no-ripple className={`tj-opt${got ? (c === q.answer ? ' is-right' : c === got ? ' is-wrong' : ' is-dim') : ''}`} onClick={() => pick(c)}>{q.kind === 'name' ? <span>{by[c].name}</span> : <Ar text={q.kind === 'shape' ? by[c].forms[1] : c} />}</button>)}
      </div>
      {got && <div className="lt-why" role="status"><p><b>{got === q.answer ? 'Right.' : `It is ${l.name}.`}</b> {q.kind === 'hear' ? l.how : l.shape}</p><button type="button" className="tj-btn" autoFocus onClick={() => { setGot(null); setI(i + 1) }}>{i === 9 ? 'See the result' : 'Next'}</button></div>}
    </div>
  )
}

/* ---------------------------------------------------------------- the page */
export default function Letters() {
  const { data, error } = useCachedData('arabic-letters', apiTajweed.letters, { freshMs: 24 * 3600e3 })
  const [known, setKnown] = useState(recall), [lit, setLit] = useState(''), [playing, setPlaying] = useState(false), [at, setAt] = useState('')
  const [family, setFamily] = useState('sun'), [wear, setWear] = useState('ب'), [zone, setZone] = useState('lips')
  const run = useRef(0), strip = useRef<HTMLElement>(null)
  const by = useMemo(() => Object.fromEntries((data?.letters || []).map((l) => [l.t, l])) as Record<string, Letter>, [data])

  useEffect(() => { document.title = 'The Arabic letters | NAMETS'; return () => { run.current++; hush() } }, [])
  useEffect(() => {
    const b = strip.current?.querySelector<HTMLElement>('[aria-current]'), s = strip.current
    if (b && s) s.scrollTo({ left: b.offsetLeft - s.clientWidth / 2 + b.offsetWidth / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [at])

  const know = (c: string) => setKnown((k) => { const n = k.includes(c) ? k.filter((x) => x !== c) : [...k, c]; try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* private window */ } return n })
  const say = (c: string) => { run.current++; setPlaying(false); setLit(c); sayLetter(c, 'n', () => setLit((x) => (x === c ? '' : x))) }
  const sayAll = () => {
    const mine = ++run.current
    if (playing) { setPlaying(false); setLit(''); hush(); return }
    setPlaying(true)
    const next = (i: number) => {
      if (mine !== run.current) return
      const l = data!.letters[i]
      if (!l) { setPlaying(false); setLit(''); return }
      setLit(l.t); sayLetter(l.t, 'n', (ok) => { if (!ok && mine === run.current) { setPlaying(false); setLit(''); return } setTimeout(() => next(i + 1), 260) })
    }
    next(0)
  }
  // Letters above fill in as they pass, which moves everything below them. Keep aiming until it holds still.
  const jump = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    let tries = 0, was = NaN
    const aim = () => { el.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'start' }); const y = Math.round(el.getBoundingClientRect().top); if (++tries < 12 && (y !== was || tries < 5)) { was = y; setTimeout(aim, 70) } }
    aim()
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (data && location.hash) { const t = setTimeout(() => jump(location.hash.slice(1)), 120); return () => clearTimeout(t) } }, [data])

  if (!data) return <div className="tj lt">{error ? <div className="tj-empty"><p>The letters did not load. Check your connection.</p><button type="button" className="tj-btn" onClick={() => location.reload()}>Try again</button></div> : <div className="tj-wait" role="status"><span className="tj-spin" />Loading the letters…</div>}</div>

  const firstNew = data.letters.find((l) => !known.includes(l.t)) ?? data.letters[0]
  const joins = [{ letters: ['ب', 'س', 'م'], ex: by['ب'].places.s! }, { letters: ['ن', 'ع', 'ب', 'د'], ex: by['ب'].places.m! }, { letters: ['ب', 'ع', 'د'], ex: by['ب'].words[2] }].filter((w) => w.ex && w.letters.every((c) => w.ex.t.includes(c)))
  const w = by[wear], group = data.traits[family], spot = data.zones[zone]
  const wearing = (m: (typeof MARKS)[number]) => (wear === 'ء' && m.key in { a: 1, i: 1, u: 1 } ? voiced('ء', m.key as 'a') : wear + m.mark)
  return (
    <div className="tj lt">
      <header className="lt-hero">
        <div>
          <h2>Learn the Arabic letters, fully, from nothing</h2>
          <p>Every letter: its name, its sound, where your mouth makes it, how it changes in a word, and where to hear it in the Qur’an. Take your time here, then start tajweed.</p>
          <div className="tj-row"><button type="button" className="tj-btn is-gold" onClick={() => jump(`letter-${firstNew.code}`)}>{known.length ? `Continue with ${firstNew.name}` : 'Start with Alif'}</button><a className="lt-skip" href="#practise" onClick={(e) => { e.preventDefault(); jump('practise') }}>I know them, test me</a></div>
          <p className="lt-count"><b>{known.length}</b> of 29 marked as known<i><em style={{ width: `${known.length / 29 * 100}%` }} /></i></p>
        </div>
        <Slate data={data} known={known} lit={lit} onPick={say} onAll={sayAll} playing={playing} />
      </header>
      <p className="lt-voice"><Icon name="info" size={18} /> Letter names and short sounds are a computer voice. Every word is Shaykh al-Husary’s teaching recitation. For the finest points, sit with a teacher.</p>

      <nav className="lt-index" aria-label="On this page">{INDEX.map(([id, t]) => <a key={id} href={`#${id}`} onClick={(e) => { e.preventDefault(); jump(id) }}>{t}</a>)}</nav>

      <section className="lt-part" id="start">
        <h2>How Arabic is written</h2>
        <div className="lt-facts">
          <div><h3>From right to left</h3><p>Lines begin on the right. So do words, and so does this page’s alphabet: alif is at the top right of the slate.</p></div>
          <div><h3>28 letters, and hamzah</h3><p>Nearly all of them are consonants. Alif, waaw and yaa also stretch a vowel. Hamzah is counted on its own here, because tajweed gives it its own place and sound.</p></div>
          <div><h3>No capitals</h3><p>There is one size of letter. What changes is its shape, depending on where it stands in the word.</p></div>
          <div><h3>Dots matter</h3><p>Many letters share one body, and only the dots tell them apart. One dot too many makes a different word.</p></div>
          <div><h3>Vowels are marks</h3><p>Short vowels are small signs above and below the letters. The Qur’an is printed with all of them, so you never have to guess.</p></div>
          <div><h3>Letters hold hands</h3><p>Most letters join on both sides. Six never join the letter after them: <span className="tj-ar" lang="ar" dir="rtl">ا د ذ ر ز و</span>. They leave a small gap inside the word.</p></div>
        </div>
        {joins.length > 0 && <Joining words={joins} />}
      </section>

      <section className="lt-part" id="each">
        <h2>Every letter</h2>
        <p className="lt-lead">They come in families that share a shape. Learn the body once, then learn the dots.</p>
        <nav className="lt-strip" dir="rtl" ref={strip} aria-label="Jump to a letter">{data.groups.flatMap((g) => g.letters).map((c) => <button key={c} type="button" data-no-ripple aria-current={at === c || undefined} className={known.includes(c) ? 'is-known' : ''} aria-label={by[c].name} onClick={() => jump(`letter-${by[c].code}`)}><Ar text={c} /></button>)}</nav>
        {data.groups.map((g, i) => (
          <div key={g.title} className={`lt-family c-${['lapis', 'verdigris', 'vermilion', 'plum'][i % 4]}`}>
            <header><h3>{g.title}</h3><p>{g.about}</p></header>
            {g.letters.map((c) => <LetterPage key={c} l={by[c]} all={by} traits={data.traits} known={known.includes(c)} onKnow={() => know(c)} onSeen={() => setAt(c)} />)}
          </div>
        ))}
      </section>

      <section className="lt-part" id="marks">
        <h2>Vowels and marks</h2>
        <p className="lt-lead">Choose a letter and see it wear each mark.</p>
        <div className="lt-pick" dir="rtl" role="group" aria-label="Choose a letter">{data.letters.filter((l) => l.t !== 'ا').map((l) => <button key={l.t} type="button" data-no-ripple aria-pressed={wear === l.t} aria-label={l.name} onClick={() => setWear(l.t)}><Ar text={l.t} /></button>)}</div>
        <div className="lt-marks">
          {MARKS.map((m) => (
            <div key={m.key}>
              <div className="lt-glyph is-small"><Ar text={wearing(m)} /></div>
              <h3>{m.name}</h3><p>{m.text}</p>
              {m.key === 'a' || m.key === 'i' || m.key === 'u' ? <Sound c={wear} kind={m.key} name={`${w.name} with ${m.name}`} /> : null}
              {w.marks[m.key] && <ul className="lt-words"><Word ex={w.marks[m.key]!} /></ul>}
            </div>
          ))}
        </div>
        <div className="lt-facts is-two">
          <div><h3>Long vowels</h3><p>Alif after fatḥah, yaa after kasrah and waaw after ḍammah stretch the sound to two counts: “aa”, “ee”, “oo”. A short vowel is one count. Listen to the difference in these words.</p><ul className="lt-words">{(['a', 'i', 'u'] as const).map((k) => data.long[k][0] && <Word key={k} ex={data.long[k][0]} note={{ a: 'aa', i: 'ee', u: 'oo' }[k]} />)}</ul></div>
          <div><h3>Tanween</h3><p>Two strokes instead of one, only at the end of a word. Read the vowel and then an “n” that is heard but not written: “an”, “in”, “un”.</p><ul className="lt-words">{(['a', 'i', 'u'] as const).map((k) => data.tanween[k][0] && <Word key={k} ex={data.tanween[k][0]} note={{ a: 'an', i: 'in', u: 'un' }[k]} />)}</ul></div>
        </div>
      </section>

      <section className="lt-part" id="alike">
        <h2>Letters that look alike</h2>
        <div className="lt-alike">{ALIKE.map((a) => <div key={a.title}><div className="lt-row" dir="rtl">{[...a.letters].map((c) => <Sound key={c} c={c} name={by[c].name} text={c} />)}</div><h3>{a.title}</h3><p>{a.tell}</p></div>)}</div>
        <h2>Letters that sound alike</h2>
        <p className="lt-lead">To an English ear these pairs are nearly the same. In Arabic they make different words. Tap one, then the other.</p>
        <div className="lt-twins">{TWINS.map((t) => <div key={t.a + t.b}><div className="lt-row" dir="rtl"><Sound c={t.a} kind="a" name={by[t.a].name} text={voiced(t.a, 'a')} /><Sound c={t.b} kind="a" name={by[t.b].name} text={voiced(t.b, 'a')} /></div><p><b>{by[t.a].name} and {by[t.b].name}.</b> {t.tell}</p></div>)}</div>
      </section>

      <section className="lt-part" id="mouth">
        <h2>Where the letters are made</h2>
        <p className="lt-lead">Seventeen places, in five areas. This is the list of Ibn al-Jazarī, the one tajweed is taught from. Choose a place and watch the tongue.</p>
        <div className="lt-map">
          <div className="lt-map-show"><Mouth zone={zone} label={spot.title} /><h3>{spot.title} <span lang="ar" dir="rtl">{spot.arabic}</span></h3><p>{spot.text}</p>{spot.letters.length > 0 && <div className="lt-row" dir="rtl">{spot.letters.map((c) => <Sound key={c} c={c} name={by[c].name} text={c} />)}</div>}</div>
          <div>{AREAS.map((a) => <div key={a.title} className="lt-area"><h3>{a.title}</h3><p>{a.text}</p><div className="lt-zones">{a.zones.map((z) => <button key={z} type="button" aria-pressed={z === zone} onClick={() => setZone(z)}>{data.zones[z].title}{data.zones[z].letters.length > 0 && <Ar text={data.zones[z].letters.join(' ')} />}</button>)}</div></div>)}</div>
        </div>
      </section>

      <section className="lt-part" id="families">
        <h2>Families of letters</h2>
        <p className="lt-lead">Tajweed rules are about groups of letters. Meet the groups now and the rules will feel familiar.</p>
        <div className="lt-zones is-line" role="group" aria-label="Choose a family">{Object.entries(data.traits).map(([k, t]) => <button key={k} type="button" aria-pressed={k === family} onClick={() => setFamily(k)}>{t.title}</button>)}</div>
        <div className="lt-wall" dir="rtl">{data.letters.map((l) => <button key={l.t} type="button" data-no-ripple className={group.letters.includes(l.t) ? 'is-in' : ''} aria-label={`${l.name}${group.letters.includes(l.t) ? ', in this family' : ''}`} onClick={() => say(l.t)}><Ar text={l.t} /></button>)}</div>
        <p className="lt-about" role="status">{{
          heavy: 'The back of the tongue rises and the sound fills the mouth. These seven are always heavy. Raa and the laam of Allah are heavy only sometimes.',
          throat: 'After a resting noon or a tanween, these six are read clearly. It is usually the first rule people learn.',
          echo: 'Qalqalah. When one of these five rests, it bounces a little so that it can be heard.',
          whistle: 'A thin whistle slips between the tongue and the teeth.',
          breath: 'Hold a hand in front of your mouth. You can feel the air with these ten.',
          sun: 'After “al”, the laam goes silent and the next letter is doubled: ash-shams, not al-shams.',
          moon: 'After “al”, the laam is read clearly: al-qamar.',
          alone: 'They join the letter before them and leave a gap after. Hamzah on its own joins nothing.',
        }[family]}</p>
        {(family === 'sun' || family === 'moon') && <ul className="lt-words is-wide">{group.letters.map((c) => by[c].al && <Word key={c} ex={by[c].al!} note={by[c].name} />)}</ul>}
      </section>

      <section className="lt-part" id="special">
        <h2>Special shapes</h2>
        <p className="lt-lead">These are not new letters. They are the same letters in clothes you have not seen yet.</p>
        <div className="lt-special">{SPECIAL.map((s) => <div key={s.name}><Ar text={s.ar} /><div><h3>{s.name}</h3><p>{s.text}</p></div></div>)}</div>
        {data.round.length > 0 && <><h3>Hear the round taa become “h” when he stops</h3><ul className="lt-words is-wide">{data.round.map((e) => <Word key={e.r + e.t} ex={e} />)}</ul></>}
      </section>

      <section className="lt-part" id="numbers">
        <h2>Numbers</h2>
        <p className="lt-lead">You will see these inside the ayah markers. Numbers are the one thing written from left to right: <span className="lt-286" lang="ar">٢٨٦</span> is 286, the last ayah of al-Baqarah.</p>
        <div className="lt-numbers">{TEN.map((t, i) => <div key={t}><b lang="ar">{String.fromCharCode(0x660 + i)}</b><span>{i}</span><small><span lang="ar" dir="rtl">{t}</span> {TEN_EN[i]}</small></div>)}</div>
      </section>

      <section className="lt-part" id="practise"><h2>Practise</h2><Practise all={data.letters} known={known} onLook={jump} /></section>

      <section className="lt-next"><div><h2>Ready for tajweed</h2><p>The course starts with these same letters as short games, then moves to vowels, joining, and the rules of recitation, and ends with a certificate.</p></div><Link className="tj-btn is-gold" to="/islam/tajweed">Open the tajweed course</Link></section>
    </div>
  )
}
