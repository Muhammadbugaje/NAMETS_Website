import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import Timetable from '../components/Timetable'
import { api, Course, TimetablePayload } from '../lib/api'
import { useCachedData } from '../lib/cache'
import { CardSkeletonGrid } from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'
import '../styles/Tutorials.css'

export default function Tutorials() {
  const { data, error, loading } = useCachedData<{ results: Course[] }>('courses', () => api.courses())
  const { data: timetable, error: timetableError, loading: timetableLoading } =
    useCachedData<TimetablePayload>('timetables', () => api.timetables())
  const courses = (data?.results ?? []).filter((c) => c.course_type !== 'islamiyya')
  const level1 = timetable?.tutorial?.level1 ?? []
  const level2 = timetable?.tutorial?.level2 ?? []
  const hasTimetable = level1.length > 0 || level2.length > 0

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

      <div className="section-heading reveal mt-lg"><h2>Tutorial Timetable</h2><div className="section-heading-line"></div></div>
      {timetableError && <p className="text-danger">{timetableError}</p>}
      {timetableLoading ? (
        <CardSkeletonGrid count={2} />
      ) : hasTimetable ? (
        <div className="timetable-stack">
          {level1.length > 0 && (
            <section aria-labelledby="tutorial-timetable-level1">
              <h3 id="tutorial-timetable-level1" className="timetable-heading">
                <i className="fas fa-book-open" aria-hidden="true" /> Level 1 Tutorials
              </h3>
              <Timetable entries={level1} />
            </section>
          )}
          {level2.length > 0 && (
            <section aria-labelledby="tutorial-timetable-level2">
              <h3 id="tutorial-timetable-level2" className="timetable-heading">
                <i className="fas fa-book-open-reader" aria-hidden="true" /> Level 2 Tutorials
              </h3>
              <Timetable entries={level2} />
            </section>
          )}
        </div>
      ) : (
        <EmptyState icon="🗓️" title="Timetable not published yet"
                    message="The tutorial timetable will appear here once it is published. Check back soon!" />
      )}
    </>
  )
}
