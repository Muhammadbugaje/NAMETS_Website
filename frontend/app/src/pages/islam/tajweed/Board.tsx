import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { useAuth } from '../../../lib/auth'
import { useCachedData } from '../../../lib/cache'
import { prefersReducedMotion } from '../../../lib/config'
import { apiErrorMessage } from '../../../lib/api'
import { apiTajweed, Board as BoardData, BoardRow } from '../../../lib/tajweed'
import { useAuthModal } from '../../../components/SignInModal'
import Icon from '../Icon'
import Stage from './Stage'
import './tajweed.css'

const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
function left(ends: string) {
  const m = Math.max(0, Math.floor((new Date(ends).getTime() - Date.now()) / 60000)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24
  return d ? `${d} ${d === 1 ? 'day' : 'days'} and ${h} ${h === 1 ? 'hour' : 'hours'} left` : h ? `${h} ${h === 1 ? 'hour' : 'hours'} left` : `${m} minutes left`
}
const useBoard = () => { const { user } = useAuth(); return { user, ...useCachedData<BoardData | null>(`learner-board-${user?.id ?? 'guest'}`, () => user ? apiTajweed.board() : Promise.resolve(null), { freshMs: 60e3 }) } }

function Row({ r, top }: { r: BoardRow; top: number }) {
  return (
    <li className={`tj-rank${r.me ? ' is-me' : ''}${r.rank <= 3 ? ` is-top r${r.rank}` : ''}`}>
      <b>{r.rank}</b>
      <span className="tj-face" aria-hidden="true">{r.name.slice(0, 1)}</span>
      <span className="tj-who"><strong>{r.me ? `${r.name} (you)` : r.name}</strong>{r.department && <small>{r.department}</small>}<i style={{ width: `${Math.max(4, r.xp / top * 100)}%` }} /></span>
      <em>{r.xp} XP</em>
    </li>
  )
}

/** The first five of the week, beside the tajweed path. */
export function TopLearners() {
  const { user, data } = useBoard()
  if (!user) return null
  return (
    <section className="tj-top5">
      <h3>This week’s learners</h3>
      {data?.rows.length ? <ol>{data.rows.slice(0, 5).map((r) => <Row key={r.rank} r={r} top={data.rows[0].xp} />)}</ol> : <p className="tj-hint">{data ? 'Nobody has earned XP yet this week. Be the first.' : 'Loading…'}</p>}
      <Link to="/islam/leaderboard">Full leaderboard</Link>
    </section>
  )
}

/** The band on the Study Hub: the course on one side, last week's winner on the other. */
export function LearnerBand() {
  const { user, data } = useBoard()
  const pub = useCachedData('learner-winner', apiTajweed.winner, { freshMs: 600e3 })
  const w = data?.winner || pub.data?.winner
  return (
    <section className="tj tj-band" aria-label="Tajweed course and learners of the week">
      <Link to="/islam/tajweed" className="tj-band-course">
        <span className="tj-band-ar" lang="ar" dir="rtl" aria-hidden="true">رَتِّلِ ٱلْقُرْءَانَ</span>
        <h3>Learn tajweed</h3>
        <p>From the first letter to the last rule, in short lessons you hear, tap, trace and say. There is a certificate at the end.</p>
        <b className="tj-btn is-gold">Open the course</b>
      </Link>
      <div className="tj-band-board">
        <Stage kind="lamp" />
        <div>
          <h3>{w ? 'Learner of the week' : 'This week’s lamp is waiting'}</h3>
          {w ? <p className="tj-winner"><strong>{w.name}</strong><span>{w.xp} XP in the week of {day(w.week)}</span></p> : <p>Whoever earns the most XP by Sunday night is named here.</p>}
          {data?.me && <p>You are number {data.me.rank} this week with {data.me.xp} XP.</p>}
          {!user && <p>Every lesson and quiz in the Study Hub earns XP once you sign in.</p>}
          <Link to="/islam/leaderboard">See the leaderboard</Link>
        </div>
      </div>
    </section>
  )
}

export default function Leaderboard() {
  const { user, data, error } = useBoard()
  const modal = useAuthModal()
  const list = useRef<HTMLOListElement>(null)
  const [listed, setListed] = useState<boolean | null>(null)
  const [msg, setMsg] = useState('')
  const [burst, setBurst] = useState(0)
  const winner = data?.winner
  useEffect(() => { document.title = 'Learner leaderboard | NAMETS' }, [])
  useEffect(() => {
    if (!winner?.me) return
    const k = `namets.tajweed.won.${winner.week}`
    if (!localStorage.getItem(k)) { localStorage.setItem(k, '1'); setTimeout(() => setBurst(1), 900) }
  }, [winner])
  useLayoutEffect(() => {
    if (!data?.rows.length || !list.current || prefersReducedMotion()) return
    const c = gsap.context(() => { gsap.from('.tj-rank', { x: -26, opacity: 0, stagger: .05, duration: .45, ease: 'power3.out', clearProps: 'all' }); gsap.from('.tj-who i', { width: 0, duration: .9, delay: .25, ease: 'power3.out', stagger: .04 }) }, list)
    return () => c.revert()
  }, [data?.week, data?.rows.length])
  const on = listed ?? data?.listed ?? true
  const flip = async () => {
    setMsg('')
    try { const r = await apiTajweed.setListed(!on); setListed(r.listed); setMsg(r.listed ? 'You are on the board.' : 'You are off the board. It can take a moment to update.') }
    catch (e) { setMsg(apiErrorMessage(e)) }
  }
  return (
    <div className="tj tj-board">
      <section className="tj-hall">
        <Stage kind="lamp" burst={burst} />
        <div>
          <h2>{winner ? (winner.me ? 'You led the learners last week' : 'Learner of the week') : 'The lamp is waiting'}</h2>
          {winner ? <><p className="tj-hall-name">{winner.name}</p><p>{winner.xp} XP in the week of {day(winner.week)}. May Allah increase them in knowledge.</p></> : <p>Whoever earns the most XP by Sunday night is named here for a week.</p>}
        </div>
      </section>
      {!user ? <div className="tj-empty"><p>Sign in to see this week’s table and take your place on it.</p><button type="button" className="tj-btn" onClick={() => modal.openSignIn()}>Sign in</button></div> : (
        <div className="tj-cols">
          <section className="tj-table">
            <header><h3>This week</h3>{data && <p>{left(data.ends)}. {data.learners} {data.learners === 1 ? 'learner' : 'learners'} so far.</p>}</header>
            {error && !data ? <p className="tj-hint">The leaderboard did not load. Check your connection.</p> : !data ? <div className="tj-wait" role="status"><span className="tj-spin" />Loading…</div>
              : data.rows.length ? <ol ref={list}>{data.rows.map((r) => <Row key={r.rank} r={r} top={data.rows[0].xp} />)}{data.me && data.me.rank > data.rows.length && <Row r={data.me} top={data.rows[0].xp} />}</ol>
                : <div className="tj-empty"><p>Nobody has earned XP yet this week.</p><Link className="tj-btn" to="/islam/tajweed">Do the first lesson</Link></div>}
          </section>
          <aside className="tj-side">
            <div className="tj-note"><b>How to earn XP</b><p>Tajweed lessons, Study Hub lessons, quizzes and level exams all count. Practice on old lessons earns a little, up to six times a day.</p></div>
            <div className="tj-note"><label className="tj-switch"><input type="checkbox" role="switch" checked={on} onChange={() => void flip()} /><span>Show me on the board</span></label><p>Others see your first name, one initial and your department.</p>{msg && <p role="status">{msg}</p>}</div>
            {Boolean(data?.past.length) && <section className="tj-past"><h3>Earlier winners</h3><ol>{data!.past.map((p) => <li key={p.week}><Icon name="award" size={18} /><span><b>{p.me ? `${p.name} (you)` : p.name}</b><small>Week of {day(p.week)}</small></span><em>{p.xp} XP</em></li>)}</ol></section>}
          </aside>
        </div>
      )}
    </div>
  )
}
