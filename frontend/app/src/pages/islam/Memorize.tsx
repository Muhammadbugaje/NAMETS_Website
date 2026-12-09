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
  const [learnMode, setLearnMode] = useState<'ayah' | 'word'>('ayah')
  const [learnSpeed, setLearnSpeed] = useState<number>(() => {
    try { return Number(localStorage.getItem('namets:learnSpeed')) || 1 } catch { return 1 }
  })
  const [wordRepeat, setWordRepeat] = useState<number>(() => {
    try { return Number(localStorage.getItem('namets:learnWordRepeat')) || 2 } catch { return 2 }
  })
  const [recState, setRecState] = useState<Record<number, { status: 'listening' | 'scored' | 'manual'; score?: number; passed?: boolean }>>({})
  const wordRef = useRef<{ words: string[]; weights: number[]; total: number; idx: number; repsLeft: number; starts: number[]; ends: number[] } | null>(null)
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

  useEffect(() => {
    try { localStorage.setItem('namets:learnSpeed', String(learnSpeed)) } catch { /* ignore */ }
  }, [learnSpeed])
  useEffect(() => {
    try { localStorage.setItem('namets:learnWordRepeat', String(wordRepeat)) } catch { /* ignore */ }
  }, [wordRepeat])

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
    wordRef.current = null
    audioRef.current?.pause()
    setPlaying(null)
    setWordIdx(-1)
  }

  function playWordByWord(a: any) {
    const el = audioRef.current
    if (!el) return
    stopAudio()
    const words = wordsOf(a)
    const weights = words.map((w) => w.length)
    const total = weights.reduce((x, y) => x + y, 0) || 1
    const starts: number[] = []
    const ends: number[] = []
    let acc = 0
    for (const w of weights) { starts.push(acc); acc += w; ends.push(acc) }
    wordRef.current = { words, weights, total, idx: 0, repsLeft: wordRepeat, starts, ends }
    setPlaying(a.number)
    setWordIdx(0)
    el.src = `${audioBase}/${reciter}/${a.global}.mp3`
    el.playbackRate = learnSpeed
    const seekToWord = () => {
      const st = wordRef.current
      if (!st || !el.duration || Number.isNaN(el.duration)) return
      el.currentTime = (st.starts[st.idx] / st.total) * el.duration
      el.play().catch(() => {})
    }
    el.onloadedmetadata = () => {
      seekToWord()
      window.clearInterval(timerRef.current)
      timerRef.current = window.setInterval(() => {
        const st = wordRef.current
        if (!st || !el.duration) return
        const posChars = (el.currentTime / el.duration) * st.total
        if (posChars >= st.ends[st.idx]) {
          el.pause()
          if (st.repsLeft > 1) {
            st.repsLeft -= 1
            el.currentTime = (st.starts[st.idx] / st.total) * el.duration
            el.play().catch(() => {})
          } else if (st.idx < st.words.length - 1) {
            st.idx += 1
            st.repsLeft = wordRepeat
            setWordIdx(st.idx)
            el.currentTime = (st.starts[st.idx] / st.total) * el.duration
            el.play().catch(() => {})
          } else {
            stopAudio()
          }
        } else {
          setWordIdx(st.idx)
        }
      }, 60)
    }
    el.play().catch(() => { setPlaying(null) })
  }

  function playAyah(a: any) {
    const el = audioRef.current
    if (!el) return
    if (playing === a.number) { stopAudio(); return }
    if (learnMode === 'word') { playWordByWord(a); return }
    window.clearInterval(timerRef.current)
    wordRef.current = null
    playCountRef.current = 0
    setPlaying(a.number)
    setWordIdx(0)
    el.src = `${audioBase}/${reciter}/${a.global}.mp3`
    el.playbackRate = learnSpeed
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
    if (wordRef.current) return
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

  function normalizeArabic(t: string): string {
    return t
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[إأآ]/g, 'ا')
      .replace(/\s+/g, ' ')
      .trim()
  }

  function recitationScore(spoken: string, expected: string): number {
    const exp = normalizeArabic(expected).split(' ').filter(Boolean)
    const got = normalizeArabic(spoken).split(' ').filter(Boolean)
    if (!exp.length) return 0
    const gotSet = new Set(got)
    const hits = exp.filter((w) => gotSet.has(w)).length
    const recall = hits / exp.length
    const precision = got.length ? hits / got.length : 0
    if (recall + precision === 0) return 0
    return Math.round((2 * recall * precision) / (recall + precision) * 100)
  }

  async function handleReciteScore(a: any, score: number) {
    const passed = score >= 70
    setRecState((m) => ({ ...m, [a.number]: { status: 'scored', score, passed } }))
    if (passed) {
      setChecked((prev) => new Set(prev).add(a.number))
      apiIslam.validateMemorization(number, a.number, score).catch(() => {})
    }
  }

  function startRecitation(a: any) {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } }))
      return
    }
    stopAudio()
    const rec = new SR()
    rec.lang = 'ar-SA'
    rec.interimResults = false
    rec.maxAlternatives = 1
    setRecState((m) => ({ ...m, [a.number]: { status: 'listening' } }))
    rec.onresult = (ev: any) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || ''
      void handleReciteScore(a, recitationScore(transcript, a.text_uthmani))
    }
    rec.onerror = () => {
      setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } }))
    }
    rec.onend = () => {
      setRecState((m) => (m[a.number]?.status === 'listening'
        ? { ...m, [a.number]: { status: 'manual' as const } }
        : m))
    }
    try { rec.start() } catch {
      setRecState((m) => ({ ...m, [a.number]: { status: 'manual' } }))
    }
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
        <div className="quran-tool">
          <span>Recitation style</span>
          <div className="quran-seg">
            <button type="button" aria-pressed={learnMode === 'ayah'} className={learnMode === 'ayah' ? 'active' : ''} onClick={() => setLearnMode('ayah')}>Whole ayah</button>
            <button type="button" aria-pressed={learnMode === 'word'} className={learnMode === 'word' ? 'active' : ''} onClick={() => setLearnMode('word')}>Word by word</button>
          </div>
        </div>
        <div className="quran-tool">
          <span>Speed</span>
          <div className="quran-seg">
            {([0.5, 0.75, 1, 1.25, 1.5] as const).map((v) => (
              <button key={v} type="button" aria-pressed={learnSpeed === v}
                      className={learnSpeed === v ? 'active' : ''}
                      onClick={() => setLearnSpeed(v)}>{v}×</button>
            ))}
          </div>
        </div>
        {learnMode === 'word' && (
          <div className="quran-tool">
            <span>Repeat each word</span>
            <div className="quran-seg">
              {([1, 2, 3, 5] as const).map((v) => (
                <button key={v} type="button" aria-pressed={wordRepeat === v}
                        className={wordRepeat === v ? 'active' : ''}
                        onClick={() => setWordRepeat(v)}>{v}×</button>
              ))}
            </div>
          </div>
        )}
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
                  <button type="button" onClick={() => startRecitation(a)}
                          aria-label={`Recite ayah ${a.number} aloud for checking`}
                          title="Recite aloud — checked in your browser (audio never leaves your device)">
                    <Icon name="mic" size={15} /> Recite
                  </button>
                  <label className="mem-check">
                    <input type="checkbox" checked={checked.has(a.number)}
                           onChange={() => toggleChecked(a.number)} />
                    <span>I can recite this</span>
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
              {recState[a.number]?.status === 'listening' && (
                <p className="mem-recite-status listening">Listening… recite the ayah aloud now.</p>
              )}
              {recState[a.number]?.status === 'scored' && recState[a.number].passed && (
                <p className="mem-recite-status pass">✓ Recited — {recState[a.number].score}% match. Masha Allah!</p>
              )}
              {recState[a.number]?.status === 'scored' && !recState[a.number].passed && (
                <p className="mem-recite-status retry">
                  {recState[a.number].score}% match — almost. Listen once more and try again,
                  or tick “I can recite this” if you still want to move on.
                </p>
              )}
              {checked.has(a.number) && recState[a.number]?.status !== 'scored' && (
                <p className="mem-recite-status manual">Marked by you — awaiting audio confirmation.</p>
              )}
              {recState[a.number]?.status === 'manual' && !checked.has(a.number) && (
                <p className="mem-recite-status manual">No microphone check available here — tick “I can recite this” when ready.</p>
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
