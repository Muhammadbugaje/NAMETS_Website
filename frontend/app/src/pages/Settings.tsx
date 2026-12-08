import { FormEvent, useEffect, useRef, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import { Link, useNavigate } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { accessToken, supabase } from '../lib/supabase'
import { apiSaveSettings, apiSettings, SettingsPayload } from '../lib/api'
import {
  ACCENTS, DENSITIES, LAYOUTS, THEMES, UiPrefs, applyUiPrefs,
} from '../lib/prefs'

const LABELS: Record<string, string> = {
  profile: 'My Profile', subscription: 'Subscription', notifications: 'Notifications',
  pinned_events: 'Pinned Events',
  cbt_attempts: 'CBT Results', tutorials: 'My Tutorials', class_reminders: 'Class Reminders',
  exam_results: 'Exam Results', competition_results: 'Competition Results',
  purchases: 'Purchases', applications: 'Applications', questions: 'My Questions',
}

function PasswordCard() {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)

  if (!supabase) return null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg('')
    const { error } = await supabase!.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) { setOk(false); setMsg(error.message) }
    else { setOk(true); setMsg('Password changed. Use it next time you sign in.'); setPw('') }
  }

  return (
    <form onSubmit={submit} className="mt-lg" style={{ maxWidth: 420 }}>
      <h3 className="card-title" style={{ marginTop: 0 }}>Change password</h3>
      <p className="card-desc">For email accounts. Google sign-in accounts manage their password with Google.</p>
      <div className="auth-field">
        <label htmlFor="settings-new-password">New password</label>
        <input id="settings-new-password" type="password" autoComplete="new-password"
               required minLength={8} placeholder="At least 8 characters"
               value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
        {busy ? 'Changing…' : 'Change password'}
      </button>
      {msg && <p className={ok ? 'auth-ok' : 'auth-error'} role={ok ? 'status' : 'alert'} style={{ display: 'inline-block', margin: '10px 0 0 12px' }}>{msg}</p>}
    </form>
  )
}

export default function Settings() {
  const { user, ready, signOut } = useAuth()
  const navigate = useNavigate()
  const [data, setData] = useState<SettingsPayload | null>(null)
  const [sections, setSections] = useState<Record<string, boolean>>({})
  const [ui, setUi] = useState<UiPrefs>({
    theme: 'auto', accent: 'emerald', density: 'comfortable', motion: 'on', layout: 'rail',
  })
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)
  const uiTouched = useRef(false)

  useEffect(() => { if (ready && !user) navigate('/login') }, [ready, user, navigate])
  useEffect(() => {
    accessToken().then((t) => {
      if (!t) return
      apiSettings().then((d) => {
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
      })
    })
  }, [user])

  function preview(next: Partial<UiPrefs>) {
    uiTouched.current = true
    const merged = { ...ui, ...next }
    setUi(merged)
    applyUiPrefs(merged)
  }

  async function save() {
    setBusy(true)
    setSaved('')
    try {
      const r = await apiSaveSettings(sections, ui)
      applyUiPrefs(r.ui)
      setSaved('Saved. Your dashboard and appearance now follow these choices.')
    } catch (e) {
      setSaved(`Could not save (${String(e)}).`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <DashboardShell title="Settings">
      <PageHero badge="Account" title="Settings"
                subtitle="Control what appears on your dashboard, how the app looks, and the details on your profile." />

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
                          onClick={() => preview({ theme: t.value })}>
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
