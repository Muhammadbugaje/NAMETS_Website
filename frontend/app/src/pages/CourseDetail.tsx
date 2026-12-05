import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CourseDetail as Detail, apiCourse, apiEnrollTutorial } from '../lib/api'
import { useAuth } from '../lib/auth'

export default function CourseDetail() {
  const { slug } = useParams()
  const [c, setC] = useState<Detail | null>(null)
  const [error, setError] = useState('')
  const [enrollMsg, setEnrollMsg] = useState('')
  const { user } = useAuth()

  useEffect(() => {
    if (slug) apiCourse(slug).then(setC).catch((e) => setError(String(e)))
  }, [slug])

  if (error) return <p className="text-danger">{error}</p>
  if (!c) return <p>Loading…</p>

  return (
    <>
      <div className="acad-hero">
        <div className="acad-hero-inner">
          <div className="acad-hero-badge">📘 Course</div>
          <h1>{c.name}</h1>
          {c.description && <p>{c.description.replace(/<[^>]+>/g, ' ')}</p>}
        </div>
      </div>

      <div className="acad-body">
        <div className="quick-actions">
          <a href={`/app/academics/courses/${c.slug}/materials`} className="qa-card">
            <div className="qa-icon mat">📚</div>
            <div className="qa-text"><strong>Materials</strong><span>Notes, past questions &amp; resources</span></div>
          </a>
          <a href={`/app/academics/courses/${c.slug}/exams`} className="qa-card">
            <div className="qa-icon exam">📝</div>
            <div className="qa-text"><strong>Exams</strong><span>View all scheduled assessments</span></div>
          </a>
          <a href={`/academics/courses/${c.slug}/results/`} className="qa-card">
            <div className="qa-icon res">📊</div>
            <div className="qa-text"><strong>Results</strong><span>Check your scores &amp; grades</span></div>
          </a>
        </div>

        {!!c.sessions.length && (
          <div className="sessions-section">
            <h2>📅 Upcoming Sessions</h2>
            <ul style={{ paddingLeft: '1.25rem', color: '#5a7a6a', fontSize: '0.92rem', lineHeight: 2 }}>
              {c.sessions.map((s) => (
                <li key={s.id}>{s.date} · {s.title || 'Session'} · {s.location || 'TBA'} · {s.start_time}</li>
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

        <div className="bottom-actions">
          <Link to="/academics" className="btn-back">← Back to Courses</Link>
          <button className="btn btn-primary" style={{ marginLeft: 12 }}
                  onClick={async () => {
                    if (!user) { setEnrollMsg('Sign in to enroll in this tutorial.'); return }
                    const r = await apiEnrollTutorial(c.slug)
                    setEnrollMsg(r.enrolled
                      ? `Enrolled in ${r.course}. Your class reminders are on your dashboard.`
                      : `Left ${r.course}.`)
                  }}>🎓 Enroll in this tutorial</button>
        </div>
        {enrollMsg && <p className="subscription-note">{enrollMsg}</p>}
      </div>
    </>
  )
}
