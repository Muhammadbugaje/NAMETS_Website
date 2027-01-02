import { useEffect, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import { TutorialRosterCourse, apiTutorialRoster } from '../lib/api'

export default function AdminTutorials() {
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [courses, setCourses] = useState<TutorialRosterCourse[] | null>(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    let alive = true
    setError('')
    apiTutorialRoster(debounced)
      .then((d) => { if (alive) { setCourses(d.courses); setTotal(d.total) } })
      .catch((e) => {
        if (!alive) return
        setCourses([])
        setError(String(e).includes('403')
          ? 'This page is for administrators and the academic committee.'
          : 'Could not load the rosters. Please sign in with an admin account.')
      })
    return () => { alive = false }
  }, [debounced])

  return (
    <DashboardShell title="Tutorial Rosters">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Academics · Rosters</span>
          <h1>Tutorial rosters</h1>
          <p>Every student registered for each tutorial course — use these lists to arrange classes, CBT tests and reminders.</p>
        </div>
        <div className="exco-head-actions">
          <span className="exco-chip"><i className="fas fa-user-graduate" aria-hidden="true" /> {total} enrolled</span>
        </div>
      </div>

      <div className="exco-page-body">
      <div className="filter-bar" style={{ marginBottom: 20 }}>
        <input type="text" className="search-input" placeholder="Search by name, email or matric number…" aria-label="Search by name, email or matric number"
               value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="result-count">
          {courses ? `${total} student${total === 1 ? '' : 's'} enrolled` : ''}
        </span>
      </div>

      {error && <p className="auth-error" role="alert">{error}</p>}
      {!courses && !error && <p>Loading rosters…</p>}
      {courses && !courses.length && !error && (
        <div className="empty-card card-reveal">
          <span className="empty-card-icon" aria-hidden="true"><i className="fas fa-graduation-cap" /></span>
          <p>{debounced ? 'No students match that search.' : 'No tutorial enrolments yet. When students enrol from a course page, they will appear here.'}</p>
        </div>
      )}

      {courses?.map((c) => (
        <section key={c.id} className="mt-lg" aria-label={`${c.name} roster`}>
          <div className="section-heading reveal">
            <h2><i className="fas fa-graduation-cap section-fa" aria-hidden="true" /> {c.name}<span className="section-count">{c.enrolled}</span></h2>
            <div className="section-heading-line"></div>
          </div>
          <div className="glass-card card-reveal"><div className="card-body">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Student</th><th>Matric No.</th><th>Department</th><th>Level</th><th>Email</th><th>Status</th><th>Enrolled</th></tr>
                </thead>
                <tbody>
                  {c.students.map((s, i) => (
                    <tr key={`${s.email}-${i}`}>
                      <td>{s.name}</td>
                      <td>{s.matric_number || '—'}</td>
                      <td>{s.department || '—'}</td>
                      <td>{s.level || '—'}</td>
                      <td>{s.email}</td>
                      <td><span className="badge badge-general">{s.status}</span></td>
                      <td>{s.enrolled_at ? new Date(s.enrolled_at).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div></div>
        </section>
      ))}
      </div>
    </DashboardShell>
  )
}
