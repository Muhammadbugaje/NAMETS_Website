import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import { useAuth } from '../../lib/auth'
import Icon from './Icon'

/**
 * Guided memorization session for today's chunk of a surah plan:
 * word-by-word highlighting while the reciter reads, repeat-each-ayah
 * practice, tick off ayahs as you recite them from memory, then bank
 * the chunk for XP. Layout mirrors the reader's Cards/Book styles.
 */
export default function MemorizePage() {
  const { surah } = useParams()
  const number = Math.min(114, Math.max(1, Number(surah) || 1))
  const { user } = useAuth()
  const plansQuery = useCachedData('islam:memorize-plans', () => apiIslam.memorizePlans())
  const detail = useCachedData(
    `islam:surah:${number}:en.saheeh:`,
    () => apiIslam.surah(number, 'en.saheeh'),
  )
  const reciters = useCachedData('islam:reciters', () => apiIslam.reciters())
  const audioBase = reciters.data?.base || 'https://cdn.islamic.network/quran/audio/128'
  const [reciter] = useState<string>(() => {
    try { return localStorage.getItem('islam:reciter') || 'ar.alafasy' } catch { return 'ar.alafasy' }
  })

  const plan = plansQuery.data?.results?.find((p) => p.surah === number && p.is_active)
  const [checked, setChecked] = useState<Set<number>>(new Set())
  const [playing, setPlaying] = useState<number | null>(null)
  const [wordIdx, setWordIdx] = useState(-1)
  const [repeat, setRepeat] = useState(3)
  const [layout, setLayout] = useState<'cards' | 'book'>('cards')
  const [doneMsg, setDoneMsg] = useState('')
  const [justBanked, setJustBanked] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const playCountRef = useRef(0)
  const timerRef = useRef(0)
  const celebrateTimer = useRef(0)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  const chunkAyahs = useMemo(() => {
    if (justBanked || !detail.data || !plan?.today_range) return []
    const [lo, hi] = plan.today_range
    return detail.data.ayahs.filter((a: any) => a.number >= lo && a.number <= hi)
  }, [detail.data, plan, justBanked])

  useEffect(() => () => {
    window.clearInterval(timerRef.current)
    window.clearTimeout(celebrateTimer.current)
    audioRef.current?.pause()
  }, [])

  function wordsOf(a: any): string[] {
    return (a.text_uthmani || '').split(/\s+/).filter(Boolean)
  }

  function stopAudio() {
    window.clearInterval(timerRef.current)
    audioRef.current?.pause()
    setPlaying(null)
    setWordIdx(-1)
  }

  function playAyah(a: any) {
    const el = audioRef.current
    if (!el) return
    if (playing === a.number) { stopAudio(); return }
    window.clearInterval(timerRef.current)
    playCountRef.current = 0
    setPlaying(a.number)
    setWordIdx(0)
    el.src = `${audioBase}/${reciter}/${a.global}.mp3`
    el.playbackRate = 1
    el.play().catch(() => { setPlaying(null) })
    const words = wordsOf(a)
    const weights = words.map((w) => w.length)
    const total = weights.reduce((x, y) => x + y, 0) || 1
    timerRef.current = window.setInterval(() => {
      if (!el.duration || Number.isNaN(el.duration)) return
      const target = (el.currentTime / el.duration) * total
      let acc = 0
      let idx = words.length - 1
      for (let i = 0; i < weights.length; i++) {
        acc += weights[i]
        if (target <= acc) { idx = i; break }
      }
      setWordIdx(idx)
    }, 110)
  }

  function onEnded(a: any) {
    playCountRef.current += 1
    const el = audioRef.current
    if (el && playCountRef.current < repeat) {
      el.currentTime = 0
      setWordIdx(0)
      el.play().catch(() => {})
      return
    }
    stopAudio()
    void a
  }

  function toggleChecked(n: number) {
    setChecked((prev) => {
      const next = new Set(prev)
      if (next.has(n)) next.delete(n)
      else next.add(n)
      return next
    })
  }

  async function completeChunk() {
    if (!plan?.today_range) return
    const [lo, hi] = plan.today_range
    const result = await apiIslam.updateMemorizationProgress(plan.id, lo, hi).catch(() => null)
    if (result) {
      setJustBanked(true)
      setChecked(new Set())
      setDoneMsg(
        result.added_ayahs > 0
          ? `Masha Allah! Chunk complete — +${result.awarded_xp} XP. ${result.pct >= 100 ? 'Surah finished!' : 'See you tomorrow for the next chunk.'}`
          : 'Already banked — Masha Allah, keep going.',
      )
      setCelebrate(true)
      window.clearTimeout(celebrateTimer.current)
      celebrateTimer.current = window.setTimeout(() => setCelebrate(false), 1400)
    }
  }

  function toggleImmersive() {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return }
    if (document.documentElement.classList.contains('quran-immersive')) {
      document.documentElement.classList.remove('quran-immersive')
      return
    }
    const el = wrapRef.current
    if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => document.documentElement.classList.add('quran-immersive'))
    } else {
      document.documentElement.classList.add('quran-immersive')
    }
  }

  if (!user) {
    return (
      <div className="islam-fade">
        <div className="islam-empty">
          <strong>Sign in to start memorizing</strong>
          <p>Your plan, progress and XP are saved to your profile.</p>
          <Link to="/login" className="islam-btn primary">Sign in</Link>
        </div>
      </div>
    )
  }

  if (plansQuery.loading && !plansQuery.data) {
    return <div className="islam-fade"><div className="skeleton" style={{ height: 180 }} /></div>
  }

  if (!plan) {
    return (
      <div className="islam-fade">
        <div className="islam-empty">
          <strong>No active plan for this surah yet</strong>
          <p>Open the surah and tap <b>Learn</b> to choose your pace — beginner, intermediate or experienced.</p>
          <Link to={`/islam/quran/${number}`} className="islam-btn primary">
            <Icon name="graduation" size={15} /> Open Surah {number}
          </Link>
        </div>
      </div>
    )
  }

  const allChecked = chunkAyahs.length > 0 && chunkAyahs.every((a: any) => checked.has(a.number))

  return (
    <div className="islam-fade memorize-wrap" ref={wrapRef}>
      <header style={{ marginBottom: 16 }}>
        <span className="islam-hero-kicker">Memorization · {plan.pace} pace · ~{plan.chunk_size} ayahs a day</span>
        <h2 style={{ margin: '6px 0 4px', fontSize: 26 }}>
          {plan.surah_name} <span className="muted" style={{ fontSize: 15 }}>({plan.completed_ayahs}/{plan.total_verses} · {plan.pct}%)</span>
        </h2>
        {plan.today_range ? (
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            Today: ayahs {plan.today_range[0]}–{plan.today_range[1]}. Listen word by word, repeat aloud, then tick each ayah.
          </p>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>Plan complete — Masha Allah! Review any ayah, or start another surah.</p>
        )}
      </header>

      <div className="quran-toolbar" style={{ marginTop: 0 }}>
        <div className="quran-tool">
          <span>Layout</span>
          <div className="quran-seg">
            <button type="button" aria-pressed={layout === 'cards'} className={layout === 'cards' ? 'active' : ''} onClick={() => setLayout('cards')}>Cards</button>
            <button type="button" aria-pressed={layout === 'book'} className={layout === 'book' ? 'active' : ''} onClick={() => setLayout('book')}>Book</button>
          </div>
        </div>
        <div className="quran-tool">
          <span>Repeat each ayah</span>
          <div className="quran-seg">
            {([1, 2, 3, 5, 10] as const).map((v) => (
              <button key={v} type="button" aria-pressed={repeat === v}
                      className={repeat === v ? 'active' : ''}
                      onClick={() => setRepeat(v)}>{v}×</button>
            ))}
          </div>
        </div>
        <div className="quran-tool quran-tool-actions">
          <span>Session</span>
          <div className="quran-seg">
            <button type="button" onClick={toggleImmersive}>
              <Icon name="expand" size={13} /> Immerse
            </button>
            <Link to={`/islam/quran/${number}`} className="islam-chip">Open in reader</Link>
          </div>
        </div>
      </div>

      {detail.loading && <div className="skeleton" style={{ height: 160, marginBottom: 14 }} />}

      {!plan.today_range && !detail.loading && (
        <div className="islam-empty">
          <strong>Surah plan complete 🎉</strong>
          <p>Review your verses any time, or begin another surah from the Quran reader.</p>
        </div>
      )}

      {layout === 'book' && plan.today_range ? (
        <div className="quran-book" dir="rtl">
          <p className="quran-book-text" style={{ fontSize: 27 }}>
            {chunkAyahs.map((a: any) => (
              <span key={a.number} className={`quran-book-ayah${playing === a.number ? ' is-playing' : ''}`}>
                {wordsOf(a).map((w: string, i: number) => (
                  <span key={i} className={`mem-word${playing === a.number && wordIdx === i ? ' is-on' : ''}`}>{w} </span>
                ))}
                <button type="button" className="quran-ayah-end" onClick={() => playAyah(a)}
                        aria-label={`Play ayah ${a.number}`}>۝ {a.number}</button>{' '}
              </span>
            ))}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {chunkAyahs.map((a: any) => (
            <article key={a.number} className={`quran-ayah${playing === a.number ? ' is-playing' : ''}`}>
              <div className="quran-ayah-top">
                <span className="quran-ayah-num"><b>{a.number}</b></span>
                <div className="quran-ayah-actions">
                  <button type="button" onClick={() => playAyah(a)}
                          aria-label={playing === a.number ? 'Stop recitation' : `Play ayah ${a.number}`}>
                    <Icon name={playing === a.number ? 'pause' : 'play'} size={15} />
                  </button>
                  <label className="mem-check">
                    <input type="checkbox" checked={checked.has(a.number)}
                           onChange={() => toggleChecked(a.number)} />
                    <span>I recited this</span>
                  </label>
                </div>
              </div>
              <div className="mem-words" dir="rtl">
                {wordsOf(a).map((w: string, i: number) => (
                  <span key={i} className={`mem-word${playing === a.number && wordIdx === i ? ' is-on' : ''}`}>{w}</span>
                ))}
              </div>
              {a.translations?.[0]?.text && (
                <div className="translation">
                  <span className="edition">{a.translations[0].name}</span>
                  {a.translations[0].text}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {plan.today_range && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 18 }}>
          <button type="button" className="islam-btn primary" disabled={!allChecked} onClick={completeChunk}>
            <Icon name="check" size={15} /> Complete today's chunk
          </button>
          <span className="quran-tool-note">
            {checked.size}/{chunkAyahs.length} ayahs recited{allChecked ? ' — Masha Allah, bank it!' : ''}
          </span>
        </div>
      )}

      {doneMsg && <p className="quran-tool-note" role="status" style={{ marginTop: 12, fontSize: 14 }}>{doneMsg}</p>}

      <audio ref={audioRef} preload="none"
             onEnded={() => { const a = chunkAyahs.find((x: any) => x.number === playing); if (a) onEnded(a) }} />
      {celebrate && (
        <div className="masha-overlay" aria-hidden="true">
          <div className="masha-text">Masha Allah!</div>
        </div>
      )}
    </div>
  )
}
