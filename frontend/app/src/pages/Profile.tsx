import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { apiProfile, apiSaveProfile, ProfilePayload, ProfileUpdate } from '../lib/api'
import { supabase } from '../lib/supabase'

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
  const [data, setData] = useState<ProfilePayload | null>(null)
  const [form, setForm] = useState<ProfileUpdate>({})
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!ready || !user) return
    apiProfile()
      .then((d) => {
        setData(d)
        setForm({
          first_name: d.profile.first_name,
          middle_name: d.profile.middle_name,
          last_name: d.profile.last_name,
          phone_number: d.profile.phone_number,
          matric_number: d.profile.matric_number,
          level: d.profile.level,
          gender: d.profile.gender,
          address: d.profile.address,
          department_id: d.profile.department?.id ?? null,
        })
      })
      .catch((e) => setError(String(e)))
  }, [ready, user])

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
      setData((d) => (d ? { ...d, profile: r.profile } : d))
      setMessage(r.profile.complete
        ? 'Profile complete. Your dashboard, applications and results are unlocked.'
        : `Saved. Still needed: ${r.profile.missing.join(', ')}.`)
    } catch (err) {
      setError(String(err))
    } finally {
      setSaving(false)
    }
  }

  async function signOut() {
    await supabase?.auth.signOut()
    window.location.href = '/app/'
  }

  if (!ready) return <p>Loading…</p>
  if (!user) {
    return (
      <section className="empty-state glass card-reveal">
        <span className="empty-state-icon">🔐</span>
        <h2>Please sign in</h2>
        <p>Your profile is private to your account.</p>
        <Link to="/login" className="btn btn-primary">Sign in</Link>
      </section>
    )
  }
  if (error && !data) return <p className="error">Could not load your profile. {error}</p>
  if (!data) return <p>Loading…</p>

  const p = data.profile
  const pct = p.profile_completion

  return (
    <>
      <PageHero
        badge={p.is_exco ? 'Executive' : 'My Account'}
        title={p.full_name || p.email}
        subtitle={p.complete
          ? 'Everything about your NAMETS account in one place.'
          : 'Finish these five details to unlock applications, subscriptions and results.'}
      />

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
                        {!done && <span className="checklist-go">add →</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="glass-card card-reveal" style={{ maxWidth: 720 }}>
        <div className="card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <h3 className="card-title" style={{ marginBottom: 2 }}>
                {p.full_name || 'Your details'}
                {p.is_exco && <span className="badge badge-general" style={{ marginLeft: 8 }}>✓ Exco</span>}
                {p.is_alumni && <span className="badge badge-general" style={{ marginLeft: 6 }}>Alumni</span>}
              </h3>
              <p className="card-desc" style={{ marginBottom: 0 }}>{p.email}</p>
            </div>
            <div style={{ textAlign: 'right' }}>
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
    </>
  )
}
