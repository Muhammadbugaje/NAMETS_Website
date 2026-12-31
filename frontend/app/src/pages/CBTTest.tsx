import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { CBTHomeFull, apiCBTFull, apiProfile } from '../lib/api'
import { invalidateCache, useCachedData, userCacheKey } from '../lib/cache'
import { useAuth } from '../lib/auth'
import {
  CbtAnswers, CbtHostedLookup, CbtResult, CbtTestPayload, apiCbtBegin, apiCbtSaveAnswers,
  apiCbtStart, apiCbtState, apiCbtSubmit, apiCbtTabSwitch, apiCbtHostedLookup, apiCbtViolation,
  forgetActiveTest, forgetResult, recallActiveTest, recallResult, rememberActiveTest, rememberResult,
} from '../lib/cbt'
import '../styles/CBTTest.css'

type Stage = 'setup' | 'pretest' | 'take' | 'result'

const LETTERS = ['a', 'b', 'c', 'd'] as const
const MAX_CBT_STRIKES = 3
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
  const [searchParams] = useSearchParams()
  const hostedCode = (searchParams.get('hosted') || '').trim()
  const regParam = (searchParams.get('reg') || '').trim()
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
  const [saveStatus, setSaveStatus] = useState('')
  const [now, setNow] = useState(Date.now())
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong' | 'flagged' | 'unanswered' | 'correct'>('all')
  const [countdown, setCountdown] = useState<number | null>(null)
  const [exitOpen, setExitOpen] = useState(false)
  const [tabSwitches, setTabSwitches] = useState(0)
  const [strikes, setStrikes] = useState(0)
  const [lastStrike, setLastStrike] = useState<{ vtype: string; at: string } | null>(null)
  const [leftScreen, setLeftScreen] = useState(false)
  const [strikeDismissed, setStrikeDismissed] = useState(false)
  const [animPct, setAnimPct] = useState(0)
  const [overviewOpen, setOverviewOpen] = useState(false)
  const [hostedInfo, setHostedInfo] = useState<CbtHostedLookup | null>(null)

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
  const currentRef = useRef(0)
  currentRef.current = current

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
      body: JSON.stringify({ answers: answersRef.current, flagged: flaggedRef.current, current_question: currentRef.current + 1 }),
    }).then((r) => {
      if (r.status === 403) setSaveStatus('Time is up: earlier answers are saved')
      else if (!r.ok) throw new Error(String(r.status))
      else setSaveStatus('Saved ✓')
    }).catch(() => setSaveStatus('Save failed — will retry'))
  }, [])

  const queueSave = useCallback(() => {
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => saveNow(), 700)
  }, [saveNow])

  /* Score ring count-up (matches the Django result hero). */
  useEffect(() => {
    if (stage !== 'result' || !result) return
    const target = result.percentage
    const started = Date.now()
    let raf = 0
    const tick = () => {
      const t = Math.min(1, (Date.now() - started) / 1100)
      const eased = 1 - Math.pow(1 - t, 3)
      setAnimPct(target * eased)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage, result])

  /* ---------------- submit ---------------- */
  const doSubmit = useCallback(async () => {
    const t = testRef.current
    if (!t || submittingRef.current) return
    submittingRef.current = true
    setBusy(true)
    setMessage('')
    setConfirmSubmit(false)
    try {
      // Guard against a hung network request leaving the button stuck on
      // "Submitting…" forever: fail visibly after 30s and allow a retry.
      const res = await Promise.race([
        apiCbtSubmit(t.session_key, answersRef.current, flaggedRef.current),
        new Promise<never>((_, reject) => window.setTimeout(
          () => reject(new Error('The server took too long to respond. Check your connection and try again.')), 30000)),
      ])
      rememberResult(res)
      forgetActiveTest()
      setResult(res)
      setStage('result')
      // The dashboard's saved-attempts copy is now stale.
      try { invalidateCache([userCacheKey(user?.email, 'dashboard')]) } catch { /* ignore */ }
      window.scrollTo({ top: 0 })
    } catch (e) {
      setMessage(String(e).replace(/^Error:\s*/, '') || 'Could not submit your test. Please try again.')
      submittingRef.current = false
    } finally {
      setBusy(false)
    }
  }, [user?.email])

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

  /* ---------------- pagehide save ---------------- */
  useEffect(() => {
    if (stage !== 'take') return
    const onHide = () => saveNow(true)
    window.addEventListener('pagehide', onHide)
    return () => window.removeEventListener('pagehide', onHide)
  }, [stage, saveNow])

  /* ---------------- anti-cheat strike detection ----------------
     Rule-break events (tab switch / leaving the screen, fullscreen
     exit, copy, paste, right-click, dev tools) are reported to the
     server as strikes. The third strike makes the server flag the
     attempt for an automatic submit. */
  useEffect(() => {
    if (stage !== 'take' || !test) return
    let lastViolationAt = 0
    let fsActive = !!(document.fullscreenElement)

    const recordViolation = (vtype: string, meta?: Record<string, unknown>) => {
      const now = Date.now()
      if (now - lastViolationAt < 1500) return
      lastViolationAt = now
      // Keep the session tab-switch counter in sync for the tutor monitor.
      if (vtype === 'tab_switch') {
        apiCbtTabSwitch(test.session_key).then((r) => setTabSwitches(r.switches)).catch(() => {})
      }
      apiCbtViolation(test.session_key, vtype, meta || {}).then((r) => {
        setStrikes(r.total)
        setLastStrike({ vtype, at: new Date().toLocaleTimeString() })
        setStrikeDismissed(false)
        if (r.should_submit) {
          // Third strike: the server flags the attempt for auto-submit.
          void doSubmit()
        }
      }).catch(() => {})
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setLeftScreen(true)
        saveNow(true)
        recordViolation('tab_switch', { at: new Date().toISOString() })
      } else {
        setLeftScreen(false)
      }
    }
    const onBlur = () => {
      window.setTimeout(() => {
        if (document.visibilityState === 'hidden') return
        if (document.activeElement && document.activeElement.tagName === 'IFRAME') return
        recordViolation('tab_switch', {})
      }, 60)
    }
    const onFsChange = () => {
      if (document.fullscreenElement) {
        fsActive = true
        return
      }
      if (fsActive) {
        fsActive = false
        recordViolation('fullscreen_exit', {})
      }
    }
    const onCopy = (e: ClipboardEvent) => { e.preventDefault(); recordViolation('copy_attempt', { event: 'copy' }) }
    const onCut = (e: ClipboardEvent) => { e.preventDefault(); recordViolation('copy_attempt', { event: 'cut' }) }
    const onPaste = (e: ClipboardEvent) => { e.preventDefault(); recordViolation('paste_attempt', {}) }
    const onContext = (e: MouseEvent) => { e.preventDefault(); recordViolation('right_click', {}) }
    const onKey = (e: KeyboardEvent) => {
      const k = (e.key || '').toLowerCase()
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(k)) || (e.ctrlKey && k === 'u')) {
        e.preventDefault()
        recordViolation('devtools', { how: 'keys' })
        return
      }
      if (e.ctrlKey && ['c', 'x', 'v'].includes(k)) {
        e.preventDefault()
        recordViolation(k === 'v' ? 'paste_attempt' : 'copy_attempt', { keys: 'ctrl+' + k })
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    document.addEventListener('fullscreenchange', onFsChange)
    document.addEventListener('copy', onCopy, true)
    document.addEventListener('cut', onCut, true)
    document.addEventListener('paste', onPaste, true)
    document.addEventListener('contextmenu', onContext)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('fullscreenchange', onFsChange)
      document.removeEventListener('copy', onCopy, true)
      document.removeEventListener('cut', onCut, true)
      document.removeEventListener('paste', onPaste, true)
      document.removeEventListener('contextmenu', onContext)
      document.removeEventListener('keydown', onKey)
    }
  }, [stage, test])

  /* Hosted live test: prefill course + identity from the code/reg in the URL. */
  useEffect(() => {
    if (!hostedCode) return
    let alive = true
    apiCbtHostedLookup(hostedCode, regParam).then((info) => {
      if (!alive) return
      setHostedInfo(info)
      if (info.course?.slug) setCourse(info.course.slug)
      if (info.student_name) setStudentName((cur) => cur || info.student_name)
      if (info.student_email) setStudentEmail((cur) => cur || info.student_email)
      if (info.eligible === false) {
        setMessage('This reg number is not on the eligible list for this test — ask your tutor to add you.')
      }
    }).catch(() => { if (alive) setMessage('That live-test code could not be found. Check it with your tutor.') })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostedCode])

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
      setTabSwitches(payload.tab_switches || 0)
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
        ...(hostedCode ? { hosted_code: hostedCode, reg_number: regParam } : {}),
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
      setTabSwitches(payload.tab_switches || 0)
      try { void document.documentElement.requestFullscreen?.().catch(() => {}) } catch { /* unsupported */ }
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

  function beginCountdown() {
    if (countdown !== null || busy || !test) return
    setCountdown(3)
    let n = 3
    const id = window.setInterval(() => {
      n -= 1
      if (n <= 0) {
        window.clearInterval(id)
        setCountdown(null)
        void beginTest()
      } else {
        setCountdown(n)
      }
    }, 650)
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

  const confettiPieces = useMemo(() => {
    if (!result || result.percentage < 80) return []
    const colors = ['#C8A951', '#1a7f4b', '#2f6fed', '#e0655a', '#f5e9c8']
    return Array.from({ length: 28 }, (_, i) => ({
      left: (i * 37 + 11) % 100, delay: (i % 9) * 0.22, dur: 2.6 + (i % 5) * 0.45,
      color: colors[i % colors.length], rot: (i * 53) % 360,
    }))
  }, [result])

  const answeredCount = Object.values(answers).filter(Boolean).length
  const totalQ = test?.questions.length ?? 0

  /* ================= RESULT ================= */
  if (stage === 'result' && result) {
    const band = BAND_META[result.band] ?? BAND_META.fair
    const pct = Math.round(result.percentage)
    const wrongCount = result.review.filter((r) => !r.is_correct && r.your_answer).length
    const circumference = 2 * Math.PI * 56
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
    const flaggedQuestions = result.review.filter((r) => r.flagged)
    const breakdownBar = (v: { correct: number; total: number }) => {
      const p = v.total ? Math.round((v.correct / v.total) * 100) : 0
      return { p, cls: p < 50 ? 'low' : p < 75 ? 'mid' : '' }
    }
    return (
      <div className="cbt-result-page">
        <div className="cbt-hero-dj">
          {confettiPieces.length > 0 && (
            <div className="cbt-confetti" aria-hidden="true">
              {confettiPieces.map((c, i) => (
                <span key={i} className="cbt-confetti-piece" style={{
                  left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`,
                  animationDuration: `${c.dur}s`, transform: `rotate(${c.rot}deg)`,
                }} />
              ))}
            </div>
          )}
          <div className="cbt-hero-inner">
            <div className="cbt-score-circle" role="img" aria-label={`Score ${pct} percent`}>
              <svg viewBox="0 0 130 130" aria-hidden="true">
                <circle cx="65" cy="65" r="56" className="cbt-ring-track" />
                <circle cx="65" cy="65" r="56" className="cbt-ring-value"
                        stroke={band.color}
                        strokeDasharray={circumference}
                        strokeDashoffset={circumference * (1 - animPct / 100)} />
              </svg>
              <div className="cbt-score-percent">{Math.round(animPct)}<span className="pct">%</span></div>
              <div className="cbt-score-fraction">{result.score} / {result.total}</div>
            </div>
            <div className="cbt-hero-text">
              <h1 className="cbt-band-label"><span className="bi">{band.icon}</span> {band.label}</h1>
              <p className="cbt-band-message">{band.message}</p>
              <p className="cbt-result-meta">
                {result.course_name} · {result.difficulty}
                {result.expired ? ' · submitted after time, so only answers saved in time were graded' : ''}
              </p>
              <div className="cbt-stats-grid">
                <div className="cbt-stat"><span className="cbt-stat-num">{result.total}</span><span className="cbt-stat-lbl">Questions</span></div>
                <div className="cbt-stat"><span className="cbt-stat-num">{result.score}</span><span className="cbt-stat-lbl">Correct</span></div>
                <div className="cbt-stat"><span className="cbt-stat-num">{wrongCount}</span><span className="cbt-stat-lbl">Wrong</span></div>
                <div className="cbt-stat"><span className="cbt-stat-num">{result.time_taken_seconds}</span><span className="cbt-stat-lbl">Seconds</span></div>
              </div>
              <div className="cbt2-row">
                {result.allow_retake && (
                  <button type="button" className="cbt-result-retake" onClick={resetToSetup}>↻ Retake this course</button>
                )}
                <Link to="/academics/cbt" className="cbt-result-ghost">Browse courses</Link>
                {user && <Link to="/dashboard" className="cbt-result-ghost">My dashboard</Link>}
              </div>
            </div>
          </div>
        </div>

        <div className="cbt-body">
          <section className="cbt-panel cbt-ai-panel">
            <div className="cbt-ai-avatar" aria-hidden="true">🤖</div>
            <div className="cbt-ai-body">
              <div className="cbt-ai-title-row">
                <span className="cbt-ai-title">Your Personalized Report</span>
                <span className="cbt-ai-sub">based on your performance</span>
              </div>
              <p className="cbt-ai-content">{result.report || band.message}</p>
            </div>
          </section>

          {flaggedQuestions.length > 0 && (
            <section className="cbt-panel">
              <h3 className="cbt-panel-title"><i className="fas fa-flag" style={{ color: '#d69e2e' }} aria-hidden="true" /> You flagged {flaggedQuestions.length} question{flaggedQuestions.length === 1 ? '' : 's'} for review</h3>
              <ol className="flagged-list">
                {flaggedQuestions.map((q) => (
                  <li key={q.id}>{q.text} {q.topic && <span className="flagged-topic">{q.topic}</span>}</li>
                ))}
              </ol>
            </section>
          )}

          <section className="cbt-panel">
            <h3 className="cbt-panel-title"><i className="fas fa-chart-bar" aria-hidden="true" /> Performance Breakdown</h3>
            <div className="cbt-breakdown-grid">
              <div>
                <div className="cbt-breakdown-subtitle">By Difficulty</div>
                {Object.entries(result.per_difficulty).map(([k, v]) => {
                  const b = breakdownBar(v)
                  return (
                    <div key={k} className="cbt-breakdown-item">
                      <div className="cbt-breakdown-head">
                        <span className="cbt-breakdown-lbl"><span className={`cbt-chip ${k}`}>{k}</span></span>
                        <span className="cbt-breakdown-val">{v.correct}/{v.total} · {b.p}%</span>
                      </div>
                      <div className="cbt-breakdown-bar"><div className={`cbt-breakdown-fill ${b.cls}`} style={{ width: `${b.p}%` }} /></div>
                    </div>
                  )
                })}
              </div>
              <div>
                <div className="cbt-breakdown-subtitle">By Topic</div>
                {Object.entries(result.per_topic).length === 0 && <p className="cbt2-muted">No topic breakdown for this test.</p>}
                {Object.entries(result.per_topic).map(([k, v]) => {
                  const b = breakdownBar(v)
                  return (
                    <div key={k} className="cbt-breakdown-item">
                      <div className="cbt-breakdown-head">
                        <span className="cbt-breakdown-lbl">{k.length > 28 ? `${k.slice(0, 28)}…` : k}</span>
                        <span className="cbt-breakdown-val">{v.correct}/{v.total} · {b.p}%</span>
                      </div>
                      <div className="cbt-breakdown-bar"><div className={`cbt-breakdown-fill ${b.cls}`} style={{ width: `${b.p}%` }} /></div>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>

          {result.show_answers ? (
            <section className="cbt-panel">
              <h3 className="cbt-panel-title"><i className="fas fa-search" aria-hidden="true" /> Review Your Answers</h3>
              <div className="cbt-review-tabs" role="group" aria-label="Filter review">
                {filters.map(([f, label]) => (
                  <button key={f} type="button" aria-pressed={reviewFilter === f}
                          className={`cbt-review-tab${reviewFilter === f ? ' active' : ''}`}
                          onClick={() => setReviewFilter(f)}>
                    {label}<span className="count">{countFor(f)}</span>
                  </button>
                ))}
              </div>
              {visibleReview.length === 0 && <p className="cbt2-muted">Nothing here under this filter.</p>}
              <div className="cbt-review-grid">
                {visibleReview.map((r) => {
                  const verdict = r.is_correct ? 'Correct' : r.your_answer ? 'Wrong' : 'Unanswered'
                  return (
                    <article key={r.id} className={`cbt-review-item ${verdict.toLowerCase()}`}>
                      <div className={`cbt-review-badge badge-${verdict.toLowerCase()}`}>{verdict} · {r.difficulty}</div>
                      <div className="cbt-review-question">{r.text}</div>
                      <div className="cbt-review-answer right">
                        <span className="row-icon ok" aria-hidden="true">✓</span>
                        <div><div className="row-label">Correct answer</div><div>{r.options[r.correct_option as 'a' | 'b' | 'c' | 'd']}</div></div>
                      </div>
                      {r.your_answer && !r.is_correct && (
                        <div className="cbt-review-answer yours">
                          <span className="row-icon bad" aria-hidden="true">✗</span>
                          <div><div className="row-label">Your answer</div><div>{r.options[r.your_answer as 'a' | 'b' | 'c' | 'd']}</div></div>
                        </div>
                      )}
                      {!r.your_answer && (
                        <div className="cbt-review-answer blank">
                          <span className="row-icon blank" aria-hidden="true">–</span>
                          <div><div className="row-label">You didn’t answer this one</div></div>
                        </div>
                      )}
                      {r.explanation && (
                        <div className="cbt-review-explanation">
                          <div className="lbl">💡 Why</div>
                          <div>{r.explanation}</div>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </section>
          ) : (
            <section className="cbt-panel"><p className="cbt2-muted">Answer review is turned off for this test — your score above is final. Retake to sharpen the topics you missed.</p></section>
          )}
        </div>
      </div>
    )
  }

  /* ================= TAKE ================= */
  if (stage === 'take' && test && question) {
    const chosen = answers[String(question.id)]
    const timerFrac = test.timing_mode === 'per_question' && question.allocated_seconds > 0 && qLeft !== null
      ? qLeft / question.allocated_seconds
      : test.time_limit_seconds > 0 ? totalLeft / test.time_limit_seconds : 1
    const timerClass = timerFrac <= 0.12 ? 'critical' : timerFrac <= 0.25 ? 'danger' : timerFrac <= 0.5 ? 'warn' : ''
    const strikeDots = Array.from({ length: MAX_CBT_STRIKES }, (_, i) => i)
    const remainingStrikes = Math.max(0, MAX_CBT_STRIKES - strikes)
    const lastStrikeMsg = lastStrike ? `${lastStrike.vtype.replace(/_/g, ' ')} at ${lastStrike.at}` : ''
    return (
      <div className="cbt2-wrap take-page">
        {message && (
          <div className="cbt-submit-error" role="alert">
            <i className="fas fa-circle-exclamation" aria-hidden="true" /> {message}
            <button type="button" className="cbt-submit-error-close" aria-label="Dismiss"
                    onClick={() => setMessage('')}>×</button>
          </div>
        )}
        <div className="take-topbar">
          <div className="take-topbar-left">
            <span className="take-course-badge">{test.course?.icon || '📘'} {test.course?.name || 'CBT'}</span>
            <span className="take-title">CBT Practice</span>
          </div>
          <div className="take-topbar-right">
            <button type="button" className="exit-btn" onClick={() => setOverviewOpen(true)}>☰ All questions</button>
            <span className={`strike-display${strikes > 0 ? ' has-strikes' : ''}`}
                  title="Anti-cheat strikes recorded during this test"
                  aria-label={`${strikes} strikes recorded during this test`}>
              {strikeDots.map((i) => (
                <span key={i} className={`strike-dot${i < strikes ? ' hit' : ''}`} />
              ))}
              <span>{strikes}/{MAX_CBT_STRIKES}</span>
              {strikes > 0 && <span>{remainingStrikes} left</span>}
            </span>
            <span className="take-save" role="status">{saveStatus}</span>
            <span className={`timer-pill ${timerClass}`} aria-label="Time remaining">
              <i className="fas fa-clock" aria-hidden="true" />
              {qLeft !== null ? fmtTime(qLeft) : fmtTime(totalLeft)}
            </span>
            <button type="button" className="exit-btn" onClick={() => setExitOpen(true)}>✕ Exit</button>
          </div>
        </div>

        <div className="progress-wrap">
          <div className="progress-inner">
            <div className="progress-bar-track" role="progressbar" aria-valuenow={current + 1} aria-valuemax={totalQ} aria-label="Test progress">
              <div className="progress-bar-fill" style={{ width: `${((current + 1) / Math.max(1, totalQ)) * 100}%` }} />
            </div>
            <span className="progress-label">Question <span className="num">{current + 1}</span> / {totalQ}</span>
          </div>
        </div>

        <div className="take-main">
          <section className="question-card" key={question.id}>
            <button type="button" className={`flag-btn${flagged.includes(question.id) ? ' flagged' : ''}`}
                    onClick={toggleFlag} aria-pressed={flagged.includes(question.id)}>
              🚩{flagged.includes(question.id) ? ' Flagged' : ' Flag'}
            </button>
            <div className="q-card-head">
              <span className="q-num-badge">QUESTION {current + 1}</span>
              <div className="q-meta-chips">
                <span className={`q-meta-chip ${question.difficulty}`}>{question.difficulty}</span>
                {question.topic && <span className="q-meta-chip topic">{question.topic}</span>}
                {test.timing_mode === 'per_question' && question.allocated_seconds > 0 && (
                  <span className="q-meta-chip topic">{question.allocated_seconds}s</span>
                )}
              </div>
            </div>
            <p className="q-text">{question.text}</p>
            <div className="options-list" role="radiogroup" aria-label="Answer choices">
              {LETTERS.map((l, i) => (
                <button key={l} type="button" role="radio" aria-checked={chosen === l}
                        className={`option-btn${chosen === l ? ' selected' : ''}`}
                        style={{ animationDelay: `${0.05 + i * 0.05}s` }}
                        onClick={() => choose(l)}>
                  <span className="opt-letter">{l.toUpperCase()}</span>
                  <span className="opt-body">{question.options[l]}</span>
                </button>
              ))}
            </div>
            <p className="cbt2-muted small" style={{ marginTop: 14 }}>Tap your answer again to clear it. Progress saves automatically.</p>
          </section>
        </div>

        <div className="take-nav">
          <div className="take-nav-inner">
            <button type="button" className="nav-btn nav-btn-prev" disabled={current === 0}
                    onClick={() => setCurrent(Math.max(0, current - 1))}>← Previous</button>
            <div className="q-dots" aria-label="Question navigator">
              {test.questions.map((q, i) => (
                <button key={q.id} type="button"
                        className={`q-dot${i === current ? ' current' : ''}${answers[String(q.id)] ? ' answered' : ''}${flagged.includes(q.id) ? ' flagged' : ''}`}
                        onClick={() => setCurrent(i)} aria-label={`Go to question ${i + 1} of ${totalQ}`}>
                  {i + 1}
                </button>
              ))}
            </div>
            {current < totalQ - 1 ? (
              <button type="button" className="nav-btn nav-btn-next" onClick={() => setCurrent(current + 1)}>Next →</button>
            ) : (
              <button type="button" className="nav-btn nav-btn-submit" onClick={() => setConfirmSubmit(true)}>Submit ✓</button>
            )}
          </div>
        </div>

        {strikes > 0 && !strikeDismissed && !leftScreen && createPortal((
          <div className="cbt-strike-overlay" role="alertdialog" aria-label={`Strike ${strikes} of ${MAX_CBT_STRIKES}`}>
            <div className="cbt-strike-card">
              <h2>⚠ Strike {strikes} of {MAX_CBT_STRIKES}</h2>
              <p className="cbt-strike-msg">{lastStrikeMsg}</p>
              <div className="cbt-strike-dots" aria-label={`${strikes} of ${MAX_CBT_STRIKES} strikes used`}>
                {Array.from({ length: MAX_CBT_STRIKES }, (_, i) => (
                  <span key={i} className={`cbt-strike-dot${i < strikes ? ' hit' : ''}`} />
                ))}
              </div>
              <p className="cbt-strike-remaining">{remainingStrikes} strike{remainingStrikes === 1 ? '' : 's'} remaining</p>
              <p className="cbt-strike-hint">Your answers so far are saved. The test is submitted automatically when the strike count reaches {MAX_CBT_STRIKES}.</p>
              <div className="cbt-strike-actions">
                <button type="button" className="btn btn-secondary" onClick={() => { setStrikeDismissed(true); try { void document.documentElement.requestFullscreen?.().catch(() => {}) } catch { /* unsupported */ } }}>Continue to test</button>
              </div>
            </div>
          </div>
        ), document.body)}

        {leftScreen && createPortal((
          <div className="cbt-leave-overlay" role="alertdialog" aria-label="You left the test screen">
            <div className="cbt-strike-card">
              <h2>🪟 You left the test screen</h2>
              <p className="cbt-strike-msg">The test is still open on this device. Strike tracking is shown here while the screen is away.</p>
              <div className="cbt-strike-dots" aria-label={`${strikes} of ${MAX_CBT_STRIKES} strikes used`}>
                {Array.from({ length: MAX_CBT_STRIKES }, (_, i) => (
                  <span key={i} className={`cbt-strike-dot${i < strikes ? ' hit' : ''}`} />
                ))}
              </div>
              <p className="cbt-strike-remaining">{remainingStrikes} strike{remainingStrikes === 1 ? '' : 's'} remaining</p>
              <p className="cbt-strike-hint">Switch back to the test tab to continue. Each rule broken is logged as a strike.</p>
            </div>
          </div>
        ), document.body)}

        {overviewOpen && createPortal((
          <div className="cbt-overview-scrim" onClick={() => setOverviewOpen(false)}>
            <aside className="cbt-overview" role="dialog" aria-label="All questions" onClick={(e) => e.stopPropagation()}>
              <div className="cbt-overview-head">
                <div>
                  <h2>All questions</h2>
                  <span>{answeredCount} answered · {flagged.length} flagged · {totalQ - answeredCount} left</span>
                </div>
                <button type="button" className="cbt-overview-close" onClick={() => setOverviewOpen(false)} aria-label="Close question list">×</button>
              </div>
              <div className="cbt-overview-list">
                {test.questions.map((q, i) => {
                  const isAnswered = !!answers[String(q.id)]
                  const isFlagged = flagged.includes(q.id)
                  return (
                    <button key={q.id} type="button"
                            className={`cbt-overview-item${i === current ? ' current' : ''}${isAnswered ? ' answered' : ''}${isFlagged ? ' flagged' : ''}`}
                            onClick={() => { setCurrent(i); setOverviewOpen(false) }}
                            aria-label={`Go to question ${i + 1}${isAnswered ? ', answered' : ''}${isFlagged ? ', flagged' : ''}`}>
                      <span className="cbt-overview-num">{isAnswered ? '✓' : i + 1}</span>
                      <span className="cbt-overview-body">
                        <span className="cbt-overview-text">{q.text}</span>
                        <span className="cbt-overview-meta">
                          {q.difficulty}{q.topic ? ` · ${q.topic}` : ''}{isFlagged ? ' · 🚩 flagged' : ''}{i === current ? ' · current' : ''}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="cbt-overview-foot">
                <span>{answeredCount}/{totalQ} answered</span>
                <button type="button" className="nav-btn nav-btn-submit" onClick={() => { setOverviewOpen(false); setConfirmSubmit(true) }}>Submit test</button>
              </div>
            </aside>
          </div>
        ), document.body)}

        {confirmSubmit && (
          <div className="cbt2-modal-scrim" role="dialog" aria-modal="true" aria-labelledby="cbt2-confirm-title">
            <div className="cbt2-modal">
              <h2 id="cbt2-confirm-title">Submit your test?</h2>
              <p>
                You answered <b>{answeredCount} of {totalQ}</b> questions
                {totalQ - answeredCount > 0 && <> — <b>{totalQ - answeredCount} unanswered</b> will score zero</>}
                {flagged.length > 0 && <> · {flagged.length} flagged for review</>}.
              </p>
              {message && <p className="cbt2-error" role="alert">{message}</p>}
              <div className="cbt2-row">
                <button type="button" className="btn btn-secondary" onClick={() => { setMessage(''); setConfirmSubmit(false) }}>Keep going</button>
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void doSubmit()}>
                  {busy ? 'Submitting…' : 'Submit test'}
                </button>
              </div>
            </div>
          </div>
        )}

        {exitOpen && (
          <div className="cbt2-modal-scrim" role="dialog" aria-modal="true" aria-labelledby="cbt2-exit-title">
            <div className="cbt2-modal">
              <h2 id="cbt2-exit-title">Leave this test?</h2>
              <p>Your answers so far are saved. Submitting now grades what you have; abandoning discards this attempt.</p>
              <div className="cbt2-row">
                <button type="button" className="btn btn-secondary" onClick={() => setExitOpen(false)}>Keep going</button>
                <button type="button" className="btn btn-secondary" onClick={() => { setExitOpen(false); resetToSetup() }}>Abandon test</button>
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => { setExitOpen(false); void doSubmit() }}>
                  {busy ? 'Submitting…' : 'Submit & finish'}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    )
  }

  /* ================= PRETEST ================= */
  if (stage === 'pretest' && test) {
    const verseText = test.pretest.verse || ''
    const verseIsArabic = /[؀-ۿ]/.test(verseText)
    const ayahArabic = verseIsArabic ? verseText : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'
    const ayahTranslation = test.pretest.message
      || (!verseIsArabic && verseText ? verseText : 'This test is for your own benefit. Allah sees your effort — be honest with yourself.')
    const estMinutes = test.timing_mode === 'per_question'
      ? Math.max(1, Math.round(test.questions.reduce((s, q) => s + q.allocated_seconds, 0) / 60))
      : (o?.default_minutes ?? 20)
    return (
      <div className="cbt2-wrap pre-page">
        <span className="bg-float f1" aria-hidden="true">📖</span>
        <span className="bg-float f2" aria-hidden="true">🕌</span>
        <span className="bg-float f3" aria-hidden="true">🧠</span>
        <span className="bg-float f4" aria-hidden="true">✨</span>
        <span className="bg-float f5" aria-hidden="true">🎯</span>

        <div className="pre-content">
          <div className="pre-logo" aria-hidden="true">
            <span className="brand-logo has-dark"><img src="/static/images/logo/namets-mark.svg" className="brand-logo__img brand-logo__light" alt="" /><img src="/static/images/logo/namets-mark-light.svg" className="brand-logo__img brand-logo__dark" alt="" /></span>
          </div>

          <div className="ayah-block">
            <div className="ayah-arabic" dir="rtl">{ayahArabic}</div>
            <div className="ayah-translation">{ayahTranslation}</div>
            <span className="ayah-source">Before you begin</span>
          </div>

          {test.course?.instructions && (
            <div className="course-instructions">
              <strong>📌 Course Instructions:</strong> {test.course.instructions}
            </div>
          )}

          <div className="rules-panel">
            <div className="rules-panel-head">
              <div className="rp-icon"><i className="fas fa-shield-alt" aria-hidden="true" /></div>
              <h3>Anti-Cheating Rules</h3>
            </div>
            <ul className="rules-list">
              <li>
                <i className="fas fa-check" aria-hidden="true" />
                <span>The test tries to open in <strong>fullscreen mode</strong>. Stay on this page until you finish.</span>
              </li>
              <li>
                <i className="fas fa-check" aria-hidden="true" />
                <span>Do <strong>not switch tabs</strong> or minimise the window during the test.</span>
              </li>
              <li>
                <i className="fas fa-check" aria-hidden="true" />
                <span>Your answers <strong>save automatically</strong> as you go — even if the page reloads.</span>
              </li>
              <li className="warn">
                <i className="fas fa-exclamation-triangle" aria-hidden="true" />
                <span>
                  <strong>Every rule broken is logged as a strike</strong> (tab switch, leaving fullscreen, copy/paste attempts, right-click, dev tools). After 3 strikes the test is submitted automatically.
                </span>
              </li>
            </ul>
          </div>

          <div className="honesty-card">
            <div className="h-icon" aria-hidden="true">🤲</div>
            <div className="h-text">
              <strong>Take your time, answer sincerely.</strong>
              {' '}This is a self-study test — the only person who benefits from honesty is you.
              Answer with the intention of learning, and Allah will bless your effort.
            </div>
          </div>

          <div className="pre-summary">
            <div className="pre-summary-item">
              <div className="val">{test.course?.icon || '📘'}</div>
              <div className="lbl">{(test.course?.name || 'Course').slice(0, 14)}</div>
            </div>
            <div className="pre-summary-item">
              <div className="val">{test.questions.length}</div>
              <div className="lbl">Questions</div>
            </div>
            <div className="pre-summary-item">
              <div className="val">{estMinutes}</div>
              <div className="lbl">Minutes</div>
            </div>
            <div className="pre-summary-item">
              <div className="val">{test.difficulty.charAt(0).toUpperCase() + test.difficulty.slice(1)}</div>
              <div className="lbl">Difficulty</div>
            </div>
          </div>

          {message && <p className="cbt2-error" role="alert">{message}</p>}

          <div className="start-btn-wrap">
            <button type="button" className="start-btn" disabled={busy || countdown !== null} onClick={beginCountdown}>
              <i className="fas fa-play-circle" aria-hidden="true" /> Begin Test
            </button>
          </div>
          <button type="button" className="pre-back-link" onClick={resetToSetup}>
            <i className="fas fa-arrow-left" aria-hidden="true" /> Back to Setup
          </button>
          <p className="cbt2-muted small" style={{ textAlign: 'center' }}>The clock only starts when you press Begin.</p>
        </div>

        {countdown !== null && (
          <div className="countdown-overlay" role="alertdialog" aria-label={`Test starting in ${countdown}`}>
            <div className="countdown-number" key={countdown}>{countdown}</div>
            <p className="countdown-label">Get ready…</p>
          </div>
        )}
      </div>
    )
  }

  /* ================= SETUP ================= */
  const courseTopics = topics
  const countFill = o ? Math.round(((count - (o.min_count ?? 5)) / Math.max(1, (o.max_count ?? 30) - (o.min_count ?? 5))) * 100) : 0
  return (
    <div className="cbt2-wrap setup-page">
      <div className="setup-progress" aria-hidden="true">
        <span className="sp-step done"><span className="num">✓</span> Home</span>
        <span className="sp-divider active" />
        <span className="sp-step active"><span className="num">2</span> Setup</span>
        <span className="sp-divider" />
        <span className="sp-step"><span className="num">3</span> Test</span>
        <span className="sp-divider" />
        <span className="sp-step"><span className="num">4</span> Results</span>
      </div>

      <section className="setup-card">
        <div className="setup-head">
          <span className="badge">Step 2 of 4</span>
          <h1>Set Up Your Test</h1>
          <p>Choose your preferences. Every test is unique — questions are randomized.</p>
          {o?.pre_test_verse && <p className="cbt2-verse" style={{ marginTop: 10 }}>{o.pre_test_verse}</p>}
        </div>

        {message && <p className="cbt2-error" role="alert">{message}</p>}

        {lastResult && (
          <div className="cbt2-resume" role="status">
            <span>Your last result: <b>{lastResult.course_name}</b> — {lastResult.score}/{lastResult.total} ({Math.round(lastResult.percentage)}%)</span>
            <button type="button" className="btn btn-secondary btn-sm"
                    onClick={() => { setResult(lastResult); setStage('result') }}>View result</button>
          </div>
        )}

        {hostedInfo && (
          <div className="cbt2-resume" role="status">
            <span>🎓 Live test: <b>{hostedInfo.title}</b> · {hostedInfo.course.name} · {hostedInfo.num_questions} questions{hostedInfo.eligible ? ' · you’re on the eligible list ✓' : ''}</span>
          </div>
        )}

        {!data && <p className="cbt2-muted" style={{ textAlign: 'center' }}>Loading courses…</p>}
        {data && !data.enabled && (
          <div className="cbt2-empty">
            <span aria-hidden="true">🧠</span>
            <h3>CBT is currently disabled</h3>
            <p>Practice tests will be back soon, in shaa Allah.</p>
          </div>
        )}

        {data?.enabled && (
          <form onSubmit={startSetup}>
            <div className="setup-section">
              <div className="sec-label"><i className="fas fa-book" aria-hidden="true" /> Choose a Course</div>
              <div className="course-picker" role="radiogroup" aria-label="Choose a course">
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
              <div className="setup-section">
                <div className="sec-label"><i className="fas fa-sliders-h" aria-hidden="true" /> Difficulty</div>
                <div className="chip-group" role="group" aria-label="Difficulty">
                  {([['mixed', '🎲 Mixed'], ['easy', '🟢 Easy'], ['medium', '🟡 Medium'], ['hard', '🔴 Hard']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={difficulty === v}
                            className={`chip-radio${difficulty === v ? ' selected' : ''}`}
                            onClick={() => setDifficulty(v)}>{l}</button>
                  ))}
                </div>
              </div>
            )}

            {o?.allow_topic && courseTopics.length > 0 && (
              <div className="setup-section">
                <div className="sec-label"><i className="fas fa-folder-open" aria-hidden="true" /> Topic (optional)</div>
                <div className="chip-group" role="group" aria-label="Topic">
                  <button type="button" aria-pressed={topic === ''}
                          className={`chip-radio${topic === '' ? ' selected' : ''}`}
                          onClick={() => setTopic('')}>All topics</button>
                  {courseTopics.map((t) => (
                    <button key={t.topic} type="button" aria-pressed={topic === t.topic}
                            className={`chip-radio${topic === t.topic ? ' selected' : ''}`}
                            onClick={() => setTopic(t.topic)}>{t.topic} · {t.count}</button>
                  ))}
                </div>
              </div>
            )}

            <div className="setup-section">
              <div className="sec-label"><i className="fas fa-list-ol" aria-hidden="true" /> Number of Questions</div>
              <div className="count-row">
                <input type="range" className="count-slider" min={o?.min_count ?? 5} max={o?.max_count ?? 30}
                       value={count}
                       style={{ background: `linear-gradient(90deg, #0F3D2E ${countFill}%, #e8edec ${countFill}%)` }}
                       onChange={(e) => setCount(Number(e.target.value))}
                       aria-label="Number of questions" />
                <span className="count-value">{count || 0}</span>
              </div>
              <p className="cr-meta" style={{ marginTop: 8 }}>
                {o ? `${o.min_count}–${o.max_count} questions · ${perQuestion ? `time allocated per question (${perSeconds}s for ${difficulty})` : `${o.default_minutes} minutes fixed total`} · ⏱ about ${estText}` : ''}
              </p>
            </div>

            <div className="setup-section">
              <div className="sec-label"><i className="fas fa-user" aria-hidden="true" /> Your Details</div>
              <div className="field-group">
                <label htmlFor="cbt-name">Full name</label>
                <input id="cbt-name" className="cbt2-input" autoComplete="name" required placeholder="Your full name"
                       value={studentName} onChange={(e) => setStudentName(e.target.value)} />
              </div>
              <div className="field-group">
                <label htmlFor="cbt-email">Email address</label>
                <input id="cbt-email" className="cbt2-input" type="email" autoComplete="email" required placeholder="you@example.com"
                       value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} />
              </div>
              <p className="cbt2-muted small">Used only to label your saved attempt {user ? '(and link it to your signed-in dashboard)' : ''}.</p>
            </div>

            {o?.pre_test_message && <p className="cbt2-note">{o.pre_test_message}</p>}
            <button type="submit" className="btn-start" disabled={busy || !course}>
              <i className="fas fa-play-circle" aria-hidden="true" /> {busy ? 'Preparing your test…' : 'Start Test'}
            </button>
            <Link to="/academics/cbt" className="btn-back">← Back to CBT Home</Link>
          </form>
        )}
      </section>
    </div>
  )
}
