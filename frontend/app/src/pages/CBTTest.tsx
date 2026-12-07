import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CBTHomeFull, apiCBTFull } from '../lib/api'
import { useCachedData } from '../lib/cache'
import { useAuth } from '../lib/auth'
import { apiProfile } from '../lib/api'

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

export default function CBTTest() {
  const { courseId } = useParams()
  const { data } = useCachedData<CBTHomeFull>('cbt', apiCBTFull)
  const [course, setCourse] = useState(String(courseId || ''))
  const [difficulty, setDifficulty] = useState('mixed')
  const [count, setCount] = useState(10)
  const [message, setMessage] = useState('')
  const [studentName, setStudentName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const { user } = useAuth()

  const o = data?.options

  useEffect(() => {
    if (!user) return
    setStudentEmail((cur) => cur || user.email || '')
    const metaName = (user.user_metadata?.full_name as string) || ''
    if (metaName) setStudentName((cur) => cur || metaName)
    apiProfile().then((d) => {
      if (d.profile.full_name) setStudentName((cur) => cur || d.profile.full_name)
      if (d.profile.email) setStudentEmail((cur) => cur || d.profile.email)
    }).catch(() => {})
  }, [user])

  const perQuestion = o?.timing_mode === 'per_question'
  const perSeconds = difficulty === 'easy' ? (o?.seconds_easy ?? 30)
    : difficulty === 'hard' ? (o?.seconds_hard ?? 90)
    : difficulty === 'medium' ? (o?.seconds_medium ?? 60)
    : Math.round(((o?.seconds_easy ?? 30) + (o?.seconds_medium ?? 60) + (o?.seconds_hard ?? 90)) / 3)
  const estSeconds = perQuestion ? perSeconds * Math.max(0, count || 0) : (o?.default_minutes ?? 20) * 60
  const estText = perQuestion
    ? `~${Math.floor(estSeconds / 60)} min${estSeconds % 60 ? ` ${estSeconds % 60}s` : ''} (${perSeconds}s per ${difficulty} question)`
    : `${o?.default_minutes ?? 20} minutes total (fixed)`

  async function start(e: FormEvent) {
    e.preventDefault()
    const body = new URLSearchParams({
      course,
      num_questions: String(count),
      student_name: studentName.trim(),
      student_email: studentEmail.trim(),
    })
    if (o?.allow_difficulty) body.append('difficulty', difficulty)
    const res = await fetch('/academics/cbt/start/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body,
      redirect: 'manual',
    })
    if (res.type === 'opaqueredirect' || res.status === 302) {
      // The exam engine (timer, anti-cheat) lives in Django; go there.
      window.location.href = '/academics/cbt/'
    } else {
      setMessage('Could not start the test. Please add your name and email above and try again.')
    }
  }

  return (
    <div className="setup-page">
      <div className="setup-progress">
        <span className="sp-step done"><span className="num">✓</span> Home</span>
        <span className="sp-divider active"></span>
        <span className="sp-step active"><span className="num">2</span> Setup</span>
        <span className="sp-divider"></span>
        <span className="sp-step"><span className="num">3</span> Test</span>
        <span className="sp-divider"></span>
        <span className="sp-step"><span className="num">4</span> Results</span>
      </div>

      <div className="setup-card">
        <div className="setup-head">
          <span className="badge">Step 2 of 4</span>
          <h1>Set Up Your Test</h1>
          <p>Choose your preferences. Every test is unique — questions are randomized.</p>
          {o?.pre_test_verse && <p className="text-muted">{o.pre_test_verse}</p>}
        </div>

        <form onSubmit={start}>
          <div className="setup-section">
            <div className="sec-label"><i className="fas fa-book"></i> Choose a Course</div>
            <div className="course-picker">
              {data?.courses.map((c) => (
                <label key={c.id} className={`course-radio ${course === c.slug ? 'selected' : ''}`}>
                  <input type="radio" name="course" value={c.slug} required
                         checked={course === c.slug}
                         onChange={() => setCourse(c.slug)} />
                  <span className="cr-icon">{c.icon || '📘'}</span>
                  <div className="cr-info">
                    <div className="cr-name">{c.name}</div>
                    <div className="cr-meta">{c.questions} questions</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {o?.allow_difficulty && (
            <div className="setup-section">
              <div className="sec-label"><i className="fas fa-sliders-h"></i> Difficulty</div>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                <option value="mixed">Mixed</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          )}

          <div className="setup-section">
            <div className="sec-label"><i className="fas fa-list-ol"></i> Number of Questions</div>
            <input type="number" value={count} min={o?.min_count ?? 5} max={o?.max_count ?? 30}
                   onChange={(e) => setCount(Number(e.target.value))} />
            <p className="cr-meta">
              {o ? `${o.min_count}–${o.max_count} questions · ${perQuestion ? `time allocated per question (${perSeconds}s for ${difficulty})` : `${o.default_minutes} minutes fixed total`}` : ''}
            </p>
            {o && (
              <p className="subscription-note" style={{ marginTop: 8 }}>
                ⏱ Estimated time: <strong>{estText}</strong>
                {perQuestion ? ' — half the questions at half the time.' : ''}
              </p>
            )}
          </div>

          <div className="setup-section">
            <div className="sec-label"><i className="fas fa-user"></i> Your Details</div>
            <div className="auth-field" style={{ marginBottom: 10 }}>
              <label htmlFor="cbt-name">Full name</label>
              <input id="cbt-name" autoComplete="name" required placeholder="Your full name"
                     value={studentName} onChange={(e) => setStudentName(e.target.value)} />
            </div>
            <div className="auth-field">
              <label htmlFor="cbt-email">Email address</label>
              <input id="cbt-email" type="email" autoComplete="email" required placeholder="you@example.com"
                     value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} />
            </div>
          </div>

          {o?.pre_test_message && <p className="subscription-note">{o.pre_test_message}</p>}
          <button type="submit" className="btn btn-primary">Start Test →</button>
          {message && <p className="error">{message}</p>}
        </form>
      </div>
      <Link to="/academics/cbt" className="btn-back">← Back to CBT Home</Link>
    </div>
  )
}
