import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { accessToken } from '../lib/supabase'
import {
  apiClearCBT, apiDashboard, apiSettings, DashboardPayload, SettingsPayload,
} from '../lib/api'

function Section({ title, icon, empty, children }: {
  title: string; icon: string; empty?: string; children?: React.ReactNode
}) {
  const hasChildren = Array.isArray(children) ? children.flat().some(Boolean) : !!children
  return (
    <>
      <div className="section-heading reveal mt-lg">
        <h2>{icon} {title}</h2>
        <div className="section-heading-line"></div>
      </div>
      {hasChildren ? children : (
        <div className="glass-card card-reveal"><div className="card-body">
          <p className="card-desc" style={{ margin: 0 }}>{empty || 'Nothing here yet.'}</p>
        </div></div>
      )}
    </>
  )
}

const Status = ({ s }: { s: string }) => (
  <span className={`badge badge-${s === 'paid' || s === 'collected' || s === 'processed' ? 'general' : 'sale'}`}>{s}</span>
)

export default function Dashboard() {
  const { user, ready, signOut } = useAuth()
  const navigate = useNavigate()
  const [d, setD] = useState<DashboardPayload | null>(null)
  const [settings, setSettings] = useState<SettingsPayload | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  const load = () => {
    accessToken().then((t) => {
      if (!t) return
      apiDashboard().then(setD).catch((e) => setError(String(e)))
      apiSettings().then(setSettings).catch(() => {})
    })
  }
  useEffect(load, [user])

  if (!ready) return <p>Loading…</p>
  if (!user) return null

  const show = (key: string) => settings?.dashboard_sections?.[key] ?? true

  async function clearCBT(id: number) {
    await apiClearCBT(id)
    load()
  }

  return (
    <div className="dashboard-page">
      <section className="page-hero card-reveal" data-bg="dark" style={{ backgroundColor: '#0F3D2E' }}>
        <div className="page-hero-deco page-hero-deco-1" aria-hidden="true"></div>
        <span className="page-hero-badge">Member Dashboard</span>
        <h1 className="page-hero-title">
          Assalamu Alaikum{d?.profile.full_name ? `, ${d.profile.full_name}` : ''}
          {d?.profile.is_exco && <span title="NAMETS executive" style={{ marginLeft: 8 }}>✅</span>}
        </h1>
        <p className="page-hero-subtitle">{user.email}</p>
        <div className="page-hero-divider"></div>
      </section>

      {error && <p className="text-danger">{error}</p>}

      {d && d.profile.profile_completion < 100 && (
        <div className="glass-card card-reveal mt-md"><div className="card-body">
          <h3 className="card-title">Complete your profile ({d.profile.profile_completion}%)</h3>
          <p className="card-desc">Department, level, matric number and contact make your results, applications and purchases findable.</p>
          <a href="/accounts/profile/" className="btn btn-primary btn-sm">Update Profile</a>
        </div></div>
      )}

      {show('profile') && <Section title="My Profile" icon="👤">
        <div className="glass-card card-reveal"><div className="card-body">
          <p className="card-desc">
            {d?.profile.department && <>{d.profile.department} · </>}
            {d?.profile.level && <>Level {d.profile.level} · </>}
            {d?.profile.matric_number && <>Matric {d.profile.matric_number} · </>}
            Account type: {d?.profile.kind || 'student'}
          </p>
          {!!d?.profile.offices.length && (
            <p className="card-desc">Offices: {d.profile.offices.map((o) => o.name).join(', ')}</p>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href="/accounts/profile/" className="btn btn-primary btn-sm">Edit Profile</a>
            <button className="btn btn-secondary btn-sm" onClick={signOut}>Sign out</button>
          </div>
        </div></div>
      </Section>}

      {show('subscription') && <Section title="Subscription" icon="📬" empty="You are not subscribed to NAMETS updates yet.">
        {d?.subscription && (
          <div className="glass-card card-reveal"><div className="card-body">
            <h3 className="card-title">{d.subscription.email}</h3>
            <p className="card-desc">
              Announcements: {d.subscription.notify_announcements ? 'on' : 'off'} ·{' '}
              Events: {d.subscription.notify_events ? 'on' : 'off'} ·{' '}
              Prayer changes: {d.subscription.notify_prayer_changes ? 'on' : 'off'}
            </p>
            <a href="/communications/unsubscribe/" className="btn btn-secondary btn-sm">Manage / Unsubscribe</a>
          </div></div>
        )}
      </Section>}

      {show('pinned_events') && <Section title="Pinned Events" icon="📌" empty="Pin an event from the Events page to keep it here as a reminder.">
        <div className="card-grid-2">
          {d?.pinned_events.map((e) => (
            <div key={e.pin_id} className="glass-card card-reveal"><div className="card-body">
              <span className="card-meta">{e.start ? new Date(e.start).toLocaleString() : ''}</span>
              <h3 className="card-title"><Link to={`/events/${e.slug}`}>{e.title}</Link></h3>
              <p className="card-desc"><i className="fas fa-location-dot"></i> {e.location}</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a className="btn btn-secondary btn-sm" href={`/events/${e.slug}/ics/`}>Add to calendar</a>
                <a className="btn btn-secondary btn-sm" href={`/events/${e.slug}/`}>Details</a>
              </div>
            </div></div>
          ))}
        </div>
      </Section>}

      {show('cbt_attempts') && <Section title="CBT Results" icon="🧠" empty="No saved CBT attempts. Take a practice test to see your scores here.">
        <div className="card-grid-2">
          {d?.cbt_attempts.map((a) => (
            <div key={a.id} className="glass-card card-reveal"><div className="card-body">
              <span className="card-meta">{a.taken_at ? new Date(a.taken_at).toLocaleString() : ''}</span>
              <h3 className="card-title">{a.course || 'CBT'}</h3>
              <p className="card-desc">{a.score}/{a.total} · {Math.round(a.percentage)}%</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <a className="btn btn-secondary btn-sm" href="/academics/cbt/">Retake</a>
                <button className="btn btn-secondary btn-sm" onClick={() => clearCBT(a.id)}>Clear</button>
              </div>
            </div></div>
          ))}
        </div>
      </Section>}

      {show('tutorials') && <Section title="My Tutorials" icon="🎓" empty="You are not enrolled in any tutorial. Open a course and press Enroll.">
        <div className="card-grid-2">
          {d?.tutorials.map((t) => (
            <div key={t.id} className="glass-card card-reveal"><div className="card-body">
              <span className="card-meta">Enrolled</span>
              <h3 className="card-title"><Link to={`/academics/courses/${t.slug}`}>{t.course}</Link></h3>
              <p className="card-desc"><Status s={t.status} /></p>
            </div></div>
          ))}
        </div>
      </Section>}

      {show('class_reminders') && <Section title="Class Reminders" icon="⏰" empty="No upcoming classes for your enrolled tutorials.">
        <div className="glass-card card-reveal"><div className="card-body">
          {d?.class_reminders.map((x) => (
            <p key={x.id} className="card-desc">
              <strong>{new Date(x.date).toLocaleDateString()}</strong> {x.start_time} · {x.course}
              {x.title ? ` · ${x.title}` : ''} {x.location ? ` · ${x.location}` : ''}
            </p>
          ))}
        </div></div>
      </Section>}

      {show('exam_results') && <Section title="Exam Results" icon="📊" empty="No exam results published for your registration number or email yet.">
        <div className="glass-card card-reveal"><div className="card-body">
          <table className="table">
            <thead><tr><th>Course</th><th>Evaluation</th><th>Marks</th><th>Grade</th></tr></thead>
            <tbody>
              {d?.exam_results.map((r) => (
                <tr key={r.id}><td>{r.course}</td><td>{r.evaluation}</td><td>{r.marks}</td><td>{r.grade}</td></tr>
              ))}
            </tbody>
          </table>
          <a className="btn btn-secondary btn-sm" href="/academics/exams/">Open exam centre</a>
        </div></div>
      </Section>}

      {show('competition_results') && <Section title="Competition Results" icon="🏆" empty="No competition results matched to your name yet.">
        <div className="glass-card card-reveal"><div className="card-body">
          <table className="table">
            <thead><tr><th>Event</th><th>Category</th><th>Position</th><th>Points</th></tr></thead>
            <tbody>
              {d?.competition_results.map((c) => (
                <tr key={c.id}><td>{c.event}</td><td>{c.category}</td><td>{c.position}</td><td>{c.points}</td></tr>
              ))}
            </tbody>
          </table>
          <a className="btn btn-secondary btn-sm" href="/academics/competition-results/">All competitions</a>
        </div></div>
      </Section>}

      {show('purchases') && <Section title="Purchases" icon="🛍️" empty="Nothing bought yet.">
        {d && (
          <div className="glass-card card-reveal"><div className="card-body">
            <h3 className="card-title">Shop orders</h3>
            {d.purchases.shop_orders.length ? d.purchases.shop_orders.map((o) => (
              <p key={o.id} className="card-desc">
                {o.item} · ₦{Number(o.total).toLocaleString()} · <Status s={o.status} />
                {o.collected_at ? ` · collected ${new Date(o.collected_at).toLocaleDateString()}` : ''}
              </p>
            )) : <p className="card-desc">No shop orders.</p>}
            <h3 className="card-title mt-md">Free claims</h3>
            {d.purchases.free_claims.length ? d.purchases.free_claims.map((o) => (
              <p key={o.id} className="card-desc">{o.item} · <Status s={o.status} /></p>
            )) : <p className="card-desc">No claims.</p>}
            <h3 className="card-title mt-md">Bookings</h3>
            {d.purchases.bookings.length ? d.purchases.bookings.map((o) => (
              <p key={o.id} className="card-desc">{o.title} · <Status s={o.status} /></p>
            )) : <p className="card-desc">No bookings.</p>}
            <h3 className="card-title mt-md">Form purchases</h3>
            {d.purchases.form_purchases.length ? d.purchases.form_purchases.map((o) => (
              <p key={o.id} className="card-desc">{o.form} · ₦{Number(o.amount_paid).toLocaleString()} · <Status s={o.status} /></p>
            )) : <p className="card-desc">No forms purchased.</p>}
            <Link to="/business" className="btn btn-secondary btn-sm">Open Business Hub</Link>
          </div></div>
        )}
      </Section>}

      {show('applications') && <Section title="Applications" icon="📝" empty="No applications yet.">
        {d && (
          <div className="card-grid-2">
            {d.applications.tutor.map((a) => (
              <div key={`t${a.id}`} className="glass-card card-reveal"><div className="card-body">
                <span className="card-meta">Tutor application</span>
                <h3 className="card-title">{a.preferred_course || 'Tutor'}</h3>
                <p className="card-desc"><Status s={a.status} /></p>
              </div></div>
            ))}
            {d.applications.membership.map((a) => (
              <div key={`m${a.id}`} className="glass-card card-reveal"><div className="card-body">
                <span className="card-meta">Membership application</span>
                <h3 className="card-title">Membership</h3>
                <p className="card-desc"><Status s={a.status} /></p>
              </div></div>
            ))}
            {d.applications.islamiyya.map((a) => (
              <div key={`i${a.id}`} className="glass-card card-reveal"><div className="card-body">
                <span className="card-meta">Islamiyya · {a.session}</span>
                <h3 className="card-title">{a.application_id}</h3>
                <p className="card-desc">Payment: <Status s={a.payment_status} /></p>
                <a className="btn btn-secondary btn-sm" href="/academics/islamiyya/status/">View status</a>
              </div></div>
            ))}
          </div>
        )}
      </Section>}

      {show('questions') && <Section title="My Questions" icon="❓" empty="You have not asked any questions.">
        <div className="card-grid-1">
          {d?.questions.map((q) => (
            <div key={q.id} className="glass-card card-reveal"><div className="card-body">
              <h3 className="card-title">{q.question}</h3>
              {q.answers.length ? q.answers.map((an) => (
                <p key={an.id} className="card-desc">↳ {an.answer}</p>
              )) : <p className="card-desc">{q.is_public ? 'Published, awaiting an answer.' : 'Private question, awaiting a reply.'}</p>}
            </div></div>
          ))}
        </div>
        <div className="mt-md"><Link to="/ask" className="btn btn-primary">Ask a Question</Link></div>
      </Section>}
    </div>
  )
}
