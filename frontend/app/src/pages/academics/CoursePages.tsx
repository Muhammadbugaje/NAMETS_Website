import { FormEvent, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiCourse, CourseDetail } from '../../lib/api'

function useCourse() {
  const { slug } = useParams()
  return useCachedData<CourseDetail>(`course-${slug}`, () => apiCourse(String(slug)))
}

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

export function Materials() {
  const { data, error } = useCourse()
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>
  return (<>
    <div className="acad-hero"><div className="acad-hero-inner">
      <div className="acad-hero-badge">📚 Course Materials</div>
      <h1>{data.name}</h1>
      <p>Download lecture notes, past questions, and study resources below.</p>
    </div></div>
    <div className="acad-body">
      {data.materials.length ? (<>
        <div className="mat-count">📁 {data.materials.length} material{data.materials.length === 1 ? '' : 's'} available</div>
        <div className="mat-grid">
          {data.materials.map((m) => (
            <div key={m.id} className="mat-card">
              <div className="mat-icon">📄</div>
              <div className="mat-info">
                <div className="mat-title">{m.title}</div>
                {m.description && <div className="mat-desc">{m.description}</div>}
              </div>
              <div className="mat-actions">
                {m.file && <a href={m.file} className="btn-download">Download</a>}
              </div>
            </div>
          ))}
        </div>
      </>) : <div className="empty-state glass"><span className="empty-state-icon">📚</span><h3>No materials yet</h3></div>}
      <Link to={`/academics/courses/${data.slug}`} className="btn-back">← Back to Course</Link>
    </div>
  </>)
}

export function Exams() {
  const { data, error } = useCourse()
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>
  return (<>
    <div className="acad-hero"><div className="acad-hero-inner">
      <div className="acad-hero-badge">📝 Exam Centre</div>
      <h1>{data.name} Exams</h1>
      <p>Browse this course's assessments and results.</p>
    </div></div>
    <div className="acad-body">
      {data.evaluations.length ? (
        <div className="exam-grid">
          {data.evaluations.map((ev) => (
            <div key={ev.id} className="exam-card">
              <div className="exam-card-top">
                <div className="exam-icon">📝</div>
                <span className="exam-date-badge">{ev.date}</span>
              </div>
              <div className="exam-title"><Link to={`/academics/exams/${ev.id}`}>{ev.title}</Link></div>
              <div className="exam-course"><span>📘</span> {data.name} · {ev.total_marks} marks</div>
              {ev.description && <div className="exam-desc">{ev.description.slice(0, 140)}</div>}
            </div>
          ))}
        </div>
      ) : <div className="empty-state glass"><span className="empty-state-icon">📝</span><h3>No exams yet</h3></div>}
      <Link to={`/academics/courses/${data.slug}`} className="btn-back">← Back to Course</Link>
    </div>
  </>)
}

export function EvaluateTutor() {
  const { data, error } = useCourse()
  const [tutor, setTutor] = useState('')
  const [studentName, setStudentName] = useState('')
  const [rating, setRating] = useState('')
  const [comments, setComments] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const res = await fetch(`/academics/evaluate/${data!.slug}/`, {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body: new URLSearchParams({ tutor, student_name: studentName, rating, comments }),
      redirect: 'manual',
    })
    if (res.type === 'opaqueredirect' || res.status === 302) {
      setDone(true); setMessage('Thank you for your feedback!')
    } else {
      setMessage('Please fill every required field.')
    }
  }

  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>

  return (<>
    <div className="academics-page">
      <h1 className="page-title">Evaluate Tutor: {data.name}</h1>
      <div className="glass-card form-container">
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="form-field">
            <label>Tutor</label>
            <select required value={tutor} onChange={(e) => setTutor(e.target.value)}>
              <option value="">---------</option>
              {data.tutors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label>Your name</label>
            <input value={studentName} onChange={(e) => setStudentName(e.target.value)} />
          </div>
          <div className="form-field">
            <label>Rating</label>
            <select required value={rating} onChange={(e) => setRating(e.target.value)}>
              <option value="">---------</option>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label>Comments</label>
            <textarea rows={4} value={comments} onChange={(e) => setComments(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={done}>Submit Evaluation</button>
          {message && <p className={done ? 'subscription-note' : 'error'}>{message}</p>}
        </form>
      </div>
      <Link to={`/academics/courses/${data.slug}`} className="btn btn-secondary" style={{ borderRadius: 23 }}>← Back to Course</Link>
    </div>
  </>)
}
