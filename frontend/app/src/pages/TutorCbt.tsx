import { useCallback, useEffect, useRef, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import {
  EligibilityRow, HostedTest, ImportPreviewRow, MonitorPayload, TutorCbtCourse,
  TutorQuestion, apiCreateHostedTest, apiEligibilityEnrolled, apiEligibilityImport,
  apiEligibilityList, apiEligibilityManual, apiEligibilityRemove, apiExportTutorQuestions,
  apiForceSubmit, apiHostedMonitor, apiSetHostedStatus, apiToggleTutorQuestion,
  apiTutorCbtCourses, apiTutorCbtQuestions, apiTutorHostedList, apiTutorImportConfirm,
  apiTutorImportPreview, apiTutorImportTemplate,
} from '../lib/tutorCbt'
import '../styles/TutorCbt.css'

function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [columns.join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\n')
}

function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 800)
}

function downloadBase64(filename: string, b64: string) {
  const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 800)
}

const STATUS_LABEL: Record<string, string> = {
  live: 'Live', done: 'Submitted', not_started: 'Not started',
}

export default function TutorCbt() {
  const [courses, setCourses] = useState<TutorCbtCourse[]>([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [courseId, setCourseId] = useState(0)

  const [questions, setQuestions] = useState<TutorQuestion[]>([])
  const [qSearch, setQSearch] = useState('')
  const [qDiff, setQDiff] = useState('')

  const [preview, setPreview] = useState<{ key: string; rows: ImportPreviewRow[]; summary: { total: number; valid: number; invalid: number } } | null>(null)
  const [importBusy, setImportBusy] = useState(false)
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const eligInputRef = useRef<HTMLInputElement | null>(null)

  const [hostedList, setHostedList] = useState<HostedTest[]>([])
  const [hostedId, setHostedId] = useState(0)
  const [eligibility, setEligibility] = useState<EligibilityRow[]>([])
  const [monitor, setMonitor] = useState<MonitorPayload | null>(null)
  const [autoRefresh, setAutoRefresh] = useState(true)

  const [form, setForm] = useState({
    title: '', difficulty: 'mixed', numQuestions: 10, duration: '',
    opensAt: '', closesAt: '', instructions: '',
  })
  const [manual, setManual] = useState({ reg: '', name: '', email: '', school: '', extra: 0 })

  const selectedCourse = courses.find((c) => c.id === courseId) ?? null
  const selectedHosted = hostedList.find((h) => h.id === hostedId) ?? hostedList.find((h) => h.id === monitor?.test.id) ?? null

  const loadCourses = useCallback(async () => {
    try {
      const r = await apiTutorCbtCourses()
      setCourses(r.results)
      setIsAdmin(r.is_admin)
      setCourseId((cur) => cur || r.results[0]?.id || 0)
      setError('')
    } catch (e) {
      setError(String(e).includes('401') ? 'Please sign in to open the Tutor CBT Studio.' : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadHosted = useCallback(async () => {
    try {
      const r = await apiTutorHostedList()
      setHostedList(r.results)
      setHostedId((cur) => cur || r.results[0]?.id || 0)
    } catch { /* keep silent */ }
  }, [])

  const loadQuestions = useCallback(async () => {
    if (!courseId) { setQuestions([]); return }
    try {
      const r = await apiTutorCbtQuestions(courseId, qSearch, qDiff)
      setQuestions(r.results)
    } catch (e) {
      setError(String(e))
    }
  }, [courseId, qSearch, qDiff])

  const loadEligibility = useCallback(async () => {
    if (!hostedId) { setEligibility([]); return }
    try {
      const r = await apiEligibilityList(hostedId)
      setEligibility(r.results)
    } catch { /* keep silent */ }
  }, [hostedId])

  const loadMonitor = useCallback(async () => {
    if (!hostedId) { setMonitor(null); return }
    try {
      const r = await apiHostedMonitor(hostedId)
      setMonitor(r)
      setHostedList((list) => list.map((h) => h.id === r.test.id ? r.test : h))
    } catch { /* keep silent */ }
  }, [hostedId])

  useEffect(() => { void loadCourses(); void loadHosted() }, [loadCourses, loadHosted])
  useEffect(() => { void loadQuestions() }, [loadQuestions])
  useEffect(() => { void loadEligibility(); void loadMonitor() }, [loadEligibility, loadMonitor])

  useEffect(() => {
    if (!autoRefresh || !hostedId) return
    const id = window.setInterval(() => { void loadMonitor() }, 5000)
    return () => window.clearInterval(id)
  }, [autoRefresh, hostedId, loadMonitor])

  async function downloadTemplate() {
    setNotice('')
    try {
      const t = await apiTutorImportTemplate()
      downloadBase64(t.filename, t.content_base64)
      setNotice('Template downloaded — fill one question per row, then upload it back below.')
    } catch (e) { setError(String(e)) }
  }

  async function onImportFile(file: File | undefined) {
    if (!file || !courseId) return
    setImportBusy(true); setError(''); setNotice('')
    try {
      const r = await apiTutorImportPreview(courseId, file)
      setPreview({ key: r.preview_key, rows: r.rows, summary: r.summary })
      setNotice(`Preview ready: ${r.summary.valid} valid, ${r.summary.invalid} to fix in ${r.course}. Nothing is saved yet.`)
    } catch (e) {
      setError(String(e).replace(/^Error:\s*/, ''))
    } finally { setImportBusy(false) }
  }

  async function confirmImport() {
    if (!preview) return
    setImportBusy(true)
    try {
      const r = await apiTutorImportConfirm(preview.key)
      setNotice(`Imported ${r.created} questions into ${r.course}. Students can practise them right away.`)
      setPreview(null)
      await loadQuestions()
      await loadCourses()
    } catch (e) { setError(String(e)) } finally { setImportBusy(false) }
  }

  async function exportQuestions() {
    if (!courseId) return
    try {
      const r = await apiExportTutorQuestions(courseId)
      downloadText(`cbt-questions-${selectedCourse?.slug || courseId}.csv`,
        toCsv(r.rows, ['question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct', 'difficulty', 'topic', 'explanation', 'is_active']))
    } catch (e) { setError(String(e)) }
  }

  async function toggleQuestion(row: TutorQuestion) {
    try {
      const r = await apiToggleTutorQuestion(row.id, !row.is_active)
      setQuestions((qs) => qs.map((x) => x.id === row.id ? { ...x, is_active: r.is_active } : x))
    } catch (e) { setError(String(e)) }
  }

  async function createHosted() {
    setError(''); setNotice('')
    if (!form.title.trim()) { setError('Give the test a title first.'); return }
    try {
      const r = await apiCreateHostedTest({
        title: form.title.trim(), course_id: courseId, difficulty: form.difficulty,
        num_questions: form.numQuestions,
        duration_minutes: form.duration ? Number(form.duration) : null,
        opens_at: form.opensAt || null, closes_at: form.closesAt || null,
        instructions: form.instructions,
      })
      setHostedList((list) => [r.test, ...list])
      setHostedId(r.test.id)
      setNotice(`Hosted test created (draft). Share code ${r.test.access_code} with your class, add the eligible list, then press Start.`)
      setForm({ title: '', difficulty: 'mixed', numQuestions: 10, duration: '', opensAt: '', closesAt: '', instructions: '' })
    } catch (e) { setError(String(e).replace(/^Error:\s*/, '')) }
  }

  async function setStatus(h: HostedTest, status: HostedTest['status']) {
    setError(''); setNotice('')
    try {
      const r = await apiSetHostedStatus(h.id, status)
      setHostedList((list) => list.map((x) => x.id === h.id ? r.test : x))
      setNotice(status === 'live' ? `${h.title} is LIVE — students can join with code ${h.access_code}.` : `${h.title} is now ${status}.`)
      void loadMonitor()
    } catch (e) { setError(String(e).replace(/^Error:\s*/, '')) }
  }

  async function onEligibilityFile(file: File | undefined) {
    if (!file || !hostedId) return
    setError(''); setNotice('')
    try {
      const r = await apiEligibilityImport(hostedId, file)
      setNotice(`Eligible list updated: ${r.rows} reg numbers in file, ${r.added} new added (${r.eligible_count} total).` +
        (r.unknown_count ? ` ${r.unknown_count} reg number(s) have no NAMETS account yet — they can still sit once listed: ${r.unknown.join(', ')}` : ''))
      await loadEligibility()
      await loadHosted()
    } catch (e) { setError(String(e).replace(/^Error:\s*/, '')) }
  }

  async function addEnrolled() {
    if (!hostedId) return
    setError(''); setNotice('')
    try {
      const r = await apiEligibilityEnrolled(hostedId)
      setNotice(`Added ${r.added} enrolled students from ${r.course} (${r.eligible_count} eligible total${r.skipped_no_reg ? `, ${r.skipped_no_reg} skipped without a reg number` : ''}).`)
      await loadEligibility(); await loadHosted()
    } catch (e) { setError(String(e).replace(/^Error:\s*/, '')) }
  }

  async function addManual() {
    if (!hostedId || !manual.reg.trim()) { setError('Type a registration number first.'); return }
    setError('')
    try {
      await apiEligibilityManual(hostedId, {
        reg_number: manual.reg, full_name: manual.name, email: manual.email,
        school: manual.school, extra_minutes: manual.extra,
      })
      setManual({ reg: '', name: '', email: '', school: '', extra: 0 })
      await loadEligibility(); await loadHosted()
    } catch (e) { setError(String(e)) }
  }

  function exportEligibility() {
    downloadText(`eligible-${selectedHosted?.access_code || hostedId}.csv`,
      toCsv(eligibility as unknown as Record<string, unknown>[], ['reg_number', 'full_name', 'email', 'school', 'extra_minutes', 'source']))
  }

  function exportResults() {
    if (!monitor) return
    downloadText(`results-${monitor.test.access_code}.csv`, toCsv(
      monitor.rows.map((r) => ({
        reg_number: r.reg_number, name: r.name, email: r.email, school: r.school,
        status: r.status, answered: r.answered, total: r.total,
        current_question: r.current_question, tab_switches: r.tab_switches,
        score: r.score ?? '', total_score: r.total_score ?? '', percentage: r.percentage ?? '',
        started_at: r.started_at ?? '', submitted_at: r.submitted_at ?? '',
      })) as unknown as Record<string, unknown>[],
      ['reg_number', 'name', 'email', 'school', 'status', 'answered', 'total', 'current_question', 'tab_switches', 'score', 'total_score', 'percentage', 'started_at', 'submitted_at']))
  }

  async function forceSubmit(attemptId: number) {
    try {
      await apiForceSubmit(hostedId, attemptId)
      setNotice('That attempt has been submitted and graded.')
      await loadMonitor(); await loadHosted()
    } catch (e) { setError(String(e).replace(/^Error:\s*/, '')) }
  }

  if (loading) {
    return <DashboardShell title="Tutor CBT Studio"><PageLoading label="Loading your courses…" /></DashboardShell>
  }

  return (
    <DashboardShell title="Tutor CBT Studio">
      <div className="tutorcbt-page">
        <div className="tutorcbt-hero namets-glass">
          <div>
            <span className="tutorcbt-eyebrow">🧠 Tutor CBT Studio</span>
            <h1>Your questions. Your class. Your results.</h1>
            <p>Import questions from Excel, host a live test for your class, watch students answer in real time, then export the scores for your records. You only ever see courses you teach{isAdmin ? ' — and as an admin, every course' : ''}.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => void downloadTemplate()}>⬇ Download import template (.xlsx)</button>
        </div>

        {error && <p className="tutorcbt-alert" role="alert">{error}</p>}
        {notice && <p className="tutorcbt-notice" role="status">{notice}</p>}

        {!courses.length && (
          <section className="glass-card"><div className="card-body tutorcbt-empty">
            <span aria-hidden="true">🧑‍🏫</span>
            <h3>No CBT courses linked to you yet</h3>
            <p>You appear as a tutor on a general course, but no CBT course is linked to it yet. Ask an admin to link the CBT course (Django admin → CBT Course → Course), or your matches will show here automatically.</p>
          </div></section>
        )}

        {courses.length > 0 && (
          <>
            <section className="glass-card" aria-label="Your courses">
              <div className="card-body">
                <h2 className="tutorcbt-h">My CBT courses</h2>
                <div className="tutorcbt-courses">
                  {courses.map((c) => (
                    <button key={c.id} type="button" aria-pressed={courseId === c.id}
                            className={`tutorcbt-course${courseId === c.id ? ' selected' : ''}`}
                            onClick={() => setCourseId(c.id)}>
                      <span className="tutorcbt-course-icon" aria-hidden="true">{c.icon}</span>
                      <span>
                        <strong>{c.name}</strong>
                        <small>{c.questions} active questions{c.general_course ? ` · ${c.general_course}` : ''} · {c.hosted_count} hosted</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="glass-card" aria-label="Question bank">
              <div className="card-body">
                <div className="tutorcbt-panel-head">
                  <div>
                    <h2 className="tutorcbt-h">Question bank — {selectedCourse?.name}</h2>
                    <p className="card-desc">Pause a question and it disappears from student tests instantly.</p>
                  </div>
                  <div className="tutorcbt-row">
                    <label className="tutorcbt-search">
                      <span className="sr-only">Search questions</span>
                      <input value={qSearch} onChange={(e) => setQSearch(e.target.value)} placeholder="Search questions…" />
                    </label>
                    <select className="tutorcbt-select" value={qDiff} onChange={(e) => setQDiff(e.target.value)} aria-label="Filter by difficulty">
                      <option value="">All difficulties</option>
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void exportQuestions()}>⬇ Export questions (CSV)</button>
                  </div>
                </div>
                <div className="tutorcbt-tablewrap">
                  <table className="tutorcbt-table">
                    <thead><tr><th>Question</th><th>Topic</th><th>Difficulty</th><th>Correct</th><th>Active</th></tr></thead>
                    <tbody>
                      {questions.map((r) => (
                        <tr key={r.id}>
                          <td>{r.text}</td>
                          <td>{r.topic || '—'}</td>
                          <td><span className={`tutorcbt-chip diff-${r.difficulty}`}>{r.difficulty}</span></td>
                          <td>{r.correct_pct == null ? '—' : `${r.correct_pct}% · ${r.attempts} tries`}</td>
                          <td>
                            <button type="button" className={`tutorcbt-toggle${r.is_active ? ' on' : ''}`}
                                    aria-pressed={r.is_active} onClick={() => void toggleQuestion(r)}>
                              {r.is_active ? 'Active' : 'Paused'}
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!questions.length && <tr><td colSpan={5} className="tutorcbt-muted">No questions yet — import some below.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section className="glass-card" aria-label="Import questions">
              <div className="card-body">
                <h2 className="tutorcbt-h">Import questions from Excel</h2>
                <p className="card-desc">Download the template, fill one question per row (with the correct answer), upload it back — you’ll preview every row and fix errors <b>before</b> anything is saved.</p>
                <div className="tutorcbt-row">
                  <button type="button" className="btn btn-secondary" onClick={() => void downloadTemplate()}>⬇ Template (.xlsx)</button>
                  <button type="button" className="btn btn-primary" disabled={importBusy} onClick={() => importInputRef.current?.click()}>
                    {importBusy ? 'Working…' : 'Upload & preview'}
                  </button>
                  <input ref={importInputRef} type="file" accept=".xlsx,.xlsm,.csv" className="sr-only"
                         aria-label="Upload questions file"
                         onChange={(e) => { void onImportFile(e.target.files?.[0]); e.target.value = '' }} />
                  <span className="tutorcbt-muted">into <b>{selectedCourse?.name}</b></span>
                </div>
                {preview && (
                  <div className="tutorcbt-preview">
                    <div className="tutorcbt-row between">
                      <strong>Preview: {preview.summary.valid} valid · {preview.summary.invalid} to fix (of {preview.summary.total})</strong>
                      <span className="tutorcbt-row">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPreview(null)}>Discard</button>
                        <button type="button" className="btn btn-primary btn-sm" disabled={importBusy || !preview.summary.valid} onClick={() => void confirmImport()}>
                          {importBusy ? 'Importing…' : `Import ${preview.summary.valid} questions`}
                        </button>
                      </span>
                    </div>
                    <div className="tutorcbt-tablewrap">
                      <table className="tutorcbt-table">
                        <thead><tr><th>Line</th><th>Question</th><th>Correct</th><th>Difficulty</th><th>Topic</th><th>Check</th></tr></thead>
                        <tbody>
                          {preview.rows.slice(0, 120).map((r) => (
                            <tr key={r.line} className={r.valid ? '' : 'is-bad'}>
                              <td>{r.line}</td><td>{r.question || <span className="tutorcbt-muted">(empty)</span>}</td>
                              <td>{r.correct ? r.correct.toUpperCase() : '—'}</td><td>{r.difficulty}</td><td>{r.topic || '—'}</td>
                              <td>{r.valid ? <span className="tutorcbt-ok">✓ Ready</span> : <span className="tutorcbt-bad">{r.errors.join(' ')}</span>}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {preview.rows.length > 120 && <p className="tutorcbt-muted">Showing first 120 rows — all valid rows will import.</p>}
                  </div>
                )}
              </div>
            </section>

            <div className="tutorcbt-split">
              <section className="glass-card" aria-label="Host a test">
                <div className="card-body">
                  <h2 className="tutorcbt-h">Host a live test</h2>
                  <p className="card-desc">Create the test, add your eligible list, press <b>Start</b>, and share the 6-letter code with your class.</p>
                  <div className="tutorcbt-form">
                    <label>Test title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={`e.g. ${selectedCourse?.name || 'Course'} — Class Test 1`} /></label>
                    <div className="tutorcbt-form2">
                      <label>Difficulty
                        <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                          <option value="mixed">Mixed</option><option value="easy">Easy</option>
                          <option value="medium">Medium</option><option value="hard">Hard</option>
                        </select>
                      </label>
                      <label>Questions<input type="number" min={1} max={100} value={form.numQuestions} onChange={(e) => setForm({ ...form, numQuestions: Number(e.target.value) || 10 })} /></label>
                    </div>
                    <div className="tutorcbt-form2">
                      <label>Duration (minutes, optional)<input type="number" min={1} placeholder="Global default" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} /></label>
                      <label>Opens at<input type="datetime-local" value={form.opensAt} onChange={(e) => setForm({ ...form, opensAt: e.target.value })} /></label>
                    </div>
                    <label>Closes at (optional)<input type="datetime-local" value={form.closesAt} onChange={(e) => setForm({ ...form, closesAt: e.target.value })} /></label>
                    <label>Instructions<textarea rows={3} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder="Anything students should know before starting…" /></label>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => void createHosted()}>Create hosted test</button>
                </div>
              </section>

              <section className="glass-card" aria-label="My hosted tests">
                <div className="card-body">
                  <h2 className="tutorcbt-h">My hosted tests</h2>
                  {hostedList.length === 0 && <p className="card-desc">None yet — create your first one on the left.</p>}
                  <div className="tutorcbt-hostedlist">
                    {hostedList.map((h) => (
                      <article key={h.id} className={`tutorcbt-hosted${hostedId === h.id ? ' selected' : ''}`}>
                        <button type="button" className="tutorcbt-hosted-main" onClick={() => setHostedId(h.id)} aria-pressed={hostedId === h.id}>
                          <strong>{h.title}</strong>
                          <small>{h.course_name} · code <b className="tutorcbt-code">{h.access_code}</b> · {h.eligible_count} eligible · {h.live_count} live · {h.done_count} done</small>
                        </button>
                        <span className={`tutorcbt-status st-${h.status}`}>{h.status}</span>
                        <span className="tutorcbt-row">
                          {h.status !== 'live' && <button type="button" className="btn btn-primary btn-sm" onClick={() => void setStatus(h, 'live')}>▶ Start</button>}
                          {h.status === 'live' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => void setStatus(h, 'closed')}>Close</button>}
                          {h.status === 'closed' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => void setStatus(h, 'draft')}>Back to draft</button>}
                        </span>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            </div>

            {selectedHosted && (
              <>
                <section className="glass-card" aria-label="Eligible list">
                  <div className="card-body">
                    <div className="tutorcbt-panel-head">
                      <div>
                        <h2 className="tutorcbt-h">Eligible list — {selectedHosted.title}</h2>
                        <p className="card-desc">Only these reg numbers can join (leave empty to let anyone with the code join). Code: <b className="tutorcbt-code">{selectedHosted.access_code}</b></p>
                      </div>
                      <div className="tutorcbt-row">
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void addEnrolled()}>＋ Enrolled students</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => eligInputRef.current?.click()}>⬆ Import list</button>
                        <input ref={eligInputRef} type="file" accept=".xlsx,.xlsm,.csv" className="sr-only" aria-label="Upload eligible list"
                               onChange={(e) => { void onEligibilityFile(e.target.files?.[0]); e.target.value = '' }} />
                        <button type="button" className="btn btn-secondary btn-sm" onClick={exportEligibility}>⬇ Export list</button>
                      </div>
                    </div>
                    <div className="tutorcbt-manual">
                      <input value={manual.reg} onChange={(e) => setManual({ ...manual, reg: e.target.value })} placeholder="Reg number *" aria-label="Registration number" />
                      <input value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} placeholder="Full name" aria-label="Full name" />
                      <input value={manual.email} onChange={(e) => setManual({ ...manual, email: e.target.value })} placeholder="Email" aria-label="Email" />
                      <input value={manual.school} onChange={(e) => setManual({ ...manual, school: e.target.value })} placeholder="School / Department" aria-label="School or department" />
                      <input type="number" min={0} max={240} value={manual.extra || ''} onChange={(e) => setManual({ ...manual, extra: Number(e.target.value) || 0 })} placeholder="+ mins" aria-label="Extra minutes" />
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void addManual()}>Add student</button>
                    </div>
                    <div className="tutorcbt-tablewrap">
                      <table className="tutorcbt-table">
                        <thead><tr><th>Reg number</th><th>Name</th><th>Email</th><th>School</th><th>Extra</th><th>Source</th><th aria-label="Actions" /></tr></thead>
                        <tbody>
                          {eligibility.map((e) => (
                            <tr key={e.id}>
                              <td><b>{e.reg_number}</b></td><td>{e.full_name || '—'}</td><td>{e.email || '—'}</td>
                              <td>{e.school || '—'}</td><td>{e.extra_minutes ? `+${e.extra_minutes}m` : '—'}</td><td>{e.source}</td>
                              <td><button type="button" className="tutorcbt-remove" aria-label={`Remove ${e.reg_number}`}
                                          onClick={() => void (async () => { await apiEligibilityRemove(hostedId, e.id); await loadEligibility(); await loadHosted() })()}>×</button></td>
                            </tr>
                          ))}
                          {!eligibility.length && <tr><td colSpan={7} className="tutorcbt-muted">No eligible list yet — anyone with the code can join, or import/add students above.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>

                <section className="glass-card" aria-label="Live monitor">
                  <div className="card-body">
                    <div className="tutorcbt-panel-head">
                      <div>
                        <h2 className="tutorcbt-h">Live monitor {monitor?.test.status === 'live' && <span className="tutorcbt-livebadge"><i /> LIVE</span>}</h2>
                        <p className="card-desc">{selectedHosted.title} · code <b className="tutorcbt-code">{selectedHosted.access_code}</b> · updates every 5 seconds</p>
                      </div>
                      <div className="tutorcbt-row">
                        <label className="tutorcbt-check"><input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} /> Auto-refresh</label>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadMonitor()}>↻ Refresh now</button>
                        <button type="button" className="btn btn-primary btn-sm" onClick={exportResults}>⬇ Export results (CSV)</button>
                      </div>
                    </div>
                    {monitor ? (
                      <>
                        <div className="tutorcbt-kpis">
                          <div><b>{monitor.counts.all}</b><span>Eligible / seen</span></div>
                          <div className="is-live"><b>{monitor.counts.live}</b><span>In test now</span></div>
                          <div><b>{monitor.counts.done}</b><span>Submitted{monitor.counts.avg_done != null ? ` · avg ${monitor.counts.avg_done}%` : ''}</span></div>
                          <div className="is-flag"><b>{monitor.counts.flagged}</b><span>With tab alerts</span></div>
                          <div><b>{monitor.counts.not_started}</b><span>Not started</span></div>
                        </div>
                        <div className="tutorcbt-tablewrap">
                          <table className="tutorcbt-table">
                            <thead><tr><th>Reg number</th><th>Student</th><th>Progress</th><th>At Q</th><th>Tab alerts</th><th>Status</th><th>Score</th><th>Last seen</th><th aria-label="Actions" /></tr></thead>
                            <tbody>
                              {monitor.rows.map((r, i) => (
                                <tr key={`${r.reg_number}-${i}`} className={r.tab_switches > 0 ? 'is-warm' : ''}>
                                  <td><b>{r.reg_number || '—'}</b></td>
                                  <td>{r.name}{r.school && <small className="tutorcbt-school">{r.school}</small>}</td>
                                  <td>
                                    <span className="tutorcbt-pbar"><i style={{ width: `${r.total ? Math.round((r.answered / r.total) * 100) : 0}%` }} /></span>
                                    {r.answered}/{r.total}
                                  </td>
                                  <td>{r.current_question || '—'}</td>
                                  <td>{r.tab_switches > 0 ? <span className="tutorcbt-tabflag">⚠ {r.tab_switches}</span> : '—'}</td>
                                  <td><span className={`tutorcbt-status st-${r.status}`}>{r.stale ? 'Stale' : STATUS_LABEL[r.status] || r.status}</span></td>
                                  <td>{r.score != null ? `${r.score}/${r.total_score} · ${Math.round(r.percentage ?? 0)}%` : '—'}</td>
                                  <td>{r.last_seen_at ? new Date(r.last_seen_at).toLocaleTimeString() : '—'}</td>
                                  <td>
                                    {r.status === 'live' && r.attempt_id && (
                                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => void forceSubmit(r.attempt_id!)}>Submit for them</button>
                                    )}
                                  </td>
                                </tr>
                              ))}
                              {!monitor.rows.length && <tr><td colSpan={9} className="tutorcbt-muted">No students yet — share code {selectedHosted.access_code} so your class can join.</td></tr>}
                            </tbody>
                          </table>
                        </div>
                      </>
                    ) : (
                      <p className="card-desc">Loading monitor…</p>
                    )}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  )
}
