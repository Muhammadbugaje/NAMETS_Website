import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CBTHome as Payload, apiCBT } from '../lib/api'

export default function CBTHome() {
  const [data, setData] = useState<Payload | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    apiCBT().then(setData).catch((e) => setError(String(e)))
  }, [])

  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>
  if (!data.enabled) {
    return (
      <div className="empty-state glass card-reveal">
        <span className="empty-state-icon">🧠</span>
        <h3>CBT is currently disabled</h3>
        <p>Practice tests will be back soon, in shaa Allah.</p>
      </div>
    )
  }

  return (
    <div className="cbt-home">
      <div className="cbt-hero">
        <span className="cbt-hero-shape shape-1">🎓</span>
        <span className="cbt-hero-shape shape-2">✨</span>
        <span className="cbt-hero-shape shape-3">🧠</span>
        <div className="hero-content">
          <span className="hero-eyebrow"><i className="fas fa-brain"></i> Self-Assessment Practice</span>
          <h1>Test Your <span className="accent">Knowledge</span>,<br />Grow Your <span className="accent">Deen</span>.</h1>
          <p>Practice CBT quizzes across multiple courses. Instant scoring, wrong-answer review, and a personalized AI report.</p>
          <a href="#courses" className="hero-cta"><i className="fas fa-play"></i> Start a Practice Test</a>
          <div className="hero-stats">
            <div className="hero-stat"><div className="num">{data.courses.length}</div><div className="lbl">Courses Available</div></div>
            <div className="hero-stat"><div className="num">{data.total_questions}</div><div className="lbl">Total Questions</div></div>
            <div className="hero-stat"><div className="num">100%</div><div className="lbl">Free &amp; Anonymous</div></div>
          </div>
        </div>
      </div>

      <h2 className="section-title">🚀 How It Works</h2>
      <div className="how-it-works">
        {[['STEP 1', '📚', 'Pick a Course', 'Choose any course you want to test yourself on.'],
          ['STEP 2', '⚙️', 'Customize', 'Set difficulty and number of questions.'],
          ['STEP 3', '✏️', 'Answer', 'Work through each question calmly — no rush.'],
          ['STEP 4', '🎉', 'Get Results', 'Instant score, wrong-answer review, and a fun AI report.']].map(
          ([num, icon, title, desc]) => (
            <div className="step-card" key={title}>
              <div className="step-num">{num}</div>
              <div className="step-icon">{icon}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
      </div>

      <h2 className="section-title" id="courses">📚 Available Courses</h2>
      <div className="card-grid-2">
        {data.courses.map((c) => (
          <div key={c.id} className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <h3 className="card-title">{c.name}</h3>
              <p className="card-desc">{c.description || 'Practice test'} · {c.questions} questions</p>
            </div>
            <div className="card-footer">
              <Link to={`/academics/cbt/${c.slug}`} className="btn btn-primary btn-sm">Start Test</Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
