import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiLibrary, BookItem, LibraryPayload } from '../lib/api'

export default function Library() {
  const [data, setData] = useState<LibraryPayload | null>(null)
  const [q, setQ] = useState('')
  const [category, setCategory] = useState(0)
  const [error, setError] = useState('')

  const load = (query = q, cat = category) => {
    apiLibrary(query, cat).then(setData).catch((e) => setError(String(e)))
  }
  useEffect(() => { load('', 0) }, [])

  function submit(e: FormEvent) {
    e.preventDefault()
    load()
  }

  const featured = data?.results.slice(0, 6) || []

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
                  {b.cover ? <img src={b.cover} alt={b.title} loading="lazy" /> : <i className="fas fa-book"></i>}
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
        <input type="text" placeholder="Search by title or author…" value={q}
               onChange={(e) => setQ(e.target.value)} />
        <select value={category} onChange={(e) => { const v = Number(e.target.value); setCategory(v); load(q, v) }}>
          <option value={0}>All categories</option>
          {data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button type="submit" className="btn btn-primary">Search</button>
      </form>

      <div className="lib-grid">
        {data?.results.map((b: BookItem) => (
          <Link key={b.id} to={`/academics/library/${b.id}`} className="lib-card">
            <div className="lib-cover">
              {b.cover ? <img src={b.cover} alt={b.title} loading="lazy" /> : <i className="fas fa-book"></i>}
            </div>
            <div className="lib-body">
              <div className="lib-title">{b.title}</div>
              <div className="lib-author">{b.author || '—'}</div>
              <div className="lib-author">{b.category}</div>
            </div>
          </Link>
        ))}
      </div>
    </>
  )
}
