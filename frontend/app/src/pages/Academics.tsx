import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, Course } from '../lib/api'

export default function Academics() {
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api.courses().then((p) => setCourses(p.results)).catch((e) => setError(String(e)))
  }, [])

  const tutorials = courses.filter((c) => (c as Course & { course_type?: string }).course_type !== 'islamiyya')
  const islamiyya = courses.filter((c) => (c as Course & { course_type?: string }).course_type === 'islamiyya')

  return (
    <>
      <section className="page-hero card-reveal" data-bg="dark" style={{ backgroundColor: '#0F3D2E' }}>
        <div className="page-hero-deco page-hero-deco-1" aria-hidden="true"></div>
        <div className="page-hero-deco page-hero-deco-2" aria-hidden="true"></div>
        <span className="page-hero-badge">NAMETS Academics</span>
        <h1 className="page-hero-title">Academics at NAMETS</h1>
        <p className="page-hero-subtitle">Balancing university success with spiritual growth – explore our tutorials and Islamiyya programs.</p>
        <div className="page-hero-divider"></div>
      </section>

      <div className="section-heading reveal mt-lg">
        <h2>Explore Our Programs</h2>
        <div className="section-heading-line"></div>
      </div>

      <div className="feature-cards">
        <div className="card-grid-1">
          <div className="glass-card reveal hover-lift tap-feedback course-card-inner">
            <span className="course-type-chip">Tutorials</span>
            <h3 className="card-title">Tutorials</h3>
            <p className="card-desc">Peer‑led academic support for university courses. Get help with challenging subjects, study in groups, and excel in your exams.</p>
            <div className="stats">
              <span>{tutorials.length} courses</span>
            </div>
            <div className="card-actions">
              <Link to="/academics/tutorials" className="btn btn-primary btn-sm">Explore Tutorials →</Link>
            </div>
          </div>

          <div className="glass-card reveal hover-lift tap-feedback course-card-inner">
            <span className="course-type-chip">Islamiyya</span>
            <h3 className="card-title">Islamiyya</h3>
            <p className="card-desc">Deepen your understanding of Islam through structured classes on Quran, Hadith, Fiqh, and Seerah. Open to all levels.</p>
            <div className="stats">
              <span>{islamiyya.length} courses</span>
            </div>
            <div className="card-actions">
              <Link to="/academics/islamiyya" className="btn btn-primary btn-sm">Explore Islamiyya →</Link>
            </div>
          </div>

          <div className="glass-card reveal hover-lift tap-feedback course-card-inner cbt-highlight">
            <span className="cbt-sparkle" aria-hidden="true">✨</span>
            <span className="course-type-chip">🧠 CBT Test</span>
            <h3 className="card-title">Practice Tests</h3>
            <p className="card-desc">Test yourself with randomized questions across courses. Instant scoring, wrong-answer review, and a personalized AI report.</p>
            <div className="stats"><span>Unlimited retakes</span><span>Instant feedback</span></div>
            <div className="card-actions">
              <Link to="/academics/cbt" className="btn btn-primary btn-sm">Start a Test →</Link>
            </div>
          </div>

          <div className="glass-card reveal hover-lift tap-feedback course-card-inner">
            <span className="course-type-chip">Exam Results</span>
            <h3 className="card-title">Exam Results</h3>
            <p className="card-desc">View results for past exams across all courses. Search by student name or browse by exam.</p>
            <div className="card-actions">
              <Link to="/academics/exams" className="btn btn-secondary btn-sm">View Results →</Link>
            </div>
          </div>
        </div>
      </div>

      <div className="section-heading reveal mt-lg">
        <h2>Tutorial Courses</h2>
        <div className="section-heading-line"></div>
      </div>
      {error && <p className="text-danger">{error}</p>}
      <div className="card-grid-2">
        {tutorials.map((c) => (
          <div key={c.id} className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <h3 className="card-title"><Link to={`/academics/courses/${c.slug}`}>{c.name}</Link></h3>
              <p className="card-desc">{c.description}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
