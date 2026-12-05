import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { api, Course } from '../lib/api'

export default function Islamiyya() {
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api.courses()
      .then((p) => setCourses(p.results.filter((c) => (c as Course & { course_type?: string }).course_type === 'islamiyya')))
      .catch((e) => setError(String(e)))
  }, [])

  return (
    <>
      <PageHero badge="NAMETS Islamiyya" title="Islamiyya Programs"
                subtitle="Deepen your understanding of Islam with our structured classes – Qur'ān, Hadīth, Fiqh, and Seerah." />
      <div className="section-heading reveal mt-lg"><h2>Available Islamiyya Courses</h2><div className="section-heading-line"></div></div>
      {error && <p className="text-danger">{error}</p>}
      {courses.length ? (
        <div className="card-grid">
          {courses.map((c) => (
            <div key={c.id} className="glass-card hover-lift tap-feedback course-card-inner">
              <span className="course-type-chip islamiyya">Islamiyya</span>
              <h3 className="card-title"><Link to={`/academics/courses/${c.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>{c.name}</Link></h3>
              <p className="card-desc">{(c.description || '').slice(0, 160)}</p>
              <div className="card-actions">
                <Link to={`/academics/courses/${c.slug}`} className="btn btn-accent btn-sm">View Course</Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state glass card-reveal">
          <span className="empty-state-icon">🕌</span>
          <h3>No courses yet</h3>
          <p>Islamiyya courses will appear here once they are set up. Check back soon!</p>
        </div>
      )}
    </>
  )
}
