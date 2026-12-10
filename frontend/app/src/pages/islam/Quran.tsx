import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam, lastSurah, rememberPosition, rememberSurah, savedPosition } from '../../lib/islam'
import { useAuth } from '../../lib/auth'
import { cachedAudioCount, downloadAyahsAudio } from '../../lib/offline'
import Icon from './Icon'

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
  const [railQuery, setRailQuery] = useState('')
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

  /* ----- detail (surah data) ----- */
  const detail = useCachedData(
    `islam:surah:${number}:${translation}:${tafsirOn ? 't' : ''}`,
    () => apiIslam.surah(number, translation, tafsirOn ? 'ar.muyassar' : ''),
  )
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
  const [resumePos] = useState<{ surah: number; ayah: number } | null>(() => {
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
  const preloadRef = useRef<HTMLAudioElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const reciters = useCachedData('islam:reciters', apiIslam.reciters)
  const [reciter, setReciter] = useState<string>(() => {
    try { return localStorage.getItem('islam:reciter') || 'ar.alafasy' } catch { return 'ar.alafasy' }
  })

  useEffect(() => {
    try { localStorage.setItem('islam:reciter', reciter) } catch { /* ignore */ }
  }, [reciter])

  const ayahList = detail.data?.ayahs ?? []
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
  const [railOpen, setRailOpen] = useState(false)
  const [mobileSheet, setMobileSheet] = useState(false)
  const [dockIdle, setDockIdle] = useState(false)
  const dockTimer = useRef(0)
  const bumpDock = useCallback(() => {
    setDockIdle(false)
    window.clearTimeout(dockTimer.current)
    dockTimer.current = window.setTimeout(() => setDockIdle(true), 3800)
  }, [])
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
  const audioBase = reciters.data?.base || 'https://cdn.islamic.network/quran/audio/128'

  /* ----- play/ pause an ayah ----- */
  useEffect(() => {
    if (nowPlaying == null) return
    const el = audioRef.current
    if (!el) return
    const ayah = ayahList.find((a) => a.number === nowPlaying)
    if (!ayah) return
    retryRef.current = 0
    el.src = `${audioBase}/${reciter}/${ayah.global}.mp3`
    el.playbackRate = playback.speed
    setAudioError('')
    // Preload the next verse so continuous playback has no gap.
    const idx = ayahList.findIndex((a) => a.number === nowPlaying)
    const nextAyah = ayahList[idx + 1]
    if (nextAyah) {
      const pre = preloadRef.current ?? new Audio()
      pre.preload = 'auto'
      pre.src = `${audioBase}/${reciter}/${nextAyah.global}.mp3`
      preloadRef.current = pre
    }
    ;((async () => { await (paused ? el.pause() : el.play()); setPaused(false) })()).catch(() => {
      setAudioError('Recitation could not start here — check your connection, or try another reciter.')
      setNowPlaying(null); setAutoplay(false)
    })
    // Remember listening position (survives reloads and network drops).
    try {
      localStorage.setItem('islam:audio-position', JSON.stringify({ surah: number, ayah: nowPlaying, reciter }))
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowPlaying, reciter, audioBase])

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playback.speed
  }, [playback.speed])

  function playAyah(a: any, auto = false) {
    if (nowPlaying === a.number) {
      const el = audioRef.current
      if (!el) return
      window.clearTimeout(pauseTimer.current)
      if (paused) { el.play().then(() => setPaused(false)).catch(() => {}); return }
      el.pause(); setPaused(true); return
    }
    window.clearTimeout(pauseTimer.current)
    rangeRef.current = null
    ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
    setAutoplay(auto)
    setNowPlaying(a.number)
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
    const lo = Math.max(1, Math.min(from, to))
    const hi = Math.max(lo, to > 0 ? to : ayahList.length)
    rangeRef.current = { from: lo, to: hi }
    ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
    rangePassLeft.current = playback.repeatRange === 0 ? Infinity : playback.repeatRange
    window.clearTimeout(pauseTimer.current)
    setAutoplay(true)
    setPaused(false)
    setAudioError('')
    setNowPlaying(lo)
  }

  function stopPlayback() {
    window.clearTimeout(pauseTimer.current)
    rangeRef.current = null
    ayahRepeatLeft.current = 1
    rangePassLeft.current = 1
    audioRef.current?.pause()
    setPaused(true)
    setNowPlaying(null)
    setAutoplay(false)
  }

  function onAudioError() {
    // One quiet retry after a network hiccup before giving up — the
    // saved position means nothing is lost either way.
    if (nowPlaying != null && retryRef.current < 1) {
      retryRef.current += 1
      window.clearTimeout(pauseTimer.current)
      pauseTimer.current = window.setTimeout(() => {
        const el = audioRef.current
        if (!el) return
        el.load()
        el.play().catch(() => setAudioError('Recitation could not load — check your connection, then press play again.'))
      }, 1200)
      return
    }
    setAudioError('This recitation could not be loaded. Try another reciter or check your connection.')
  }

  function onAudioEnded() {
    const el = audioRef.current
    if (!el || nowPlaying == null) return
    const repeatCount = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
    if (ayahRepeatLeft.current === Infinity || ayahRepeatLeft.current > 1) {
      if (ayahRepeatLeft.current !== Infinity) ayahRepeatLeft.current -= 1
      el.currentTime = 0
      el.play().catch(() => {})
      return
    }
    void repeatCount
    const advance = () => {
      const range = rangeRef.current
      if (!range) {
        if (!autoplay) { setNowPlaying(null); return }
        const idx = ayahList.findIndex((a) => a.number === nowPlaying)
        const next = ayahList[idx + 1]
        if (next) {
          ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
          setNowPlaying(next.number)
        } else { setNowPlaying(null); setAutoplay(false) }
        return
      }
      if (nowPlaying >= range.to) {
        if (rangePassLeft.current === Infinity || rangePassLeft.current > 1) {
          if (rangePassLeft.current !== Infinity) rangePassLeft.current -= 1
          ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
          setNowPlaying(range.from)
        } else {
          rangeRef.current = null
          setNowPlaying(null); setAutoplay(false)
        }
        return
      }
      ayahRepeatLeft.current = playback.repeatAyah === 0 ? Infinity : playback.repeatAyah
      setNowPlaying(nowPlaying + 1)
    }
    if (playback.pauseMs > 0) {
      window.clearTimeout(pauseTimer.current)
      pauseTimer.current = window.setTimeout(advance, playback.pauseMs)
    } else {
      advance()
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
    const urls = ayahList.map((a: any) => `${audioBase}/${reciter}/${a.global}.mp3`)
    setDownload({ busy: true, done: 0, total: urls.length, failed: 0 })
    const result = await downloadAyahsAudio(urls, (done, total) => {
      setDownload((d) => ({ ...d, busy: true, done, total }))
    })
    setDownload({ busy: false, done: result.done, total: urls.length, failed: result.failed })
    setDownloadedCount(await cachedAudioCount(urls).catch(() => 0))
  }

  useEffect(() => {
    if (!ayahList.length) return
    let alive = true
    cachedAudioCount(ayahList.map((a: any) => `${audioBase}/${reciter}/${a.global}.mp3`))
      .then((n) => { if (alive) setDownloadedCount(n) })
      .catch(() => {})
    return () => { alive = false }
  }, [ayahList.length, reciter, audioBase])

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

  // Follow the recitation: keep the playing ayah centred on screen.
  useEffect(() => {
    if (nowPlaying == null || paused) return
    document.querySelector(`[data-ayah="${nowPlaying}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [nowPlaying, paused])

  const railListRef = useRef<HTMLDivElement | null>(null)

  // Surah rail memory: the current surah is always scrolled into view
  // (when you switch surah or reopen the dock); otherwise the saved
  // list position is restored.
  const prevSurahRef = useRef(number)
  useEffect(() => {
    const el = railListRef.current
    if (!el) return
    const surahChanged = prevSurahRef.current !== number
    prevSurahRef.current = number
    if (surahChanged || railOpen) {
      el.querySelector('.quran-rail-item.is-active')?.scrollIntoView({ block: 'center' })
      return
    }
    try {
      const saved = parseInt(localStorage.getItem('namets:quran-rail-scroll') || '', 10)
      if (!Number.isNaN(saved) && saved > 0) {
        el.scrollTop = saved
        return
      }
    } catch { /* ignore */ }
    el.querySelector('.quran-rail-item.is-active')?.scrollIntoView({ block: 'center' })
  }, [surahs.data, number, railOpen])

  function rememberRailScroll() {
    const el = railListRef.current
    if (!el) return
    try { localStorage.setItem('namets:quran-rail-scroll', String(el.scrollTop)) } catch { /* ignore */ }
  }

  const [isFs, setIsFs] = useState(false)
  const [immersiveFallback, setImmersiveFallback] = useState(false)
  const [chromeHidden, setChromeHidden] = useState(false)
  const chromeTimer = useRef(0)

  useEffect(() => {
    const onFs = () => setIsFs(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('quran-immersive', immersiveFallback)
    return () => { document.documentElement.classList.remove('quran-immersive') }
  }, [immersiveFallback])

  const bumpChrome = useCallback(() => {
    setChromeHidden(false)
    window.clearTimeout(chromeTimer.current)
    chromeTimer.current = window.setTimeout(() => setChromeHidden(true), 3500)
  }, [])
  const [stripOpen, setStripOpen] = useState(false)

  const immersiveActive = isFs || immersiveFallback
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
    const el = readerMainRef.current
    if (el?.requestFullscreen) {
      // iPhones reject element fullscreen — fall back to an immersive
      // fixed overlay so the experience still works everywhere.
      el.requestFullscreen().catch(() => setImmersiveFallback(true))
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
    const surahStart = first?.number === 1
    return (
      <section key={group.page} className="quran-book-page" data-ayah={first?.number}>
        <div className="quran-book-page-head">
          <span className="quran-book-head-surah">{detail.data?.name_translit || `Surah ${number}`}</span>
          <span className="quran-book-head-juz">الجزء {toArabicIndic(first?.juz ?? 1)}</span>
        </div>
        {surahStart && number !== 1 && number !== 9 && (
          <div className="arabic quran-bismillah" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
        )}
        <p className="quran-book-text" dir="rtl" style={{ fontSize: arabicSize }}>
          {group.ayahs.map((a: any) => (
            <span key={a.number} data-ayah={a.number}
                  className={`quran-book-ayah${nowPlaying === a.number ? ' is-playing' : ''}`}
                  {...ayahPressProps(a)}>
              {a.text_uthmani}{' '}
              <button type="button" className="quran-ayah-end" onClick={() => playAyah(a)}
                      aria-label={`Play ayah ${a.number}`} title={`Play ayah ${a.number}`}>
                ۝ {toArabicIndic(a.number)}
              </button>{' '}
            </span>
          ))}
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
    return (
      <div className={`quran-book-wrap qbook-${prefs.bookTheme ?? 'madani'}`}>
        <div className="quran-book-nav" dir="ltr">
          <button type="button" className="islam-chip" disabled={idx === 0}
                  onClick={() => setBookPageIdx(Math.max(0, idx - step))}>
            ← Page {bookPages[idx - step]?.page ?? ''}
          </button>
          <span>Page {current?.page ?? '–'}{nextPage ? `–${nextPage.page}` : ''} · Juz {current?.ayahs[0]?.juz ?? '–'} · {idx + 1}/{bookPages.length}</span>
          <button type="button" className="islam-chip" disabled={idx + step >= bookPages.length}
                  onClick={() => setBookPageIdx(Math.min(bookPages.length - 1, idx + step))}>
            Page {bookPages[idx + step]?.page ?? ''} →
          </button>
          {isWide && (
            <span className="quran-seg">
              <button type="button" aria-pressed={!bookSpread} className={!bookSpread ? 'active' : ''} onClick={() => setBookSpread(false)}>Single</button>
              <button type="button" aria-pressed={bookSpread} className={bookSpread ? 'active' : ''}
                      onClick={() => { setBookSpread(true); setBookPageIdx((i) => i - (i % 2)) }}>Double</button>
            </span>
          )}
        </div>
        <div key={`${idx}-${effectiveSpread ? 'd' : 's'}`} className={`quran-book-pages${effectiveSpread ? ' double' : ''}`}>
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
                  <span className="quran-book-ref">{number}:{a.number}</span> {tr}
                </p>
              ) : null
            })}
          </div>
        )}
      </div>
    )
  }

  /* ----- UI ----- */
  const arabicSize = fontPx
  const total = detail.data?.ayahs?.length ?? 0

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
          <b>{a.number}</b>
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
            onClick={() => copy(`${a.text_uthmani}\n\n${a.translations?.[0]?.text ?? ''}\n\nQuran ${number}:${a.number}`, `a${a.number}`)}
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
            <b>{a.number}</b>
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
    if (nowPlaying != null) { stopPlayback(); return }
    const from = resumePos && resumePos.surah === number ? resumePos.ayah : (playback.fromAyah || 1)
    startRangePlayback(from, playback.toAyah || ayahList.length || 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowPlaying, resumePos, number, playback.fromAyah, playback.toAyah, ayahList.length])

  const railAside = (
<aside className={`quran-rail${prefs.style === 'book' && effectiveSpread ? ' quran-rail-dock' : ''}${railOpen ? ' is-open' : ''}`} aria-label="Surah list">
        <button type="button" className="quran-rail-slim-toggle" onClick={() => setRailOpen(true)}
                aria-label="Open the surah list" title="Surahs">
          <span className="quran-rail-slim-lines" aria-hidden="true">☰</span>
          <span className="quran-rail-slim-num">{number}</span>
          <span className="quran-rail-slim-name">{detail.data?.name_translit || `Surah ${number}`}</span>
        </button>
        <div className="quran-rail-head">
          <label className="islam-input" style={{ height: 38 }}>
            <Icon name="search" size={15} />
            <input
              value={railQuery || ''} onChange={(e) => setRailQuery(e.target.value)}
              placeholder="Find a surah…" aria-label="Find a surah" />
          </label>
          <button type="button" className="quran-rail-close" onClick={() => setRailOpen(false)} aria-label="Close surah list">×</button>
        </div>
        <div className="quran-rail-list" ref={railListRef} onScroll={rememberRailScroll}>
          {(surahs.data?.results ?? []).filter((s: any) => !railQuery || (s.name_translit || '').toLowerCase().includes(railQuery.toLowerCase()) || (s.name_en || '').toLowerCase().includes(railQuery.toLowerCase())).map((s) => (
            <Link
              key={s.number}
              to={`/islam/quran/${s.number}`}
              className={`quran-rail-item${s.number === number ? ' is-active' : ''}`}
              onClick={() => setRailOpen(false)}
            >
              <span className="quran-rail-num">{s.number}</span>
              <span className="quran-rail-text">
                <strong>{s.name_translit || s.name_en}</strong>
                {s.name_ar && <span className="quran-rail-arabic" dir="rtl">{s.name_ar}</span>}
              </span>
            </Link>
          ))}
        </div>
      </aside>
  )

  const railPortaled = (prefs.style === 'book' && effectiveSpread) || railOpen

  const playbackPanel = (
            <section className="quran-playback-panel" aria-label="Playback settings">
              <div className="quran-playback-head">
                <strong>Playback settings</strong>
                <button type="button" className="islam-chip" onClick={() => setShowPlayback(false)}>Close</button>
              </div>
              <div className="quran-playback-grid">
                <label>Starting verse
                  <select className="islam-select" value={playback.fromAyah}
                          onChange={(e) => setPlayback((p) => ({ ...p, fromAyah: Number(e.target.value) }))}
                          aria-label="Starting verse">
                    {ayahList.map((a: any) => (
                      <option key={a.number} value={a.number}>Ayah {a.number}</option>
                    ))}
                  </select>
                </label>
                <label>Ending verse
                  <select className="islam-select" value={playback.toAyah || ayahList.length}
                          onChange={(e) => setPlayback((p) => ({ ...p, toAyah: Number(e.target.value) }))}
                          aria-label="Ending verse">
                    {ayahList.map((a: any) => (
                      <option key={a.number} value={a.number}>Ayah {a.number}</option>
                    ))}
                  </select>
                </label>
                <div className="quran-playback-row">
                  <span>Pause between verses</span>
                  <div className="quran-seg">
                    {([[0, 'Straight'], [500, '0.5s'], [1000, '1s'], [2000, '2s'], [3000, '3s']] as const).map(([v, l]) => (
                      <button key={v} type="button" aria-pressed={playback.pauseMs === v}
                              className={playback.pauseMs === v ? 'active' : ''}
                              onClick={() => setPlayback((p) => ({ ...p, pauseMs: v }))}>{l}</button>
                    ))}
                  </div>
                </div>
                <div className="quran-playback-row">
                  <span>Play speed</span>
                  <div className="quran-seg">
                    {([0.5, 0.75, 1, 1.25, 1.5, 1.75] as const).map((v) => (
                      <button key={v} type="button" aria-pressed={playback.speed === v}
                              className={playback.speed === v ? 'active' : ''}
                              onClick={() => setPlayback((p) => ({ ...p, speed: v }))}>{v}×</button>
                    ))}
                  </div>
                </div>
                <div className="quran-playback-row">
                  <span>Play each verse</span>
                  <div className="quran-seg">
                    {([[1, '1 time'], [2, '2 times'], [3, '3 times'], [0, 'Loop']] as const).map(([v, l]) => (
                      <button key={v} type="button" aria-pressed={playback.repeatAyah === v}
                              className={playback.repeatAyah === v ? 'active' : ''}
                              onClick={() => setPlayback((p) => ({ ...p, repeatAyah: v }))}>{l}</button>
                    ))}
                  </div>
                </div>
                <div className="quran-playback-row">
                  <span>Play the range</span>
                  <div className="quran-seg">
                    {([[1, '1 time'], [2, '2 times'], [3, '3 times'], [0, 'Loop']] as const).map(([v, l]) => (
                      <button key={v} type="button" aria-pressed={playback.repeatRange === v}
                              className={playback.repeatRange === v ? 'active' : ''}
                              onClick={() => setPlayback((p) => ({ ...p, repeatRange: v }))}>{l}</button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="quran-playback-actions">
                <button type="button" className="islam-btn primary" disabled={!ayahList.length}
                        onClick={() => startRangePlayback(playback.fromAyah || 1, playback.toAyah || ayahList.length)}>
                  <Icon name="play" size={15} /> Play Audio
                </button>
                <button type="button" className="islam-btn ghost" onClick={stopPlayback}>Stop</button>
                <span className="quran-tool-note">Downloaded ayahs play offline too — no restart after network drops.</span>
              </div>
            </section>
  )

  /* ----- UI ----- */
  return (
    <div className={`quran-layout islam-fade${prefs.style === 'book' ? ` quran-layout-bookfull ${effectiveSpread ? 'book-double' : 'book-single'}` : ''}${railOpen ? ' rail-open' : ''}${immersiveActive ? ' is-immersive' : ''}`}
         onPointerDownCapture={() => bumpDock()}>
      {railOpen && (prefs.style === 'book' ? effectiveSpread : !isWide || immersiveActive) && (
        createPortal(<button type="button" className="quran-rail-scrim" aria-label="Close surah list" onClick={() => setRailOpen(false)} />, document.body)
      )}
      {railPortaled ? createPortal(railAside, document.body) : railAside}

      <main ref={readerMainRef} className={`${viewClassMap[prefs.viewMode]} qstyle-${prefs.style}`} aria-label="Quran text"
            onPointerDownCapture={() => { if (immersiveActive) bumpChrome() }}>
        <header className="quran-header">
          <div className="quran-header-top">
            <h2>{detail.data?.name_en || `Surah ${number}`}</h2>
            <div className="quran-header-meta">
              <span className="islam-chip">{detail.data ? `${detail.data.verses_count} ayahs` : 'Loading ayahs…'}</span>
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
                  {(reciters.data?.results ?? []).map((r: any) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>

              <div className="quran-tool">
                <span>Show</span>
                <div className="quran-seg" role="group" aria-label="Content to show">
                  {([['arabic', 'Arabic'], ['arabic-translation', 'Arabic + Translation'], ['arabic-translit', 'Arabic + Transliteration'], ['translation-only', 'Translation only']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={prefs.layout === v}
                            className={prefs.layout === v ? 'active' : ''}
                            onClick={() => { setLayout(v); if (v !== 'arabic' && prefs.style === 'book') setStyle('web') }}>{l}</button>
                  ))}
                </div>
              </div>

              <div className="quran-tool">
                <span>Style</span>
                <div className="quran-seg" role="group" aria-label="Reading style">
                  {([['web', 'Web'], ['mushaf', 'Mushaf page'], ['book', 'Book'], ['color', 'Colour'], ['bw', 'Black & white']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={prefs.style === v}
                            className={prefs.style === v ? 'active' : ''}
                            onClick={() => setStyle(v)}>{l}</button>
                  ))}
                </div>
              </div>

              <div className="quran-tool">
                <span>Book design</span>
                <div className="quran-seg" role="group" aria-label="Mushaf page design">
                  {([['madani', 'Madani'], ['azraq', 'Blue'], ['emerald', 'Emerald'], ['mono', 'Mono']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={prefs.bookTheme === v}
                            className={prefs.bookTheme === v ? 'active' : ''}
                            onClick={() => setBookTheme(v)}>{l}</button>
                  ))}
                </div>
              </div>

              <div className="quran-tool">
                <span>View</span>
                <div className="quran-seg" role="group" aria-label="Page view">
                  {([['page', 'Page'], ['dual', 'Spread'], ['modern', 'Modern']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={prefs.viewMode === v}
                            className={prefs.viewMode === v ? 'active' : ''}
                            onClick={() => toggleView(v)}>{l}</button>
                  ))}
                </div>
              </div>

              <div className="quran-tool">
                <span>Text size {fontPx}px</span>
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
                          onClick={() => startRangePlayback(playback.fromAyah || 1, playback.toAyah || ayahList.length)}>
                    <Icon name="play" size={13} /> Play surah
                  </button>
                  <button type="button" disabled={download.busy || !ayahList.length} onClick={downloadSurah}>
                    <Icon name="download" size={13} />{' '}
                    {download.busy
                      ? `Downloading ${download.done}/${download.total}…`
                      : downloadedCount > 0
                        ? `Offline: ${downloadedCount} ayahs`
                        : 'Download for offline'}
                  </button>
                  <button type="button" onClick={toggleImmersive}>
                    <Icon name="expand" size={13} /> Immerse
                  </button>
                  <button type="button" aria-expanded={showPlayback} onClick={() => setShowPlayback((v) => !v)}>
                    <Icon name="play" size={13} /> Playback settings
                  </button>
                  <button type="button" aria-expanded={showLearn} onClick={() => setShowLearn((v) => !v)}>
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
                {resumePos && resumePos.surah === number && nowPlaying !== resumePos.ayah
                  && ayahList.some((a: any) => a.number === resumePos.ayah) && (
                  <button type="button" className="islam-chip"
                          onClick={() => startRangePlayback(resumePos.ayah, playback.toAyah || ayahList.length)}>
                    Resume listening from ayah {resumePos.ayah}
                  </button>
                )}
              </div>
            </div>
            </div>
          </header>

          {showLearn && (
            <section className="quran-playback-panel" aria-label="Memorization plan">
              <div className="quran-playback-head">
                <strong>Learn Surah {number} — your memorization plan</strong>
                <button type="button" className="islam-chip" onClick={() => setShowLearn(false)}>Close</button>
              </div>
              {detail.data && (
                <div className="quran-learn-overview">
                  <span className="islam-chip">{detail.data.verses_count} ayahs</span>
                  <span className="islam-chip">{detail.data.revelation_place}</span>
                  <span className="islam-chip">Juz {detail.data.ayahs?.[0]?.juz ?? '–'}–{detail.data.ayahs?.[detail.data.ayahs.length - 1]?.juz ?? '–'}</span>
                  {detail.data.ayahs?.[0]?.translations?.[0]?.text && (
                    <p className="quran-learn-first">
                      Opens with: “{detail.data.ayahs[0].translations[0].text}”
                    </p>
                  )}
                  <div className="quran-learn-warmup" dir="rtl" aria-label="Warm-up words from the first ayah">
                    {(detail.data.ayahs?.[0]?.text_uthmani || '').split(/\s+/).filter(Boolean).map((w: string, i: number) => (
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
                    {activePlan.next_ayah ? ` · next ayah ${activePlan.next_ayah}` : ' · complete — Masha Allah!'}
                  </p>
                  <div className="quran-playback-actions">
                    <Link to={`/islam/memorize/${number}`} className="islam-btn primary">
                      <Icon name="graduation" size={15} /> Continue today's chunk
                    </Link>
                    <button type="button" className="islam-btn ghost"
                            onClick={() => setShowLearn(true)}>Restart plan below</button>
                  </div>
                </div>
              ) : null}
              {user ? (
                <div className="quran-playback-grid">
                  <div className="quran-playback-row">
                    <span>Your pace</span>
                    <div className="quran-seg">
                      {([['beginner', 'Beginner · slow'], ['intermediate', 'Intermediate'], ['experienced', 'Experienced · fast']] as const).map(([v, l]) => (
                        <button key={v} type="button" aria-pressed={learnPace === v}
                                className={learnPace === v ? 'active' : ''}
                                onClick={() => { setLearnPace(v); setLearnDays(0) }}>{l}</button>
                      ))}
                    </div>
                  </div>
                  <label>Days to finish
                    <input type="number" min={1} max={60} className="islam-input" style={{ height: 40 }}
                           value={learnDays || ''}
                           placeholder={String({ beginner: 14, intermediate: 7, experienced: 3 }[learnPace])}
                           onChange={(e) => setLearnDays(Math.max(0, Number(e.target.value) || 0))}
                           aria-label="Custom days" />
                  </label>
                  <label>Daily reminder (optional)
                    <input type="time" className="islam-input" style={{ height: 40 }}
                           value={learnRemind} onChange={(e) => setLearnRemind(e.target.value)}
                           aria-label="Reminder time" />
                  </label>
                  <p className="quran-tool-note" style={{ alignSelf: 'end' }}>
                    {(() => {
                      const days = learnDays || { beginner: 14, intermediate: 7, experienced: 3 }[learnPace]
                      const total = detail.data?.verses_count ?? ayahList.length
                      const chunk = total > 0 ? Math.ceil(total / days) : 0
                      return total > 0
                        ? `About ${chunk} verse${chunk === 1 ? '' : 's'} a day for ${days} day${days === 1 ? '' : 's'} — small steps, kept daily.`
                        : 'Loading surah…'
                    })()}
                  </p>
                </div>
              ) : (
                <p className="quran-tool-note">
                  <Link to="/login">Sign in</Link> to save your plan, earn XP and get daily reminders.
                </p>
              )}
              {user && (
                <div className="quran-playback-actions">
                  <button type="button" className="islam-btn primary" disabled={!detail.data}
                          onClick={async () => {
                            const created = await apiIslam.createMemorizationPlan({
                              surah: number, pace: learnPace,
                              ...(learnDays > 0 ? { days: learnDays } : {}),
                              ...(learnRemind ? { remind_time: learnRemind } : {}),
                            }).catch(() => null)
                            if (created) navigate(`/islam/memorize/${number}`)
                          }}>
                    <Icon name="graduation" size={15} /> Start plan
                  </button>
                  <span className="quran-tool-note">Excos with permission can see your progress and encourage you.</span>
                </div>
              )}
            </section>
          )}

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

            {detail.data && (
              <>
                <div className={`quran-surah-head${prefs.viewMode === 'page' ? ' quran-cover' : ''}`}>
                  {number !== 1 && number !== 9 && (
                    <div className="arabic quran-bismillah" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
                    <div>
                      <span className="islam-eyebrow" style={{ color: '#d8c48c' }}>
                        Surah {detail.data.number}
                      </span>
                      <h2>{detail.data.name_en}</h2>
                      <div className="quran-surah-meta">
                        <span className="islam-chip">{detail.data.verses_count} ayahs</span>
                        <span className="islam-chip">{detail.data.revelation_place}</span>
                        <span className="islam-chip">Translation: {editions.data?.results.find((e) => e.slug === translation)?.name || 'Saheeh International'}</span>
                      </div>
                    </div>
                    <div className="arabic-title">{detail.data.name_ar}</div>
                  </div>
                </div>

                <div key={`${number}-${prefs.viewMode}-${prefs.style}-${prefs.layout}`} className="quran-slide-in">
                  {prefs.style === 'book'
                    ? renderBook()
                    : prefs.viewMode === 'dual'
                      ? detail.data.ayahs.map((a: any) => renderAyahDual(a))
                      : detail.data.ayahs.map((a: any, i: number) => renderAyahSingle(a, i))}
                </div>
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
          ref={audioRef}
          preload="none"
          onEnded={onAudioEnded}
          onError={onAudioError}
        />
        {nowPlaying != null && (
          <div className="quran-playerbar" role="region" aria-label="Now playing">
            <span className="quran-playerbar-title">Surah {number} · Ayah {nowPlaying}</span>
            <span className="quran-playerbar-reciter">
              {reciters.data?.results?.find((r: any) => r.id === reciter)?.name || reciter}
            </span>
            <label className="quran-playerbar-slider">
              <span>Ayah</span>
              <input type="range" min={1} max={Math.max(1, ayahList.length)} value={nowPlaying ?? 1}
                     onChange={(e) => {
                       const n = Number(e.target.value)
                       startRangePlayback(n, playback.toAyah || ayahList.length)
                     }}
                     aria-label="Jump to ayah" />
              <span>{nowPlaying ?? '–'} / {ayahList.length}</span>
            </label>
            <span className="quran-playerbar-actions">
              <button type="button" onClick={() => {
                const a = ayahList.find((x: any) => x.number === nowPlaying)
                if (a) playAyah(a)
              }}>{paused ? 'Resume' : 'Pause'}</button>
              <button type="button" onClick={() => {
                const idx = ayahList.findIndex((x: any) => x.number === nowPlaying)
                const prev = ayahList[idx - 1]
                if (prev) playAyah(prev, true)
              }}>Previous</button>
              <button type="button" onClick={() => {
                const idx = ayahList.findIndex((x: any) => x.number === nowPlaying)
                const next = ayahList[idx + 1]
                if (next) playAyah(next, true)
              }}>Next</button>
              <button type="button" onClick={stopPlayback}>Stop</button>
            </span>
          </div>
        )}
        {sheetAyah != null && (
          <div className="quran-sheet-scrim" onClick={() => setSheetAyah(null)}>
            <div className="quran-sheet" role="dialog" aria-label={`Ayah ${sheetAyah} options`}
                 onClick={(e) => e.stopPropagation()}>
              <div className="quran-sheet-head">
                <strong>Surah {number} · Ayah {sheetAyah}</strong>
                <button type="button" className="islam-chip" onClick={() => setSheetAyah(null)}>Close</button>
              </div>
              <div className="quran-sheet-row">
                <button type="button" className="islam-btn primary"
                        onClick={() => { startRangePlayback(sheetAyah, playback.toAyah || ayahList.length); setSheetAyah(null) }}>
                  <Icon name="play" size={14} /> Play from here
                </button>
                <button type="button" className="islam-btn ghost"
                        onClick={() => { startRangePlayback(sheetAyah, Math.min(ayahList.length, sheetAyah + 4)); setSheetAyah(null) }}>
                  Next 5 verses
                </button>
                <button type="button" className="islam-btn ghost"
                        onClick={() => { startRangePlayback(sheetAyah, Math.min(ayahList.length, sheetAyah + 9)); setSheetAyah(null) }}>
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
                <span>Speed</span>
                <div className="quran-seg">
                  {([0.5, 0.75, 1, 1.25, 1.5, 1.75] as const).map((v) => (
                    <button key={v} type="button" aria-pressed={playback.speed === v}
                            className={playback.speed === v ? 'active' : ''}
                            onClick={() => setPlayback((p) => ({ ...p, speed: v }))}>{v}×</button>
                  ))}
                </div>
              </div>
              <div className="quran-sheet-row">
                <span>Pause after verse</span>
                <div className="quran-seg">
                  {([[0, 'Straight'], [500, '0.5s'], [1000, '1s'], [2000, '2s'], [3000, '3s']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={playback.pauseMs === v}
                            className={playback.pauseMs === v ? 'active' : ''}
                            onClick={() => setPlayback((p) => ({ ...p, pauseMs: v }))}>{l}</button>
                  ))}
                </div>
              </div>
              <label className="quran-sheet-row">
                <span>Reciter</span>
                <select className="islam-select" value={reciter} onChange={(e) => setReciter(e.target.value)} aria-label="Reciter">
                  {(reciters.data?.results ?? []).map((r: any) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        )}

        {immersiveActive && (
          <div className={`quran-immersive-strip${stripOpen ? ' is-open' : ''}${chromeHidden && !stripOpen ? ' is-mini' : ''}`}
               onPointerEnter={() => bumpChrome()} onPointerDown={() => bumpChrome()}>
            <button type="button" className="quran-strip-bar"
                    onClick={() => { bumpChrome(); setStripOpen((v) => !v) }}
                    aria-expanded={stripOpen} aria-label={stripOpen ? 'Collapse reading controls' : 'Show reading controls'}>
              <span className="quran-strip-title">
                {detail.data?.name_translit || `Surah ${number}`}
                <small>{nowPlaying != null ? ` · Ayah ${nowPlaying}` : ''} · {stripOpen ? 'tap to fold away' : 'tap for controls'}</small>
              </span>
              <span className="quran-strip-chev" aria-hidden="true">{stripOpen ? '▴' : '▾'}</span>
            </button>
            {stripOpen && (
              <div className="quran-strip-panel">
                <div className="quran-strip-row">
                  <button type="button" onClick={() => { bumpChrome(); setRailOpen(true) }}>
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
                  <button type="button" onClick={() => { bumpChrome(); if (!isWide) setMobileSheet(true) }}>
                    <span aria-hidden="true">⚙</span> Settings
                  </button>
                  <button type="button" onClick={() => { bumpChrome(); toggleImmersive() }}>
                    <Icon name="expand" size={15} /> Exit full view
                  </button>
                </div>
                <div className="quran-strip-row quran-strip-row--tools">
                  <label>Reciter
                    <select value={reciter} onChange={(e) => setReciter(e.target.value)} aria-label="Choose a reciter">
                      {(reciters.data?.results ?? []).map((r: any) => (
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
        )}

        {createPortal((
        <div className={`quran-phone-dock${dockIdle && !mobileSheet ? ' is-idle' : ''}`}
             onPointerEnter={() => bumpDock()} onPointerDown={() => bumpDock()}
             role="toolbar" aria-label="Reader controls">
          <button type="button" className="quran-phone-dock-btn" onClick={() => setRailOpen(true)} aria-label="Surah list">
            <span aria-hidden="true">☰</span><small>Surahs</small>
          </button>
          <button type="button" className="quran-phone-dock-btn" onClick={() => setMobileSheet(true)} aria-label="Reading and playback settings">
            <span aria-hidden="true">⚙</span><small>Settings</small>
          </button>
          <button type="button" className="quran-phone-dock-play" onClick={togglePlayStandalone}
                  aria-label={nowPlaying != null ? 'Stop recitation' : 'Play recitation'}>
            <Icon name={nowPlaying != null && !paused ? 'pause' : 'play'} size={18} />
            <span>{nowPlaying != null ? `Ayah ${nowPlaying}` : 'Play'}</span>
          </button>
          <button type="button" className="quran-phone-dock-btn" onClick={() => setMobileSheet(true)} aria-label="Text size and display settings">
            <span aria-hidden="true" className="quran-phone-dock-aa">Aa</span><small>Display</small>
          </button>
        </div>
        ), document.body)}

        {mobileSheet && createPortal((
          <div className="quran-mobile-sheet-scrim" onClick={() => setMobileSheet(false)}>
            <div className="quran-mobile-sheet" role="dialog" aria-label="Reading and playback settings"
                 onClick={(e) => e.stopPropagation()}>
              <div className="quran-mobile-sheet-head">
                <strong>Reading &amp; playback</strong>
                <button type="button" className="islam-chip" onClick={() => setMobileSheet(false)} aria-label="Close settings">×</button>
              </div>

              <section className="quran-mobile-group">
                <h3>Reciter &amp; translation</h3>
                <label className="quran-sheet-row">
                  <span>Reciter</span>
                  <select className="islam-select" value={reciter} onChange={(e) => setReciter(e.target.value)} aria-label="Choose a reciter">
                    {(reciters.data?.results ?? []).map((r: any) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </label>
                <label className="quran-sheet-row">
                  <span>Translation</span>
                  <select className="islam-select" value={translation} onChange={(e) => setTranslation(e.target.value)} aria-label="Choose a translation">
                    {(editions.data?.results ?? []).filter((e) => e.kind === 'translation').map((e) => (
                      <option key={e.slug} value={e.slug}>
                        {LANGUAGE_LABEL[e.language] || e.language.toUpperCase()} — {e.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className={`islam-chip${tafsirOn ? ' accent' : ''}`} style={{ cursor: 'pointer' }}
                        aria-pressed={tafsirOn} onClick={() => setTafsirOn((v) => !v)}>
                  <Icon name="scroll" size={13} /> Tafsir al-Muyassar
                </button>
              </section>

              <section className="quran-mobile-group">
                <h3>What to show</h3>
                <div className="quran-seg quran-mobile-seg" role="group" aria-label="Content to show">
                  {([['arabic', 'Arabic'], ['arabic-translation', 'Arabic + Translation'], ['arabic-translit', 'Arabic + Transliteration'], ['translation-only', 'Translation only']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={prefs.layout === v}
                            className={prefs.layout === v ? 'active' : ''}
                            onClick={() => { setLayout(v); if (v !== 'arabic' && prefs.style === 'book') setStyle('web') }}>{l}</button>
                  ))}
                </div>
                <h3>Reading style</h3>
                <div className="quran-seg quran-mobile-seg" role="group" aria-label="Reading style">
                  {([['web', 'Web'], ['mushaf', 'Mushaf page'], ['book', 'Book'], ['color', 'Colour'], ['bw', 'Black & white']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={prefs.style === v}
                            className={prefs.style === v ? 'active' : ''}
                            onClick={() => setStyle(v)}>{l}</button>
                  ))}
                </div>
                {prefs.style === 'book' && (
                  <>
                    <h3>Book design</h3>
                    <div className="quran-seg quran-mobile-seg" role="group" aria-label="Mushaf page design">
                      {([['madani', 'Madani'], ['azraq', 'Blue'], ['emerald', 'Emerald'], ['mono', 'Mono']] as const).map(([v, l]) => (
                        <button key={v} type="button" aria-pressed={prefs.bookTheme === v}
                                className={prefs.bookTheme === v ? 'active' : ''}
                                onClick={() => setBookTheme(v)}>{l}</button>
                      ))}
                    </div>
                    {isWide && (
                      <div className="quran-seg quran-mobile-seg" role="group" aria-label="Book spread">
                        <button type="button" aria-pressed={!bookSpread} className={!bookSpread ? 'active' : ''} onClick={() => setBookSpread(false)}>Single page</button>
                        <button type="button" aria-pressed={bookSpread} className={bookSpread ? 'active' : ''}
                                onClick={() => { setBookSpread(true); setBookPageIdx((i) => i - (i % 2)) }}>Double page</button>
                      </div>
                    )}
                  </>
                )}
                <h3>View</h3>
                <div className="quran-seg quran-mobile-seg" role="group" aria-label="Page view">
                  {([['page', 'Page'], ['dual', 'Spread'], ['modern', 'Modern']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={prefs.viewMode === v}
                            className={prefs.viewMode === v ? 'active' : ''}
                            onClick={() => toggleView(v)}>{l}</button>
                  ))}
                </div>
                <h3>Text size · {fontPx}px</h3>
                <div className="quran-fontrow quran-mobile-fontrow">
                  <button type="button" onClick={() => setFontPx(Math.max(20, fontPx - 2))} aria-label="Smaller Arabic text">A−</button>
                  <input type="range" min={20} max={48} value={fontPx}
                         onChange={(e) => setFontPx(Number(e.target.value))} aria-label="Arabic text size" />
                  <button type="button" onClick={() => setFontPx(Math.min(48, fontPx + 2))} aria-label="Larger Arabic text">A+</button>
                </div>
              </section>

              <section className="quran-mobile-group">
                <div className="quran-mobile-sheet-head" style={{ marginBottom: 0 }}>
                  <h3 style={{ margin: 0 }}>Playback settings</h3>
                  <button type="button" className="islam-chip" aria-expanded={showPlayback}
                          onClick={() => setShowPlayback((v) => !v)}>{showPlayback ? 'Hide' : 'Show'}</button>
                </div>
                {showPlayback && playbackPanel}
                <div className="quran-playback-actions">
                  <button type="button" className="islam-btn ghost" disabled={download.busy || !ayahList.length} onClick={downloadSurah}>
                    <Icon name="download" size={14} />{' '}
                    {download.busy ? `Downloading ${download.done}/${download.total}…` : downloadedCount > 0 ? `Offline: ${downloadedCount} ayahs` : 'Download for offline'}
                  </button>
                  <button type="button" className="islam-btn ghost" onClick={toggleImmersive}>
                    <Icon name="expand" size={14} /> Immerse
                  </button>
                </div>
              </section>

              <button type="button" className="quran-mobile-playbig" onClick={togglePlayStandalone}
                      aria-label={nowPlaying != null ? 'Stop recitation' : 'Play audio'}>
                <Icon name={nowPlaying != null && !paused ? 'pause' : 'play'} size={18} />
                {nowPlaying != null ? 'Stop' : 'Play Audio'}
              </button>
            </div>
          </div>
        ), document.body)}
      </main>
    </div>
  )
}

/* ======================================================================
   Global styles – fullscreen & display modes (CSS as JS string for build)
   ---------------------------------------------------------------- */
/* The fullscreen/dual-view CSS will be injected by the build process.
   For now, the classes are defined in islam.css (see that file).
   ====================================================================== */
