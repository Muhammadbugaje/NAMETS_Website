import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import {
  apiApply, apiCourse, apiCourseEnrollment, apiEnrollTutorial,
  apiEvaluateTutor, apiProfile, CourseDetail,
} from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useAuthModal } from '../../components/SignInModal'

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
  const { user } = useAuth()
  const { openSignIn } = useAuthModal()
  const [tutor, setTutor] = useState('')
  const [studentName, setStudentName] = useState('')
  const [rating, setRating] = useState('')
  const [comments, setComments] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [enrolled, setEnrolled] = useState<boolean | null>(null)
  const [evalOpen, setEvalOpen] = useState<boolean | null>(null)

  useEffect(() => {
    if (!user || !data?.slug) return
    let alive = true
    apiCourseEnrollment(data.slug)
      .then((r) => { if (alive) setEnrolled(r.enrolled) })
      .catch(() => { if (alive) setEnrolled(false) })
    apiProfile().then((r) => {
      if (alive) setStudentName(r.profile.full_name || r.profile.email)
    }).catch(() => {})
    return () => { alive = false }
  }, [user, data?.slug])

  useEffect(() => {
    apiApply().then((r) => setEvalOpen(Boolean(r.tutor_evaluations_open))).catch(() => {})
  }, [])

  async function enrollNow() {
    if (!data) return
    setBusy(true); setMessage('')
    try {
      const r = await apiEnrollTutorial(data.slug)
      setEnrolled(r.enrolled)
      setMessage(r.enrolled
        ? 'Registered! You can now evaluate your tutors below.'
        : 'Could not register — please try again.')
    } catch {
      setMessage('Could not register right now. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!data) return
    setBusy(true); setMessage('')
    try {
      await apiEvaluateTutor(data.slug, {
        tutor_id: Number(tutor), rating: Number(rating), comments,
      })
      setDone(true)
      setMessage('Thank you for your feedback!')
    } catch (err) {
      setMessage(String(err).replace(/^Error \d+:\s*/, '') || 'Could not submit. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>

  return (<>
    <div className="acad-hero"><div className="acad-hero-inner">
      <div className="acad-hero-badge">⭐ Tutor Evaluation</div>
      <h1>Evaluate your tutor</h1>
      <p>Only students registered for {data.name} can send an evaluation — it keeps feedback honest and fair.</p>
    </div></div>
    <div className="acad-body">
      <div className="glass-card form-container">
        {evalOpen === false ? (
          <div className="empty-state" style={{ border: 0, background: 'transparent' }}>
            <span className="empty-state-icon">📝</span>
            <h3>Evaluations are closed</h3>
            <p>Tutor evaluations are not open right now. Please check back later.</p>
          </div>
        ) : !user ? (
          <div className="empty-state" style={{ border: 0, background: 'transparent' }}>
            <span className="empty-state-icon">🔐</span>
            <h3>Sign in to evaluate</h3>
            <p>Evaluations are linked to your student account, so only registered students can submit. Sign in and your details will be filled in for you.</p>
            <button type="button" className="btn btn-primary" onClick={openSignIn}>Sign in</button>
          </div>
        ) : enrolled === null ? (
          <p style={{ padding: 18 }}>Checking your registration…</p>
        ) : !enrolled ? (
          <div className="empty-state" style={{ border: 0, background: 'transparent' }}>
            <span className="empty-state-icon">🎓</span>
            <h3>Register for this tutorial first</h3>
            <p>You are not registered for {data.name} yet. Register once and evaluations (plus class reminders on your dashboard) unlock automatically.</p>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={enrollNow}>
              {busy ? 'Registering…' : `🎓 Register for ${data.name}`}
            </button>
            {message && <p className="subscription-note">{message}</p>}
          </div>
        ) : (
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="card-desc" style={{ margin: 0 }}>
              ✓ You are registered for this tutorial. Your name below comes from your profile —
              evaluations are recorded against your student account.
            </p>
            <div className="form-field">
              <label htmlFor="eval-tutor">Tutor</label>
              <select id="eval-tutor" required value={tutor} onChange={(e) => setTutor(e.target.value)}>
                <option value="">Choose your tutor…</option>
                {data.tutors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="eval-name">Your name (from your profile)</label>
              <input id="eval-name" value={studentName} readOnly aria-readonly="true" />
            </div>
            <div className="form-field">
              <label htmlFor="eval-rating">Rating</label>
              <select id="eval-rating" required value={rating} onChange={(e) => setRating(e.target.value)}>
                <option value="">Choose a rating…</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} of 5</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="eval-comments">Comments</label>
              <textarea id="eval-comments" rows={4} value={comments}
                        placeholder="What did your tutor do well? What could improve?"
                        onChange={(e) => setComments(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={done || busy}>
              {busy ? 'Sending…' : 'Submit Evaluation'}
            </button>
            {message && <p className={done ? 'subscription-note' : 'auth-error'} role={done ? 'status' : 'alert'}>{message}</p>}
          </form>
        )}
      </div>
      <div className="btn-row mt-md">
        <Link to={`/academics/courses/${data.slug}`} className="btn btn-secondary">← Back to Course</Link>
        <Link to="/dashboard" className="btn btn-secondary">My Dashboard</Link>
      </div>
    </div>
  </>)
}
