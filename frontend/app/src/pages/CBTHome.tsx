import { Link } from 'react-router-dom'
import { apiCBTFull } from '../lib/api'
import { useCachedData } from '../lib/cache'
import PageLoading from '../components/PageSkeleton'

export default function CBTHome() {
  const { data, loading, error } = useCachedData('cbt', apiCBTFull)

  if (error && !data) {
    return (
      <div className="cbt-home">
        <div className="empty-state glass card-reveal">
          <span className="empty-state-icon">🧠</span>
          <h3>Couldn’t load CBT courses</h3>
          <p>{String(error)}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => window.location.reload()}>Try again</button>
        </div>
      </div>
    )
  }
  if (!data) {
    return loading
      ? <PageLoading label="Loading CBT courses…" />
      : <PageLoading label="Loading CBT courses…" />
  }
  if (!data.enabled) {
    return (
      <div className="empty-state glass card-reveal">
        <span className="empty-state-icon">🧠</span>
        <h3>CBT is currently disabled</h3>
        <p>Practice tests will be back soon, in shaa Allah.</p>
      </div>
    )
  }

  const o = data.options
  const timingLabel = o?.timing_mode === 'per_question'
    ? `Timed per question (${o.seconds_easy ?? 30}s easy · ${o.seconds_medium ?? 60}s medium · ${o.seconds_hard ?? 90}s hard)`
    : `Fixed ${o?.default_minutes ?? 20}-minute tests`

  return (
    <div className="cbt-home">
      <div className="cbt-hero">
        <span className="cbt-hero-shape shape-1">🎓</span>
        <span className="cbt-hero-shape shape-2">✨</span>
        <span className="cbt-hero-shape shape-3">🧠</span>
        <div className="hero-content">
          <span className="hero-eyebrow"><i className="fas fa-brain"></i> Self-Assessment Practice</span>
          <h1>Test Your <span className="accent">Knowledge</span>,<br />Grow Your <span className="accent">Deen</span>.</h1>
          <p>Practice CBT quizzes across multiple courses. Instant scoring, wrong-answer review, and a personalized report — right here in the app, no page reloads.</p>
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
          ['STEP 2', '⚙️', 'Customize', 'Set difficulty, topic and number of questions.'],
          ['STEP 3', '✏️', 'Answer', 'Work through each question calmly — answers save as you go.'],
          ['STEP 4', '🎉', 'Get Results', 'Instant score, topic breakdown and wrong-answer review.']].map(
          ([num, icon, title, desc]) => (
            <div className="step-card" key={title}>
              <div className="step-num">{num}</div>
              <div className="step-icon">{icon}</div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
      </div>
      <p className="cbt-timing-note">⏱ {timingLabel} · {o.min_count}–{o.max_count} questions per test</p>

      <h2 className="section-title" id="courses">📚 Available Courses</h2>
      {data.courses.length === 0 && <p className="cbt-empty">No courses have questions yet — please check back soon.</p>}
      <div className="card-grid-2">
        {data.courses.map((c) => (
          <div key={c.id} className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <h3 className="card-title">{c.icon || '📘'} {c.name}</h3>
              <p className="card-desc">{c.description || 'Practice test'} · {c.questions} questions</p>
              {c.topics && c.topics.length > 0 && (
                <div className="cbt-home-topics">
                  {c.topics.slice(0, 5).map((t) => (
                    <span key={t.topic} className="cbt2-chip static">{t.topic} · {t.count}</span>
                  ))}
                  {c.topics.length > 5 && <span className="cbt2-chip static">+{c.topics.length - 5} more topics</span>}
                </div>
              )}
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
