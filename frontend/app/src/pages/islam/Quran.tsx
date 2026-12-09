import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam, lastSurah, rememberPosition, rememberSurah, savedPosition } from '../../lib/islam'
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
function useQuranDisplay() {
  const prefKey = 'namets:quranDisplay'
  const defaultPrefs = {
    viewMode: 'page' as const, // 'page' | 'dual' | 'single' | 'modern'
    fontSize: 'm' as const,   // 's' | 'm' | 'l'
    layout: 'arabic' as const, // 'arabic' | 'arabic-translit' | 'arabic-translation' | 'translation-only'
    theme: 'auto' as const,    // 'auto' | 'light' | 'dark'
    showAyahNumbers: true,
    showTranslation: true,
    showTafsir: false,
  }

  const raw = localStorage.getItem(prefKey)
  const [prefs, setPrefs] = useState<typeof defaultPrefs>(() => {
    try {
      const parsed = raw ? JSON.parse(raw) : {}
      return { ...defaultPrefs, ...parsed }
    } catch {
      return { ...defaultPrefs }
    }
  })

  // persist immediately
  useEffect(() => localStorage.setItem(prefKey, JSON.stringify(prefs)), [prefs])

  const setPref = (k: keyof typeof defaultPrefs, v: typeof defaultPrefs[keyof typeof defaultPrefs]) =>
    setPrefs({ ...prefs, [k]: v })

  return { prefs, setPref, toggleView: (m: typeof defaultPrefs['viewMode']) => setPref('viewMode', m), setFont: (s: typeof defaultPrefs['fontSize']) => setPref('fontSize', s), setLayout: (l: typeof defaultPrefs['layout']) => setPref('layout', l), setTheme: (t: typeof defaultPrefs['theme']) => setPref('theme', t) }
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
  const { prefs, setPref, toggleView, setFont, setLayout, setTheme } = useQuranDisplay()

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
  const { copied, copy } = useCopy()
  const [font, setFontState] = useState<'s' | 'm' | 'l'>(() => {
    try { return (localStorage.getItem('islam:font-size') as 's' | 'm' | 'l') || 'm' } catch { return 'm' }
  })
  useEffect(() => {
    try { localStorage.setItem('islam:font-size', font) } catch { /* ignore */ }
  }, [font])

  /* ----- audio state ----- */
  const [nowPlaying, setNowPlaying] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [autoplay, setAutoplay] = useState(false)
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
    el.src = `${audioBase}/${reciter}/${ayah.global}.mp3`
    ;((async () => { await (paused ? el.pause() : el.play()); setPaused(false) })()).catch(() => {
      setNowPlaying(null); setAutoplay(false)
    })
  }, [nowPlaying, reciter, audioBase])

  function playAyah(a: any, auto = false) {
    if (nowPlaying === a.number) {
      const el = audioRef.current
      if (!el) return
      if (paused) { el.play().then(() => setPaused(false)).catch(() => {}); return }
      el.pause(); setPaused(true); return
    }
    setAutoplay(auto)
    setNowPlaying(a.number)
  }

  function onAudioEnded() {
    if (!autoplay) { setNowPlaying(null); return }
    const idx = ayahList.findIndex((a) => a.number === nowPlaying)
    const next = ayahList[idx + 1]
    if (next) setNowPlaying(next.number)
    else { setNowPlaying(null); setAutoplay(false) }
  }

  /* ----- display preferences effects ----- */
  useEffect(() => {
    // font size → root style (restore when leaving the reader)
    const map: Record<'s'|'m'|'l', number> = { s: 22, m: 30, l: 38 }
    const previous = document.documentElement.style.fontSize
    document.documentElement.style.fontSize = `${map[font]}px`
    return () => { document.documentElement.style.fontSize = previous }
  }, [font])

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

  /* ----- UI ----- */
  const arabicSize = font === 's' ? 22 : font === 'l' ? 38 : 30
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

      <div className="arabic" dir="rtl" style={{ fontSize: arabicSize }}>
        {a.text_uthmani}
      </div>

      {a.translations?.map((t: any) => (
        <div className="translation" key={t.edition}>
          <span className="edition">{t.name}</span>
          {t.text}
        </div>
      ))}
      {!a.translations?.length && (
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

      {/* Fullscreen button per-ayah */}
      <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
        <button
          type="button"
          className="btn-small"
          title="Fullscreen ayah"
          onClick={() => document.body.classList.toggle('fullscreen-ayah')}
          style={{ padding: '6px 10px', fontSize: 11, background: 'var(--is-surface-2)', border: '1px solid var(--is-border)', borderRadius: 6, color: 'var(--is-ink)' }}
        >
          FS
        </button>
      </div>
    </article>
  )

  /* ----- renderAyahDual – side-by-side view (experimental) ----- */
  const renderAyahDual = (a: any, i: number, ayahsList: any[]) => (
    <div className="quran-ayah" style={{ minHeight: 400, padding: 20, borderRadius: 12 }}>
      <div className="quran-ayah-top" style={{ flex: 0, marginBottom: 8 }}>
        <span className="quran-ayah-num">
          <b>{a.number}</b>
          {a.sajda && <span className="islam-chip gold">Sajda</span>}
        </span>
      </div>
      <div className="arabic" dir="rtl" style={{ fontSize: arabicSize }}>
        {a.text_uthmani}
      </div>
      {a.translations?.map((t: any) => (
        <div className="translation" key={t.edition}>
          <span className="edition">{t.name}</span>
          {t.text}
        </div>
      ))}
      {!a.translations?.length && (
        <div className="translation muted">
          <span className="edition">Translation</span>
          No translation available
        </div>
      )}

      <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
        <button
          type="button"
          className="btn-small"
          title="Fullscreen ayah"
          onClick={() => document.body.classList.toggle('fullscreen-ayah')}
          style={{ padding: '6px 10px', fontSize: 11, background: 'var(--is-surface-2)', border: '1px solid var(--is-border)', borderRadius: 6, color: 'var(--is-ink)' }}
        >
          FS
        </button>
      </div>
    </div>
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
        <div className="quran-rail-list">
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

      <main className={viewClassMap[prefs.viewMode]} aria-label="Quran text">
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

            <div className="quran-controls">
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--is-faint)', letterSpacing: '.08em', textTransform: 'uppercase' }}>
                Text size
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                {(['s', 'm', 'l'] as FontSize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setFontState(size)}
                    aria-pressed={font === size}
                    style={{
                      width: 36, height: 32, borderRadius: 8, border: '1px solid var(--is-border)',
                      background: font === size ? 'var(--is-emerald)' : 'var(--is-surface-2)',
                      color: font === size ? '#fff' : 'var(--is-ink)',
                      fontSize: size === 's' ? 11 : size === 'm' ? 13 : 15, fontWeight: 700,
                    }}
                  >A</button>
                ))}
              </div>
              <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--is-muted)' }}>
                {detail.data
                  ? `${total} ayahs · juz ${detail.data?.ayahs?.[0]?.juz ?? 1}–${detail.data?.ayahs?.[total - 1]?.juz ?? 1}`
                  : 'Loading…'}
              </span>
            </div>
          </div>
          </header>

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
                <div className="quran-surah-head">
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

                <div className="quran-controls">
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--is-faint)', letterSpacing: '.08em', textTransform: 'uppercase' }}>
                    Text size
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {(['s', 'm', 'l'] as FontSize[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setFontState(size)}
                        aria-pressed={font === size}
                        style={{
                          width: 36, height: 32, borderRadius: 8, border: '1px solid var(--is-border)',
                          background: font === size ? 'var(--is-emerald)' : 'var(--is-surface-2)',
                          color: font === size ? '#fff' : 'var(--is-ink)',
                          fontSize: size === 's' ? 11 : size === 'm' ? 13 : 15, fontWeight: 700,
                        }}
                      >A</button>
                    ))}
                  </div>
                  <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--is-muted)' }}>
                    {detail.data
                  ? `${total} ayahs · juz ${detail.data?.ayahs?.[0]?.juz ?? 1}–${detail.data?.ayahs?.[total - 1]?.juz ?? 1}`
                  : 'Loading…'}
                  </span>
                </div>

                {detail.data?.ayahs?.map((a: any, i: number) => renderAyahSingle(a, i))}
              </>
            )}
          </div>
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
