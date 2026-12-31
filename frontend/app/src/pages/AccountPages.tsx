import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import { apiForgotPassword, apiLibraryDetail, apiResetPasswordDjango, BookDetail as BookDetailType } from '../lib/api'
import { supabase } from '../lib/supabase'
import { appUrl } from '../lib/config'
import AuthShell from '../components/AuthShell'
import '../styles/AccountPages.css'

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function sendNametsEmail() {
    setMessage('')
    try {
      await apiForgotPassword(email.trim())
      setSent(true)
      setMessage('If an account exists for that email, a NAMETS reset email is on its way. Check your inbox (and spam folder).')
    } catch {
      setMessage('We could not send that email right now. Please wait a few minutes and try again, or contact ICT Support below.')
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setMessage('')
    try {
      // SPA accounts live in Supabase — reset there; Django fallback for legacy accounts.
      if (supabase) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: appUrl('/reset-password'),
        })
        if (!error) {
          setSent(true)
          setMessage('If an account exists for that email, a reset link is on its way. Check your inbox (and spam folder).')
          return
        }
      }
      // Supabase could not send (e.g. its sending limit) — fall back to the
      // NAMETS email engine (Brevo/Gmail) instead of failing silently.
      await sendNametsEmail()
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell>
      <div className="auth-form">
        <div className="auth-form-head">
          <h1 className="auth-title">Reset your password</h1>
          <p>Enter the email you registered with and we’ll send you a secure link to set a new password.</p>
        </div>
        <form onSubmit={submit}>
          <div className="auth-field">
            <label htmlFor="forgot-email">Email address</label>
            <input id="forgot-email" type="email" autoComplete="email" placeholder="you@example.com" required
                   value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary auth-submit" disabled={sent || busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
        {message && <p className={sent ? 'auth-ok' : 'auth-error'} role={sent ? 'status' : 'alert'}>{message}</p>}
        <div className="auth-support-fallback">
          <span>Not receiving the email?</span>
          <Link
            to={`/support${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`}
            className="auth-support-link"
          >
            <i className="fas fa-headset" aria-hidden="true" /> Contact ICT Support
          </Link>
        </div>
        <p className="auth-switch">Remembered it? <Link to="/login">Sign in</Link></p>
      </div>
    </AuthShell>
  )
}

export function ResetPassword() {
  const navigate = useNavigate()
  const [djangoLink] = useState(() => {
    const q = new URLSearchParams(window.location.search)
    const uid = q.get('uid') || ''
    const token = q.get('token') || ''
    return uid && token ? { uid, token } : null
  })
  const [confirmPassword, setConfirmPassword] = useState('')
  const [ready, setReady] = useState(false)
  const [allowed, setAllowed] = useState(false)
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (djangoLink) { setReady(true); setAllowed(true); return }
    if (!supabase) { setReady(true); return }
    let alive = true
    const allow = () => { if (alive) { setAllowed(true); setReady(true) } }
    supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') allow()
    })
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) allow()
      else if (alive) setReady(true)
    })
    return () => { alive = false }
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (djangoLink) {
      if (password.length < 8) { setMessage('Password must be at least 8 characters.'); return }
      if (password !== confirmPassword) { setMessage('Passwords do not match.'); return }
      setBusy(true); setMessage('')
      try {
        await apiResetPasswordDjango(djangoLink.uid, djangoLink.token, password)
        navigate('/login')
      } catch (err) {
        setMessage(err instanceof Error ? err.message : 'This reset link is invalid or expired.')
      } finally {
        setBusy(false)
      }
      return
    }
    if (!supabase) return
    setBusy(true); setMessage('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) { setMessage(error.message); return }
    navigate('/dashboard')
  }

  return (
    <AuthShell>
      <div className="auth-form">
        <div className="auth-form-head">
          <h1 className="auth-title">Set a new password</h1>
          <p>Choose a strong new password for your NAMETS account.</p>
        </div>
      {!ready ? <p className="auth-note">Checking your reset link…</p>
        : !allowed ? (
          <div>
            <p className="auth-note">
              This reset link has expired or already been used. Request a fresh link and
              open it in the same browser.
            </p>
            <Link to="/forgot-password" className="btn btn-primary auth-submit" style={{ textAlign: 'center' }}>Request a new link</Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="auth-field" style={{ marginBottom: 0 }}>
              <label htmlFor="reset-password">New password</label>
              <div className="pw-wrap">
                <input id="reset-password" type={showPw ? 'text' : 'password'}
                       autoComplete="new-password" required minLength={8}
                       placeholder="At least 8 characters" value={password}
                       onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="pw-eye" tabIndex={-1}
                        aria-label={showPw ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPw((v) => !v)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                </button>
              </div>
            </div>
            {djangoLink && (
              <div className="auth-field" style={{ marginBottom: 0 }}>
                <label htmlFor="reset-confirm">Confirm new password</label>
                <input id="reset-confirm" type={showPw ? 'text' : 'password'}
                       autoComplete="new-password" required minLength={8}
                       placeholder="Repeat your new password" value={confirmPassword}
                       onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
            )}
            <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
              {busy ? 'Saving…' : 'Set new password'}
            </button>
            {message && <p className="auth-error" role="alert">{message}</p>}
          </form>
        )}
      </div>
    </AuthShell>
  )
}

export function Unsubscribe() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const res = await fetch('/communications/unsubscribe/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body: new URLSearchParams({ email }),
      redirect: 'manual',
    })
    setDone(true)
    setMessage(res.status === 429
      ? 'Too many attempts. Please wait a few minutes.'
      : 'If that email was subscribed, it has been unsubscribed.')
  }

  return (
    <AuthShell>
      <div className="auth-form unsubscribe-form">
        <div className="auth-form-head">
          <h1 className="auth-title">Unsubscribe</h1>
          <p>You will stop receiving NAMETS notification emails. You can resubscribe anytime from your dashboard.</p>
        </div>
        <form onSubmit={submit} className="unsubscribe-form-body">
          <div className="auth-field unsubscribe-field">
            <label htmlFor="unsub-email">Email address</label>
            <input id="unsub-email" type="email" autoComplete="email" placeholder="Your subscribed email" required
                   value={email} onChange={(e) => setEmail(e.target.value)}
                   aria-describedby="unsub-helper" />
            <p id="unsub-helper" className="auth-hint unsubscribe-hint">
              Enter the exact address that receives NAMETS emails. Unsubscribing stops announcement, event and prayer-time notifications.
            </p>
          </div>
          <div className="unsubscribe-actions">
            <button type="submit" className="btn btn-secondary auth-submit" disabled={done}>
              <i className="fas fa-envelope-open-text" aria-hidden="true" /> {done ? 'Unsubscribed' : 'Unsubscribe'}
            </button>
          </div>
          {message && <p className="subscription-note" role="status">{message}</p>}
        </form>
        <p className="auth-switch">
          Changed your mind? <Link to="/dashboard">Back to dashboard</Link>
        </p>
      </div>
    </AuthShell>
  )
}

export function BookDetail() {
  const { id } = useParams()
  const { data, error } = useCachedData<BookDetailType>(`library-${id}`, () => apiLibraryDetail(Number(id)))
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>
  return (<>
    <div className="bd-wrap">
      <Link to="/academics/library" className="bd-back"><i className="fas fa-arrow-left"></i> Back to Library</Link>
      <div className="bd-hero">
        <div className="bd-cover-wrap">
          {data.cover ? <img src={data.cover} alt={data.title} /> : <i className="fas fa-book"></i>}
        </div>
        <div className="bd-info">
          {data.category && <span className="bd-cat">{data.category}</span>}
          <h1>{data.title}</h1>
          <p className="bd-author">{data.author}</p>
          {data.description && <p className="bd-desc">{data.description}</p>}
          {data.file && <a className="btn btn-primary" href={data.file} download>Download Book</a>}
        </div>
      </div>
    </div>
  </>)
}
