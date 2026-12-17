import { useEffect, useMemo, useState } from 'react'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'

const PAGE_SIZE = 20

export default function Duas() {
  const categories = useCachedData('islam:duas:categories', apiIslam.duaCategories)
  const [active, setActive] = useState('')
  const [q, setQ] = useState('')
  const [copied, setCopied] = useState<number | null>(null)
  const [shown, setShown] = useState(PAGE_SIZE)

  const duas = useCachedData(
    `islam:duas:${active}:${q}`,
    () => apiIslam.duas(active, q),
  )

  // A new filter starts from the top of the list again.
  useEffect(() => { setShown(PAGE_SIZE) }, [active, q])

  const cats = categories.data?.results ?? []
  const total = useMemo(() => cats.reduce((sum, c) => sum + c.count, 0), [cats])
  const results = duas.data?.results ?? []
  const visible = results.slice(0, shown)

  async function copy(d: { id: number; arabic: string; translation: string; reference: string }) {
    try {
      await navigator.clipboard.writeText(
        [d.arabic, d.translation, d.reference].filter(Boolean).join('\n\n'),
      )
      setCopied(d.id)
      setTimeout(() => setCopied(null), 1600)
    } catch { /* ignore */ }
  }

  return (
    <div className="islam-fade">
      <div className="islam-section-head">
        <h2>Duas &amp; dhikr</h2>
        <div className="islam-rule" />
        <span className="islam-chip">{total} duas</span>
      </div>

      <p className="islam-lede" style={{ marginBottom: 18 }}>
        From Hisn al-Muslim — the supplications of the day, with the reference for each one.
        Arabic is shown exactly as transmitted.
      </p>

      <div className="islam-toolbar dua-toolbar">
        <label className="islam-input dua-cat-field">
          <Icon name="sliders" size={16} />
          <span className="dua-cat-field-label">Category</span>
          <select
            value={active}
            onChange={(e) => setActive(e.target.value)}
            aria-label="Choose a dua category"
          >
            <option value="">All duas ({total})</option>
            {cats.map((c) => (
              <option key={c.slug} value={c.slug}>{c.title} ({c.count})</option>
            ))}
          </select>
          <Icon name="chevron-down" size={14} className="dua-cat-chevron" />
        </label>
        <label className="islam-input dua-search">
          <Icon name="search" size={17} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search duas by title or meaning…"
            aria-label="Search duas"
          />
        </label>
      </div>

      {duas.loading && (
        <div className="dua-list">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 180 }} />)}
        </div>
      )}

      {duas.data && results.length === 0 && (
        <div className="islam-empty">
          <strong>No dua found</strong>
          <p>Try another category or a shorter search term.</p>
        </div>
      )}

      {results.length > 0 && (
        <div className="dua-list">
          {visible.map((d) => (
            <article key={d.id} className="dua-card">
              <div className="dua-card-top">
                <h3>{d.title}</h3>
                <button
                  type="button"
                  className="islam-chip"
                  style={{ cursor: 'pointer' }}
                  onClick={() => copy(d)}
                >
                  <Icon name={copied === d.id ? 'check' : 'copy'} size={12} />
                  {copied === d.id ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="arabic" dir="rtl">{d.arabic}</div>
              {d.transliteration && (
                <p className="translation" style={{ marginTop: 10, fontStyle: 'italic', color: 'var(--is-muted)' }}>
                  {d.transliteration}
                </p>
              )}
              {d.translation && <p className="translation">{d.translation}</p>}
              {d.reference && <p className="reference">{d.reference}</p>}
            </article>
          ))}
        </div>
      )}

      {results.length > visible.length && (
        <div className="islam-loadmore">
          <button
            type="button"
            className="islam-btn ghost"
            onClick={() => setShown((n) => n + PAGE_SIZE)}
          >
            Show {Math.min(PAGE_SIZE, results.length - visible.length)} more
          </button>
          <span>
            Showing {visible.length} of {results.length}
          </span>
        </div>
      )}
    </div>
  )
}
