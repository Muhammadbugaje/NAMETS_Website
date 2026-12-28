import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  apiBlob, apiPublishedCertificates, certificateDownloadUrl, downloadBlob,
  type PublishedCertificate, type PublishedCertificatesPage,
} from '../lib/api'
import { scrollToY } from '../lib/scrollMemory'
import PdfPreviewModal from '../components/PdfPreviewModal'
import CertificateCard from '../components/certificate/CertificateCard'

const PAGE_SIZE = 12

function pageList(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set<number>([1, total, current, current - 1, current + 1])
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  let prev = 0
  for (const p of sorted) {
    if (prev && p - prev > 1) out.push('…')
    out.push(p)
    prev = p
  }
  return out
}

export default function Awards() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = (searchParams.get('q') || '').trim()
  const category = searchParams.get('category') || ''
  const page = Math.max(1, Number(searchParams.get('page') || 1) || 1)

  const [input, setInput] = useState(q)
  const [debounced, setDebounced] = useState(q)
  const pushedQ = useRef(q)
  const [data, setData] = useState<PublishedCertificatesPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')

  const [preview, setPreview] = useState<{ url: string; item: PublishedCertificate } | null>(null)
  const [busy, setBusy] = useState('')
  const urlRef = useRef('')
  const firstLoad = useRef(true)

  // Keep the input in sync when the URL changes externally (back/forward).
  useEffect(() => {
    if (q !== pushedQ.current) {
      pushedQ.current = q
      setInput(q)
    }
  }, [q])

  // Debounce typing before updating the URL/query.
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(input.trim()), 300)
    return () => window.clearTimeout(t)
  }, [input])

  useEffect(() => {
    if (debounced === q) return
    pushedQ.current = debounced
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (debounced) next.set('q', debounced)
      else next.delete('q')
      next.delete('page')
      return next
    }, { replace: true })
  }, [debounced, q, setSearchParams])

  // Server-backed page fetch (search, category and page are all server-side).
  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    apiPublishedCertificates({ page, pageSize: PAGE_SIZE, q, category })
      .then((res) => {
        if (!alive) return
        setData(res)
        // Reset onboarding jump when filters shrink the result set.
        if (res.page !== page) {
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev)
            if (res.page > 1) next.set('page', String(res.page))
            else next.delete('page')
            return next
          }, { replace: true })
        }
      })
      .catch((err) => {
        if (!alive) return
        setError(err instanceof Error ? err.message : 'Could not load awards. Please try again.')
      })
      .finally(() => { if (alive) { setLoading(false); firstLoad.current = false } })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, q, category])

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
  }, [])

  const updateParams = (patch: Record<string, string | null>, replace = false) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      return next
    }, { replace })
  }

  const changeCategory = (value: string) => {
    updateParams({ category: value || null, page: null })
  }

  const clearFilters = () => {
    pushedQ.current = ''
    setInput('')
    setDebounced('')
    updateParams({ q: null, category: null, page: null })
  }

  const goToPage = (next: number) => {
    const total = data?.pages ?? 1
    const target = Math.max(1, Math.min(next, total))
    if (target === page) return
    updateParams({ page: target > 1 ? String(target) : null })
    scrollToY(0, { duration: 320 })
  }

  function closePreview() {
    setPreview(null)
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = ''
    }
  }

  async function openPreview(item: PublishedCertificate) {
    if (busy) return
    setActionError('')
    setBusy(`view:${item.id}`)
    try {
      const blob = await apiBlob(item.preview_url)
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = URL.createObjectURL(blob)
      setPreview({ url: urlRef.current, item })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not open this certificate.')
    } finally {
      setBusy('')
    }
  }

  async function download(item: PublishedCertificate) {
    if (busy) return
    setActionError('')
    setBusy(`dl:${item.id}`)
    try {
      const blob = await apiBlob(certificateDownloadUrl(item.preview_url))
      downloadBlob(blob, `${item.number}-certificate.pdf`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setActionError(/403|forbidden/i.test(msg)
        ? 'You do not have permission to download this certificate.'
        : (msg || 'Could not download this certificate.'))
    } finally {
      setBusy('')
    }
  }

  const results = data?.results ?? []
  const total = data?.total ?? data?.count ?? 0
  const pages = data?.pages ?? 1
  const categories = useMemo(
    () => data?.categories ?? [],
    [data?.categories],
  )
  const hasFilters = Boolean(q || category)
  const modalTitle = preview
    ? `${preview.item.title || preview.item.award_title || 'Certificate'} — ${preview.item.name}`
    : ''
  const modalDownload = preview?.item.can_download === true

  return (
    <>
      <section className="page-her card-reveal" data-bg="dark" style={{ backgroundColor: '#0F3D2E' }}>
        <div className="page-her-deco page-her-deco-1" aria-hidden="true"></div>
        <div className="page-her-deco page-her-deco-2" aria-hidden="true"></div>
        <span className="page-her-badge">Recognition</span>
        <h1 className="page-her-title">Awards &amp; Certificates</h1>
        <p className="page-her-subtitle">
          Certificates of appreciation, service, leadership and excellence awarded by NAMETS
          and published by the ICT Officer for the community to celebrate.
        </p>
        <div className="page-her-divider"></div>
      </section>

      <div className="filter-bar awards-filter-bar">
        <input
          type="search"
          className="search-input"
          placeholder="Search by recipient, award, number…"
          aria-label="Search awards and certificates"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <select
          value={category}
          aria-label="Filter by category"
          onChange={(e) => changeCategory(e.target.value)}
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}{c.count ? ` (${c.count})` : ''}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button type="button" className="btn-clear" onClick={clearFilters}>
            <i className="fas fa-times" aria-hidden="true" /> Clear
          </button>
        )}
        <span className="result-count" aria-live="polite">
          {loading && !data
            ? 'Loading…'
            : `${total} ${total === 1 ? 'award' : 'awards'}`}
        </span>
      </div>

      {actionError && (
        <p className="home-certs-error" role="alert">
          <i className="fas fa-triangle-exclamation" aria-hidden="true" /> {actionError}
        </p>
      )}

      {error && (
        <div className="empty-state card-reveal" role="alert">
          <span className="empty-state-icon">⚠️</span>
          <h3>Could not load awards</h3>
          <p>{error}</p>
        </div>
      )}

      {!error && loading && !data && (
        <div className="awards-grid" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="awards-skeleton" aria-hidden="true">
              <div className="skeleton awards-skeleton-paper" />
              <div className="skeleton awards-skeleton-line" />
              <div className="skeleton awards-skeleton-line short" />
            </div>
          ))}
        </div>
      )}

      {!error && data && (
        <>
          {loading && <div className="awards-loading-bar" aria-hidden="true" />}
          {results.length > 0 ? (
            <div className={`awards-grid${loading ? ' is-loading' : ''}`} aria-busy={loading}>
              {results.map((item) => (
                <CertificateCard
                  key={item.id}
                  item={item}
                  onPreview={(c) => void openPreview(c)}
                  previewBusy={busy === `view:${item.id}`}
                  onDownload={(c) => void download(c)}
                  downloadBusy={busy === `dl:${item.id}`}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state card-reveal">
              <span className="empty-state-icon">🏅</span>
              <h3>No awards found</h3>
              <p>
                {hasFilters
                  ? 'Try adjusting your search or category filter.'
                  : 'Published certificates will appear here once the ICT Officer publishes them.'}
              </p>
            </div>
          )}

          {pages > 1 && (
            <nav className="awards-pagination" aria-label="Awards pagination">
              <button
                type="button"
                className="pagination-btn"
                disabled={page <= 1 || loading}
                onClick={() => goToPage(page - 1)}
                aria-label="Previous page"
              >
                <i className="fas fa-chevron-left" aria-hidden="true" /> <span>Prev</span>
              </button>
              <span className="pagination-pages">
                {pageList(page, pages).map((p, idx) =>
                  p === '…' ? (
                    <span key={`gap-${idx}`} className="pagination-gap" aria-hidden="true">…</span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      className={`pagination-page${p === page ? ' is-current' : ''}`}
                      aria-current={p === page ? 'page' : undefined}
                      disabled={loading}
                      onClick={() => goToPage(p)}
                    >
                      {p}
                    </button>
                  ),
                )}
              </span>
              <button
                type="button"
                className="pagination-btn"
                disabled={page >= pages || loading}
                onClick={() => goToPage(page + 1)}
                aria-label="Next page"
              >
                <span>Next</span> <i className="fas fa-chevron-right" aria-hidden="true" />
              </button>
              <span className="pagination-summary">Page {page} of {pages}</span>
            </nav>
          )}
        </>
      )}

      {preview && (
        <PdfPreviewModal
          title={modalTitle}
          url={preview.url}
          filename={`${preview.item.number}-certificate.pdf`}
          onClose={closePreview}
          onDownload={modalDownload ? () => download(preview.item) : undefined}
          busy={busy === `dl:${preview.item.id}`}
        />
      )}
    </>
  )
}
