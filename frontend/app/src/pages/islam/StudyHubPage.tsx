import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCachedData } from '../../lib/cache'
import { apiIslam } from '../../lib/islam'
import { useAuth } from '../../lib/auth'
import Icon from './Icon'
import ListenButton from './ListenButton'

/**
 * Study Hub — the guide's 210 modules in 6 levels (§18): adaptive
 * placement test (30q), per-level progress saved to the profile,
 * 20-question level exams (16 to pass) with course-completion
 * certificates, and links into every lesson, the Qur'an/Hadith
 * libraries, and the Prophets/Sirah experiences.
 */
const LEVEL_META: Record<number, { name: string; blurb: string; color: string }> = {
  1: { name: 'Foundations', blurb: 'What Islam is and how its daily life works', color: '#2d7d5a' },
  2: { name: 'Beliefs', blurb: 'God, angels, books, messengers, the Last Day, decree', color: '#7a6a3a' },
  3: { name: 'Worship & Daily Life', blurb: 'Purification, prayer, fasting, charity, family', color: '#1f6f9f' },
  4: { name: 'The Qur’an', blurb: 'Revelation, compilation, recitation, tafsir', color: '#6d5bd0' },
  5: { name: 'The Prophets', blurb: 'Why prophets were sent — and their stories', color: '#b07d1e' },
  6: { name: 'History & Civilization', blurb: 'From Arabia to Hausaland: 1,400 years', color: '#8a5a7a' },
}

interface PlacementState {
  level: number
  asked: number
  perLevel: Record<number, { correct: number; total: number }>
  current: { id: number; text: string; options: string[]; order: number } | null
  done: boolean
  placed: number | null
  nextLevel: number | null
}

function placementLevel(perLevel: Record<number, { correct: number; total: number }>): number {
  let best = 1
  let found = false
  for (let lvl = 1; lvl <= 6; lvl++) {
    const s = perLevel[lvl]
    if (s && s.total >= 4 && s.correct >= 3) { best = lvl; found = true }
  }
  return found ? best : 1
}

export function StudyHubPage() {
  const { user } = useAuth()
  const paths = useCachedData('islam:paths', apiIslam.paths)
  const progress = useCachedData('islam:progress-hub', () => apiIslam.progress())
  const modules = useMemo(() => {
    return (paths.data?.results ?? [])
      .filter((p) => p.slug.startsWith('study-level-'))
      .sort((a, b) => a.slug.localeCompare(b.slug))
  }, [paths.data])

  const completedUnits = useMemo(() => new Set(progress.data?.completed_units ?? []), [progress.data])
  const [levelUnits, setLevelUnits] = useState<Record<string, number[]>>({})
  const [levelPreview, setLevelPreview] = useState<Record<string, string[]>>({})
  useEffect(() => {
    modules.forEach((p) => {
      if (levelUnits[p.slug]) return
      void apiIslam.path(p.slug).then((detail) => {
        const units = detail.modules[0]?.units ?? []
        const ids = units.map((u: { id: number }) => u.id)
        setLevelUnits((cur) => ({ ...cur, [p.slug]: ids }))
        setLevelPreview((cur) => ({ ...cur, [p.slug]: units.slice(0, 3).map((u: { title: string }) => u.title) }))
      }).catch(() => {})
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modules])
  const certificates = progress.data?.certificates ?? []

  return (
    <div className="islam-fade studyhub">
      <header className="studyhub-hero">
        <span className="islam-eyebrow">Study Hub · 204 lessons · 6 levels</span>
        <h2>Learn Islam, level by level</h2>
        <p>
          From complete newcomer to confident student: six levels, 204 lessons, a placement test
          that finds your starting point, exams and certificates along the way — every claim
          labelled Qur&apos;an, ḥadīth or tradition. Your progress, XP and certificates save to your
          profile{user ? '' : ' (sign in to save)'}.
        </p>
        <div className="studyhub-hero-actions">
          <a href="#placement" className="islam-btn primary"><Icon name="compass" size={15} /> Take the placement test</a>
          <ListenButton
            className="islam-btn ghost light"
            label="Listen to the guide"
            text={`Welcome to the Study Hub. Six levels, two hundred and four lessons, from Foundations to History and Civilization. Level one, Foundations: what Islam is and how its daily life works. Level two, Beliefs: God, angels, books, messengers, the Last Day and decree. Level three, Worship and Daily Life: purification, prayer, fasting, charity and family. Level four, the Quran: revelation, compilation, recitation and tafsir. Level five, the Prophets: why prophets were sent, and their stories. Level six, History and Civilization: from Arabia to Hausaland, fourteen hundred years. Take the placement test to find your starting point, then work through each level, sit the twenty-question exam, and earn a certificate. Every claim is labelled Quran, hadith or tradition, and your progress saves to your profile.`}
          />
          <Link to="/islam/prophets" className="islam-btn ghost light"><Icon name="users" size={15} /> 25 Prophets</Link>
          <Link to="/islam/sirah" className="islam-btn ghost light"><Icon name="route" size={15} /> Seerah timeline</Link>
        </div>
        {user && progress.data && (
          <div className="studyhub-stats" aria-label="Your progress">
            <span><b>{progress.data.xp}</b> XP</span>
            <span><b>Level {progress.data.level}</b></span>
            <span><b>{progress.data.streak} day streak</b></span>
            <span><b>{completedUnits.size}</b> lessons complete</span>
            <span><b>{certificates.length}</b> certificate(s)</span>
          </div>
        )}
      </header>

      {paths.loading && <div className="skeleton" style={{ height: 220 }} />}

      <div className="studyhub-levels">
        {modules.map((p) => {
          const lvl = Number(p.slug.replace('study-level-', '')) || 0
          const meta = LEVEL_META[lvl]
          const module0 = p.modules[0]
          const unitIds = levelUnits[p.slug] ?? []
          const doneCount = unitIds.filter((id) => completedUnits.has(id)).length
          const pct = unitIds.length ? Math.round((doneCount / unitIds.length) * 100) : 0
          const cert = certificates.find((c) => String((c as { metadata?: { study_level?: number } }).metadata?.study_level ?? '') === String(lvl))
          return (
            <article key={p.slug} className="studyhub-level-card namets-glass-soft" style={{ ['--lvl' as string]: meta?.color ?? '#2d7d5a' }}>
              <div className="studyhub-level-top">
                <span className="studyhub-level-num">Level {lvl}</span>
                {cert && <span className="islam-chip gold">🎓 Certificate {cert.number}</span>}
              </div>
              <h3>{p.title.replace(/^Level \d+:\s*/, '')}</h3>
              <p>{meta?.blurb ?? p.description_md}</p>
              <div className="studyhub-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Level ${lvl} progress`}>
                <i style={{ width: `${pct}%` }} />
              </div>
              <span className="studyhub-level-meta">{doneCount}/{unitIds.length} lessons · {pct}%</span>
              {(levelPreview[p.slug]?.length ?? 0) > 0 && (
                <ul className="studyhub-topics" aria-label={`First lessons in Level ${lvl}`}>
                  {levelPreview[p.slug].map((t) => <li key={t}><Icon name="check" size={11} /> {t}</li>)}
                  <li className="studyhub-topics-more">+ {(unitIds.length - 3) > 0 ? unitIds.length - 3 : 0} more lessons</li>
                </ul>
              )}
              <div className="studyhub-level-actions">
                <Link to={`/islam/learn/${p.slug}`} className="islam-btn primary">
                  <Icon name="play" size={14} /> {doneCount > 0 ? 'Continue level' : 'Start level'}
                </Link>
                <Link to={`/islam/learn/${p.slug}#exam`} className="islam-btn ghost">Exam (16/20)</Link>
              </div>
            </article>
          )
        })}
      </div>

      {!paths.loading && modules.length === 0 && (
        <div className="islam-empty">
          <strong>The Study Hub is being prepared</strong>
          <p>Run <code>python3 manage.py seed_study_hub</code> to plant all 210 modules.</p>
        </div>
      )}

      <section id="placement" className="studyhub-placement namets-glass-soft" aria-label="Placement test">
        <h3><Icon name="compass" size={17} /> Find your starting level</h3>
        <p className="studyhub-note">
          Thirty questions, adapting as you answer — right answers climb a level, wrong ones step
          down. Your placement is the highest level where you get 3 of 4 right. You can always
          override it afterwards.
        </p>
        {user ? <PlacementTest onPlaced={() => { /* progress refreshes on next visit */ }} /> : (
          <p><Link to="/login" className="islam-btn primary">Sign in to take the placement test</Link></p>
        )}
      </section>

      {certificates.length > 0 && (
        <section className="studyhub-certs" aria-label="Your certificates">
          <h3>Your certificates</h3>
          <div className="studyhub-cert-grid">
            {certificates.map((c) => (
              <article key={c.id} className="studyhub-cert namets-glass">
                <span aria-hidden="true">🎓</span>
                <div>
                  <strong>{c.number}</strong>
                  <small>{c.path || `Level ${(c as { metadata?: { study_level?: number } }).metadata?.study_level ?? ''}`} · course completion · {c.status}</small>
                </div>
              </article>
            ))}
          </div>
          <p className="studyhub-note">Certificates confirm course completion only — they make no claim to religious authority.</p>
        </section>
      )}
    </div>
  )
}

function PlacementTest({ onPlaced }: { onPlaced?: () => void }) {
  const [st, setSt] = useState<PlacementState>({
    level: 3, asked: 0, perLevel: {}, current: null, done: false, placed: null, nextLevel: null,
  })
  const [picked, setPicked] = useState<number | null>(null)
  const [revealed, setRevealed] = useState<{ correct: boolean; correctIndex: number; explanation: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [overrideLevel, setOverrideLevel] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function fetchQ(level: number, perLevel: PlacementState['perLevel'], asked: number) {
    setBusy(true); setError(''); setPicked(null); setRevealed(null)
    try {
      const r = await apiIslam.placementQuestion(level)
      if (!r.question) throw new Error('no questions')
      setSt({ level, asked, perLevel, current: r.question, done: false, placed: null, nextLevel: null })
    } catch (e) {
      setError('Placement questions are not seeded yet — run seed_study_hub.')
      setSt((s) => ({ ...s, current: null, done: true }))
      void e
    } finally { setBusy(false) }
  }

  useEffect(() => {
    if (!st.current && !st.done && st.asked === 0) void fetchQ(3, {}, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function answer(idx: number) {
    if (!st.current || revealed) return
    setPicked(idx)
    setBusy(true)
    try {
      const r = await apiIslam.placementAnswer(st.current.id, idx, st.level)
      setRevealed({ correct: r.correct, correctIndex: r.correct_index, explanation: r.explanation })
      const perLevel = { ...st.perLevel }
      const cur = perLevel[st.level] ?? { correct: 0, total: 0 }
      perLevel[st.level] = { correct: cur.correct + (r.correct ? 1 : 0), total: cur.total + 1 }
      const asked = st.asked + 1
      const done = asked >= 30
      const placed = done ? placementLevel(perLevel) : null
      setSt({ ...st, perLevel, asked, done, placed: placed ?? st.placed, nextLevel: r.next_level })
      if (done) onPlaced?.()
    } catch (e) {
      setError(String(e))
    } finally { setBusy(false) }
  }

  function nextQuestion() {
    if (!st.nextLevel || st.done) return
    void fetchQ(st.nextLevel, st.perLevel, st.asked)
  }

  if (error && !st.current) return <p className="studyhub-error" role="alert">{error}</p>

  if (st.done) {
    const lvl = overrideLevel ?? st.placed ?? 1
    return (
      <div className="placement-done" role="status">
        <span className="placement-done-badge">Placement complete</span>
        <p className="placement-big">Start at <b>Level {st.placed ?? 1}</b></p>
        <p className="studyhub-note">{LEVEL_META[st.placed ?? 1]?.name} — {LEVEL_META[st.placed ?? 1]?.blurb}. You can start exactly there, or override below.</p>
        <div className="quran-seg" role="group" aria-label="Override starting level">
          {[1, 2, 3, 4, 5, 6].map((l) => (
            <button key={l} type="button" aria-pressed={lvl === l} className={lvl === l ? 'active' : ''}
                    onClick={() => setOverrideLevel(l)}>{l}</button>
          ))}
        </div>
        <div className="studyhub-row">
          <Link to={`/islam/learn/study-level-${lvl}`} className="islam-btn primary">Start Level {lvl}: {LEVEL_META[lvl]?.name}</Link>
          <button type="button" className="islam-btn ghost"
                  onClick={() => { setSt({ level: 3, asked: 0, perLevel: {}, current: null, done: false, placed: null, nextLevel: null }); void fetchQ(3, {}, 0) }}>
            Retake placement
          </button>
        </div>
      </div>
    )
  }

  if (!st.current) return <p className="studyhub-note">Preparing your first question…</p>

  return (
    <div className="placement-run">
      <div className="placement-meta">
        <span>Question {st.asked + 1} of 30</span>
        <span>·</span>
        <span>Testing at Level {st.level}</span>
        <span>·</span>
        <span>Correct so far: {Object.values(st.perLevel).reduce((n, s) => n + s.correct, 0)}</span>
      </div>
      <div className="studyhub-bar" role="progressbar" aria-valuenow={st.asked} aria-valuemin={0} aria-valuemax={30}>
        <i style={{ width: `${(st.asked / 30) * 100}%` }} />
      </div>
      <fieldset className="placement-q">
        <legend>{st.current.text}</legend>
        <div className="placement-opts">
          {st.current.options.map((o: string, i: number) => {
            const isPicked = picked === i
            const isRight = revealed && i === revealed.correctIndex
            const isWrongPick = revealed && isPicked && !revealed.correct
            return (
              <button key={i} type="button" disabled={!!revealed || busy}
                      className={`placement-opt${isPicked ? ' picked' : ''}${isRight ? ' right' : ''}${isWrongPick ? ' wrong' : ''}`}
                      onClick={() => void answer(i)}>
                <b>{'ABCD'[i]}</b> {o}
              </button>
            )
          })}
        </div>
      </fieldset>
      {revealed && (
        <div className={`placement-reveal ${revealed.correct ? 'ok' : 'bad'}`} role="status">
          <strong>{revealed.correct ? '✓ Correct' : 'Not quite'}</strong>
          <p>{revealed.explanation}</p>
          {!st.done ? (
            <button type="button" className="islam-btn primary placement-next" onClick={nextQuestion} disabled={busy}>
              Next question <Icon name="arrow-right" size={16} />
            </button>
          ) : (
            <span className="placement-finishing">Working out your level…</span>
          )}
        </div>
      )}
    </div>
  )
}
