import { Link } from 'react-router-dom'
import { api, Course } from '../lib/api'
import { useCachedData } from '../lib/cache'
import { CardSkeletonGrid } from '../components/PageSkeleton'
import PageHero from '../components/PageHero'
import EmptyState from '../components/EmptyState'

export default function Courses() {
  const { data, error, loading } = useCachedData<{ results: Course[] }>('courses', () => api.courses())
  const items = data?.results ?? []
  return (
    <>
      <PageHero badge="Academics" title="Courses" subtitle="Open a course for its tutorials, materials, practice tests and results." />
      {error && <p className="text-danger">{error}</p>}
      {loading ? (
        <CardSkeletonGrid count={6} />
      ) : !items.length ? (
        <EmptyState icon="📚" title="No courses yet" message="Courses will appear here once they are set up. Check back soon!" />
      ) : (
        <div className="card-grid-2">
          {items.map((c) => (
            <div key={c.id} className="glass-card hover-lift card-reveal">
              <div className="card-body">
                <h3 className="card-title"><Link to={`/academics/courses/${c.slug}`} state={{ fromList: '/courses' }}>{c.name}</Link></h3>
                <p className="card-desc">{c.description}</p>
              </div>
              <div className="card-footer">
                <Link to={`/academics/courses/${c.slug}`} state={{ fromList: '/courses' }} className="btn btn-primary btn-sm">Open Course</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
