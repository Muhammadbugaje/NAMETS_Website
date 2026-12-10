import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiIslam, QuizPayload, QuizResult } from '../../lib/islam'
import Icon from './Icon'

/**
 * One lesson quiz. Questions are fetched without answer keys; submission
 * returns the score, the correct choices and each explanation. A pass also
 * completes the lesson server-side, so the XP cannot be lost on refresh.
 */
export default function LessonQuiz({ quizId, next }: {
  quizId: number
  next?: { href: string; label: string } | null
}) {
  const [quiz, setQuiz] = useState<QuizPayload | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const [result, setResult] = useState<QuizResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [celebrate, setCelebrate] = useState(false)
  const [pieces, setPieces] = useState<{ left: number; delay: number; dur: number; color: string }[]>([])
  const celebrateTimer = useRef(0)

  useEffect(() => () => window.clearTimeout(celebrateTimer.current), [])

  useEffect(() => {
    let alive = true
    apiIslam.quiz(quizId)
      .then((payload) => { if (alive) setQuiz(payload) })
      .catch((e) => { if (alive) setError(String(e)) })
    return () => { alive = false }
  }, [quizId])

  async function submit() {
    if (!quiz) return
    setBusy(true)
    setError('')
    try {
      const r = await apiIslam.submitQuiz(quiz.id, answers)
      setResult(r)
      if (r.passed && r.total > 0 && r.score === r.total) {
        // Every answer right: a brief, light celebration — then it's gone.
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
    } finally {
      setBusy(false)
    }
  }

  if (error && !quiz) return null
  if (!quiz) {
    return <div className="skeleton" style={{ height: 220, marginBottom: 16 }} />
  }
  if (!quiz.questions.length) return null

  return (
    <section className="lesson-quiz">
      <div className="lesson-quiz-head">
        <span className="islam-chip accent"><Icon name="sparkle" size={12} /> Lesson quiz</span>
        <h2>{quiz.title}</h2>
        <p>
          {quiz.questions.length} question{quiz.questions.length === 1 ? '' : 's'} ·
          {' '}pass mark {quiz.pass_mark}%
          {quiz.time_limit_minutes ? ` · ${quiz.time_limit_minutes} min` : ''}
        </p>
      </div>

      {quiz.questions.map((q, index) => {
        const review = result?.review.find((row) => row.question === q.id)
        return (
          <fieldset key={q.id} className={`lesson-question${review ? (review.correct ? ' is-correct' : ' is-wrong') : ''}`}>
            <legend><span className="lesson-q-num">{index + 1}</span>{q.text}</legend>
            <div className="lesson-options">
              {q.options.map((option, optionIndex) => {
                const chosen = answers[index] === optionIndex
                const correct = review?.correct_index === optionIndex
                return (
                  <label key={optionIndex}
                         className={`lesson-option${chosen ? ' chosen' : ''}${result && correct ? ' correct' : ''}${result && chosen && !correct ? ' wrong' : ''}`}>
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
          </fieldset>
        )
      })}

      {result ? (
        <div className={`lesson-quiz-result${result.passed ? ' passed' : ' failed'}`}>
          <div>
            <strong>{result.passed ? 'Passed' : 'Not yet'} — {result.score}/{result.total} ({result.percentage}%)</strong>
            <span>
              {result.passed
                ? 'This lesson is marked complete and your XP has been added.'
                : `You need ${result.pass_mark}% to pass. Review the explanations and try again.`}
            </span>
          </div>
          <div className="lesson-quiz-result-actions">
            {result.passed && next && (
              <Link to={next.href} className="islam-btn primary lesson-quiz-next">
                Next: {next.label} <Icon name="arrow-right" size={16} />
              </Link>
            )}
            <button type="button" className="islam-btn ghost"
                    onClick={() => { setAnswers([]); setResult(null) }}>
              Try again
            </button>
          </div>
        </div>
      ) : (
        <div className="lesson-quiz-actions">
          <span>{answers.filter((a) => a !== undefined).length}/{quiz.questions.length} answered</span>
          <button type="button" className="islam-btn primary" disabled={busy}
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
