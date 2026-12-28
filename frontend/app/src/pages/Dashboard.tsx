import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import IslamQuick from '../components/IslamQuick'
import NotificationSettings from '../components/NotificationSettings'
import IslamCenterSettings from '../components/IslamCenterSettings'
import { useAuth } from '../lib/auth'
import { useCachedData, userCacheKey } from '../lib/cache'
import {
  apiApply, apiClearCBT, apiDashboard, apiPinEvent, apiSendVerification, apiSettings, apiUpdateSubscription,
  ApplyInfo, DashboardPayload, SettingsPayload, Subscription,
} from '../lib/api'

/* ------------------------------------------------------------------ parts */

function Section({ title, icon, empty, count, id, action, children }: {
  title: string; icon: string; empty?: string; count?: number; id?: string
  action?: React.ReactNode
  children?: React.ReactNode
}) {
  const isDefined = typeof count === 'number'
  const isEmpty = isDefined
    ? count === 0
    : (Array.isArray(children) ? !children.flat().some(Boolean) : !children)
  return (
    <section id={id} className="dash-section">
      <div className="dash-section-head">
        <h2 className="dash-section-title">
          <i className={`${icon} section-fa`} aria-hidden="true" /> {title}
          {isDefined && count! > 0 && <span className="section-count">{count}</span>}
        </h2>
        {action}
      </div>
      {isEmpty ? (
        <div className="empty-card">
          <span className="empty-card-icon" aria-hidden="true"><i className={icon} /></span>
          <p>{empty || 'Nothing here yet.'}</p>
        </div>
      ) : children}
    </section>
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

const NOTIF_ICON: Record<string, string> = {
  announcement: 'fas fa-bullhorn', event: 'far fa-calendar-alt', membership: 'fas fa-hand-holding-heart',
  tutor_app: 'fas fa-chalkboard-teacher', islamiyya: 'fas fa-book-open', lostfound: 'fas fa-search',
  qa: 'far fa-question-circle', gallery: 'far fa-image', shop_order: 'fas fa-bag-shopping',
  booking: 'fas fa-ticket', free_claim: 'fas fa-gift', form_purchase: 'far fa-rectangle-list',
  cbt: 'fas fa-brain', resource: 'fas fa-folder-open', task: 'fas fa-list-check',
  governance: 'fas fa-landmark', general: 'fas fa-circle-info',
}

function SubscriptionCard({ sub, onChanged, unverifiedBlocked }: {
  sub: Subscription | null; onChanged: () => void; unverifiedBlocked?: boolean
}) {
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
    <div className="glass-card dash-card"><div className="card-body">
      {subscribeBlocked && (
        <p className="dash-note dash-note-gold">
          <strong>Verify your email first</strong> to subscribe to announcement &amp; event reminders.
          Use the verification button above — everything else still works meanwhile.
        </p>
      )}
      <div className="subscription-head">
        <div>
          <h3 className="card-title">{draft?.email || 'Your email'}</h3>
          <p className="card-desc">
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
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run('update')}>Save preferences</button>
            <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run('unsubscribe')}>Pause updates</button>
          </>
        ) : (
          <button className="btn btn-primary btn-sm" disabled={busy || subscribeBlocked} onClick={() => run('subscribe')}>Subscribe to updates</button>
        )}
      </div>
      {note && <p className="subscription-note" role="status">{note}</p>}
    </div></div>
  )
}

/* -------------------------------------------------------------- visit data */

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

/* ---------------------------------------------------------------- skeleton */

function DashboardSkeleton() {
  const bars = (n: number, h = 16) => (
    <div className="dash-skel-bars" aria-hidden="true">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: h, width: `${92 - i * 9}%` }} />
      ))}
    </div>
  )
  const heading = () => (
    <div className="dash-section-head" aria-hidden="true">
      <span className="skeleton" style={{ display: 'inline-block', width: 190, height: 22 }} />
    </div>
  )
  return (
    <div className="dashboard-page dash-v2" role="status" aria-label="Loading your dashboard">
      <div className="skeleton dash-hero-skel" aria-hidden="true" />
      <div className="dash-stats" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 104, borderRadius: 24 }} />)}
      </div>
      {heading()}
      <div className="glass-card dash-card" aria-hidden="true"><div className="card-body">{bars(3, 20)}</div></div>
      <p className="dash-skeleton-note">Loading your dashboard…</p>
    </div>
  )
}

/* ------------------------------------------------------------------- page */

export default function Dashboard() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (ready && !user) navigate('/login')
  }, [ready, user, navigate])

  if (!ready || !user) {
    return (
      <DashboardShell title="Home">
        <DashboardSkeleton />
      </DashboardShell>
    )
  }
  return <DashboardContent />
}

function DashboardContent() {
  const { user, signOut } = useAuth()
  const identity = user?.email || 'session'
  const dashKey = userCacheKey(identity, 'dashboard')
  const { data: d, error, refetch } = useCachedData<DashboardPayload>(dashKey, apiDashboard)
  const { data: settings } = useCachedData<SettingsPayload>(userCacheKey(identity, 'settings'), apiSettings)
  const { data: applyInfo } = useCachedData<ApplyInfo>('apply', apiApply)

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

  const show = (key: string) => settings?.dashboard_sections?.[key] ?? true

  async function clearCBT(id: number) {
    try { await apiClearCBT(id); refetch() } catch { /* shown on next open */ }
  }

  async function unpin(eventId: number) {
    try { await apiPinEvent(eventId); refetch() } catch { /* shown on next open */ }
  }

  const title = 'Home'

  if (!d) {
    return (
      <DashboardShell title={title}>
        <div className="dashboard-page dash-v2">
          {error ? (
            <div className="glass-card dash-card"><div className="card-body">
              <h3 className="card-title">Your dashboard could not load</h3>
              <p className="card-desc">{error}</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={refetch}>Try again</button>
            </div></div>
          ) : <DashboardSkeleton />}
        </div>
      </DashboardShell>
    )
  }

  const p = d.profile
  const purchasesCount = d.purchases.shop_orders.length + d.purchases.free_claims.length
    + d.purchases.bookings.length + d.purchases.form_purchases.length
  const applicationsCount = d.applications.tutor.length + d.applications.membership.length
    + d.applications.islamiyya.length
  const bestCbt = d.cbt_attempts.length
    ? Math.max(...d.cbt_attempts.map((a) => Math.round(a.percentage || 0)))
    : 0

  const QUICK = [
    { icon: 'fas fa-book-open', title: 'Islamiyya', desc: 'Qur’an, Hadith, Fiqh & Seerah', to: '/academics/islamiyya/register', external: true },
    { icon: 'fas fa-graduation-cap', title: 'Tutorials', desc: 'Courses, timetable & enrolment', to: '/academics/tutorials' },
    { icon: 'fas fa-brain', title: 'CBT Practice', desc: 'Timed tests with instant scoring', to: '/academics/cbt' },
    ...((p as { is_tutor?: boolean }).is_tutor
      ? [{ icon: 'fas fa-chalkboard-user', title: 'Tutor CBT Studio', desc: 'Host live tests & monitor your class', to: '/tutor/cbt' }]
      : []),
    { icon: 'fas fa-chart-bar', title: 'Exam Centre', desc: 'Exams and published results', to: '/academics/exams' },
    { icon: 'fas fa-bag-shopping', title: 'Business Hub', desc: 'Shop, bookings and forms', to: '/business' },
    { icon: 'far fa-question-circle', title: 'Ask a Question', desc: 'Get an answer from the team', to: '/ask' },
    { icon: 'far fa-compass', title: 'Student Guide', desc: 'How everything works', to: '/guide' },
  ]

  return (
    <DashboardShell title={title}>
      <div className="dashboard-page dash-v2">
        {error && <p className="dash-error" role="alert">{error}</p>}

        {/* Hero: greeting, identity, completion, one primary next step */}
        <section className="dash-hero card-reveal" aria-labelledby="dash-hero-title">
          <div className="dash-hero-main">
            <span className="dash-hero-eyebrow">
              Assalamu Alaikum{streak > 1 ? ` · ${streak}-day streak` : ''}
            </span>
            <h1 id="dash-hero-title" className="dash-hero-title">{p.full_name || user?.email}</h1>
            <p className="dash-hero-sub">
              {p.complete
                ? 'Your studies, orders, results and updates live here.'
                : 'Finish your profile so applications, results and orders link to you.'}
            </p>
            <div className="dash-hero-chips">
              <span className="dash-chip"><i className="fas fa-id-badge" aria-hidden="true" /> {p.kind || 'Student'}</span>
              {p.department && <span className="dash-chip"><i className="fas fa-building-columns" aria-hidden="true" /> {p.department}</span>}
              {p.level && <span className="dash-chip"><i className="fas fa-layer-group" aria-hidden="true" /> Level {p.level}</span>}
              {p.matric_number && <span className="dash-chip"><i className="fas fa-hashtag" aria-hidden="true" /> {p.matric_number}</span>}
              {p.is_exco && <span className="dash-chip dash-chip-accent">Exco</span>}
              {!!p.offices.length && <span className="dash-chip dash-chip-accent">{p.offices.map((o) => o.name).join(' · ')}</span>}
            </div>
            <div className="dash-hero-actions">
              <Link to="/profile" className="btn btn-primary btn-sm">
                {p.complete ? 'Edit profile' : 'Complete profile'}
              </Link>
              <Link to="/settings" className="btn btn-secondary btn-sm">Settings</Link>
              <button type="button" className="btn btn-secondary btn-sm" onClick={signOut}>Sign out</button>
            </div>
          </div>

          <div className="dash-hero-side">
            <div className="dash-progress-ring" role="img" aria-label={`${p.profile_completion}% profile complete`}>
              <svg className="kpi-ring" viewBox="0 0 120 120" aria-hidden="true">
                <circle className="kpi-ring-track" cx="60" cy="60" r="52" />
                <circle className="kpi-ring-value" cx="60" cy="60" r="52"
                        strokeDasharray={326.7}
                        strokeDashoffset={326.7 * (1 - p.profile_completion / 100)} />
              </svg>
              <div className="kpi-ring-text">{p.profile_completion}%</div>
            </div>
            <div className="dash-progress-copy">
              <strong>{p.profile_completion}% complete</strong>
              <span>{p.complete ? 'All set' : `Missing: ${p.missing.join(', ')}`}</span>
            </div>
          </div>
        </section>

        {justVerified && p.email_verified && (
          <div className="dash-banner dash-banner-success" role="status">
            <span className="dash-banner-icon" aria-hidden="true"><i className="fas fa-envelope-circle-check" /></span>
            <div className="dash-banner-main">
              <strong>Email verified — Marhaba, welcome to NAMETS!</strong>
              <p>Complete your profile next so your results, purchases and applications link to you automatically.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setJustVerified(false)}>Dismiss</button>
          </div>
        )}

        {(!p.email_verified || !p.complete) && (
          <div className="dash-banner dash-banner-next" role="status">
            <span className="dash-banner-icon" aria-hidden="true"><i className={p.email_verified ? 'fas fa-user-check' : 'far fa-envelope'} /></span>
            <div className="dash-banner-main">
              <span className="dash-banner-eyebrow">Your next step</span>
              <strong>{p.email_verified ? 'Complete your profile' : 'Verify your email'}</strong>
              <p>
                {!p.email_verified ? (
                  <>Marhaba, welcome to NAMETS! You are signed in and can browse, ask questions and register for tutorials.
                  {p.permissions && !p.permissions.subscribe
                    ? ' Verify your email to unlock announcement & event email reminders.'
                    : ' Tap the button to confirm your email address.'}</>
                ) : (
                  <>Still needed: <strong>{p.missing.join(', ')}</strong>. These unlock applications, subscriptions, results and competition entries.</>
                )}
              </p>
              {verifyMsg && <p className="dash-note" role="status">{verifyMsg}</p>}
            </div>
            {!p.email_verified ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={sendVerification} disabled={verifyBusy}>
                {verifyBusy ? 'Sending…' : 'Send verification email'}
              </button>
            ) : (
              <Link to="/profile" className="btn btn-primary btn-sm">Complete profile</Link>
            )}
          </div>
        )}

        {/* Four linked stats */}
        <div className="dash-stats">
          <a className="dash-stat dash-stat-blue" href="#dash-cbt">
            <span className="dash-stat-icon" aria-hidden="true"><i className="fas fa-brain" /></span>
            <span className="dash-stat-body">
              <strong>{d.cbt_attempts.length}</strong>
              <span>CBT attempts{bestCbt ? ` · best ${bestCbt}%` : ''}</span>
            </span>
          </a>
          <a className="dash-stat dash-stat-green" href="#dash-tutorials">
            <span className="dash-stat-icon" aria-hidden="true"><i className="fas fa-graduation-cap" /></span>
            <span className="dash-stat-body">
              <strong>{d.tutorials.length}</strong>
              <span>Tutorials</span>
            </span>
          </a>
          <a className="dash-stat dash-stat-rose" href="#dash-purchases">
            <span className="dash-stat-icon" aria-hidden="true"><i className="fas fa-bag-shopping" /></span>
            <span className="dash-stat-body">
              <strong>{purchasesCount}</strong>
              <span>Purchases &amp; claims</span>
            </span>
          </a>
          <a className="dash-stat dash-stat-amber" href="#dash-applications">
            <span className="dash-stat-icon" aria-hidden="true"><i className="fas fa-file-lines" /></span>
            <span className="dash-stat-body">
              <strong>{applicationsCount}</strong>
              <span>Applications</span>
            </span>
          </a>
        </div>

        <div className="dash-home-grid">
          <div className="dash-home-main">
            <Section title="Quick actions" icon="fas fa-bolt">
              <div className="qa-grid">
                {QUICK.map((a) => (
                  <Link key={a.title} to={a.to} className="qa-tile glass-card hover-lift"
                    onClick={a.external ? (e) => { e.preventDefault(); window.location.href = '/academics/islamiyya/register/' } : undefined}>
                    <span className="qa-tile-icon" aria-hidden="true"><i className={a.icon} /></span>
                    <span className="qa-tile-body">
                      <strong>{a.title}</strong>
                      <span>{a.desc}</span>
                    </span>
                    <span className="qa-tile-arrow" aria-hidden="true"><i className="fas fa-arrow-right" /></span>
                  </Link>
                ))}
                <Link to="/apply/tutor" className="qa-tile glass-card hover-lift">
                  <span className="qa-tile-icon" aria-hidden="true"><i className="fas fa-chalkboard-teacher" /></span>
                  <span className="qa-tile-body">
                    <strong>Apply to be a Tutor</strong>
                    <span>Teach a NAMETS tutorial course</span>
                  </span>
                  <span className={`badge ${applyInfo?.tutor_open ? 'badge-general' : 'badge-sale'}`}>
                    {applyInfo?.tutor_open ? 'Open' : 'Closed'}
                  </span>
                </Link>
                <Link to="/apply/membership" className="qa-tile glass-card hover-lift">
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
            </Section>

            <div className="dash-charts">
              <div className="chart-card">
                <div className="chart-head"><h3>Study visits</h3><span>Last 14 days</span></div>
                <div className="chart-bars" role="img" aria-label="Visits in the last 14 days">
                  {visitDays14().map((v, i) => (
                    <span key={i} className={`chart-bar${v.visited ? '' : ' off'}`}
                          style={{ height: v.visited ? '100%' : '18%' }}
                          title={`${v.label}: ${v.visited ? 'visited' : 'no visit'}`} />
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
                      <span key={a.id} className="chart-bar score"
                            style={{ height: `${Math.max(12, Math.min(100, a.percentage || 0))}%` }}
                            title={`${a.course || 'CBT'}: ${Math.round(a.percentage || 0)}%`}>
                        <em>{Math.round(a.percentage || 0)}%</em>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="chart-empty">No CBT attempts yet. <Link to="/academics/cbt">Take a practice test</Link></p>
                )}
              </div>
            </div>

            {show('pinned_events') && (
              <Section id="dash-events" title="Pinned events" icon="fas fa-thumbtack"
                count={d.pinned_events.length}
                empty="Pin an event from the Events page to keep it here as a reminder.">
                <div className="card-grid-2">
                  {d.pinned_events.map((e) => (
                    <div key={e.pin_id} className="glass-card dash-card"><div className="card-body">
                      <span className="card-meta">{e.start ? new Date(e.start).toLocaleString() : ''}</span>
                      <h3 className="card-title"><Link to={`/events/${e.slug}`}>{e.title}</Link></h3>
                      <p className="card-desc"><i className="fas fa-location-dot" aria-hidden="true" /> {e.location}</p>
                      <div className="dash-card-actions">
                        <Link className="btn btn-secondary btn-sm" to={`/events/${e.slug}`}>Details</Link>
                        <a className="btn btn-secondary btn-sm" href={`/events/calendar/${e.slug}/`}>Add to calendar</a>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => unpin(e.event_id)}>Unpin</button>
                      </div>
                    </div></div>
                  ))}
                </div>
              </Section>
            )}

            {show('cbt_attempts') && (
              <Section id="dash-cbt" title="CBT results" icon="fas fa-brain"
                count={d.cbt_attempts.length}
                empty="No saved CBT attempts. Take a practice test to see your scores here."
                action={<Link to="/academics/cbt" className="dash-section-link">Take a test →</Link>}>
                <div className="card-grid-2">
                  {d.cbt_attempts.map((a) => (
                    <div key={a.id} className="glass-card dash-card"><div className="card-body">
                      <div className="dash-score-row">
                        <div>
                          <span className="card-meta">{a.taken_at ? new Date(a.taken_at).toLocaleString() : ''}</span>
                          <h3 className="card-title">{a.course || 'CBT'}</h3>
                          <p className="card-desc">{a.score}/{a.total} correct</p>
                        </div>
                        <strong className="dash-score">{Math.round(a.percentage)}%</strong>
                      </div>
                      <div className="dash-meter" aria-hidden="true">
                        <span style={{ width: `${Math.min(100, Math.max(2, Math.round(a.percentage)))}%` }} />
                      </div>
                      <div className="dash-card-actions">
                        <Link className="btn btn-secondary btn-sm" to="/academics/cbt">Retake</Link>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => clearCBT(a.id)}>Clear</button>
                      </div>
                    </div></div>
                  ))}
                </div>
              </Section>
            )}

            {show('tutorials') && (
              <Section id="dash-tutorials" title="My tutorials" icon="fas fa-graduation-cap"
                count={d.tutorials.length}
                empty="You are not enrolled in any tutorial. Open a course and press Enroll.">
                <div className="card-grid-2">
                  {d.tutorials.map((t) => (
                    <div key={t.id} className="glass-card dash-card"><div className="card-body">
                      <span className="card-meta">Enrolled tutorial</span>
                      <h3 className="card-title"><Link to={`/academics/courses/${t.slug}`}>{t.course}</Link></h3>
                      <div className="dash-card-actions">
                        <Status s={t.status} />
                        <Link className="btn btn-secondary btn-sm" to={`/academics/courses/${t.slug}`}>Open course</Link>
                      </div>
                    </div></div>
                  ))}
                </div>
              </Section>
            )}

            {show('exam_results') && (
              <Section id="dash-exams" title="Exam results" icon="fas fa-chart-bar"
                count={d.exam_results.length}
                empty="No exam results published for your registration number or email yet.">
                <div className="glass-card dash-card"><div className="card-body">
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>Course</th><th>Evaluation</th><th>Marks</th><th>Grade</th></tr></thead>
                      <tbody>
                        {d.exam_results.map((r) => (
                          <tr key={r.id}><td>{r.course}</td><td>{r.evaluation}</td><td>{r.marks}</td><td>{r.grade}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="dash-card-actions">
                    <Link className="btn btn-secondary btn-sm" to="/academics/exams">Open exam centre</Link>
                    {!!d.exam_results.length && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>Print results</button>
                    )}
                  </div>
                </div></div>
              </Section>
            )}

            {show('competition_results') && (
              <Section id="dash-competitions" title="Competition results" icon="fas fa-trophy"
                count={d.competition_results.length}
                empty="No competition results matched to your name yet.">
                <div className="glass-card dash-card"><div className="card-body">
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>Event</th><th>Category</th><th>Position</th><th>Points</th></tr></thead>
                      <tbody>
                        {d.competition_results.map((c) => (
                          <tr key={c.id}><td>{c.event}</td><td>{c.category}</td><td>{c.position}</td><td>{c.points}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Link className="btn btn-secondary btn-sm" to="/competition-results">All competitions</Link>
                </div></div>
              </Section>
            )}

            {show('purchases') && (
              <Section id="dash-purchases" title="Purchases" icon="fas fa-bag-shopping"
                count={purchasesCount} empty="Nothing bought or claimed yet."
                action={<Link to="/business" className="dash-section-link">Business Hub →</Link>}>
                <div className="dash-list-grid">
                  <div className="glass-card dash-card"><div className="card-body">
                    <h3 className="dash-list-title">Shop orders</h3>
                    {d.purchases.shop_orders.length ? d.purchases.shop_orders.map((o) => (
                      <div key={o.id} className="dash-row">
                        <div>
                          <strong>{o.item}</strong>
                          <span>₦{Number(o.total).toLocaleString()}{o.collected_at ? ` · collected ${new Date(o.collected_at).toLocaleDateString()}` : ''}</span>
                        </div>
                        <Status s={o.status} />
                      </div>
                    )) : <p className="dash-row-empty">No shop orders.</p>}
                  </div></div>
                  <div className="glass-card dash-card"><div className="card-body">
                    <h3 className="dash-list-title">Free claims</h3>
                    {d.purchases.free_claims.length ? d.purchases.free_claims.map((o) => (
                      <div key={o.id} className="dash-row">
                        <div><strong>{o.item}</strong><span>{o.created_at ? new Date(o.created_at).toLocaleDateString() : ''}</span></div>
                        <Status s={o.status} />
                      </div>
                    )) : <p className="dash-row-empty">No claims.</p>}
                  </div></div>
                  <div className="glass-card dash-card"><div className="card-body">
                    <h3 className="dash-list-title">Bookings</h3>
                    {d.purchases.bookings.length ? d.purchases.bookings.map((o) => (
                      <div key={o.id} className="dash-row">
                        <div><strong>{o.title}</strong><span>{o.created_at ? new Date(o.created_at).toLocaleDateString() : ''}</span></div>
                        <Status s={o.status} />
                      </div>
                    )) : <p className="dash-row-empty">No bookings.</p>}
                  </div></div>
                  <div className="glass-card dash-card"><div className="card-body">
                    <h3 className="dash-list-title">Form purchases</h3>
                    {d.purchases.form_purchases.length ? d.purchases.form_purchases.map((o) => (
                      <div key={o.id} className="dash-row">
                        <div><strong>{o.form}</strong><span>₦{Number(o.amount_paid).toLocaleString()}</span></div>
                        <Status s={o.status} />
                      </div>
                    )) : <p className="dash-row-empty">No forms purchased.</p>}
                  </div></div>
                </div>
              </Section>
            )}

            {show('applications') && (
              <Section id="dash-applications" title="Applications" icon="fas fa-file-lines"
                count={applicationsCount} empty="No applications yet.">
                <div className="card-grid-2">
                  {d.applications.tutor.map((a) => (
                    <div key={`t${a.id}`} className="glass-card dash-card"><div className="card-body">
                      <span className="card-meta">Tutor application</span>
                      <h3 className="card-title">{a.preferred_course || 'Tutor'}</h3>
                      <Status s={a.status} />
                    </div></div>
                  ))}
                  {d.applications.membership.map((a) => (
                    <div key={`m${a.id}`} className="glass-card dash-card"><div className="card-body">
                      <span className="card-meta">Membership application</span>
                      <h3 className="card-title">Membership</h3>
                      <Status s={a.status} />
                    </div></div>
                  ))}
                  {d.applications.islamiyya.map((a) => (
                    <div key={`i${a.id}`} className="glass-card dash-card"><div className="card-body">
                      <span className="card-meta">Islamiyya · {a.session}</span>
                      <h3 className="card-title">{a.application_id}</h3>
                      <p className="card-desc">Payment: <Status s={a.payment_status} /></p>
                      <Link className="btn btn-secondary btn-sm" to="/academics/islamiyya/status">View status</Link>
                    </div></div>
                  ))}
                </div>
              </Section>
            )}

            {show('questions') && (
              <Section id="dash-questions" title="My questions" icon="far fa-question-circle"
                count={d.questions.length} empty="You have not asked any questions."
                action={<Link to="/ask" className="dash-section-link">Ask a question →</Link>}>
                <div className="card-grid-1">
                  {d.questions.map((q) => (
                    <div key={q.id} className="glass-card dash-card"><div className="card-body">
                      <h3 className="card-title">{q.question}</h3>
                      {q.answers.length ? q.answers.map((an) => (
                        <p key={an.id} className="card-desc">{an.answer}</p>
                      )) : <p className="card-desc">{q.is_public ? 'Published, awaiting an answer.' : 'Private question, awaiting a reply.'}</p>}
                    </div></div>
                  ))}
                </div>
              </Section>
            )}

            {show('profile') && (
              <Section id="dash-profile" title="My profile" icon="fas fa-user">
                <div className="glass-card dash-card"><div className="card-body">
                  <div className="profile-summary">
                    <div className="profile-facts">
                      <div><span className="profile-fact-label">Email</span><span>{p.email}</span></div>
                      <div><span className="profile-fact-label">Department</span><span>{p.department || 'Not set'}</span></div>
                      <div><span className="profile-fact-label">Level</span><span>{p.level ? `Level ${p.level}` : 'Not set'}</span></div>
                      <div><span className="profile-fact-label">Matric number</span><span>{p.matric_number || 'Not set'}</span></div>
                      <div>
                        <span className="profile-fact-label">Account</span>
                        <span className="dash-capitalize">{p.kind || 'student'}</span>
                      </div>
                    </div>
                    <div className="profile-progress">
                      <div className="profile-progress-value">{p.profile_completion}%</div>
                      <div className="profile-progress-label">profile complete</div>
                      <div className="profile-progress-track" aria-hidden="true">
                        <div style={{ width: `${p.profile_completion}%` }} />
                      </div>
                      {!p.complete && <p className="card-desc">Missing: {p.missing.join(', ')}</p>}
                    </div>
                  </div>
                  <div className="dash-card-actions">
                    <Link to="/profile" className="btn btn-primary btn-sm">Edit profile</Link>
                    <Link to="/settings" className="btn btn-secondary btn-sm">Settings</Link>
                  </div>
                </div></div>
              </Section>
            )}

            <Section id="dash-prefs" title="Preferences" icon="fas fa-sliders">
              <div className="dash-prefs-wrap">
                <IslamCenterSettings />
                <NotificationSettings />
              </div>
            </Section>

            {show('subscription') && (
              <Section id="dash-subscription" title="Subscription" icon="far fa-envelope-open"
                empty="You are not subscribed to NAMETS updates yet.">
                <SubscriptionCard sub={d.subscription ?? null} onChanged={refetch}
                  unverifiedBlocked={!p.email_verified && !p.permissions?.subscribe} />
              </Section>
            )}

            {(p.can_assign_offices || p.can_manage_support) && (
              <Section title="Administration" icon="fas fa-shield-halved">
                <div className="glass-card dash-card admin-strip"><div className="card-body">
                  <div>
                    <h3 className="card-title">Administration</h3>
                    <p className="card-desc">
                      {p.can_assign_offices
                        ? 'Search an existing member and grant or detach an office.'
                        : 'Review and resolve ICT support requests and complaints.'}
                    </p>
                  </div>
                  <div className="dash-card-actions">
                    {p.can_manage_support && (
                      <Link to="/admin/support" className="btn btn-primary btn-sm">ICT Support queue</Link>
                    )}
                    {p.can_assign_offices && <>
                      <Link to="/admin/members" className="btn btn-primary btn-sm">Manage members</Link>
                      <Link to="/admin/tutorials" className="btn btn-secondary btn-sm">Tutorial rosters</Link>
                      <Link to="/admin/data" className="btn btn-secondary btn-sm">Data centre</Link>
                      <a href="/accounts/namets-exco/" className="btn btn-primary btn-sm">Exco Panel</a>
                    </>}
                  </div>
                </div></div>
              </Section>
            )}
          </div>

          <aside className="dash-rail" aria-label="Your summary">
            <div className="rail-card">
              <img className="rail-crest" src="/static/images/logo/namets-mark.svg" alt="" aria-hidden="true" />
              <h3>{p.full_name || user?.email}</h3>
              <p className="rail-sub">
                {[p.department, p.level ? `Level ${p.level}` : '', p.matric_number].filter(Boolean).join(' · ') || 'NAMETS member'}
              </p>
              <Link to="/profile" className="btn btn-primary btn-sm">Edit profile</Link>
            </div>

            <IslamQuick />

            {show('class_reminders') && (
              <div className="rail-card rail-card-left">
                <h3>Coming up</h3>
                {d.class_reminders.length ? d.class_reminders.slice(0, 3).map((x) => (
                  <div key={x.id} className="rail-item">
                    <span className="rail-item-icon" aria-hidden="true"><i className="far fa-clock" /></span>
                    <span className="rail-item-text">
                      <strong>{x.course}{x.title ? ` · ${x.title}` : ''}</strong>
                      <span>{new Date(x.date).toLocaleDateString()} · {x.start_time}{x.location ? ` · ${x.location}` : ''}</span>
                    </span>
                  </div>
                )) : (
                  <p className="rail-sub rail-sub-tight">No upcoming classes yet. Enrol in a tutorial and classes will appear here.</p>
                )}
                <Link to="/academics/tutorials" className="rail-add">+ Browse tutorials</Link>
              </div>
            )}

            {show('notifications') && (
              <div className="rail-card rail-card-left">
                <h3>Notifications{d.notifications.unread > 0 && <span className="section-count">{d.notifications.unread}</span>}</h3>
                {d.notifications.items.length ? d.notifications.items.slice(0, 4).map((n) => (
                  <div key={n.id} className={`rail-item${n.is_read ? '' : ' unread'}`}>
                    <span className="rail-item-icon" aria-hidden="true"><i className={NOTIF_ICON[n.type] || 'fas fa-bell'} /></span>
                    <span className="rail-item-text">
                      <strong>{n.title}</strong>
                      <span>{n.created_at ? new Date(n.created_at).toLocaleString() : ''}</span>
                    </span>
                  </div>
                )) : (
                  <p className="rail-sub rail-sub-tight">Nothing new right now.</p>
                )}
                <Link to="/notifications" className="rail-viewall">View all notifications</Link>
              </div>
            )}

            <Link to="/islam" className="rail-card rail-cta">
              <span className="rail-cta-icon" aria-hidden="true"><i className="fas fa-book-quran" /></span>
              <span>
                <strong>Islam Center</strong>
                <span>Qur’an, Hadith, prophets and the Study Hub</span>
              </span>
            </Link>
          </aside>
        </div>
      </div>
    </DashboardShell>
  )
}
