import { FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { apiErrorMessage, apiSubmitSupport, SupportRequestItem } from '../lib/api'
import '../styles/Support.css'

const CATEGORIES = [
  { value: 'password_reset', label: 'Password or sign-in help' },
  { value: 'email_verification', label: 'Email verification' },
  { value: 'account_access', label: 'Account access / suspension' },
  { value: 'profile_update', label: 'Profile or records correction' },
  { value: 'technical', label: 'Website or app problem' },
  { value: 'complaint', label: 'Complaint or feedback' },
  { value: 'other', label: 'Other' },
]

const HELPS = [
  {
    icon: 'fas fa-key',
    title: 'Password & sign-in help',
    text: 'ICT can trigger a secure password reset email after confirming your identity.',
  },
  {
    icon: 'fas fa-envelope-open-text',
    title: 'Email verification',
    text: 'If your verification email never arrived, ICT can verify your account and notify you.',
  },
  {
    icon: 'fas fa-user-pen',
    title: 'Records & profile corrections',
    text: 'Need a name, matric number or department fixed? Tell us what is wrong and we will guide you.',
  },
  {
    icon: 'fas fa-bug',
    title: 'Website problems & complaints',
    text: 'Report a broken page, payment issue or anything that needs the association’s attention.',
  },
]

function formatDate(value: string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export default function Support() {
  const [params] = useSearchParams()
  const [email, setEmail] = useState(params.get('email') || '')
  const [fullName, setFullName] = useState(params.get('name') || '')
  const [identifier, setIdentifier] = useState(params.get('identifier') || '')
  const [category, setCategory] = useState(
    params.get('category') && CATEGORIES.some((c) => c.value === params.get('category'))
      ? (params.get('category') as string)
      : 'password_reset',
  )
  const leaving = params.get('about') === 'delete'
  const [subject, setSubject] = useState(leaving ? 'Delete my account' : '')
  const [details, setDetails] = useState(leaving ? 'Please delete my NAMETS account and the personal details kept with it.' : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<SupportRequestItem | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setError('')
    if (!identifier.trim() && !details.trim()) {
      setError('Add your matric number, username, phone number or a short description so ICT can find your account.')
      return
    }
    setBusy(true)
    try {
      const r = await apiSubmitSupport({
        email: email.trim(),
        full_name: fullName.trim(),
        identifier: identifier.trim(),
        category,
        subject: subject.trim(),
        details: details.trim(),
      })
      setCreated(r.request)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setCreated(null)
    setSubject('')
    setDetails('')
    setIdentifier('')
    setError('')
  }

  return (
    <div className="support-page">
      <PageHero
        badge="ICT Support"
        title="How can we help?"
        subtitle="Submit a support request or complaint to the NAMETS ICT team. We reply by email after reviewing your details."
      />

      <div className="support-grid">
        <section className="glass-card support-form-card card-reveal" aria-labelledby="support-form-title">
          <div className="card-body">
            {created ? (
              <div className="support-success" role="status">
                <span className="support-success-icon" aria-hidden="true">
                  <i className="fas fa-circle-check" />
                </span>
                <span className="support-ticket-chip">Ticket {created.ticket}</span>
                <h2 id="support-form-title">Request received</h2>
                <p>
                  Assalamu Alaikum{created.full_name ? `, ${created.full_name.split(/\s+/)[0]}` : ''}.
                  Our ICT team will review your request and reply to{' '}
                  <strong>{created.email}</strong>. Keep your ticket number for reference.
                </p>
                <dl className="support-receipt">
                  <div>
                    <dt>Category</dt>
                    <dd>{created.category_label}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd><span className="support-status-badge">{created.status_label}</span></dd>
                  </div>
                  {created.subject && (
                    <div>
                      <dt>Subject</dt>
                      <dd>{created.subject}</dd>
                    </div>
                  )}
                  {created.created_at && (
                    <div>
                      <dt>Submitted</dt>
                      <dd>{formatDate(created.created_at)}</dd>
                    </div>
                  )}
                </dl>
                <div className="support-success-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={reset}>
                    Submit another request
                  </button>
                  <Link to="/login" className="btn btn-secondary btn-sm">Back to sign in</Link>
                </div>
              </div>
            ) : (
              <>
                <div className="support-form-head">
                  <span className="support-eyebrow">
                    <i className="fas fa-headset" aria-hidden="true" /> Contact ICT
                  </span>
                  <h2 id="support-form-title">Tell us what happened</h2>
                  <p>
                    Include your registered email and any identifying detail (matric number, username or
                    phone number) so the team can locate your account. Fields marked * are required.
                  </p>
                </div>

                <form className="support-form" onSubmit={submit} noValidate={false}>
                  <div className="support-form-grid">
                    <label className="support-field">
                      <span>Email address *</span>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                      <small>Use the email tied to your NAMETS account.</small>
                    </label>
                    <label className="support-field">
                      <span>Full name</span>
                      <input
                        type="text"
                        autoComplete="name"
                        maxLength={160}
                        placeholder="e.g. Aisha Bello"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </label>
                    <label className="support-field">
                      <span>Matric number / username / phone</span>
                      <input
                        type="text"
                        maxLength={160}
                        placeholder="e.g. CPE/21/009 or 0803…"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                      />
                    </label>
                    <label className="support-field">
                      <span>Category *</span>
                      <select value={category} onChange={(e) => setCategory(e.target.value)}>
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="support-field support-field--wide">
                      <span>Subject</span>
                      <input
                        type="text"
                        maxLength={180}
                        placeholder="A short summary, e.g. Unable to sign in after password reset"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                      />
                    </label>
                    <label className="support-field support-field--wide">
                      <span>What do you need help with?</span>
                      <textarea
                        rows={5}
                        maxLength={4000}
                        placeholder="Describe the issue, complaint or correction. Add dates, error messages or what you have already tried."
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                      />
                    </label>
                  </div>

                  {error && <p className="support-error" role="alert">{error}</p>}

                  <div className="support-form-actions">
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                      <i className={busy ? 'fas fa-spinner fa-spin' : 'fas fa-paper-plane'} aria-hidden="true" />
                      {busy ? 'Sending request…' : 'Submit to ICT Support'}
                    </button>
                    <span className="support-form-privacy">
                      <i className="fas fa-lock" aria-hidden="true" /> Only NAMETS ICT officers and admins see your request.
                    </span>
                  </div>
                </form>
              </>
            )}
          </div>
        </section>

        <aside className="support-side" aria-label="How ICT support works">
          <div className="support-side-card support-side-card--green card-reveal">
            <h2>How it works</h2>
            <ol className="support-steps">
              <li>
                <strong>Submit your details</strong>
                <span>We create a tracked ticket for your request.</span>
              </li>
              <li>
                <strong>ICT reviews it</strong>
                <span>An officer checks your record and fixes what they can.</span>
              </li>
              <li>
                <strong>You get an email</strong>
                <span>We notify you when your request is updated or resolved.</span>
              </li>
            </ol>
          </div>

          <div className="support-side-card card-reveal">
            <h2>What we can help with</h2>
            <ul className="support-help-list">
              {HELPS.map((h) => (
                <li key={h.title}>
                  <span className="support-help-icon" aria-hidden="true"><i className={h.icon} /></span>
                  <div>
                    <strong>{h.title}</strong>
                    <span>{h.text}</span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="support-side-links">
              <Link to="/forgot-password" className="support-side-link">
                <i className="fas fa-key" aria-hidden="true" /> Reset your password yourself
              </Link>
              <Link to="/contact" className="support-side-link">
                <i className="fas fa-address-book" aria-hidden="true" /> General contact details
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
