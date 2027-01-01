import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import type { Dua } from '../../lib/islam'
import Icon from './Icon'
import './duas.css'

/** A long narration: the reader opens it if they want the full story. */
const LONG = 260

export default function Duas() {
  const categories = useCachedData('islam:duas:categories', apiIslam.duaCategories)
  const [params, setParams] = useSearchParams()
  const active = params.get('topic') || ''
  const [typed, setTyped] = useState('')
  const [q, setQ] = useState('')
  const top = useRef<HTMLDivElement | null>(null)

  // Search once typing pauses, not on every letter.
  useEffect(() => {
    const t = setTimeout(() => setQ(typed.trim()), 300)
    return () => clearTimeout(t)
  }, [typed])

  const cats = (categories.data?.results ?? []).filter((c) => c.count > 0)
  const total = cats.reduce((sum, c) => sum + c.count, 0)
  const current = cats.find((c) => c.slug === active)
  const open = !!active || !!q

  function pick(slug: string) {
    setTyped(''); setQ('')
    setParams(slug ? { topic: slug } : {}, { preventScrollReset: true })
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }

  return (
    <div className="islam-fade duas">
      <div className="islam-section-head">
        <h2>Duas and dhikr</h2>
        <div className="islam-rule" />
        {total > 0 && <span className="islam-chip">{total} duas</span>}
      </div>
      <p className="islam-lede">
        Supplications from the Quran, Hisn al-Muslim and the hadith collections. Each one shows where it comes from,
        and hadith outside Bukhari and Muslim are included only when graded sound.
      </p>

      <label className="islam-input duas-search">
        <Icon name="search" size={17} />
        <input value={typed} onChange={(e) => setTyped(e.target.value)} type="search"
               placeholder="Search by word, in English or Arabic" aria-label="Search duas" />
      </label>

      <div ref={top} className="duas-top" />
      {categories.error && !cats.length && (
        <div className="islam-empty"><strong>The duas didn’t load</strong>
          <button type="button" className="islam-btn ghost" onClick={categories.refetch}>Try again</button></div>
      )}
      {!open && (
        <div className="duas-topics">
          {!cats.length && !categories.error && Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton" />)}
          {cats.map((c) => (
            <button key={c.slug} type="button" onClick={() => pick(c.slug)}>
              <b>{c.title}</b><span>{c.count}</span>
            </button>
          ))}
        </div>
      )}
      {open && (
        <>
          <div className="duas-strip" role="group" aria-label="Topics">
            <button type="button" onClick={() => pick('')}>All topics</button>
            {cats.map((c) => (
              <button key={c.slug} type="button" aria-pressed={!q && c.slug === active} onClick={() => pick(c.slug)}
                      ref={(el) => { if (el && c.slug === active && !el.dataset.seen) { el.dataset.seen = '1'; el.parentElement!.scrollLeft = el.offsetLeft - 90 } }}>
                {c.title}
              </button>
            ))}
          </div>
          <h3 className="duas-title">{q ? `Results for “${q}”` : current?.title}</h3>
          <DuaList key={q ? `q:${q}` : active} category={q ? '' : active} q={q} />
        </>
      )}
    </div>
  )
}

function DuaList({ category, q }: { category: string; q: string }) {
  const first = useCachedData(`islam:duas:v2:${category}:${q}`, () => apiIslam.duas(category, q))
  const [more, setMore] = useState<Dua[]>([])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const end = useRef<HTMLDivElement | null>(null)
  const count = first.data?.count ?? 0
  const list = [...(first.data?.results ?? []), ...more]
  const left = count - list.length

  async function next() {
    if (busy || left <= 0) return
    setBusy(true); setFailed(false)
    try {
      const page = await apiIslam.duas(category, q, list.length)
      setMore((m) => [...m, ...page.results])
    } catch { setFailed(true) } finally { setBusy(false) }
  }
  const nextRef = useRef(next)
  nextRef.current = next
  useEffect(() => {
    if (!end.current || left <= 0 || failed) return
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) void nextRef.current() }, { rootMargin: '900px' })
    io.observe(end.current)
    return () => io.disconnect()
  }, [left, failed])

  if (!first.data && first.error) {
    return <div className="islam-empty"><strong>These duas didn’t load</strong>
      <button type="button" className="islam-btn ghost" onClick={first.refetch}>Try again</button></div>
  }
  if (!first.data) return <div className="dua-list">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 180 }} />)}</div>
  if (!list.length) return <div className="islam-empty"><strong>No dua found</strong><p>Try a shorter word, or choose a topic.</p></div>
  return (
    <>
      <div className="dua-list">{list.map((d) => <DuaCard key={d.id} d={d} />)}</div>
      {left > 0 && (
        <div className="islam-loadmore" ref={end}>
          <button type="button" className="islam-btn ghost" onClick={() => void next()} disabled={busy}>
            {busy ? 'Loading more' : failed ? 'Try again' : `Show more (${left} left)`}
          </button>
        </div>
      )}
    </>
  )
}

function DuaCard({ d }: { d: Dua }) {
  const [copied, setCopied] = useState(false)
  const [full, setFull] = useState(false)
  const long = d.translation.length > LONG
  async function copy() {
    try {
      await navigator.clipboard.writeText([d.arabic, d.transliteration, d.translation, d.reference].filter(Boolean).join('\n\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch { /* clipboard blocked */ }
  }
  return (
    <article className="dua-card">
      <div className="dua-card-top">
        <h3>{d.title}</h3>
        <button type="button" className="islam-chip" onClick={() => void copy()} aria-live="polite">
          <Icon name={copied ? 'check' : 'copy'} size={13} /> {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div className="arabic" dir="rtl" lang="ar">{d.arabic}</div>
      {d.transliteration && <p className="translation duas-latin">{d.transliteration}</p>}
      {d.translation && <p className={`translation${long && !full ? ' is-cut' : ''}`}>{d.translation}</p>}
      {long && <button type="button" className="duas-full" aria-expanded={full} onClick={() => setFull(!full)}>{full ? 'Show less' : 'Read the full narration'}</button>}
      {d.reference && <p className="reference" dir="auto">{d.reference}</p>}
    </article>
  )
}
