import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, apiHome, Course } from '../lib/api'
import { useCachedData } from '../lib/cache'
import EmptyState from '../components/EmptyState'
import { LEVEL_12_COURSES } from '../data/level12Courses'

const SCALES: Record<string, Record<string, number>> = {
  '5.0': { A: 5, B: 4, C: 3, D: 2, F: 0 },
  '4.0': { A: 4, B: 3, C: 2, D: 1, F: 0 },
}
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const

function GpaCalculator() {
  const [scaleKey, setScaleKey] = useState('5.0')
  const [custom, setCustom] = useState<Record<string, string>>({ A: '5.0', B: '4.0', C: '3.0', D: '2.0', E: '1.0', F: '0.0' })
  const [rows, setRows] = useState<{ name: string; code: string; units: string; grade: string }[]>([{ name: '', code: '', units: '3', grade: 'A' }])
  const [prevGpa, setPrevGpa] = useState('')
  const [prevUnits, setPrevUnits] = useState('')
  const [copied, setCopied] = useState(false)
  const [loadLevel, setLoadLevel] = useState(100)
  const [loadSem, setLoadSem] = useState(1)

  const points = useMemo(() => {
    if (scaleKey === 'custom') {
      const out: Record<string, number> = {}
      LETTERS.forEach((g) => { out[g] = Number(custom[g]) || 0 })
      return out
    }
    return SCALES[scaleKey] ?? SCALES['5.0']
  }, [scaleKey, custom])

  const result = useMemo(() => {
    let pts = 0
    let units = 0
    rows.forEach((r) => {
      const u = Number(r.units)
      const p = points[r.grade]
      if (Number.isFinite(u) && u > 0 && typeof p === 'number') {
        pts += u * p
        units += u
      }
    })
    const pu = Number(prevUnits)
    const pg = Number(prevGpa)
    if (Number.isFinite(pu) && pu > 0 && Number.isFinite(pg)) {
      pts += pu * pg
      units += pu
    }
    return units > 0 ? { gpa: pts / units, units, points: pts } : null
  }, [rows, points, prevGpa, prevUnits])

  const degreeClass = result
    ? result.gpa >= 4.5 ? 'First Class'
    : result.gpa >= 3.5 ? 'Second Class (Upper Division)'
    : result.gpa >= 2.4 ? 'Second Class (Lower Division)'
    : result.gpa >= 1.5 ? 'Third Class'
    : 'Below 1.50 — academic probation'
    : ''

  function setRow(i: number, patch: Partial<{ name: string; code: string; units: string; grade: string }>) {
    setRows((cur) => cur.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  }

  function loadCourses() {
    const list = LEVEL_12_COURSES.filter((c) => c.level === loadLevel && c.semester === loadSem)
    setRows(list.map((c) => ({
      name: c.title,
      code: c.code,
      units: c.units > 0 ? String(c.units) : '0',
      grade: 'A',
    })))
  }

  async function copyResults() {
    if (!result) return
    const lines = rows.map((r, i) =>
      `${r.code || `Course ${i + 1}`}${r.name ? ` — ${r.name}` : ''}: ${r.units || '0'} units · ${r.grade}`).join('\n')
    const text = `NAMETS CGPA Calculator\n${lines}\nTotal Units: ${result.units}\nCGPA: ${result.gpa.toFixed(2)} (${degreeClass})`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard unavailable */ }
  }

  return (
    <div className="gpa-calculator glass-card card-reveal">
      <div className="gpa-prefill">
        <label>
          <span className="card-meta">Level</span>
          <select className="gpa-input" value={loadLevel} onChange={(e) => setLoadLevel(Number(e.target.value))}>
            <option value={100}>Level 1 (100)</option>
            <option value={200}>Level 2 (200)</option>
          </select>
        </label>
        <label>
          <span className="card-meta">Semester</span>
          <select className="gpa-input" value={loadSem} onChange={(e) => setLoadSem(Number(e.target.value))}>
            <option value={1}>First Semester</option>
            <option value={2}>Second Semester</option>
          </select>
        </label>
        <button type="button" className="btn btn-primary btn-sm" onClick={loadCourses}>
          Load Level {loadLevel} · Semester {loadSem} courses
        </button>
        <span className="card-meta">Prefills course name, code &amp; credit units — just pick each grade.</span>
      </div>

      <div className="gpa-controls" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 16 }}>
        <label>
          <span className="card-meta">Grading Scale</span>
          <select className="gpa-input" value={scaleKey} onChange={(e) => setScaleKey(e.target.value)}>
            <option value="5.0">5.0 Scale (ABU)</option>
            <option value="4.0">4.0 Scale</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <span className="btn-row" style={{ margin: 0 }}>
          <button type="button" className="btn btn-secondary btn-sm"
                  onClick={() => setRows((cur) => [...cur, { name: '', code: '', units: '3', grade: 'A' }])}>+ Add Course</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={copyResults} disabled={!result}>
            {copied ? 'Copied ✓' : 'Copy Results'}
          </button>
        </span>
      </div>

      {scaleKey === 'custom' && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
          {LETTERS.map((g) => (
            <label key={g} style={{ width: 86 }}>
              <span className="card-meta">{g}</span>
              <input className="gpa-input" type="number" step="0.1" min="0" value={custom[g]}
                     onChange={(e) => setCustom((cur) => ({ ...cur, [g]: e.target.value }))} />
            </label>
          ))}
        </div>
      )}

      <div className="gpa-head-row" aria-hidden="true">
        <span>Course Name</span><span>Code</span><span>Units</span><span>Grade</span><span></span>
      </div>
      {rows.map((r, i) => (
        <div key={i} className="gpa-row gpa-row2">
          <input type="text" placeholder="Course name" value={r.name} aria-label={`Course ${i + 1} name`}
                 onChange={(e) => setRow(i, { name: e.target.value })} />
          <input type="text" placeholder="e.g. MATH101" value={r.code} aria-label={`Course ${i + 1} code`}
                 onChange={(e) => setRow(i, { code: e.target.value })} />
          <input type="number" min="0" step="1" value={r.units} aria-label={`Course ${i + 1} units`}
                 onChange={(e) => setRow(i, { units: e.target.value })} />
          <select value={r.grade} aria-label={`Course ${i + 1} grade`}
                  onChange={(e) => setRow(i, { grade: e.target.value })}>
            {LETTERS.filter((g) => typeof points[g] === 'number').map((g) => (
              <option key={g} value={g}>{g} ({points[g]})</option>
            ))}
          </select>
          <button type="button" className="btn btn-secondary btn-sm" aria-label={`Remove course ${i + 1}`}
                  disabled={rows.length <= 1}
                  onClick={() => setRows((cur) => cur.filter((_, idx) => idx !== i))}>×</button>
        </div>
      ))}

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 14 }}>
        <label style={{ width: 170 }}>
          <span className="card-meta">Previous CGPA (optional)</span>
          <input className="gpa-input" type="number" step="0.01" min="0" placeholder="e.g. 3.50"
                 value={prevGpa} onChange={(e) => setPrevGpa(e.target.value)} />
        </label>
        <label style={{ width: 170 }}>
          <span className="card-meta">Previous Units (optional)</span>
          <input className="gpa-input" type="number" step="1" min="0" placeholder="e.g. 40"
                 value={prevUnits} onChange={(e) => setPrevUnits(e.target.value)} />
        </label>
      </div>

      {result && (
        <div className="gpa-result" role="status">
          <div className="card-meta">Your CGPA</div>
          <div className="gpa-value">{result.gpa.toFixed(2)}</div>
          <div className="card-desc" style={{ margin: 0 }}>
            {result.units} units · {result.points.toFixed(1)} quality points · <strong>{degreeClass}</strong>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Academics() {
  const { data: home } = useCachedData('home', apiHome)
  const { data: coursesData, error, loading: coursesLoading } = useCachedData<{ results: Course[] }>('courses', () => api.courses())
  const courses = coursesData?.results ?? []

  const tutorials = courses.filter((c) => c.course_type !== 'islamiyya')
  const islamiyya = courses.filter((c) => c.course_type === 'islamiyya')
  const sessions = home?.upcoming_sessions ?? []

  return (
    <>
      <section className="page-hero card-reveal" data-bg="dark" style={{ backgroundColor: '#0F3D2E' }}>
        <div className="page-hero-deco page-hero-deco-1" aria-hidden="true"></div>
        <div className="page-hero-deco page-hero-deco-2" aria-hidden="true"></div>
        <span className="page-hero-badge">NAMETS Academics</span>
        <h1 className="page-hero-title">Academics at NAMETS</h1>
        <p className="page-hero-subtitle">Balancing university success with spiritual growth – explore our tutorials and Islamiyya programs.</p>
        <div className="page-hero-divider"></div>
      </section>

      <div className="section-heading reveal mt-lg">
        <h2>Explore Our Programs</h2>
        <div className="section-heading-line"></div>
      </div>

      <div className="feature-cards">
        <div className="card-grid-1">
          <div className="glass-card reveal hover-lift tap-feedback course-card-inner">
            <span className="course-type-chip">Tutorials</span>
            <h3 className="card-title">Tutorials</h3>
            <p className="card-desc">Peer‑led academic support for university courses. Get help with challenging subjects, study in groups, and excel in your exams.</p>
            <div className="stats">
              <span>{coursesLoading ? '… courses' : `${tutorials.length} courses`}</span>
              <span>{sessions.length} upcoming sessions</span>
            </div>
            <div className="card-actions">
              <Link to="/academics/tutorials" className="btn btn-primary btn-sm">Explore Tutorials →</Link>
            </div>
          </div>

          <div className="glass-card reveal hover-lift tap-feedback course-card-inner">
            <span className="course-type-chip">Islamiyya</span>
            <h3 className="card-title">Islamiyya</h3>
            <p className="card-desc">Deepen your understanding of Islam through structured classes on Quran, Hadith, Fiqh, and Seerah. Open to all levels.</p>
            <div className="stats">
              <span>{coursesLoading ? '… courses' : `${islamiyya.length} courses`}</span>
            </div>
            <div className="card-actions">
              <Link to="/academics/islamiyya" className="btn btn-primary btn-sm">Explore Islamiyya →</Link>
            </div>
          </div>

          <div className="glass-card reveal hover-lift tap-feedback course-card-inner cbt-highlight">
            <span className="cbt-sparkle" aria-hidden="true">✨</span>
            <span className="course-type-chip">🧠 CBT Test</span>
            <h3 className="card-title">Practice Tests</h3>
            <p className="card-desc">Test yourself with randomized questions across courses. Instant scoring, wrong-answer review, and a personalized AI report — all free and anonymous.</p>
            <div className="stats"><span>Unlimited retakes</span><span>Instant feedback</span></div>
            <div className="card-actions">
              <Link to="/academics/cbt" className="btn btn-primary btn-sm">Start a Test →</Link>
            </div>
          </div>

          <div className="glass-card reveal hover-lift tap-feedback course-card-inner">
            <span className="course-type-chip">Exam Results</span>
            <h3 className="card-title">Exam Results</h3>
            <p className="card-desc">View results for past exams (brainstorms) across all courses. Search by student name or browse by exam.</p>
            <div className="card-actions">
              <Link to="/academics/exams" className="btn btn-secondary btn-sm">View Results →</Link>
            </div>
          </div>
        </div>
      </div>

      <div className="explore-more-wrap">
        <div className="section-heading reveal">
          <h2>More Ways to Learn</h2>
          <div className="section-heading-line"></div>
        </div>
        <div className="explore-more-grid">
          <Link to="/islam" className="explore-card v-green reveal">
            <span className="ex-badge">🕌 Islam Center</span>
            <div className="ex-icon-wrap">☪</div>
            <h3 className="ex-title">The Islam Center</h3>
            <p className="ex-desc">
              The Quran in full, nine graded hadith collections, duas and structured
              learning paths — every claim traceable to a named source, with progress
              and certificates as you study.
            </p>
            <span className="ex-cta">Enter the Center <i className="fas fa-arrow-right"></i></span>
          </Link>

          <Link to="/competition-results" className="explore-card v-gold reveal">
            <span className="ex-badge">🏆 Achievements</span>
            <div className="ex-icon-wrap">🏆</div>
            <h3 className="ex-title">Competition Results</h3>
            <p className="ex-desc">
              Celebrate the winners and outstanding participants of NAMETS competitions — Quran recitation,
              essay writing, public speaking, and more.
            </p>
            <span className="ex-cta">View Winners <i className="fas fa-arrow-right"></i></span>
          </Link>

          <Link to="/academics/library" className="explore-card v-blue reveal">
            <span className="ex-badge">📚 Digital + Physical</span>
            <div className="ex-icon-wrap">📖</div>
            <h3 className="ex-title">The NAMETS Library</h3>
            <p className="ex-desc">
              A curated collection of books and references — from engineering texts to Islamic
              scholarship. Read digital copies instantly or borrow a physical copy from our shelf.
            </p>
            <span className="ex-cta">Enter Library <i className="fas fa-arrow-right"></i></span>
          </Link>

          <Link to="/resources" className="explore-card v-teal reveal">
            <span className="ex-badge">📁 Resources</span>
            <div className="ex-icon-wrap">📁</div>
            <h3 className="ex-title">More Resources</h3>
            <p className="ex-desc">
              Past questions, study materials, handwritten notes, and tutorials — everything
              you need to succeed, curated by NAMETS and shared by your peers.
            </p>
            <span className="ex-cta">Browse Resources <i className="fas fa-arrow-right"></i></span>
          </Link>
        </div>
      </div>

      <div className="section-heading reveal mt-lg">
        <h2>Upcoming Sessions</h2>
        <div className="section-heading-line"></div>
      </div>
      {sessions.length ? (
        <div className="glass card-reveal" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrapper">
            <table className="sessions-glass-table">
              <thead>
                <tr><th>Date</th><th>Course</th><th>Time</th><th>Location</th></tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.date}</strong></td>
                    <td>{s.course}</td>
                    <td className="session-time">{s.start_time}</td>
                    <td className="session-location">{s.location || 'TBA'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState icon="📅" title="No upcoming sessions"
                    message="Sessions will appear here once they are scheduled. Check back later!" />
      )}

      <div className="section-heading reveal mt-lg">
        <h2>GPA Calculator</h2>
        <div className="section-heading-line"></div>
      </div>
      <GpaCalculator />

      <div className="section-heading reveal mt-lg">
        <h2>Tutorial Courses</h2>
        <div className="section-heading-line"></div>
      </div>
      {error && <p className="text-danger">{error}</p>}
      {tutorials.length ? (
        <div className="card-grid-2">
          {tutorials.map((c) => (
            <div key={c.id} className="glass-card hover-lift card-reveal">
              <div className="card-body">
                <h3 className="card-title"><Link to={`/academics/courses/${c.slug}`} state={{ fromList: '/academics' }}>{c.name}</Link></h3>
                <p className="card-desc">{c.description}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState icon="📚" title="No tutorial courses yet"
                    message="Tutorial courses will appear here once they are published." />
      )}
    </>
  )
}
