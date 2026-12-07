/**
 * Full-size loading placeholders. Shown whenever data is still loading so
 * the page keeps its shape (no shrink-to-a-line, no false "0 items" /
 * "nothing here yet" flash) while the request finishes.
 */

export function CardSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="skeleton-grid" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton-card glass-card" aria-hidden="true">
          <div className="skeleton skeleton-img" />
          <div className="skeleton-body">
            <div className="skeleton skeleton-line w40" />
            <div className="skeleton skeleton-line w90" />
            <div className="skeleton skeleton-line w70" />
            <div className="skeleton skeleton-line w50" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  )
}

export function PageLoading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="page-loading glass-card" role="status" aria-live="polite">
      <span className="page-loading-spinner" aria-hidden="true" />
      <strong>{label}</strong>
      <span>Just a moment — your page is on its way.</span>
    </div>
  )
}

export default PageLoading
