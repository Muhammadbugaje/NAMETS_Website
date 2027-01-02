import { isApp } from '../native/bridge'
import { FormEvent, KeyboardEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { appUrl, config } from '../lib/config'
import { ApiRequestError, apiDjangoLogin, apiRegister, apiSendVerification } from '../lib/api'
import ActionButton from './ActionButton'

export type AuthMode = 'login' | 'signup'

// Probe once per tab so the Google button is only shown when the provider is
// actually enabled. It used to sit on every auth screen and fail on click.
let googleProviderProbe: Promise<boolean> | null = null
function googleProviderAvailable(): Promise<boolean> {
  if (!supabase || !config.supabaseUrl) return Promise.resolve(false)
  if (!googleProviderProbe) {
    googleProviderProbe = fetch(`${config.supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: config.supabaseAnonKey },
    })
      .then(async (res) => {
        if (!res.ok) return false
        const j = await res.json().catch(() => null)
        return Boolean(j?.external?.google)
      })
      .catch(() => {
        googleProviderProbe = null
        return false
      })
  }
  return googleProviderProbe
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  )
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.9 4.24A9.2 9.2 0 0 1 12 4c7 0 10 8 10 8a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.5 13.5 0 0 0 2 12s3 8 10 8a10.74 10.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

interface Props {
  initialMode?: AuthMode
  onSuccess?: () => void
  /** Rendered outside the SPA router (full pages still fine). */
  fullPage?: boolean
}

type BusyAction = 'login' | 'signup' | 'google' | null

export default function AuthForm({ initialMode = 'login', onSuccess, fullPage = false }: Props) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [terms, setTerms] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [caps, setCaps] = useState(false)
  const [busyAction, setBusyAction] = useState<BusyAction>(null)
  const [message, setMessage] = useState('')
  const [kind, setKind] = useState<'error' | 'ok'>('error')
  const [awaiting, setAwaiting] = useState(false)
  const [resendBusy, setResendBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [googleReady, setGoogleReady] = useState(false)
  const navigate = useNavigate()

  const busy = busyAction !== null

  useEffect(() => {
    let alive = true
    // Google does not sign people in from inside an app.
    if (isApp) return
    googleProviderAvailable().then((ok) => { if (alive) setGoogleReady(ok) })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(t)
  }, [cooldown])

  // Supabase is optional here: NAMETS-native accounts (Django API below)
  // work on every deployment, so the form never dead-ends.
  const checks = [
    { label: '8+ characters', ok: password.length >= 8 },
    { label: 'A number', ok: /\d/.test(password) },
    { label: 'Upper & lower case', ok: /[A-Z]/.test(password) && /[a-z]/.test(password) },
  ]
  const strength = checks.filter((c) => c.ok).length
  const firstName = name.trim().split(/\s+/).filter(Boolean)[0] || ''
  const verifyRedirect = appUrl('/dashboard?welcome=1')

  function capsCheck(e: KeyboardEvent) {
    try { setCaps(Boolean(e.getModifierState?.('CapsLock'))) } catch { /* noop */ }
  }

  function finish() {
    if (onSuccess) onSuccess()
    else navigate('/dashboard')
  }

  function storeDjangoToken(token: string) {
    try { localStorage.setItem('namets.djangoToken', token) } catch { /* noop */ }
    window.dispatchEvent(new Event('namets-django-auth'))
  }

  /** True when nothing more needs doing: signed in, or told to wait. */
  async function tryDjangoLogin(): Promise<boolean> {
    try {
      const r = await apiDjangoLogin(email.trim(), password)
      storeDjangoToken(r.token)
      finish()
      return true
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 429) {
        setKind('error'); setMessage(err.message)
        return true
      }
      return false
    }
  }

  function friendlyAuthError(raw: string): string {
    if (/rate limit/i.test(raw)) {
      return 'Too many emails were requested just now, so sending is paused for a short while. Please wait a few minutes (the resend timer below counts down), then try again — if an earlier verification email arrived, its link may still work.'
    }
    if (/already registered|already exists/i.test(raw)) {
      return 'An account with this email already exists — try signing in instead.'
    }
    return raw
  }

  function showVerify(sentMessage: string) {
    setAwaiting(true)
    setKind('ok')
    setMessage(sentMessage)
    setCooldown(60)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusyAction(mode); setMessage(''); setAwaiting(false)
    try {
      if (mode === 'login') {
        if (!supabase) {
          if (await tryDjangoLogin()) return
          setKind('error'); setMessage('We could not sign you in. Check your email and password, then try again.')
          return
        }
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error && await tryDjangoLogin()) return
        if (error) {
          if (/rate limit/i.test(error.message)) {
            setKind('error'); setMessage(friendlyAuthError(error.message)); setCooldown(180)
          } else if (/not confirmed|email not confirmed/i.test(error.message)) {
            showVerify('Your email is not verified yet — we can send a fresh verification link below.')
          } else {
            setKind('error'); setMessage(friendlyAuthError(error.message))
          }
          return
        }
        finish()
      } else {
        if (!terms) {
          setKind('error'); setMessage('Please agree to the Terms of Service and Privacy Policy before creating an account.')
          return
        }
        // NAMETS-native registration first: instant dashboard access, then
        // verification happens from the dashboard banner (Brevo/Gmail email).
        try {
          const r = await apiRegister(name.trim(), email.trim(), password, terms)
          storeDjangoToken(r.token)
          if (onSuccess) onSuccess()
          else navigate('/dashboard?welcome=1')
          return
        } catch (regErr) {
          const regMsg = regErr instanceof Error ? regErr.message : ''
          if (/already exists/i.test(regMsg)) {
            setKind('error')
            setMessage('An account with this email already exists. Please sign in instead.')
            setMode('login')
            return
          }
          // Fall through to Supabase signup as a backup path.
        }
        if (!supabase) {
          setKind('error')
          setMessage('Could not create your account right now. Please check your connection and try again in a moment.')
          return
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim() },
            // Always the canonical public HTTPS origin — never localhost.
            emailRedirectTo: verifyRedirect,
          },
        })
        if (error) {
          setKind('error'); setMessage(friendlyAuthError(error.message))
          if (/rate limit/i.test(error.message)) {
            setAwaiting(true); setCooldown(180)
          }
          return
        }
        if (data.session) {
          // Instant dashboard (confirmation handled by the verify banner there).
          if (onSuccess) onSuccess()
          else navigate('/dashboard?welcome=1')
          return
        }
        showVerify('We sent a verification link to your email. Open it to finish creating your NAMETS account.')
      }
    } finally {
      setBusyAction(null)
    }
  }

  async function resend() {
    if (resendBusy || cooldown > 0) return
    if (!supabase) {
      setResendBusy(true); setMessage('')
      try {
        await apiSendVerification()
        setKind('ok')
        setMessage('A fresh verification link is on its way. Please check your inbox (and spam folder).')
        setCooldown(60)
      } catch {
        setKind('error'); setMessage('Could not send the email right now — please try again shortly.')
      } finally {
        setResendBusy(false)
      }
      return
    }
    setResendBusy(true); setMessage('')
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: verifyRedirect },
      })
      if (error) {
        if (/rate limit/i.test(error.message)) {
          setKind('error'); setMessage(friendlyAuthError(error.message)); setCooldown(180)
        } else if (/already.*confirm|confirmed/i.test(error.message)) {
          setKind('ok')
          setMessage('This email is already verified — sign in to continue.')
          setAwaiting(false)
          setMode('login')
        } else {
          setKind('error'); setMessage(friendlyAuthError(error.message))
        }
        return
      }
      setKind('ok')
      setMessage('A fresh verification link is on its way. Please check your inbox (and spam folder).')
      setCooldown(60)
    } finally {
      setResendBusy(false)
    }
  }

  async function google() {
    if (busy) return
    setMessage('')
    if (!supabase) {
      setKind('error')
      setMessage('Google sign-in is not available here — please use email sign-in below (it works right away).')
      return
    }
    // If the Google provider isn't enabled on the Supabase project yet,
    // fail politely here instead of bouncing to Supabase's raw error page.
    try {
      const res = await fetch(`${config.supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: config.supabaseAnonKey },
      })
      const j = await res.json().catch(() => null)
      if (j?.external && j.external.google === false) {
        setKind('error')
        setMessage('Google sign-in is not enabled on this deployment yet — please use email sign-in below (it works right away).')
        return
      }
    } catch { /* fall through to the OAuth attempt */ }
    setBusyAction('google')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: appUrl('/dashboard') },
    })
    if (error) { setKind('error'); setMessage(error.message); setBusyAction(null) }
  }

  function switchMode(next: AuthMode) {
    setMode(next)
    setMessage('')
    setAwaiting(false)
    setTerms(false)
  }

  const isLogin = mode === 'login'
  const busyTitle = busyAction === 'google'
    ? 'Connecting to Google…'
    : busyAction === 'signup'
      ? 'Creating your account…'
      : 'Signing you in…'
  const busySub = busyAction === 'signup'
    ? 'Sending your verification email — just a moment…'
    : busyAction === 'google'
      ? 'You will return to NAMETS right after.'
      : 'Welcome back to NAMETS'

  return (
    <div className="auth-form">
      {busy && (
        <div className="auth-loading-overlay" role="status" aria-live="polite">
          <div className="auth-loading-crest">
            <img src="/static/images/logo/namets-mark.svg" alt="" aria-hidden="true" />
            <span className="auth-loading-ring" aria-hidden="true"></span>
          </div>
          <strong>{busyTitle}</strong>
          <span>{busySub}</span>
        </div>
      )}

      {awaiting ? (
        <div className="verify-panel">
          <div className="verify-badge" aria-hidden="true">
            <img src="/static/images/logo/namets-mark.svg" alt="" />
            <span className="verify-ring"></span>
          </div>
          <div className="auth-form-head" style={{ marginBottom: 0 }}>
            <h1 className="auth-title">Marhaba{firstName ? `, ${firstName}` : ''} — welcome to NAMETS!</h1>
            <p>
              We sent a verification email to <strong>{email.trim() || 'your email address'}</strong>.
              Open it and tap <strong>Verify your email</strong> to finish creating your account.
            </p>
          </div>
          <ol className="verify-steps">
            <li>Open the email from NAMETS (check spam/promotions if it is missing).</li>
            <li>Tap <strong>Verify your email</strong> — the link opens NAMETS securely over HTTPS.</li>
            <li>Complete your profile and everything links to you automatically.</li>
          </ol>
          {message && (
            <p className={kind === 'error' ? 'auth-error' : 'auth-ok'} role={kind === 'error' ? 'alert' : 'status'}>
              {message}
            </p>
          )}
          <button type="button" className="btn btn-primary auth-submit" onClick={resend}
                  disabled={resendBusy || cooldown > 0}>
            {resendBusy && <span className="btn-spinner" aria-hidden="true"></span>}
            {resendBusy ? 'Sending…' : cooldown > 0 ? `Resend verification email (${Math.floor(cooldown / 60)}:${String(cooldown % 60).padStart(2, '0')})` : 'Resend verification email'}
          </button>
          <p className="auth-hint" style={{ marginTop: 12 }}>
            Already verified?{' '}
            <button type="button" className="linklike" onClick={() => switchMode('login')}>Sign in</button>
            {' · '}
            <button type="button" className="linklike" onClick={() => setAwaiting(false)}>Use a different email</button>
          </p>
          <p className="auth-hint">If an account already exists for this email, sign in instead — verification emails are only sent for new accounts.</p>
        </div>
      ) : (<>
        <div className="auth-form-head">
          <h1 className="auth-title">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
          <p>{isLogin
            ? 'Sign in to your NAMETS dashboard — results, subscriptions and applications in one place.'
            : 'Join NAMETS in seconds. Exco roles are assigned by an administrator once you register.'}</p>
        </div>

        {supabase && googleReady && (<>
        <button type="button" className="auth-google" onClick={google} disabled={busy}>
          {busyAction === 'google'
            ? <span className="btn-spinner dark" aria-hidden="true"></span>
            : <GoogleMark />}
          {busyAction === 'google' ? 'Connecting…' : 'Continue with Google'}
        </button>
        <div className="auth-divider" aria-hidden="true"><span>or with email</span></div>
        </>)}

        <form onSubmit={submit} noValidate={false}>
          {!isLogin && (
            <div className="auth-field">
              <label htmlFor="auth-name">Full name</label>
              <input id="auth-name" type="text" autoComplete="name" required
                     placeholder="e.g. Fatima Bello" value={name}
                     onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <div className="auth-field">
            <label htmlFor="auth-email">Email address</label>
            <input id="auth-email" type="email" autoComplete="email" required
                   placeholder="you@example.com" value={email}
                   onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <div className="pw-wrap">
              <input id="auth-password" type={showPw ? 'text' : 'password'}
                     autoComplete={isLogin ? 'current-password' : 'new-password'}
                     required minLength={isLogin ? undefined : 8}
                     placeholder={isLogin ? 'Your password' : 'Create a password (min. 8 characters)'}
                     value={password} onChange={(e) => setPassword(e.target.value)}
                     onKeyUp={capsCheck} onKeyDown={capsCheck} />
              <button type="button" className="pw-eye" tabIndex={-1}
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPw((v) => !v)}>
                <EyeIcon open={showPw} />
              </button>
            </div>
            {caps && <p className="auth-hint warn">Caps Lock is on</p>}
            {!isLogin && password && (
              <div className="pw-strength" aria-label={`Password strength ${strength} of 3`}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`pw-bar${i < strength ? ' on' : ''}`} />
                ))}
                <span className="pw-checks">
                  {checks.map((c) => (
                    <span key={c.label} className={c.ok ? 'ok' : ''}>{c.ok ? '✓ ' : ''}{c.label}</span>
                  ))}
                </span>
              </div>
            )}
          </div>

          {!isLogin && (
            <div className={`auth-legal auth-legal--consent${terms ? ' is-checked' : ''}`}>
              <input
                id="auth-terms"
                className="auth-legal-input"
                type="checkbox"
                required
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
              />
              <label htmlFor="auth-terms" className="auth-legal-label">
                <span className="auth-legal-box" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path d="M2.2 6.2 4.8 8.8 9.8 3.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="auth-legal-copy">
                  <strong>I agree to the Terms of Service &amp; Privacy Policy</strong>
                  <small>Required before creating your NAMETS account.</small>
                </span>
              </label>
              <p className="auth-legal-note">
                By creating an account you accept our{' '}
                <a href="/terms/" target="_blank" rel="noopener noreferrer">Terms of Service</a>
                {' '}and confirm you have read our{' '}
                <a href="/privacy/" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
              </p>
            </div>
          )}

          {isLogin && (
            <div className="auth-row-end">
              {fullPage
                ? <Link to="/forgot-password">Forgot password?</Link>
                : <button type="button" className="linklike" onClick={() => navigate('/forgot-password')}>Forgot password?</button>}
            </div>
          )}

          {isLogin && (
            <div className="auth-legal auth-legal--notice" role="note">
              <span className="auth-legal-shield" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3 20 6v5c0 5.25-3.4 8.74-8 10-4.6-1.26-8-4.75-8-10V6l8-3Z" />
                  <path d="m9 12 2 2 4-5" />
                </svg>
              </span>
              <p>
                By signing in, you agree to our{' '}
                <a href="/terms/" target="_blank" rel="noopener noreferrer">Terms of Service</a>
                {' '}and acknowledge our{' '}
                <a href="/privacy/" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
              </p>
            </div>
          )}

          <ActionButton type="submit" className="btn btn-primary auth-submit" disabled={busy}
                        loading={busy && busyAction !== 'google'}>
            {isLogin ? 'Sign in' : 'Create account'}
          </ActionButton>
          {!isLogin && (
            <p className="auth-hint" style={{ marginTop: 10, textAlign: 'center' }}>
              We will email you a secure verification link to confirm your address.
            </p>
          )}
        </form>

        {message && (
          <p className={kind === 'error' ? 'auth-error' : 'auth-ok'} role={kind === 'error' ? 'alert' : 'status'}>
            {message}
          </p>
        )}

        <p className="auth-switch">
          {isLogin ? <>New to NAMETS?{' '}
            <button type="button" className="linklike" onClick={() => switchMode('signup')}>Create an account</button></>
          : <>Already have an account?{' '}
            <button type="button" className="linklike" onClick={() => switchMode('login')}>Sign in</button></>}
        </p>
      </>)}
    </div>
  )
}
