import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { ExModal, Spinner } from '../components/cbt/ExamKit'
import { apiCbtHostedLookup, CbtHostedLookup } from '../lib/cbt'
import { apiCBTFull, apiDashboard, DashboardPayload } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCachedData, userCacheKey } from '../lib/cache'
import '../styles/CBTTest.css'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export default function CBTHome() {
  const { data, error, refetch } = useCachedData('cbt', apiCBTFull)
  const { user } = useAuth()
  const [joining, setJoining] = useState(false)
  // Same cache key as the dashboard: one request feeds both.
  const { data: dash } = useCachedData<DashboardPayload>(
    userCacheKey(user?.email, 'dashboard'),
    () => (user ? apiDashboard() : Promise.reject(new Error('signed out'))),
  )
  const attempts = dash?.cbt_attempts ?? []
  const best = attempts.length ? Math.max(...attempts.map((a) => Math.round(a.percentage || 0))) : 0
  const o = data?.options
  const minutes = o?.timing_mode === 'per_question'
    ? Math.max(1, Math.round((o.default_count * (((o.seconds_easy ?? 30) + (o.seconds_medium ?? 60) + (o.seconds_hard ?? 90)) / 3)) / 60))
    : (o?.default_minutes ?? 20)

  return (
    <div className="ex ex-home">
      <PageHero badge="Academics" title="Practice tests"
                subtitle="Pick a course, answer at your own pace and see what to revise.">
        {data?.enabled && (
          <button type="button" className="btn btn-gold" onClick={() => setJoining(true)}>Join a live test</button>
        )}
      </PageHero>

      {!data && error && (
        <div className="ex-empty" role="alert">
          <h2>The courses didn’t load</h2>
          <p>{String(error).replace(/^Error:\s*/, '')}</p>
          <button type="button" className="ex-btn primary" onClick={refetch}>Try again</button>
        </div>
      )}
      {!data && !error && (
        <div className="ex-courses" role="status" aria-label="Loading courses">
          {[0, 1, 2, 3].map((i) => <div key={i} className="ex-course is-skeleton"><i /><span><b /><small /></span></div>)}
        </div>
      )}
      {data && !data.enabled && (
        <div className="ex-empty">
          <h2>Practice tests are paused</h2>
          <p>The academic team will open them again soon.</p>
        </div>
      )}

      {data?.enabled && (
        <>
          {user ? (
            <div className="ex-strip">
              {attempts.length ? (
                <>
                  <span><b>{best}%</b> best score</span>
                  <span><b>{attempts.length}</b> {attempts.length === 1 ? 'test' : 'tests'} taken</span>
                  <span className="ex-strip-last">Last: {attempts[0].course || 'Practice test'}, {Math.round(attempts[0].percentage)}%</span>
                </>
              ) : <span>Your scores will appear here after your first test.</span>}
              <Link to="/dashboard#dash-cbt">All my results</Link>
            </div>
          ) : (
            <div className="ex-strip">
              <span>You can practise without an account. Sign in if you want your scores saved.</span>
              <Link to="/login">Sign in</Link>
            </div>
          )}

          <h2 className="ex-h2" id="courses">Choose a course</h2>
          {data.courses.length === 0 && (
            <div className="ex-empty"><h2>No courses yet</h2><p>New tests are being prepared. Check back soon.</p></div>
          )}
          <div className="ex-courses">
            {data.courses.map((c) => (
              <Link key={c.id} to={`/academics/cbt/${c.slug}`} className="ex-course">
                <i aria-hidden="true">{c.icon || c.name.charAt(0)}</i>
                <span>
                  <b>{c.name}</b>
                  <small>{c.questions ? `${plural(c.questions, 'question')}, about ${minutes} min a test` : 'Questions coming soon'}</small>
                </span>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </Link>
            ))}
          </div>
        </>
      )}
      {joining && <JoinLive onClose={() => setJoining(false)} />}
    </div>
  )
}

function JoinLive({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [reg, setReg] = useState('')
  const [info, setInfo] = useState<CbtHostedLookup | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function check(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(''); setInfo(null)
    try {
      setInfo(await apiCbtHostedLookup(code.trim().toUpperCase(), reg.trim()))
    } catch (err) {
      const text = String(err).replace(/^Error:\s*/, '')
      setError(/404/.test(text) ? 'No live test matches that code. Check it with your tutor.' : text)
    } finally { setBusy(false) }
  }

  return (
    <ExModal title="Join a live test" onClose={onClose}>
      {!info ? (
        <form onSubmit={check}>
          <label className="ex-field">
            <span>Test code from your tutor</span>
            <input className="ex-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
                   placeholder="K7P2QX" maxLength={10} autoCapitalize="characters" autoComplete="off" autoFocus required />
          </label>
          <label className="ex-field">
            <span>Registration number <em>if your tutor asked for it</em></span>
            <input value={reg} onChange={(e) => setReg(e.target.value)} autoComplete="off" />
          </label>
          {error && <p className="ex-error" role="alert">{error}</p>}
          <div className="ex-modal-actions">
            <button type="submit" className="ex-btn primary" disabled={busy || !code.trim()}>
              {busy ? <><Spinner /> Checking the code</> : 'Find test'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="ex-modal-lead"><b>{info.title}</b><br />{info.course.name}, {plural(info.num_questions, 'question')}, {info.difficulty} difficulty</p>
          {info.eligible === false && <p className="ex-error" role="alert">That registration number isn’t on the list for this test. Ask your tutor to add you.</p>}
          {!info.open && <p className="ex-error" role="alert">{info.message}</p>}
          <div className="ex-modal-actions">
            <button type="button" className="ex-btn" onClick={() => setInfo(null)}>Change code</button>
            <button type="button" className="ex-btn primary"
                    onClick={() => navigate(`/academics/cbt/${info.course.slug}?hosted=${encodeURIComponent(info.access_code)}&reg=${encodeURIComponent(reg.trim())}`)}>
              Continue
            </button>
          </div>
        </>
      )}
    </ExModal>
  )
}
