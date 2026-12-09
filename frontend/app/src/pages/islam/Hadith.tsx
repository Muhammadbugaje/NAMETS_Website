import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'
import { speakHadith, speechSupported } from '../../lib/hadithAudio'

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

/* List-position memory: leave page 3 of a collection, open a hadith, come
   back — you land on page 3 again (chapter + search included). */
interface HadithListState { page: number; chapter: number; q: string }

function listStateKey(slug: string) { return `namets:hadith:list:${slug}` }

function readListState(slug: string): HadithListState | null {
  try {
    const raw = localStorage.getItem(listStateKey(slug))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return {
      page: Math.max(1, Number(parsed.page) || 1),
      chapter: Math.max(0, Number(parsed.chapter) || 0),
      q: String(parsed.q || ''),
    }
  } catch { return null }
}

function writeListState(slug: string, state: HadithListState) {
  try { localStorage.setItem(listStateKey(slug), JSON.stringify(state)) } catch { /* ignore */ }
}

function listQueryString(state: HadithListState | null): string {
  if (!state) return ''
  const p = new URLSearchParams()
  if (state.page > 1) p.set('page', String(state.page))
  if (state.chapter) p.set('chapter', String(state.chapter))
  if (state.q) p.set('q', state.q)
  const s = p.toString()
  return s ? `?${s}` : ''
}

function shortChapter(title: string): string {
  const tail = title.split('—').pop()?.trim()
  return tail && tail.length < title.length ? tail : title
}

function matnArabic(h: { matn_ar?: string; arabic: string }): string {
  return (h.matn_ar || h.arabic || '').trim()
}

function matnEnglish(h: { matn_en?: string; translation: string }): string {
  return (h.matn_en || h.translation || '').trim()
}

/** 🎧 Listen on every card: narrates the matn in Arabic, then English. */
function CardListen({ arabic, english }: { arabic: string; english: string }) {
  const [playing, setPlaying] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  useEffect(() => () => { stopRef.current?.() }, [])
  if (!speechSupported()) return null
  return (
    <button
      type="button"
      className={`hadith-card-listen${playing ? ' is-playing' : ''}`}
      aria-label={playing ? 'Stop narration' : 'Listen to this hadith in Arabic and English'}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (playing) { stopRef.current?.(); setPlaying(false); return }
        stopRef.current = speakHadith({
          arabic, english, kind: 'both',
          onDone: () => setPlaying(false),
        })
        setPlaying(true)
      }}
    >
      {playing ? '■ Stop' : '🎧 Listen'}
    </button>
  )
}

/* ------------------------------------------------------------------ index */
export function HadithIndex() {
  const collections = useCachedData('islam:hadith:collections', apiIslam.hadithCollections)

  return (
    <div className="islam-fade">
      <div className="islam-section-head">
        <h2>The hadith collections</h2>
        <div className="islam-rule" />
        <span className="islam-chip">
          {collections.data
            ? `${collections.data.results.length} books · ${collections.data.results.reduce((n, c) => n + c.count, 0).toLocaleString()} hadith`
            : '…'}
        </span>
      </div>

      <p className="islam-lede" style={{ marginBottom: 18 }}>
        Arabic beside English, chapter by chapter — with the narration chain folded away
        so the Prophet’s ﷺ words stand out, listen-as-you-read audio, and previous/next
        navigation on every hadith. A hadith enters a learning path only when a named
        scholar records it as <b>ṣaḥīḥ</b> or <b>ḥasan</b>; every entry links to sunnah.com.
      </p>

      {collections.loading && (
        <div className="islam-module-grid">
          {Array.from({ length: 10 }).map((_, i) => <div key={i} className="skeleton sk-card" />)}
        </div>
      )}

      {collections.data && (
        <div className="islam-module-grid">
          {[...collections.data.results]
            .sort((a, b) => (a.slug === 'umdatul-ahkam' ? -1 : b.slug === 'umdatul-ahkam' ? 1 : 0))
            .map((c, i) => (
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
                {c.slug === 'umdatul-ahkam' && <span className="islam-chip gold">80 chapters · start here</span>}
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

  // Restore the remembered page/chapter/search when arriving bare
  // (e.g. from a hadith detail's Back link or the collections index).
  const restoredRef = useRef(false)
  useEffect(() => {
    if (restoredRef.current || !collection) return
    restoredRef.current = true
    if (!params.get('page') && !params.get('chapter') && !params.get('q')) {
      const saved = readListState(collection)
      if (saved && (saved.page > 1 || saved.chapter || saved.q)) {
        const next = new URLSearchParams()
        if (saved.page > 1) next.set('page', String(saved.page))
        if (saved.chapter) next.set('chapter', String(saved.chapter))
        if (saved.q) next.set('q', saved.q)
        setParams(next, { replace: true })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection])

  // Remember every list position so returning from a hadith lands here.
  useEffect(() => {
    if (collection) writeListState(collection, { page, chapter, q })
  }, [collection, page, chapter, q])

  useEffect(() => { setDraft(q) }, [q])

  // Pager/filter changes bring the list head back into view.
  const prevViewRef = useRef(`${page}:${chapter}`)
  const headRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const key = `${page}:${chapter}`
    if (prevViewRef.current !== key) {
      prevViewRef.current = key
      headRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [page, chapter])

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
    <div className="islam-fade" ref={headRef}>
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
                  {h.narrator && <span className="islam-chip gold hadith-narrator-chip" title={h.narrator}>Narrated by {h.narrator}</span>}
                  {h.grade && <span className={`islam-chip ${gradeClass(h.grade)}`}>{h.grade}</span>}
                  {h.chapter && <span className="islam-chip">{shortChapter(h.chapter)}</span>}
                  {!h.is_publishable && <span className="islam-chip grade-daif">Not in learning paths</span>}
                </div>
                <div className="arabic small hadith-card-matn" dir="rtl">{matnArabic(h)}</div>
                <p className="translation">{matnEnglish(h) || 'Translation coming soon.'}</p>
                <div className="hadith-card-foot">
                  <span>{h.collection_name}</span>
                  <CardListen arabic={matnArabic(h)} english={matnEnglish(h)} />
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

/** Browser-voice narration: Arabic, English, or both in sequence.
    Uses the device's own Arabic/English voices (no audio files to host),
    chunked into short utterances so long hadiths don't stall. */
function HadithAudio({ arabic, english }: { arabic: string; english: string }) {
  const [playing, setPlaying] = useState<'ar' | 'en' | 'both' | null>(null)
  const [rate, setRate] = useState(1)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const runRef = useRef(0)

  const stop = useCallback(() => {
    runRef.current += 1
    if (supported) window.speechSynthesis.cancel()
    setPlaying(null)
  }, [supported])

  useEffect(() => () => {
    runRef.current += 1
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [arabic, english])

  if (!supported) return null

  function chunksOf(text: string): string[] {
    const sentences = text.split(/(?<=[.!؟?:؛])\s+/)
    const out: string[] = []
    let cur = ''
    for (const s of sentences.map((x) => x.trim()).filter(Boolean)) {
      if ((cur + ' ' + s).trim().length > 180 && cur) { out.push(cur); cur = s }
      else cur = (cur + ' ' + s).trim()
      if (cur.length > 220) { out.push(cur); cur = '' }
    }
    if (cur) out.push(cur)
    return out.length ? out : [text]
  }

  function speak(text: string, lang: 'ar' | 'en', onDone?: () => void) {
    const run = runRef.current
    const parts = chunksOf(text)
    let i = 0
    const next = () => {
      if (runRef.current !== run) return
      if (i >= parts.length) { onDone?.(); return }
      const u = new SpeechSynthesisUtterance(parts[i])
      i += 1
      u.lang = lang === 'ar' ? 'ar-SA' : 'en-US'
      u.rate = rate
      const voices = window.speechSynthesis.getVoices()
      const voice = voices.find((v) => v.lang?.toLowerCase().startsWith(lang === 'ar' ? 'ar' : 'en'))
      if (voice) u.voice = voice
      u.onend = next
      u.onerror = next
      window.speechSynthesis.speak(u)
    }
    next()
  }

  function play(kind: 'ar' | 'en' | 'both') {
    stop()
    window.setTimeout(() => {
      setPlaying(kind)
      if (kind === 'ar') speak(arabic, 'ar', () => setPlaying(null))
      else if (kind === 'en') speak(english, 'en', () => setPlaying(null))
      else speak(arabic, 'ar', () => speak(english, 'en', () => setPlaying(null)))
    }, 60)
  }

  return (
    <div className="hadith-audio" aria-label="Listen to this hadith">
      <span className="hadith-audio-label">🎧 Listen</span>
      <button type="button" className={`islam-btn ghost${playing === 'ar' ? ' active' : ''}`}
              disabled={!arabic} onClick={() => (playing ? stop() : play('ar'))}>
        {playing === 'ar' ? 'Stop' : 'Arabic'}
      </button>
      {english && (
        <button type="button" className={`islam-btn ghost${playing === 'en' ? ' active' : ''}`}
                onClick={() => (playing ? stop() : play('en'))}>
          {playing === 'en' ? 'Stop' : 'English'}
        </button>
      )}
      {arabic && english && (
        <button type="button" className={`islam-btn ghost${playing === 'both' ? ' active' : ''}`}
                onClick={() => (playing ? stop() : play('both'))}>
          {playing === 'both' ? 'Stop' : 'Arabic then English'}
        </button>
      )}
      <label className="hadith-audio-rate">
        Speed
        <select value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Narration speed">
          <option value={0.8}>0.8×</option>
          <option value={1}>1×</option>
          <option value={1.15}>1.15×</option>
          <option value={1.3}>1.3×</option>
        </select>
      </label>
      <span className="hadith-audio-note">Uses your device’s Arabic/English voice.</span>
    </div>
  )
}

export function HadithDetailPage() {
  const { collection = '', number = '' } = useParams()
  const detail = useCachedData(
    `islam:hadith:${collection}:${number}`,
    () => apiIslam.hadith(collection, Number(number)),
  )
  const [copied, setCopied] = useState(false)

  const backState = readListState(collection)
  const backTo = `/islam/hadith/${collection}${listQueryString(backState)}`

  const h = detail.data
  const prevNumber = h?.prev_number ?? null
  const nextNumber = h?.next_number ?? null

  // Warm the neighbours so ←/→ feels instant.
  useEffect(() => {
    if (!h) return
    if (prevNumber != null) void apiIslam.hadith(h.collection, prevNumber).catch(() => {})
    if (nextNumber != null) void apiIslam.hadith(h.collection, nextNumber).catch(() => {})
  }, [h, prevNumber, nextNumber])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (!h) return
      if (e.key === 'ArrowLeft' && prevNumber != null) {
        document.querySelector<HTMLAnchorElement>('[data-hadith-prev="1"]')?.click()
      } else if (e.key === 'ArrowRight' && nextNumber != null) {
        document.querySelector<HTMLAnchorElement>('[data-hadith-next="1"]')?.click()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [h, prevNumber, nextNumber])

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
  if (detail.error || !detail.data || !h) {
    return (
      <div className="islam-empty">
        <strong>Hadith not found</strong>
        <p>It may have moved. <Link to={backTo}>Back to the collection</Link>.</p>
      </div>
    )
  }

  const arMatn = matnArabic(h)
  const enMatn = matnEnglish(h)
  const chainAr = [h.isnad_ar, h.post_ar].filter(Boolean).join(' ')
  const chainEn = [h.isnad_en, h.post_en].filter(Boolean).join(' ')

  const navButtons = (size: 'top' | 'bottom') => (
    <div className={`hadith-prevnext hadith-prevnext-${size}`} aria-label="Previous and next hadith">
      {prevNumber != null ? (
        <Link
          data-hadith-prev="1"
          to={`/islam/hadith/${h.collection}/${prevNumber}`}
          className="islam-btn ghost hadith-nav-btn"
        >
          <Icon name="arrow-left" size={15} /> Previous <span>#{prevNumber}</span>
        </Link>
      ) : (
        <span className="islam-btn ghost hadith-nav-btn is-disabled" aria-disabled="true">← Previous</span>
      )}
      <Link to={backTo} className="islam-btn ghost hadith-nav-btn hadith-nav-list">
        <Icon name="scroll" size={15} /> {h.collection_name}
        {backState && backState.page > 1 ? ` · page ${backState.page}` : ''}
      </Link>
      {nextNumber != null ? (
        <Link
          data-hadith-next="1"
          to={`/islam/hadith/${h.collection}/${nextNumber}`}
          className="islam-btn ghost hadith-nav-btn"
        >
          Next <span>#{nextNumber}</span> <Icon name="arrow-right" size={15} />
        </Link>
      ) : (
        <span className="islam-btn ghost hadith-nav-btn is-disabled" aria-disabled="true">Next →</span>
      )}
    </div>
  )

  return (
    <div className="islam-fade">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, fontSize: 13 }}>
        <Link to="/islam/hadith" style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>Hadith</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <Link to={backTo} style={{ color: 'var(--is-muted)', textDecoration: 'none' }}>{h.collection_name}</Link>
        <span style={{ color: 'var(--is-faint)' }}>/</span>
        <span style={{ fontWeight: 600 }}>#{h.number}</span>
      </div>

      {navButtons('top')}

      <article className="islam-card hadith-detail" style={{ padding: '28px 30px' }}>
        <div className="hadith-card-top">
          <span className="islam-chip accent">{h.collection_name} #{h.number}</span>
          {h.narrator && <span className="islam-chip gold">Narrated by {h.narrator}</span>}
          {h.grade && <span className={`islam-chip ${gradeClass(h.grade)}`}>{h.grade}</span>}
          {h.graded_by && <span className="islam-chip">Graded by {h.graded_by}</span>}
          {h.chapter && (
            <span className="islam-chip" title={h.chapter_title_ar && h.chapter_number ? `${h.chapter_number}. ${h.chapter}` : h.chapter}>
              {h.chapter_number ? `Chapter ${h.chapter_number} · ` : ''}{shortChapter(h.chapter)}
            </span>
          )}
        </div>

        {chainAr && (
          <details className="hadith-chain">
            <summary>Chain of narration &amp; context (Arabic)</summary>
            <div className="arabic hadith-chain-text" dir="rtl">{chainAr}</div>
          </details>
        )}

        <div className="hadith-matn-label">✦ The narration</div>
        <div className="hadith-matn hadith-matn-ar" dir="rtl">
          <div className="arabic">{arMatn}</div>
        </div>

        {chainEn && (
          <details className="hadith-chain">
            <summary>Chain of narration &amp; context (English)</summary>
            <p className="translation hadith-chain-text">{chainEn}</p>
          </details>
        )}

        {enMatn && (
          <div className="hadith-matn hadith-matn-en">
            <p className="translation">{enMatn}</p>
          </div>
        )}
        {!enMatn && <p className="translation muted">English translation coming soon for this entry.</p>}

        <HadithAudio arabic={arMatn} english={enMatn} />

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--is-border)' }}>
          <button type="button" className="islam-btn ghost" onClick={copy}>
            <Icon name={copied ? 'check' : 'copy'} size={15} /> {copied ? 'Copied' : 'Copy'}
          </button>
          {h.source_url && (
            <a href={h.source_url} target="_blank" rel="noreferrer noopener" className="islam-btn ghost">
              <Icon name="external" size={15} /> Read on sunnah.com
            </a>
          )}
          <Link to={backTo} className="islam-btn ghost">
            <Icon name="arrow-left" size={15} /> Back to {h.collection_name}
            {backState && backState.page > 1 ? ` (page ${backState.page})` : ''}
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

      {navButtons('bottom')}
      <p className="hadith-kbd-hint">Tip: use your ← → arrow keys to move between hadiths.</p>
    </div>
  )
}
