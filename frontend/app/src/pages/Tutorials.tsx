import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { api, Course } from '../lib/api'

export default function Tutorials() {
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api.courses()
      .then((p) => setCourses(p.results.filter((c) => (c as Course & { course_type?: string }).course_type !== 'islamiyya')))
      .catch((e) => setError(String(e)))
  }, [])

  return (
    <>
      <PageHero badge="NAMETS Academics" title="Tutorials"
                subtitle="Peer-led academic support to help you excel in your university courses." />
      <div className="section-heading reveal mt-lg"><h2>Available Tutorials</h2><div className="section-heading-line"></div></div>
      {error && <p className="text-danger">{error}</p>}
      {courses.length ? (
        <div className="card-grid-1">
          {courses.map((c) => (
            <div key={c.id} className="glass-card card-reveal hover-lift tap-feedback course-card-inner">
              <span className="course-type-chip">Tutorial</span>
              <h3 className="card-title"><Link to={`/academics/courses/${c.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>{c.name}</Link></h3>
              <p className="card-desc">{(c.description || '').slice(0, 160)}</p>
              <div className="card-actions">
                <Link to={`/academics/courses/${c.slug}`} className="btn btn-primary btn-sm">View Course</Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state glass card-reveal">
          <span className="empty-state-icon">📚</span>
          <h3>No tutorials yet</h3>
          <p>Tutorial courses will appear here once they are set up. Check back soon!</p>
        </div>
      )}
    </>
  )
}
