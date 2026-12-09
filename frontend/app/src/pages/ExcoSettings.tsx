import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import { useExcoProfile } from '../components/ExcoShell'
import PageLoading from '../components/PageSkeleton'
import { apiSaveSettings } from '../lib/api'
import {
  SiteSettingsPayload, apiAdminSiteSettings, apiSaveSiteSettings,
} from '../lib/exco'
import {
  ACCENTS, DEFAULT_UI, DENSITIES, THEMES, UiPrefs, applyUiPrefs,
} from '../lib/prefs'

const SITE_BOOLS: { key: keyof SiteSettingsPayload['settings']; label: string; hint: string }[] = [
  { key: 'membership_applications_open', label: 'Membership applications', hint: 'Accept new member applications from the public site.' },
  { key: 'tutor_applications_open', label: 'Tutor applications', hint: 'Let students apply to tutor a course.' },
  { key: 'islamiyya_registration_open', label: 'Islamiyya registration', hint: 'Open the Islamiyya programme intake.' },
  { key: 'tutor_evaluations_open', label: 'Tutor evaluations', hint: 'Students may evaluate their tutors this term.' },
  { key: 'islamic_pattern', label: 'Islamic pattern', hint: 'Decorative geometric texture in public heroes.' },
  { key: 'show_bismillah', label: 'Bismillah on public pages', hint: 'Show the opening line above article and page titles.' },
  { key: 'watermark_enabled', label: 'Printed watermark', hint: 'Faint crest behind printed pages and PDFs.' },
  { key: 'browser_notifications_enabled', label: 'Browser notifications', hint: 'Master switch for prayer-time and reminder alerts students allow in their browsers. Turn off during exams or holidays; their own choices are kept.' },
]

function localPrefs(): UiPrefs {
  try {
    const raw = localStorage.getItem('namets.prefs')
    return raw ? { ...DEFAULT_UI, ...JSON.parse(raw) } : { ...DEFAULT_UI }
  } catch {
    return { ...DEFAULT_UI }
  }
}

export default function ExcoSettings() {
  const [prefs, setPrefs] = useState<UiPrefs>(localPrefs)
  const profile = useExcoProfile()
  const [site, setSite] = useState<SiteSettingsPayload['settings'] | null>(null)
  const [siteDenied, setSiteDenied] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let alive = true
    apiAdminSiteSettings()
      .then((payload) => { if (alive) setSite(payload.settings) })
      .catch(() => { if (alive) setSiteDenied(true) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  function applyPrefs(next: UiPrefs) {
    setPrefs(next)
    applyUiPrefs(next)
  }

  async function savePersonal() {
    setBusy('personal')
    setNotice('')
    setError('')
    try {
      await apiSaveSettings(undefined, prefs)
      setNotice('Your appearance is saved to this account and this device.')
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  async function saveSite() {
    if (!site) return
    setBusy('site')
    setNotice('')
    setError('')
    try {
      await apiSaveSiteSettings(site as unknown as Record<string, unknown>)
      setNotice('Workspace settings saved. Public pages refresh from the new values.')
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  const p = profile
  const access = [
    { label: 'Superadmin', on: Boolean(p?.is_superuser), note: 'Every permission, every workspace.' },
    { label: 'Staff', on: Boolean(p?.is_staff), note: 'Django admin and staff-only tools.' },
    { label: 'Community studio', on: Boolean(p?.can_manage_community || p?.is_superuser), note: 'Executives, manifestos and leadership pages.' },
    { label: 'Islam Center', on: Boolean(p?.can_manage_islam || p?.is_superuser), note: 'Modules, lessons, quizzes and certificates.' },
    { label: 'Office assignment', on: Boolean(p?.can_assign_offices), note: 'Grant or detach offices for members.' },
    { label: 'Data Hub', on: Boolean(p?.can_use_datahub || p?.can_assign_offices), note: 'Export, import and audit datasets.' },
    { label: 'Site settings', on: Boolean(p?.can_manage_settings || p?.is_superuser), note: 'Application windows, theme defaults and print identity.' },
  ]

  return (
    <DashboardShell title="Workspace settings">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Workspace · Preferences</span>
          <h1>Settings</h1>
          <p>
            Your own appearance first, then the rules the public site runs on. Changes are
            permission-checked and only the affected caches are refreshed.
          </p>
        </div>
        <div className="exco-head-actions">
          <Link to="/settings" className="exco-btn ghost">Account settings ↗</Link>
        </div>
      </div>

      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}

      <div className="exco-settings-grid">
        <section className="exco-panel">
          <div className="exco-panel-head">
            <div><h2>Appearance</h2><p>Applies to your account everywhere you sign in.</p></div>
          </div>

          <div className="exco-field">
            <span className="exco-field-label">Theme</span>
            <div className="exco-seg">
              {THEMES.map((theme) => (
                <button key={theme.value} type="button"
                        aria-pressed={prefs.theme === theme.value}
                        className={prefs.theme === theme.value ? 'active' : ''}
                        onClick={() => applyPrefs({ ...prefs, theme: theme.value })}>
                  <span className={`exco-theme-dot ${theme.value}`} aria-hidden="true" />
                  {theme.label}
                  <small>{theme.hint}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="exco-field">
            <span className="exco-field-label">Accent</span>
            <div className="exco-swatches">
              {ACCENTS.map((accent) => (
                <button key={accent.value} type="button"
                        aria-pressed={prefs.accent === accent.value}
                        aria-label={accent.label}
                        className={`exco-swatch ${accent.value}${prefs.accent === accent.value ? ' active' : ''}`}
                        onClick={() => applyPrefs({ ...prefs, accent: accent.value })}>
                  <span aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="exco-field">
            <span className="exco-field-label">Density</span>
            <div className="exco-pill-row">
              {DENSITIES.map((density) => (
                <button key={density.value} type="button"
                        aria-pressed={prefs.density === density.value}
                        className={`exco-chip-btn${prefs.density === density.value ? ' active' : ''}`}
                        onClick={() => applyPrefs({ ...prefs, density: density.value })}>
                  {density.label}
                </button>
              ))}
            </div>
          </div>

          <div className="exco-feature-row">
            <label className="exco-switch">
              <input type="checkbox" checked={prefs.motion === 'on'}
                     onChange={(e) => applyPrefs({ ...prefs, motion: e.target.checked ? 'on' : 'off' })} />
              <span aria-hidden="true" />
              <b>Interface motion</b>
            </label>
            <small>Springs and transitions. Turn off for a quieter, instant interface.</small>
          </div>

          <div className="exco-panel-foot">
            <span className="exco-muted small">
              Saved on change; press save to attach it to your account across devices.
            </span>
            <button type="button" className="exco-btn primary" disabled={busy === 'personal'}
                    onClick={savePersonal}>
              {busy === 'personal' ? 'Saving…' : 'Save appearance'}
            </button>
          </div>
        </section>

        <aside className="exco-panel">
          <div className="exco-panel-head"><div><h2>Your access</h2><p>What this account may do.</p></div></div>

          <div className="exco-access-list">
            {access.map((row) => (
              <div key={row.label} className={`exco-access-row${row.on ? ' on' : ''}`}>
                <span className="exco-access-check" aria-hidden="true">
                  <i className={`fas ${row.on ? 'fa-check' : 'fa-minus'}`} />
                </span>
                <div>
                  <strong>{row.label}</strong>
                  <small>{row.note}</small>
                </div>
              </div>
            ))}
          </div>

          {p?.offices?.length ? (
            <>
              <div className="exco-panel-head tight"><h3>Offices</h3></div>
              <div className="exco-chip-row">
                {p.offices.map((o) => <span key={o.id} className="exco-chip">{o.label || o.name}</span>)}
              </div>
            </>
          ) : (
            <p className="exco-muted small">No office assigned. Ask a superadmin to attach one.</p>
          )}

          <div className="exco-access-links">
            <Link to="/roles-studio">Review the role map <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
            <a href="/dashboard/offices/">Assign an office <i className="fas fa-arrow-right" aria-hidden="true" /></a>
          </div>
        </aside>
      </div>

      {loading && (
        <section className="exco-panel">
          <PageLoading label="Loading workspace rules…" />
        </section>
      )}

      {!loading && !site && siteDenied && (
        <section className="exco-panel">
          <div className="exco-panel-head"><h2>Workspace rules</h2></div>
          <p className="exco-muted">
            Your office does not include site-settings access. The public application windows,
            theme defaults and print identity stay read-only for you.
          </p>
        </section>
      )}

      {site && !loading && (
        <section className="exco-panel">
          <div className="exco-panel-head">
            <div>
              <h2>Workspace rules</h2>
              <p>The switches the public site reads: application windows, identity and print defaults.</p>
            </div>
            <button type="button" className="exco-btn primary" disabled={busy === 'site'} onClick={saveSite}>
              {busy === 'site' ? 'Saving…' : 'Save workspace rules'}
            </button>
          </div>

          <div className="exco-switch-list">
            {SITE_BOOLS.map((row) => (
              <label key={row.key} className="exco-switch-row">
                <span>
                  <strong>{row.label}</strong>
                  <small>{row.hint}</small>
                </span>
                <span className="exco-switch">
                  <input type="checkbox"
                         checked={Boolean(site[row.key])}
                         onChange={(e) => setSite({ ...site, [row.key]: e.target.checked } as SiteSettingsPayload['settings'])} />
                  <span aria-hidden="true" />
                  <b>{site[row.key] ? 'On' : 'Off'}</b>
                </span>
              </label>
            ))}
          </div>

          <div className="exco-form-grid">
            <label>Default theme
              <select value={site.default_theme}
                      onChange={(e) => setSite({ ...site, default_theme: e.target.value })}>
                <option value="auto">Follow the device</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label>Default accent
              <select value={site.default_accent}
                      onChange={(e) => setSite({ ...site, default_accent: e.target.value })}>
                <option value="emerald">Emerald</option>
                <option value="gold">Gold</option>
                <option value="sapphire">Sapphire</option>
              </select>
            </label>
            <label>Watermark opacity
              <input type="range" min={3} max={30} value={site.watermark_opacity}
                     onChange={(e) => setSite({ ...site, watermark_opacity: Number(e.target.value) })} />
              <small>{site.watermark_opacity}%</small>
            </label>
            <label>Hero style
              <select value={site.hero_style}
                      onChange={(e) => setSite({ ...site, hero_style: e.target.value })}>
                <option value="slides">Slides</option>
                <option value="glass">Liquid glass</option>
              </select>
            </label>
            <label className="span-2">Print motto
              <input value={site.print_motto}
                     onChange={(e) => setSite({ ...site, print_motto: e.target.value })} />
            </label>
            <label className="span-2">Print footer
              <input value={site.print_footer}
                     onChange={(e) => setSite({ ...site, print_footer: e.target.value })} />
            </label>
            <label>Glass headline
              <input value={site.hero_glass_headline}
                     onChange={(e) => setSite({ ...site, hero_glass_headline: e.target.value })} />
            </label>
            <label>Glass subtext
              <input value={site.hero_glass_text}
                     onChange={(e) => setSite({ ...site, hero_glass_text: e.target.value })} />
            </label>
          </div>
        </section>
      )}

      <section className="exco-panel exco-quiet">
        <div className="exco-panel-head"><div><h2>More tools</h2><p>Rarely used surfaces live in the Django console, where every change is audited.</p></div></div>
        <div className="exco-link-grid">
          <a href="/admin/" target="_blank" rel="noreferrer">Django admin <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
          <a href="/accounts/namets-exco/" target="_blank" rel="noreferrer">Legacy Exco panel <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
          <a href="/dashboard/datahub/" target="_blank" rel="noreferrer">DataHub archive <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
          <a href="/dashboard/datahub/">Data Hub <i className="fas fa-arrow-right" aria-hidden="true" /></a>
        </div>
      </section>
    </DashboardShell>
  )
}
