import { FormEvent, useEffect, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { apiProfile, apiSaveProfile, invalidateWorkspaceProfile, ProfilePayload, ProfileUpdate } from '../lib/api'
import { invalidateCache, readCache, userCacheKey, writeCache } from '../lib/cache'
import PageLoading from '../components/PageSkeleton'
import ProfileSignatureCard from '../components/ProfileSignatureCard'
import { supabase } from '../lib/supabase'

function formFrom(d: ProfilePayload): ProfileUpdate {
  return {
    first_name: d.profile.first_name,
    middle_name: d.profile.middle_name,
    last_name: d.profile.last_name,
    phone_number: d.profile.phone_number,
    matric_number: d.profile.matric_number,
    level: d.profile.level,
    gender: d.profile.gender,
    address: d.profile.address,
    department_id: d.profile.department?.id ?? null,
  }
}

const REQUIRED_FIELDS: [string, string][] = [
  ['department', 'Department'], ['level', 'Level'], ['gender', 'Gender'],
  ['matric_number', 'Matric number'], ['phone_number', 'Phone number'],
]

function jumpTo(field: string) {
  const el = document.getElementById(`pf-${field}`)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  window.setTimeout(() => el.focus({ preventScroll: true }), 400)
}

export default function Profile() {
  const { user, ready } = useAuth()
  const cacheKey = userCacheKey(user?.email, 'profile')
  const [data, setData] = useState<ProfilePayload | null>(() => {
    if (!user) return null
    try { return readCache<ProfilePayload>(cacheKey) } catch { return null }
  })
  const [form, setForm] = useState<ProfileUpdate>(() => {
    const cached = data
    return cached ? formFrom(cached) : {}
  })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!ready || !user) return
    apiProfile()
      .then((d) => {
        setData(d)
        setForm(formFrom(d))
        writeCache(cacheKey, d)
      })
      .catch((e) => setError(String(e)))
  }, [ready, user, cacheKey])

  function set<K extends keyof ProfileUpdate>(key: K) {
    return (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const r = await apiSaveProfile(form)
      setData((d) => {
        const next = d ? { ...d, profile: r.profile } : d
        if (next) writeCache(cacheKey, next)
        return next
      })
      // The dashboard greeting, ring and sidebar read the same profile facts.
      invalidateCache([userCacheKey(user?.email, 'dashboard')])
      setMessage(r.profile.complete
        ? 'Profile complete. Your dashboard, applications and results are unlocked.'
        : `Saved. Still needed: ${r.profile.missing.join(', ')}.`)
    } catch (err) {
      setError(String(err))
    } finally {
      setSaving(false)
    }
  }

  async function refreshSignatureFlags() {
    invalidateWorkspaceProfile()
    try {
      const fresh = await apiProfile()
      setData((d) => {
        if (!d) return d
        const next = { ...d, profile: fresh.profile }
        writeCache(cacheKey, next)
        return next
      })
    } catch { /* signature card already reports its own errors */ }
  }

  async function signOut() {
    await supabase?.auth.signOut()
    window.location.href = '/app/'
  }

  if (!ready) return <PageLoading label="Loading your profile…" />
  if (!user) {
    return (
      <section className="empty-state glass card-reveal">
        <span className="empty-state-icon"><i className="fas fa-lock" aria-hidden="true" /></span>
        <h2>Please sign in</h2>
        <p>Your profile is private to your account.</p>
        <Link to="/login" className="btn btn-primary">Sign in</Link>
      </section>
    )
  }
  if (error && !data) return <p className="error">Could not load your profile. {error}</p>
  if (!data) return <PageLoading label="Loading your profile…" />

  const p = data.profile
  const pct = p.profile_completion

  return (
    <DashboardShell title="My Profile">
      <PageHero
        badge={p.is_exco ? 'Executive' : 'My Account'}
        title={p.full_name || p.email}
        subtitle={p.complete
          ? 'Everything about your NAMETS account in one place.'
          : 'Finish these five details to unlock applications, subscriptions and results.'}
      />

      <div className="profile-layout">
      <div className="profile-main">
      <div className="glass-card card-reveal">
        <div className="card-body">
          <div className="profile-head">
            <span className="profile-avatar" aria-hidden="true">
              {(p.full_name || p.email || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
            </span>
            <div className="profile-head-id">
              <h3 className="card-title" style={{ margin: '0 0 2px' }}>
                {p.full_name || 'Your details'}
                {p.is_exco && <span className="badge badge-general" style={{ marginLeft: 8 }}>Exco</span>}
                {p.is_alumni && <span className="badge badge-general" style={{ marginLeft: 6 }}>Alumni</span>}
              </h3>
              <p className="card-desc" style={{ marginBottom: 0 }}>{p.email}</p>
            </div>
            <div className="profile-pct">
              <div style={{ fontSize: 22, fontWeight: 700 }}>{pct}%</div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>complete</div>
            </div>
          </div>
          <div
            aria-label={`Profile ${pct}% complete`}
            style={{ height: 6, borderRadius: 99, background: 'rgba(127,127,127,.2)', margin: '12px 0 4px' }}
          >
            <div style={{
              width: `${pct}%`, height: '100%', borderRadius: 99,
              background: 'var(--accent, #0f766e)', transition: 'width .4s ease',
            }} />
          </div>

          <form onSubmit={submit} style={{ display: 'grid', gap: 12, marginTop: 18 }}>
            <h4 className="profile-section-title"><i className="fas fa-user" aria-hidden="true" /> Personal details</h4>
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <label>First name
                <input id="pf-first_name" value={form.first_name || ''} onChange={set('first_name')} required />
              </label>
              <label>Middle name
                <input id="pf-middle_name" value={form.middle_name || ''} onChange={set('middle_name')} />
              </label>
              <label>Last name
                <input id="pf-last_name" value={form.last_name || ''} onChange={set('last_name')} required />
              </label>
            </div>

            <h4 className="profile-section-title"><i className="fas fa-graduation-cap" aria-hidden="true" /> Study details</h4>
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <label>Department
                <select id="pf-department"
                  value={form.department_id ?? ''}
                  onChange={(e) => setForm((f) => ({
                    ...f, department_id: e.target.value ? Number(e.target.value) : null,
                  }))}
                >
                  <option value="">Choose department…</option>
                  {data.departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </label>
              <label>Level
                <select id="pf-level" value={form.level || ''} onChange={set('level')}>
                  <option value="">Choose level…</option>
                  {data.levels.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>
              <label>Gender
                <select id="pf-gender" value={form.gender || ''} onChange={set('gender')}>
                  <option value="">Choose…</option>
                  {data.genders.map((g) => (
                    <option key={g.value} value={g.value}>{g.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <h4 className="profile-section-title"><i className="fas fa-phone" aria-hidden="true" /> Contact</h4>
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <label>Matric / registration number
                <input id="pf-matric_number" value={form.matric_number || ''} onChange={set('matric_number')}
                       placeholder="e.g. CPE/22/001" />
              </label>
              <label>Phone number
                <input id="pf-phone_number" value={form.phone_number || ''} onChange={set('phone_number')}
                       placeholder="+234 801 234 5678" inputMode="tel" />
              </label>
            </div>

            <label>Address
              <textarea id="pf-address" rows={2} value={form.address || ''} onChange={set('address')} />
            </label>

            <div className="profile-save-bar">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save profile'}
              </button>
              <Link to="/dashboard" className="btn btn-link">Back to dashboard</Link>
              <button type="button" className="btn btn-link" onClick={signOut}>Sign out</button>
            </div>
            {message && <p className="subscription-note">{message}</p>}
            {error && <p className="error">{error}</p>}
          </form>
        </div>
      </div>
      </div>
      <aside className="profile-side">
      {p.can_use_signature && <ProfileSignatureCard onChanged={() => { void refreshSignatureFlags() }} />}
      {p.complete ? (
        <div className="glass-card card-reveal">
          <div className="card-body" style={{ textAlign: 'center', padding: '26px 16px' }}>
            <div className="profile-done-ring" aria-hidden="true">✓</div>
            <h3 className="card-title" style={{ margin: '12px 0 4px' }}>Profile complete</h3>
            <p className="card-desc" style={{ margin: 0 }}>Results, applications and subscriptions are all linked to this account.</p>
          </div>
        </div>
      ) : null}
      {!p.complete && (
        <div className="glass-card card-reveal checklist-card">
          <div className="card-body checklist-body">
            <svg className="checklist-ring" width="72" height="72" viewBox="0 0 72 72" role="img"
                 aria-label={`Profile ${pct}% complete`}>
              <circle cx="36" cy="36" r="30" className="ring-track" />
              <circle cx="36" cy="36" r="30" className="ring-fill"
                      strokeDasharray={`${(2 * Math.PI * 30).toFixed(1)}`}
                      strokeDashoffset={`${(2 * Math.PI * 30 * (1 - pct / 100)).toFixed(1)}`} />
              <text x="36" y="41" textAnchor="middle" className="ring-text">{pct}%</text>
            </svg>
            <div className="checklist-main">
              <h3 className="card-title" style={{ marginTop: 0 }}>Complete your profile</h3>
              <p className="card-desc" style={{ marginTop: 0 }}>
                Tap anything still missing to jump straight to it. A complete profile
                links your results, applications and subscriptions automatically.
              </p>
              <ul className="checklist">
                {REQUIRED_FIELDS.map(([field, label]) => {
                  const done = !p.missing.includes(label)
                  return (
                    <li key={field} className={done ? 'done' : ''}>
                      <button type="button" onClick={() => jumpTo(field)} disabled={done}>
                        <span className="checklist-box" aria-hidden="true">{done ? '✓' : ''}</span>
                        {label}
                        {!done && <span className="checklist-go">Add</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>
      )}
        <div className="glass-card card-reveal">
          <div className="card-body">
            <h3 className="card-title" style={{ marginTop: 0 }}>Account</h3>
            <dl className="account-dl">
              <div><dt>Email</dt><dd>{p.email}</dd></div>
              <div><dt>Account type</dt><dd>{p.is_exco ? 'Executive' : p.is_alumni ? 'Alumni' : 'Student'}</dd></div>
              <div><dt>Matric number</dt><dd>{p.matric_number || '—'}</dd></div>
              <div><dt>Department</dt><dd>{p.department ? `${p.department.name} (${p.department.code})` : '—'}</dd></div>
              <div><dt>Level</dt><dd>{p.level ? `Level ${p.level}` : '—'}</dd></div>
            </dl>
          </div>
        </div>
        <div className="glass-card card-reveal">
          <div className="card-body">
            <h3 className="card-title" style={{ marginTop: 0 }}>Quick links</h3>
            <nav className="profile-quick">
              <Link to="/dashboard"><i className="fas fa-home" aria-hidden="true" /> My Dashboard</Link>
              <Link to="/settings"><i className="fas fa-gear" aria-hidden="true" /> Settings &amp; appearance</Link>
              <Link to="/guide"><i className="far fa-compass" aria-hidden="true" /> Student Guide</Link>
              <Link to="/ask"><i className="far fa-question-circle" aria-hidden="true" /> Ask a Question</Link>
            </nav>
          </div>
        </div>
      </aside>
      </div>
    </DashboardShell>
  )
}
