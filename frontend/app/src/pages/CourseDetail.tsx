import { formatDate } from '../lib/files'
import PageHero from '../components/PageHero'
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  CourseDetail as Detail, apiCourse, apiCourseEnrollment, apiEnrollTutorial,
} from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAuthModal } from '../components/SignInModal'
import '../styles/CourseDetail.css'

export default function CourseDetail() {
  const { slug } = useParams()
  const location = useLocation()
  const backTo = ((location.state as { fromList?: string } | null)?.fromList) || '/academics'
  const [c, setC] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  const [enrollMsg, setEnrollMsg] = useState('')
  const [enrolled, setEnrolled] = useState<boolean | null>(null)
  const [enrolling, setEnrolling] = useState(false)
  const { user } = useAuth()
  const { openSignIn } = useAuthModal()

  useEffect(() => {
    if (slug) apiCourse(slug).then(setC).catch((e) => setError(String(e)))
  }, [slug])

  useEffect(() => {
    if (!user || !slug) { setEnrolled(null); return }
    let alive = true
    apiCourseEnrollment(slug)
      .then((r) => { if (alive) setEnrolled(r.enrolled) })
      .catch(() => { if (alive) setEnrolled(false) })
    return () => { alive = false }
  }, [user, slug])

  async function toggleEnroll() {
    if (!c) return
    if (!user) { openSignIn(); return }
    setEnrolling(true); setEnrollMsg('')
    try {
      const r = await apiEnrollTutorial(c.slug)
      setEnrolled(r.enrolled)
      setEnrollMsg(r.enrolled
        ? `Registered for ${r.course}. Class reminders will appear on your dashboard.`
        : `You have left ${r.course}.`)
    } catch {
      setEnrollMsg('Could not update your registration. Please try again.')
    } finally {
      setEnrolling(false)
    }
  }

  if (error) return <p className="text-danger">{error}</p>
  if (!c) return <p>Loading…</p>

  return (
    <div className="detail-page detail-enter">
      <PageHero badge="Course" title={c.name} subtitle={c.description ? c.description.replace(/<[^>]+>/g, ' ') : ''} />

      <div className="acad-body detail-body">
        <div className="glass-card card-reveal enroll-cta">
          <div className="card-body enroll-cta-body">
            <div className="enroll-cta-text">
              <h3 className="card-title" style={{ marginTop: 0 }}>
                {enrolled ? '✓ You are registered for this tutorial' : 'Register for this tutorial'}
              </h3>
              <p className="card-desc" style={{ margin: 0 }}>
                {enrolled
                  ? 'Class reminders will appear on your dashboard, and you can evaluate your tutors when evaluations open.'
                  : 'Join this class to get timetable reminders on your dashboard and unlock tutor evaluations.'}
              </p>
              {enrollMsg && <p className="subscription-note" style={{ marginBottom: 0 }}>{enrollMsg}</p>}
            </div>
            <div className="enroll-cta-actions">
              {enrolled ? (
                <>
                  <Link to="/dashboard" className="btn btn-secondary btn-sm">View reminders</Link>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={enrolling} onClick={toggleEnroll}>
                    {enrolling ? 'Leaving…' : 'Leave tutorial'}
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-primary" disabled={enrolling || enrolled === null && !!user} onClick={toggleEnroll}>
                  {enrolling ? 'Registering…' : user ? '🎓 Register for this tutorial' : '🎓 Sign in to register'}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="quick-actions">
          <Link to={`/academics/courses/${c.slug}/materials`} className="qa-card">
            <div className="qa-icon mat">📚</div>
            <div className="qa-text"><strong>Materials</strong><span>Notes, past questions &amp; resources</span></div>
          </Link>
          <Link to={`/academics/courses/${c.slug}/exams`} className="qa-card">
            <div className="qa-icon exam">📝</div>
            <div className="qa-text"><strong>Exams</strong><span>View all scheduled assessments</span></div>
          </Link>
          <Link to="/academics/exams" className="qa-card">
            <div className="qa-icon res">📊</div>
            <div className="qa-text"><strong>Results</strong><span>Check your scores &amp; grades</span></div>
          </Link>
        </div>

        {!!c.sessions.length && (
          <div className="sessions-section">
            <h2>📅 Upcoming Sessions</h2>
            <ul style={{ paddingLeft: '1.25rem', color: '#5a7a6a', fontSize: '0.92rem', lineHeight: 2 }}>
              {c.sessions.map((s) => (
                <li key={s.id}>{formatDate(s.date)} · {s.title || 'Session'} · {s.location || 'TBA'} · {s.start_time?.slice(0, 5)}</li>
              ))}
            </ul>
          </div>
        )}

        {!!c.tutors.length && (
          <div className="sessions-section">
            <h2>👨‍🏫 Tutors</h2>
            <div className="card-grid-2">
              {c.tutors.map((t) => (
                <div key={t.id} className="glass-card card-reveal">
                  <div className="card-body">
                    <h3 className="card-title">{t.name}</h3>
                    <p className="card-desc">{t.bio}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!!c.materials.length && (
          <div className="sessions-section">
            <h2>📚 Materials</h2>
            <ul style={{ paddingLeft: '1.25rem', lineHeight: 2 }}>
              {c.materials.map((m) => (
                <li key={m.id}>
                  {m.file ? <a href={m.file}>{m.title}</a> : m.title}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="btn-row mt-md detail-actions detail-stagger">
          <Link to={backTo} className="btn btn-secondary">← Back to Courses</Link>
          <Link to={`/academics/courses/${c.slug}/evaluate`} className="btn btn-secondary">⭐ Evaluate tutor</Link>
          <Link to="/dashboard" className="btn btn-secondary">My Dashboard</Link>
        </div>
      </div>
    </div>
  )
}
