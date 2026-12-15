import { useState } from 'react'
import { Link } from 'react-router-dom'
import { apiCbtHostedLookup, CbtHostedLookup } from '../lib/cbt'
import { apiCBTFull, apiDashboard, DashboardPayload } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCachedData, userCacheKey } from '../lib/cache'
import PageLoading from '../components/PageSkeleton'

export default function CBTHome() {
  const [joinCode, setJoinCode] = useState('')
  const [joinReg, setJoinReg] = useState('')
  const [joinInfo, setJoinInfo] = useState<CbtHostedLookup | null>(null)
  const [joinError, setJoinError] = useState('')
  const [joinBusy, setJoinBusy] = useState(false)

  async function checkJoin() {
    setJoinBusy(true); setJoinError(''); setJoinInfo(null)
    try {
      const info = await apiCbtHostedLookup(joinCode.trim().toUpperCase(), joinReg.trim())
      setJoinInfo(info)
    } catch (e) {
      setJoinError(String(e).replace(/^Error:\s*/, '') || 'No live test matches that code.')
    } finally { setJoinBusy(false) }
  }
  const { data, loading, error, refetch } = useCachedData('cbt', apiCBTFull)
  const { user } = useAuth()
  // Same cache key as the dashboard: one request feeds both surfaces.
  const { data: dash } = useCachedData<DashboardPayload>(
    userCacheKey(user?.email, 'dashboard'),
    () => (user ? apiDashboard() : Promise.reject(new Error('signed out'))),
  )
  const attempts = (dash?.cbt_attempts ?? []).slice(0, 3)
  const best = dash?.cbt_attempts?.length
    ? Math.max(...dash.cbt_attempts.map((a) => Math.round(a.percentage || 0)))
    : 0

  if (error && !data) {
    return (
      <div className="cbt-home">
        <div className="empty-state glass card-reveal">
          <span className="empty-state-icon">🧠</span>
          <h3>Couldn’t load CBT courses</h3>
          <p>{String(error).replace(/^Error:\s*/, '')}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={refetch}>Try again</button>
        </div>
      </div>
    )
  }
  if (!data) {
    return loading
      ? <PageLoading label="Loading CBT courses…" />
      : <PageLoading label="Loading CBT courses…" />
  }
  if (!data.enabled) {
    return (
      <div className="empty-state glass card-reveal">
        <span className="empty-state-icon">🧠</span>
        <h3>CBT is currently disabled</h3>
        <p>Practice tests will be back soon, in shaa Allah.</p>
      </div>
    )
  }

  const o = data.options
  const timingLabel = o?.timing_mode === 'per_question'
    ? `Timed per question (${o.seconds_easy ?? 30}s easy · ${o.seconds_medium ?? 60}s medium · ${o.seconds_hard ?? 90}s hard)`
    : `Fixed ${o?.default_minutes ?? 20}-minute tests`

  return (
    <div className="cbt-home">
      <div className="cbt-hero">
        <span className="cbt-hero-shape shape-1">🎓</span>
        <span className="cbt-hero-shape shape-2">✨</span>
        <span className="cbt-hero-shape shape-3">🧠</span>
        <div className="hero-content">
          <span className="hero-eyebrow"><i className="fas fa-brain"></i> Self-Assessment Practice</span>
          <h1>Test Your <span className="accent">Knowledge</span>,<br />Grow Your <span className="accent">Deen</span>.</h1>
          <p>Practice CBT quizzes across multiple courses. Instant scoring, wrong-answer review, and a personalized report — all designed to help you learn, not to punish you.</p>
          <a href="#courses" className="hero-cta"><i className="fas fa-play"></i> Start a Practice Test</a>
          <div className="hero-stats">
            <div className="hero-stat"><div className="num">{data.courses.length}</div><div className="lbl">Courses Available</div></div>
            <div className="hero-stat"><div className="num">{data.total_questions}</div><div className="lbl">Total Questions</div></div>
            <div className="hero-stat"><div className="num">100%</div><div className="lbl">Free &amp; Anonymous</div></div>
          </div>
        </div>
      </div>

      {user ? (
        <section className="cbt-profile-strip" aria-label="Your CBT activity">
          <div className="cbt-profile-head">
            <div>
              <h2>Your practice record</h2>
              <p>
                {attempts.length
                  ? `${dash?.cbt_attempts.length ?? 0} saved attempt${(dash?.cbt_attempts.length ?? 0) === 1 ? '' : 's'} · best ${best}%`
                  : 'No saved attempts yet.'}
              </p>
            </div>
            <Link to="/dashboard#dash-cbt" className="btn btn-secondary btn-sm">Open in dashboard</Link>
          </div>
          {attempts.length ? (
            <div className="cbt-attempt-row">
              {attempts.map((a) => (
                <div key={a.id} className="cbt-attempt">
                  <strong>{Math.round(a.percentage)}%</strong>
                  <span>{a.course || 'CBT'}</span>
                  <small>
                    {a.score}/{a.total}{a.taken_at ? ` · ${new Date(a.taken_at).toLocaleDateString()}` : ''}
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <p className="cbt-profile-empty">
              Finish a test and your score appears here and on your dashboard.
            </p>
          )}
          <p className="cbt-profile-note">
            <i className="fas fa-user-circle" aria-hidden="true" /> Saved to <strong>{user.email}</strong>
          </p>
        </section>
      ) : (
        <section className="cbt-guest-strip">
          <i className="fas fa-user-circle" aria-hidden="true" />
          <span>
            You can practise as a guest.<strong> Sign in</strong> to save every score to your profile
            and see your progress on the dashboard.
          </span>
          <Link to="/login" className="btn btn-secondary btn-sm">Sign in</Link>
        </section>
      )}

      <h2 className="section-title">How it works</h2>
      <div className="how-it-works">
        {[['STEP 1', '📚', 'Pick a Course', 'Choose any course you want to test yourself on.'],
          ['STEP 2', '⚙️', 'Customize', 'Set difficulty, topic and number of questions.'],
          ['STEP 3', '✏️', 'Answer', 'Work through each question calmly — answers save as you go.'],
          ['STEP 4', '🎉', 'Get Results', 'Instant score, topic breakdown and wrong-answer review.']].map(
          ([num, icon, title, desc]) => (
            <div className="step-card" key={title}>
              <div className="step-num">{num}</div>
              <div className="step-icon">{icon}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
      </div>
      <p className="cbt-timing-note">⏱ {timingLabel} · {o.min_count}–{o.max_count} questions per test</p>

      <section className="glass-card cbt-join-card" aria-label="Join a live test">
        <div className="card-body">
          <h2 className="cbt-join-title">🎓 Join a live test</h2>
          <p className="card-desc">Taking a hosted test in class? Enter the code your tutor gave you (and your reg number if they asked for it).</p>
          <div className="cbt-join-row">
            <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                   placeholder="Test code (e.g. K7P2QX)" aria-label="Live test code" maxLength={10} />
            <input value={joinReg} onChange={(e) => setJoinReg(e.target.value)}
                   placeholder="Reg number (if your tutor gave you a list)" aria-label="Registration number" />
            <button type="button" className="btn btn-primary" disabled={joinBusy || !joinCode.trim()} onClick={() => void checkJoin()}>
              {joinBusy ? 'Checking…' : 'Check code'}
            </button>
          </div>
          {joinError && <p className="cbt2-error" role="alert">{joinError}</p>}
          {joinInfo && (
            <div className="cbt-join-found" role="status">
              <span>
                <b>{joinInfo.title}</b> · {joinInfo.course.icon} {joinInfo.course.name} · {joinInfo.num_questions} questions · {joinInfo.difficulty}
                {joinInfo.eligible === true ? ' · you’re on the eligible list ✓' : ''}
                {joinInfo.eligible === false ? ' · ⚠ your reg number is not on the list yet' : ''}
                {!joinInfo.open ? ` · ${joinInfo.message}` : ''}
              </span>
              <Link className="btn btn-primary btn-sm"
                    to={`/academics/cbt/${joinInfo.course.slug}?hosted=${encodeURIComponent(joinInfo.access_code)}&reg=${encodeURIComponent(joinReg.trim())}`}>
                Join test →
              </Link>
            </div>
          )}
        </div>
      </section>

      <h2 className="section-title" id="courses">Choose your course</h2>
      {data.courses.length === 0 && (
        <div className="cbt-empty">
          <span className="icon">📚</span>
          <h3>No CBT Courses Yet</h3>
          <p>No CBT courses have been published yet. Please check back soon — our team is preparing new tests for you.</p>
          <a href="/app/academics" className="hero-cta"><i className="fas fa-arrow-left" /> Back to Academics</a>
        </div>
      )}
      <div className="course-grid">
        {data.courses.map((c) => {
          const estMins = o?.timing_mode === 'per_question'
            ? Math.max(1, Math.round((o.default_count * (((o.seconds_easy ?? 30) + (o.seconds_medium ?? 60) + (o.seconds_hard ?? 90)) / 3)) / 60))
            : (o?.default_minutes ?? 20)
          return (
            <Link key={c.id} to={`/academics/cbt/${c.slug}`} className="course-tile">
              <div className="tile-icon">{c.icon || '📘'}</div>
              <div className="tile-name">{c.name}</div>
              <div className="tile-desc">{c.description || 'Test your knowledge on this course.'}</div>
              <div className="tile-stats">
                <span className="tile-chip questions"><i className="fas fa-question-circle" aria-hidden="true" /> {c.questions} Qs</span>
                <span className="tile-chip time"><i className="fas fa-clock" aria-hidden="true" /> ~{estMins} min</span>
                {c.topics?.slice(0, 2).map((t) => (
                  <span key={t.topic} className="tile-chip topic">{t.topic} · {t.count}</span>
                ))}
              </div>
              <span className="tile-cta">Start Test <i className="fas fa-arrow-right" aria-hidden="true" /></span>
            </Link>
          )
        })}
      </div>

      <div className="motivation-strip">
        <div className="quote-icon" aria-hidden="true">🤲</div>
        <div className="quote-text">
          “Whoever treads a path seeking knowledge, Allah will make easy for him the path to Paradise.”
          <div className="quote-source">— Sahih Muslim</div>
        </div>
      </div>
    </div>
  )
}
