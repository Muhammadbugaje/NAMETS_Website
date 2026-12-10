import { useEffect, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import IslamQuick from '../components/IslamQuick'
import NotificationSettings from '../components/NotificationSettings'
import IslamCenterSettings from '../components/IslamCenterSettings'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { accessToken } from '../lib/supabase'
import {
  apiApply, apiClearCBT, apiDashboard, apiPinEvent, apiSendVerification, apiSettings, apiUpdateSubscription,
  ApplyInfo, DashboardPayload, SettingsPayload, Subscription,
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
        <h2><i className={`${icon} section-fa`} aria-hidden="true" /> {title}{isDefined && count! > 0 && <span className="section-count">{count}</span>}</h2>
        <div className="section-heading-line"></div>
      </div>
      {isEmpty ? (
        <div className="empty-card card-reveal">
          <span className="empty-card-icon" aria-hidden="true"><i className={icon} /></span>
          <p>{empty || 'Nothing here yet.'}</p>
        </div>
      ) : children}
    </>
  )
}

const TONES: Record<string, [string, string]> = {
  paid: ['general', 'Paid'], collected: ['general', 'Collected'],
  processed: ['general', 'Processed'], enrolled: ['general', 'Enrolled'],
  completed: ['general', 'Completed'], pending: ['sale', 'Pending'],
  cancelled: ['sale', 'Cancelled'], refunded: ['sale', 'Refunded'],
  waived: ['general', 'Waived'], manual: ['sale', 'Manual'],
}
const Status = ({ s }: { s: string }) => {
  const [tone, label] = TONES[s] || ['general', s]
  return <span className={`badge badge-${tone}`}>{label}</span>
}

const SUB_FIELDS: { key: 'notify_announcements' | 'notify_events' | 'notify_prayer_changes'; label: string; help: string }[] = [
  { key: 'notify_announcements', label: 'Announcements', help: 'Society news, notices and results releases.' },
  { key: 'notify_events', label: 'Events', help: 'Upcoming events, lectures and reminders.' },
  { key: 'notify_prayer_changes', label: 'Prayer time changes', help: 'Only when the mosque timetable changes.' },
]

function SubscriptionCard({ sub, onChanged, unverifiedBlocked }: { sub: Subscription | null; onChanged: () => void; unverifiedBlocked?: boolean }) {
  const [draft, setDraft] = useState<Subscription | null>(sub)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => setDraft(sub), [sub])

  async function run(action: 'subscribe' | 'update' | 'unsubscribe') {
    setBusy(true)
    setNote('')
    try {
      const body = action === 'update' && draft ? {
        action,
        notify_announcements: draft.notify_announcements,
        notify_events: draft.notify_events,
        notify_prayer_changes: draft.notify_prayer_changes,
      } : { action }
      const r = await apiUpdateSubscription(body as never)
      setDraft(r.subscription)
      setNote(action === 'unsubscribe' ? 'Updates paused. You can turn them back on any time.'
        : action === 'subscribe' ? 'Subscribed. Welcome to the NAMETS mailing list.'
          : 'Preferences saved.')
      onChanged()
    } catch (e) {
      setNote(`Could not save (${String(e)}).`)
    } finally {
      setBusy(false)
    }
  }

  const active = !!draft?.is_active
  const subscribeBlocked = !!unverifiedBlocked && !active

  return (
    <div className="glass-card card-reveal subscription-card"><div className="card-body">
      {subscribeBlocked && (
        <p className="card-desc" style={{ borderLeft: '4px solid #C8A951', paddingLeft: 12 }}>
          <strong>Verify your email first</strong> to subscribe to announcement &amp; event reminders.
          Use the verification button at the top of your dashboard — everything else still works meanwhile.
        </p>
      )}
      <div className="subscription-head">
        <div>
          <h3 className="card-title" style={{ marginBottom: 2 }}>{draft?.email || 'Your email'}</h3>
          <p className="card-desc" style={{ marginBottom: 0 }}>
            {active
              ? 'You are on the NAMETS mailing list. Choose what reaches you.'
              : (draft ? 'Updates are paused for this address.' : 'Get announcements, events and prayer-time changes by email.')}
          </p>
        </div>
        <span className={`badge badge-${active ? 'general' : 'sale'}`}>{active ? 'Subscribed' : 'Paused'}</span>
      </div>

      {draft && (
        <div className="pref-grid">
          {SUB_FIELDS.map((f) => (
            <label key={f.key} className={`pref-toggle${active ? '' : ' is-off'}`}>
              <input type="checkbox" checked={draft[f.key]} disabled={!active || busy}
                     onChange={(e) => setDraft({ ...draft, [f.key]: e.target.checked })} />
              <span>
                <strong>{f.label}</strong>
                <small>{f.help}</small>
              </span>
            </label>
          ))}
        </div>
      )}

      <div className="pref-actions">
        {active ? (
          <>
            <button className="btn btn-primary btn-sm" disabled={busy}
                    onClick={() => run('update')}>Save preferences</button>
            <button className="btn btn-secondary btn-sm" disabled={busy}
                    onClick={() => run('unsubscribe')}>Pause updates</button>
          </>
        ) : (
          <button className="btn btn-primary btn-sm" disabled={busy || subscribeBlocked}
                  onClick={() => run('subscribe')}>Subscribe to updates</button>
        )}
      </div>
      {note && <p className="subscription-note">{note}</p>}
    </div></div>
  )
}

function visitDays14(): { label: string; dow: string; visited: boolean }[] {
  let days: string[] = []
  try { days = JSON.parse(localStorage.getItem('namets.visitDays') || '[]') } catch { /* noop */ }
  const out: { label: string; dow: string; visited: boolean }[] = []
  for (let i = 13; i >= 0; i--) {
    const dt = new Date()
    dt.setDate(dt.getDate() - i)
    out.push({
      label: dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      dow: dt.toLocaleDateString(undefined, { weekday: 'narrow' }),
      visited: days.includes(dt.toISOString().slice(0, 10)),
    })
  }
  return out
}

function visitStreak(): number {
  try {
    const key = 'namets.visitDays'
    const day = (d: Date) => d.toISOString().slice(0, 10)
    const days: string[] = JSON.parse(localStorage.getItem(key) || '[]')
    const today = day(new Date())
    if (!days.includes(today)) days.push(today)
    localStorage.setItem(key, JSON.stringify(days.slice(-150)))
    let streak = 0
    const cursor = new Date(today)
    while (days.includes(day(cursor))) {
      streak++
      cursor.setDate(cursor.getDate() - 1)
    }
    return streak
  } catch {
    return 0
  }
}

function DashboardSkeleton() {
  const bars = (n: number, h = 16) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }} aria-hidden="true">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: h, width: `${92 - i * 9}%` }} />
      ))}
    </div>
  )
  const heading = (label: string) => (
    <div className="section-heading reveal mt-lg" aria-hidden="true">
      <h2><span className="skeleton" style={{ display: 'inline-block', width: 190, height: 22, verticalAlign: 'middle' }} /></h2>
      <div className="section-heading-line" />
      <span className="skeleton" style={{ display: 'none' }}>{label}</span>
    </div>
  )
  return (
    <div className="dashboard-page dash-skeleton" role="status" aria-label="Loading your dashboard">
      <div className="kpi-row" aria-hidden="true">
        <div className="skeleton" style={{ height: 132, borderRadius: 18 }} />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton" style={{ height: 132, borderRadius: 18 }} />
        ))}
      </div>
      {heading('Subscription')}
      <div className="glass-card" aria-hidden="true"><div className="card-body">
        <div className="skeleton" style={{ height: 24, width: '38%' }} />
        {bars(2)}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14, marginTop: 18 }}>
          {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 84, borderRadius: 14 }} />)}
        </div>
      </div></div>
      {heading('Notifications')}
      <div className="glass-card" aria-hidden="true"><div className="card-body">{bars(3, 20)}</div></div>
      {heading('Pinned events')}
      <div className="card-grid-2" aria-hidden="true">
        {[0, 1].map((i) => <div key={i} className="skeleton" style={{ height: 120, borderRadius: 18 }} />)}
      </div>
      <p className="dash-skeleton-note">Loading your dashboard…</p>
    </div>
  )
}

export default function Dashboard() {
  const { user, ready, signOut } = useAuth()
  const navigate = useNavigate()
  const [d, setD] = useState<DashboardPayload | null>(null)
  const [settings, setSettings] = useState<SettingsPayload | null>(null)
  const [applyInfo, setApplyInfo] = useState<ApplyInfo | null>(null)
  const [error, setError] = useState('')
  const [justVerified, setJustVerified] = useState(() => {
    const q = new URLSearchParams(window.location.search)
    return q.get('welcome') === '1' || q.get('verified') === '1'
  })

  useEffect(() => {
    if (!justVerified) return
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  }, [justVerified])

  const [streak] = useState(() => visitStreak())
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [verifyMsg, setVerifyMsg] = useState('')

  async function sendVerification() {
    setVerifyBusy(true); setVerifyMsg('')
    try {
      const r = await apiSendVerification()
      setVerifyMsg(r.already_verified
        ? 'Your email is already verified.'
        : 'Verification email sent — check your inbox (and spam folder), then tap the link.')
    } catch (e) {
      setVerifyMsg(`Could not send (${String(e)}). Please try again in a few minutes.`)
    } finally {
      setVerifyBusy(false)
    }
  }

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  const load = () => {
    accessToken().then((t) => {
      if (!t) return
      apiDashboard().then(setD).catch((e) => setError(String(e)))
      apiSettings().then(setSettings).catch(() => {})
      apiApply().then(setApplyInfo).catch(() => {})
    })
  }
  useEffect(load, [user])

  if (!ready || !user) {
    return (
      <DashboardShell title="Home">
        <DashboardSkeleton />
      </DashboardShell>
    )
  }

  if (!d && !error) {
    return (
      <DashboardShell title="Home">
        <DashboardSkeleton />
      </DashboardShell>
    )
  }

  if (!d && error) {
    return (
      <DashboardShell title="Home">
        <div className="dashboard-page">
          <div className="glass-card card-reveal"><div className="card-body">
            <h3 className="card-title">Your dashboard could not load</h3>
            <p className="card-desc">{error}</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.location.reload()}>Try again</button>
          </div></div>
        </div>
      </DashboardShell>
    )
  }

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
    announcement: 'fas fa-bullhorn', event: 'far fa-calendar-alt', membership: 'fas fa-hand-holding-heart', tutor_app: 'fas fa-chalkboard-teacher',
    islamiyya: 'fas fa-book-open', lostfound: 'fas fa-search', qa: 'far fa-question-circle', gallery: 'far fa-image',
    shop_order: 'fas fa-bag-shopping', booking: 'fas fa-ticket', free_claim: 'fas fa-gift', form_purchase: 'far fa-rectangle-list',
    cbt: 'fas fa-brain', resource: 'fas fa-folder-open', task: 'fas fa-list-check', governance: 'fas fa-landmark', general: 'fas fa-circle-info',
  }

  return (
    <DashboardShell title={d?.profile.full_name ? `Assalamu Alaikum, ${d.profile.full_name.split(/\s+/)[0]}` : 'Home'}>
    <div className="dashboard-page">
      {error && <p className="text-danger">{error}</p>}

      {d && (
        <div className="kpi-row">
          <div className="kpi-card kpi-ring-card">
            <div className="kpi-ring-wrap" role="img" aria-label={`${d.profile.profile_completion}% profile complete`}>
              <svg className="kpi-ring" viewBox="0 0 120 120" aria-hidden="true">
                <circle className="kpi-ring-track" cx="60" cy="60" r="52" />
                <circle className="kpi-ring-value" cx="60" cy="60" r="52"
                        strokeDasharray={326.7}
                        strokeDashoffset={326.7 * (1 - d.profile.profile_completion / 100)} />
              </svg>
              <div className="kpi-ring-text">{d.profile.profile_completion}%</div>
            </div>
            <div>
              <span className="kpi-label">Profile complete</span>
              <strong className="kpi-value">{d.profile.profile_completion}%</strong>
              <span className="kpi-sub">{d.profile.complete ? 'All set' : 'Add your details'}</span>
            </div>
          </div>
          {([
            ['fas fa-brain', '#e8f0fe', '#2f6fed', d.cbt_attempts.length, 'CBT'],
            ['fas fa-graduation-cap', '#e6f4ea', '#2f9e63', d.tutorials.length, 'Tutorials'],
            ['fas fa-bag-shopping', '#fdeef2', '#e5487f', d.purchases.shop_orders.length + d.purchases.bookings.length + d.purchases.form_purchases.length, 'Purchases'],
            ['far fa-file-lines', '#fdf3e0', '#b07d1e', d.applications.tutor.length + d.applications.membership.length + d.applications.islamiyya.length, 'Applications'],
          ] as [string, string, string, number, string][]).map(([icon, bg, fg, num, label]) => (
            <div key={label} className="kpi-card">
              <span className="kpi-tile-icon" style={{ background: bg, color: fg }} aria-hidden="true"><i className={icon} /></span>
              <div>
                <strong className="kpi-value">{num}</strong>
                <span className="kpi-label">{label}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {justVerified && d?.profile.email_verified && (
        <div className="glass-card card-reveal mt-md welcome-verified-card" role="status">
          <div className="card-body welcome-verified-body">
            <div>
              <h3 className="card-title" style={{ marginBottom: 4 }}>Email verified — Marhaba, welcome to NAMETS!</h3>
              <p className="card-desc" style={{ margin: 0 }}>
                Your account is confirmed. Complete your profile next so your results, purchases and applications link to you automatically.
              </p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setJustVerified(false)}>Dismiss</button>
          </div>
        </div>
      )}

      {d && (!d.profile.email_verified || !d.profile.complete) && (
        <div className="nbte-next card-reveal" role="status">
          <span className="nbte-next-icon" aria-hidden="true"><i className={d.profile.email_verified ? 'fas fa-user-check' : 'far fa-envelope'} /></span>
          <div className="nbte-next-main">
            <span className="nbte-next-eyebrow">Your next step</span>
            <h3 className="card-title" style={{ margin: '2px 0 6px' }}>{d.profile.email_verified ? 'Complete your profile' : 'Verify your email'}</h3>
            <p className="card-desc" style={{ margin: 0 }}>
              {!d.profile.email_verified ? (
                <>Marhaba, welcome to NAMETS! You are signed in and can browse, ask questions and register for tutorials.
                {d.profile.permissions && !d.profile.permissions.subscribe
                  ? ' Verify your email to unlock announcement & event email reminders.'
                  : ' Tap the button to confirm your email address.'}</>
              ) : (
                <>Still needed: <strong>{d.profile.missing.join(', ')}</strong>. These unlock applications, subscriptions, results and competition entries.</>
              )}
            </p>
            {verifyMsg && <p className="subscription-note">{verifyMsg}</p>}
          </div>
          {!d.profile.email_verified ? (
            <button type="button" className="btn btn-primary" onClick={sendVerification} disabled={verifyBusy}>
              {verifyBusy ? 'Sending…' : 'Send verification email'}
            </button>
          ) : (
            <Link to="/profile" className="btn btn-primary">Complete profile</Link>
          )}
        </div>
      )}

      {d && (
        <div className="dash-charts">
          <div className="chart-card">
            <div className="chart-head"><h3>Visits</h3><span>Last 14 days</span></div>
            <div className="chart-bars" role="img" aria-label="Visits in the last 14 days">
              {visitDays14().map((v, i) => (
                <span key={i} className={`chart-bar${v.visited ? '' : ' off'}`} style={{ height: v.visited ? '100%' : '18%' }} title={`${v.label}: ${v.visited ? 'visited' : 'no visit'}`} />
              ))}
            </div>
            <div className="chart-days" aria-hidden="true">
              {visitDays14().map((v, i) => <span key={i}>{v.dow}</span>)}
            </div>
          </div>
          <div className="chart-card">
            <div className="chart-head"><h3>CBT scores</h3><span>Recent attempts</span></div>
            {d.cbt_attempts.length ? (
              <div className="chart-bars" role="img" aria-label="Recent CBT scores">
                {[...d.cbt_attempts].slice(0, 6).reverse().map((a) => (
                  <span key={a.id} className="chart-bar score" style={{ height: `${Math.max(12, Math.min(100, a.percentage || 0))}%` }} title={`${a.course || 'CBT'}: ${Math.round(a.percentage || 0)}%`}>
                    <em>{Math.round(a.percentage || 0)}%</em>
                  </span>
                ))}
              </div>
            ) : (
              <p className="chart-empty">No CBT attempts yet. <Link to="/academics/cbt">Take a practice test</Link></p>
            )}
          </div>
        </div>
      )}

      <div className="dash-home-grid">
      <div className="dash-home-main">
      <IslamQuick />

      <NotificationSettings /><IslamCenterSettings />

      {show('profile') && d && <Section title="My Profile" icon="fas fa-user">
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
                  {d.profile.is_exco && <span className="badge badge-general" style={{ marginLeft: 8 }}>Exco</span>}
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
              <h3 className="card-title" style={{ marginBottom: 4 }}>Administration</h3>
              <p className="card-desc" style={{ margin: 0 }}>
                Search an existing member and grant or detach an office.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link to="/admin/members" className="btn btn-primary btn-sm">Manage members</Link>
              <Link to="/admin/tutorials" className="btn btn-secondary btn-sm">Tutorial rosters</Link>
              <Link to="/admin/data" className="btn btn-secondary btn-sm">Data centre</Link>
              <a href="/accounts/namets-exco/" className="btn btn-primary btn-sm">Exco Panel</a>
            </div>
          </div>
        </div>
      )}

      <div className="section-heading reveal mt-lg">
        <h2>Quick Actions</h2>
        <div className="section-heading-line"></div>
      </div>
      <div className="qa-grid">
        {[
          { icon: 'fas fa-book-open', title: 'Register for Islamiyya', desc: 'Qur’an, Hadith, Fiqh & Seerah classes', to: '/academics/islamiyya/register' },
          { icon: 'fas fa-graduation-cap', title: 'Browse Tutorials', desc: 'Open courses, timetable & enrolment', to: '/academics/tutorials' },
          { icon: 'fas fa-brain', title: 'CBT Practice', desc: 'Timed practice tests with instant scoring', to: '/academics/cbt' },
          ...((d?.profile as { is_tutor?: boolean } | undefined)?.is_tutor ? [{ icon: 'fas fa-chalkboard-user', title: 'Tutor CBT Studio', desc: 'Import questions, host live tests & monitor your class', to: '/tutor/cbt' }] : []),
          { icon: 'fas fa-chart-bar', title: 'Exam Centre', desc: 'All exams and published results', to: '/academics/exams' },
          { icon: 'far fa-question-circle', title: 'Ask a Question', desc: 'Get an answer from the NAMETS team', to: '/ask' },
          { icon: 'far fa-compass', title: 'Student Guide', desc: 'How everything here works, step by step', to: '/guide' },
        ].map((a) => (
          <Link key={a.title} to={a.to} className="qa-tile glass-card hover-lift card-reveal"
                    onClick={a.to === '/academics/islamiyya/register' ? (e) => { e.preventDefault(); window.location.href = '/academics/islamiyya/register/' } : undefined}>
            <span className="qa-tile-icon" aria-hidden="true"><i className={a.icon} /></span>
            <span className="qa-tile-body">
              <strong>{a.title}</strong>
              <span>{a.desc}</span>
            </span>
            <span className="qa-tile-arrow" aria-hidden="true"><i className="fas fa-arrow-right" /></span>
          </Link>
        ))}
        <Link to="/apply/tutor" className="qa-tile glass-card hover-lift card-reveal">
          <span className="qa-tile-icon" aria-hidden="true"><i className="fas fa-chalkboard-teacher" /></span>
          <span className="qa-tile-body">
            <strong>Apply to be a Tutor</strong>
            <span>Teach a NAMETS tutorial course</span>
          </span>
          <span className={`badge ${applyInfo?.tutor_open ? 'badge-general' : 'badge-sale'}`}>
            {applyInfo?.tutor_open ? 'Open' : 'Closed'}
          </span>
        </Link>
        <Link to="/apply/membership" className="qa-tile glass-card hover-lift card-reveal">
          <span className="qa-tile-icon" aria-hidden="true"><i className="fas fa-hand-holding-heart" /></span>
          <span className="qa-tile-body">
            <strong>Membership Application</strong>
            <span>Join NAMETS as a member</span>
          </span>
          <span className={`badge ${applyInfo?.membership_open ? 'badge-general' : 'badge-sale'}`}>
            {applyInfo?.membership_open ? 'Open' : 'Closed'}
          </span>
        </Link>
      </div>

      {d && (
        <>
          <div className="section-heading reveal mt-lg">
            <h2>Your Activity</h2>
            <div className="section-heading-line"></div>
          </div>
          <div className="glass-card card-reveal"><div className="card-body">
            <div className="activity-bars">
              {([
                ['Pinned events', d.pinned_events.length],
                ['CBT', d.cbt_attempts.length],
                ['Tutorials', d.tutorials.length],
                ['Exam results', d.exam_results.length],
                ['Purchases', d.purchases.shop_orders.length + d.purchases.bookings.length
                  + d.purchases.form_purchases.length + d.purchases.free_claims.length],
                ['Applications', d.applications.tutor.length + d.applications.membership.length
                  + d.applications.islamiyya.length],
                ['Notifications', d.notifications.items.length],
              ] as [string, number][]).map(([label, value]) => {
                const max = Math.max(1, d.pinned_events.length, d.cbt_attempts.length,
                  d.tutorials.length, d.exam_results.length,
                  d.purchases.shop_orders.length + d.purchases.bookings.length
                    + d.purchases.form_purchases.length + d.purchases.free_claims.length,
                  d.applications.tutor.length + d.applications.membership.length
                    + d.applications.islamiyya.length, d.notifications.items.length)
                return (
                  <div className="activity-row" key={label}>
                    <span className="activity-label">{label}</span>
                    <span className="activity-track">
                      <span className="activity-fill" style={{ width: `${Math.round((value / max) * 100)}%` }} />
                    </span>
                    <strong className="activity-count">{value}</strong>
                  </div>
                )
              })}
            </div>
            {!!d.cbt_attempts.length && (
              <>
                <h3 className="card-title mt-md">CBT scores</h3>
                <div className="activity-bars">
                  {d.cbt_attempts.slice(0, 6).map((a) => (
                    <div className="activity-row" key={a.id}>
                      <span className="activity-label">{a.course}</span>
                      <span className="activity-track">
                        <span className="activity-fill score" style={{ width: `${Math.min(100, Math.max(2, Math.round(a.percentage)))}%` }} />
                      </span>
                      <strong className="activity-count">{Math.round(a.percentage)}%</strong>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div></div>
        </>
      )}

      {show('subscription') && <Section title="Subscription" icon="far fa-envelope-open" empty="You are not subscribed to NAMETS updates yet.">
        <SubscriptionCard sub={d?.subscription ?? null} onChanged={load}
          unverifiedBlocked={!!d && !d.profile.email_verified && !d.profile.permissions?.subscribe} />
      </Section>}

      {show('notifications') && <Section title="Notifications" icon="fas fa-bell" count={d?.notifications.items.length ?? 0} empty="No notifications yet. Announcements, results and application updates will appear here.">
        <div className="glass-card card-reveal"><div className="card-body">
          {!!d?.notifications.unread && (
            <p className="card-desc" style={{ marginTop: 0 }}>
              <span className="badge badge-sale">{d.notifications.unread} unread</span>
            </p>
          )}
          <ul className="notification-list">
            {d?.notifications.items.map((n) => (
              <li key={n.id} className={n.is_read ? '' : 'unread'}>
                <span className="notification-icon" aria-hidden="true"><i className={NOTIF_ICON[n.type] || 'fas fa-bell'} /></span>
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

      {show('pinned_events') && <Section title="Pinned Events" icon="fas fa-thumbtack" empty="Pin an event from the Events page to keep it here as a reminder." count={d?.pinned_events.length ?? 0}>
        <div className="card-grid-2">
          {d?.pinned_events.map((e) => (
            <div key={e.pin_id} className="glass-card card-reveal"><div className="card-body">
              <span className="card-meta">{e.start ? new Date(e.start).toLocaleString() : ''}</span>
              <h3 className="card-title"><Link to={`/events/${e.slug}`}>{e.title}</Link></h3>
              <p className="card-desc"><i className="fas fa-location-dot"></i> {e.location}</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a className="btn btn-secondary btn-sm" href={`/events/calendar/${e.slug}/`}>Add to calendar</a>
                <button className="btn btn-secondary btn-sm" onClick={() => unpin(e.event_id)}>Unpin</button>
                <Link className="btn btn-secondary btn-sm" to={`/events/${e.slug}`}>Details</Link>
              </div>
            </div></div>
          ))}
        </div>
      </Section>}

      {show('cbt_attempts') && <Section title="CBT Results" icon="fas fa-brain" empty="No saved CBT attempts. Take a practice test to see your scores here." count={d?.cbt_attempts.length ?? 0}>
        <div className="card-grid-2">
          {d?.cbt_attempts.map((a) => (
            <div key={a.id} className="glass-card card-reveal"><div className="card-body">
              <span className="card-meta">{a.taken_at ? new Date(a.taken_at).toLocaleString() : ''}</span>
              <h3 className="card-title">{a.course || 'CBT'}</h3>
              <p className="card-desc">{a.score}/{a.total} · {Math.round(a.percentage)}%</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <Link className="btn btn-secondary btn-sm" to="/academics/cbt">Retake</Link>
                <button className="btn btn-secondary btn-sm" onClick={() => clearCBT(a.id)}>Clear</button>
              </div>
            </div></div>
          ))}
        </div>
      </Section>}

      {show('tutorials') && <Section title="My Tutorials" icon="fas fa-graduation-cap" empty="You are not enrolled in any tutorial. Open a course and press Enroll." count={d?.tutorials.length ?? 0}>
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

      {show('class_reminders') && <Section title="Class Reminders" icon="far fa-clock" empty="No upcoming classes for your enrolled tutorials." count={d?.class_reminders.length ?? 0}>
        <div className="glass-card card-reveal"><div className="card-body">
          {d?.class_reminders.map((x) => (
            <p key={x.id} className="card-desc">
              <strong>{new Date(x.date).toLocaleDateString()}</strong> {x.start_time} · {x.course}
              {x.title ? ` · ${x.title}` : ''} {x.location ? ` · ${x.location}` : ''}
            </p>
          ))}
        </div></div>
      </Section>}

      {show('exam_results') && <Section title="Exam Results" icon="fas fa-chart-bar" empty="No exam results published for your registration number or email yet." count={d?.exam_results.length ?? 0}>
        <div className="glass-card card-reveal"><div className="card-body">
          <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Course</th><th>Evaluation</th><th>Marks</th><th>Grade</th></tr></thead>
            <tbody>
              {d?.exam_results.map((r) => (
                <tr key={r.id}><td>{r.course}</td><td>{r.evaluation}</td><td>{r.marks}</td><td>{r.grade}</td></tr>
              ))}
            </tbody>
          </table>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link className="btn btn-secondary btn-sm" to="/academics/exams">Open exam centre</Link>
            {!!d?.exam_results.length && (
              <button className="btn btn-primary btn-sm" onClick={() => window.print()}>Print results</button>
            )}
          </div>
        </div></div>
      </Section>}

      {show('competition_results') && <Section title="Competition Results" icon="fas fa-trophy" empty="No competition results matched to your name yet." count={d?.competition_results.length ?? 0}>
        <div className="glass-card card-reveal"><div className="card-body">
          <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Event</th><th>Category</th><th>Position</th><th>Points</th></tr></thead>
            <tbody>
              {d?.competition_results.map((c) => (
                <tr key={c.id}><td>{c.event}</td><td>{c.category}</td><td>{c.position}</td><td>{c.points}</td></tr>
              ))}
            </tbody>
          </table>
          </div>
          <Link className="btn btn-secondary btn-sm" to="/competition-results">All competitions</Link>
        </div></div>
      </Section>}

      {show('purchases') && <Section title="Purchases" icon="fas fa-bag-shopping" empty="Nothing bought yet." count={d ? d.purchases.shop_orders.length + d.purchases.free_claims.length + d.purchases.bookings.length + d.purchases.form_purchases.length : 0}>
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

      {show('applications') && <Section title="Applications" icon="far fa-file-lines" empty="No applications yet." count={d ? d.applications.tutor.length + d.applications.membership.length + d.applications.islamiyya.length : 0}>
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
                <Link className="btn btn-secondary btn-sm" to="/academics/islamiyya/status">View status</Link>
              </div></div>
            ))}
          </div>
        )}
      </Section>}

      {show('questions') && <Section title="My Questions" icon="far fa-question-circle" empty="You have not asked any questions." count={d?.questions.length ?? 0}>
        <div className="card-grid-1">
          {d?.questions.map((q) => (
            <div key={q.id} className="glass-card card-reveal"><div className="card-body">
              <h3 className="card-title">{q.question}</h3>
              {q.answers.length ? q.answers.map((an) => (
                <p key={an.id} className="card-desc">{an.answer}</p>
              )) : <p className="card-desc">{q.is_public ? 'Published, awaiting an answer.' : 'Private question, awaiting a reply.'}</p>}
            </div></div>
          ))}
        </div>
        <div className="mt-md"><Link to="/ask" className="btn btn-primary">Ask a Question</Link></div>
      </Section>}
      </div>
      {d && (
        <aside className="dash-rail" aria-label="Your summary">
          <div className="rail-card">
            <img className="rail-crest" src="/static/images/logo/namets-mark.svg" alt="" aria-hidden="true" />
            <h3>{d.profile.full_name || user.email}</h3>
            <p className="rail-sub">
              {[d.profile.department, d.profile.level ? `Level ${d.profile.level}` : '', d.profile.matric_number].filter(Boolean).join(' · ') || 'NAMETS member'}
            </p>
            <Link to="/profile" className="btn btn-primary btn-sm">Edit profile</Link>
          </div>
          {show('class_reminders') && (
            <div className="rail-card rail-card-left">
              <h3>Coming up</h3>
              {d.class_reminders.length ? d.class_reminders.slice(0, 3).map((x) => (
                <div key={x.id} className="rail-item">
                  <span className="rail-item-icon" style={{ background: '#e6f4ea', color: '#2f9e63' }} aria-hidden="true"><i className="far fa-clock" /></span>
                  <span className="rail-item-text">
                    <strong>{x.course}{x.title ? ` · ${x.title}` : ''}</strong>
                    <span>{new Date(x.date).toLocaleDateString()} · {x.start_time}{x.location ? ` · ${x.location}` : ''}</span>
                  </span>
                </div>
              )) : (
                <p className="rail-sub" style={{ marginBottom: 0 }}>No upcoming classes yet. Enrol in a tutorial and classes will appear here.</p>
              )}
              <Link to="/academics/tutorials" className="rail-add">+ Browse tutorials</Link>
            </div>
          )}
          {show('notifications') && (
            <div className="rail-card rail-card-left">
              <h3>Notifications</h3>
              {d.notifications.items.length ? d.notifications.items.slice(0, 4).map((n: any) => (
                <div key={n.id} className="rail-item">
                  <span className="rail-item-icon" style={{ background: '#fdf3e0', color: '#b07d1e' }} aria-hidden="true"><i className="fas fa-bell" /></span>
                  <span className="rail-item-text">
                    <strong>{n.title}</strong>
                    <span>{n.created_at ? new Date(n.created_at).toLocaleDateString() : ''}</span>
                  </span>
                </div>
              )) : (
                <p className="rail-sub" style={{ marginBottom: 0 }}>Nothing new right now.</p>
              )}
              <Link to="/notifications" className="rail-viewall">View all notifications</Link>
            </div>
          )}
        </aside>
      )}
      </div>
    </div></DashboardShell>
  )
}
