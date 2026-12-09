import { useEffect, useState } from 'react'
import { apiIslam, QuizPayload, QuizResult } from '../../lib/islam'
import Icon from './Icon'

/**
 * One lesson quiz. Questions are fetched without answer keys; submission
 * returns the score, the correct choices and each explanation. A pass also
 * completes the lesson server-side, so the XP cannot be lost on refresh.
 */
export default function LessonQuiz({ quizId }: { quizId: number }) {
  const [quiz, setQuiz] = useState<QuizPayload | null>(null)
  const [answers, setAnswers] = useState<number[]>([])
  const [result, setResult] = useState<QuizResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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
          <button type="button" className="islam-btn ghost"
                  onClick={() => { setAnswers([]); setResult(null) }}>
            Try again
          </button>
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

      {error && <p className="text-danger" role="alert">{error}</p>}
    </section>
  )
}
