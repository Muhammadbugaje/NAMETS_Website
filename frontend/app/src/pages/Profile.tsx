import { FormEvent, useEffect, useRef, useState } from 'react'
import ProfileShell from '../components/ProfileShell'
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import {
  apiBlob, apiProfile, apiSaveProfile, downloadBlob, invalidateWorkspaceProfile,
  ProfileCertificate, ProfileCertificatesPayload, ProfilePayload, ProfileUpdate,
} from '../lib/api'
import { invalidateCache, readCache, userCacheKey, writeCache } from '../lib/cache'
import PageLoading from '../components/PageSkeleton'
import PdfPreviewModal from '../components/PdfPreviewModal'
import ProfileSignatureCard from '../components/ProfileSignatureCard'
import '../styles/Profile.css'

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

function certIssued(value: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function ProfileCertificatesCard({ certs }: { certs?: ProfileCertificatesPayload }) {
  const [preview, setPreview] = useState<{ url: string; title: string } | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const urlRef = useRef('')
  const items = certs?.items || []
  const earned = certs?.count ?? 0
  const total = certs?.total ?? items.length
  const inReview = Math.max(0, total - earned)

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
  }, [])

  function closePreview() {
    setPreview(null)
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = ''
    }
  }

  async function view(c: ProfileCertificate) {
    if (busy) return
    setError('')
    setBusy(`view:${c.id}`)
    try {
      const blob = await apiBlob(c.preview_url)
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = URL.createObjectURL(blob)
      setPreview({ url: urlRef.current, title: `${c.title || 'Certificate'} — ${c.number}` })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this certificate.')
    } finally {
      setBusy('')
    }
  }

  async function download(c: ProfileCertificate) {
    if (busy || !c.ready_to_download) return
    setError('')
    setBusy(`dl:${c.id}`)
    try {
      const path = c.download_url || c.preview_url.replace(/\/preview$/, '/download')
      downloadBlob(await apiBlob(path), `${c.number}-certificate.pdf`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download this certificate.')
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="glass-card card-reveal pfx-cert-card" aria-label="My certificates">
      <div className="card-body">
        <div className="pfx-cert-head">
          <div>
            <h3 className="card-title" style={{ margin: 0 }}>
              <i className="fas fa-award" aria-hidden="true" /> My Certificates
            </h3>
            <p className="card-desc" style={{ margin: '3px 0 0' }}>
              Approved NAMETS awards and Study Hub certificates. View them any time and download
              them as often as you need.
            </p>
          </div>
          <div className="pfx-cert-counts">
            <span className="pfx-cert-count"><i className="fas fa-certificate" aria-hidden="true" /> {earned} earned</span>
            {!!certs?.published_count && (
              <span className="pfx-cert-count pub"><i className="fas fa-globe" aria-hidden="true" /> {certs.published_count} published</span>
            )}
            {inReview > 0 && (
              <span className="pfx-cert-count pending"><i className="fas fa-hourglass-half" aria-hidden="true" /> {inReview} in review</span>
            )}
          </div>
        </div>
        {error && (
          <p className="pfx-cert-error" role="alert">
            <i className="fas fa-triangle-exclamation" aria-hidden="true" /> {error}
          </p>
        )}
        {items.length ? (
          <div className="pfx-cert-list">
            {items.map((c) => (
              <article key={c.id} className={`pfx-cert-row${c.ready_to_download ? ' is-ready' : ''}`}>
                <span className="pfx-cert-ico" aria-hidden="true">
                  <i className={`fas ${c.kind === 'award' ? 'fa-award' : 'fa-graduation-cap'}`} />
                </span>
                <div className="pfx-cert-body">
                  <strong>{c.title || c.award_title || 'Certificate'}</strong>
                  <div className="pfx-cert-meta">
                    {c.kind === 'award' && c.category_label ? `${c.category_label} · ` : ''}
                    {c.number}
                    {c.issued_at ? ` · Issued ${certIssued(c.issued_at)}` : ''}
                  </div>
                  <div className="pfx-cert-tags">
                    <span className={`pfx-cert-tag status-${c.status || 'pending'}`}>{c.status_label || c.status}</span>
                    {c.is_published && (
                      <span className="pfx-cert-tag pub"><i className="fas fa-globe" aria-hidden="true" /> Published on public dashboard</span>
                    )}
                    {!c.ready_to_download && (
                      <span className="pfx-cert-tag pending"><i className="fas fa-hourglass-half" aria-hidden="true" /> Download unlocks after verification</span>
                    )}
                  </div>
                </div>
                <div className="pfx-cert-actions">
                  <button type="button" className="pfx-cert-btn" disabled={busy === `view:${c.id}`}
                          onClick={() => void view(c)}>
                    <i className="fas fa-eye" aria-hidden="true" /> {busy === `view:${c.id}` ? 'Opening…' : 'View'}
                  </button>
                  {c.ready_to_download && (
                    <button type="button" className="pfx-cert-btn primary" disabled={busy === `dl:${c.id}`}
                            onClick={() => void download(c)}>
                      <i className="fas fa-download" aria-hidden="true" /> {busy === `dl:${c.id}` ? 'Preparing…' : 'Download'}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="pfx-cert-empty">
            <i className="fas fa-certificate" aria-hidden="true" />
            <span>
              No certificates yet. Verified NAMETS awards and Study Hub certificates will appear
              here, ready to view and download any time.
            </span>
          </div>
        )}
      </div>
      {preview && (
        <PdfPreviewModal
          title={preview.title}
          url={preview.url}
          filename="namets-certificate.pdf"
          onClose={closePreview}
        />
      )}
    </div>
  )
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
      setError(err instanceof Error ? err.message : 'Could not save your profile. Try again.')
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

  if (!ready) {
    return (
      <ProfileShell name="" email={user?.email || ''}>
        <PageLoading label="Loading your profile…" />
      </ProfileShell>
    )
  }
  if (!user) {
    return (
      <ProfileShell name="" email="">
        <section className="empty-state glass card-reveal">
          <span className="empty-state-icon"><i className="fas fa-lock" aria-hidden="true" /></span>
          <h1>Please sign in</h1>
          <p>Your profile is private to your account.</p>
          <Link to="/login" className="btn btn-primary">Sign in</Link>
        </section>
      </ProfileShell>
    )
  }
  if (error && !data) {
    return (
      <ProfileShell name="" email={user.email || ''}>
        <p className="error">Could not load your profile. {error}</p>
      </ProfileShell>
    )
  }
  if (!data) {
    return (
      <ProfileShell name="" email={user.email || ''}>
        <PageLoading label="Loading your profile…" />
      </ProfileShell>
    )
  }

  const p = data.profile
  const pct = p.profile_completion

  return (
    <ProfileShell name={p.full_name} email={p.email}>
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
            <div className="profile-pct" role="img" aria-label={`Profile ${pct}% complete`}>
              <div className="profile-pct-ring">
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx="32" cy="32" r="26" className="pct-track" />
                  <circle cx="32" cy="32" r="26" className="pct-fill"
                          strokeDasharray={(2 * Math.PI * 26).toFixed(2)}
                          strokeDashoffset={(2 * Math.PI * 26 * (1 - pct / 100)).toFixed(2)} />
                </svg>
                <b>{pct}%</b>
              </div>
              <span className="profile-pct-label">complete</span>
            </div>
          </div>
          <div className="profile-progress-track" role="progressbar"
               aria-label="Profile completeness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <div className="profile-progress-fill" style={{ width: `${pct}%` }} />
          </div>

          <form onSubmit={submit} className="pf-form">
            <section className="pf-section" aria-labelledby="pf-sec-personal">
              <h4 id="pf-sec-personal" className="profile-section-title">
                <i className="fas fa-user" aria-hidden="true" /> Personal details
              </h4>
              <div className="pf-grid pf-grid--three">
                <label className="pf-field">
                  <span className="pf-label">First name</span>
                  <input id="pf-first_name" autoComplete="given-name"
                         value={form.first_name || ''} onChange={set('first_name')} required />
                </label>
                <label className="pf-field">
                  <span className="pf-label">Middle name</span>
                  <input id="pf-middle_name" autoComplete="additional-name"
                         value={form.middle_name || ''} onChange={set('middle_name')} />
                </label>
                <label className="pf-field">
                  <span className="pf-label">Last name</span>
                  <input id="pf-last_name" autoComplete="family-name"
                         value={form.last_name || ''} onChange={set('last_name')} required />
                </label>
              </div>
            </section>

            <section className="pf-section" aria-labelledby="pf-sec-study">
              <h4 id="pf-sec-study" className="profile-section-title">
                <i className="fas fa-graduation-cap" aria-hidden="true" /> Study details
              </h4>
              <div className="pf-grid pf-grid--three">
                <label className="pf-field pf-field--wide">
                  <span className="pf-label">Department</span>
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
                <label className="pf-field">
                  <span className="pf-label">Level</span>
                  <select id="pf-level" value={form.level || ''} onChange={set('level')}>
                    <option value="">Choose level…</option>
                    {data.levels.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </label>
                <label className="pf-field">
                  <span className="pf-label">Gender</span>
                  <select id="pf-gender" value={form.gender || ''} onChange={set('gender')}>
                    <option value="">Choose…</option>
                    {data.genders.map((g) => (
                      <option key={g.value} value={g.value}>{g.label}</option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            <section className="pf-section" aria-labelledby="pf-sec-contact">
              <h4 id="pf-sec-contact" className="profile-section-title">
                <i className="fas fa-phone" aria-hidden="true" /> Contact
              </h4>
              <div className="pf-grid pf-grid--two">
                <label className="pf-field">
                  <span className="pf-label">Matric / registration number</span>
                  <input id="pf-matric_number" value={form.matric_number || ''} onChange={set('matric_number')}
                         placeholder="e.g. CPE/22/001" autoComplete="off" />
                </label>
                <label className="pf-field">
                  <span className="pf-label">Phone number</span>
                  <input id="pf-phone_number" value={form.phone_number || ''} onChange={set('phone_number')}
                         placeholder="+234 801 234 5678" inputMode="tel" autoComplete="tel" />
                </label>
              </div>
              <label className="pf-field pf-field--full">
                <span className="pf-label">Address</span>
                <textarea id="pf-address" rows={3} value={form.address || ''} onChange={set('address')}
                          placeholder="House / street / city, state" autoComplete="street-address" />
              </label>
            </section>

            <div className="profile-save-bar">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <i className="fas fa-floppy-disk" aria-hidden="true" /> {saving ? 'Saving…' : 'Save profile'}
              </button>
              <Link to="/dashboard" className="btn btn-secondary">Back to dashboard</Link>
              {message && <p className="profile-save-note" role="status">{message}</p>}
              {error && <p className="error" role="alert">{error}</p>}
            </div>
          </form>
        </div>
      </div>
      <ProfileCertificatesCard certs={data.certificates} />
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
            <div className="checklist-ring" role="img" aria-label={`Profile ${pct}% complete`}>
              <svg viewBox="0 0 72 72" aria-hidden="true">
                <circle cx="36" cy="36" r="30" className="ring-track" />
                <circle cx="36" cy="36" r="30" className="ring-fill"
                        strokeDasharray={`${(2 * Math.PI * 30).toFixed(1)}`}
                        strokeDashoffset={`${(2 * Math.PI * 30 * (1 - pct / 100)).toFixed(1)}`} />
              </svg>
              <span className="checklist-ring-value">{pct}%</span>
            </div>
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
    </ProfileShell>
  )
}
