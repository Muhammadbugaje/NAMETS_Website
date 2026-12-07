import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { api, Course } from '../lib/api'
import { useCachedData } from '../lib/cache'
import { CardSkeletonGrid } from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'

export default function Tutorials() {
  const { data, error, loading } = useCachedData<{ results: Course[] }>('courses', () => api.courses())
  const courses = (data?.results ?? []).filter((c) => c.course_type !== 'islamiyya')

  return (
    <>
      <PageHero badge="NAMETS Academics" title="Tutorials"
                subtitle="Peer-led academic support to help you excel in your university courses." />
      <div className="section-heading reveal mt-lg"><h2>Available Tutorials</h2><div className="section-heading-line"></div></div>
      {error && <p className="text-danger">{error}</p>}
      {loading ? (
        <CardSkeletonGrid count={6} />
      ) : courses.length ? (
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
        <EmptyState icon="📚" title="No tutorials yet"
                    message="Tutorial courses will appear here once they are set up. Check back soon!" />
      )}
    </>
  )
}
