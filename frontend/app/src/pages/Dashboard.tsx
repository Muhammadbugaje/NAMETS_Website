import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { accessToken } from '../lib/supabase'
import {
  apiClearCBT, apiDashboard, apiPinEvent, apiSettings, DashboardPayload,
  SettingsPayload,
} from '../lib/api'

function Section({ title, icon, empty, count, children }: {
  title: string; icon: string; empty?: string; count?: number
  children?: React.ReactNode
}) {
  const isDefined = typeof count === 'number'
  const isEmpty = isDefined
    ? count === 0
    : (Array.isArray(children) ? !children.flat().some(Boolean) : !children)
  return (
    <>
      <div className="section-heading reveal mt-lg">
        <h2>{icon} {title}{isDefined && count! > 0 && <span className="section-count">{count}</span>}</h2>
        <div className="section-heading-line"></div>
      </div>
      {isEmpty ? (
        <div className="empty-card card-reveal">
          <span className="empty-card-icon" aria-hidden="true">{icon}</span>
          <p>{empty || 'Nothing here yet.'}</p>
        </div>
      ) : children}
    </>
  )
}

const TONES: Record<string, [string, string]> = {
  paid: ['general', '✓ paid'], collected: ['general', '✓ collected'],
  processed: ['general', '✓ processed'], enrolled: ['general', '✓ enrolled'],
  completed: ['general', '✓ completed'], pending: ['sale', '… pending'],
  cancelled: ['sale', '✕ cancelled'], refunded: ['sale', '↺ refunded'],
  waived: ['general', '✓ waived'], manual: ['sale', '… manual'],
}
const Status = ({ s }: { s: string }) => {
  const [tone, label] = TONES[s] || ['general', s]
  return <span className={`badge badge-${tone}`}>{label}</span>
}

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

  async function unpin(eventId: number) {
    await apiPinEvent(eventId)
    load()
  }

  const NOTIF_ICON: Record<string, string> = {
    announcement: '📢', event: '📅', membership: '🙋', tutor_app: '👨‍🏫',
    islamiyya: '📖', lostfound: '🔍', qa: '❓', gallery: '🖼️',
    shop_order: '🛍️', booking: '🎟️', free_claim: '🎁', form_purchase: '🧾',
    cbt: '🧠', resource: '📚', task: '✅', governance: '🏛️', general: 'ℹ️',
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

      {d && (
        <div className="kpis" style={{ marginTop: 18 }}>
          {[
            ['📌', d.pinned_events.length, 'Pinned events'],
            ['🧠', d.cbt_attempts.length, 'CBT attempts'],
            ['🎓', d.tutorials.length, 'Tutorials'],
            ['📊', d.exam_results.length, 'Exam results'],
            ['🛍️', d.purchases.shop_orders.length + d.purchases.bookings.length + d.purchases.form_purchases.length, 'Purchases'],
            ['📝', d.applications.tutor.length + d.applications.membership.length + d.applications.islamiyya.length, 'Applications'],
          ].map(([icon, num, label]) => (
            <div key={String(label)} className="kpi glass-card">
              <span>{icon}</span>
              <b>{num}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}

      {d && !d.profile.complete && (
        <div className="glass-card card-reveal mt-md" style={{ borderLeft: '4px solid #0f766e' }}>
          <div className="card-body">
            <h3 className="card-title">Finish setting up your account</h3>
            <p className="card-desc">
              Still needed: <strong>{d.profile.missing.join(', ')}</strong>. These unlock
              applications, subscriptions, results and competition entries.
            </p>
            <Link to="/profile" className="btn btn-primary btn-sm">Complete profile</Link>
          </div>
        </div>
      )}

      {show('profile') && d && <Section title="My Profile" icon="👤">
        <div className="glass-card card-reveal"><div className="card-body">
          <div className="profile-summary">
            <div className="profile-facts">
              <div>
                <span className="profile-fact-label">Email</span>
                <span>{d.profile.email}</span>
              </div>
              <div>
                <span className="profile-fact-label">Department</span>
                <span>{d.profile.department || 'Not set'}</span>
              </div>
              <div>
                <span className="profile-fact-label">Level</span>
                <span>{d.profile.level ? `Level ${d.profile.level}` : 'Not set'}</span>
              </div>
              <div>
                <span className="profile-fact-label">Matric number</span>
                <span>{d.profile.matric_number || 'Not set'}</span>
              </div>
              <div>
                <span className="profile-fact-label">Account</span>
                <span style={{ textTransform: 'capitalize' }}>
                  {d.profile.kind || 'student'}
                  {d.profile.is_exco && <span className="badge badge-general" style={{ marginLeft: 8 }}>✓ Exco</span>}
                </span>
              </div>
              {!!d.profile.offices.length && (
                <div>
                  <span className="profile-fact-label">Offices</span>
                  <span>{d.profile.offices.map((o) => o.name).join(', ')}</span>
                </div>
              )}
            </div>
            <div className="profile-progress">
              <div className="profile-progress-value">{d.profile.profile_completion}%</div>
              <div className="profile-progress-label">profile complete</div>
              <div className="profile-progress-track" aria-hidden="true">
                <div style={{ width: `${d.profile.profile_completion}%` }} />
              </div>
              {!d.profile.complete && (
                <p className="card-desc" style={{ marginBottom: 0 }}>
                  Missing: {d.profile.missing.join(', ')}
                </p>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
            <Link to="/profile" className="btn btn-primary btn-sm">Edit Profile</Link>
            <Link to="/settings" className="btn btn-secondary btn-sm">Settings</Link>
            <button className="btn btn-secondary btn-sm" onClick={signOut}>Sign out</button>
          </div>
        </div></div>
      </Section>}

      {d?.profile.can_assign_offices && (
        <div className="glass-card card-reveal mt-md admin-strip">
          <div className="card-body">
            <div>
              <h3 className="card-title" style={{ marginBottom: 4 }}>🛡️ Administration</h3>
              <p className="card-desc" style={{ margin: 0 }}>
                Search an existing member and grant or detach an office.
              </p>
            </div>
            <Link to="/admin/members" className="btn btn-primary btn-sm">Manage members</Link>
          </div>
        </div>
      )}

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

      {show('notifications') && <Section title="Notifications" icon="🔔" count={d?.notifications.items.length ?? 0} empty="No notifications yet. Announcements, results and application updates will appear here.">
        <div className="glass-card card-reveal"><div className="card-body">
          {!!d?.notifications.unread && (
            <p className="card-desc" style={{ marginTop: 0 }}>
              <span className="badge badge-sale">{d.notifications.unread} unread</span>
            </p>
          )}
          <ul className="notification-list">
            {d?.notifications.items.map((n) => (
              <li key={n.id} className={n.is_read ? '' : 'unread'}>
                <span className="notification-icon" aria-hidden="true">{NOTIF_ICON[n.type] || '🔔'}</span>
                <div>
                  <strong>{n.title}</strong>
                  {n.message && <p className="card-desc">{n.message}</p>}
                  <span className="card-meta">{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</span>
                </div>
              </li>
            ))}
          </ul>
        </div></div>
      </Section>}

      {show('pinned_events') && <Section title="Pinned Events" icon="📌" empty="Pin an event from the Events page to keep it here as a reminder." count={d?.pinned_events.length ?? 0}>
        <div className="card-grid-2">
          {d?.pinned_events.map((e) => (
            <div key={e.pin_id} className="glass-card card-reveal"><div className="card-body">
              <span className="card-meta">{e.start ? new Date(e.start).toLocaleString() : ''}</span>
              <h3 className="card-title"><Link to={`/events/${e.slug}`}>{e.title}</Link></h3>
              <p className="card-desc"><i className="fas fa-location-dot"></i> {e.location}</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a className="btn btn-secondary btn-sm" href={`/events/calendar/${e.slug}/`}>Add to calendar</a>
                <button className="btn btn-secondary btn-sm" onClick={() => unpin(e.event_id)}>Unpin</button>
                <a className="btn btn-secondary btn-sm" href={`/events/${e.slug}/`}>Details</a>
              </div>
            </div></div>
          ))}
        </div>
      </Section>}

      {show('cbt_attempts') && <Section title="CBT Results" icon="🧠" empty="No saved CBT attempts. Take a practice test to see your scores here." count={d?.cbt_attempts.length ?? 0}>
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

      {show('tutorials') && <Section title="My Tutorials" icon="🎓" empty="You are not enrolled in any tutorial. Open a course and press Enroll." count={d?.tutorials.length ?? 0}>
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

      {show('class_reminders') && <Section title="Class Reminders" icon="⏰" empty="No upcoming classes for your enrolled tutorials." count={d?.class_reminders.length ?? 0}>
        <div className="glass-card card-reveal"><div className="card-body">
          {d?.class_reminders.map((x) => (
            <p key={x.id} className="card-desc">
              <strong>{new Date(x.date).toLocaleDateString()}</strong> {x.start_time} · {x.course}
              {x.title ? ` · ${x.title}` : ''} {x.location ? ` · ${x.location}` : ''}
            </p>
          ))}
        </div></div>
      </Section>}

      {show('exam_results') && <Section title="Exam Results" icon="📊" empty="No exam results published for your registration number or email yet." count={d?.exam_results.length ?? 0}>
        <div className="glass-card card-reveal"><div className="card-body">
          <table className="table">
            <thead><tr><th>Course</th><th>Evaluation</th><th>Marks</th><th>Grade</th></tr></thead>
            <tbody>
              {d?.exam_results.map((r) => (
                <tr key={r.id}><td>{r.course}</td><td>{r.evaluation}</td><td>{r.marks}</td><td>{r.grade}</td></tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a className="btn btn-secondary btn-sm" href="/academics/exams/">Open exam centre</a>
            {!!d?.exam_results.length && (
              <button className="btn btn-primary btn-sm" onClick={() => window.print()}>Print results</button>
            )}
          </div>
        </div></div>
      </Section>}

      {show('competition_results') && <Section title="Competition Results" icon="🏆" empty="No competition results matched to your name yet." count={d?.competition_results.length ?? 0}>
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

      {show('purchases') && <Section title="Purchases" icon="🛍️" empty="Nothing bought yet." count={d ? d.purchases.shop_orders.length + d.purchases.free_claims.length + d.purchases.bookings.length + d.purchases.form_purchases.length : 0}>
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

      {show('applications') && <Section title="Applications" icon="📝" empty="No applications yet." count={d ? d.applications.tutor.length + d.applications.membership.length + d.applications.islamiyya.length : 0}>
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

      {show('questions') && <Section title="My Questions" icon="❓" empty="You have not asked any questions." count={d?.questions.length ?? 0}>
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
