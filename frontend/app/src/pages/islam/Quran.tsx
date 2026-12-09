import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam, lastSurah, rememberPosition, rememberSurah, savedPosition } from '../../lib/islam'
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
  const { prefs, setPref, toggleView, setFont, setLayout, setTheme, setStyle } = useQuranDisplay()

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

  const railListRef = useRef<HTMLDivElement | null>(null)

  // Surah rail memory: stay where the list was scrolled, even across reloads.
  useEffect(() => {
    const el = railListRef.current
    if (!el) return
    try {
      const saved = parseInt(localStorage.getItem('namets:quran-rail-scroll') || '', 10)
      if (!Number.isNaN(saved) && saved > 0) {
        el.scrollTop = saved
        return
      }
    } catch { /* ignore */ }
    el.querySelector('.quran-rail-item.is-active')?.scrollIntoView({ block: 'center' })
  }, [surahs.data, number])

  function rememberRailScroll() {
    const el = railListRef.current
    if (!el) return
    try { localStorage.setItem('namets:quran-rail-scroll', String(el.scrollTop)) } catch { /* ignore */ }
  }

  function toggleImmersive() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
      return
    }
    if (document.documentElement.classList.contains('quran-immersive')) {
      document.documentElement.classList.remove('quran-immersive')
      return
    }
    const el = readerMainRef.current
    if (el?.requestFullscreen) {
      // iPhones reject element fullscreen — fall back to an immersive
      // fixed overlay so the experience still works everywhere.
      el.requestFullscreen().catch(() => {
        document.documentElement.classList.add('quran-immersive')
      })
    } else {
      document.documentElement.classList.add('quran-immersive')
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') document.documentElement.classList.remove('quran-immersive')
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.documentElement.classList.remove('quran-immersive')
    }
  }, [])

  /* ----- renderBook – flowing mushaf paragraph (all ayahs together) ----- */
  const toArabicIndic = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
  const renderBook = (data: any) => (
    <div className="quran-book" dir="rtl">
      <p className="quran-book-text" style={{ fontSize: arabicSize }}>
        {data.ayahs.map((a: any) => (
          <span key={a.number} data-ayah={a.number}
                className={`quran-book-ayah${nowPlaying === a.number ? ' is-playing' : ''}`}>
            {a.text_uthmani}{' '}
            <button type="button" className="quran-ayah-end" onClick={() => playAyah(a)}
                    aria-label={`Play ayah ${a.number}`} title={`Play ayah ${a.number}`}>
              ۝ {toArabicIndic(a.number)}
            </button>{' '}
          </span>
        ))}
      </p>
      {prefs.layout !== 'arabic' && (
        <div className="quran-book-translations" dir="ltr">
          {data.ayahs.map((a: any) => {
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

  /* ----- UI ----- */
  return (
    <div className="quran-layout islam-fade">
      <aside className="quran-rail" aria-label="Surah list">
        <div className="quran-rail-head">
          <label className="islam-input" style={{ height: 38 }}>
            <Icon name="search" size={15} />
            <input
              value={railQuery || ''} onChange={(e) => setRailQuery(e.target.value)}
              placeholder="Find a surah…" aria-label="Find a surah" />
          </label>
        </div>
        <div className="quran-rail-list" ref={railListRef} onScroll={rememberRailScroll}>
          {(surahs.data?.results ?? []).filter((s: any) => !railQuery || (s.name_translit || '').toLowerCase().includes(railQuery.toLowerCase()) || (s.name_en || '').toLowerCase().includes(railQuery.toLowerCase())).map((s) => (
            <Link
              key={s.number}
              to={`/islam/quran/${s.number}`}
              className={`quran-rail-item${s.number === number ? ' is-active' : ''}`}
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

      <main ref={readerMainRef} className={`${viewClassMap[prefs.viewMode]} qstyle-${prefs.style}`} aria-label="Quran text">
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
                            onClick={() => setLayout(v)}>{l}</button>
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
                    <Icon name="play" size={13} /> Playback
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

          {showPlayback && (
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
          )}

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
                    ? renderBook(detail.data)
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
