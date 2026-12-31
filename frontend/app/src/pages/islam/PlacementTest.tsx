import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'
import { NEW_RUN, readRun, saveRun, type Run, type Scores } from './placementRun'
import { LEVEL_META } from './studyHubContent'

/**
 * Thirty questions that climb or step down with each answer. The run is kept
 * on this device after every answer, so closing the page loses nothing.
 */
const QUESTIONS = 30

interface Verdict { picked: number; correct: boolean; correctIndex: number; explanation: string; nextLevel: number }

/** The highest level with at least three of four answers right. */
function placeFrom(scores: Scores): number {
  let level = 1
  for (let l = 1; l <= 6; l += 1) {
    const s = scores[l]
    if (s && s.total >= 4 && s.correct / s.total >= 0.75) level = l
  }
  return level
}

export default function PlacementTest({ userId, onPlaced }: {
  userId: string | number
  onPlaced: (level: number) => void
}) {
  const [run, setRun] = useState<Run>(() => readRun(userId) ?? NEW_RUN)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [placed, setPlaced] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)

  const save = useCallback((next: Run | null) => saveRun(userId, next), [userId])

  const ask = useCallback(async (from: Run) => {
    setBusy(true)
    setError('')
    try {
      const { question } = await apiIslam.placementQuestion(from.level, from.seen)
      if (!question) throw new Error('No question returned')
      const next = { ...from, question, seen: [...from.seen, question.id] }
      setVerdict(null)
      setRun(next)
      save(next)
      requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }))
    } catch {
      setError('The next question did not load. Check your connection and try again.')
    } finally { setBusy(false) }
  }, [save])

  useEffect(() => {
    if (!run.question) void ask(run)
    // Only on opening: later questions are asked for by the learner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function answer(picked: number) {
    if (!run.question || verdict || busy) return
    setBusy(true)
    setError('')
    try {
      const r = await apiIslam.placementAnswer(run.question.id, picked, run.level)
      const before = run.scores[run.level] ?? { correct: 0, total: 0 }
      const scores = {
        ...run.scores,
        [run.level]: { correct: before.correct + (r.correct ? 1 : 0), total: before.total + 1 },
      }
      const next = { ...run, scores, asked: run.asked + 1 }
      setRun(next)
      setVerdict({
        picked, correct: r.correct, correctIndex: r.correct_index,
        explanation: r.explanation, nextLevel: r.next_level ?? run.level,
      })
      // Resume on the question after this one.
      save({ ...next, level: r.next_level ?? run.level, question: null })
    } catch {
      setError('Your answer was not sent. Check your connection and choose again.')
    } finally { setBusy(false) }
  }

  async function finish() {
    const level = placeFrom(run.scores)
    setBusy(true)
    setError('')
    try {
      await apiIslam.placementResult(level)
      save(null)
      setPlaced(level)
      onPlaced(level)
    } catch {
      setError('Your level was not saved. Check your connection and try again.')
    } finally { setBusy(false) }
  }

  if (placed) {
    return (
      <div className="hub-test-done" role="status">
        <h3>Start at level {placed}, {LEVEL_META[placed].name}</h3>
        <p>{LEVEL_META[placed].blurb}. You can open any other level whenever you like.</p>
        <Link className="hub-btn" to={`/islam/learn/study-level-${placed}`}>Open level {placed}</Link>
        <button type="button" className="hub-btn is-quiet" onClick={() => {
          setPlaced(null); setRun(NEW_RUN); void ask(NEW_RUN)
        }}>Take it again</button>
      </div>
    )
  }

  const last = run.asked >= QUESTIONS
  return (
    <div className="hub-test">
      <div className="hub-test-bar" role="progressbar" aria-label="Questions answered"
           aria-valuemin={0} aria-valuemax={QUESTIONS} aria-valuenow={run.asked}>
        <i style={{ transform: `scaleX(${run.asked / QUESTIONS})` }} />
      </div>
      <p className="hub-test-count">
        Question {Math.min(QUESTIONS, run.asked + (verdict ? 0 : 1))} of {QUESTIONS}
      </p>
      {run.question ? (
        <>
          <h3 ref={headingRef} tabIndex={-1}>{run.question.text}</h3>
          <div className="hub-test-options">
            {run.question.options.map((option, i) => {
              const state = !verdict ? '' : i === verdict.correctIndex ? ' is-right'
                : i === verdict.picked ? ' is-wrong' : ' is-other'
              return (
                <button key={option} type="button" className={`hub-option${state}`}
                        disabled={busy || Boolean(verdict)} onClick={() => void answer(i)}>
                  {option}
                  {state === ' is-right' && <Icon name="check" size={16} />}
                  {state === ' is-wrong' && <Icon name="close" size={16} />}
                </button>
              )
            })}
          </div>
        </>
      ) : !error && <div className="skeleton hub-test-wait" aria-label="Loading the question" />}
      {verdict && (
        <div className="hub-test-verdict" role="status">
          <strong>{verdict.correct ? 'Correct.' : 'Not quite.'}</strong> {verdict.explanation}
        </div>
      )}
      {error && <p className="hub-error" role="alert">{error}</p>}
      {(verdict || error) && (
        <button type="button" className="hub-btn" disabled={busy} onClick={() => {
          if (last) void finish()
          else if (verdict) void ask({ ...run, level: verdict.nextLevel })
          else if (!run.question) void ask(run)
          else setError('')
        }}>
          {last ? 'See my level' : verdict ? 'Next question' : 'Try again'}
        </button>
      )}
    </div>
  )
}
