import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'

const GRADE_CLASS: Record<string, string> = {
  sahih: 'grade-sahih',
  hasan: 'grade-hasan',
  daif: 'grade-daif',
}

function gradeClass(grade: string) {
  const key = (grade || '').toLowerCase()
  for (const g of Object.keys(GRADE_CLASS)) {
    if (key.includes(g)) return GRADE_CLASS[g]
  }
  return ''
}

/* ------------------------------------------------------------------ index */
export function HadithIndex() {
  const collections = useCachedData('islam:hadith:collections', apiIslam.hadithCollections)

  return (
    <div className="islam-fade">
      <div className="islam-section-head">
        <h2>The hadith collections</h2>
        <div className="islam-rule" />
        <span className="islam-chip">9 books · 40,943 hadith</span>
      </div>

      <p className="islam-lede" style={{ marginBottom: 18 }}>
        Arabic beside English, chapter by chapter. A hadith enters a learning path only
        when a named scholar records it as <b>ṣaḥīḥ</b> or <b>ḥasan</b>; every entry links
        to its page on sunnah.com.
      </p>

      {collections.loading && (
        <div className="islam-module-grid">
          {Array.from({ length: 9 }).map((_, i) => <div key={i} className="skeleton sk-card" />)}
        </div>
      )}

      {collections.data && (
        <div className="islam-module-grid">
          {collections.data.results.map((c, i) => (
            <Link
              key={c.slug}
              to={`/islam/hadith/${c.slug}`}
              className="islam-module"
              style={{ ['--accent' as string]: i < 2 ? '#0f3d2e' : '#a9853a' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="islam-module-icon"><Icon name="scroll" size={20} /></span>
                <span className="quran-rail-ar">{c.name_ar}</span>
              </div>
              <h3>{c.name_en}</h3>
              <p>{c.author}</p>
              <div className="islam-module-meta">
                <span>{c.count.toLocaleString()} hadith</span>
                {c.authenticity && <span className="islam-chip gold">{c.authenticity}</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------- collection */
export function HadithCollectionPage() {
  const { collection = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const chapter = Number(params.get('chapter')) || 0
  const q = params.get('q') || ''
  const [draft, setDraft] = useState(q)

  const collections = useCachedData('islam:hadith:collections', apiIslam.hadithCollections)
  const chapters = useCachedData(`islam:hadith:${collection}:chapters`, () => apiIslam.hadithChapters(collection))
  const hadiths = useCachedData(
    `islam:hadith:${collection}:${page}:${chapter}:${q}`,
    () => apiIslam.hadiths(collection, { page, chapter, q, perPage: 20 }),
  )

  const meta = collections.data?.results.find((c) => c.slug === collection)
  const chapterList = chapters.data?.results ?? []

  const setParam = (patch: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === '' || v === 0) next.delete(k)
      else next.set(k, String(v))
    })
    setParams(next, { replace: true })
  }

  const pages = hadiths.data?.pages ?? 1
  const pageButtons = useMemo(() => {
    const list: number[] = []
    const start = Math.max(1, page - 2)
    const end = Math.min(pages, start + 4)
    for (let i = start; i <= end; i += 1) list.push(i)
    return list
  }, [page, pages])

  return (
    <div className="islam-fade">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, fontSize: 13 }}>
        <Link to="/islam/hadith" style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>Hadith</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <span style={{ fontWeight: 600 }}>{meta?.name_en || collection}</span>
      </div>

      <div className="islam-section-head">
        <h2>{meta?.name_en || collection}</h2>
        <div className="islam-rule" />
        {meta && <span className="islam-chip">{meta.count.toLocaleString()} hadith</span>}
        {meta?.source_url && (
          <a href={meta.source_url} target="_blank" rel="noreferrer noopener" className="cite">
            sunnah.com <Icon name="external" size={12} />
          </a>
        )}
      </div>

      <div className="islam-toolbar">
        <label className="islam-input">
          <Icon name="search" size={17} />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { setDraft(draft); setParam({ q: draft, page: null }) }
            }}
            placeholder="Search this collection…"
            aria-label="Search this collection"
          />
        </label>
        <select
          className="islam-select"
          value={chapter}
          onChange={(e) => setParam({ chapter: Number(e.target.value) || null, page: null })}
          aria-label="Filter by chapter"
        >
          <option value={0}>All chapters</option>
          {chapterList.map((c) => (
            <option key={c.number} value={c.number}>
              {c.number}. {c.title_en || c.title_ar}
            </option>
          ))}
        </select>
        {q && (
          <button
            type="button"
            className="islam-select"
            style={{ cursor: 'pointer' }}
            onClick={() => { setDraft(''); setParam({ q: null, page: null }) }}
          >Clear search</button>
        )}
      </div>

      {hadiths.loading && (
        <div className="hadith-grid">
          {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 190 }} />)}
        </div>
      )}

      {hadiths.data && hadiths.data.results.length === 0 && (
        <div className="islam-empty">
          <strong>No hadith found</strong>
          <p>Try another chapter or a different search term.</p>
        </div>
      )}

      {hadiths.data && hadiths.data.results.length > 0 && (
        <>
          <div className="hadith-grid">
            {hadiths.data.results.map((h) => (
              <Link key={h.id} to={`/islam/hadith/${h.collection}/${h.number}`} className="hadith-card">
                <div className="hadith-card-top">
                  <span className="islam-chip accent">#{h.number}</span>
                  {h.grade && <span className={`islam-chip ${gradeClass(h.grade)}`}>{h.grade}</span>}
                  {h.chapter && <span className="islam-chip">{h.chapter}</span>}
                  {!h.is_publishable && <span className="islam-chip grade-daif">Not in learning paths</span>}
                </div>
                <div className="arabic small" dir="rtl">{h.arabic}</div>
                <p className="translation">{h.translation}</p>
                <div className="hadith-card-foot">
                  <span>{h.collection_name}</span>
                  <span>Read <Icon name="arrow-right" size={12} /></span>
                </div>
              </Link>
            ))}
          </div>

          <div className="islam-pager">
            <button type="button" disabled={page <= 1} onClick={() => setParam({ page: page - 1 })}>
              ← Previous
            </button>
            {pageButtons.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setParam({ page: p })}
                style={p === page ? { background: 'var(--is-emerald)', color: '#fff', borderColor: 'var(--is-emerald)' } : undefined}
              >{p}</button>
            ))}
            <button type="button" disabled={page >= pages} onClick={() => setParam({ page: page + 1 })}>
              Next →
            </button>
          </div>
          <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--is-faint)', marginTop: 8 }}>
            Page {page} of {pages} · {hadiths.data.count.toLocaleString()} hadith
          </p>
        </>
      )}
    </div>
  )
}

/* ----------------------------------------------------------------- detail */
export function HadithDetailPage() {
  const { collection = '', number = '' } = useParams()
  const detail = useCachedData(
    `islam:hadith:${collection}:${number}`,
    () => apiIslam.hadith(collection, Number(number)),
  )
  const [copied, setCopied] = useState(false)

  async function copy() {
    if (!detail.data) return
    try {
      await navigator.clipboard.writeText(
        `${detail.data.arabic}\n\n${detail.data.translation}\n\n${detail.data.collection_name} ${detail.data.number}`,
      )
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch { /* ignore */ }
  }

  if (detail.loading) {
    return <div className="skeleton" style={{ height: 320 }} />
  }
  if (detail.error || !detail.data) {
    return (
      <div className="islam-empty">
        <strong>Hadith not found</strong>
        <p>It may have moved. <Link to={`/islam/hadith/${collection}`}>Back to the collection</Link>.</p>
      </div>
    )
  }

  const h = detail.data

  return (
    <div className="islam-fade">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, fontSize: 13 }}>
        <Link to="/islam/hadith" style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>Hadith</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <Link to={`/islam/hadith/${h.collection}`} style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>{h.collection_name}</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <span style={{ fontWeight: 600 }}>#{h.number}</span>
      </div>

      <article className="islam-card hadith-detail" style={{ padding: '28px 30px' }}>
        <div className="hadith-card-top">
          <span className="islam-chip accent">{h.collection_name} #{h.number}</span>
          {h.grade && <span className={`islam-chip ${gradeClass(h.grade)}`}>{h.grade}</span>}
          {h.graded_by && <span className="islam-chip">Graded by {h.graded_by}</span>}
          {h.chapter && <span className="islam-chip">{h.chapter}</span>}
        </div>

        <div className="arabic" dir="rtl">{h.arabic}</div>
        <p className="translation">{h.translation}</p>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--is-border)' }}>
          <button type="button" className="islam-btn ghost" onClick={copy}>
            <Icon name={copied ? 'check' : 'copy'} size={15} /> {copied ? 'Copied' : 'Copy'}
          </button>
          {h.source_url && (
            <a href={h.source_url} target="_blank" rel="noreferrer noopener" className="islam-btn ghost">
              <Icon name="external" size={15} /> Read on sunnah.com
            </a>
          )}
          <Link to={`/islam/hadith/${h.collection}`} className="islam-btn ghost">
            <Icon name="arrow-left" size={15} /> Back to {h.collection_name}
          </Link>
        </div>

        {!h.is_publishable && (
          <div className="islam-note" style={{ marginTop: 18 }}>
            <Icon name="info" size={16} />
            <span>
              This report is outside the ṣaḥīḥ/ḥasan set used by learning paths, so it is
              shown for reference only and is never used as a lesson source.
            </span>
          </div>
        )}
      </article>
    </div>
  )
}
