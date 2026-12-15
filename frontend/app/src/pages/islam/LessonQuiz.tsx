import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiIslam, QuizResult, QuizStartResponse } from '../../lib/islam'
import { useAuth } from '../../lib/auth'
import Icon from './Icon'

/**
 * Variable-length lesson quiz.
 *
 * Question count depends on chapter difficulty (easy 10 / medium 15 / hard
 * 25). Pass mark is 65%. Previously-asked question IDs are excluded so
 * retakes serve new questions with little repetition. A pass completes the
 * lesson server-side so the XP cannot be lost on refresh.
 */
interface Props {
  moduleSlug: string
  unitSlug: string
  next?: { href: string; label: string } | null
}

const DIFFICULTY_LABEL: Record<string, string> = {
  easy: 'Easy',
  medium: 'Intermediate',
  hard: 'Hard',
}

export default function LessonQuiz({ moduleSlug, unitSlug, next }: Props) {
  const { user, ready } = useAuth()
  const [started, setStarted] = useState<QuizStartResponse | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const [seenIds, setSeenIds] = useState<number[]>([])
  const [result, setResult] = useState<QuizResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [celebrate, setCelebrate] = useState(false)
  const [retakes, setRetakes] = useState(0)
  const [pieces, setPieces] = useState<{ left: number; delay: number; dur: number; color: string }[]>([])
  const celebrateTimer = useRef(0)

  useEffect(() => () => window.clearTimeout(celebrateTimer.current), [])

  /* Fetch a fresh batch of questions, excluding any we have already asked. */
  async function startQuiz() {
    setBusy(true); setError(''); setResult(null); setCelebrate(false)
    try {
      const s = await apiIslam.quizStart(moduleSlug, unitSlug)
      setSeenIds((prev) => [...new Set([...prev, ...s.question_ids])])
      setStarted(s)
    } catch (e) {
      setError(String(e))
    } finally { setBusy(false) }
  }

  useEffect(() => {
    if (user) void startQuiz()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  async function submit() {
    if (!started) return
    setBusy(true); setError('')
    try {
      const r = await apiIslam.submitQuiz(started.quiz_id, answers, started.question_ids)
      setResult(r)
      if (r.passed) {
        window.dispatchEvent(new CustomEvent('namets:unit-completed', {
          detail: { module: moduleSlug, unit: unitSlug },
        }))
        const colors = ['#0f3d2e', '#c8a951', '#2d7d5a', '#e6d39a', '#7fc8a9']
        setPieces(Array.from({ length: 26 }, () => ({
          left: Math.random() * 100,
          delay: Math.random() * 250,
          dur: 900 + Math.random() * 700,
          color: colors[Math.floor(Math.random() * colors.length)],
        })))
        setCelebrate(true)
        window.clearTimeout(celebrateTimer.current)
        celebrateTimer.current = window.setTimeout(() => setCelebrate(false), 1500)
      }
    } catch (e) {
      setError(String(e))
    } finally { setBusy(false) }
  }

  function retake() {
    if (busy) return
    setResult(null); setAnswers([]); setCelebrate(false)
    setRetakes((n) => n + 1)
    void startQuiz()
  }

  const isExamUnit = /^level-\d+-exam$/.test(unitSlug)

  if (!ready) {
    return <div className="skeleton" style={{ height: 220, marginBottom: 16 }} />
  }
  if (!user) {
    return (
      <section className="lesson-quiz lesson-quiz-gate">
        <div className="lesson-quiz-head">
          <span className="islam-chip accent"><Icon name="graduation" size={12} /> {isExamUnit ? 'Level exam' : 'Lesson quiz'}</span>
          <h2>{isExamUnit ? 'Sit the level exam' : 'Check what stayed with you'}</h2>
          <p>
            {isExamUnit
              ? 'A fixed paper drawn from this level\'s lessons. The pass mark is 80%. Unlimited retakes.'
              : 'Six questions drawn from this lesson, with an explanation for each. Pass mark 65%; retakes draw fresh items first.'}
          </p>
        </div>
        <div className="lesson-quiz-gate-body">
          <p>
            Sign in to take the quiz and have your score, XP and retakes saved to
            your profile. You can also mark the lesson complete without it.
          </p>
          <Link to="/login" className="islam-btn primary">
            Sign in to take the quiz <Icon name="arrow-right" size={15} />
          </Link>
        </div>
      </section>
    )
  }
  if (error && !started) {
    return (
      <div className="studyhub-error" role="alert">
        {/401|unauthor/i.test(error) ? (
          <>Your session has expired. <Link to="/login">Sign in again</Link> to take the quiz.</>
        ) : error}
      </div>
    )
  }
  if (!started) {
    return <div className="skeleton" style={{ height: 220, marginBottom: 16 }} />
  }

  const { questions, question_count, difficulty, pass_mark } = started
  if (!questions.length) return null

  const percentage = result ? result.percentage : 0
  const failed = result && !result.passed
  const canRetake = failed && retakes < 5

  return (
    <section className="lesson-quiz">
      <div className="lesson-quiz-head">
        <span className="islam-chip accent">
          <Icon name="sparkle" size={12} /> Lesson quiz
        </span>
        <h2>{started.title}</h2>
        <p>
          <span>{question_count} question{question_count === 1 ? '' : 's'}</span>
          {' · '}
          <span style={{ fontWeight: 800, color: DIFFICULTY_LABEL[difficulty] ? '#0f3d2e' : 'inherit' }}>
            {isExamUnit ? 'Level exam' : (DIFFICULTY_LABEL[difficulty] ?? difficulty)}
          </span>
          {' · pass mark '}
          <span style={{ fontWeight: 800, color: '#b07d1e' }}>
            {isExamUnit ? `${Math.ceil(question_count * pass_mark / 100)}/${question_count} (${pass_mark}%)` : `${pass_mark}%`}
          </span>
          {retakes > 0 && ` · retake ${retakes}`}
        </p>
      </div>

      {questions.map((q, index) => {
        const review = result?.review.find((row) => row.question === q.id)
        return (
          <div
            key={q.id}
            role="group"
            aria-labelledby={`q-${q.id}-prompt`}
            className={`lesson-question${review ? (review.correct ? ' is-correct' : ' is-wrong') : ''}`}
          >
            <div className="lesson-q-head" id={`q-${q.id}-prompt`}>
              <span className="lesson-q-num">{index + 1}</span>
              <span>{q.text}</span>
            </div>
            <div className="lesson-options">
              {q.options.map((option, optionIndex) => {
                const chosen = answers[index] === optionIndex
                const correct = review?.correct_index === optionIndex
                const isWrongPick = review && chosen && !review.correct
                return (
                  <label key={optionIndex}
                         className={`lesson-option${chosen ? ' chosen' : ''}${review && correct ? ' correct' : ''}${review && isWrongPick ? ' wrong' : ''}`}>
                    <input
                      type="radio"
                      name={`q-${q.id}`}
                      checked={chosen}
                      disabled={Boolean(result)}
                      onChange={() => {
                        const next = [...answers]
                        next[index] = optionIndex
                        setAnswers(next)
                      }}
                    />
                    <span className="lesson-option-letter">{String.fromCharCode(65 + optionIndex)}</span>
                    <span>{option}</span>
                  </label>
                )
              })}
            </div>
            {review?.explanation && (
              <p className="lesson-explanation"><Icon name="info" size={14} /> {review.explanation}</p>
            )}
            {review?.section && (
              <button
                type="button"
                className="lesson-explanation-revisit"
                onClick={() => {
                  const heads = Array.from(document.querySelectorAll('.lesson-block h2'))
                  const head = heads.find((h) => (h.textContent || '').trim() === review.section)
                  head?.closest('.lesson-block')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              >
                Revisit “{review.section}” <Icon name="chevron-up" size={12} />
              </button>
            )}
          </div>
        )
      })}

      {result ? (
        <div className={`lesson-quiz-result${result.passed ? ' passed' : ' failed'}`}>
          <div>
            <strong>{result.passed ? 'Passed' : 'Not yet'} — {result.score}/{result.total} ({result.percentage}%)</strong>
            <span>
              {result.passed
                ? 'This lesson is marked complete and your XP has been added.'
                : `You need ${pass_mark}% to pass. Review the explanations and try again.`}
            </span>
          </div>
          <div className="lesson-quiz-result-actions">
            {result.passed && next && (
              <Link to={next.href} className="islam-btn primary lesson-quiz-next">
                Next: {next.label} <Icon name="arrow-right" size={16} />
              </Link>
            )}
            {canRetake && (
              <button type="button" className="islam-btn ghost" onClick={retake} disabled={busy}>
                Retake with new questions <Icon name="arrow-right" size={16} />
              </button>
            )}
            {!result.passed && !canRetake && (
              <button type="button" className="islam-btn ghost" onClick={() => { setAnswers([]); setResult(null); void startQuiz() }} disabled={busy}>
                Try again
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="lesson-quiz-actions">
          <span>{answers.filter((a) => a !== undefined).length}/{questions.length} answered</span>
          <button type="button" className="islam-btn primary" disabled={busy || answers.length < questions.length}
                  onClick={submit}>
            {busy ? 'Checking…' : 'Submit quiz'} <Icon name="arrow-right" size={15} />
          </button>
        </div>
      )}

      {celebrate && (
        <div className="masha-overlay" aria-hidden="true">
          {pieces.map((piece, i) => (
            <span key={i} className="confetti-piece"
                  style={{ left: `${piece.left}%`, background: piece.color, animationDelay: `${piece.delay}ms`, animationDuration: `${piece.dur}ms` }} />
          ))}
          <div className="masha-text">Masha Allah!</div>
        </div>
      )}

      {error && <p className="text-danger" role="alert">{error}</p>}
    </section>
  )
}
