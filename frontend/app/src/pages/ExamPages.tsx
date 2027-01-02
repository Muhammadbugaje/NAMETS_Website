import { formatDate } from '../lib/files'
import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import { useAuth } from '../lib/auth'
import { useAuthModal } from '../components/SignInModal'
import { api, apiExam, apiExamResults, apiExams, Course, ExamDetailPayload, ExamResultRow } from '../lib/api'

export function ExamsIndex() {
  const [course, setCourse] = useState('')
  const { data: exams, error } = useCachedData(
    `exams-${course || 'all'}`, () => apiExams(course))
  const { data: courses } = useCachedData<{ results: Course[] }>(
    'academics-courses', () => api.courses())
  const items = exams?.results ?? []

  return (<>
    <PageHero badge="📝 Exam Centre" title="Exams & Results"
      subtitle="Browse assessments across all courses, then open one to see its published results." />
    {error && <p className="text-danger">{error}</p>}
    <div className="filter-bar" style={{ marginBottom: 20 }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        Course
        <select value={course} onChange={(e) => setCourse(e.target.value)}>
          <option value="">All courses</option>
          {(courses?.results ?? []).map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
      </label>
      <span className="result-count">
        {exams ? `${exams.count} exam${exams.count === 1 ? '' : 's'}` : ''}
      </span>
    </div>
    {!exams ? <p>Loading…</p> : items.length ? (
      <div className="exam-grid">
        {items.map((ev) => (
          <div key={ev.id} className="exam-card">
            <div className="exam-card-top">
              <div className="exam-icon">📝</div>
              <span className="exam-date-badge">{formatDate(ev.date)}</span>
            </div>
            <div className="exam-title">
              <Link to={`/academics/exams/${ev.id}`}>{ev.title}</Link>
            </div>
            <div className="exam-course">
              <span>📘</span> {ev.course_name} · {ev.total_marks} marks
            </div>
            {ev.description && <div className="exam-desc">{ev.description.slice(0, 140)}</div>}
          </div>
        ))}
      </div>
    ) : (
      <div className="empty-state glass">
        <span className="empty-state-icon">📝</span>
        <h3>No exams published yet</h3>
      </div>
    )}
  </>)
}

export function ExamDetail() {
  const { id } = useParams()
  const [student, setStudent] = useState('')
  const [applied, setApplied] = useState('')
  const { user, ready } = useAuth()
  const { signInHere } = useAuthModal()
  const [data, setData] = useState<ExamDetailPayload | null>(null)
  const [rows, setRows] = useState<ExamResultRow[] | null>(null)
  const [everyone, setEveryone] = useState(false)
  const [error, setError] = useState('')
  const member = user?.email

  useEffect(() => {
    let alive = true
    setError('')
    apiExam(String(id))
      .then((d) => { if (alive) setData(d) })
      .catch(() => { if (alive) setError('This exam could not be loaded. Check your connection and try again.') })
    return () => { alive = false }
  }, [id])

  // Names and marks are only asked for, and only held, while someone is signed in.
  useEffect(() => {
    let alive = true
    setRows(null)
    if (!member) return
    apiExamResults(String(id), applied)
      .then((d) => { if (alive) { setRows(d.results); setEveryone(d.everyone) } })
      .catch(() => { if (alive) setError('The results could not be loaded. Reload the page or sign in again.') })
    return () => { alive = false }
  }, [id, applied, member])

  function search(e: FormEvent) {
    e.preventDefault()
    setApplied(student.trim())
  }

  return (<>
    <PageHero badge="📝 Exam Centre" title={data?.title || 'Exam'}
      subtitle={data ? `${data.course_name} · ${formatDate(data.date)} · ${data.total_marks} marks` : 'Published results for this exam.'} />
  <div className="mt-md" style={{ marginBottom: 18 }}>
    <Link to="/academics/exams" className="btn btn-secondary btn-sm">← Back to Exams</Link>
  </div>

    {error && <p className="text-danger">{error}</p>}
    {!data ? <p>Loading…</p> : (<>
      {data.description && <p className="card-desc" style={{ marginBottom: 16 }}>{data.description}</p>}
      {!ready ? <p>Loading…</p> : !member ? (
        <div className="glass-card"><div className="card-body">
          <h2 className="card-title">{data.results_count ? 'Sign in to see your result' : 'No results yet'}</h2>
          <p className="card-desc">
            {data.results_count
              ? `Results are out for ${data.results_count} student${data.results_count === 1 ? '' : 's'}. You can see your own after you sign in.`
              : 'Results for this exam have not been published.'}
          </p>
          {data.results_count > 0 && (
            <button type="button" className="btn btn-primary" style={{ marginTop: 14 }} onClick={signInHere}>Sign in</button>
          )}
        </div></div>
      ) : (<>
      {everyone && <form className="filter-bar" onSubmit={search} style={{ marginBottom: 20 }}>
        <input type="text" className="search-input" placeholder="Search by student name…" aria-label="Search by student name"
               value={student} onChange={(e) => setStudent(e.target.value)} />
        <button type="submit" className="btn btn-primary btn-sm">Search</button>
        {applied && (
          <button type="button" className="btn-clear"
                  onClick={() => { setStudent(''); setApplied('') }}>
            <i className="fas fa-times"></i> Clear
          </button>
        )}
        <span className="result-count">
          {rows ? `${rows.length} result${rows.length === 1 ? '' : 's'}` : ''}
        </span>
      </form>}
      <div className="glass-card card-reveal"><div className="card-body">
        {!rows ? <p>{error ? '' : 'Loading results…'}</p> : rows.length && !everyone ? rows.map((r) => (
          <div key={r.id}>
            <h2 className="card-title">You scored {Number(r.marks_obtained)} out of {Number(data.total_marks)}</h2>
            {r.grade && <p className="card-desc">Grade {r.grade}</p>}
            {r.remarks && <p className="card-desc">{r.remarks}</p>}
            <p className="card-desc">{r.student_name}, {r.registration_number || 'no registration number'}</p>
          </div>
        )) : rows.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Student</th><th>Reg. Number</th><th>Marks</th><th>Grade</th><th>Remarks</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.student_name}</td>
                    <td>{r.registration_number}</td>
                    <td>{r.marks_obtained}</td>
                    <td>{r.grade}</td>
                    <td>{r.remarks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="card-desc">
            {applied ? 'No results matched that name.'
              : everyone || !data.results_count ? 'No results published for this exam yet.'
                : <>There is no result for you in this exam. Results are matched by matric number, so check the one in <Link to="/profile">your profile</Link>.</>}
          </p>
        )}
      </div></div>
      </>)}
      <div className="mt-md">
        <Link to="/academics/exams" className="btn btn-secondary btn-sm">← All exams</Link>
        <Link to={`/academics/courses/${data.course_slug}`} className="btn btn-secondary btn-sm" style={{ marginLeft: 8 }}>
          {data.course_name}
        </Link>
      </div>
    </>)}
  </>)
}
