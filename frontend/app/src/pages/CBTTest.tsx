import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ExBusy, ExModal, Maths, Spinner } from '../components/cbt/ExamKit'
import { CBTHomeFull, apiCBTFull, apiProfile } from '../lib/api'
import { invalidateCache, useCachedData, userCacheKey } from '../lib/cache'
import { useAuth } from '../lib/auth'
import {
  CbtAnswers, CbtHostedLookup, CbtResult, CbtTestPayload, apiCbtBegin,
  apiCbtStart, apiCbtState, apiCbtSubmit, apiCbtTabSwitch, apiCbtHostedLookup, apiCbtViolation,
  forgetActiveTest, forgetResult, recallActiveTest, recallResult, rememberActiveTest, rememberResult,
} from '../lib/cbt'
import '../styles/CBTTest.css'

type Stage = 'setup' | 'pretest' | 'take' | 'result'

const LETTERS = ['a', 'b', 'c', 'd'] as const
const MAX_CBT_STRIKES = 3
const BAND_META: Record<string, { label: string; message: string; color: string }> = {
  excellent: { label: 'Excellent work', color: '#1a7f4b', message: 'You know this course well.' },
  good: { label: 'Good result', color: '#2f7d6b', message: 'A little revision will take you further.' },
  fair: { label: 'Getting there', color: '#b07d1e', message: 'Go over the questions you missed, then try again.' },
  needs_work: { label: 'Keep practising', color: '#b8483a', message: 'Study the explanations below before the next try.' },
}
const LEVELS = [['mixed', 'Mixed'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] as const
const VIOLATION_TEXT: Record<string, string> = {
  tab_switch: 'You left the test screen.',
  fullscreen_exit: 'You left full screen.',
  copy_attempt: 'Copying is not allowed during a test.',
  paste_attempt: 'Pasting is not allowed during a test.',
  right_click: 'The right-click menu is not allowed during a test.',
  devtools: 'Developer tools are not allowed during a test.',
}

function fmtTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${String(rem).padStart(2, '0')}`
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
  const [editDetails, setEditDetails] = useState(false)
  const [openReview, setOpenReview] = useState<number | null>(null)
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
  const estMinutes = Math.max(1, Math.round(estSeconds / 60))

  const selectedCourse = useMemo(
    () => data?.courses.find((c) => c.slug === course) ?? null, [data, course])
  const topics = selectedCourse?.topics ?? []

  /* ---------------- autosave ---------------- */
  const saveNow = useCallback((keepalive = false) => {
    const t = testRef.current
    if (!t || !t.started_at) return
    setSaveStatus('Saving')
    fetch(`/api/v1/cbt/${t.session_key}/answers`, {
      method: 'POST', credentials: 'same-origin', keepalive,
      headers: {
        Accept: 'application/json', 'Content-Type': 'application/json',
        'X-CSRFToken': csrfCookie(),
      },
      body: JSON.stringify({ answers: answersRef.current, flagged: flaggedRef.current, current_question: currentRef.current + 1 }),
    }).then((r) => {
      if (r.status === 403) setSaveStatus('Time is up. Earlier answers are saved')
      else if (!r.ok) throw new Error(String(r.status))
      else setSaveStatus('Saved')
    }).catch(() => setSaveStatus('Not saved. Trying again'))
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
        setMessage('This reg number is not on the list for this test. Ask your tutor to add you.')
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

  /* The test covers the whole screen, so the page behind must not scroll. */
  useEffect(() => {
    if (stage !== 'take') return
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = overflow }
  }, [stage])

  /* Keyboard: A to D (or 1 to 4) picks an answer, arrows move between questions. */
  const keysRef = useRef<(e: KeyboardEvent) => void>(() => {})
  keysRef.current = (e) => {
    if (stage !== 'take' || !test || e.ctrlKey || e.metaKey || e.altKey) return
    if (overviewOpen || confirmSubmit || exitOpen || document.querySelector('.ex-scrim')) return
    const pick = 'abcd1234'.indexOf(e.key.toLowerCase())
    if (e.key.length === 1 && pick >= 0) choose(LETTERS[pick % 4])
    else if (e.key === 'ArrowRight') setCurrent((i) => Math.min(test.questions.length - 1, i + 1))
    else if (e.key === 'ArrowLeft') setCurrent((i) => Math.max(0, i - 1))
  }
  useEffect(() => {
    const on = (e: KeyboardEvent) => keysRef.current(e)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const answeredCount = Object.values(answers).filter(Boolean).length
  const totalQ = test?.questions.length ?? 0
  const left = totalQ - answeredCount

  /* ================= RESULT ================= */
  if (stage === 'result' && result) {
    const band = BAND_META[result.band] ?? BAND_META.fair
    const matches = {
      all: () => true,
      wrong: (r: CbtResult['review'][number]) => !r.is_correct && !!r.your_answer,
      unanswered: (r: CbtResult['review'][number]) => !r.your_answer,
      flagged: (r: CbtResult['review'][number]) => r.flagged,
      correct: (r: CbtResult['review'][number]) => r.is_correct,
    }
    const tabs = ([['all', 'All'], ['wrong', 'Wrong'], ['unanswered', 'Skipped'], ['flagged', 'Marked'], ['correct', 'Correct']] as const)
      .map(([key, label]) => ({ key, label, n: result.review.filter(matches[key]).length }))
      .filter((x) => x.key === 'all' || x.n > 0)
    const shown = result.review.filter(matches[reviewFilter])
    const wrong = result.review.filter(matches.wrong).length
    const skipped = result.review.filter(matches.unanswered).length
    const bars = [
      ...Object.entries(result.per_topic),
      ...(Object.keys(result.per_difficulty).length > 1 ? Object.entries(result.per_difficulty) : []),
    ].map(([name, v]) => ({ name, ...v, pct: v.total ? Math.round((v.correct / v.total) * 100) : 0 }))
    const ring = 2 * Math.PI * 52
    return (
      <div className="ex ex-result" style={{ '--band': band.color } as CSSProperties}>
        <section className="ex-score">
          <div className="ex-ring" role="img" aria-label={`You scored ${Math.round(result.percentage)} percent`}>
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" />
              <circle cx="60" cy="60" r="52" className="fill" strokeDasharray={ring} strokeDashoffset={ring * (1 - animPct / 100)} />
            </svg>
            <strong>{Math.round(animPct)}%</strong>
          </div>
          <div className="ex-score-text">
            <h1>{band.label}</h1>
            <p>{result.score} of {result.total} correct in {result.course_name}. {band.message}</p>
            {result.expired && <p className="ex-note">You submitted after the time ended, so only answers saved in time were marked.</p>}
            <dl>
              <div><dt>Correct</dt><dd>{result.score}</dd></div>
              <div><dt>Wrong</dt><dd>{wrong}</dd></div>
              <div><dt>Skipped</dt><dd>{skipped}</dd></div>
              <div><dt>Time</dt><dd>{fmtTime(result.time_taken_seconds)}</dd></div>
            </dl>
            <div className="ex-actions">
              {result.allow_retake && <button type="button" className="ex-btn primary" onClick={resetToSetup}>Try another test</button>}
              <Link to="/academics/cbt" className="ex-btn">All courses</Link>
            </div>
          </div>
        </section>

        {result.report && (
          <section className="ex-card"><h2>What to do next</h2><p className="ex-report">{result.report}</p></section>
        )}

        {bars.length > 0 && (
          <section className="ex-card">
            <h2>How you did by topic</h2>
            <ul className="ex-bars">
              {bars.map((b) => (
                <li key={b.name}>
                  <span>{b.name}</span><b>{b.correct} of {b.total}</b>
                  <i className={b.pct < 50 ? 'low' : b.pct < 75 ? 'mid' : ''}><u style={{ width: `${b.pct}%` }} /></i>
                </li>
              ))}
            </ul>
          </section>
        )}

        {result.show_answers ? (
          <section className="ex-card">
            <h2>Your answers</h2>
            <div className="ex-tabs" role="group" aria-label="Show">
              {tabs.map((x) => (
                <button key={x.key} type="button" aria-pressed={reviewFilter === x.key} onClick={() => setReviewFilter(x.key)}>
                  {x.label} <small>{x.n}</small>
                </button>
              ))}
            </div>
            <ol className="ex-review">
              {shown.map((r) => {
                const state = r.is_correct ? 'right' : r.your_answer ? 'wrong' : 'skipped'
                const open = openReview === r.id
                return (
                  <li key={r.id} className={state}>
                    <button type="button" aria-expanded={open} onClick={() => setOpenReview(open ? null : r.id)}>
                      <span className="ex-mark" aria-label={state}>{r.is_correct ? '✓' : r.your_answer ? '✕' : '–'}</span>
                      <span><Maths text={r.text} /></span>
                      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                    {open && (
                      <div className="ex-review-more">
                        {r.your_answer && !r.is_correct && (
                          <p className="yours"><small>You chose</small><Maths text={r.options[r.your_answer as 'a' | 'b' | 'c' | 'd']} /></p>
                        )}
                        <p className="answer"><small>Correct answer</small><Maths text={r.options[r.correct_option as 'a' | 'b' | 'c' | 'd']} /></p>
                        {r.explanation && <p><small>Why</small><Maths text={r.explanation} /></p>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          </section>
        ) : (
          <p className="ex-note">The answers are hidden for this test. Your score is final.</p>
        )}
      </div>
    )
  }

  /* ================= TAKE ================= */
  if (stage === 'take' && test && question) {
    const chosen = answers[String(question.id)]
    const isFlagged = flagged.includes(question.id)
    const timeLeft = qLeft !== null ? qLeft : totalLeft
    const whole = qLeft !== null ? question.allocated_seconds : test.time_limit_seconds
    const frac = whole > 0 ? timeLeft / whole : 1
    const strikesLeft = Math.max(0, MAX_CBT_STRIKES - strikes)
    const strikesText = strikesLeft === 1 ? 'One more and the test is submitted for you.' : `${strikesLeft} more and the test is submitted for you.`
    return createPortal(
      <div className="ex ex-take">
        <header className="ex-top">
          <button type="button" className="ex-icon" onClick={() => setExitOpen(true)} aria-label="Leave the test">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
          </button>
          <span className="ex-top-name"><b>{test.course?.name || 'Practice test'}</b><small role="status">{saveStatus || 'Answers save as you go'}</small></span>
          <span className={`ex-timer${frac <= 0.12 ? ' last' : frac <= 0.3 ? ' low' : ''}`} role="timer" aria-label="Time left">{fmtTime(timeLeft)}</span>
        </header>
        <div className="ex-progress" role="progressbar" aria-valuemin={0} aria-valuenow={answeredCount} aria-valuemax={totalQ} aria-label="Questions answered">
          <i style={{ width: `${(answeredCount / Math.max(1, totalQ)) * 100}%` }} />
        </div>

        <main className="ex-stage" key={question.id}>
          <div className="ex-stage-in">
            <div className="ex-q-head">
              <span>Question {current + 1} of {totalQ}</span>
              <button type="button" aria-pressed={isFlagged} onClick={toggleFlag}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 21V4h11l-2.5 4L17 12H6" fill={isFlagged ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>
                {isFlagged ? 'Marked' : 'Mark for later'}
              </button>
            </div>
            {message && <p className="ex-error" role="alert">{message}</p>}
            <h1 className="ex-q"><Maths text={question.text} /></h1>
            <div className="ex-options" role="radiogroup" aria-label="Answers">
              {LETTERS.map((l) => (
                <button key={l} type="button" role="radio" aria-checked={chosen === l} onClick={() => choose(l)}>
                  <i aria-hidden="true">{l.toUpperCase()}</i><span><Maths text={question.options[l]} /></span>
                </button>
              ))}
            </div>
            {(question.topic || strikes > 0) && (
              <p className="ex-q-foot">{question.topic}{strikes > 0 && <b>{strikes} of {MAX_CBT_STRIKES} warnings used</b>}</p>
            )}
          </div>
        </main>

        <footer className="ex-bottom">
          <button type="button" className="ex-btn" disabled={current === 0} onClick={() => setCurrent(Math.max(0, current - 1))}>Back</button>
          <button type="button" className="ex-btn ex-grid-btn" onClick={() => setOverviewOpen(true)}>
            <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
            {answeredCount} of {totalQ}
          </button>
          {current < totalQ - 1
            ? <button type="button" className="ex-btn primary" onClick={() => setCurrent(current + 1)}>Next</button>
            : <button type="button" className="ex-btn primary" onClick={() => setConfirmSubmit(true)}>Finish</button>}
        </footer>

        {overviewOpen && (
          <ExModal title="All questions" onClose={() => setOverviewOpen(false)}>
            <p className="ex-modal-lead">{answeredCount} answered, {left} left{flagged.length > 0 ? `, ${flagged.length} marked` : ''}</p>
            <div className="ex-cells">
              {test.questions.map((q, i) => {
                const done = !!answers[String(q.id)], mark = flagged.includes(q.id)
                return (
                  <button key={q.id} type="button" className={`${done ? 'done' : ''}${mark ? ' mark' : ''}`} aria-current={i === current || undefined}
                          aria-label={`Question ${i + 1}${done ? ', answered' : ''}${mark ? ', marked' : ''}`}
                          onClick={() => { setCurrent(i); setOverviewOpen(false) }}>{i + 1}</button>
                )
              })}
            </div>
            <div className="ex-modal-actions">
              <button type="button" className="ex-btn primary" onClick={() => { setOverviewOpen(false); setConfirmSubmit(true) }}>Finish test</button>
            </div>
          </ExModal>
        )}
        {confirmSubmit && !busy && (
          <ExModal title="Finish the test?" onClose={() => { setMessage(''); setConfirmSubmit(false) }}>
            <p className="ex-modal-lead">
              {left > 0 ? `${left} of ${totalQ} questions have no answer and will score zero.` : `You answered all ${totalQ} questions.`}
              {flagged.length > 0 && ` You marked ${flagged.length} to look at again.`}
            </p>
            <div className="ex-modal-actions">
              <button type="button" className="ex-btn" onClick={() => { setMessage(''); setConfirmSubmit(false) }}>Keep going</button>
              <button type="button" className="ex-btn primary" onClick={() => void doSubmit()}>Submit answers</button>
            </div>
          </ExModal>
        )}
        {exitOpen && (
          <ExModal title="Leave the test?" onClose={() => setExitOpen(false)}>
            <p className="ex-modal-lead">You can submit what you have now, or throw this attempt away.</p>
            <div className="ex-modal-actions stack">
              <button type="button" className="ex-btn primary" onClick={() => setExitOpen(false)}>Keep going</button>
              <button type="button" className="ex-btn" onClick={() => { setExitOpen(false); void doSubmit() }}>Submit answers</button>
              <button type="button" className="ex-btn danger" onClick={() => { setExitOpen(false); resetToSetup() }}>Throw away attempt</button>
            </div>
          </ExModal>
        )}
        {(leftScreen || (strikes > 0 && !strikeDismissed)) && !busy && (
          <ExModal alert title={`Warning ${Math.max(1, strikes)} of ${MAX_CBT_STRIKES}`}>
            <p className="ex-modal-lead">{VIOLATION_TEXT[lastStrike?.vtype || 'tab_switch'] || 'That is not allowed during a test.'} {strikesText} Your answers are saved.</p>
            <div className="ex-modal-actions">
              <button type="button" className="ex-btn primary" onClick={() => {
                setStrikeDismissed(true)
                try { void document.documentElement.requestFullscreen?.().catch(() => {}) } catch { /* unsupported */ }
              }}>Back to the test</button>
            </div>
          </ExModal>
        )}
        {busy && <ExBusy title="Marking your answers" note="This takes a moment. Keep this page open." />}
      </div>, document.body)
  }

  /* ================= PRETEST ================= */
  if (stage === 'pretest' && test) {
    const minutes = test.timing_mode === 'per_question'
      ? Math.max(1, Math.round(test.questions.reduce((s, q) => s + q.allocated_seconds, 0) / 60))
      : Math.max(1, Math.round((test.time_limit_seconds || (o?.default_minutes ?? 20) * 60) / 60))
    return (
      <div className="ex ex-setup">
        <section className="ex-panel">
          <h1>Ready to start?</h1>
          <p className="ex-lead">{test.course?.name}: {totalQ} questions, about {minutes} {minutes === 1 ? 'minute' : 'minutes'}.</p>
          {message && <p className="ex-error" role="alert">{message}</p>}
          {test.course?.instructions && <p className="ex-note">{test.course.instructions}</p>}
          <ul className="ex-rules">
            <li>The clock starts when you press Begin.</li>
            <li>Answers save as you go, even if the page reloads.</li>
            <li>Stay on this screen. Switching tabs, copying or leaving full screen gives a warning, and the third warning submits the test.</li>
          </ul>
          {(test.pretest.message || test.pretest.verse) && (
            <div className="ex-verse">
              {`${test.pretest.verse || ''}\n${test.pretest.message || ''}`.split('\n').filter((x) => x.trim())
                .map((line, i) => <p key={i} dir="auto">{line}</p>)}
            </div>
          )}
          <div className="ex-actions stick">
            <button type="button" className="ex-btn" onClick={resetToSetup}>Change setup</button>
            <button type="button" className="ex-btn primary" disabled={busy || countdown !== null} onClick={beginCountdown}>Begin</button>
          </div>
        </section>
        {(countdown !== null || busy) && createPortal(
          <div className="ex ex-count" role="alertdialog" aria-label="The test is starting">
            <strong key={countdown ?? 0}>{countdown ?? <Spinner />}</strong>
            <span>{countdown !== null ? 'Take a breath. Bismillah.' : 'Opening your test'}</span>
          </div>, document.body)}
      </div>
    )
  }

  /* ================= SETUP ================= */
  const min = o?.min_count ?? 5
  const max = o?.max_count ?? 30
  const pool = topic ? (topics.find((t) => t.topic === topic)?.count ?? max) : (selectedCourse?.questions ?? max)
  const known = !!studentName.trim() && /\S+@\S+/.test(studentEmail)
  return (
    <div className="ex ex-setup">
      <section className="ex-panel">
        <h1>{hostedInfo ? hostedInfo.title : selectedCourse?.name || 'Set up your test'}</h1>
        {!data && <p className="ex-loading" role="status"><Spinner /> Loading the course</p>}
        {data && !data.enabled && <p className="ex-lead">Practice tests are paused. The academic team will open them again soon.</p>}
        {message && <p className="ex-error" role="alert">{message}</p>}
        {lastResult && !hostedInfo && (
          <p className="ex-last">Last time you scored {Math.round(lastResult.percentage)}%.
            <button type="button" onClick={() => { setResult(lastResult); setStage('result') }}>See that result</button></p>
        )}

        {data?.enabled && (
          <form onSubmit={startSetup}>
            {hostedInfo ? (
              <p className="ex-lead">{hostedInfo.course.name}, {hostedInfo.num_questions} questions. Your tutor has already chosen the settings.</p>
            ) : (
              <>
                <label className="ex-field">
                  <span>Course</span>
                  <select value={course} required onChange={(e) => { setCourse(e.target.value); setTopic('') }}>
                    {!selectedCourse && <option value="">Choose a course</option>}
                    {data.courses.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
                  </select>
                </label>
                {o?.allow_topic && topics.length > 0 && (
                  <label className="ex-field">
                    <span>Topic</span>
                    <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                      <option value="">All topics</option>
                      {topics.map((t) => <option key={t.topic} value={t.topic}>{t.topic} ({t.count})</option>)}
                    </select>
                  </label>
                )}
                {o?.allow_difficulty && (
                  <div className="ex-field" role="group" aria-label="Difficulty">
                    <span>Difficulty</span>
                    <div className="ex-seg">
                      {LEVELS.map(([v, l]) => (
                        <button key={v} type="button" aria-pressed={difficulty === v} onClick={() => setDifficulty(v)}>{l}</button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="ex-field">
                  <span id="ex-count">Questions</span>
                  <div className="ex-stepper" role="group" aria-labelledby="ex-count">
                    <button type="button" aria-label="Fewer questions" disabled={count <= min} onClick={() => setCount((n) => Math.max(min, n - 5))}>−</button>
                    <output aria-live="polite"><b>{count}</b><small>about {estMinutes} min</small></output>
                    <button type="button" aria-label="More questions" disabled={count >= max} onClick={() => setCount((n) => Math.min(max, n + 5))}>+</button>
                  </div>
                  {pool > 0 && pool < count && <small className="ex-hint">Only {pool} are available here, so your test will be shorter.</small>}
                </div>
              </>
            )}

            {known && !editDetails ? (
              <p className="ex-who">Taking this as <b>{studentName}</b><button type="button" onClick={() => setEditDetails(true)}>Change</button></p>
            ) : (
              <>
                <label className="ex-field">
                  <span>Full name</span>
                  <input autoComplete="name" required value={studentName} onFocus={() => setEditDetails(true)} onChange={(e) => setStudentName(e.target.value)} />
                </label>
                <label className="ex-field">
                  <span>Email <em>to label your attempt</em></span>
                  <input type="email" autoComplete="email" required value={studentEmail} onFocus={() => setEditDetails(true)} onChange={(e) => setStudentEmail(e.target.value)} />
                </label>
              </>
            )}

            <div className="ex-actions stick">
              <Link to="/academics/cbt" className="ex-btn">Back</Link>
              <button type="submit" className="ex-btn primary" disabled={busy || !course}>Get my questions</button>
            </div>
          </form>
        )}
      </section>
      {busy && <ExBusy title="Choosing your questions" note={selectedCourse?.name} />}
    </div>
  )
}
