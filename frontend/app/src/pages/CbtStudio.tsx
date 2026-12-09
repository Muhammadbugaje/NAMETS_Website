import { useEffect, useMemo, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import {
  CbtOverview, CbtQuestionRow, apiAdminCbtOverview, apiAdminCbtQuestions,
  apiToggleCbtCourse, apiToggleCbtQuestion,
} from '../lib/exco'

/**
 * CBT studio (portal): question-bank health at a glance — courses,
 * difficulty mix, per-course bars, low-performing questions, and
 * search/toggles over the bank. Backed by /admin/cbt/* (session or
 * token auth, academics.view_questionbank enforced server-side).
 */
export default function CbtStudio() {
  const [data, setData] = useState<CbtOverview | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [q, setQ] = useState('')
  const [courseId, setCourseId] = useState(0)
  const [difficulty, setDifficulty] = useState('')
  const [questions, setQuestions] = useState<CbtQuestionRow[]>([])
  const [qLoading, setQLoading] = useState(false)

  async function loadOverview() {
    try {
      setData(await apiAdminCbtOverview())
      setError('')
    } catch (e) {
      setError(String(e).includes('403')
        ? 'You do not have permission to run the CBT question bank.'
        : String(e))
    }
  }

  useEffect(() => { void loadOverview() }, [])

  useEffect(() => {
    if (!data) return
    let alive = true
    setQLoading(true)
    const timer = window.setTimeout(() => {
      apiAdminCbtQuestions(q, courseId, difficulty)
        .then((r) => { if (alive) setQuestions(r.results) })
        .catch(() => {})
        .finally(() => { if (alive) setQLoading(false) })
    }, q ? 300 : 0)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [data, q, courseId, difficulty])

  const maxCourseQ = useMemo(
    () => Math.max(1, ...(data?.courses.map((c) => c.questions) ?? [1])), [data])

  async function toggleCourse(id: number, next: boolean, name: string) {
    setNotice('')
    try {
      const r = await apiToggleCbtCourse(id, next)
      setData((d) => d ? {
        ...d,
        courses: d.courses.map((c) => c.id === id ? { ...c, is_active: r.is_active } : c),
      } : d)
      setNotice(`${name} ${r.is_active ? 'is now live for students' : 'is hidden from students'}.`)
    } catch (e) {
      setError(String(e))
    }
  }

  async function toggleQuestion(row: CbtQuestionRow) {
    setNotice('')
    try {
      const r = await apiToggleCbtQuestion(row.id, !row.is_active)
      setQuestions((qs) => qs.map((x) => x.id === row.id ? { ...x, is_active: r.is_active } : x))
      setNotice(`Question ${r.is_active ? 'activated' : 'paused'} — ${row.text.slice(0, 60)}…`)
    } catch (e) {
      setError(String(e))
    }
  }

  if (!data && !error) {
    return <DashboardShell title="CBT Studio"><PageLoading label="Loading the question bank…" /></DashboardShell>
  }

  const s = data?.stats
  const diffTotal = Math.max(1, (data?.difficulty.easy ?? 0) + (data?.difficulty.medium ?? 0) + (data?.difficulty.hard ?? 0))
  const diffPct = (n: number) => Math.round((n / diffTotal) * 100)

  return (
    <DashboardShell title="CBT Studio">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Academics · CBT</span>
          <h1>CBT Studio</h1>
          <p>Question-bank health for every CBT course: what students practise, where they struggle, and what needs review.</p>
        </div>
        <div className="exco-head-actions">
          <span className="exco-chip accent"><i className="fas fa-shield-halved" aria-hidden="true" /> Permission-checked</span>
        </div>
      </div>

      {error && <p className="exco-alert" role="alert">{error}</p>}
      {notice && <p className="exco-notice" role="status">{notice}</p>}

      {data && s && (
        <>
          <div className="exco-stat-row">
            <article><span>Active courses</span><strong>{s.active_courses}</strong><small>of {s.courses} total</small></article>
            <article><span>Active questions</span><strong>{s.active_questions}</strong><small>of {s.questions} in bank</small></article>
            <article><span>Avg correct rate</span><strong>{s.avg_correct_rate ?? '—'}%</strong><small>across all answers</small></article>
            <article className="accent"><span>Needs review</span><strong>{s.needs_review}</strong><small>questions &lt;40% correct</small></article>
          </div>

          <div className="exco-split">
            <section className="exco-panel">
              <div className="exco-panel-head"><div><h2>Difficulty mix</h2><p>Active questions by difficulty.</p></div></div>
              <div
                className="cbt-donut"
                style={{
                  background: `conic-gradient(#1a7f4b 0 ${diffPct(data.difficulty.easy)}%, #c8a951 ${diffPct(data.difficulty.easy)}% ${diffPct(data.difficulty.easy) + diffPct(data.difficulty.medium)}%, #b3423b 0 100%)`,
                }}
                role="img"
                aria-label={`Easy ${data.difficulty.easy}, medium ${data.difficulty.medium}, hard ${data.difficulty.hard}`}
              >
                <span>{diffPct(data.difficulty.easy) + diffPct(data.difficulty.medium) + diffPct(data.difficulty.hard)}%</span>
              </div>
              <div className="cbt-legend">
                <span><i style={{ background: '#1a7f4b' }} /> Easy · {data.difficulty.easy}</span>
                <span><i style={{ background: '#c8a951' }} /> Medium · {data.difficulty.medium}</span>
                <span><i style={{ background: '#b3423b' }} /> Hard · {data.difficulty.hard}</span>
              </div>
            </section>

            <section className="exco-panel">
              <div className="exco-panel-head"><div><h2>Questions per course</h2><p>Active questions, widest first.</p></div></div>
              <div className="cbt-bars">
                {[...data.courses].sort((a, b) => b.questions - a.questions).slice(0, 8).map((c) => (
                  <div key={c.id} className="cbt-bar-row">
                    <span className="cbt-bar-label">{c.icon} {c.name}</span>
                    <span className="cbt-bar-track">
                      <i style={{ width: `${Math.max(3, Math.round((c.questions / maxCourseQ) * 100))}%` }} />
                    </span>
                    <b>{c.questions}</b>
                  </div>
                ))}
                {!data.courses.length && <p className="exco-muted">No CBT courses yet.</p>}
              </div>
            </section>
          </div>

          <section className="exco-panel">
            <div className="exco-panel-head"><div><h2>Courses</h2><p>Toggle visibility for students instantly.</p></div></div>
            <div className="exco-table-wrap">
              <table className="exco-table">
                <thead><tr><th>Course</th><th>Active questions</th><th>Bank total</th><th>Attempts</th><th>Live</th></tr></thead>
                <tbody>
                  {data.courses.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.icon} {c.name}</strong><small>/{c.slug}</small></td>
                      <td>{c.questions}</td>
                      <td>{c.questions_total}</td>
                      <td>{c.attempts}</td>
                      <td>
                        <button type="button" className={`exco-chip-btn${c.is_active ? ' active' : ''}`}
                                onClick={() => toggleCourse(c.id, !c.is_active, c.name)}
                                aria-pressed={c.is_active}>
                          {c.is_active ? 'Live' : 'Hidden'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!data.courses.length && <tr><td colSpan={5} className="exco-muted">No CBT courses configured.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          {data.low_performers.length > 0 && (
            <section className="exco-panel">
              <div className="exco-panel-head">
                <div><h2>Review low performers</h2><p>Answered at least 5 times, correct under 40% — check wording, options or teaching first.</p></div>
                <span className="exco-chip">{data.low_performers.length} flagged</span>
              </div>
              <div className="exco-table-wrap">
                <table className="exco-table">
                  <thead><tr><th>Question</th><th>Course</th><th>Topic</th><th>Difficulty</th><th>Attempts</th><th>Correct</th></tr></thead>
                  <tbody>
                    {data.low_performers.map((r) => (
                      <tr key={r.id}>
                        <td>{r.text}</td>
                        <td>{r.course}</td>
                        <td>{r.topic || '—'}</td>
                        <td><span className={`exco-chip cbt-diff-${r.difficulty}`}>{r.difficulty}</span></td>
                        <td>{r.attempts}</td>
                        <td><span className="exco-meter"><i style={{ width: `${r.correct_pct}%` }} /></span>{r.correct_pct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="exco-panel">
            <div className="exco-section-head">
              <div><h2>Question bank</h2><p>Search and pause questions without leaving the portal.</p></div>
              <div className="exco-head-actions">
                <div className="exco-search">
                  <i className="fas fa-magnifying-glass" aria-hidden="true" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions or topics" aria-label="Search questions" />
                </div>
                <select className="islam-select" value={courseId} onChange={(e) => setCourseId(Number(e.target.value))} aria-label="Filter by course">
                  <option value={0}>All courses</option>
                  {data.courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select className="islam-select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Filter by difficulty">
                  <option value="">All difficulties</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>
            {qLoading ? <PageLoading label="Searching the bank…" /> : (
              <div className="exco-table-wrap">
                <table className="exco-table">
                  <thead><tr><th>Question</th><th>Course</th><th>Topic</th><th>Difficulty</th><th>Correct</th><th>Active</th></tr></thead>
                  <tbody>
                    {questions.map((r) => (
                      <tr key={r.id}>
                        <td>{r.text}</td>
                        <td>{r.course}</td>
                        <td>{r.topic || '—'}</td>
                        <td><span className={`exco-chip cbt-diff-${r.difficulty}`}>{r.difficulty}</span></td>
                        <td>
                          {r.correct_pct == null ? '—' : (<><span className="exco-meter"><i style={{ width: `${r.correct_pct}%` }} /></span>{r.correct_pct}% · {r.attempts} tries</>)}
                        </td>
                        <td>
                          <button type="button" className={`exco-chip-btn${r.is_active ? ' active' : ''}`}
                                  onClick={() => toggleQuestion(r)} aria-pressed={r.is_active}>
                            {r.is_active ? 'Active' : 'Paused'}
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!questions.length && <tr><td colSpan={6} className="exco-muted">No questions match those filters.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </DashboardShell>
  )
}
