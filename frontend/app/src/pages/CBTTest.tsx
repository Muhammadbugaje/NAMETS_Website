import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CBTHomeFull, apiCBTFull, apiProfile } from '../lib/api'
import { useCachedData } from '../lib/cache'
import { useAuth } from '../lib/auth'
import {
  CbtAnswers, CbtResult, CbtTestPayload, apiCbtBegin, apiCbtSaveAnswers,
  apiCbtStart, apiCbtState, apiCbtSubmit, apiCbtTabSwitch, forgetActiveTest,
  forgetResult, recallActiveTest, recallResult, rememberActiveTest, rememberResult,
} from '../lib/cbt'

type Stage = 'setup' | 'pretest' | 'take' | 'result'

const LETTERS = ['a', 'b', 'c', 'd'] as const
const BAND_META: Record<string, { label: string; icon: string; message: string; color: string }> = {
  excellent: { label: 'Excellent', icon: '🌟', color: '#1a7f4b', message: 'MashaAllah — outstanding work.' },
  good: { label: 'Good', icon: '👍', color: '#2f6fed', message: 'Well done — keep it up.' },
  fair: { label: 'Fair', icon: '📘', color: '#b07d1e', message: "You're getting there — review and retake." },
  needs_work: { label: 'Needs Work', icon: '💪', color: '#c0392b', message: "Don't be discouraged — review the material and try again." },
}

function fmtTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return m > 0 ? `${m}m ${String(rem).padStart(2, '0')}s` : `${rem}s`
}

function csrfCookie(): string {
  const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

export default function CBTTest() {
  const { courseId } = useParams()
  const courseSlug = String(courseId || '')
  const { data } = useCachedData<CBTHomeFull>('cbt', apiCBTFull)
  const { user } = useAuth()
  const o = data?.options

  const [stage, setStage] = useState<Stage>('setup')
  const [course, setCourse] = useState(courseSlug)
  const [difficulty, setDifficulty] = useState('mixed')
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(10)
  const [studentName, setStudentName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const [test, setTest] = useState<CbtTestPayload | null>(null)
  const [result, setResult] = useState<CbtResult | null>(null)
  const [lastResult, setLastResult] = useState<CbtResult | null>(null)
  const [answers, setAnswers] = useState<CbtAnswers>({})
  const [flagged, setFlagged] = useState<number[]>([])
  const [current, setCurrent] = useState(0)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [warnOpen, setWarnOpen] = useState(false)
  const [saveStatus, setSaveStatus] = useState('')
  const [now, setNow] = useState(Date.now())
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'flagged' | 'unanswered' | 'correct'>('all')

  const deadlineRef = useRef<number>(0)
  const qDeadlineRef = useRef<number>(0)
  const saveTimer = useRef(0)
  const tabPingAt = useRef(0)
  const submittingRef = useRef(false)
  const testRef = useRef<CbtTestPayload | null>(null)
  const answersRef = useRef<CbtAnswers>({})
  const flaggedRef = useRef<number[]>([])
  testRef.current = test
  answersRef.current = answers
  flaggedRef.current = flagged

  useEffect(() => { if (courseSlug) setCourse(courseSlug) }, [courseSlug])

  useEffect(() => {
    if (!user) return
    setStudentEmail((cur) => cur || user.email || '')
    const metaName = (user.user_metadata?.full_name as string) || ''
    if (metaName) setStudentName((cur) => cur || metaName)
    apiProfile().then((d) => {
      if (d.profile.full_name) setStudentName((cur) => cur || d.profile.full_name)
      if (d.profile.email) setStudentEmail((cur) => cur || d.profile.email)
    }).catch(() => {})
  }, [user])

  const perQuestion = o?.timing_mode === 'per_question'
  const perSeconds = difficulty === 'easy' ? (o?.seconds_easy ?? 30)
    : difficulty === 'hard' ? (o?.seconds_hard ?? 90)
    : difficulty === 'medium' ? (o?.seconds_medium ?? 60)
    : Math.round(((o?.seconds_easy ?? 30) + (o?.seconds_medium ?? 60) + (o?.seconds_hard ?? 90)) / 3)
  const estSeconds = perQuestion ? perSeconds * Math.max(0, count || 0) : (o?.default_minutes ?? 20) * 60
  const estText = perQuestion
    ? `~${fmtTime(estSeconds)} (${perSeconds}s per ${difficulty} question)`
    : `${o?.default_minutes ?? 20} minutes total`

  const selectedCourse = useMemo(
    () => data?.courses.find((c) => c.slug === course) ?? null, [data, course])
  const topics = selectedCourse?.topics ?? []

  /* ---------------- autosave ---------------- */
  const saveNow = useCallback((keepalive = false) => {
    const t = testRef.current
    if (!t || !t.started_at) return
    setSaveStatus('Saving…')
    fetch(`/api/v1/cbt/${t.session_key}/answers`, {
      method: 'POST', credentials: 'same-origin', keepalive,
      headers: {
        Accept: 'application/json', 'Content-Type': 'application/json',
        'X-CSRFToken': csrfCookie(),
      },
      body: JSON.stringify({ answers: answersRef.current, flagged: flaggedRef.current }),
    }).then(() => setSaveStatus('Saved ✓')).catch(() => setSaveStatus('Save failed — will retry'))
  }, [])

  const queueSave = useCallback(() => {
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => saveNow(), 700)
  }, [saveNow])

  /* ---------------- submit ---------------- */
  const doSubmit = useCallback(async () => {
    const t = testRef.current
    if (!t || submittingRef.current) return
    submittingRef.current = true
    setBusy(true)
    setConfirmSubmit(false)
    try {
      const res = await apiCbtSubmit(t.session_key, answersRef.current, flaggedRef.current)
      rememberResult(res)
      forgetActiveTest()
      setResult(res)
      setStage('result')
      window.scrollTo({ top: 0 })
    } catch (e) {
      setMessage(String(e).replace(/^Error:\s*/, '') || 'Could not submit your test. Please try again.')
      submittingRef.current = false
    } finally {
      setBusy(false)
    }
  }, [])

  /* ---------------- timers ---------------- */
  useEffect(() => {
    if (stage !== 'take' || !test?.started_at) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [stage, test?.started_at])

  const totalLeft = stage === 'take' && test?.started_at
    ? Math.max(0, (deadlineRef.current - now) / 1000) : 0
  const question = test?.questions[current] ?? null
  const qLeft = question && test?.timing_mode === 'per_question'
    ? Math.max(0, (qDeadlineRef.current - now) / 1000) : null

  useEffect(() => {
    if (stage !== 'take' || !question) return
    if (test?.timing_mode === 'per_question' && question.allocated_seconds > 0) {
      qDeadlineRef.current = Date.now() + question.allocated_seconds * 1000
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, current, test?.session_key])

  useEffect(() => {
    if (stage !== 'take' || !test?.started_at || busy) return
    if (test.timing_mode === 'per_question') {
      if (qLeft !== null && qLeft <= 0 && question) {
        if (current < (test.questions.length - 1)) setCurrent(current + 1)
        else { setConfirmSubmit(true) }
      }
    } else if (totalLeft <= 0 && deadlineRef.current > 0) {
      void doSubmit()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now])

  /* ---------------- tab-switch guard + pagehide save ---------------- */
  useEffect(() => {
    if (stage !== 'take') return
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') return
      const t = testRef.current
      if (!t) return
      const at = Date.now()
      if (at - tabPingAt.current < 1500) return
      tabPingAt.current = at
      apiCbtTabSwitch(t.session_key).then((r) => {
        if (r.should_warn) setWarnOpen(true)
      }).catch(() => {})
      saveNow(true)
    }
    const onHide = () => saveNow(true)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pagehide', onHide)
    }
  }, [stage, saveNow])

  /* ---------------- resume ---------------- */
  useEffect(() => {
    const prev = recallResult()
    if (prev && (!courseSlug || prev.course_slug === courseSlug)) setLastResult(prev)
    const active = recallActiveTest()
    if (!active || (courseSlug && active.courseSlug !== courseSlug)) return
    let alive = true
    apiCbtState(active.key).then((payload) => {
      if (!alive) return
      if (payload.expired) {
        forgetActiveTest()
        return
      }
      const restored: CbtAnswers = {}
      const flags: number[] = []
      payload.questions.forEach((q) => {
        if (q.saved_answer) restored[String(q.id)] = q.saved_answer
        if (q.flagged) flags.push(q.id)
      })
      setTest(payload)
      setAnswers(restored)
      setFlagged(flags)
      if (payload.started_at) {
        const elapsed = Math.max(0, (Date.now() - Date.parse(payload.started_at)) / 1000)
        deadlineRef.current = Date.now() + Math.max(0, payload.time_limit_seconds - elapsed) * 1000
        setStage('take')
      } else {
        setStage('pretest')
      }
      setMessage('We restored your in-progress test.')
    }).catch(() => forgetActiveTest())
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- flow actions ---------------- */
  async function startSetup(e: FormEvent) {
    e.preventDefault()
    setMessage('')
    setBusy(true)
    try {
      const payload = await apiCbtStart({
        course, difficulty, topic, num_questions: count,
        student_name: studentName.trim(), student_email: studentEmail.trim(),
      })
      rememberActiveTest(payload.session_key, payload.course?.slug || course)
      setTest(payload)
      setAnswers({})
      setFlagged([])
      setCurrent(0)
      setStage('pretest')
      window.scrollTo({ top: 0 })
    } catch (err) {
      setMessage(String(err).replace(/^Error:\s*/, '') || 'Could not start the test. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function beginTest() {
    if (!test) return
    setBusy(true)
    setMessage('')
    try {
      const payload = await apiCbtBegin(test.session_key)
      const elapsed = payload.started_at
        ? Math.max(0, (Date.now() - Date.parse(payload.started_at)) / 1000) : 0
      deadlineRef.current = Date.now() + Math.max(0, payload.time_limit_seconds - elapsed) * 1000
      setTest(payload)
      const restored: CbtAnswers = {}
      payload.questions.forEach((q) => { if (q.saved_answer) restored[String(q.id)] = q.saved_answer })
      setAnswers(restored)
      setCurrent(0)
      setStage('take')
      window.scrollTo({ top: 0 })
    } catch (err) {
      setMessage(String(err).replace(/^Error:\s*/, '') || 'Could not begin the test.')
    } finally {
      setBusy(false)
    }
  }

  function choose(letter: string) {
    if (!question) return
    setAnswers((prev) => {
      const next = { ...prev, [String(question.id)]: prev[String(question.id)] === letter ? null : letter }
      answersRef.current = next
      return next
    })
    queueSave()
  }

  function toggleFlag() {
    if (!question) return
    setFlagged((prev) => {
      const next = prev.includes(question.id) ? prev.filter((f) => f !== question.id) : [...prev, question.id]
      flaggedRef.current = next
      return next
    })
    queueSave()
  }

  function resetToSetup() {
    forgetActiveTest()
    forgetResult()
    submittingRef.current = false
    setResult(null)
    setLastResult(null)
    setTest(null)
    setAnswers({})
    setFlagged([])
    setCurrent(0)
    setMessage('')
    setStage('setup')
    window.scrollTo({ top: 0 })
  }

  const answeredCount = Object.values(answers).filter(Boolean).length
  const totalQ = test?.questions.length ?? 0

  /* ================= RESULT ================= */
  if (stage === 'result' && result) {
    const band = BAND_META[result.band] ?? BAND_META.fair
    const pct = Math.round(result.percentage)
    const circumference = 2 * Math.PI * 52
    const filters = [
      ['all', 'All'], ['wrong', 'Wrong'], ['correct', 'Correct'],
      ['unanswered', 'Unanswered'], ['flagged', 'Flagged'],
    ] as const
    const visibleReview = result.review.filter((r) => {
      if (reviewFilter === 'wrong') return !r.is_correct && r.your_answer
      if (reviewFilter === 'correct') return r.is_correct
      if (reviewFilter === 'unanswered') return !r.your_answer
      if (reviewFilter === 'flagged') return r.flagged
      return true
    })
    const countFor = (f: string) => result.review.filter((r) => {
      if (f === 'wrong') return !r.is_correct && r.your_answer
      if (f === 'correct') return r.is_correct
      if (f === 'unanswered') return !r.your_answer
      if (f === 'flagged') return r.flagged
      return true
    }).length
    return (
      <div className="cbt2-wrap">
        <div className="cbt2-steps" aria-hidden="true">
          <span className="done">✓ Home</span><span className="bar done" />
          <span className="done">✓ Setup</span><span className="bar done" />
          <span className="done">✓ Test</span><span className="bar done" />
          <span className="active">4 · Results</span>
        </div>

        <section className="cbt2-card cbt2-result-hero">
          <div className="cbt2-ring" role="img" aria-label={`Score ${pct} percent`}>
            <svg width="132" height="132" viewBox="0 0 132 132">
              <circle cx="66" cy="66" r="52" className="cbt2-ring-track" />
              <circle cx="66" cy="66" r="52" className="cbt2-ring-value"
                      stroke={band.color}
                      strokeDasharray={`${(pct / 100) * circumference} ${circumference}`} />
            </svg>
            <strong>{pct}%</strong>
          </div>
          <div className="cbt2-result-main">
            <span className="cbt2-band" style={{ color: band.color }}>{band.icon} {band.label}</span>
            <h1>{result.score} / {result.total} correct</h1>
            <p>{band.message}</p>
            <p className="cbt2-muted">
              {result.course_name} · {result.difficulty} · took {fmtTime(result.time_taken_seconds)}
              {result.time_limit_seconds ? ` of ${fmtTime(result.time_limit_seconds)}` : ''}
              {result.expired ? ' · submitted at time-up' : ''}
            </p>
            <div className="cbt2-row">
              {result.allow_retake && (
                <button type="button" className="btn btn-primary" onClick={resetToSetup}>Retake this course</button>
              )}
              <Link to="/academics/cbt" className="btn btn-secondary">Browse courses</Link>
              {user && <Link to="/dashboard" className="btn btn-secondary">View on my dashboard</Link>}
            </div>
          </div>
        </section>

        <div className="cbt2-grid2">
          <section className="cbt2-card">
            <h2>By difficulty</h2>
            {Object.entries(result.per_difficulty).map(([k, v]) => (
              <div key={k} className="cbt2-meter-row">
                <span>{k}</span>
                <span className="cbt2-meter"><i style={{ width: `${v.total ? Math.round((v.correct / v.total) * 100) : 0}%` }} /></span>
                <b>{v.correct}/{v.total}</b>
              </div>
            ))}
          </section>
          <section className="cbt2-card">
            <h2>By topic</h2>
            {Object.entries(result.per_topic).length === 0 && <p className="cbt2-muted">No topic breakdown for this test.</p>}
            {Object.entries(result.per_topic).map(([k, v]) => (
              <div key={k} className="cbt2-meter-row">
                <span>{k}</span>
                <span className="cbt2-meter"><i style={{ width: `${v.total ? Math.round((v.correct / v.total) * 100) : 0}%` }} /></span>
                <b>{v.correct}/{v.total}</b>
              </div>
            ))}
          </section>
        </div>

        {result.report && (
          <section className="cbt2-card">
            <h2>Your report</h2>
            <p className="cbt2-report">{result.report}</p>
          </section>
        )}

        {result.show_answers ? (
          <section className="cbt2-card">
            <div className="cbt2-row between">
              <h2>Review your answers</h2>
              <div className="cbt2-chips" role="group" aria-label="Filter review">
                {filters.map(([f, label]) => (
                  <button key={f} type="button" aria-pressed={reviewFilter === f}
                          className={`cbt2-chip${reviewFilter === f ? ' active' : ''}`}
                          onClick={() => setReviewFilter(f)}>{label} · {countFor(f)}</button>
                ))}
              </div>
            </div>
            {visibleReview.length === 0 && <p className="cbt2-muted">Nothing here under this filter.</p>}
            <div className="cbt2-review-list">
              {visibleReview.map((r) => (
                <article key={r.id} className={`cbt2-review${r.is_correct ? ' ok' : r.your_answer ? ' bad' : ' blank'}`}>
                  <div className="cbt2-review-head">
                    <span>Q · {r.text.length > 0 ? '' : ''}{result.review.indexOf(r) + 1}</span>
                    <span className="cbt2-chip static">{r.topic || r.difficulty}</span>
                    {r.flagged && <span className="cbt2-chip static gold">Flagged</span>}
                    <span className={`cbt2-verdict${r.is_correct ? ' ok' : ''}`}>
                      {r.is_correct ? 'Correct' : r.your_answer ? 'Wrong' : 'Unanswered'}
                    </span>
                  </div>
                  <p className="cbt2-question-text">{r.text}</p>
                  <div className="cbt2-review-options">
                    {LETTERS.map((l) => (
                      <span key={l}
                            className={`cbt2-review-option${l === r.correct_option ? ' right' : l === r.your_answer ? ' yours' : ''}`}>
                        <b>{l.toUpperCase()}</b> {r.options[l]}
                        {l === r.correct_option && <em> ✓ correct answer</em>}
                        {l === r.your_answer && l !== r.correct_option && <em> — your answer</em>}
                      </span>
                    ))}
                  </div>
                  {r.explanation && <p className="cbt2-explain"><b>Explanation:</b> {r.explanation}</p>}
                </article>
              ))}
            </div>
          </section>
        ) : (
          <section className="cbt2-card"><p className="cbt2-muted">Answer review is turned off for this test — your score above is final. Retake to sharpen the topics you missed.</p></section>
        )}
      </div>
    )
  }

  /* ================= TAKE ================= */
  if (stage === 'take' && test && question) {
    const chosen = answers[String(question.id)]
    return (
      <div className="cbt2-wrap">
        <div className="cbt2-steps" aria-hidden="true">
          <span className="done">✓ Home</span><span className="bar done" />
          <span className="done">✓ Setup</span><span className="bar done" />
          <span className="active">3 · Test</span><span className="bar" />
          <span>4 · Results</span>
        </div>

        <div className="cbt2-take-head cbt2-card">
          <div>
            <strong>{test.course?.name || 'CBT test'}</strong>
            <span className="cbt2-muted"> · Question {current + 1} of {totalQ} · {answeredCount} answered</span>
          </div>
          <div className="cbt2-head-actions">
            <span className="cbt2-save" role="status">{saveStatus}</span>
            {qLeft !== null ? (
              <span className={`cbt2-timer${qLeft <= 10 ? ' danger' : ''}`} aria-label="Time for this question">
                ⏱ {fmtTime(qLeft)} / q
              </span>
            ) : (
              <span className={`cbt2-timer${totalLeft <= 60 ? ' danger' : ''}`} aria-label="Time remaining">
                ⏱ {fmtTime(totalLeft)}
              </span>
            )}
          </div>
          <div className="cbt2-progress" role="progressbar" aria-valuenow={current + 1} aria-valuemax={totalQ}>
            <i style={{ width: `${((current + 1) / Math.max(1, totalQ)) * 100}%` }} />
          </div>
        </div>

        <section className="cbt2-card cbt2-question-card" key={question.id}>
          <div className="cbt2-row between">
            <div className="cbt2-chips">
              <span className="cbt2-chip static">{question.difficulty}</span>
              {question.topic && <span className="cbt2-chip static">{question.topic}</span>}
              {test.timing_mode === 'per_question' && question.allocated_seconds > 0 && (
                <span className="cbt2-chip static">{question.allocated_seconds}s for this one</span>
              )}
            </div>
            <button type="button" className={`cbt2-flag${flagged.includes(question.id) ? ' on' : ''}`}
                    onClick={toggleFlag} aria-pressed={flagged.includes(question.id)}>
              🚩 {flagged.includes(question.id) ? 'Flagged' : 'Flag for review'}
            </button>
          </div>
          <p className="cbt2-question-text big">{question.text}</p>
          <div className="cbt2-options" role="radiogroup" aria-label="Answer choices">
            {LETTERS.map((l) => (
              <button key={l} type="button" role="radio" aria-checked={chosen === l}
                      className={`cbt2-option${chosen === l ? ' selected' : ''}`}
                      onClick={() => choose(l)}>
                <b>{l.toUpperCase()}</b><span>{question.options[l]}</span>
              </button>
            ))}
          </div>
          <p className="cbt2-muted small">Tap again to clear your answer. Progress saves automatically on this device and the server.</p>
        </section>

        <div className="cbt2-palette cbt2-card" aria-label="Question navigator">
          {test.questions.map((q, i) => (
            <button key={q.id} type="button"
                    className={`cbt2-pal${i === current ? ' current' : ''}${answers[String(q.id)] ? ' done' : ''}${flagged.includes(q.id) ? ' flagged' : ''}`}
                    onClick={() => setCurrent(i)} aria-label={`Go to question ${i + 1}`}>
              {i + 1}{flagged.includes(q.id) ? ' 🚩' : ''}
            </button>
          ))}
        </div>

        <div className="cbt2-navrow">
          <button type="button" className="btn btn-secondary" disabled={current === 0}
                  onClick={() => setCurrent(Math.max(0, current - 1))}>← Previous</button>
          {current < totalQ - 1 ? (
            <button type="button" className="btn btn-primary" onClick={() => setCurrent(current + 1)}>Next →</button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setConfirmSubmit(true)}>Review &amp; submit</button>
          )}
        </div>

        {confirmSubmit && (
          <div className="cbt2-modal-scrim" role="dialog" aria-modal="true" aria-labelledby="cbt2-confirm-title">
            <div className="cbt2-modal">
              <h2 id="cbt2-confirm-title">Submit your test?</h2>
              <p>
                You answered <b>{answeredCount} of {totalQ}</b> questions
                {totalQ - answeredCount > 0 && <> — <b>{totalQ - answeredCount} unanswered</b> will score zero</>}
                {flagged.length > 0 && <> · {flagged.length} flagged for review</>}.
              </p>
              <div className="cbt2-row">
                <button type="button" className="btn btn-secondary" onClick={() => setConfirmSubmit(false)}>Keep going</button>
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void doSubmit()}>
                  {busy ? 'Submitting…' : 'Submit test'}
                </button>
              </div>
            </div>
          </div>
        )}

        {warnOpen && (
          <div className="cbt2-modal-scrim" role="dialog" aria-modal="true" aria-labelledby="cbt2-warn-title">
            <div className="cbt2-modal">
              <h2 id="cbt2-warn-title">👀 We noticed you switched away</h2>
              <p>Switching tabs or apps during a test is recorded. Please stay on this page so your answers can save properly — your progress is safe.</p>
              <div className="cbt2-row">
                <button type="button" className="btn btn-primary" onClick={() => setWarnOpen(false)}>Back to my test</button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  /* ================= PRETEST ================= */
  if (stage === 'pretest' && test) {
    return (
      <div className="cbt2-wrap">
        <div className="cbt2-steps" aria-hidden="true">
          <span className="done">✓ Home</span><span className="bar done" />
          <span className="done">✓ Setup</span><span className="bar active" />
          <span>3 · Test</span><span className="bar" />
          <span>4 · Results</span>
        </div>
        <section className="cbt2-card cbt2-pretest">
          <span className="cbt2-band">{test.course?.icon || '📘'} {test.course?.name || 'Your test'}</span>
          <h1>Ready when you are</h1>
          {test.pretest.verse && <p className="cbt2-verse">“{test.pretest.verse}”</p>}
          {test.pretest.message && <p>{test.pretest.message}</p>}
          {test.course?.instructions && <p>{test.course.instructions}</p>}
          <ul className="cbt2-rules">
            <li><b>{test.questions.length} questions</b> — {test.difficulty}{test.topic ? ` · topic: ${test.topic}` : ''}</li>
            <li>{test.timing_mode === 'per_question'
              ? 'Timed per question — when a question’s time runs out, we move you to the next one automatically.'
              : 'One countdown for the whole test — at zero, your saved answers submit automatically.'}</li>
            <li>You can flag questions and jump around with the number pad; answers save as you go.</li>
            <li>Please stay on this page — switching away is recorded after {test.tab_warning_threshold} switches.</li>
            <li>No account needed; your attempt saves to this device and (when signed in) your dashboard.</li>
          </ul>
          {message && <p className="cbt2-error" role="alert">{message}</p>}
          <div className="cbt2-row">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void beginTest()}>
              {busy ? 'Starting…' : 'Begin test →'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={resetToSetup}>Back to setup</button>
          </div>
          <p className="cbt2-muted small">The clock only starts when you press Begin.</p>
        </section>
      </div>
    )
  }

  /* ================= SETUP ================= */
  const courseTopics = topics
  return (
    <div className="cbt2-wrap">
      <div className="cbt2-steps" aria-hidden="true">
        <span className="done">✓ Home</span><span className="bar active" />
        <span className="active">2 · Setup</span><span className="bar" />
        <span>3 · Test</span><span className="bar" />
        <span>4 · Results</span>
      </div>

      <section className="cbt2-card">
        <span className="cbt2-band">Step 2 of 4</span>
        <h1>Set up your test</h1>
        <p className="cbt2-muted">Pick a course and how hard you want it. Every test is shuffled fresh — your timer starts only when you begin.</p>
        {o?.pre_test_verse && <p className="cbt2-verse">“{o.pre_test_verse}”</p>}
        {message && <p className="cbt2-error" role="alert">{message}</p>}

        {lastResult && (
          <div className="cbt2-resume" role="status">
            <span>Your last result: <b>{lastResult.course_name}</b> — {lastResult.score}/{lastResult.total} ({Math.round(lastResult.percentage)}%)</span>
            <button type="button" className="btn btn-secondary btn-sm"
                    onClick={() => { setResult(lastResult); setStage('result') }}>View result</button>
          </div>
        )}

        {!data && <p className="cbt2-muted">Loading courses…</p>}
        {data && !data.enabled && (
          <div className="cbt2-empty">
            <span aria-hidden="true">🧠</span>
            <h3>CBT is currently disabled</h3>
            <p>Practice tests will be back soon, in shaa Allah.</p>
          </div>
        )}

        {data?.enabled && (
          <form onSubmit={startSetup}>
            <div className="cbt2-field">
              <span className="cbt2-label" id="cbt2-course-label">📚 Choose a course</span>
              <div className="course-picker" role="radiogroup" aria-labelledby="cbt2-course-label">
                {data.courses.map((c) => (
                  <label key={c.id} className={`course-radio ${course === c.slug ? 'selected' : ''}`}>
                    <input type="radio" name="course" value={c.slug} required
                           checked={course === c.slug}
                           onChange={() => { setCourse(c.slug); setTopic('') }} />
                    <span className="cr-icon">{c.icon || '📘'}</span>
                    <div className="cr-info">
                      <div className="cr-name">{c.name}</div>
                      <div className="cr-meta">{c.questions} questions</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {o?.allow_difficulty && (
              <div className="cbt2-field">
                <label className="cbt2-label" htmlFor="cbt2-diff">🎚 Difficulty</label>
                <select id="cbt2-diff" className="cbt2-input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="mixed">Mixed — a bit of everything</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            )}

            {o?.allow_topic && courseTopics.length > 0 && (
              <div className="cbt2-field">
                <label className="cbt2-label" htmlFor="cbt2-topic">🗂 Topic (optional)</label>
                <select id="cbt2-topic" className="cbt2-input" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  <option value="">All topics</option>
                  {courseTopics.map((t) => <option key={t.topic} value={t.topic}>{t.topic} ({t.count})</option>)}
                </select>
              </div>
            )}

            <div className="cbt2-field">
              <label className="cbt2-label" htmlFor="cbt2-count">🔢 Number of questions</label>
              <input id="cbt2-count" className="cbt2-input" type="number" min={o?.min_count ?? 5} max={o?.max_count ?? 30}
                     value={count} onChange={(e) => setCount(Number(e.target.value))} />
              <p className="cbt2-muted small">
                {o ? `${o.min_count}–${o.max_count} questions · ${perQuestion ? `timed per question (${perSeconds}s for ${difficulty})` : `${o.default_minutes} minutes fixed total`} · ⏱ about ${estText}` : ''}
              </p>
            </div>

            <div className="cbt2-field">
              <span className="cbt2-label">👤 Your details</span>
              <div className="cbt2-two">
                <div>
                  <label className="cbt2-sublabel" htmlFor="cbt-name">Full name</label>
                  <input id="cbt-name" className="cbt2-input" autoComplete="name" required placeholder="Your full name"
                         value={studentName} onChange={(e) => setStudentName(e.target.value)} />
                </div>
                <div>
                  <label className="cbt2-sublabel" htmlFor="cbt-email">Email address</label>
                  <input id="cbt-email" className="cbt2-input" type="email" autoComplete="email" required placeholder="you@example.com"
                         value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} />
                </div>
              </div>
              <p className="cbt2-muted small">Used only to label your saved attempt {user ? '(and link it to your signed-in dashboard)' : ''}.</p>
            </div>

            {o?.pre_test_message && <p className="cbt2-note">{o.pre_test_message}</p>}
            <div className="cbt2-row">
              <button type="submit" className="btn btn-primary" disabled={busy || !course}>
                {busy ? 'Preparing your test…' : 'Continue →'}
              </button>
              <Link to="/academics/cbt" className="btn btn-secondary">← Back to CBT home</Link>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
