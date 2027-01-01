import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { useAuth } from '../../../lib/auth'
import { useCachedData } from '../../../lib/cache'
import { prefersReducedMotion } from '../../../lib/config'
import { apiTajweed, certificateState, clearedUnits, COLOURS, isOpen, localDone, nextKey, Section, Unit } from '../../../lib/tajweed'
import { useAuthModal } from '../../../components/SignInModal'
import Icon from '../Icon'
import { TopLearners } from './Board'
import Stage, { Rosette } from './Stage'
import './tajweed.css'

const STEP = 128
const sway = (i: number) => Math.round(Math.sin(i * 1.05) * 78)

/** The whole course as one thread, with a rosette for every lesson. */
export default function TajweedHome() {
  const { user } = useAuth()
  const modal = useAuthModal()
  const go = useNavigate()
  const outline = useCachedData('tajweed-outline', apiTajweed.outline, { freshMs: 3600e3 })
  const me = useCachedData(`tajweed-me-${user?.id ?? 'guest'}`, () => user ? apiTajweed.me() : Promise.resolve(null), { freshMs: 0 })
  const sections = outline.data?.sections
  const done = useMemo(() => user ? me.data?.done || {} : localDone(), [user, me.data])
  const cleared = useMemo(() => sections ? clearedUnits(sections, done) : new Set<string>(), [sections, done])
  const next = useMemo(() => sections ? nextKey(sections, done) : null, [sections, done])
  const unit = next?.split('/')[0]
  const current = sections?.find((s) => s.units.some((u) => u.slug === unit))
  const nextTitle = sections?.flatMap((s) => s.units).find((u) => u.slug === unit)
  const units = sections?.reduce((n, s) => n + s.units.length, 0) || 0
  const lessonsDone = Object.keys(done).filter((k) => !k.endsWith('/jump')).length
  const [openOnes, setOpenOnes] = useState<Record<string, boolean>>({})
  const hero = useRef<HTMLElement>(null)
  const waiting = !outline.data || (Boolean(user) && !me.data && me.loading)

  useEffect(() => { document.title = 'Tajweed course | NAMETS' }, [])
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const c = gsap.context(() => { gsap.from('.tj-hero-copy > *', { y: 24, opacity: 0, stagger: .08, duration: .6, ease: 'power3.out' }) }, hero)
    return () => c.revert()
  }, [])

  if (outline.error && !outline.data) return <div className="tj tj-home"><div className="tj-empty"><p>The course did not load. Check your connection.</p><button type="button" className="tj-btn" onClick={() => location.reload()}>Try again</button></div></div>

  const begun = lessonsDone > 0
  return (
    <div className="tj tj-home">
      <section className="tj-hero" ref={hero}>
        <div className="tj-hero-copy">
          <h2>Read the Qur’an the way it was taught</h2>
          <p>Start with the first letter and finish with a certificate. Every word you hear is Shaykh al-Husary’s teaching recitation.</p>
          <div className="tj-row">
            {next ? <button type="button" className="tj-btn is-gold" disabled={waiting} onClick={() => go(`/islam/tajweed/lesson/${next}`)}>{begun ? 'Continue' : 'Start with Alif'}</button>
              : sections && <button type="button" className="tj-btn is-gold" onClick={() => go('/islam/tajweed/exam')}>Take the exam</button>}
            {!begun && <Link className="tj-hero-first" to="/islam/letters">New to Arabic? Learn the letters first</Link>}
            {begun && nextTitle && <span className="tj-hero-next">Next: {nextTitle.title}</span>}
          </div>
        </div>
        <Stage kind="rosette" lit={1} />
      </section>

      <div className="tj-cols">
        <div className="tj-path">
          {!sections && <div className="tj-wait" role="status"><span className="tj-spin" />Loading the path…</div>}
          {sections?.map((s, i) => {
            const all = s.units.every((u) => cleared.has(u.slug)), isNow = s === current, open = openOnes[s.slug] ?? isNow
            return (
              <section key={s.slug} id={`tj-${s.slug}`} className={`tj-section c-${COLOURS[i % COLOURS.length]}${open ? ' is-open' : ''}`}>
                <header className="tj-panel">
                  <Rosette stars={all ? 3 : isNow ? 1 : 0} test size={64} />
                  <div><h3>{s.title}</h3><p>{s.about}</p>
                    <small>{all ? 'Finished' : `${s.units.filter((u) => cleared.has(u.slug)).length} of ${s.units.length} units finished`}</small></div>
                  <span className="tj-panel-ar" lang="ar" dir="rtl">{s.arabic}</span>
                  <div className="tj-panel-row">
                    <button type="button" aria-expanded={open} onClick={() => setOpenOnes((o) => ({ ...o, [s.slug]: !open }))}>{open ? 'Hide lessons' : 'Show lessons'}</button>
                    {!all && <Link to={`/islam/tajweed/lesson/${s.slug}/jump`}>I know this, test me</Link>}
                  </div>
                </header>
                {open && s.units.map((u) => <UnitPath key={u.slug} unit={u} sections={sections} done={done} next={next} cleared={cleared.has(u.slug)} />)}
              </section>
            )
          })}
          {sections && (
            <section className="tj-final">
              <Rosette stars={me.data?.exam.passed ? 3 : 0} test size={110} />
              <h3>Exam and certificate</h3>
              <p>{outline.data!.exam.questions} questions from the whole course. Get {outline.data!.exam.pass}% and your certificate goes to the Wakeel and the Secretary General to sign.</p>
              {me.data?.certificate ? <p><b>{me.data.certificate.number}</b><br />{certificateState(me.data.certificate.status)}. <Link to="/islam/studyhub#certificates">Open certificates</Link></p>
                : !user ? <button type="button" className="tj-btn" onClick={() => modal.openSignIn()}>Sign in to take it</button>
                  : me.data?.exam.open ? <button type="button" className="tj-btn is-gold" onClick={() => go('/islam/tajweed/exam')}>Take the exam</button>
                    : <p className="tj-hint">It opens when every unit test is passed. {units - cleared.size} to go.</p>}
              {me.data?.exam.best != null && !me.data.exam.passed && <p className="tj-hint">Your best so far is {me.data.exam.best}%.</p>}
            </section>
          )}
        </div>

        <aside className="tj-side">
          <div className="tj-me">
            <span><Icon name="flame" size={22} /><b>{me.data?.streak ?? 0}</b><small>day streak</small></span>
            <span><Icon name="sparkle" size={22} /><b>{me.data?.week_xp ?? 0}</b><small>XP this week</small></span>
            <span><Icon name="check" size={22} /><b>{lessonsDone}</b><small>of {outline.data?.lessons ?? '…'} lessons</small></span>
          </div>
          {user && me.data && !me.data.today && me.data.streak > 0 && <p className="tj-note">Do one lesson today to keep your streak.</p>}
          {!user && <div className="tj-note"><p>You can learn without an account. Sign in to save your place, earn XP and get the certificate.</p><button type="button" className="tj-btn is-plain" onClick={() => modal.openSignIn()}>Sign in</button></div>}
          {Boolean(me.data?.mistakes) && <Link className="tj-note is-link" to="/islam/tajweed/review"><b>{me.data!.mistakes} {me.data!.mistakes === 1 ? 'mistake' : 'mistakes'} to put right</b><span>Short practice, made from what you got wrong.</span></Link>}
          <TopLearners />
          <p className="tj-fine">This course teaches the rules in the reading of Hafs from ʿAsim. A teacher still needs to hear you recite. Word timings are from Quran.com and rule checks use the quran-tajweed project (CC BY 4.0).</p>
        </aside>
      </div>
    </div>
  )
}

function UnitPath({ unit, sections, done, next, cleared }: { unit: Unit; sections: Section[]; done: Record<string, number>; next: string | null; cleared: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const pts = unit.lessons.map((_, i) => [150 + sway(i), 46 + i * STEP])
  const line = (n: number) => pts.slice(0, n).reduce((d, [x, y], i) => i ? `${d}C${pts[i - 1][0]} ${pts[i - 1][1] + STEP / 2} ${x} ${y - STEP / 2} ${x} ${y}` : `M${x} ${y}`, '')
  const reached = cleared ? pts.length : Math.max(0, unit.lessons.findIndex((l) => !(l.key in done))) + (isOpen(sections, done, unit.lessons[0].key) ? 1 : 0)
  useLayoutEffect(() => {
    if (prefersReducedMotion() || !root.current) return
    const c = gsap.context(() => {}, root), el = root.current
    const eye = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      eye.disconnect()
      c.add(() => {
        gsap.from('.tj-node', { scale: .3, opacity: 0, stagger: .07, duration: .5, ease: 'back.out(1.9)', clearProps: 'transform,opacity' })
        const g = el.querySelector<SVGPathElement>('.tj-thread-on')
        if (g) { const n = g.getTotalLength(); gsap.fromTo(g, { strokeDasharray: n, strokeDashoffset: n }, { strokeDashoffset: 0, duration: .5 + reached * .12, ease: 'power2.inOut', onComplete: () => { g.style.strokeDasharray = '' } }) }
      })
    }, { rootMargin: '-40px' })
    eye.observe(el)
    return () => { eye.disconnect(); c.revert() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="tj-unit" ref={root}>
      <div className="tj-unit-head"><h4>{unit.title}</h4><p>{unit.goal}</p></div>
      <ol className="tj-nodes" style={{ height: pts.length * STEP }}>
        <svg viewBox={`0 0 300 ${pts.length * STEP}`} aria-hidden="true"><path className="tj-thread" d={line(pts.length)} />{reached > 1 && <path className="tj-thread-on" d={line(reached)} />}</svg>
        {unit.lessons.map((l, i) => {
          const stars = done[l.key] || 0, now = l.key === next, open = isOpen(sections, done, l.key)
          const inner = <><Rosette stars={stars} test={l.test} size={l.test ? 88 : 74} /><span className="tj-node-in" aria-hidden="true">{stars ? <Icon name="check" size={18} /> : l.test ? <Icon name="star" size={18} /> : open ? i + 1 : <Icon name="lock" size={15} />}</span></>
          return (
            <li key={l.key} className={`tj-node${now ? ' is-now' : ''}${open ? '' : ' is-shut'}${stars ? ' is-done' : ''}`} style={{ left: `calc(50% + ${sway(i)}px)`, top: pts[i][1] }}>
              {open ? <Link to={`/islam/tajweed/lesson/${l.key}${stars ? `?again=${1 + Math.floor(Math.random() * 18)}` : ''}`} aria-label={`${l.title}${stars ? `, done with ${stars} of 3 rings` : now ? ', next lesson' : ''}`}>{inner}</Link> : <span aria-label={`${l.title}, locked`}>{inner}</span>}
              <small>{l.title}</small>
              {now && <b className="tj-go">Start</b>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
