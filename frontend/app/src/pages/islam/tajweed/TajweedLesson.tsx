import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { useAuth } from '../../../lib/auth'
import { prefersReducedMotion } from '../../../lib/config'
import { apiErrorMessage } from '../../../lib/api'
import { apiTajweed, certificateState, ExamResult, Exercise, Finished, localDone, Me, nextKey, Outline, saveLocal } from '../../../lib/tajweed'
import Icon from '../Icon'
import { Ar, Exercise_, GRADED, isRight, pickByNumber, ready } from './parts'
import { hush, quiet, tell } from './sound'
import Stage from './Stage'
import './tajweed.css'

const PRAISE = ['Right', 'Well done', 'That is it', 'Good ear', 'Exactly']
interface Card { ex: Exercise; i: number; again?: boolean }

/** A lesson, a unit test, a section test, the mistakes review or the exam, filling the screen. */
export default function TajweedLesson() {
  const { pathname, search } = useLocation()
  const key = decodeURIComponent(pathname.split('/tajweed/')[1] || '').replace(/^lesson\//, '').replace(/\/$/, '')
  const seed = Math.max(0, Math.min(19, Number(new URLSearchParams(search).get('again') || 0) || 0))
  return createPortal(<Player key={`${key}#${seed}`} lessonKey={key} seed={seed} />, document.body)
}

function Player({ lessonKey, seed }: { lessonKey: string; seed: number }) {
  const { user } = useAuth()
  const go = useNavigate()
  const exam = lessonKey === 'exam', review = lessonKey === 'review', test = /\/(test|jump)$/.test(lessonKey)
  const [outline, setOutline] = useState<Outline | null>(null)
  const [title, setTitle] = useState('')
  const [deck, setDeck] = useState<Card[] | null>(null)
  const [at, setAt] = useState(0)
  const [hearts, setHearts] = useState(5)
  const [max, setMax] = useState(5)
  const [value, setValue] = useState<any>(null)
  const [state, setState] = useState<'ask' | 'right' | 'wrong' | 'free'>('ask')
  const [end, setEnd] = useState<'' | 'hearts' | 'saving' | 'done' | 'failed' | 'exam'>('')
  const [result, setResult] = useState<Finished | null>(null)
  const [marks, setMarks] = useState<ExamResult | null>(null)
  const [error, setError] = useState('')
  const [asking, setAsking] = useState(false)
  const [mute, setMute] = useState(() => quiet.get())
  const ticket = useRef(''), wrong = useRef(new Set<number>()), fixed = useRef<number[]>([]), relaxed = useRef(false), examId = useRef(0), answers = useRef<any[]>([])
  const stage = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    document.body.classList.add('tj-full')
    apiTajweed.outline().then((o) => alive && setOutline(o)).catch(() => {})
    const ok = (t: string, xs: Exercise[], h: number) => { if (!alive) return; setTitle(t); setHearts(h); setMax(h); setDeck(xs.map((ex, i) => ({ ex, i }))) }
    const no = (e: unknown) => alive && setError(apiErrorMessage(e))
    if (exam) apiTajweed.examStart().then((r) => { examId.current = r.id; ok('Tajweed exam', r.questions, 0) }).catch(no)
    else if (review) apiTajweed.review().then((r) => ok(r.title, r.exercises, 0)).catch(no)
    else apiTajweed.lesson(lessonKey, seed).then((r) => ok(r.title, r.exercises, r.hearts)).catch(no)
    return () => { alive = false; document.body.classList.remove('tj-full'); hush() }
  }, [lessonKey, seed, exam, review])
  useEffect(() => {
    if (user && !exam) apiTajweed.start(lessonKey, seed).then((r) => { ticket.current = r.ticket }).catch((e) => { if (e?.status === 403) setError(apiErrorMessage(e)) })
  }, [user, lessonKey, seed, exam])

  const card = deck?.[at], ex = card?.ex
  const graded = Boolean(ex && GRADED.includes(ex.k))

  useLayoutEffect(() => {
    if (!card || !stage.current) return
    stage.current.scrollTop = 0
    if (prefersReducedMotion()) return
    const t = gsap.fromTo(stage.current.firstElementChild, { x: 46, opacity: 0 }, { x: 0, opacity: 1, duration: .38, ease: 'power3.out', clearProps: 'all' })
    return () => { t.kill() }
  }, [card])
  useLayoutEffect(() => { if ((state === 'right' || state === 'wrong') && sheet.current && !prefersReducedMotion()) gsap.fromTo(sheet.current, { y: 40 }, { y: 0, duration: .32, ease: 'back.out(1.6)', clearProps: 'transform' }) }, [state])

  const finish = useCallback(async () => {
    hush(); setEnd('saving')
    try {
      if (exam) { setMarks(await apiTajweed.examSubmit(examId.current, answers.current)); setEnd('exam'); return }
      const miss = [...wrong.current]
      let r: Finished
      if (user && ticket.current) r = await apiTajweed.finish({ ticket: ticket.current, mistakes: miss, fixed: fixed.current })
      else {
        const passed = !test || miss.length < max
        r = { xp: 0, stars: !passed ? 0 : miss.length === 0 ? 3 : miss.length < 3 ? 2 : 1, passed, left: 0, streak: 0 }
        if (passed && !review) saveLocal(lessonKey, r.stars)
      }
      setResult(r); setEnd(r.passed ? 'done' : 'failed'); tell('done')
    } catch (e) { setError(apiErrorMessage(e)); setEnd('') }
  }, [exam, user, test, max, review, lessonKey])

  const next = useCallback(() => {
    if (!deck || !card) return
    hush()
    if (test && hearts <= 0) { void finish(); return }
    if (!test && !review && !exam && hearts <= 0 && state === 'wrong' && !relaxed.current) { setEnd('hearts'); return }
    if (at + 1 >= deck.length) { void finish(); return }
    setValue(null); setState('ask'); setAt(at + 1)
  }, [deck, card, test, hearts, review, exam, state, at, finish])

  const check = useCallback(() => {
    if (!ex || !card) return
    if (ex.k === 'teach') { next(); return }
    if (exam) { answers.current[card.i] = value; next(); return }
    if (!graded) { next(); return }
    if (!ready(ex, value)) return
    const ok = isRight(ex, value)
    tell(ok ? 'right' : 'wrong'); setState(ok ? 'right' : 'wrong')
    if (ok) {
      if (ex.id && !wrong.current.has(card.i)) fixed.current.push(ex.id)
      if (!prefersReducedMotion() && stage.current) gsap.fromTo(stage.current.querySelectorAll('.is-on, .is-right'), { scale: 1 }, { scale: 1.06, duration: .14, yoyo: true, repeat: 1, clearProps: 'scale' })
    } else {
      if (!wrong.current.has(card.i)) { wrong.current.add(card.i); setHearts((h) => Math.max(0, h - 1)) }
      if (!test) setDeck((d) => d && [...d, { ...card, again: true }])
      if (!prefersReducedMotion() && stage.current) gsap.fromTo(stage.current.firstElementChild, { x: 0 }, { keyframes: [{ x: -9 }, { x: 8 }, { x: -5 }, { x: 0 }], duration: .34, clearProps: 'all' })
    }
  }, [ex, card, exam, graded, value, next, test])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (asking || end || !ex) return
      if (e.key === 'Escape') { setAsking(true); return }
      const el = e.target as HTMLElement
      if (e.key === 'Enter') { if (el.closest('.tj-foot, .tj-press, .tj-listen, .tj-row')) return; e.preventDefault(); if (state === 'ask' || state === 'free') { if (!graded || ready(ex, value)) check() } else next() }
      else if (/^[1-4]$/.test(e.key) && state === 'ask') pickByNumber(ex, value, Number(e.key) - 1, setValue)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [asking, end, ex, state, graded, value, check, next])

  const leave = () => go('/islam/tajweed')
  const total = deck?.length || 1
  const pct = end === 'done' || end === 'exam' || end === 'failed' ? 100 : Math.round((at + (state === 'ask' || state === 'free' ? 0 : 1)) / total * 100)

  let body
  if (error) body = <div className="tj-end"><h2>This did not open</h2><p>{error}</p><div className="tj-row"><button type="button" className="tj-btn" onClick={leave}>Back to the path</button></div></div>
  else if (end === 'exam' && marks) body = <ExamEnd marks={marks} outline={outline} leave={leave} />
  else if ((end === 'done' || end === 'failed') && result) body = <Done result={result} outline={outline} lessonKey={lessonKey} review={review} test={test} wrong={wrong.current.size} leave={leave} guest={!user} />
  else if (end === 'hearts') body = (
    <div className="tj-end"><Hearts left={0} max={max} /><h2>No hearts left</h2><p>That happens to everyone. Start the lesson again, or keep practising and finish it with one star.</p>
      <div className="tj-row"><button type="button" className="tj-btn" onClick={() => { relaxed.current = true; setEnd(''); setValue(null); setState('ask'); if (at + 1 < total) setAt(at + 1); else void finish() }}>Keep practising</button>
        <button type="button" className="tj-btn is-plain" onClick={() => go(`/islam/tajweed/lesson/${lessonKey}?again=${(seed + 1) % 20}`)}>Start again</button></div></div>)
  else if (deck && !deck.length) body = <div className="tj-end"><h2>Nothing to put right</h2><p>When you get something wrong in a lesson, it waits for you here.</p><div className="tj-row"><button type="button" className="tj-btn" onClick={leave}>Back to the path</button></div></div>
  else if (!deck || end === 'saving') body = <div className="tj-wait" role="status"><span className="tj-spin" />{end === 'saving' ? 'Saving…' : 'Opening the lesson…'}</div>

  return (
    <div className={`tj tj-player${state === 'right' ? ' is-right' : state === 'wrong' ? ' is-wrong' : ''}`} role="dialog" aria-modal="true" aria-label={title || 'Tajweed lesson'}>
      <header className="tj-top">
        <button type="button" className="tj-x" onClick={() => end || !deck?.length ? leave() : setAsking(true)} aria-label="Leave the lesson"><Icon name="close" size={22} /></button>
        <div className="tj-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress"><i style={{ width: `${pct}%` }} /></div>
        {max > 0 && !exam && !review && <Hearts left={hearts} max={max} />}
        {exam && deck && !end && <span className="tj-count">{at + 1} of {total}</span>}
        <button type="button" className="tj-x" onClick={() => { quiet.set(!mute); setMute(!mute) }} aria-pressed={mute} aria-label={mute ? 'Turn feedback sounds on' : 'Turn feedback sounds off'}><Icon name={mute ? 'mute' : 'volume'} size={20} /></button>
      </header>

      <main className="tj-stagearea" ref={stage}>
        {body || (ex && <div className="tj-card" key={at}>{card!.again && <p className="tj-hint">Once more</p>}
          <Exercise_ ex={ex} value={value} set={setValue} locked={state !== 'ask'} onDone={() => setState('free')} zones={outline?.zones || {}} /></div>)}
      </main>

      {!body && ex && (
        <footer className={`tj-foot is-${state}`} ref={sheet}>
          <div>
            {(state === 'right' || state === 'wrong') && <p aria-live="assertive"><b>{state === 'right' ? PRAISE[at % PRAISE.length] : 'Not quite'}</b>{ex.why && <span dir="auto">{ex.why}</span>}</p>}
            {!graded && ex.k !== 'teach' && state === 'ask' && <button type="button" className="tj-text" onClick={next}>Skip this one</button>}
            <button type="button" className="tj-btn" disabled={state === 'ask' && ex.k !== 'teach' && !(graded && ready(ex, value))} onClick={() => state === 'right' || state === 'wrong' ? next() : check()}>
              {state === 'ask' && graded && !exam ? 'Check' : exam && at + 1 === total ? 'Hand in' : 'Continue'}</button>
          </div>
        </footer>
      )}

      {asking && (
        <div className="tj-ask" role="alertdialog" aria-label="Leave the lesson?"><div>
          <h2>Leave now?</h2><p>{exam ? 'You can come back to this exam within 90 minutes, but your answers so far are not kept.' : 'This lesson will not be saved.'}</p>
          <div className="tj-row"><button type="button" className="tj-btn" autoFocus onClick={() => setAsking(false)}>Stay</button><button type="button" className="tj-btn is-plain" onClick={leave}>Leave</button></div>
        </div></div>
      )}
    </div>
  )
}

function Hearts({ left, max }: { left: number; max: number }) {
  return <span className="tj-hearts" aria-label={`${left} of ${max} hearts left`}>{Array.from({ length: max }, (_, i) =>
    <svg key={i} className={i < left ? 'is-on' : ''} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 21C5 15.5 2.5 12 2.5 8.4A5 5 0 0 1 12 6a5 5 0 0 1 9.5 2.4C21.5 12 19 15.5 12 21Z" /></svg>)}</span>
}

function Done({ result, outline, lessonKey, review, test, wrong, leave, guest }: { result: Finished; outline: Outline | null; lessonKey: string; review: boolean; test: boolean; wrong: number; leave: () => void; guest: boolean }) {
  const box = useRef<HTMLDivElement>(null), go = useNavigate()
  const [lit, setLit] = useState(0), [burst, setBurst] = useState(0), [next, setNext] = useState<string | null>(null)
  useEffect(() => {
    if (!outline) return
    const pick = (done: Record<string, number>) => setNext(nextKey(outline.sections, done))
    if (guest) pick(localDone()); else apiTajweed.me().then((m: Me) => pick(m.done)).catch(() => {})
  }, [outline, guest])
  useEffect(() => {
    if (!result.passed) return
    setLit(result.stars ? result.stars / 3 : 1)
    const t = setTimeout(() => setBurst(1), 700)
    const c = gsap.context(() => {
      if (prefersReducedMotion()) return
      gsap.from('.tj-end h2, .tj-end > p, .tj-score > *, .tj-end .tj-row', { y: 22, opacity: 0, stagger: .09, duration: .5, ease: 'power3.out', delay: .35 })
      const n = box.current?.querySelector('[data-xp]')
      if (n && result.xp) { const o = { v: 0 }; gsap.to(o, { v: result.xp, duration: 1, delay: .9, ease: 'power2.out', onUpdate: () => { n.textContent = `+${Math.round(o.v)}` } }) }
    }, box)
    return () => { clearTimeout(t); c.revert() }
  }, [result])
  if (!result.passed) return (
    <div className="tj-end"><h2>Not this time</h2><p>You made {wrong} mistakes, and this test allows two. They are saved for review. Go over the lessons and try again.</p>
      <div className="tj-row">{!guest && <button type="button" className="tj-btn" onClick={() => go('/islam/tajweed/review')}>Review my mistakes</button>}<button type="button" className="tj-btn is-plain" onClick={leave}>Back to the path</button></div></div>)
  return (
    <div className="tj-end" ref={box}>
      <Stage kind="rosette" lit={lit} burst={burst} />
      <h2>{review ? 'Mistakes put right' : test ? 'Test passed' : result.stars === 3 ? 'A perfect lesson' : 'Lesson complete'}</h2>
      <p>{review ? (result.left ? `${result.left} still waiting for you.` : 'Nothing is left to review.') : wrong ? `${wrong} ${wrong === 1 ? 'mistake' : 'mistakes'}, now put right.` : 'Not one mistake.'}</p>
      <div className="tj-score">
        {!review && <span><b>{result.stars} of 3</b><small>gold rings</small></span>}
        {!guest && <span><b data-xp>+{result.xp}</b><small>XP</small></span>}
        {!guest && <span><b>{result.streak}</b><small>day streak</small></span>}
      </div>
      {guest && <p className="tj-hint">Your place is kept on this device only. Sign in to earn XP, join the leaderboard and get the certificate.</p>}
      <div className="tj-row">
        {next && !review && next !== lessonKey && <button type="button" className="tj-btn" onClick={() => go(`/islam/tajweed/lesson/${next}`)}>Next lesson</button>}
        <button type="button" className={`tj-btn${next && !review ? ' is-plain' : ''}`} onClick={leave}>Back to the path</button>
      </div>
    </div>
  )
}

function ExamEnd({ marks, outline, leave }: { marks: ExamResult; outline: Outline | null; leave: () => void }) {
  const miss = marks.review.filter((r) => !r.right)
  const say = (e: Exercise) => e.k === 'tap' ? e.a.map((g: number[]) => g.map((i) => e.words![i]).join(' ')).join(' · ') : e.k === 'mouth' ? outline?.zones[e.zones![e.a]]?.title : e.options?.[e.a].t
  return (
    <div className="tj-end is-exam">
      {marks.passed && <Stage kind="rosette" lit={1} burst={1} />}
      <h2>{marks.passed ? 'You passed the tajweed exam' : 'Not yet'}</h2>
      <p>{marks.score} of {marks.total} right, {marks.percent}%. {marks.passed ? 'Alhamdulillah.' : 'You need 80%. Look over the answers below and try again.'}</p>
      {marks.certificate && <div className="tj-cert"><Icon name="award" size={26} /><div><b>Certificate {marks.certificate.number}</b><small>{certificateState(marks.certificate.status)}. The Wakeel and the Secretary General sign it, then you can download it.</small></div><Link className="tj-text" to="/islam/studyhub#certificates">Open certificates</Link></div>}
      <div className="tj-row"><button type="button" className="tj-btn" onClick={leave}>Back to the path</button></div>
      {miss.length > 0 && <section className="tj-miss"><h3>Answers to go over</h3><ol>{miss.map((m, i) => <li key={i}><p dir="auto">{m.q}</p>{m.show && <Ar ex={m.show.ex} text={m.show.ar} />}<p className="tj-miss-a" dir="auto">{say(m) ? <span>{say(m)}</span> : <Ar ex={m.options?.[m.a].ex} text={m.options?.[m.a].ar} />}{m.why && <small>{m.why}</small>}</p></li>)}</ol></section>}
    </div>
  )
}
