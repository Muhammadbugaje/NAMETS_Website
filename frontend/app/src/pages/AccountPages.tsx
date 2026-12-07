import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import { apiLibraryDetail, BookDetail as BookDetailType } from '../lib/api'
import { supabase } from '../lib/supabase'

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setMessage('')
    try {
      // SPA accounts live in Supabase — reset there; Django fallback for legacy accounts.
      if (supabase) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/app/reset-password`,
        })
        if (!error) {
          setSent(true)
          setMessage('If an account exists for that email, a reset link is on its way. Check your inbox (and spam folder).')
          return
        }
      }
      const res = await fetch('/accounts/password-reset/', {
        method: 'POST',
        headers: { 'X-CSRFToken': cookie('csrftoken') },
        body: new URLSearchParams({ email }),
        redirect: 'manual',
      })
      if (res.type === 'opaqueredirect' || res.status === 302) {
        setSent(true)
        setMessage('If an account exists for that email, a reset link is on its way.')
      } else {
        setMessage('Enter a valid email address.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (<>
    <PageHero badge="Account" title="Reset Password"
              subtitle="We'll email you a secure link to set a new password." />
    <div className="glass-card card-reveal" style={{ maxWidth: 520 }}>
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="forgot-email">Email address</label>
          <input id="forgot-email" type="email" autoComplete="email" placeholder="Your email address" required
                 value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary auth-submit" disabled={sent || busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
        {message && <p className={sent ? 'auth-ok' : 'auth-error'} role={sent ? 'status' : 'alert'}>{message}</p>}
      </form>
    </div>
    <div className="mt-md"><Link to="/login" className="btn btn-link">← Back to sign in</Link></div>
  </>)
}

export function ResetPassword() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [allowed, setAllowed] = useState(false)
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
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
    if (!supabase) return
    setBusy(true); setMessage('')
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) { setMessage(error.message); return }
    navigate('/dashboard')
  }

  return (<>
    <PageHero badge="Account" title="Set a New Password"
              subtitle="Choose a strong new password for your NAMETS account." />
    <div className="glass-card card-reveal" style={{ maxWidth: 520 }}>
      {!ready ? <div className="card-body"><p>Checking your reset link…</p></div>
        : !allowed ? (
          <div className="card-body">
            <p className="card-desc">
              This reset link has expired or already been used. Request a fresh link and
              open it in the same browser.
            </p>
            <Link to="/forgot-password" className="btn btn-primary btn-sm">Request a new link</Link>
          </div>
        ) : (
          <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
            <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
              {busy ? 'Saving…' : 'Set new password'}
            </button>
            {message && <p className="auth-error" role="alert">{message}</p>}
          </form>
        )}
    </div>
  </>)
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

  return (<>
    <PageHero badge="Stay in touch" title="Unsubscribe"
              subtitle="You will stop receiving NAMETS notification emails." />
    <div className="glass-card card-reveal" style={{ maxWidth: 520 }}>
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="unsub-email">Email address</label>
          <input id="unsub-email" type="email" autoComplete="email" placeholder="Your subscribed email" required
                 value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-secondary auth-submit" disabled={done}>Unsubscribe</button>
        {message && <p className="subscription-note">{message}</p>}
      </form>
    </div>
  </>)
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
