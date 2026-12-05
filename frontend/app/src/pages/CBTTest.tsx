import { FormEvent, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CBTHomeFull, apiCBTFull } from '../lib/api'
import { useCachedData } from '../lib/cache'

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

  const o = data?.options

  async function start(e: FormEvent) {
    e.preventDefault()
    const body = new URLSearchParams({ course, count: String(count) })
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
      setMessage('Could not start the test. Please sign in on the main site and try again.')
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
              {o ? `${o.min_count}–${o.max_count} questions · ${o.default_minutes} minutes by default` : ''}
            </p>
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
