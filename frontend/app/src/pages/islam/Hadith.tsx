import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'
import {
  ARABIC_VOICES, ENGLISH_VOICES, chunksOf, narrationUrls, speakHadith,
  useNarrationVoices,
} from '../../lib/hadithAudio'
import { prefetchAudio } from '../../lib/audioStore'
import { flushPlayback, loadPlayback, savePlayback } from '../../lib/playback'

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
  const [failed, setFailed] = useState(false)
  const stopRef = useRef<(() => void) | null>(null)
  const { arabicVoice, englishVoice } = useNarrationVoices()
  useEffect(() => () => { stopRef.current?.() }, [])
  return (
    <button
      type="button"
      className={`hadith-card-listen${playing ? ' is-playing' : ''}`}
      aria-label={playing ? 'Stop narration' : 'Listen to this hadith in Arabic and English'}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (playing) { stopRef.current?.(); setPlaying(false); return }
        setFailed(false)
        stopRef.current = speakHadith({
          arabic, english, kind: 'both', arabicVoice, englishVoice,
          onDone: () => setPlaying(false),
          onError: () => setFailed(true),
        })
        setPlaying(true)
      }}
    >
      {playing ? '■ Stop' : failed ? '🎧 Listen (device voice)' : '🎧 Listen'}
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

const HADITH_KIND_LABEL: Record<'ar' | 'en' | 'both', string> = {
  ar: 'Arabic',
  en: 'English',
  both: 'Arabic then English',
}

/** Hadith narration on the same glass console as the Qur'an and stories.
 *  Arabic then English, resumable mid-hadith, and pre-downloaded for
 *  offline listening as soon as the entry opens. */
function HadithAudio({
  arabic, english, hadithKey, label,
}: { arabic: string; english: string; hadithKey: string; label: string }) {
  const { arabicVoice, englishVoice, setArabicId, setEnglishId } = useNarrationVoices()
  const [kind, setKind] = useState<'ar' | 'en' | 'both'>('both')
  const [rate, setRate] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [active, setActive] = useState(false)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'player' | 'more'>('player')
  const [position, setPosition] = useState(0)
  const [total, setTotal] = useState(0)
  const [audioError, setAudioError] = useState('')
  const [offline, setOffline] = useState({ done: 0, total: 0 })
  const [resume, setResume] = useState<{ kind: 'ar' | 'en' | 'both'; chunk: number; total: number } | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const kindsRef = useRef({ kind, position, total })
  kindsRef.current = { kind, position, total }

  const metaTotal = useMemo(() => {
    const ar = kind !== 'en' && arabic.trim() ? chunksOf(arabic, arabicVoice.maxChunk ?? 190).length : 0
    const en = kind !== 'ar' && english.trim() ? chunksOf(english, englishVoice.maxChunk ?? 190).length : 0
    return ar + en
  }, [kind, arabic, english, arabicVoice, englishVoice])
  const displayTotal = total || metaTotal || 1
  const pct = Math.min(100, Math.round(((position + 1) / displayTotal) * 100))
  const offlinePct = offline.total
    ? Math.min(100, Math.round((offline.done / offline.total) * 100))
    : 0

  /* Download the whole hadith immediately, before anyone presses play. */
  useEffect(() => {
    const urls = [
      ...narrationUrls(arabic, arabicVoice),
      ...narrationUrls(english, englishVoice),
    ]
    if (!urls.length) return
    let alive = true
    setOffline({ done: 0, total: urls.length })
    void prefetchAudio(urls, {
      concurrency: 2,
      onProgress: (p) => {
        if (alive) setOffline({ done: p.done + p.failed, total: p.total })
      },
    }).then((p) => {
      if (alive) setOffline({ done: p.done + p.failed, total: p.total })
    })
    return () => { alive = false }
  }, [arabic, english, arabicVoice, englishVoice])

  /* Restore the exact chunk this reader stopped on. */
  useEffect(() => {
    let alive = true
    void loadPlayback('hadith', hadithKey).then((stop) => {
      if (!alive || !stop) return
      const savedKind = stop.position.kind
      const savedChunk = Number(stop.position.chunk)
      const savedTotal = Number(stop.position.total)
      if (savedKind !== 'ar' && savedKind !== 'en' && savedKind !== 'both') return
      if (!Number.isFinite(savedChunk) || savedChunk <= 0) return
      setKind(savedKind)
      setPosition(savedChunk)
      setTotal(Number.isFinite(savedTotal) && savedTotal > 0 ? savedTotal : 0)
      setResume({
        kind: savedKind,
        chunk: savedChunk,
        total: Number.isFinite(savedTotal) ? savedTotal : 0,
      })
      setPaused(true)
      setActive(true)
    })
    return () => { alive = false }
  }, [hadithKey])

  useEffect(() => {
    if (!active) return
    document.body.classList.add('hadith-console-open')
    return () => document.body.classList.remove('hadith-console-open')
  }, [active])

  useEffect(() => () => {
    stopRef.current?.()
    flushPlayback('hadith', hadithKey)
  }, [hadithKey])

  function stopAudio(keepResume = true) {
    stopRef.current?.()
    stopRef.current = null
    setPlaying(false)
    setPaused(false)
    if (keepResume) {
      const current = kindsRef.current
      setResume({ kind: current.kind, chunk: current.position, total: current.total })
    }
    flushPlayback('hadith', hadithKey)
  }

  function start(nextKind: 'ar' | 'en' | 'both' = kind, from?: number) {
    if (!arabic && !english) return
    stopRef.current?.()
    setAudioError('')
    setKind(nextKind)
    setView('player')
    setActive(true)
    setOpen(true)
    setPlaying(true)
    setPaused(false)
    const saved = resume && resume.kind === nextKind ? resume.chunk : 0
    const startChunk = Math.max(0, Math.floor(from ?? saved))
    const run = speakHadith({
      arabic, english, kind: nextKind, rate, arabicVoice, englishVoice,
      startChunk,
      onPosition: (index, count) => {
        setPosition(index)
        setTotal(count)
        setResume({ kind: nextKind, chunk: index, total: count })
        savePlayback('hadith', hadithKey, { kind: nextKind, chunk: index, total: count })
      },
      onDone: () => {
        stopRef.current = null
        setPlaying(false)
        setPaused(false)
        setResume(null)
        setPosition(0)
        setTotal(0)
        flushPlayback('hadith', hadithKey)
      },
      onError: (msg) => setAudioError(msg),
    })
    stopRef.current = run
  }

  /* Speed/voice changes take effect immediately, from the same chunk. */
  const lastRateRef = useRef(rate)
  const lastVoiceRef = useRef(`${arabicVoice.id}:${englishVoice.id}`)
  useEffect(() => {
    if (lastRateRef.current === rate) return
    lastRateRef.current = rate
    if (playing) start(kind, position)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rate])
  useEffect(() => {
    const id = `${arabicVoice.id}:${englishVoice.id}`
    if (lastVoiceRef.current === id) return
    lastVoiceRef.current = id
    if (playing) start(kind, position)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arabicVoice.id, englishVoice.id])

  function pause() {
    stopAudio(true)
    setPaused(true)
  }

  function closeAll() {
    stopAudio(true)
    setActive(false)
    setOpen(false)
  }

  const kindLabel = HADITH_KIND_LABEL[kind]
  const resumeLabel = resume && resume.chunk > 0
    ? `Resume at ${resume.chunk + 1}${resume.total ? `/${resume.total}` : ''}`
    : 'Listen'

  const mini = (
    <div className="qc-collapsed">
      <button type="button" className="qc-mini-title" onClick={() => setOpen(true)}
              aria-label="Open the hadith narration player">
        <strong>{label}</strong>
        <small>{playing ? 'Narrating' : paused ? 'Paused' : 'Ready'} · chunk {position + 1} of {displayTotal}</small>
      </button>
      <button type="button" className="qc-collapsed-play"
              onClick={() => { if (playing) pause(); else start(kind, position) }}
              aria-label={playing ? 'Pause narration' : 'Play narration'}>
        <Icon name={playing ? 'pause' : 'play'} size={24} />
      </button>
      <button type="button" className="qc-expand" onClick={() => setOpen(true)}
              aria-label="Open the player">
        <Icon name="chevron-up" size={18} />
      </button>
      <span className="qc-mini-progress" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
    </div>
  )

  const playerView = (
    <div className="qc-view">
      <div className="qc-head">
        <button type="button" className="qc-title" onClick={() => setView('more')}
                aria-label="Open narration settings">
          <strong>{label}</strong>
          <small>{kindLabel} · {arabicVoice.label.split('·')[0].trim()}</small>
        </button>
        <button type="button" className="qc-circle qc-collapse" aria-label="Collapse player"
                onClick={() => setOpen(false)}>
          <Icon name="chevron-down" size={19} />
        </button>
      </div>

      <div className="qc-progress">
        <input type="range" min={0} max={Math.max(0, displayTotal - 1)} step={1}
               value={Math.min(position, Math.max(0, displayTotal - 1))}
               onChange={(e) => start(kind, Number(e.target.value))}
               aria-label="Narration position" />
        <i style={{ width: `${pct}%` }} aria-hidden="true" />
      </div>
      <div className="qc-times">
        <span>{pct}%</span>
        <span>Chunk {position + 1} / {displayTotal}</span>
        <span>{offlinePct >= 100 ? 'Offline ready' : offlinePct > 0 ? `Saving ${offlinePct}%` : 'Saving…'}</span>
      </div>

      <div className="qc-controls" role="group" aria-label="Narration controls">
        <button type="button" className="qc-ctl" onClick={() => start(kind, Math.max(0, position - 1))}
                disabled={position <= 0} aria-label="Previous chunk">
          <Icon name="arrow-left" size={19} /><span>Prev</span>
        </button>
        <button type="button" className={`qc-ctl qc-ctl-speed${rate !== 1 ? ' is-alt' : ''}`}
                onClick={() => setView('more')}
                aria-label={`Narration speed ${rate}×. Open settings`}>
          <b>{rate}×</b><span>Speed</span>
        </button>
        <button type="button" className="qc-play"
                onClick={() => { if (playing) pause(); else start(kind, position) }}
                aria-label={playing ? 'Pause narration' : 'Play narration'}>
          <Icon name={playing ? 'pause' : 'play'} size={28} />
        </button>
        <button type="button" className="qc-ctl qc-ctl-stop" onClick={() => stopAudio(true)}
                disabled={!playing && !paused} aria-label="Stop narration">
          <Icon name="stop" size={17} /><span>Stop</span>
        </button>
        <button type="button" className="qc-ctl" onClick={() => setView('more')}
                aria-label="More narration settings">
          <Icon name="more" size={20} /><span>More</span>
        </button>
        <button type="button" className="qc-ctl"
                onClick={() => start(kind, Math.min(displayTotal - 1, position + 1))}
                disabled={position >= displayTotal - 1} aria-label="Next chunk">
          <Icon name="arrow-right" size={19} /><span>Next</span>
        </button>
      </div>
      {audioError && <p className="qc-error" role="alert">{audioError}</p>}
    </div>
  )

  const moreView = (
    <div className="qc-view qc-more">
      <div className="qc-head">
        <button type="button" className="qc-circle" aria-label="Back to the player"
                onClick={() => setView('player')}>
          <Icon name="arrow-left" size={18} />
        </button>
        <div className="qc-head-body">
          <strong>Narration settings</strong>
          <span>{kindLabel} · {rate}× · saved offline automatically</span>
        </div>
        <button type="button" className="qc-circle qc-collapse" aria-label="Collapse player"
                onClick={() => setOpen(false)}>
          <Icon name="chevron-down" size={19} />
        </button>
      </div>
      <div className="qc-more-scroll">
        <section className="qc-section qc-speed-section">
          <h4>Narration speed <b>{rate}×</b></h4>
          <input type="range" className="quran-speed-range qc-speed-slider" min={0.5} max={2}
                 step={0.05} value={rate}
                 onChange={(e) => setRate(Number(e.target.value))}
                 aria-label="Narration speed" />
          <div className="qc-seg qc-seg-wrap" role="group" aria-label="Speed presets" style={{ marginTop: 8 }}>
            {([[0.8, 'Gentle'], [1, 'Measured'], [1.15, 'Storyteller'], [1.3, 'Brisk']] as const).map(([r, l]) => (
              <button key={r} type="button" aria-pressed={Math.abs(rate - r) < 0.03}
                      className={Math.abs(rate - r) < 0.03 ? 'active' : ''}
                      onClick={() => setRate(r)}>{l}</button>
            ))}
          </div>
        </section>

        <section className="qc-section">
          <h4>What to narrate</h4>
          <div className="qc-seg qc-seg-wrap" role="group" aria-label="Narration language">
            {(['both', 'ar', 'en'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k}
                      className={kind === k ? 'active' : ''}
                      disabled={k === 'ar' && !arabic || k === 'en' && !english}
                      onClick={() => { setKind(k); if (playing) start(k, 0) }}>
                {HADITH_KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </section>

        <section className="qc-section">
          <h4>Arabic voice</h4>
          <select className="qc-select" value={arabicVoice.id}
                  onChange={(e) => setArabicId(e.target.value)}
                  aria-label="Arabic narration voice">
            {ARABIC_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </section>

        {english && (
          <section className="qc-section">
            <h4>English voice</h4>
            <select className="qc-select" value={englishVoice.id}
                    onChange={(e) => setEnglishId(e.target.value)}
                    aria-label="English narration voice">
              {ENGLISH_VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
          </section>
        )}

        <section className="qc-section">
          <h4>Offline</h4>
          <div className="qc-seg qc-seg-wrap">
            <button type="button" disabled aria-pressed={offlinePct >= 100}>
              <Icon name="download" size={13} />{' '}
              {offlinePct >= 100 ? 'Saved on this device' : `Saving ${offlinePct}%`}
            </button>
          </div>
          <p className="qc-note" style={{ textAlign: 'left', marginTop: 8 }}>
            The whole hadith downloads in the background as soon as it opens. Once the
            bar reaches 100% it plays with no connection.
          </p>
        </section>

        <div className="qc-more-actions">
          <button type="button" className="islam-btn ghost"
                  onClick={() => { setView('player'); setOpen(false) }}>
            <Icon name="book-open" size={14} /> Back to the hadith
          </button>
          <button type="button" className="islam-btn ghost" onClick={closeAll}>
            <Icon name="close" size={14} /> Close player
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <>
      <div className="hadith-audio" aria-label="Listen to this hadith">
        <span className="hadith-audio-label"><Icon name="volume" size={14} /> Listen</span>
        <button type="button" className="islam-btn primary"
                onClick={() => { if (playing) pause(); else start(kind, resume?.chunk ?? 0) }}>
          <Icon name={playing ? 'pause' : 'play'} size={14} />
          {playing ? 'Pause' : resumeLabel}
        </button>
        <button type="button" className={`islam-btn ghost${kind === 'ar' ? ' active' : ''}`}
                disabled={!arabic}
                onClick={() => start('ar', 0)}>Arabic</button>
        {english && (
          <button type="button" className={`islam-btn ghost${kind === 'en' ? ' active' : ''}`}
                  onClick={() => start('en', 0)}>English</button>
        )}
        {arabic && english && (
          <button type="button" className={`islam-btn ghost${kind === 'both' ? ' active' : ''}`}
                  onClick={() => start('both', 0)}>Arabic then English</button>
        )}
        {active && (
          <button type="button" className="islam-btn ghost" onClick={() => { setActive(true); setOpen(true) }}>
            <Icon name="sliders" size={14} /> Player
          </button>
        )}
        <span className="hadith-audio-note">
          Real Arabic voice · saves for offline automatically · resumes where you stopped.
        </span>
        {audioError && !active && <span className="hadith-audio-error" role="alert">{audioError}</span>}
      </div>

      {active && createPortal(
        <div className={`quran-console hadith-console${open ? ' is-open' : ''}`}
             role="region" aria-label="Hadith narration player">
          {open ? (
            <div className="qc-panel">
              {view === 'player' ? playerView : moreView}
            </div>
          ) : mini}
        </div>,
        document.body,
      )}
    </>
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

        <HadithAudio
          arabic={arMatn}
          english={enMatn}
          hadithKey={`${h.collection}:${h.number}`}
          label={`${h.collection_name} #${h.number}`}
        />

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
