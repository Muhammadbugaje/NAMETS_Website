import {
  useCallback, useEffect, useMemo, useRef, useState,
  type CSSProperties, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { invalidateCache, readCache, useCachedData, writeCache } from '../../lib/cache'
import { apiIslam, lastSurah, rememberPosition, rememberSurah, savedPosition, type Surah, type SurahDetail } from '../../lib/islam'
import { useAuth } from '../../lib/auth'
import { cachedAudioCount, downloadAyahsAudio, uncachedAudioUrls } from '../../lib/offline'
import { scrollElementIntoView } from '../../lib/scrollMemory'
import Icon from './Icon'

const pad3 = (n: number) => String(Math.max(0, Number(n) || 0)).padStart(3, '0')

/** Some reciters use everyayah.com's surah/ayah folders instead of the
    islamic.network per-ayah CDN. A template keeps both paths in one place. */
function reciterSrc(reciter: { id: string; template?: string } | undefined,
                    surah: number, ayah: { number: number; global: number }, base: string): string {
  if (reciter?.template) {
    return reciter.template
      .replace('{surah}', pad3(surah))
      .replace('{ayah}', pad3(ayah.number))
  }
  return `${base}/${reciter?.id || 'ar.alafasy'}/${ayah.global}.mp3`
}

function fmtTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Pull a bottom sheet down to dismiss. Spread `dragProps` on the grab handle
    and pass `dragStyle` to the sheet itself (uses the standalone `translate`
    property, so it never fights a keyframe animation on `transform`). */
function useDragDismiss(onClose: () => void) {
  const [dy, setDy] = useState(0)
  const [dragging, setDragging] = useState(false)
  const info = useRef<{ startY: number; lastY: number; t: number; id: number } | null>(null)
  const dragProps = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      info.current = { startY: e.clientY, lastY: e.clientY, t: Date.now(), id: e.pointerId }
      setDragging(true)
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const d = info.current
      if (!d || d.id !== e.pointerId) return
      d.lastY = Math.max(d.startY, e.clientY)
      setDy(d.lastY - d.startY)
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      const d = info.current
      if (!d) return
      info.current = null
      const endY = Math.max(d.lastY, e.clientY || 0)
      const delta = Math.max(0, endY - d.startY)
      const velocity = delta / Math.max(1, Date.now() - d.t)
      setDragging(false)
      setDy(0)
      if (delta > 110 || (delta > 36 && velocity > 0.55)) onClose()
    },
    onPointerCancel: () => {
      info.current = null
      setDragging(false)
      setDy(0)
    },
  }
  const dragStyle: CSSProperties = {
    translate: dy ? `0 ${dy}px` : undefined,
    transition: dragging ? 'none' : 'translate .22s cubic-bezier(.22, 1, .36, 1)',
  }
  return { dragProps, dragStyle, dragging, dy }
}

/** Reciters that must appear even if the cached /reciters payload is old. */
const FAVOURITE_RECITERS = [
  { id: 'ar.abdurrahmaansudais', name: 'Abdul Rahman al-Sudais', style: 'murattal', template: 'https://everyayah.com/data/Abdurrahmaan_As-Sudais_192kbps/{surah}{ayah}.mp3' },
  { id: 'ar.saoodshuraym', name: 'Saud al-Shuraim', style: 'murattal', template: 'https://everyayah.com/data/Saood_ash-Shuraym_128kbps/{surah}{ayah}.mp3' },
  { id: 'ar.mahermuaiqly', name: 'Maher al-Muaiqly', style: 'murattal' },
  { id: 'ar.yasseraldosari', name: 'Yasser al-Dosari', style: 'murattal', template: 'https://everyayah.com/data/Yasser_Ad-Dussary_128kbps/{surah}{ayah}.mp3' },
]

const loadedAt = new Map<string, number>()

/** Load a long surah progressively: show the first chunk immediately, then
    fetch the rest in small chunks so large surahs (Al-Baqarah = 286 ayahs)
    never stall on one huge request. Complete payload is cached for 24h. */
function useProgressiveSurah(number: number, translation: string, tafsirOn: boolean) {
  const cacheKey = `islam:surah:${number}:${translation}:${tafsirOn ? 't' : ''}`
  const initial = readCache<SurahDetail>(cacheKey)
  const [data, setData] = useState<SurahDetail | null>(initial)
  const [loading, setLoading] = useState(initial === null)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    const cached = readCache<SurahDetail>(cacheKey)
    const tafsir = tafsirOn ? 'ar.muyassar' : ''
    setError('')
    if (cached) {
      setData(cached)
      setLoading(false)
    } else {
      setData(null)
      setLoading(true)
    }
    const complete = cached
      ? (cached.ayahs?.length ?? 0) >= (cached.verses_count ?? cached.ayahs?.length ?? 0)
      : false
    const recentlyLoaded = Date.now() - (loadedAt.get(cacheKey) ?? 0) < 60_000
    if (recentlyLoaded) return () => { live = false }

    const CHUNK = 50

    const mergeAyahs = (base: SurahDetail, next: SurahDetail): SurahDetail => {
      const seen = new Set<number>()
      const merged = [...(base.ayahs ?? []), ...(next.ayahs ?? [])].filter((a: any) => {
        const n = Number(a?.number ?? a?.number_in_surah)
        if (seen.has(n)) return false
        seen.add(n)
        return true
      }).sort((a: any, b: any) => Number(a.number) - Number(b.number))
      return { ...base, ...next, ayahs: merged, partial: merged.length < (next.verses_count ?? base.verses_count ?? merged.length) }
    }

    const fetchRemaining = async (first: SurahDetail) => {
      let current = first
      const total = Number(first.verses_count ?? first.ayahs?.length ?? 0)
      let offset = current.ayahs?.length ?? 0
      // Fetch in chunks so no single request is too large/slow.
      while (live && offset < total) {
        try {
          const part = await apiIslam.surah(number, translation, tafsir, { limit: CHUNK, offset })
          if (!live) return
          current = mergeAyahs(current, part)
          setData(current)
          offset = current.ayahs?.length ?? offset + CHUNK
          // Safety valve: avoid infinite loop if server returns nothing.
          if (!part.ayahs?.length) break
        } catch {
          // Retry once after a short pause; if it still fails keep what we have.
          await new Promise((r) => setTimeout(r, 1200))
          if (!live) return
          try {
            const part = await apiIslam.surah(number, translation, tafsir, { limit: CHUNK, offset })
            if (!live) return
            current = mergeAyahs(current, part)
            setData(current)
            offset = current.ayahs?.length ?? offset + CHUNK
            if (!part.ayahs?.length) break
          } catch (e) {
            if (!live) return
            // Keep partial data visible; surface a gentle error only if we got nothing.
            if (!(current.ayahs?.length)) {
              setError(String((e as any)?.message || e))
            }
            return
          }
        }
      }
      if (!live) return
      const finished = { ...current, partial: false }
      setData(finished)
      setLoading(false)
      setError('')
      writeCache(cacheKey, finished)
      loadedAt.set(cacheKey, Date.now())
    }

    if (complete) {
      // Refresh in background but don't block the cached view.
      void apiIslam.surah(number, translation, tafsir)
        .then((full) => {
          if (!live) return
          const hasAll = (full.ayahs?.length ?? 0) >= (full.verses_count ?? 0)
          if (hasAll) {
            setData(full); writeCache(cacheKey, full); loadedAt.set(cacheKey, Date.now())
          }
        })
        .catch(() => {})
      return () => { live = false }
    }

    // Fast first page. The reader becomes usable while the rest arrives.
    apiIslam.surah(number, translation, tafsir, { limit: CHUNK, offset: 0 })
      .then((part) => {
        if (!live) return
        setData(part)
        setLoading(false)
        const total = Number(part.verses_count ?? part.ayahs?.length ?? 0)
        const got = part.ayahs?.length ?? 0
        if (!part.partial && got >= total) {
          writeCache(cacheKey, part)
          loadedAt.set(cacheKey, Date.now())
          return
        }
        void fetchRemaining(part)
      })
      .catch((e) => {
        if (!live) return
        // Fallback: try a full fetch (smaller surahs / healthy network).
        apiIslam.surah(number, translation, tafsir)
          .then((full) => {
            if (!live) return
            setData(full); setLoading(false); setError('')
            if ((full.ayahs?.length ?? 0) >= (full.verses_count ?? 0)) {
              writeCache(cacheKey, full); loadedAt.set(cacheKey, Date.now())
            }
          })
          .catch((e2) => {
            if (!live) return
            setLoading(false)
            setError(String((e2 as any)?.message || e2 || e))
          })
      })

    return () => { live = false }
  }, [cacheKey, number, translation, tafsirOn])

  return { data, loading, error }
}

type FontSize = 's' | 'm' | 'l'

const LANGUAGE_LABEL: Record<string, string> = {
  en: 'English', ar: 'Arabic', ha: 'Hausa', yo: 'Yoruba', ig: 'Igbo', ur: 'Urdu', tr: 'Turkish', fr: 'French',
}

/* --------------------------------------------------------------
   useCopy – clipboard helper
   -------------------------------------------------------------- */
function useCopy() {
  const [copied, setCopied] = useState('')
  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied(''), 1600)
    } catch { /* clipboard blocked */ }
  }
  return { copied, copy }
}

/* --------------------------------------------------------------
   useQuranDisplay – persistent display preferences
   stored in localStorage under 'namets:quranDisplay'
   -------------------------------------------------------------- */
type QuranViewMode = 'page' | 'dual' | 'single' | 'modern'
type QuranLayout = 'arabic' | 'arabic-translit' | 'arabic-translation' | 'translation-only'
type QuranStyle = 'web' | 'mushaf' | 'bw' | 'color' | 'book'
type QuranThemePref = 'auto' | 'light' | 'dark'

interface QuranPrefs {
  viewMode: QuranViewMode
  fontSize: 's' | 'm' | 'l'
  layout: QuranLayout
  theme: QuranThemePref
  style: QuranStyle
  bookTheme: 'madani' | 'azraq' | 'emerald' | 'mono'
  showAyahNumbers: boolean
  showTranslation: boolean
  showTafsir: boolean
}

function useQuranDisplay() {
  const prefKey = 'namets:quranDisplay'
  const defaultPrefs: QuranPrefs = {
    viewMode: 'page',
    fontSize: 'm',
    layout: 'arabic-translation',
    theme: 'auto',
    style: 'web',
    bookTheme: 'madani',
    showAyahNumbers: true,
    showTranslation: true,
    showTafsir: false,
  }

  const [prefs, setPrefs] = useState<QuranPrefs>(() => {
    try {
      const raw = localStorage.getItem(prefKey)
      return raw ? { ...defaultPrefs, ...JSON.parse(raw) } : { ...defaultPrefs }
    } catch {
      return { ...defaultPrefs }
    }
  })

  useEffect(() => {
    try { localStorage.setItem(prefKey, JSON.stringify(prefs)) } catch { /* ignore */ }
  }, [prefs])

  function setPref<K extends keyof QuranPrefs>(k: K, v: QuranPrefs[K]) {
    setPrefs((prev) => ({ ...prev, [k]: v }))
  }

  return {
    prefs, setPref,
    toggleView: (m: QuranViewMode) => setPref('viewMode', m),
    setFont: (sz: QuranPrefs['fontSize']) => setPref('fontSize', sz),
    setLayout: (l: QuranLayout) => setPref('layout', l),
    setTheme: (t: QuranThemePref) => setPref('theme', t),
    setStyle: (st: QuranStyle) => setPref('style', st),
    setBookTheme: (t: QuranPrefs['bookTheme']) => setPref('bookTheme', t),
  }
}

/* --------------------------------------------------------------
   QuranIndex – surah list page
   -------------------------------------------------------------- */
export function QuranIndex() {
  const surahs = useCachedData('islam:surahs', apiIslam.surahs)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'meccan' | 'medinan'>('all')
  const saved = savedPosition()

  const rows = useMemo(() => {
    const list = surahs.data?.results ?? []
    const needle = q.trim().toLowerCase()
    return list.filter((s) => {
      if (filter !== 'all' && s.revelation_place !== filter) return false
      if (!needle) return true
      return (
        s.name_en.toLowerCase().includes(needle) ||
        s.name_translit.toLowerCase().includes(needle) ||
        s.name_ar.includes(needle) ||
        String(s.number) === needle
      )
    })
  }, [surahs.data, q, filter])

  return (
    <div className="islam-fade">
      <div className="islam-section-head">
        <h2>The Quran</h2>
        <div className="islam-rule" />
        <span className="islam-chip">114 surahs</span>
      </div>

      {saved && (
        <Link
          to={`/islam/quran/${saved.surah}?ayah=${saved.ayah}`}
          className="islam-card"
          style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px', marginBottom: 18, textDecoration: 'none' }}
        >
          <Icon name="bookmark" size={19} style={{ ['--accent' as string]: '#a9853a' }} />
          <span style={{ flex: 1 }}>
            <strong style={{ display: 'block', fontSize: 14 }}>Continue reading</strong>
            <span style={{ fontSize: 12.5, color: 'var(--is-muted)' }}>
              Surah {saved.surah}, ayah {saved.ayah}
            </span>
          </span>
          <Icon name="arrow-right" size={17} />
        </Link>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 14, marginBottom: 18 }}>
        <Link to="/islam/quran/history" className="islam-card" style={{ padding: '18px 20px', textDecoration: 'none' }}>
          <span className="islam-chip gold"><Icon name="scroll" size={12} /> History</span>
          <strong style={{ display: 'block', marginTop: 8, fontSize: 15 }}>How the Quran came to us</strong>
          <span style={{ fontSize: 12.5, color: 'var(--is-muted)' }}>Revelation in Cave Hira, compilation and preservation — the full story.</span>
        </Link>
        <Link to="/islam/quran/science" className="islam-card" style={{ padding: '18px 20px', textDecoration: 'none' }}>
          <span className="islam-chip accent"><Icon name="sparkle" size={12} /> Quran &amp; Science</span>
          <strong style={{ display: 'block', marginTop: 8, fontSize: 15 }}>Signs in the heavens &amp; earth</strong>
          <span style={{ fontSize: 12.5, color: 'var(--is-muted)' }}>Expanding universe, Sirius, al-Ṭāriq and more — with NASA imagery.</span>
        </Link>
      </div>

      <div className="islam-toolbar">
        <label className="islam-input">
          <Icon name="search" size={17} />
          <input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, transliteration or number…" aria-label="Search surahs" />
        </label>
        <select
          className="islam-select"
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'all' | 'meccan' | 'medinan')}
          aria-label="Filter by revelation place"
        >
          <option value="all">All surahs</option>
          <option value="meccan">Makkan</option>
          <option value="medinan">Madinan</option>
        </select>
      </div>

      {surahs.loading && (
        <div className="islam-module-grid">
          {Array.from({ length: 12 }).map((_, i) => <div key={i} className="skeleton sk-card" />)}
        </div>
      )}

      {surahs.data && (
        <div className="islam-module-grid"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}
        >
          {rows.map((s) => (
            <Link key={s.number} to={`/islam/quran/${s.number}`} className="islam-module"
              style={{ ['--accent' as string]: '#0f3d2e' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className="quran-rail-num">{s.number}</span>
                <span className="quran-rail-ar">{s.name_ar}</span>
              </div>
              <h3 style={{ fontSize: 15 }}>{s.name_translit || s.name_en}</h3>
              <div className="islam-module-meta">
                <span>{s.verses_count} ayahs · {s.revelation_place}</span>
                <span className="go"><Icon name="arrow-right" size={13} /></span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {surahs.data && rows.length === 0 && (
        <div className="islam-empty">
          <strong>No surah matches "{q}"</strong>
          <p>Try a transliteration such as "Kahf", an English name, or a surah number.</p>
        </div>
      )}
    </div>
  )
}

/* --------------------------------------------------------------
   QuranReader – full reader with display prefs, translations, tafsir, audio
   -------------------------------------------------------------- */
export function QuranReader() {
  /* ----- params ----- */
  const { surah } = useParams()
  const number = Math.min(114, Math.max(1, Number(surah) || 1))
  const [params, setParams] = useSearchParams()
  const targetAyah = Number(params.get('ayah')) || 0

  /* ----- cached data ----- */
  const surahs = useCachedData('islam:surahs', apiIslam.surahs)
  const editions = useCachedData('islam:editions', apiIslam.editions)
  const { prefs, setPref, toggleView, setFont, setLayout, setTheme, setStyle, setBookTheme } = useQuranDisplay()
  const { user } = useAuth()
  const navigate = useNavigate()

  /* ----- apply theme on mount ----- */
  useEffect(() => {
    const apply = () => {
      if (prefs.theme === 'auto') {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
        document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
      } else {
        document.documentElement.setAttribute('data-theme', prefs.theme)
        document.documentElement.style.colorScheme = prefs.theme
      }
    }
    apply()
    const ro = window.matchMedia('(prefers-color-scheme: dark)')
    ro.addEventListener('change', apply)
    return () => ro.removeEventListener('change', apply)
  }, [prefs.theme])

  /* ----- translation / tafsir state ----- */
  const [highlight, setHighlight] = useState<number | null>(null)
  const TRANSLATION_KEY = 'islam:translation'
  const TAFSIR_KEY = 'islam:tafsir'
  const [translation, setTranslation] = useState<string>(() => {
    try { return localStorage.getItem(TRANSLATION_KEY) || 'en.saheeh' } catch { return 'en.saheeh' }
  })
  const [tafsirOn, setTafsirOn] = useState<boolean>(() => {
    try { return localStorage.getItem(TAFSIR_KEY) === '1' } catch { return false }
  })

  useEffect(() => {
    try { localStorage.setItem(TRANSLATION_KEY, translation) } catch { /* ignore */ }
  }, [translation])
  useEffect(() => {
    try { localStorage.setItem(TAFSIR_KEY, tafsirOn ? '1' : '0') } catch { /* ignore */ }
  }, [tafsirOn])

  /* ----- detail (surah data, first page then the rest) ----- */
  const detail = useProgressiveSurah(number, translation, tafsirOn)
  const translit = useCachedData(
    `islam:translit:${number}:${prefs.layout === 'arabic-translit' ? 'on' : 'off'}`,
    async () => {
      if (prefs.layout !== 'arabic-translit') return null
      try {
        const res = await fetch(`https://api.alquran.cloud/v1/surah/${number}/editions/quran-transliteration-entrans`)
        if (!res.ok) return null
        const body = await res.json()
        const ayahs = (body?.data?.ayahs ?? []) as { number: number; text: string }[]
        return ayahs.length ? ayahs : null
      } catch { return null }
    },
  )
  const translitByNumber = new Map((translit.data ?? []).map((t) => [t.number, t.text]))
  const { copied, copy } = useCopy()
  const [fontPx, setFontPx] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('islam:font-size-px'))
      return v >= 20 && v <= 48 ? v : 30
    } catch { return 30 }
  })
  useEffect(() => {
    try { localStorage.setItem('islam:font-size-px', String(fontPx)) } catch { /* ignore */ }
  }, [fontPx])
  const [audioError, setAudioError] = useState('')
  const [download, setDownload] = useState<{ busy: boolean; done: number; total: number; failed: number }>({ busy: false, done: 0, total: 0, failed: 0 })
  const [downloadedCount, setDownloadedCount] = useState(0)
  const [resumePos, setResumePos] = useState<{ surah: number; ayah: number; time?: number; savedAt?: number } | null>(() => {
    try {
      const raw = localStorage.getItem('islam:audio-position')
      return raw ? JSON.parse(raw) : null
    } catch { return null }
  })
  const [showSlowLoading, setShowSlowLoading] = useState(false)
  useEffect(() => {
    if (!detail.loading) { setShowSlowLoading(false); return }
    const t = window.setTimeout(() => setShowSlowLoading(true), 700)
    return () => window.clearTimeout(t)
  }, [detail.loading])
  const readerMainRef = useRef<HTMLElement | null>(null)

  /* ----- audio state ----- */
  const [nowPlaying, setNowPlaying] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [autoplay, setAutoplay] = useState(false)
  const [showPlayback, setShowPlayback] = useState(false)
  const [showLearn, setShowLearn] = useState(false)
  const [learnPace, setLearnPace] = useState<'beginner' | 'intermediate' | 'experienced'>('intermediate')
  const [learnDays, setLearnDays] = useState(0)
  const [learnRemind, setLearnRemind] = useState('')
  const [learnFrom, setLearnFrom] = useState(1)
  const [learnTo, setLearnTo] = useState(0)
  const [dbPosition, setDbPosition] = useState<{ surah: number; ayah: number; reciter: string; playback: Record<string, unknown> } | null>(null)
  const dbSyncRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  /* Load the listening position from the database on mount so it survives
   * browser data loss and roams across devices. Falls back to localStorage. */
  useEffect(() => {
    let alive = true
    apiIslam.quranPosition().then((r) => {
      if (!alive || !r.position) return
      setDbPosition(r.position)
      const remoteMs = Date.parse(r.position.updated_at) || 0
      let localSaved = 0
      let localTime = 0
      let localPos: { surah: number; ayah: number; reciter?: string } | null = null
      try {
        const raw = localStorage.getItem('islam:audio-position')
        const local = raw ? JSON.parse(raw) : null
        localSaved = Number(local?.savedAt) || 0
        localTime = Number(local?.time) || 0
        if (local?.surah && local?.ayah) localPos = local
      } catch { /* ignore */ }
      const remoteTime = Number((r.position.playback as any)?.position_time) || 0
      if (remoteMs > localSaved + 1000) {
        const next = {
          surah: r.position.surah,
          ayah: r.position.ayah,
          reciter: r.position.reciter || '',
          time: remoteTime,
          savedAt: remoteMs,
        }
        setResumePos(next)
        try { localStorage.setItem('islam:audio-position', JSON.stringify(next)) } catch { /* ignore */ }
      } else if (localPos && localSaved && localTime > 0) {
        // This device is ahead of the database; push it on the next sync.
        setResumePos((p) => p ?? {
          surah: localPos!.surah, ayah: localPos!.ayah,
          reciter: localPos!.reciter || '', time: localTime, savedAt: localSaved,
        })
      }
    }).catch(() => { /* DB unavailable — keep localStorage */ })
    return () => { alive = false }
  }, [])

  /* Persist position to the database at most once every 5 minutes, and
   * whenever the user explicitly changes surah/ayah/reciter/playback. */
  const scheduleDbSync = useCallback(() => {
    if (dbSyncRef.current) window.clearTimeout(dbSyncRef.current)
    dbSyncRef.current = window.setTimeout(() => {
      const raw = localStorage.getItem('islam:audio-position')
      let pos: { surah: number; ayah: number; time?: number; savedAt?: number } | null = null
      try { pos = raw ? JSON.parse(raw) : null } catch { /* ignore */ }
      const rec = localStorage.getItem('islam:reciter') || ''
      const pb = localStorage.getItem('namets:quranPlayback')
      let playback: Record<string, unknown> = {}
      try { playback = pb ? JSON.parse(pb) : {} } catch { /* ignore */ }
      if (pos) {
        void apiIslam.quranPositionSave({
          surah: pos.surah, ayah: pos.ayah,
          reciter,
          playback: {
            ...playback,
            position_time: Number(pos.time) || 0,
            position_saved_at: Number(pos.savedAt) || Date.now(),
          },
        })
      }
    }, 5 * 60 * 1000)
  }, [])

  useEffect(() => {
    scheduleDbSync()
    return () => { if (dbSyncRef.current) window.clearTimeout(dbSyncRef.current) }
  }, [scheduleDbSync])

  /* Sync on every position change (debounced by the 5-minute timer above). */
  useEffect(() => {
    scheduleDbSync()
  }, [number, nowPlaying, scheduleDbSync])


  const [sheetAyah, setSheetAyah] = useState<number | null>(null)
  const longPressTimer = useRef(0)
  const [playback, setPlayback] = useState<{ speed: number; repeatAyah: number; repeatRange: number; pauseMs: number; fromAyah: number; toAyah: number }>(() => {
    try {
      const raw = localStorage.getItem('namets:quranPlayback')
      return raw
        ? { speed: 1, repeatAyah: 1, repeatRange: 1, pauseMs: 0, fromAyah: 1, toAyah: 0, ...JSON.parse(raw) }
        : { speed: 1, repeatAyah: 1, repeatRange: 1, pauseMs: 0, fromAyah: 1, toAyah: 0 }
    } catch {
      return { speed: 1, repeatAyah: 1, repeatRange: 1, pauseMs: 0, fromAyah: 1, toAyah: 0 }
    }
  })
  useEffect(() => {
    try { localStorage.setItem('namets:quranPlayback', JSON.stringify(playback)) } catch { /* ignore */ }
  }, [playback])
  const rangeRef = useRef<{ from: number; to: number } | null>(null)
  const ayahRepeatLeft = useRef(1)
  const rangePassLeft = useRef(1)
  const pauseTimer = useRef(0)
  const retryRef = useRef(0)
  const audioARef = useRef<HTMLAudioElement | null>(null)
  const audioBRef = useRef<HTMLAudioElement | null>(null)
  const activeElRef = useRef<HTMLAudioElement | null>(null)
  const lastPosSaveRef = useRef(0)
  const handoffRef = useRef<{ tail: HTMLAudioElement; number: number; src: string } | null>(null)
  const handoffTimer = useRef(0)
  const [playToken, setPlayToken] = useState(0)
  const [audioTime, setAudioTime] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)
  const [consoleOpen, setConsoleOpen] = useState(false)
  const [consoleView, setConsoleView] = useState<'player' | 'more'>('player')
  const [speedPopOpen, setSpeedPopOpen] = useState(false)
  /* The bottom strip can be dragged up/down to a comfortable spot; null means
     the default bottom-anchored CSS position. */
  const consoleRef = useRef<HTMLDivElement>(null)
  const [dockBottom, setDockBottom] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem('namets:quran-dock-bottom')
      const n = raw != null ? Number(raw) : NaN
      return Number.isFinite(n) && n > 0 ? n : null
    } catch { return null }
  })
  const [dockDragging, setDockDragging] = useState(false)
  const dockDragRef = useRef<{ startY: number; startBottom: number; height: number; id: number; last: number } | null>(null)

  // Close the tiny speed popover whenever the panel collapses or changes view.
  useEffect(() => {
    if (!consoleOpen || consoleView !== 'player') setSpeedPopOpen(false)
  }, [consoleOpen, consoleView])

  // Keep a dragged strip inside the viewport as the dock grows/shrinks or the
  // window is resized.
  useEffect(() => {
    if (dockBottom == null) return
    const clamp = () => {
      const el = consoleRef.current
      const h = el ? el.getBoundingClientRect().height : 120
      const max = Math.max(8, window.innerHeight - h - 10)
      setDockBottom((b) => (b != null && b > max ? max : b))
    }
    clamp()
    window.addEventListener('resize', clamp)
    return () => window.removeEventListener('resize', clamp)
  }, [dockBottom, consoleOpen, consoleView])

  const dockGripProps = {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const el = consoleRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const startBottom = Math.max(4, window.innerHeight - rect.bottom)
      dockDragRef.current = {
        startY: e.clientY, startBottom, height: rect.height || 120, id: e.pointerId, last: startBottom,
      }
      setDockDragging(true)
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const d = dockDragRef.current
      if (!d || d.id !== e.pointerId) return
      const maxB = Math.max(8, window.innerHeight - d.height - 8)
      const next = Math.max(8, Math.min(maxB, d.startBottom - (e.clientY - d.startY)))
      d.last = Math.round(next)
      setDockBottom(d.last)
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      const d = dockDragRef.current
      if (!d) return
      dockDragRef.current = null
      setDockDragging(false)
      try { localStorage.setItem('namets:quran-dock-bottom', String(d.last)) } catch { /* ignore */ }
      try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* ignore */ }
    },
    onPointerCancel: () => {
      dockDragRef.current = null
      setDockDragging(false)
    },
  }

  useEffect(() => {
    document.body.classList.add('quran-route')
    return () => {
      document.body.classList.remove('quran-route')
      document.body.classList.remove('quran-console-open')
    }
  }, [])

  useEffect(() => {
    document.body.classList.toggle('quran-console-open', consoleOpen)
  }, [consoleOpen])
  const reciters = useCachedData('islam:reciters', apiIslam.reciters)
  const [reciter, setReciter] = useState<string>(() => {
    try { return localStorage.getItem('islam:reciter') || 'ar.alafasy' } catch { return 'ar.alafasy' }
  })
  const reciterList = useMemo(() => {
    const rows = [...FAVOURITE_RECITERS, ...(reciters.data?.results ?? [])]
    const seen = new Set<string>()
    return rows.filter((r) => {
      if (!r?.id || seen.has(r.id)) return false
      seen.add(r.id)
      return true
    })
  }, [reciters.data])
  const activeReciter = reciterList.find((r) => r.id === reciter) ?? reciterList[0]

  useEffect(() => {
    try { localStorage.setItem('islam:reciter', reciter) } catch { /* ignore */ }
  }, [reciter])

  /* Al-Fatihah: the Bismillah is a customary opening header, not a verse.
     Keep canonical ayah numbers for API/audio/bookmarks/plans, hide canonical
     ayah 1 from the verse list and show display numbers 1..6 everywhere. */
  const hiddenBismillah = number === 1
  const ayahList = useMemo(() => {
    const rows = detail.data?.ayahs ?? []
    return hiddenBismillah ? rows.filter((a: any) => a.number !== 1) : rows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data, hiddenBismillah])
  const ayahListRef = useRef(ayahList)
  ayahListRef.current = ayahList
  const firstCanonicalAyah = hiddenBismillah ? 2 : 1
  const lastCanonicalAyah = detail.data?.verses_count
    ?? ayahList[ayahList.length - 1]?.number
    ?? ayahList.length
  const displayAyahNumber = useCallback(
    (n: number) => (hiddenBismillah ? Math.max(1, n - 1) : n),
    [hiddenBismillah],
  )
  const pendingNextRef = useRef<number | null>(null)
  const plansQuery = useCachedData('islam:memorize-plans', () => apiIslam.memorizePlans())
  const activePlan = plansQuery.data?.results?.find((pl) => pl.surah === number && pl.is_active)
  const bookPages = useMemo(() => {
    const groups = new Map<number, any[]>()
    for (const a of ayahList) {
      const list = groups.get(a.page) ?? []
      list.push(a)
      groups.set(a.page, list)
    }
    return [...groups.entries()].sort((x, y) => x[0] - y[0]).map(([page, ayahs]) => ({ page, ayahs }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data])
  const [bookPageIdx, setBookPageIdx] = useState(0)
  const [bookFlip, setBookFlip] = useState<'next' | 'prev' | null>(null)
  const bookTouchRef = useRef<{ x: number; y: number; t: number } | null>(null)
  const [bookSpread, setBookSpread] = useState<boolean>(() => {
    try { return localStorage.getItem('namets:quran-book-spread') !== '0' } catch { return true }
  })
  const [isWide, setIsWide] = useState<boolean>(
    () => typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = () => setIsWide(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  // Double-page spreads only make sense on wide screens; phones always
  // show a single page.
  const effectiveSpread = bookSpread && isWide
  /* Glassy modal surah picker (replaces the old horizontal rail/ribbon) */
  const [surahPickerOpen, setSurahPickerOpen] = useState(false)
  const [surahQuery, setSurahQuery] = useState('')
  const [surahCursor, setSurahCursor] = useState(0)
  const surahPickerInputRef = useRef<HTMLInputElement | null>(null)
  const surahPickerListRef = useRef<HTMLDivElement | null>(null)
  const surahPickerReturnFocus = useRef<HTMLElement | null>(null)
  const surahList = useMemo(() => (surahs.data?.results ?? []) as Surah[], [surahs.data])
  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase()
    if (!q) return surahList
    return surahList.filter((s) => (
      String(s.number) === q ||
      s.name_en.toLowerCase().includes(q) ||
      s.name_translit.toLowerCase().includes(q) ||
      s.name_ar.includes(surahQuery.trim())
    ))
  }, [surahList, surahQuery])
  const openSurahPicker = useCallback(() => {
    surahPickerReturnFocus.current = (document.activeElement as HTMLElement) || null
    setSurahQuery('')
    const idx = surahList.findIndex((s) => s.number === number)
    setSurahCursor(idx < 0 ? 0 : idx)
    setSurahPickerOpen(true)
  }, [surahList, number])
  const closeSurahPicker = useCallback(() => {
    setSurahPickerOpen(false)
    const prev = surahPickerReturnFocus.current
    if (prev && prev.focus) { try { prev.focus() } catch { /* ignore */ } }
  }, [])
  const surahPickerDrag = useDragDismiss(closeSurahPicker)
  const ayahSheetDrag = useDragDismiss(() => setSheetAyah(null))

  /* Compact reciter selector sheet (opened from the reciter name in the dock). */
  const [reciterSheetOpen, setReciterSheetOpen] = useState(false)
  const [reciterQuery, setReciterQuery] = useState('')
  const closeReciterSheet = useCallback(() => {
    setReciterSheetOpen(false)
    setReciterQuery('')
  }, [])
  const reciterSheetDrag = useDragDismiss(closeReciterSheet)
  const openLearnModal = useCallback(() => {
    setLearnFrom(1)
    setLearnTo(0)
    setShowLearn(true)
  }, [])
  const filteredReciters = useMemo(() => {
    const q = reciterQuery.trim().toLowerCase()
    if (!q) return reciterList
    return reciterList.filter((r: any) => (
      String(r.name || '').toLowerCase().includes(q) || String(r.id || '').toLowerCase().includes(q)
    ))
  }, [reciterList, reciterQuery])

  /* Learn modal: focus + scroll lock + Esc */
  useEffect(() => {
    if (!showLearn) return
    const prevOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setShowLearn(false) }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.documentElement.style.overflow = prevOverflow
    }
  }, [showLearn])

  /* Book page turns: next/prev via buttons or a phone swipe, with a page-flip
     animation in the direction of travel. */
  const turnBookPage = useCallback((dir: 'next' | 'prev') => {
    const step = effectiveSpread ? 2 : 1
    const maxIdx = Math.max(0, bookPages.length - 1)
    setBookPageIdx((prev) => {
      const idx = Math.min(prev, maxIdx)
      const next = dir === 'next'
        ? Math.min(maxIdx, idx + step)
        : Math.max(0, idx - step)
      if (next === idx) return prev
      setBookFlip(dir)
      return next
    })
  }, [bookPages.length, effectiveSpread])
  const onBookTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) { bookTouchRef.current = null; return }
    const t = e.touches[0]
    bookTouchRef.current = { x: t.clientX, y: t.clientY, t: Date.now() }
  }
  const onBookTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const s = bookTouchRef.current
    bookTouchRef.current = null
    const t = e.changedTouches[0]
    if (!s || !t) return
    const dx = t.clientX - s.x
    const dy = t.clientY - s.y
    const elapsed = Date.now() - s.t
    if (elapsed > 900 || Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.4) return
    turnBookPage(dx < 0 ? 'next' : 'prev')
  }
  const goToSurah = useCallback((n: number) => {
    setSurahPickerOpen(false)
    if (n !== number) navigate(`/islam/quran/${n}`)
  }, [navigate, number])
  const bookInitSurah = useRef(0)
  useEffect(() => {
    try { localStorage.setItem('namets:quran-book-spread', bookSpread ? '1' : '0') } catch { /* ignore */ }
  }, [bookSpread])
  useEffect(() => {
    if (!bookPages.length || bookInitSurah.current === number) return
    bookInitSurah.current = number
    try {
      const pos = savedPosition()
      if (pos && pos.surah === number) {
        const idx = bookPages.findIndex((g) => g.ayahs.some((a: any) => a.number === pos.ayah))
        if (idx >= 0) setBookPageIdx(idx)
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [number, bookPages])
  /* Recitation drives the mushaf: when the player crosses onto another
     page, turn the book with it. Manual page turns still win while paused,
     because the effect only fires when nowPlaying changes. */
  useEffect(() => {
    if (prefs.style !== 'book' || nowPlaying == null) return
    setBookPageIdx((prev) => {
      const found = bookPages.findIndex((g) => g.ayahs.some((a: any) => a.number === nowPlaying))
      if (found < 0) return prev
      return effectiveSpread ? found - (found % 2) : found
    })
  }, [nowPlaying, prefs.style, bookPages, effectiveSpread])
  const audioBase = reciters.data?.base || 'https://cdn.islamic.network/quran/audio/128'

  /* Whole-range clock: the dock used to show only the current ayah's length.
   * These maps hold the measured duration of every ayah, so the timeline can
   * report the true length of a selected range or the whole surah. */
  const [durationMap, setDurationMap] = useState<Record<number, number>>({})
  const durationsRef = useRef<Record<number, number>>({})
  const durationRequests = useRef<Set<number>>(new Set())
  const durationSaveTimer = useRef(0)
  const [timelineSpan, setTimelineSpan] = useState<{ from: number; to: number } | null>(null)
  const durationCacheKey = `namets:quran:durations:${reciter}:${number}`

  // Fresh surah/reciter: load the measurement cache, then let the prefetcher
  // fill the gaps (it also caches what it learns).
  useEffect(() => {
    durationRequests.current.clear()
    let stored: Record<string, number> = {}
    try { stored = JSON.parse(localStorage.getItem(durationCacheKey) || '{}') } catch { /* ignore */ }
    const clean: Record<number, number> = {}
    for (const [k, v] of Object.entries(stored)) {
      const n = Number(k)
      const d = Number(v)
      if (Number.isFinite(n) && Number.isFinite(d) && d > 0.2) clean[n] = d
    }
    durationsRef.current = clean
    setDurationMap(clean)
  }, [durationCacheKey])

  // Measure every ayah in the active range with a metadata-only audio element
  // (3 at a time). Durations are cached in localStorage so the total is
  // instant on the next visit. Nothing outside the range is fetched — a
  // listener on a metered phone should not pay for ayahs they did not choose.
  useEffect(() => {
    if (nowPlaying == null || !ayahList.length || !timelineSpan) return
    const inSpan = ayahList.filter((a: any) => a.number >= timelineSpan.from && a.number <= timelineSpan.to)
    const missing = inSpan.filter(
      (a: any) => durationsRef.current[a.number] == null && !durationRequests.current.has(a.number)
    )
    if (!missing.length) return

    let cancelled = false
    let cursor = 0
    let pendingFlush = 0
    const publish = () => setDurationMap({ ...durationsRef.current })
    const save = () => {
      window.clearTimeout(durationSaveTimer.current)
      durationSaveTimer.current = window.setTimeout(() => {
        try { localStorage.setItem(durationCacheKey, JSON.stringify(durationsRef.current)) } catch { /* ignore */ }
      }, 800)
    }
    const measure = (a: any) => new Promise<number | null>((resolve) => {
      const el = new Audio()
      el.preload = 'metadata'
      let settled = false
      const finish = (d: number | null) => {
        if (settled) return
        settled = true
        el.onloadedmetadata = null
        el.onerror = null
        try { el.removeAttribute('src'); el.load() } catch { /* ignore */ }
        resolve(d)
      }
      el.onloadedmetadata = () => {
        const d = el.duration
        finish(Number.isFinite(d) && d > 0 ? d : null)
      }
      el.onerror = () => finish(null)
      el.src = reciterSrc(currentReciter(), number, a, audioBase)
      window.setTimeout(() => finish(null), 20000)
    })
    // Start a moment after playback begins so the recitation is never
    // competing with a burst of metadata requests for the first bytes.
    const run = async () => {
      await new Promise((r) => window.setTimeout(r, 1400))
      while (!cancelled && cursor < missing.length) {
        const a = missing[cursor++]
        durationRequests.current.add(a.number)
        const d = await measure(a)
        durationRequests.current.delete(a.number)
        if (cancelled) return
        if (d) {
          durationsRef.current[a.number] = d
          pendingFlush += 1
          if (pendingFlush % 8 === 0) publish()
        }
      }
    }
    void Promise.all([run(), run(), run()]).then(() => {
      if (cancelled) return
      publish()
      save()
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [number, reciter, audioBase, timelineSpan, ayahList.length, nowPlaying == null])

  useEffect(() => () => window.clearTimeout(durationSaveTimer.current), [])


  function pauseAllAudio() {
    for (const el of [audioARef.current, audioBRef.current]) el?.pause()
  }

  /* A handoff starts the preloaded next ayah a fraction of a second before
     the current file ends, so the two files overlap instead of leaving the
     ~200-400 ms silence that a plain `ended` event produces. */
  function cancelHandoff() {
    window.clearTimeout(handoffTimer.current)
    handoffRef.current = null
  }

  function nextSequentialAyah(current: number): number | null {
    const range = rangeRef.current
    if (!range) {
      if (!autoplay) return null
      const idx = ayahList.findIndex((a) => a.number === current)
      return ayahList[idx + 1]?.number ?? null
    }
    if (current < range.to) return current + 1
    // Never hand off across a repeated range boundary: the ended handler
    // owns the range-pass counter and must run exactly once.
    return null
  }

  /** Save the in-ayah position every few seconds so resume is exact. */
  function rememberAudioTime(el: HTMLAudioElement) {
    if (nowPlaying == null) return
    const now = performance.now()
    if (now - lastPosSaveRef.current < 4000) return
    lastPosSaveRef.current = now
    try {
      localStorage.setItem('islam:audio-position', JSON.stringify({
        surah: number, ayah: nowPlaying, reciter,
        time: el.currentTime || 0, savedAt: Date.now(),
      }))
    } catch { /* ignore */ }
  }

  function maybeHandoff(el: HTMLAudioElement) {
    if (el !== activeElRef.current) return
    if (!autoplay || paused || playback.pauseMs > 0) return
    if (ayahRepeatLeft.current === Infinity || ayahRepeatLeft.current > 1) return
    if (!isFinite(el.duration) || el.duration <= 0) return
    // timeupdate fires roughly four times a second; 0.34 s leaves margin
    // for a slow tick while still hiding the gap between files.
    if (el.duration - el.currentTime > 0.34) return
    const nextNumber = nextSequentialAyah(nowPlaying ?? 0)
    if (nextNumber == null) return
    const target = ayahList.find((a) => a.number === nextNumber)
    if (!target) return
    const src = reciterSrc(currentReciter(), number, target, audioBase)
    const spare = el === audioARef.current ? audioBRef.current : audioARef.current
    if (!spare || spare.error || spare.dataset.src !== src || spare.readyState < 2) return
    if (handoffRef.current?.tail === el && handoffRef.current.number === nextNumber) return
    try { spare.currentTime = 0 } catch { /* ignore */ }
    spare.playbackRate = playback.speed
    activeElRef.current = spare
    handoffRef.current = { tail: el, number: nextNumber, src }
    window.clearTimeout(handoffTimer.current)
    // Once the old tail has finished, reuse it to preload the ayah after
    // the one that is now playing.
    handoffTimer.current = window.setTimeout(() => {
      const h = handoffRef.current
      if (!h) return
      const idx = ayahList.findIndex((a) => a.number === h.number)
      const after = ayahList[idx + 1]
      if (after) {
        const afterSrc = reciterSrc(currentReciter(), number, after, audioBase)
        if (h.tail.dataset.src !== afterSrc) {
          h.tail.dataset.src = afterSrc
          h.tail.src = afterSrc
          h.tail.preload = 'auto'
          try { h.tail.load() } catch { /* ignore */ }
        }
      }
      handoffRef.current = null
    }, 480)
    void spare.play().catch(() => { /* the state effect retries */ })
    setPaused(false)
    setNowPlaying(nextNumber)
  }

  function currentReciter() {
    return reciterList.find((r) => r.id === reciter) ?? reciterList[0]
  }

  /* ----- play/ pause an ayah -----------------------------------------
     Two audio elements alternate. The spare one always holds the next
     ayah, so onEnded can start it immediately and "Straight" playback is
     genuinely continuous instead of waiting for a new network request. */
  useEffect(() => {
    if (nowPlaying == null) return
    const ayah = ayahList.find((a) => a.number === nowPlaying)
    if (!ayah) return
    const a = audioARef.current
    const b = audioBRef.current
    if (!a || !b) return
    const src = reciterSrc(currentReciter(), number, ayah, audioBase)
    let el = activeElRef.current
    let changed = false
    if (!el || el.dataset.src !== src) {
      el?.pause()
      const spare = el === a ? b : a
      if (spare.dataset.src === src) {
        el = spare
      } else {
        el = spare
        changed = true
        el.pause()
        el.dataset.src = src
        el.src = src
        el.load()
      }
    }
    activeElRef.current = el
    el.playbackRate = playback.speed
    retryRef.current = 0
    setAudioError('')
    if (changed) {
      setAudioTime(0)
      setAudioDuration(0)
      /* Resume inside the ayah, not just at its first word. The saved time
       * is only applied when this is the same surah/ayah/reciter and the
       * seek target still exists. */
      try {
        const raw = localStorage.getItem('islam:audio-position')
        const saved = raw ? JSON.parse(raw) : null
        const seconds = Number(saved?.time)
        if (saved?.surah === number && saved?.ayah === ayah && saved?.reciter === reciter
            && Number.isFinite(seconds) && seconds > 2) {
          const seek = () => {
            try {
              const dur = el.duration
              if (!Number.isFinite(dur) || seconds < dur - 2) {
                el.currentTime = seconds
                setAudioTime(seconds)
              }
            } catch { /* ignore */ }
          }
          if (el.readyState >= 1) seek()
          else el.addEventListener('loadedmetadata', seek, { once: true })
        }
      } catch { /* ignore */ }
    }
    if (paused) {
      pauseAllAudio()
      cancelHandoff()
    } else {
      el.play().catch(() => {
        setAudioError('Recitation could not start here — check your connection, or try another reciter.')
        setPaused(true)
        setAutoplay(false)
      })
    }
    // Preload the following ayah into the other element.
    const idx = ayahList.findIndex((x) => x.number === nowPlaying)
    const nextAyah = ayahList[idx + 1]
    const spare = el === a ? b : a
    const tailStillPlaying = handoffRef.current?.tail === spare && !spare.ended
    if (nextAyah && !tailStillPlaying) {
      const nextSrc = reciterSrc(currentReciter(), number, nextAyah, audioBase)
      if (spare.dataset.src !== nextSrc) {
        spare.pause()
        spare.dataset.src = nextSrc
        spare.src = nextSrc
        spare.preload = 'auto'
        try { spare.load() } catch { /* ignore */ }
      }
    }
    try {
      const raw = localStorage.getItem('islam:audio-position')
      const prev = raw ? JSON.parse(raw) : null
      const keepTime = prev?.surah === number && prev?.ayah === nowPlaying
        && prev?.reciter === reciter && Number.isFinite(Number(prev?.time))
        ? Number(prev.time) : 0
      localStorage.setItem('islam:audio-position', JSON.stringify({
        surah: number, ayah: nowPlaying, reciter, time: keepTime, savedAt: Date.now(),
      }))
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowPlaying, reciter, audioBase, paused, playToken, number, detail.data?.ayahs?.length])

  useEffect(() => {
    for (const el of [audioARef.current, audioBRef.current]) {
      if (el) el.playbackRate = playback.speed
    }
  }, [playback.speed])

  // Changing surah must never leave the previous surah's voice running.
  const surahAudioRef = useRef(number)
  useEffect(() => {
    if (surahAudioRef.current === number) return
    surahAudioRef.current = number
    cancelHandoff()
    window.clearTimeout(pauseTimer.current)
    pauseAllAudio()
    activeElRef.current = null
    rangeRef.current = null
    setNowPlaying(null)
    setPaused(false)
    setAutoplay(false)
    setTimelineSpan(null)
  }, [number])

  function playAyah(a: any, auto = false) {
    cancelHandoff()
    if (nowPlaying === a.number) {
      window.clearTimeout(pauseTimer.current)
      setPaused((p) => !p)
      return
    }
    window.clearTimeout(pauseTimer.current)
    // Stop whatever was reciting before the switch, immediately.
    pauseAllAudio()
    rangeRef.current = null
    ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
    setAudioError('')
    setAutoplay(auto)
    setPaused(false)
    setTimelineSpan({
      from: a.number,
      to: auto ? (ayahList[ayahList.length - 1]?.number ?? a.number) : a.number,
    })
    setNowPlaying(a.number)
    setPlayToken((t) => t + 1)
  }

  // Long-press (or right-click) an ayah → playback sheet for that verse.
  function ayahPressProps(a: any) {
    return {
      onPointerDown: () => {
        window.clearTimeout(longPressTimer.current)
        longPressTimer.current = window.setTimeout(() => {
          setSheetAyah(a.number)
          try { navigator.vibrate?.(15) } catch { /* ignore */ }
        }, 500)
      },
      onPointerUp: () => window.clearTimeout(longPressTimer.current),
      onPointerLeave: () => window.clearTimeout(longPressTimer.current),
      onPointerCancel: () => window.clearTimeout(longPressTimer.current),
      onContextMenu: (e: any) => { e.preventDefault(); setSheetAyah(a.number) },
    }
  }

  function startRangePlayback(from: number, to: number) {
    const maxAyah = lastCanonicalAyah || 1
    const lo = Math.max(firstCanonicalAyah, Math.min(from, to > 0 ? to : from))
    const hi = Math.max(lo, to > 0 ? Math.min(to, maxAyah) : maxAyah)
    pauseAllAudio()
    rangeRef.current = { from: lo, to: hi }
    ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
    rangePassLeft.current = playback.repeatRange === 0 ? Infinity : playback.repeatRange
    window.clearTimeout(pauseTimer.current)
    setAutoplay(true)
    setPaused(false)
    setAudioError('')
    setTimelineSpan({ from: lo, to: hi })
    setNowPlaying(lo)
    setPlayToken((t) => t + 1)
    setConsoleOpen(true)
  }

  function stopPlayback() {
    cancelHandoff()
    window.clearTimeout(pauseTimer.current)
    rangeRef.current = null
    ayahRepeatLeft.current = 1
    rangePassLeft.current = 1
    pauseAllAudio()
    activeElRef.current = null
    setPaused(false)
    setNowPlaying(null)
    setAutoplay(false)
    setAudioTime(0)
    setAudioDuration(0)
  }

  function onAudioError() {
    // One quiet retry after a network hiccup before giving up — the
    // saved position means nothing is lost either way.
    const el = activeElRef.current
    if (nowPlaying != null && el && retryRef.current < 1) {
      retryRef.current += 1
      window.clearTimeout(pauseTimer.current)
      pauseTimer.current = window.setTimeout(() => {
        el.load()
        el.play().catch(() => setAudioError('Recitation could not load — check your connection, then press play again.'))
      }, 1200)
      return
    }
    setAudioError('This recitation could not be loaded. Try another reciter or check your connection.')
  }

  function onAudioEnded() {
    if (nowPlaying == null) return
    const el = activeElRef.current
    if (!el) return
    if (ayahRepeatLeft.current === Infinity || ayahRepeatLeft.current > 1) {
      if (ayahRepeatLeft.current !== Infinity) ayahRepeatLeft.current -= 1
      el.currentTime = 0
      el.play().catch(() => {})
      return
    }

    let nextNumber: number | null = null
    const range = rangeRef.current
    if (!range) {
      if (!autoplay) { setNowPlaying(null); setPaused(false); return }
      const idx = ayahList.findIndex((a) => a.number === nowPlaying)
      nextNumber = ayahList[idx + 1]?.number ?? null
      if (nextNumber == null) {
        // If more ayahs are still loading, wait for them instead of stopping.
        const maxAyah = detail.data?.verses_count ?? (ayahList[ayahList.length - 1]?.number) ?? 0
        if ((nowPlaying ?? 0) < maxAyah) {
          nextNumber = (nowPlaying ?? 0) + 1
        } else {
          setNowPlaying(null); setAutoplay(false); setPaused(false); return
        }
      }
    } else if (nowPlaying >= range.to) {
      if (rangePassLeft.current === Infinity || rangePassLeft.current > 1) {
        if (rangePassLeft.current !== Infinity) rangePassLeft.current -= 1
        nextNumber = range.from
      } else {
        rangeRef.current = null
        setNowPlaying(null); setAutoplay(false); setPaused(false)
        return
      }
    } else {
      nextNumber = nowPlaying + 1
    }

    const target = ayahList.find((a) => a.number === nextNumber)
    const commit = () => {
      ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
      if (target) {
        const src = reciterSrc(currentReciter(), number, target, audioBase)
        const spare = el === audioARef.current ? audioBRef.current : audioARef.current
        // The next verse is normally already buffered: start it now.
        if (spare && spare.dataset.src === src && !spare.error) {
          try { spare.currentTime = 0 } catch { /* ignore */ }
          spare.playbackRate = playback.speed
          activeElRef.current = spare
          void spare.play().catch(() => { /* the state effect retries */ })
        }
      }
      setPaused(false)
      setNowPlaying(nextNumber)
    }
    if (playback.pauseMs > 0) {
      window.clearTimeout(pauseTimer.current)
      pauseTimer.current = window.setTimeout(commit, playback.pauseMs)
    } else {
      commit()
    }
  }

  /* ----- display preferences effects ----- */

  useEffect(() => {
    // layout class on html
    const html = document.documentElement
    html.classList.remove('view-page', 'view-dual', 'view-single', 'view-modern')
    if (prefs.layout && prefs.layout !== 'arabic') {
      html.classList.add(`view-${prefs.layout}`)
    }
    // theme
    if (prefs.theme === 'auto') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      html.setAttribute('data-theme', isDark ? 'dark' : 'light')
      html.style.colorScheme = isDark ? 'dark' : 'light'
    } else {
      html.setAttribute('data-theme', prefs.theme)
      html.style.colorScheme = prefs.theme
    }
  }, [prefs.fontSize, prefs.layout, prefs.theme])

  /* ----- remember position ----- */
  useEffect(() => { rememberSurah(number) }, [number])

  /* ----- offline download, immersive, scroll-position memory ----- */
  async function downloadSurah() {
    if (download.busy || !ayahList.length) return
    const urls = ayahList.map((a: any) => reciterSrc(currentReciter(), number, a, audioBase))
    const missing = await uncachedAudioUrls(urls)
    const base = urls.length - missing.length
    if (!missing.length) {
      setDownload({ busy: false, done: urls.length, total: urls.length, failed: 0 })
      setDownloadedCount(urls.length)
      return
    }
    setDownload({ busy: true, done: base, total: urls.length, failed: 0 })
    const result = await downloadAyahsAudio(missing, (done) => {
      setDownload({ busy: true, done: base + done, total: urls.length, failed: 0 })
    })
    setDownload({ busy: false, done: base + result.done, total: urls.length, failed: result.failed })
    setDownloadedCount(await cachedAudioCount(urls).catch(() => 0))
  }

  useEffect(() => {
    if (!ayahList.length) return
    let alive = true
    const urls = ayahList.map((a: any) => reciterSrc(currentReciter(), number, a, audioBase))
    cachedAudioCount(urls)
      .then((n) => { if (alive) setDownloadedCount(n) })
      .catch(() => {})
    return () => { alive = false }
  }, [ayahList.length, reciter, audioBase])

  /* Start the offline copy as soon as the surah opens — the reader should
   * never have to press "download" before a surah is available on a plane.
   * Only missing ayahs are fetched; the UI shows progress without blocking. */
  const autoDownloadRef = useRef('')
  useEffect(() => {
    if (!detail.data || !ayahList.length) return
    const urls = ayahList.map((a: any) => reciterSrc(currentReciter(), number, a, audioBase))
    const id = `${reciter}:${number}:${urls.length}`
    if (autoDownloadRef.current === id) return
    autoDownloadRef.current = id
    let alive = true
    ;(async () => {
      const missing = await uncachedAudioUrls(urls)
      const base = urls.length - missing.length
      if (!alive || !missing.length) return
      setDownload((d) => (d.busy ? d : { busy: true, done: base, total: urls.length, failed: 0 }))
      const result = await downloadAyahsAudio(missing, (done) => {
        if (!alive) return
        setDownload({ busy: true, done: base + done, total: urls.length, failed: 0 })
      })
      if (!alive) return
      setDownload({ busy: false, done: base + result.done, total: urls.length, failed: result.failed })
      setDownloadedCount(base + result.done)
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data, ayahList, reciter, number, audioBase])

  useEffect(() => {
    if (!detail.data) return
    const els = document.querySelectorAll('[data-ayah]')
    if (!els.length) return
    let raf = 0
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const n = Number((entry.target as HTMLElement).dataset.ayah)
        if (n) {
          cancelAnimationFrame(raf)
          raf = requestAnimationFrame(() => rememberPosition(number, n))
        }
      }
    }, { rootMargin: '-45% 0px -45% 0px' })
    els.forEach((el) => io.observe(el))
    return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [detail.data, number, prefs.viewMode, prefs.layout])

  // Follow the recitation: keep the playing ayah centred on screen. The glide
  // yields immediately to any tap, touch, wheel or key press.
  useEffect(() => {
    if (nowPlaying == null || paused) return
    const el = document.querySelector(`[data-ayah="${nowPlaying}"]`)
    if (el) scrollElementIntoView(el, { block: 'center' })
  }, [nowPlaying, paused])

  /* Surah picker: focus + scroll-lock + Esc */
  useEffect(() => {
    if (!surahPickerOpen) return
    const t = window.setTimeout(() => {
      surahPickerInputRef.current?.focus()
      surahPickerListRef.current
        ?.querySelector<HTMLElement>('.quran-picker-opt.is-active')
        ?.scrollIntoView({ block: 'center' })
    }, 90)
    const prevOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSurahPicker() }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('keydown', onKey, true)
      document.documentElement.style.overflow = prevOverflow
    }
  }, [surahPickerOpen, closeSurahPicker])

  /* Surah picker: arrow / enter navigation */
  useEffect(() => {
    if (!surahPickerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (!filteredSurahs.length) return
      const target = e.target as HTMLElement | null
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        setSurahCursor((c) => {
          const next = e.key === 'ArrowDown'
            ? (c + 1) % filteredSurahs.length
            : (c - 1 + filteredSurahs.length) % filteredSurahs.length
          requestAnimationFrame(() => {
            surahPickerListRef.current?.querySelectorAll<HTMLElement>('.quran-picker-opt')[next]
              ?.scrollIntoView({ block: 'nearest' })
          })
          return next
        })
      } else if (e.key === 'Enter' && target && target.tagName === 'INPUT') {
        const pick = filteredSurahs[Math.min(surahCursor, filteredSurahs.length - 1)] || filteredSurahs[0]
        if (pick) { e.preventDefault(); goToSurah(pick.number) }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [surahPickerOpen, filteredSurahs, surahCursor, goToSurah])

  const [isFs, setIsFs] = useState(false)
  const [immersiveFallback, setImmersiveFallback] = useState(false)
  const [chromeHidden, setChromeHidden] = useState(false)
  const chromeTimer = useRef(0)
  const immersiveActive = isFs || immersiveFallback

  useEffect(() => {
    const onFs = () => setIsFs(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('quran-immersive', immersiveActive)
    return () => { document.documentElement.classList.remove('quran-immersive') }
  }, [immersiveActive])

  const bumpChrome = useCallback(() => {
    setChromeHidden(false)
    window.clearTimeout(chromeTimer.current)
    chromeTimer.current = window.setTimeout(() => setChromeHidden(true), 3500)
  }, [])
  const [stripOpen, setStripOpen] = useState(false)
  useEffect(() => {
    if (immersiveActive) bumpChrome()
    else { window.clearTimeout(chromeTimer.current); setChromeHidden(false) }
  }, [immersiveActive, bumpChrome])

  useEffect(() => {
    document.body.classList.toggle('quran-chrome-hidden', chromeHidden && immersiveActive)
    return () => { document.body.classList.remove('quran-chrome-hidden') }
  }, [chromeHidden, immersiveActive])

  function toggleImmersive() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
      return
    }
    if (immersiveFallback) {
      setImmersiveFallback(false)
      return
    }
    // The reader <main> also carries the `.quran-layout` view class, so look
    // at its parent to find the wrapping `.quran-layout.islam-fade` shell that
    // owns the reader and its portaled controls.
    const parent = readerMainRef.current?.parentElement
    const target = (parent?.classList.contains('quran-layout') ? parent : null)
      || (readerMainRef.current?.parentElement?.closest('.quran-layout') as HTMLElement | null)
      || readerMainRef.current
    if (target?.requestFullscreen) {
      // iPhones reject element fullscreen — fall back to an immersive
      // fixed overlay so the experience still works everywhere.
      target.requestFullscreen().catch(() => setImmersiveFallback(true))
    } else {
      setImmersiveFallback(true)
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImmersiveFallback(false)
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey) }
  }, [])

  /* ----- renderBook – flowing mushaf paragraph (all ayahs together) ----- */
  const toArabicIndic = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
  const renderBookPage = (group: { page: number; ayahs: any[] }) => {
    const first = group.ayahs[0]
    const surahStart = hiddenBismillah ? first?.number === 2 : first?.number === 1
    return (
      <section key={group.page} className="quran-book-page" data-ayah={first?.number}>
        <div className="quran-book-page-head">
          <span className="quran-book-head-surah">{detail.data?.name_translit || `Surah ${number}`}</span>
          <span className="quran-book-head-juz">الجزء {toArabicIndic(first?.juz ?? 1)}</span>
        </div>
        {surahStart && number !== 9 && (
          <div className="arabic quran-bismillah" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
        )}
        <p className="quran-book-text" dir="rtl" style={{ fontSize: arabicSize }}>
          {group.ayahs.map((a: any) => {
            const shown = displayAyahNumber(a.number)
            return (
            <span key={a.number} data-ayah={a.number}
                  className={`quran-book-ayah${nowPlaying === a.number ? ' is-playing' : ''}`}
                  {...ayahPressProps(a)}>
              {a.text_uthmani}{' '}
              <button type="button" className="quran-ayah-end" onClick={() => playAyah(a)}
                      aria-label={`Play ayah ${shown}`} title={`Play ayah ${shown}`}>
                <span className="quran-ayah-end-num">{toArabicIndic(shown)}</span>
              </button>{' '}
            </span>
          )})}
        </p>
        <div className="quran-book-page-foot">{toArabicIndic(group.page)}</div>
      </section>
    )
  }

  const renderBook = () => {
    const idx = Math.min(bookPageIdx, Math.max(0, bookPages.length - 1))
    const current = bookPages[idx]
    const step = effectiveSpread ? 2 : 1
    const nextPage = effectiveSpread ? bookPages[idx + 1] : undefined
    const visibleAyahs = [...(current?.ayahs ?? []), ...(nextPage?.ayahs ?? [])]
    const canPrev = idx > 0
    const canNext = idx + step < bookPages.length
    const flipClass = bookFlip ? ` qbook-flip-${bookFlip}` : ''
    return (
      <div
        className={`quran-book-wrap qbook-${prefs.bookTheme ?? 'madani'}`}
        onTouchStart={onBookTouchStart}
        onTouchEnd={onBookTouchEnd}
        onTouchCancel={() => { bookTouchRef.current = null }}
      >
        <div className="quran-book-nav" dir="ltr">
          <button type="button" className="islam-chip" disabled={!canPrev}
                  onClick={() => turnBookPage('prev')}>
            ← {bookPages[idx - step] ? `Page ${bookPages[idx - step].page}` : 'Start'}
          </button>
          <span>Page {current?.page ?? '–'}{nextPage ? `–${nextPage.page}` : ''} · Juz {current?.ayahs[0]?.juz ?? '–'} · {idx + 1}/{bookPages.length}</span>
          <button type="button" className="islam-chip" disabled={!canNext}
                  onClick={() => turnBookPage('next')}>
            {bookPages[idx + step] ? `Page ${bookPages[idx + step].page}` : 'End'} →
          </button>
          {isWide && (
            <span className="quran-seg">
              <button type="button" aria-pressed={!bookSpread} className={!bookSpread ? 'active' : ''} onClick={() => setBookSpread(false)}>Single</button>
              <button type="button" aria-pressed={bookSpread} className={bookSpread ? 'active' : ''}
                      onClick={() => { setBookSpread(true); setBookFlip(null); setBookPageIdx((i) => i - (i % 2)) }}>Double</button>
            </span>
          )}
        </div>
        <div key={`${idx}-${effectiveSpread ? 'd' : 's'}`}
             className={`quran-book-pages${effectiveSpread ? ' double' : ''}${flipClass}`}>
          {current && renderBookPage(current)}
          {nextPage && renderBookPage(nextPage)}
        </div>
        {prefs.layout !== 'arabic' && (
          <div className="quran-book-translations" dir="ltr">
            {visibleAyahs.map((a: any) => {
              const tr = prefs.layout === 'arabic-translit'
                ? translitByNumber.get(a.number)
                : a.translations?.[0]?.text
              return tr ? (
                <p key={a.number}>
                  <span className="quran-book-ref">{number}:{displayAyahNumber(a.number)}</span> {tr}
                </p>
              ) : null
            })}
          </div>
        )}
        <div className="quran-book-nav quran-book-nav-bottom" dir="ltr">
          <button type="button" className="islam-chip quran-book-turn" disabled={!canPrev}
                  onClick={() => turnBookPage('prev')} aria-label="Previous page">
            <Icon name="chevron-left" size={16} /> Prev
          </button>
          <span>Page {current?.page ?? '–'}{nextPage ? `–${nextPage.page}` : ''} · {idx + 1} / {bookPages.length}</span>
          <button type="button" className="islam-chip quran-book-turn" disabled={!canNext}
                  onClick={() => turnBookPage('next')} aria-label="Next page">
            Next <Icon name="chevron-right" size={16} />
          </button>
        </div>
        <p className="quran-book-swipe-hint">Swipe left or right to turn the page</p>
      </div>
    )
  }

  /* ----- UI ----- */
  const arabicSize = fontPx
  const totalAyahs = detail.data
    ? Math.max(0, (detail.data.verses_count ?? detail.data.ayahs?.length ?? 0) - (hiddenBismillah ? 1 : 0))
    : 0
  const currentIndex = nowPlaying == null ? -1 : ayahList.findIndex((a: any) => a.number === nowPlaying)
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex >= 0 && currentIndex < ayahList.length - 1
  const ayahFraction = audioDuration > 0 ? Math.min(1, audioTime / audioDuration) : 0
  const rangeStart = timelineSpan?.from ?? firstCanonicalAyah
  const rangeEnd = timelineSpan?.to ?? lastCanonicalAyah
  const rangeFromDefault = Math.max(firstCanonicalAyah, playback.fromAyah || firstCanonicalAyah)
  const rangeToDefault = playback.toAyah >= firstCanonicalAyah ? playback.toAyah : lastCanonicalAyah
  const overallPct = nowPlaying == null
    ? 0
    : Math.min(100, Math.max(0, (((nowPlaying - rangeStart) + ayahFraction) / Math.max(1, rangeEnd - rangeStart + 1)) * 100))

  /* Cumulative clock for the active span. Durations arrive from the metadata
   * prefetcher; until every one is measured the total is marked with "≈".
   * An unmeasured ayah is estimated from its Arabic length — a fixed 6.5s
   * placeholder made a long surah look minutes too short at the start. */
  const spanAyahs = timelineSpan
    ? ayahList.filter((a: any) => a.number >= timelineSpan.from && a.number <= timelineSpan.to)
    : []
  const measuredSpan = spanAyahs
    .map((a: any) => [a, durationMap[a.number]] as const)
    .filter(([, d]) => typeof d === 'number' && d > 0)
  let secondsPerChar = 0.12
  if (measuredSpan.length) {
    const chars = measuredSpan.reduce((total, [a]) => total + Math.max(1, a.text_uthmani?.length ?? 0), 0)
    const seconds = measuredSpan.reduce((total, [, d]) => total + (d as number), 0)
    const rate = (seconds - 1.85 * measuredSpan.length) / Math.max(1, chars)
    if (Number.isFinite(rate)) secondsPerChar = Math.min(0.25, Math.max(0.06, rate))
  }
  const estimateAyah = (a: any) => 1.85 + Math.max(1, a.text_uthmani?.length ?? 20) * secondsPerChar
  let timelineTotal = 0
  let timelineBefore = 0
  for (const a of spanAyahs) {
    const d = durationMap[a.number] ?? estimateAyah(a)
    if (nowPlaying != null && a.number < nowPlaying) timelineBefore += d
    timelineTotal += d
  }
  const timelineExact = spanAyahs.length > 0 && spanAyahs.every((a: any) => durationMap[a.number] > 0)
  const currentAyah = nowPlaying != null ? ayahList.find((a: any) => a.number === nowPlaying) : null
  const currentDuration = nowPlaying != null
    ? (durationMap[nowPlaying] ?? (audioDuration > 0 ? audioDuration : currentAyah ? estimateAyah(currentAyah) : 0))
    : 0
  const timelineElapsed = nowPlaying == null
    ? 0
    : Math.min(timelineTotal, timelineBefore + Math.min(audioTime, currentDuration))
  const timelinePct = timelineTotal > 0
    ? Math.min(100, Math.max(0, (timelineElapsed / timelineTotal) * 100))
    : 0
  const timelineTotalLabel = `${timelineExact ? '' : '≈ '}${fmtTime(timelineTotal)}`

  const rememberDuration = (ayahNumber: number, seconds: number) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return
    const prev = durationsRef.current[ayahNumber]
    if (prev && Math.abs(prev - seconds) < 0.25) return
    durationsRef.current[ayahNumber] = seconds
    setDurationMap({ ...durationsRef.current })
  }
  const displayReciter = activeReciter?.name || reciter
  const speedLabel = `${Number(playback.speed.toFixed(2))}×`

  function stepAyah(delta: number) {
    if (currentIndex < 0) {
      if (ayahList.length) playAyah(ayahList[0], true)
      return
    }
    const target = ayahList[currentIndex + delta]
    if (target) playAyah(target, true)
  }

  function seekAyah(n: number) {
    const to = Math.max(n, rangeToDefault || lastCanonicalAyah)
    pauseAllAudio()
    rangeRef.current = { from: n, to }
    ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
    rangePassLeft.current = playback.repeatRange === 0 ? Infinity : playback.repeatRange
    window.clearTimeout(pauseTimer.current)
    setAutoplay(true)
    setPaused(false)
    setAudioError('')
    setTimelineSpan({ from: n, to })
    setNowPlaying(n)
    setPlayToken((t) => t + 1)
  }

  /* ----- view mode classes ----- */
  const viewClassMap = {
    page: 'quran-layout',
    dual: 'quran-layout quran-layout-dual',
    single: 'quran-layout quran-layout-single',
    modern: 'quran-layout quran-layout-modern',
  }
  const viewClass = viewClassMap[prefs.viewMode] || 'quran-layout'

  /* ----- ayah render — single page mode (default) ----- */
  const renderAyahSingle = (a: any, i: number) => (
    <article
      key={a.number}
      id={`ayah-${a.number}`}
      data-ayah={a.number}
      className={`quran-ayah${highlight === a.number ? ' is-highlighted' : ''}${nowPlaying === a.number ? ' is-playing' : ''}`}
      onMouseEnter={() => rememberPosition(number, a.number)}
      {...ayahPressProps(a)}
    >
      <div className="quran-ayah-top">
        <span className="quran-ayah-num">
          <b>{displayAyahNumber(a.number)}</b>
          {a.sajda && <span className="islam-chip gold">Sajda</span>}
          {(i === 0 || a.page !== detail.data?.ayahs?.[i - 1]?.page) && (
            <span className="quran-page-mark">page {a.page}</span>
          )}
        </span>
        <div className="quran-ayah-actions">
          <button
            type="button"
            title={nowPlaying === a.number && !paused ? 'Pause recitation' : 'Play recitation'}
            aria-label={nowPlaying === a.number && !paused ? 'Pause recitation' : 'Play recitation'}
            onClick={() => playAyah(a)}
          ><Icon name={nowPlaying === a.number && !paused ? 'pause' : 'play'} size={15} /></button>
          <button
            type="button"
            title="Open this ayah on its own"
            aria-label="Open this ayah on its own"
            onClick={() => setParams({ ayah: String(a.number) }, { replace: true })}
          ><Icon name="external" size={15} /></button>
          <button
            type="button"
            title="Copy ayah + translation"
            aria-label="Copy ayah + translation"
            onClick={() => copy(`${a.text_uthmani}\n\n${a.translations?.[0]?.text ?? ''}\n\nQuran ${number}:${displayAyahNumber(a.number)}`, `a${a.number}`)}
          ><Icon name={copied === `a${a.number}` ? 'check' : 'copy'} size={15} /></button>
        </div>
      </div>

      {prefs.layout !== 'translation-only' && (
        <div className="arabic" dir="rtl"
             style={{ fontSize: arabicSize, textAlign: prefs.style === 'mushaf' ? 'center' : undefined }}>
          {a.text_uthmani}
        </div>
      )}
      {prefs.layout === 'arabic-translit' && translitByNumber.get(a.number) && (
        <div className="translation quran-translit" dir="ltr">{translitByNumber.get(a.number)}</div>
      )}

      {prefs.layout === 'arabic' ? null : a.translations?.map((t: any) => (
        <div className="translation" key={t.edition}>
          <span className="edition">{t.name}</span>
          {t.text}
        </div>
      ))}
      {prefs.layout !== 'arabic' && prefs.layout !== 'arabic-translit' && !a.translations?.length && (
        <div className="translation muted">
          <span className="edition">Translation</span>
          No translation available
        </div>
      )}

      {tafsirOn && a.tafsirs?.map((t: any) => (
        <div className="quran-tafsir" key={t.edition}>
          <span className="quran-tafsir-label">
            <Icon name="scroll" size={12} /> {t.name}
          </span>
          <p className="arabic small" dir="rtl">{t.text}</p>
        </div>
      ))}

    </article>
  )

  /* ----- renderAyahDual – spread: Arabic beside translation (or transliteration) ----- */
  const renderAyahDual = (a: any) => (
    <article
      key={a.number}
      id={`ayah-${a.number}`}
      data-ayah={a.number}
      className={`quran-ayah quran-dual-row${nowPlaying === a.number ? ' is-playing' : ''}`}
      onMouseEnter={() => rememberPosition(number, a.number)}
      {...ayahPressProps(a)}
    >
      <div className="quran-dual-ar">
        <div className="quran-ayah-top">
          <span className="quran-ayah-num">
            <b>{displayAyahNumber(a.number)}</b>
            {a.sajda && <span className="islam-chip gold">Sajda</span>}
          </span>
          <div className="quran-ayah-actions">
            <button
              type="button"
              title={nowPlaying === a.number && !paused ? 'Pause recitation' : 'Play recitation'}
              aria-label={nowPlaying === a.number && !paused ? 'Pause recitation' : 'Play recitation'}
              onClick={() => playAyah(a)}
            ><Icon name={nowPlaying === a.number && !paused ? 'pause' : 'play'} size={15} /></button>
          </div>
        </div>
        {prefs.layout !== 'translation-only' && (
          <div className="arabic" dir="rtl" style={{ fontSize: arabicSize }}>{a.text_uthmani}</div>
        )}
      </div>
      <div className="quran-dual-tr">
        {prefs.layout === 'arabic' ? (
          <div className="arabic" dir="rtl" style={{ fontSize: arabicSize }}>{a.text_uthmani}</div>
        ) : prefs.layout === 'arabic-translit' ? (
          <div className="translation" dir="ltr">
            <span className="edition">Transliteration</span>
            {translitByNumber.get(a.number) || 'Loading transliteration…'}
          </div>
        ) : (
          a.translations?.map((t: any) => (
            <div className="translation" key={t.edition}>
              <span className="edition">{t.name}</span>
              {t.text}
            </div>
          ))
        )}
      </div>
    </article>
  )

  const togglePlayStandalone = useCallback(() => {
    if (nowPlaying != null) { setPaused((p) => !p); setConsoleOpen(true); return }
    const from = resumePos && resumePos.surah === number
      ? Math.max(firstCanonicalAyah, resumePos.ayah)
      : Math.max(firstCanonicalAyah, playback.fromAyah || firstCanonicalAyah)
    startRangePlayback(from, playback.toAyah || lastCanonicalAyah || ayahList.length || firstCanonicalAyah)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowPlaying, resumePos, number, playback.fromAyah, playback.toAyah, ayahList.length, firstCanonicalAyah, lastCanonicalAyah])

  const surahPicker = surahPickerOpen ? createPortal(
    <div className="quran-picker-overlay" role="presentation"
         onClick={(e) => { if (e.target === e.currentTarget) closeSurahPicker() }}>
      <div className="quran-picker" role="dialog" aria-modal="true" aria-label="Choose a surah"
           style={surahPickerDrag.dragStyle}>
        <div className="quran-picker-grab" {...surahPickerDrag.dragProps} aria-hidden="true"><span /></div>
        <button type="button" className="quran-picker-close" onClick={closeSurahPicker} aria-label="Close surah picker">
          <Icon name="close" size={16} />
        </button>
        <div className="quran-picker-head">
          <div className="quran-picker-head-txt">
            <span className="quran-picker-ico"><Icon name="book-open" size={18} /></span>
            <div>
              <span className="quran-picker-eyebrow">Al-Qur'an · 114 surahs</span>
              <h3>Choose a surah</h3>
            </div>
          </div>
        </div>
        <div className="quran-picker-search">
          <Icon name="search" size={15} />
          <input ref={surahPickerInputRef} type="search" value={surahQuery}
                 onChange={(e) => { setSurahQuery(e.target.value); setSurahCursor(0) }}
                 placeholder="Search by name, translation or number…"
                 aria-label="Search surahs" autoComplete="off" spellCheck={false} />
          {surahQuery && (
            <button type="button" className="quran-picker-clear"
                    onClick={() => { setSurahQuery(''); setSurahCursor(0); surahPickerInputRef.current?.focus() }}
                    aria-label="Clear search">
              <Icon name="close" size={13} />
            </button>
          )}
        </div>
        <div className="quran-picker-list" ref={surahPickerListRef} role="listbox" aria-label="Surahs">
          {surahs.loading && !surahList.length ? (
            <div className="quran-picker-empty">Loading surahs…</div>
          ) : filteredSurahs.length === 0 ? (
            <div className="quran-picker-empty">
              <Icon name="search" size={18} />
              <span>No surah matches “{surahQuery}”.</span>
            </div>
          ) : filteredSurahs.map((s, idx) => (
            <button key={s.number} type="button" role="option"
                    aria-selected={s.number === number}
                    className={`quran-picker-opt${s.number === number ? ' is-active' : ''}${idx === surahCursor ? ' is-cursor' : ''}`}
                    onMouseEnter={() => setSurahCursor(idx)}
                    onClick={() => goToSurah(s.number)}>
              <span className="quran-picker-num">{s.number}</span>
              <span className="quran-picker-txt">
                <strong>{s.name_translit || s.name_en}</strong>
                <small>{s.name_en} · {s.verses_count} ayahs · {s.revelation_place}</small>
              </span>
              {s.name_ar && <span className="quran-picker-ar" dir="rtl">{s.name_ar}</span>}
              <span className="quran-picker-check" aria-hidden="true"><Icon name="check" size={13} /></span>
            </button>
          ))}
        </div>
        <div className="quran-picker-foot">
          <span>Showing {filteredSurahs.length} of {surahList.length || 114}</span>
          <button type="button" className="quran-picker-all"
                  onClick={() => { setSurahPickerOpen(false); navigate('/islam/quran') }}>
            All surahs <Icon name="arrow-right" size={13} />
          </button>
        </div>
      </div>
    </div>, document.body) : null

  const reciterSheet = reciterSheetOpen ? createPortal(
    <div className="quran-picker-overlay quran-reciter-overlay" role="presentation"
         onClick={(e) => { if (e.target === e.currentTarget) closeReciterSheet() }}>
      <div className="quran-picker quran-reciter-picker" role="dialog" aria-modal="true" aria-label="Choose a reciter"
           style={reciterSheetDrag.dragStyle}>
        <div className="quran-picker-grab" {...reciterSheetDrag.dragProps} aria-hidden="true"><span /></div>
        <button type="button" className="quran-picker-close" onClick={closeReciterSheet} aria-label="Close reciter picker">
          <Icon name="close" size={16} />
        </button>
        <div className="quran-picker-head">
          <div className="quran-picker-head-txt">
            <span className="quran-picker-ico"><Icon name="volume" size={18} /></span>
            <div>
              <span className="quran-picker-eyebrow">Recitation</span>
              <h3>Choose a reciter</h3>
            </div>
          </div>
        </div>
        <div className="quran-picker-search">
          <Icon name="search" size={15} />
          <input type="search" value={reciterQuery}
                 onChange={(e) => setReciterQuery(e.target.value)}
                 placeholder="Search reciters…"
                 aria-label="Search reciters" autoComplete="off" spellCheck={false} />
          {reciterQuery && (
            <button type="button" className="quran-picker-clear" onClick={() => setReciterQuery('')} aria-label="Clear search">
              <Icon name="close" size={13} />
            </button>
          )}
        </div>
        <div className="quran-picker-list" role="listbox" aria-label="Reciters">
          {filteredReciters.length === 0 ? (
            <div className="quran-picker-empty">
              <Icon name="search" size={18} />
              <span>No reciter matches “{reciterQuery}”.</span>
            </div>
          ) : filteredReciters.map((r: any) => (
            <button key={r.id} type="button" role="option"
                    aria-selected={r.id === reciter}
                    className={`quran-picker-opt quran-reciter-opt${r.id === reciter ? ' is-active' : ''}`}
                    onClick={() => { setReciter(r.id); closeReciterSheet() }}>
              <span className="quran-picker-num"><Icon name="volume" size={15} /></span>
              <span className="quran-picker-txt">
                <strong>{r.name}</strong>
                <small>{r.id === reciter ? 'Currently selected' : (r.style || 'Reciter')}</small>
              </span>
              <span className="quran-picker-check" aria-hidden="true"><Icon name="check" size={13} /></span>
            </button>
          ))}
        </div>
        <div className="quran-picker-foot">
          <span>{filteredReciters.length} reciter{filteredReciters.length === 1 ? '' : 's'}</span>
          <button type="button" className="quran-picker-all" onClick={closeReciterSheet}>Done</button>
        </div>
      </div>
    </div>, document.body) : null

  const playbackPanel = (
            <section className="quran-playback-panel" aria-label="Playback settings">
              <div className="quran-playback-head">
                <strong>Playback settings</strong>
                <button type="button" className="islam-chip" onClick={() => setShowPlayback(false)}>Close</button>
              </div>
              <div className="quran-playback-grid">
                <label>Starting verse
                  <select className="islam-select" value={rangeFromDefault}
                          onChange={(e) => setPlayback((p) => ({ ...p, fromAyah: Number(e.target.value) }))}
                          aria-label="Starting verse">
                    {Array.from({ length: Math.max(0, lastCanonicalAyah - firstCanonicalAyah + 1) }, (_, i) => firstCanonicalAyah + i).map((n) => (
                      <option key={n} value={n}>Ayah {displayAyahNumber(n)}</option>
                    ))}
                  </select>
                </label>
                <label>Ending verse
                  <select className="islam-select" value={rangeToDefault}
                          onChange={(e) => setPlayback((p) => ({ ...p, toAyah: Number(e.target.value) }))}
                          aria-label="Ending verse">
                    {Array.from({ length: Math.max(0, lastCanonicalAyah - firstCanonicalAyah + 1) }, (_, i) => firstCanonicalAyah + i).map((n) => (
                      <option key={n} value={n}>Ayah {displayAyahNumber(n)}</option>
                    ))}
                  </select>
                </label>
                <label>Pause between verses
                  <select className="islam-select" value={playback.pauseMs} aria-label="Pause between verses"
                          onChange={(e) => setPlayback((p) => ({ ...p, pauseMs: Number(e.target.value) }))}>
                    {([[0, 'No pause'], [500, '0.5 seconds'], [1000, '1 second'], [2000, '2 seconds'], [3000, '3 seconds']] as const).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label>Play speed
                  <select className="islam-select" value={playback.speed} aria-label="Play speed"
                          onChange={(e) => setPlayback((p) => ({ ...p, speed: Number(e.target.value) }))}>
                    {([[0.5, '0.5×'], [0.75, '0.75×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×'], [2, '2×'], [2.5, '2.5×'], [3, '3×']] as const).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label>Play each verse
                  <select className="islam-select" value={playback.repeatAyah} aria-label="Play each verse"
                          onChange={(e) => setPlayback((p) => ({ ...p, repeatAyah: Number(e.target.value) }))}>
                    {([[1, 'Once'], [2, 'Twice'], [3, '3 times'], [0, 'Loop']] as const).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label>Play the range
                  <select className="islam-select" value={playback.repeatRange} aria-label="Play the range"
                          onChange={(e) => setPlayback((p) => ({ ...p, repeatRange: Number(e.target.value) }))}>
                    {([[1, 'Once'], [2, 'Twice'], [3, '3 times'], [0, 'Loop']] as const).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
              </div>
              <div className="quran-playback-actions">
                <button type="button" className="islam-btn primary" disabled={!ayahList.length}
                        onClick={() => startRangePlayback(rangeFromDefault, rangeToDefault)}>
                  <Icon name="play" size={15} /> Play Audio
                </button>
                <button type="button" className="islam-btn ghost" onClick={stopPlayback}>Stop</button>
                <span className="quran-tool-note">Downloaded ayahs play offline too — no restart after network drops.</span>
              </div>
            </section>
  )

  /* ----- Learn modal (portaled, with ayah range + daily pace) ----- */
  const learnDayDefaults = { beginner: 14, intermediate: 7, experienced: 3 } as const
  const learnVisibleCount = Math.max(1, totalAyahs || ayahList.length || 1)
  const learnLo = Math.max(1, Math.min(learnFrom, learnVisibleCount))
  const learnHi = Math.max(learnLo, Math.min(learnTo || learnVisibleCount, learnVisibleCount))
  const learnRangeCount = learnHi - learnLo + 1
  const learnPlanDays = Math.max(1, Math.min(60, learnDays || learnDayDefaults[learnPace]))
  const learnChunk = Math.ceil(learnRangeCount / learnPlanDays)
  const learnFinish = (() => {
    const d = new Date()
    d.setHours(12, 0, 0, 0)
    d.setDate(d.getDate() + learnPlanDays)
    try {
      return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    } catch { return d.toDateString() }
  })()
  const learnFirstAyah = ayahList[0] ?? detail.data?.ayahs?.[0]
  const learnModal = showLearn ? createPortal(
    <div className="quran-picker-overlay quran-learn-overlay" role="presentation"
         onClick={(e) => { if (e.target === e.currentTarget) setShowLearn(false) }}>
      <div className="quran-picker quran-learn-modal" role="dialog" aria-modal="true"
           aria-label={`Learn Surah ${number}`}>
        <button type="button" className="quran-picker-close quran-learn-close" onClick={() => setShowLearn(false)}
                aria-label="Close Learn">
          <Icon name="close" size={16} />
        </button>
        <div className="quran-picker-head">
          <div className="quran-picker-head-txt">
            <span className="quran-picker-ico"><Icon name="graduation" size={18} /></span>
            <div>
              <span className="quran-picker-eyebrow">Hifz plan · Surah {number}</span>
              <h3>Learn {detail.data?.name_translit || detail.data?.name_en || `Surah ${number}`}</h3>
            </div>
          </div>
        </div>
        <div className="quran-learn-body">
          {detail.data && (
            <div className="quran-learn-overview">
              <div className="quran-learn-chips">
                <span className="islam-chip">{learnVisibleCount} ayahs</span>
                <span className="islam-chip">{detail.data.revelation_place}</span>
                <span className="islam-chip">Juz {learnFirstAyah?.juz ?? '–'}–{ayahList[ayahList.length - 1]?.juz ?? '–'}</span>
              </div>
              {learnFirstAyah?.translations?.[0]?.text && (
                <p className="quran-learn-first">
                  Opens with: “{learnFirstAyah.translations[0].text}”
                </p>
              )}
              <div className="quran-learn-warmup" dir="rtl" aria-label="Warm-up words from the first ayah">
                {(learnFirstAyah?.text_uthmani || '').split(/\s+/).filter(Boolean).map((w: string, i: number) => (
                  <span key={i} className="quran-warm-word">{w}</span>
                ))}
              </div>
              <p className="quran-tool-note">Warm up your tongue: read each word aloud slowly, then listen and repeat with the reciter.</p>
            </div>
          )}
          {activePlan ? (
            <div className="quran-learn-active">
              <p>
                <strong>{activePlan.surah_name}</strong> · {activePlan.pace} pace ·{' '}
                {activePlan.completed_ayahs}/{activePlan.total_verses} ayahs ({activePlan.pct}%)
                {activePlan.next_ayah ? ` · next ayah ${displayAyahNumber(activePlan.next_ayah)}` : ' · complete — Masha Allah!'}
              </p>
              <div className="quran-playback-actions">
                <Link to={`/islam/memorize/${number}`} className="islam-btn primary" onClick={() => setShowLearn(false)}>
                  <Icon name="graduation" size={15} /> Continue today's chunk
                </Link>
              </div>
            </div>
          ) : null}
          {user ? (
            <>
              <div className="quran-learn-grid">
                <label>From ayah
                  <select className="islam-select quran-learn-select" value={learnLo}
                          onChange={(e) => {
                            const v = Number(e.target.value)
                            setLearnFrom(v)
                            if (v > learnHi) setLearnTo(v)
                          }} aria-label="Range start ayah">
                    {Array.from({ length: learnVisibleCount }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>Ayah {n}</option>
                    ))}
                  </select>
                </label>
                <label>To ayah
                  <select className="islam-select quran-learn-select" value={learnHi}
                          onChange={(e) => setLearnTo(Number(e.target.value))} aria-label="Range end ayah">
                    {Array.from({ length: learnVisibleCount - learnLo + 1 }, (_, i) => learnLo + i).map((n) => (
                      <option key={n} value={n}>Ayah {n}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="quran-learn-pace">
                <span>Your pace</span>
                <div className="quran-seg">
                  {([['beginner', 'Beginner · slow'], ['intermediate', 'Intermediate'], ['experienced', 'Experienced · fast']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={learnPace === v}
                            className={learnPace === v ? 'active' : ''}
                            onClick={() => { setLearnPace(v); setLearnDays(0) }}>{l}</button>
                  ))}
                </div>
              </div>
              <div className="quran-learn-grid">
                <label>Days to finish
                  <input type="number" min={1} max={60} className="quran-learn-field"
                         value={learnDays || ''}
                         placeholder={String(learnDayDefaults[learnPace])}
                         onChange={(e) => setLearnDays(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                         aria-label="Days to finish" />
                </label>
                <label>Daily reminder (optional)
                  <input type="time" className="quran-learn-field"
                         value={learnRemind} onChange={(e) => setLearnRemind(e.target.value)}
                         aria-label="Daily reminder time" />
                </label>
              </div>
              <div className="quran-learn-plan">
                <div>
                  <strong>Ayah {learnLo}–{learnHi}</strong>
                  <span>{learnRangeCount} verse{learnRangeCount === 1 ? '' : 's'} · {learnPlanDays} day{learnPlanDays === 1 ? '' : 's'}</span>
                </div>
                <div>
                  <strong>{learnChunk} verse{learnChunk === 1 ? '' : 's'} a day</strong>
                  <span>Finish around {learnFinish}</span>
                </div>
              </div>
              <p className="quran-tool-note">Small steps, kept daily — the plan splits this range into daily chunks and tracks each verse.</p>
            </>
          ) : (
            <p className="quran-tool-note">
              <Link to="/login" onClick={() => setShowLearn(false)}>Sign in</Link> to save your plan, earn XP and get daily reminders.
            </p>
          )}
          <div className="quran-learn-actions">
            {user ? (
              <button type="button" className="islam-btn primary" disabled={!detail.data}
                      onClick={async () => {
                        const canonicalStart = hiddenBismillah ? learnLo + 1 : learnLo
                        const canonicalEnd = hiddenBismillah ? learnHi + 1 : learnHi
                        const created = await apiIslam.createMemorizationPlan({
                          surah: number, pace: learnPace,
                          start_ayah: canonicalStart,
                          end_ayah: canonicalEnd,
                          ...(learnDays > 0 ? { days: learnDays } : {}),
                          ...(learnRemind ? { remind_time: learnRemind } : {}),
                        }).catch(() => null)
                        if (created) {
                          // The Learn modal just changed the plan list; drop the
                          // cached copy so the Memorize page fetches the new plan.
                          invalidateCache(['islam:memorize-plans'])
                          setShowLearn(false)
                          navigate(`/islam/memorize/${number}`)
                        }
                      }}>
                <Icon name="graduation" size={15} /> Start plan
              </button>
            ) : (
              <Link to="/login" className="islam-btn primary" onClick={() => setShowLearn(false)}>Sign in to save</Link>
            )}
            <button type="button" className="islam-btn ghost" onClick={() => setShowLearn(false)}>Cancel</button>
            <span className="quran-tool-note">Excos with permission can see your progress and encourage you.</span>
          </div>
        </div>
      </div>
    </div>, document.body) : null

  /* ----- UI ----- */
  return (
    <div className={`quran-layout islam-fade${prefs.style === 'book' ? ` quran-layout-bookfull ${effectiveSpread ? 'book-double' : 'book-single'}` : ''}${immersiveActive ? ' is-immersive' : ''}`}>
      <main ref={readerMainRef} className={`${viewClassMap[prefs.viewMode]} qstyle-${prefs.style}`} aria-label="Quran text"
            onPointerDownCapture={() => { if (immersiveActive) bumpChrome() }}>
        <header className="quran-header">
          <div className="quran-topline">
            <Link to="/islam/quran" className="islam-btn ghost quran-back">
              <Icon name="arrow-left" size={14} /> Back to Quran
            </Link>
            <button type="button" className="quran-surah-trigger" onClick={openSurahPicker} aria-haspopup="dialog">
              <span className="quran-surah-trigger-ico"><Icon name="book-open" size={16} /></span>
              <span className="quran-surah-trigger-txt">
                <small>Surah {number} of {surahList.length || 114}</small>
                <strong>{detail.data?.name_translit || `Surah ${number}`}</strong>
              </span>
              <span className="quran-surah-trigger-chev" aria-hidden="true"><Icon name="chevron-down" size={15} /></span>
            </button>
          </div>
          <div className="quran-header-top">
            <h2>{detail.data?.name_en || `Surah ${number}`}</h2>
            <div className="quran-header-meta">
              <span className="islam-chip">{detail.data ? `${totalAyahs} ayahs` : 'Loading ayahs…'}</span>
              <span className="islam-chip">{detail.data?.revelation_place || '…'}</span>
              <span className="quran-translation-pick">
                <select
                  className="islam-select"
                  style={{ height: 36, width: '100%', maxWidth: 280 }}
                  value={translation}
                  onChange={(e) => setTranslation(e.target.value)}
                  aria-label="Choose a translation"
                >
                  {(editions.data?.results ?? [])
                    .filter((e) => e.kind === 'translation')
                    .map((e) => (
                      <option key={e.slug} value={e.slug}>
                        {LANGUAGE_LABEL[e.language] || e.language.toUpperCase()} — {e.name}
                      </option>
                    ))}
                </select>
              </span>
              <button
                type="button"
                className={`islam-chip${tafsirOn ? ' accent' : ''}`}
                style={{ cursor: 'pointer', border: '1px solid var(--is-border)', background: tafsirOn ? undefined : 'var(--is-surface-2)' }}
                aria-pressed={tafsirOn}
                onClick={() => setTafsirOn((v) => !v)}
              >
                <Icon name="scroll" size={13} /> Tafsir al-Muyassar
              </button>
            </div>

            <div className="quran-toolbar">
              <label className="quran-tool">
                <span>Reciter</span>
                <select
                  className="islam-select"
                  value={reciter}
                  onChange={(e) => setReciter(e.target.value)}
                  aria-label="Choose a reciter"
                >
                  {(reciterList).map((r: any) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>

              <label className="quran-tool">
                <span>Show</span>
                <select
                  className="islam-select"
                  value={prefs.layout}
                  onChange={(e) => {
                    const v = e.target.value as typeof prefs.layout
                    setLayout(v)
                    if (v !== 'arabic' && prefs.style === 'book') setStyle('web')
                  }}
                  aria-label="Content to show"
                >
                  {([['arabic', 'Arabic'], ['arabic-translation', 'Arabic + Translation'], ['arabic-translit', 'Arabic + Transliteration'], ['translation-only', 'Translation only']] as const).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </label>

              <label className="quran-tool">
                <span>Style</span>
                <select
                  className="islam-select"
                  value={prefs.style}
                  onChange={(e) => setStyle(e.target.value as typeof prefs.style)}
                  aria-label="Reading style"
                >
                  {([['web', 'Web'], ['mushaf', 'Mushaf page'], ['book', 'Book'], ['color', 'Colour'], ['bw', 'Black & white']] as const).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </label>

              {prefs.style === 'book' && (
                <label className="quran-tool quran-tool-book">
                  <span>Book design</span>
                  <select
                    className="islam-select"
                    value={prefs.bookTheme}
                    onChange={(e) => setBookTheme(e.target.value as typeof prefs.bookTheme)}
                    aria-label="Mushaf page design"
                  >
                    {([['madani', 'Madani'], ['azraq', 'Blue'], ['emerald', 'Emerald'], ['mono', 'Mono']] as const).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="quran-tool">
                <span>View</span>
                <select
                  className="islam-select"
                  value={prefs.viewMode}
                  onChange={(e) => toggleView(e.target.value as typeof prefs.viewMode)}
                  aria-label="Page view"
                >
                  {([['page', 'Page'], ['dual', 'Spread'], ['modern', 'Modern']] as const).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </label>

              <div className="quran-tool">
                <span>Text size <b className="quran-fontval">{fontPx}px</b></span>
                <div className="quran-fontrow">
                  <button type="button" onClick={() => setFontPx(Math.max(20, fontPx - 2))} aria-label="Smaller Arabic text">A−</button>
                  <input type="range" min={20} max={48} value={fontPx}
                         onChange={(e) => setFontPx(Number(e.target.value))}
                         aria-label="Arabic text size" />
                  <button type="button" onClick={() => setFontPx(Math.min(48, fontPx + 2))} aria-label="Larger Arabic text">A+</button>
                </div>
              </div>

              <div className="quran-tool quran-tool-actions">
                <span>Listen</span>
                <div className="quran-seg">
                  <button type="button" disabled={!ayahList.length}
                          onClick={() => startRangePlayback(rangeFromDefault, rangeToDefault)}>
                    <Icon name="play" size={13} /> Play surah
                  </button>
                  <button type="button" disabled={download.busy || !ayahList.length} onClick={downloadSurah}>
                    <Icon name="download" size={13} />{' '}
                    {download.busy
                      ? `Saving offline ${download.done}/${download.total}…`
                      : downloadedCount > 0
                        ? `Offline: ${downloadedCount}/${totalAyahs || ayahList.length} ayahs`
                        : 'Save for offline'}
                  </button>
                  <button type="button" onClick={toggleImmersive}>
                    <Icon name="expand" size={13} /> Immerse
                  </button>
                  <button type="button" aria-expanded={showPlayback} onClick={() => setShowPlayback((v) => !v)}>
                    <Icon name="play" size={13} /> Playback settings
                  </button>
                  <button type="button" aria-expanded={showLearn} onClick={openLearnModal}>
                    <Icon name="graduation" size={13} /> Learn
                  </button>
                </div>
                {downloadedCount > 0 && (
                  <span className="quran-tool-note">
                    {downloadedCount} ayah{downloadedCount === 1 ? '' : 's'} saved on this device
                    {download.failed ? ` · ${download.failed} failed — tap again to retry` : ''}
                  </span>
                )}
                {audioError && <span className="quran-tool-note error" role="alert">{audioError}</span>}
                {(() => {
                  const rp = resumePos && resumePos.surah === number ? resumePos : null
                  const dp = dbPosition && dbPosition.surah === number ? dbPosition : null
                  const resume = rp ?? dp
                  if (!resume || nowPlaying === resume.ayah) return null
                  return (
                    <button type="button" className="islam-chip"
                            onClick={() => startRangePlayback(resume.ayah, rangeToDefault)}>
                      Resume listening from ayah {displayAyahNumber(resume.ayah)}
                    </button>
                  )
                })()}
              </div>
            </div>
            </div>
          </header>

          {showPlayback && playbackPanel}
          <div className="quran-main">
            {detail.loading && (
              <>
                <div className="skeleton" style={{ height: 130, marginBottom: 16 }} />
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: 150, marginBottom: 14 }} />
                ))}
              </>
            )}

            {detail.error && (
              <div className="islam-empty">
                <strong>The surah could not load</strong>
                <p>{detail.error}. Check your connection and try again.</p>
              </div>
            )}

            {detail.data && !Array.isArray(detail.data.ayahs) && (
              <div className="islam-empty">
                <strong>Surah not available yet</strong>
                <p>This surah has not been loaded into the library. Try another surah from the picker.</p>
              </div>
            )}

            {detail.data && Array.isArray(detail.data.ayahs) && (
              <>
                <div className={`quran-surah-head${prefs.viewMode === 'page' ? ' quran-cover' : ''}`}>
                  {number !== 9 && (
                    <div className="arabic quran-bismillah" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
                    <div>
                      <span className="islam-eyebrow" style={{ color: '#d8c48c' }}>
                        Surah {detail.data.number}
                      </span>
                      <h2>{detail.data.name_en}</h2>
                      <div className="quran-surah-meta">
                        <span className="islam-chip">{totalAyahs} ayahs</span>
                        <span className="islam-chip">{detail.data.revelation_place}</span>
                        <span className="islam-chip">Translation: {(editions.data?.results ?? []).find((e) => e.slug === translation)?.name || 'Saheeh International'}</span>
                      </div>
                    </div>
                    <div className="arabic-title">{detail.data.name_ar}</div>
                  </div>
                </div>

                <div key={`${number}-${prefs.viewMode}-${prefs.style}-${prefs.layout}`} className="quran-slide-in">
                  {prefs.style === 'book'
                    ? renderBook()
                    : prefs.viewMode === 'dual'
                      ? ayahList.map((a: any) => renderAyahDual(a))
                      : ayahList.map((a: any, i: number) => renderAyahSingle(a, i))}
                </div>
                {detail.data.partial && ayahList.length < totalAyahs && (
                  <div className="islam-loading-pill" role="status" aria-live="polite" style={{ marginTop: 18 }}>
                    <span className="islam-loading-spinner" aria-hidden="true" />
                    Loading more ayahs… {ayahList.length} of {totalAyahs}
                  </div>
                )}
              </>
            )}
          </div>
        {detail.loading && showSlowLoading && (
          <div className="islam-loading-pill" role="status" aria-live="polite">
            <span className="islam-loading-spinner" aria-hidden="true" />
            Loading {detail.data?.name_en ? `Surah ${detail.data.name_en}` : `Surah ${number}`}… please wait
          </div>
        )}
        <audio
          ref={audioARef}
          preload="none"
          onEnded={(e) => { if (e.currentTarget === activeElRef.current) onAudioEnded() }}
          onError={(e) => { if (e.currentTarget === activeElRef.current) onAudioError() }}
          onTimeUpdate={(e) => {
            if (e.currentTarget === activeElRef.current) {
              setAudioTime(e.currentTarget.currentTime || 0)
              setAudioDuration(e.currentTarget.duration || 0)
              rememberAudioTime(e.currentTarget)
              maybeHandoff(e.currentTarget)
            }
          }}
          onLoadedMetadata={(e) => {
            if (e.currentTarget !== activeElRef.current) return
            setAudioDuration(e.currentTarget.duration || 0)
            if (nowPlaying != null) rememberDuration(nowPlaying, e.currentTarget.duration)
          }}
        />
        <audio
          ref={audioBRef}
          preload="none"
          onEnded={(e) => { if (e.currentTarget === activeElRef.current) onAudioEnded() }}
          onError={(e) => { if (e.currentTarget === activeElRef.current) onAudioError() }}
          onTimeUpdate={(e) => {
            if (e.currentTarget === activeElRef.current) {
              setAudioTime(e.currentTarget.currentTime || 0)
              setAudioDuration(e.currentTarget.duration || 0)
              rememberAudioTime(e.currentTarget)
              maybeHandoff(e.currentTarget)
            }
          }}
          onLoadedMetadata={(e) => {
            if (e.currentTarget !== activeElRef.current) return
            setAudioDuration(e.currentTarget.duration || 0)
            if (nowPlaying != null) rememberDuration(nowPlaying, e.currentTarget.duration)
          }}
        />
        {sheetAyah != null && createPortal((
          <div className="quran-sheet-scrim" onClick={() => setSheetAyah(null)}>
            <div className="quran-sheet" role="dialog" aria-label={`Ayah ${displayAyahNumber(sheetAyah)} options`}
                 onClick={(e) => e.stopPropagation()} style={ayahSheetDrag.dragStyle}>
              <div className="qsheet-grab" {...ayahSheetDrag.dragProps} aria-hidden="true"><span /></div>
              <button type="button" className="quran-sheet-close" onClick={() => setSheetAyah(null)}
                      aria-label="Close ayah options">
                <Icon name="close" size={16} />
              </button>
              <div className="quran-sheet-head">
                <strong>Surah {number} · Ayah {displayAyahNumber(sheetAyah)}</strong>
              </div>
              <div className="quran-sheet-row">
                <button type="button" className="islam-btn primary"
                        onClick={() => { startRangePlayback(sheetAyah, rangeToDefault); setSheetAyah(null) }}>
                  <Icon name="play" size={14} /> Play from here
                </button>
                <button type="button" className="islam-btn ghost"
                        onClick={() => { startRangePlayback(sheetAyah, Math.min(lastCanonicalAyah, sheetAyah + 4)); setSheetAyah(null) }}>
                  Next 5 verses
                </button>
                <button type="button" className="islam-btn ghost"
                        onClick={() => { startRangePlayback(sheetAyah, Math.min(lastCanonicalAyah, sheetAyah + 9)); setSheetAyah(null) }}>
                  Next 10 verses
                </button>
              </div>
              <div className="quran-sheet-row">
                <span>Repeat this ayah</span>
                <div className="quran-seg">
                  {([[1, '1 time'], [2, '2 times'], [3, '3 times'], [0, 'Loop']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={playback.repeatAyah === v}
                            className={playback.repeatAyah === v ? 'active' : ''}
                            onClick={() => setPlayback((p) => ({ ...p, repeatAyah: v }))}>{l}</button>
                  ))}
                </div>
              </div>
              <div className="quran-sheet-row">
                <span className="quran-sheet-label">Speed <b>{speedLabel}</b></span>
                <input type="range" className="quran-sheet-range" min={0.5} max={3} step={0.05}
                       value={playback.speed}
                       onChange={(e) => setPlayback((p) => ({ ...p, speed: Number(e.target.value) }))}
                       aria-label="Playback speed" />
                <div className="quran-sheet-scale" aria-hidden="true">
                  <span>0.5×</span><span>1×</span><span>2×</span><span>3×</span>
                </div>
              </div>
              <div className="quran-sheet-row">
                <span className="quran-sheet-label">
                  Pause after verse <b>{playback.pauseMs > 0 ? `${Number((playback.pauseMs / 1000).toFixed(2))}s` : 'Off'}</b>
                </span>
                <input type="range" className="quran-sheet-range" min={0} max={3000} step={250}
                       value={playback.pauseMs}
                       onChange={(e) => setPlayback((p) => ({ ...p, pauseMs: Number(e.target.value) }))}
                       aria-label="Pause after verse" />
                <div className="quran-sheet-scale" aria-hidden="true">
                  <span>Off</span><span>0.5s</span><span>1.5s</span><span>3s</span>
                </div>
              </div>
              <label className="quran-sheet-row">
                <span>Reciter</span>
                <select className="islam-select" value={reciter} onChange={(e) => setReciter(e.target.value)} aria-label="Reciter">
                  {(reciterList).map((r: any) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        ), document.body)}


        {createPortal((
        <>
          {consoleOpen && consoleView === 'more' && (
            <motion.div className="qc-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setConsoleView('player')} aria-hidden="true" />
          )}
          {consoleOpen && consoleView === 'player' && speedPopOpen && (
            <div className="quran-speed-scrim" onClick={() => setSpeedPopOpen(false)} aria-hidden="true" />
          )}
          <motion.div
            ref={consoleRef}
            layout
            transition={{ type: 'spring', stiffness: 420, damping: 38, mass: 0.9 }}
            style={dockBottom != null ? ({ '--qc-dock-bottom': `${dockBottom}px` } as CSSProperties) : undefined}
            className={`quran-console${consoleOpen ? ' is-open' : ''}${nowPlaying != null ? ' is-playing' : ''}${paused ? ' is-paused' : ''}${consoleView === 'more' ? ' is-more' : ''}${dockDragging ? ' is-dock-dragging' : ''}`}
            role="region" aria-label="Quran player">
            {!consoleOpen ? (
              <motion.div key="mini" className="qc-collapsed"
                          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 40 }}>
                <span className="qc-drag-grip qc-drag-grip-mini" {...dockGripProps} aria-hidden="true"><i /></span>
                <button type="button" className="qc-mini-title" onClick={() => openSurahPicker()}
                        aria-label="Open the surah list">
                  <strong>{detail.data?.name_translit || `Surah ${number}`}</strong>
                  <small>
                    Surah {number}
                    {nowPlaying != null ? ` · Ayah ${displayAyahNumber(nowPlaying)} of ${totalAyahs || ayahList.length}` : ' · ready to play'}
                  </small>
                </button>
                <button type="button" className="qc-collapsed-play" disabled={!ayahList.length}
                        onClick={() => {
                          if (nowPlaying == null) togglePlayStandalone()
                          else setPaused((p) => !p)
                          setConsoleView('player')
                          setConsoleOpen(true)
                        }}
                        aria-label={nowPlaying != null && !paused ? 'Pause recitation' : 'Play recitation'}>
                  <Icon name={nowPlaying != null && !paused ? 'pause' : 'play'} size={24} />
                </button>
                <button type="button" className="qc-expand" onClick={() => { setConsoleView('player'); setConsoleOpen(true) }}
                        aria-label="Open the player">
                  <Icon name="chevron-up" size={18} />
                </button>
                {nowPlaying != null && (
                  <span className="qc-mini-progress" aria-hidden="true"><i style={{ width: `${timelinePct}%` }} /></span>
                )}
              </motion.div>
            ) : (
              <motion.div key="panel" className="qc-panel" layout
                          initial={{ opacity: 0, y: 14, scale: .98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 14, scale: .98 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
                <div className="qc-drag-grip" {...dockGripProps} title="Drag to move the player" aria-hidden="true"><i /></div>
                <AnimatePresence mode="wait" initial={false}>
                  {consoleView === 'player' ? (
                    <motion.div key="player" className="qc-view"
                                initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -14 }} transition={{ duration: .18 }}>
                      <div className="qc-head">
                        <button type="button" className="qc-title" onClick={() => openSurahPicker()}
                                aria-label="Open the surah list">
                          <strong>{detail.data?.name_translit || `Surah ${number}`}</strong>
                          <small>
                            {nowPlaying != null ? `Ayah ${displayAyahNumber(nowPlaying)}${totalAyahs ? ` of ${totalAyahs}` : ''}` : 'Ready when you are'}
                          </small>
                        </button>
                        <button type="button" className="qc-reciter-pill" onClick={() => setReciterSheetOpen(true)}
                                aria-label={`Reciter: ${displayReciter}. Change reciter`} title="Change reciter">
                          <span className="qc-reciter-dot" aria-hidden="true" />
                          <span className="qc-reciter-name">{displayReciter}</span>
                          <Icon name="chevron-down" size={12} />
                        </button>
                        <button type="button" className="qc-circle qc-collapse" aria-label="Collapse player"
                                onClick={() => setConsoleOpen(false)}>
                          <Icon name="chevron-up" size={19} />
                        </button>
                      </div>

                      <div className="qc-progress">
                        <input type="range" min={firstCanonicalAyah} max={Math.max(firstCanonicalAyah, lastCanonicalAyah)} step={1}
                               value={nowPlaying ?? firstCanonicalAyah}
                               onChange={(e) => seekAyah(Number(e.target.value))}
                               aria-label="Seek to ayah" />
                        <i style={{ width: `${overallPct}%` }} aria-hidden="true" />
                      </div>
                      <div className="qc-times">
                        <span title="Elapsed in this range">{fmtTime(timelineElapsed)}</span>
                        <span>{nowPlaying != null ? `Ayah ${displayAyahNumber(nowPlaying)} / ${totalAyahs || ayahList.length}` : `${totalAyahs || ayahList.length} ayahs`}</span>
                        <span title="Total length of this range">{timelineTotalLabel}</span>
                      </div>

                      <div className="qc-controls" role="group" aria-label="Playback controls">
                        <button type="button" className="qc-ctl" onClick={() => stepAyah(-1)}
                                disabled={!hasPrev} aria-label="Previous ayah">
                          <Icon name="arrow-left" size={19} /><span>Prev</span>
                        </button>
                        <button type="button" className={`qc-ctl qc-ctl-speed${playback.speed !== 1 ? ' is-alt' : ''}${speedPopOpen ? ' is-open' : ''}`}
                                aria-expanded={speedPopOpen} aria-haspopup="dialog"
                                onClick={() => setSpeedPopOpen((v) => !v)}
                                aria-label={`Playback speed ${speedLabel}. Open speed popover`}>
                          <b>{speedLabel}</b><span>Speed</span>
                        </button>
                        <button type="button" className="qc-play" onClick={togglePlayStandalone}
                                disabled={!ayahList.length}
                                aria-label={nowPlaying != null && !paused ? 'Pause recitation' : 'Play recitation'}>
                          <Icon name={nowPlaying != null && !paused ? 'pause' : 'play'} size={28} />
                        </button>
                        <button type="button" className="qc-ctl qc-ctl-stop" onClick={stopPlayback}
                                disabled={nowPlaying == null} aria-label="Stop recitation">
                          <Icon name="stop" size={17} /><span>Stop</span>
                        </button>
                        <button type="button" className="qc-ctl" onClick={() => setConsoleView('more')}
                                aria-label="More player settings">
                          <Icon name="more" size={20} /><span>More</span>
                        </button>
                        <button type="button" className="qc-ctl" onClick={() => stepAyah(1)}
                                disabled={!hasNext} aria-label="Next ayah">
                          <Icon name="arrow-right" size={19} /><span>Next</span>
                        </button>
                      </div>

                      {audioError && <p className="qc-error" role="alert">{audioError}</p>}
                      {detail.data?.partial && (
                        <p className="qc-note">First {ayahList.length} ayahs shown — the rest is loading quietly…</p>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div key="more" className="qc-view qc-more"
                                initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 18 }} transition={{ duration: .18 }}>
                      <div className="qc-head">
                        <button type="button" className="qc-circle" aria-label="Back to the player"
                                onClick={() => setConsoleView('player')}>
                          <Icon name="arrow-left" size={18} />
                        </button>
                        <div className="qc-head-body">
                          <strong>Player settings</strong>
                          <span>{displayReciter} · {speedLabel}</span>
                        </div>
                        <button type="button" className="qc-circle qc-collapse" aria-label="Collapse player"
                                onClick={() => setConsoleOpen(false)}>
                          <Icon name="chevron-up" size={19} />
                        </button>
                      </div>

                      <div className="qc-more-scroll">
                        <section className="qc-section qc-speed-section">
                          <h4>Playback speed</h4>
                          <div className="qc-speed-value">{speedLabel}</div>
                          <input type="range" className="quran-speed-range qc-speed-slider" min={0.5} max={3} step={0.05}
                                 value={playback.speed}
                                 onChange={(e) => setPlayback((p) => ({ ...p, speed: Number(e.target.value) }))}
                                 aria-label="Playback speed" />
                          <div className="qc-speed-scale" aria-hidden="true">
                            <span>0.5×</span><span>1×</span><span>2×</span><span>3×</span>
                          </div>
                        </section>

                        <section className="qc-section">
                          <h4>Reciter &amp; translation</h4>
                          <select className="qc-select" value={reciter}
                                  onChange={(e) => setReciter(e.target.value)} aria-label="Choose a reciter">
                            {reciterList.map((r: any) => (
                              <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                          </select>
                          <select className="qc-select" value={translation}
                                  onChange={(e) => setTranslation(e.target.value)} aria-label="Choose a translation">
                            {(editions.data?.results ?? []).filter((ed: any) => ed.kind === 'translation').map((ed: any) => (
                              <option key={ed.slug} value={ed.slug}>
                                {LANGUAGE_LABEL[ed.language] || ed.language.toUpperCase()} — {ed.name}
                              </option>
                            ))}
                          </select>
                          <label className="quran-pop-check">
                            <input type="checkbox" checked={tafsirOn} onChange={(e) => setTafsirOn(e.target.checked)} />
                            Tafsir al-Muyassar
                          </label>
                        </section>

                        <section className="qc-section">
                          <h4>Display</h4>
                          <div className="qc-two-selects">
                            <label>Content
                              <select className="qc-select" value={prefs.layout}
                                      onChange={(e) => {
                                        const v = e.target.value as typeof prefs.layout
                                        setLayout(v)
                                        if (v !== 'arabic' && prefs.style === 'book') setStyle('web')
                                      }} aria-label="Content to show">
                                {([['arabic', 'Arabic'], ['arabic-translation', 'Arabic + translation'], ['arabic-translit', 'Arabic + transliteration'], ['translation-only', 'Translation only']] as const).map(([v, l]) => (
                                  <option key={v} value={v}>{l}</option>
                                ))}
                              </select>
                            </label>
                            <label>Style
                              <select className="qc-select" value={prefs.style}
                                      onChange={(e) => setStyle(e.target.value as typeof prefs.style)}
                                      aria-label="Reading style">
                                {([['web', 'Web'], ['mushaf', 'Mushaf'], ['book', 'Book'], ['color', 'Colour'], ['bw', 'Mono']] as const).map(([v, l]) => (
                                  <option key={v} value={v}>{l}</option>
                                ))}
                              </select>
                            </label>
                            <label>View
                              <select className="qc-select" value={prefs.viewMode}
                                      onChange={(e) => toggleView(e.target.value as typeof prefs.viewMode)}
                                      aria-label="Page view">
                                {([['page', 'Page'], ['dual', 'Spread'], ['modern', 'Modern']] as const).map(([v, l]) => (
                                  <option key={v} value={v}>{l}</option>
                                ))}
                              </select>
                            </label>
                            {prefs.style === 'book' && (
                              <label>Book design
                                <select className="qc-select" value={prefs.bookTheme}
                                        onChange={(e) => setBookTheme(e.target.value as typeof prefs.bookTheme)}
                                        aria-label="Book design">
                                  {([['madani', 'Madani'], ['azraq', 'Blue'], ['emerald', 'Emerald'], ['mono', 'Mono']] as const).map(([v, l]) => (
                                    <option key={v} value={v}>{l}</option>
                                  ))}
                                </select>
                              </label>
                            )}
                          </div>
                        </section>

                        <section className="qc-section">
                          <h4>Text size <b>{fontPx}px</b></h4>
                          <div className="quran-fontrow quran-mobile-fontrow">
                            <button type="button" onClick={() => setFontPx(Math.max(20, fontPx - 2))} aria-label="Smaller Arabic text">A−</button>
                            <input type="range" min={20} max={48} value={fontPx}
                                   onChange={(e) => setFontPx(Number(e.target.value))} aria-label="Arabic text size" />
                            <button type="button" onClick={() => setFontPx(Math.min(48, fontPx + 2))} aria-label="Larger Arabic text">A+</button>
                          </div>
                        </section>

                        <section className="qc-section">
                          <h4>Playback range</h4>
                          <div className="quran-pop-two">
                            <label>From
                              <select className="qc-select" value={rangeFromDefault}
                                      onChange={(e) => setPlayback((p) => ({ ...p, fromAyah: Number(e.target.value) }))}>
                                {ayahList.map((a: any) => <option key={a.number} value={a.number}>Ayah {displayAyahNumber(a.number)}</option>)}
                              </select>
                            </label>
                            <label>To
                              <select className="qc-select" value={rangeToDefault}
                                      onChange={(e) => setPlayback((p) => ({ ...p, toAyah: Number(e.target.value) }))}>
                                {ayahList.map((a: any) => <option key={a.number} value={a.number}>Ayah {displayAyahNumber(a.number)}</option>)}
                              </select>
                            </label>
                          </div>
                          <div className="qc-slider-row">
                            <div className="qc-slider-head">
                              <span>Pause between verses</span>
                              <b>{playback.pauseMs === 0 ? 'Straight (gapless)' : playback.pauseMs >= 1000 ? `${playback.pauseMs / 1000}s pause` : `${playback.pauseMs}ms pause`}</b>
                            </div>
                            <input type="range" className="quran-speed-range qc-plain-range" min={0} max={3000} step={500}
                                   value={playback.pauseMs}
                                   onChange={(e) => setPlayback((p) => ({ ...p, pauseMs: Number(e.target.value) }))}
                                   aria-label="Pause between verses" />
                            <div className="qc-speed-scale" aria-hidden="true">
                              <span>Straight</span><span>0.5s</span><span>1s</span><span>2s</span><span>3s</span>
                            </div>
                          </div>
                          <p className="quran-playback-hint">Straight means gapless: the next ayah is already buffered and starts before this one ends.</p>
                          <label className="qc-select-label" style={{ marginTop: 10 }}>Repeat each ayah
                            <select className="qc-select" value={playback.repeatAyah}
                                    onChange={(e) => setPlayback((p) => ({ ...p, repeatAyah: Number(e.target.value) }))}
                                    aria-label="Repeat each ayah">
                              {([[1, 'Play once'], [2, 'Repeat 2×'], [3, 'Repeat 3×'], [0, 'Loop continuously']] as const).map(([v, l]) => (
                                <option key={v} value={v}>{l}</option>
                              ))}
                            </select>
                          </label>
                          <button type="button" className="islam-btn primary qc-range-play"
                                  onClick={() => { startRangePlayback(rangeFromDefault, rangeToDefault); setConsoleView('player') }}>
                            <Icon name="play" size={15} /> Play this range
                          </button>
                        </section>

                        <div className="qc-more-actions">
                          <button type="button" className="islam-btn ghost" disabled={download.busy || !ayahList.length} onClick={downloadSurah}>
                            <Icon name="download" size={14} />{' '}
                            {download.busy ? `Saving offline ${download.done}/${download.total}…` : downloadedCount > 0 ? `Offline: ${downloadedCount}/${totalAyahs || ayahList.length} ayahs` : 'Save for offline'}
                          </button>
                          <button type="button" className="islam-btn ghost" onClick={toggleImmersive}>
                            <Icon name="expand" size={14} /> Immerse
                          </button>
                          <button type="button" className="islam-btn ghost" aria-expanded={showLearn} onClick={openLearnModal}>
                            <Icon name="graduation" size={14} /> Learn
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
            {consoleOpen && consoleView === 'player' && speedPopOpen && (
              <div className="quran-speed-pop" role="dialog" aria-label="Playback speed">
                <div className="qsp-head"><span>Speed</span><strong>{speedLabel}</strong></div>
                <input type="range" className="quran-speed-range qsp-slider" min={0.5} max={3} step={0.05}
                       value={playback.speed}
                       onChange={(e) => setPlayback((p) => ({ ...p, speed: Number(e.target.value) }))}
                       aria-label="Playback speed" />
                <div className="qsp-presets" role="group" aria-label="Speed presets">
                  {([0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3] as const).map((v) => (
                    <button key={v} type="button" aria-pressed={Math.abs(playback.speed - v) < 0.001}
                            className={Math.abs(playback.speed - v) < 0.001 ? 'active' : ''}
                            onClick={() => setPlayback((p) => ({ ...p, speed: v }))}>{v}×</button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </>
        ), document.body)}
      </main>
      {immersiveActive && (<>
        <button type="button" className="quran-immersive-exit" onClick={toggleImmersive}
                aria-label="Exit focus mode">
          <Icon name="close" size={16} /><span>Exit focus</span>
        </button>
        <div className={`quran-immersive-strip${stripOpen ? ' is-open' : ''}${chromeHidden && !stripOpen ? ' is-mini' : ''}`}
             onPointerEnter={() => bumpChrome()} onPointerDown={() => bumpChrome()}>
          <button type="button" className="quran-strip-bar"
                  onClick={() => { bumpChrome(); setStripOpen((v) => !v) }}
                  aria-expanded={stripOpen} aria-label={stripOpen ? 'Collapse reading controls' : 'Show reading controls'}>
            <span className="quran-strip-title">
              {detail.data?.name_translit || `Surah ${number}`}
              <small>{nowPlaying != null ? ` · Ayah ${displayAyahNumber(nowPlaying)}` : ''} · {stripOpen ? 'tap to fold away' : 'tap for controls'}</small>
            </span>
            <span className="quran-strip-chev" aria-hidden="true">{stripOpen ? '▴' : '▾'}</span>
          </button>
          {stripOpen && (
            <div className="quran-strip-panel">
              <div className="quran-strip-row">
                <button type="button" onClick={() => { bumpChrome(); openSurahPicker() }}>
                  <span aria-hidden="true">☰</span> Surahs
                </button>
                <button type="button" aria-label={nowPlaying != null && !paused ? 'Pause recitation' : 'Play recitation'}
                        onClick={() => {
                          bumpChrome()
                          if (nowPlaying != null) {
                            const a = ayahList.find((x: any) => x.number === nowPlaying)
                            if (a) playAyah(a)
                          } else togglePlayStandalone()
                        }}>
                  <Icon name={nowPlaying != null && !paused ? 'pause' : 'play'} size={15} />
                  {nowPlaying != null && !paused ? 'Pause' : 'Play'}
                </button>
                <button type="button" onClick={() => { bumpChrome(); setConsoleView('more'); setConsoleOpen(true) }}>
                  <span aria-hidden="true">⚙</span> Settings
                </button>
                <button type="button" onClick={() => { bumpChrome(); toggleImmersive() }}>
                  <Icon name="expand" size={15} /> Exit full view
                </button>
              </div>
              <div className="quran-strip-row quran-strip-row--tools">
                <label>Reciter
                  <select value={reciter} onChange={(e) => setReciter(e.target.value)} aria-label="Choose a reciter">
                    {(reciterList).map((r: any) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </label>
                <span className="quran-seg" role="group" aria-label="Reading style">
                  {([['web', 'Web'], ['mushaf', 'Mushaf'], ['book', 'Book'], ['color', 'Colour'], ['bw', 'B&W']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={prefs.style === v}
                            className={prefs.style === v ? 'active' : ''}
                            onClick={() => { bumpChrome(); setStyle(v) }}>{l}</button>
                  ))}
                </span>
                <label className="quran-strip-font">Text {fontPx}px
                  <input type="range" min={20} max={48} value={fontPx}
                         onChange={(e) => setFontPx(Number(e.target.value))} aria-label="Arabic text size" />
                </label>
              </div>
            </div>
          )}
        </div>
      </>)}
      {surahPicker}
      {reciterSheet}
      {learnModal}
    </div>
  )
}

/* ======================================================================
   Global styles – fullscreen & display modes (CSS as JS string for build)
   ---------------------------------------------------------------- */
/* The fullscreen/dual-view CSS will be injected by the build process.
   For now, the classes are defined in islam.css (see that file).
   ====================================================================== */
