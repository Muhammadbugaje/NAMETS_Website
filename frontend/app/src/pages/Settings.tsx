import { FormEvent, useEffect, useRef, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { accessToken, supabase } from '../lib/supabase'
import { apiChangePassword, apiSaveSettings, apiSettings, SettingsPayload } from '../lib/api'
import { invalidateCache, readCache, userCacheKey, writeCache } from '../lib/cache'
import { isApp } from '../native/bridge'
import {
  canNotify, loadNotifyPrefs, saveNotifyPrefs, notifyPermission, requestNotifyPermission,
  NOTIFY_EVENT, NotifyCategory, NotifyPrefs,
} from '../lib/notify'
import {
  ACCENTS, DENSITIES, LAYOUTS, THEMES, UiPrefs, applyUiPrefs,
} from '../lib/prefs'
import { runThemeReveal } from '../lib/themeReveal'
import OpeningSettings from '../components/OpeningSettings'
import '../styles/Settings.css'

const LABELS: Record<string, string> = {
  profile: 'My Profile', subscription: 'Subscription', notifications: 'Notifications',
  pinned_events: 'Pinned Events',
  cbt_attempts: 'CBT Results', tutorials: 'My Tutorials', class_reminders: 'Class Reminders',
  exam_results: 'Exam Results', competition_results: 'Competition Results',
  purchases: 'Purchases', applications: 'Applications', questions: 'My Questions',
}

function PasswordCard() {
  const { user } = useAuth()
  const [currentPw, setCurrentPw] = useState('')
  const [pw, setPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)

  const isNametsAccount = (() => {
    try { if (localStorage.getItem('namets.djangoToken')) return true } catch { /* noop */ }
    return user?.app_metadata?.provider === 'namets'
  })()

  if (!isNametsAccount && !supabase) return null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg('')
    if (isNametsAccount) {
      if (!currentPw) { setOk(false); setMsg('Enter your current password.'); return }
      if (pw.length < 8) { setOk(false); setMsg('New password must be at least 8 characters.'); return }
      if (pw !== confirmPw) { setOk(false); setMsg('New passwords do not match.'); return }
      setBusy(true)
      try {
        await apiChangePassword(currentPw, pw)
        setOk(true); setMsg('Password changed. Use it next time you sign in.')
        setCurrentPw(''); setPw(''); setConfirmPw('')
      } catch (err) {
        setOk(false); setMsg(err instanceof Error ? err.message : 'Could not change password.')
      } finally {
        setBusy(false)
      }
      return
    }
    setBusy(true)
    const { error } = await supabase!.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) { setOk(false); setMsg(error.message) }
    else { setOk(true); setMsg('Password changed. Use it next time you sign in.'); setPw('') }
  }

  return (
    <form onSubmit={submit} className="mt-lg" style={{ maxWidth: 420 }}>
      <h3 className="card-title" style={{ marginTop: 0 }}>Change password</h3>
      <p className="card-desc">For email accounts. Google sign-in accounts manage their password with Google.</p>
      {isNametsAccount && (
        <div className="auth-field">
          <label htmlFor="settings-current-password">Current password</label>
          <input id="settings-current-password" type="password" autoComplete="current-password"
                 required placeholder="Your current password"
                 value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} />
        </div>
      )}
      <div className="auth-field">
        <label htmlFor="settings-new-password">New password</label>
        <input id="settings-new-password" type="password" autoComplete="new-password"
               required minLength={8} placeholder="At least 8 characters"
               value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      {isNametsAccount && (
        <div className="auth-field">
          <label htmlFor="settings-confirm-password">Confirm new password</label>
          <input id="settings-confirm-password" type="password" autoComplete="new-password"
                 required minLength={8} placeholder="Repeat new password"
                 value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
        </div>
      )}
      <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
        {busy ? 'Changing…' : 'Change password'}
      </button>
      {msg && <p className={ok ? 'auth-ok' : 'auth-error'} role={ok ? 'status' : 'alert'} style={{ display: 'inline-block', margin: '10px 0 0 12px' }}>{msg}</p>}
    </form>
  )
}

const NOTIFY_CATEGORIES: { key: NotifyCategory; label: string; hint: string }[] = [
  { key: 'prayer', label: 'Prayer times', hint: 'Adhan alert as each prayer time enters, while NAMETS is open.' },
  { key: 'announcements', label: 'Announcements', hint: 'New association announcements for members.' },
  { key: 'events', label: 'Events', hint: 'New events and event updates.' },
  { key: 'reminders', label: 'Reminders', hint: 'Application and account reminders.' },
  { key: 'islam', label: 'Islam Center', hint: 'New lessons, certificates and Islam Center notices.' },
]

function NotificationsCard({ adminEnabled }: { adminEnabled?: boolean }) {
  const [prefs, setPrefs] = useState<NotifyPrefs>(() => loadNotifyPrefs())
  const [perm, setPerm] = useState(() => notifyPermission())

  useEffect(() => {
    const sync = () => { setPrefs(loadNotifyPrefs()); setPerm(notifyPermission()) }
    window.addEventListener(NOTIFY_EVENT, sync)
    return () => window.removeEventListener(NOTIFY_EVENT, sync)
  }, [])

  async function enable() {
    const result = await requestNotifyPermission()
    setPerm(result)
    if (result === 'granted') saveNotifyPrefs({ ...prefs, enabled: true })
  }

  function toggle(key: keyof NotifyPrefs, value: boolean) {
    const next = { ...prefs, [key]: value }
    setPrefs(next)
    saveNotifyPrefs(next)
  }

  if (perm === 'unsupported') return null

  return (
    <div style={{ marginTop: 22 }}>
      <h3 className="card-title" style={{ marginTop: 0 }}>{isApp ? 'Notifications' : 'Browser notifications'}</h3>
      <p className="card-desc">
        {isApp ? 'New announcements and events, shown by your phone even when the app is closed.'
          : 'Prayer-time alerts and the categories you choose, shown by your browser while NAMETS is open.'}{' '}{adminEnabled === false
          ? 'The association has currently paused browser notifications (for example during examinations or holidays). Your choices below are kept and will apply when they switch it back on.'
          : 'The association can pause these site-wide during examinations or holidays; your choices stay saved.'}
      </p>
      {perm === 'granted' ? (
        <>
          <label className="pref-toggle">
            <input type="checkbox" checked={prefs.enabled}
                   onChange={(e) => toggle('enabled', e.target.checked)} />
            <span><strong>Allow notifications on this device</strong>
              <small>{prefs.enabled ? 'On for this device.' : 'Off for this device.'}</small>
            </span>
          </label>
          <div className="section-toggles" style={{ marginTop: 10 }}>
            {NOTIFY_CATEGORIES.filter((row) => canNotify(row.key)).map((row) => (
              <label key={row.key} className="pref-toggle">
                <input type="checkbox" checked={Boolean(prefs[row.key])} disabled={!prefs.enabled}
                       onChange={(e) => toggle(row.key, e.target.checked)} />
                <span><strong>{row.label}</strong><small>{row.hint}</small></span>
              </label>
            ))}
          </div>
        </>
      ) : perm === 'denied' ? (
        <p className="card-desc">{isApp ? 'Your phone is blocking notifications from NAMETS. Turn them on in the phone\u2019s settings, then open the app again.' : 'Your browser is blocking NAMETS notifications. Turn them on in your browser\u2019s site settings, then reload this page.'}</p>
      ) : (
        <button type="button" className="btn btn-primary btn-sm" onClick={enable}>
          Allow notifications
        </button>
      )}
    </div>
  )
}

export default function Settings() {
  const { user, ready, signOut } = useAuth()
  const navigate = useNavigate()
  const cacheKey = userCacheKey(user?.email, 'settings')
  const cached = user ? readCache<SettingsPayload>(cacheKey) : null
  const [data, setData] = useState<SettingsPayload | null>(cached)
  const [sections, setSections] = useState<Record<string, boolean>>(cached?.dashboard_sections ?? {})
  const [ui, setUi] = useState<UiPrefs>(cached?.ui ? {
    theme: (cached.ui.theme as UiPrefs['theme']) || 'auto',
    accent: (cached.ui.accent as UiPrefs['accent']) || 'emerald',
    density: (cached.ui.density as UiPrefs['density']) || 'comfortable',
    motion: (cached.ui.motion as UiPrefs['motion']) || 'on',
    layout: (cached.ui.layout as UiPrefs['layout']) || 'rail',
  } : {
    theme: 'auto', accent: 'emerald', density: 'comfortable', motion: 'on', layout: 'rail',
  })
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)
  const uiTouched = useRef(false)

  useEffect(() => { if (ready && !user) navigate('/login') }, [ready, user, navigate])
  useEffect(() => {
    if (!user) return
    accessToken().then((t) => {
      if (!t) return
      apiSettings().then((d) => {
        writeCache(userCacheKey(user.email, 'settings'), d)
        setData(d)
        setSections(d.dashboard_sections)
        if (uiTouched.current) return
        setUi({
          theme: (d.ui.theme as UiPrefs['theme']) || 'auto',
          accent: (d.ui.accent as UiPrefs['accent']) || 'emerald',
          density: (d.ui.density as UiPrefs['density']) || 'comfortable',
          motion: (d.ui.motion as UiPrefs['motion']) || 'on',
          layout: (d.ui.layout as UiPrefs['layout']) || 'rail',
        })
      }).catch(() => {})
    })
  }, [user])

  function preview(next: Partial<UiPrefs>, event?: React.MouseEvent<HTMLButtonElement>) {
    uiTouched.current = true
    const merged = { ...ui, ...next }
    const themeChanged = Boolean(next.theme && next.theme !== ui.theme && event)
    if (themeChanged && event) {
      const resolved: 'light' | 'dark' = merged.theme === 'auto'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : merged.theme === 'dark' ? 'dark' : 'light'
      runThemeReveal({
        event, element: event.currentTarget, to: resolved,
        apply: () => { setUi(merged); applyUiPrefs(merged) },
      })
      return
    }
    setUi(merged)
    applyUiPrefs(merged)
  }

  async function save() {
    setBusy(true)
    setSaved('')
    try {
      const r = await apiSaveSettings(sections, ui)
      applyUiPrefs(r.ui)
      if (user) {
        const key = userCacheKey(user.email, 'settings')
        const base = readCache<SettingsPayload>(key) ?? data
        if (base) writeCache(key, { ...base, ui: r.ui, dashboard_sections: sections })
        invalidateCache([userCacheKey(user.email, 'dashboard')])
      }
      setSaved('Saved. Your dashboard and appearance now follow these choices.')
    } catch (e) {
      setSaved(`Could not save (${String(e)}).`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <DashboardShell title="Settings">
      <h1 className="settings-title">Settings</h1>
      <div className="settings-grid">
        <div className="glass-card card-reveal">
          <div className="card-body">
            <h3 className="card-title">Appearance</h3>
            <p className="card-desc">Changes preview immediately; save to keep them on every device.</p>

            <fieldset className="choice-group">
              <legend>Theme</legend>
              <div className="choice-row">
                {THEMES.map((t) => (
                  <button key={t.value}
                          className={`choice-card${ui.theme === t.value ? ' active' : ''}`}
                          onClick={(e) => preview({ theme: t.value }, e)}>
                    <strong>{t.label}</strong>
                    <span>{t.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="choice-group">
              <legend>Accent</legend>
              <div className="accent-row">
                {ACCENTS.map((a) => (
                  <button key={a.value}
                          className={`accent-swatch${ui.accent === a.value ? ' active' : ''}`}
                          aria-label={a.label} title={a.label}
                          onClick={() => preview({ accent: a.value })}>
                    <span className={`dot accent-${a.value}`} aria-hidden="true" />
                    {a.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="choice-group">
              <legend>Dashboard layout</legend>
              <div className="choice-row">
                {LAYOUTS.map((l) => (
                  <button key={l.value}
                          className={`choice-card${ui.layout === l.value ? ' active' : ''}`}
                          onClick={() => preview({ layout: l.value })}>
                    <strong>{l.label}</strong>
                    <span>{l.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="choice-group">
              <legend>Density</legend>
              <div className="segmented">
                {DENSITIES.map((d) => (
                  <button key={d.value}
                          className={ui.density === d.value ? 'active' : ''}
                          onClick={() => preview({ density: d.value })}>
                    {d.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="pref-toggle" style={{ marginTop: 14 }}>
              <input type="checkbox" checked={ui.motion === 'on'}
                     onChange={(e) => preview({ motion: e.target.checked ? 'on' : 'off' })} />
              <span>
                <strong>Animations</strong>
                <small>Turn off for calmer page transitions and reduced motion.</small>
              </span>
            </label>
          </div>
        </div>

        <OpeningSettings />

        <div className="glass-card card-reveal">
          <div className="card-body">
            <h3 className="card-title">Account</h3>
            <p className="card-desc">
              {data?.profile.full_name || user?.email}<br />
              {data?.profile.department && <>{data.profile.department} · </>}
              {data?.profile.level && <>Level {data.profile.level} · </>}
              {data?.profile.matric_number && <>Matric {data.profile.matric_number}</>}
            </p>
            <div className="settings-actions">
              <Link to="/profile" className="btn btn-primary btn-sm">Edit profile</Link>
              <Link to="/dashboard" className="btn btn-secondary btn-sm">Back to dashboard</Link>
              <button className="btn btn-secondary btn-sm" onClick={signOut}>Sign out</button>
            </div>

            <PasswordCard />

            <h3 className="card-title mt-lg">Delete my account</h3>
            <p className="card-desc">
              ICT checks that the request came from you, then removes your account and personal details.
              Published results stay without your name where the association must keep them.
            </p>
            <div className="settings-actions">
              <Link className="btn btn-secondary btn-sm"
                    to={`/support?${new URLSearchParams({ about: 'delete', category: 'account_access', email: user?.email || '', name: data?.profile.full_name || '', identifier: data?.profile.matric_number || '' })}`}>
                Ask for deletion
              </Link>
            </div>

            <h3 className="card-title mt-lg">Dashboard sections</h3>
            <p className="card-desc">Turn off anything you don't want to see on your dashboard.</p>
            <div className="section-toggles">
              {data?.sections.map((key) => (
                <label key={key} className="pref-toggle">
                  <input type="checkbox" checked={sections[key] ?? true}
                         onChange={(e) => setSections({ ...sections, [key]: e.target.checked })} />
                  <span><strong>{LABELS[key] || key}</strong></span>
                </label>
              ))}
            </div>

            <NotificationsCard adminEnabled={data?.notifications_enabled} />
          </div>
        </div>
      </div>

      <div className="settings-save">
        <button className="btn btn-primary" disabled={busy} onClick={save}>
          {busy ? 'Saving…' : 'Save all settings'}
        </button>
        {saved && <p className="subscription-note" style={{ margin: 0 }}>{saved}</p>}
      </div>
    </DashboardShell>
  )
}
