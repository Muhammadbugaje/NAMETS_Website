import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiLibrary, BookItem, LibraryPayload } from '../lib/api'
import EmptyState from '../components/EmptyState'

export default function Library() {
  const [data, setData] = useState<LibraryPayload | null>(null)
  const [q, setQ] = useState('')
  const [category, setCategory] = useState(0)
  const [sort, setSort] = useState('title')
  const [error, setError] = useState('')

  const load = (query = q, cat = category, srt = sort) => {
    apiLibrary(query, cat, srt).then(setData).catch((e) => setError(String(e)))
  }
  useEffect(() => { load('', 0, 'title') }, [])

  function submit(e: FormEvent) {
    e.preventDefault()
    load()
  }

  function clearFilters() {
    setQ(''); setCategory(0); setSort('title')
    load('', 0, 'title')
  }

  const featured = (data?.featured?.length ? data.featured : (data?.results ?? []).filter((b) => b.is_featured).slice(0, 6))
  const filtering = Boolean(q.trim()) || category !== 0
  const extLabel = (b: BookItem) => (b.file_extension || 'FILE').toUpperCase()

  return (
    <>
      <div className="lib-hero">
        <div className="lib-hero-inner">
          <span className="lib-eyebrow">📚 NAMETS E-Library</span>
          <h1>Books, references &amp; resources</h1>
          <p>Browse our growing collection and download any book instantly — free and open to everyone.</p>
        </div>
      </div>

      {error && <p className="text-danger">{error}</p>}

      <div className="lib-stats">
        <div className="lib-stat"><div className="num">{data?.total_books ?? '…'}</div><div className="lbl">Total Books</div></div>
        <div className="lib-stat"><div className="num">{data?.categories.length ?? '…'}</div><div className="lbl">Categories</div></div>
      </div>

      {!!featured.length && (
        <>
          <div className="lib-section-head"><h2><i className="fas fa-star"></i> Featured Picks</h2></div>
          <div className="lib-featured-strip">
            {featured.map((b: BookItem) => (
              <Link key={b.id} to={`/academics/library/${b.id}`} className="lib-card">
                <div className="lib-cover">
                  {b.cover ? <img src={b.cover} alt={b.title} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : <i className="fas fa-book"></i>}
                </div>
                <div className="lib-body">
                  <div className="lib-title">{b.title}</div>
                  <div className="lib-author">{b.author || '—'}</div>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      <form className="lib-filters" onSubmit={submit}>
        <div className="lib-filters-grid">
          <input className="grow-2" type="text" placeholder="Search by title, author, ISBN…"
                 value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search books" />
          <select value={category} aria-label="Filter by category"
                  onChange={(e) => { const v = Number(e.target.value); setCategory(v); load(q, v, sort) }}>
            <option value={0}>All Categories</option>
            {data?.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}{typeof c.count === 'number' ? ` (${c.count})` : ''}</option>
            ))}
          </select>
          <select value={sort} aria-label="Sort books"
                  onChange={(e) => { setSort(e.target.value); load(q, category, e.target.value) }}>
            <option value="title">Sort: Title</option>
            <option value="author">Sort: Author</option>
            <option value="recent">Sort: Newest</option>
          </select>
          <button type="submit" className="btn-search">
            <i className="fas fa-search"></i> Search
          </button>
        </div>
      </form>

      <div className="lib-section-head">
        <h2><i className="fas fa-book-open"></i> {filtering ? `Results (${data?.results.length ?? 0})` : 'All Books'}</h2>
        {filtering && (
          <button type="button" className="lib-clear-link" onClick={clearFilters}>✕ Clear filters</button>
        )}
      </div>

      {!data ? <p>Loading…</p> : !data.results.length ? (
        <EmptyState icon="📚" title="No books found" message="Try adjusting your search or filters.">
          {filtering && <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>Clear filters</button>}
        </EmptyState>
      ) : (
        <div className="lib-grid">
          {data.results.map((b: BookItem) => (
            <Link key={b.id} to={`/academics/library/${b.id}`} className="lib-card">
              <div className="lib-cover">
                {b.cover ? <img src={b.cover} alt={b.title} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} /> : <i className="fas fa-book"></i>}
                {b.file && (
                  <span className="lib-badge">
                    <i className="fas fa-file-download"></i> {extLabel(b)}
                  </span>
                )}
              </div>
              <div className="lib-body">
                <h3 className="lib-title">{b.title}</h3>
                <div className="lib-author">{b.author || 'Unknown author'}</div>
                <div className="lib-meta">
                  {b.category && (
                    <span className="lib-cat">
                      {b.category_icon && <i className={`fas ${b.category_icon}`}></i>} {b.category}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
