import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { accessToken } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Me, OwnResult, api } from '../lib/api'

export default function Dashboard() {
  const { user, ready, signOut } = useAuth()
  const navigate = useNavigate()
  const [me, setMe] = useState<Me | null>(null)
  const [results, setResults] = useState<OwnResult[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  useEffect(() => {
    if (!user) return
    accessToken().then((token) => {
      if (!token) return
      api.me().then(setMe).catch((e) => setError(String(e)))
      api.myResults().then((p) => setResults(p.results)).catch(() => {})
    })
  }, [user])

  if (!ready) return <p>Loading…</p>
  if (!user) return null

  return (
    <div className="dashboard-page">
      <section className="page-hero card-reveal" data-bg="dark" style={{ backgroundColor: '#0F3D2E' }}>
        <div className="page-hero-deco page-hero-deco-1" aria-hidden="true"></div>
        <span className="page-hero-badge">Student Dashboard</span>
        <h1 className="page-hero-title">Assalamu Alaikum{me?.full_name ? `, ${me.full_name}` : ''}</h1>
        <p className="page-hero-subtitle">{user.email}</p>
        <div className="page-hero-divider"></div>
      </section>

      {error && <p className="text-danger">{error}</p>}

      <div className="card-grid-2">
        <div className="glass-card hover-lift card-reveal">
          <div className="card-body">
            <span className="card-meta">My Profile</span>
            <h3 className="card-title">{me?.full_name || 'Profile'}</h3>
            <p className="card-desc">
              {me?.matric_number && <>Matric: {me.matric_number}<br /></>}
              {me?.department && <>Department: {me.department}<br /></>}
              {me?.level && <>Level: {me.level}<br /></>}
              Account type: {me?.kind || 'student'}
            </p>
            <div className="progress-bar" aria-label="Profile completion">
              <div className="progress-fill" style={{ width: `${me?.profile_completion || 0}%` }}></div>
            </div>
            <p className="card-desc">{me?.profile_completion || 0}% complete</p>
            <a href="/accounts/profile/" className="btn btn-primary btn-sm">Edit Profile</a>
          </div>
        </div>

        <div className="glass-card hover-lift card-reveal">
          <div className="card-body">
            <span className="card-meta">Notifications</span>
            <h3 className="card-title">{me?.unread_notifications ?? 0} unread</h3>
            <p className="card-desc">Messages and updates from NAMETS offices.</p>
            <a href="/my_dashboard/inbox/" className="btn btn-primary btn-sm">Open Inbox</a>
          </div>
        </div>

        <div className="glass-card hover-lift card-reveal">
          <div className="card-body">
            <span className="card-meta">Academics</span>
            <h3 className="card-title">Courses &amp; CBT</h3>
            <p className="card-desc">Browse tutorial courses, take a practice test, or check Islamiyya registration.</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link to="/courses" className="btn btn-primary btn-sm">Courses</Link>
              <a href="/academics/cbt/" className="btn btn-secondary btn-sm">CBT Test</a>
              <a href="/academics/islamiyya/" className="btn btn-secondary btn-sm">Islamiyya</a>
            </div>
          </div>
        </div>

        {(me?.is_staff || me?.kind === 'exco') && (
          <div className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <span className="card-meta">Exco tools</span>
              <h3 className="card-title">Office Dashboard</h3>
              <p className="card-desc">Manage your office: members, announcements, academics and more.</p>
              <a href="/dashboard/" className="btn btn-primary btn-sm">Open Exco Dashboard</a>
            </div>
          </div>
        )}
        <div className="glass-card hover-lift card-reveal">
          <div className="card-body">
            <span className="card-meta">Account</span>
            <h3 className="card-title">Session</h3>
            <p className="card-desc">Signed in with Supabase Auth. Exco roles are assigned by an administrator.</p>
            <button className="btn btn-secondary btn-sm" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </div>

      <div className="section-heading reveal mt-lg"><h2>My Results</h2><div className="section-heading-line"></div></div>
      {results.length ? (
        <div className="glass-card card-reveal">
          <div className="card-body">
            <table className="table">
              <thead><tr><th>Course</th><th>Evaluation</th><th>Marks</th><th>Grade</th></tr></thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={i}><td>{r.course}</td><td>{r.evaluation}</td><td>{r.marks}</td><td>{r.grade}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-muted">No results published for your matric number or email yet.</p>
      )}
    </div>
  )
}
