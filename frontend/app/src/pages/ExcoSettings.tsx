import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import { BrandLoader } from '../components/NametsLoader'
import DashboardShell from '../components/DashboardShell'
import { useExcoProfile } from '../lib/excoProfile'
import PageLoading from '../components/PageSkeleton'
import { apiDownloadFile, apiErrorMessage, apiSaveSettings } from '../lib/api'
import { cacheAge, readCache, userCacheKey, writeCache } from '../lib/cache'
import { useAuth } from '../lib/auth'
import {
  MemoPolicyConfig, MemoPolicyPayload, MemoRouteRule, MosqueAdminPayload, MosquePhotoAdmin,
  RoleOffice, RolesPayload, SiteSettingsPayload,
  apiAdminMemoPolicy, apiAdminMosque, apiAdminRoles, apiAdminSiteSettings,
  apiDeleteMemoRule, apiDeleteMosquePhoto, apiSaveMemoPolicy, apiSaveMemoRule,
  apiSaveMosqueInfo, apiSaveOfficeRank, apiSaveSiteSettings, apiUpdateMosquePhoto,
  apiUploadMosquePhoto,
} from '../lib/exco'
import {
  ACCENTS, DEFAULT_UI, DENSITIES, LAYOUTS, THEMES, UiPrefs, applyUiPrefs,
} from '../lib/prefs'
import { formatBytes } from '../lib/files'
import {
  NOTIFY_EVENT, NotifyPrefs, loadNotifyPrefs, notifyPermission, requestNotifyPermission,
  saveNotifyPrefs,
} from '../lib/notify'

/* ------------------------------------------------------------------ helpers */

function localPrefs(): UiPrefs {
  try {
    const raw = localStorage.getItem('namets.prefs')
    return raw ? { ...DEFAULT_UI, ...JSON.parse(raw) } : { ...DEFAULT_UI }
  } catch {
    return { ...DEFAULT_UI }
  }
}

/** Cached fetch used by each settings panel: paints the cached copy at once,
 *  revalidates after the 60 s freshness window, and writes every save back. */
function usePanelData<T>(key: string, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(() => readCache<T>(key))
  const [loading, setLoading] = useState(() => !readCache<T>(key))
  const [error, setError] = useState('')
  const loadRef = useRef(load)
  loadRef.current = load

  const refresh = useCallback(async () => {
    setError('')
    try {
      const value = await loadRef.current()
      writeCache(key, value)
      setData(value)
      setError('')
      return value
    } catch (e) {
      const msg = apiErrorMessage(e)
      setError(msg)
      return null
    } finally {
      setLoading(false)
    }
  }, [key])

  useEffect(() => {
    const cached = readCache<T>(key)
    const age = cacheAge(key)
    if (cached && age !== null && age < 60_000) {
      setData(cached)
      setLoading(false)
      return
    }
    void refresh()
  }, [key, refresh])

  const update = useCallback((value: T) => {
    writeCache(key, value)
    setData(value)
  }, [key])

  return { data, setData: update, loading, error, refresh, setError }
}

function downloadLocal(filename: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function prettyDate(value?: string | null) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

/* ------------------------------------------------------------------ tabs */

type TabId = 'appearance' | 'site' | 'roles' | 'memo' | 'mosque' | 'notifications' | 'data'

const ALL_TABS: { id: TabId; label: string; icon: string; note: string }[] = [
  { id: 'appearance', label: 'Appearance', icon: 'fa-palette', note: 'Theme, accent, density & motion' },
  { id: 'site', label: 'Site & rules', icon: 'fa-globe', note: 'Identity, application windows, hero & print' },
  { id: 'roles', label: 'Roles & access', icon: 'fa-key', note: 'Office ranks and who may do what' },
  { id: 'memo', label: 'Memo routing', icon: 'fa-shield-alt', note: 'Sender rank/role rules for memos' },
  { id: 'mosque', label: 'Mosque showcase', icon: 'fa-mosque', note: 'Cover, slideshow and mosque info' },
  { id: 'notifications', label: 'Notifications', icon: 'fa-bell', note: 'Browser alerts & site-wide switches' },
  { id: 'data', label: 'Import & export', icon: 'fa-database', note: 'Tasks CSV, Data Hub exports & audit' },
]

export default function ExcoSettings() {
  const profile = useExcoProfile()
  const [params, setParams] = useSearchParams()
  const requested = (params.get('tab') || 'appearance') as TabId

  const canSite = Boolean(profile?.can_manage_settings || profile?.is_superuser || profile?.is_staff)
  const canRoles = Boolean(profile?.can_assign_offices)
  const canMemo = Boolean(profile?.can_manage_memo_policy || profile?.is_superuser || profile?.is_staff)
  const canMosque = Boolean(profile?.can_manage_mosque || profile?.is_superuser || profile?.is_staff)
  const canData = Boolean(profile?.can_use_datahub || canRoles || profile?.is_superuser || profile?.is_staff)

  const allowed = useMemo(() => {
    const ids = new Set<TabId>(['appearance', 'notifications', 'data'])
    if (canSite) ids.add('site')
    if (canRoles) ids.add('roles')
    if (canMemo) ids.add('memo')
    if (canMosque) ids.add('mosque')
    return ids
  }, [canSite, canRoles, canMemo, canMosque])

  const tabs = ALL_TABS.filter((t) => allowed.has(t.id))
  const tab: TabId = profile && !allowed.has(requested) ? 'appearance' : requested
  const activeMeta = ALL_TABS.find((t) => t.id === tab) || ALL_TABS[0]

  function choose(id: TabId) {
    setParams(id === 'appearance' ? {} : { tab: id }, { replace: true })
  }

  return (
    <DashboardShell title="Workspace settings">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Workspace · Settings hub</span>
          <h1>Settings</h1>
          <p>
            Your appearance first, then the rules the public site, memos, mosque showcase and
            Work Desk run on. Every change is permission-checked, audited and refreshes only
            the affected caches.
          </p>
        </div>
        <div className="exco-head-actions">
          <Link to="/exco" className="exco-btn ghost">
            <i className="fas fa-gauge-high" aria-hidden="true" /> Overview
          </Link>
          <Link to="/settings" className="exco-btn ghost">Account settings ↗</Link>
        </div>
      </div>

      <div className="exco-settings-shell">
        <aside className="exco-settings-nav" aria-label="Settings sections">
          <div className="exco-settings-nav-head">
            <span className="exco-eyebrow">Sections</span>
            <strong>{tabs.length} panels</strong>
          </div>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`exco-settings-tab${tab === t.id ? ' active' : ''}`}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => choose(t.id)}
            >
              <span className="exco-settings-tab-icon" aria-hidden="true"><i className={`fas ${t.icon}`} /></span>
              <span>
                <strong>{t.label}</strong>
                <small>{t.note}</small>
              </span>
              <i className="fas fa-chevron-right exco-settings-tab-arrow" aria-hidden="true" />
            </button>
          ))}
          <div className="exco-settings-nav-foot">
            <span className="exco-muted small">Signed in as</span>
            <strong>{profile?.full_name || profile?.email || '…'}</strong>
            <small>{profile?.is_superuser ? 'Superadmin' : profile?.is_staff ? 'Staff' : profile?.offices?.[0]?.label || profile?.offices?.[0]?.name || (profile?.is_exco ? 'Exco member' : 'Member')}</small>
          </div>
        </aside>

        <div className="exco-settings-body">
          {!profile ? (
            <section className="exco-panel"><PageLoading label="Loading settings…" /></section>
          ) : (
            <>
              <div className="exco-settings-active-head">
                <span className="exco-settings-active-icon" aria-hidden="true"><i className={`fas ${activeMeta.icon}`} /></span>
                <div>
                  <h2>{activeMeta.label}</h2>
                  <p>{activeMeta.note}</p>
                </div>
              </div>
              {tab === 'appearance' && <AppearanceTab profile={profile} />}
              {tab === 'site' && <SiteTab />}
              {tab === 'roles' && <RolesTab canAssign={canRoles} />}
              {tab === 'memo' && <MemoTab />}
              {tab === 'mosque' && <MosqueTab />}
              {tab === 'notifications' && <NotificationsTab canSite={canSite} />}
              {tab === 'data' && <DataTab canData={canData} />}
            </>
          )}
        </div>
      </div>
    </DashboardShell>
  )
}

/* -------------------------------------------------------------- appearance */

const ACCESS_ROWS = [
  { label: 'Superadmin', flag: 'is_superuser', note: 'Every permission, every workspace.' },
  { label: 'Staff', flag: 'is_staff', note: 'Django admin and staff-only tools.' },
  { label: 'Community studio', flag: 'can_manage_community', note: 'Executives, manifestos and leadership pages.' },
  { label: 'Islam Center', flag: 'can_manage_islam', note: 'Modules, lessons, quizzes and Study Hub studio.' },
  { label: 'Certificates', flag: 'can_manage_certificates', note: 'Sign-off queue, award and certificate design.' },
  { label: 'Office assignment', flag: 'can_assign_offices', note: 'Grant offices, edit ranks and review role map.' },
  { label: 'Site settings', flag: 'can_manage_settings', note: 'Application windows, theme defaults and print identity.' },
  { label: 'Memo routing policy', flag: 'can_manage_memo_policy', note: 'Who may send internal/external memos and to whom.' },
  { label: 'Mosque showcase', flag: 'can_manage_mosque', note: 'Cover photo, slideshow and mosque information.' },
  { label: 'Work Desk admin', flag: 'can_manage_tasks', note: 'Create, assign, import and export tasks.' },
  { label: 'Data Hub', flag: 'can_use_datahub', note: 'Export, import and audit datasets.' },
] as const

function AppearanceTab({ profile }: { profile: NonNullable<ReturnType<typeof useExcoProfile>> }) {
  const [prefs, setPrefs] = useState<UiPrefs>(localPrefs)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function apply(next: UiPrefs) {
    setPrefs(next)
    applyUiPrefs(next)
  }

  async function save() {
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await apiSaveSettings(undefined, prefs)
      setNotice('Appearance saved to this account and device. Every studio page picks it up immediately.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  function resetDefaults() {
    apply({ ...DEFAULT_UI })
    setNotice('Reset to the workspace defaults. Press save to keep it on your account.')
  }

  return (
    <>
      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}
      <div className="exco-split wide-left">
        <section className="exco-panel">
          <div className="exco-panel-head">
            <div>
              <h3>Your appearance</h3>
              <p>Applies to your account across devices; changes preview instantly in this workspace.</p>
            </div>
            <button type="button" className="exco-btn ghost small" onClick={resetDefaults}>
              <i className="fas fa-rotate-left" aria-hidden="true" /> Defaults
            </button>
          </div>

          <div className="exco-field">
            <span className="exco-field-label">Theme</span>
            <div className="exco-seg">
              {THEMES.map((theme) => (
                <button key={theme.value} type="button"
                        aria-pressed={prefs.theme === theme.value}
                        className={prefs.theme === theme.value ? 'active' : ''}
                        onClick={() => apply({ ...prefs, theme: theme.value })}>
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
                        title={accent.label}
                        className={`exco-swatch ${accent.value}${prefs.accent === accent.value ? ' active' : ''}`}
                        onClick={() => apply({ ...prefs, accent: accent.value })}>
                  <span aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="exco-settings-two">
            <div className="exco-field">
              <span className="exco-field-label">Density</span>
              <div className="exco-pill-row">
                {DENSITIES.map((density) => (
                  <button key={density.value} type="button"
                          aria-pressed={prefs.density === density.value}
                          className={`exco-chip-btn${prefs.density === density.value ? ' active' : ''}`}
                          onClick={() => apply({ ...prefs, density: density.value })}>
                    {density.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="exco-field">
              <span className="exco-field-label">Layout</span>
              <div className="exco-pill-row">
                {LAYOUTS.map((layout) => (
                  <button key={layout.value} type="button"
                          aria-pressed={prefs.layout === layout.value}
                          title={layout.hint}
                          className={`exco-chip-btn${prefs.layout === layout.value ? ' active' : ''}`}
                          onClick={() => apply({ ...prefs, layout: layout.value })}>
                    {layout.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="exco-feature-row">
            <label className="exco-switch">
              <input type="checkbox" checked={prefs.motion === 'on'}
                     onChange={(e) => apply({ ...prefs, motion: e.target.checked ? 'on' : 'off' })} />
              <span aria-hidden="true" />
              <b>Interface motion</b>
            </label>
            <small>Springs and transitions. Turn off for a quieter, instant interface.</small>
          </div>

          <div className="exco-panel-foot">
            <span className="exco-muted small">Saved on change locally; press save to attach it to your account.</span>
            <button type="button" className="exco-btn primary" disabled={busy} onClick={() => void save()}>
              <i className="fas fa-floppy-disk" aria-hidden="true" /> {busy ? 'Saving…' : 'Save appearance'}
            </button>
          </div>
        </section>

        <aside className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Your access</h3><p>What this account may run right now.</p></div>
          </div>
          <div className="exco-access-list">
            {ACCESS_ROWS.map((row) => {
              const on = row.flag === 'can_manage_tasks'
                ? Boolean(profile.is_exco || profile.is_superuser || profile.is_staff || profile.can_manage_tasks)
                : Boolean((profile as unknown as Record<string, unknown>)[row.flag])
              return (
                <div key={row.label} className={`exco-access-row${on ? ' on' : ''}`}>
                  <span className="exco-access-check" aria-hidden="true">
                    <i className={`fas ${on ? 'fa-check' : 'fa-minus'}`} />
                  </span>
                  <div>
                    <strong>{row.label}</strong>
                    <small>{row.note}</small>
                  </div>
                </div>
              )
            })}
          </div>
          {profile.offices?.length ? (
            <>
              <div className="exco-panel-head tight"><h3>Offices</h3></div>
              <div className="exco-chip-row">
                {profile.offices.map((o) => <span key={o.id} className="exco-chip">{o.label || o.name}</span>)}
              </div>
            </>
          ) : (
            <p className="exco-muted small">No office assigned. Ask a superadmin to attach one.</p>
          )}
          <div className="exco-access-links">
            <Link to="/roles-studio">Review the role map <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
            <a href="/dashboard/offices/">Office directory <i className="fas fa-arrow-right" aria-hidden="true" /></a>
          </div>
        </aside>
      </div>
    </>
  )
}

/* -------------------------------------------------------------- site rules */

const SITE_BOOLS: { key: keyof SiteSettingsPayload['settings']; label: string; hint: string; group: string }[] = [
  { key: 'membership_applications_open', label: 'Membership applications', hint: 'Accept new member applications from the public site.', group: 'Application windows' },
  { key: 'tutor_applications_open', label: 'Tutor applications', hint: 'Let students apply to tutor a course.', group: 'Application windows' },
  { key: 'islamiyya_registration_open', label: 'Islamiyya registration', hint: 'Open the Islamiyya programme intake.', group: 'Application windows' },
  { key: 'tutor_evaluations_open', label: 'Tutor evaluations', hint: 'Students may evaluate their tutors this term.', group: 'Application windows' },
  { key: 'islamic_pattern', label: 'Islamic pattern', hint: 'Decorative geometric texture in public heroes.', group: 'Public site' },
  { key: 'show_bismillah', label: 'Bismillah on public pages', hint: 'Show the opening line above article and page titles.', group: 'Public site' },
  { key: 'watermark_enabled', label: 'Printed watermark', hint: 'Faint crest behind printed pages and PDFs.', group: 'Public site' },
  { key: 'browser_notifications_enabled', label: 'Browser notifications (site-wide)', hint: 'Master switch for prayer-time and reminder alerts. Turn off during exams or holidays; personal choices are kept.', group: 'Public site' },
]


/* ------------------------------------------------------- loader preview */

function ScaledLoaderPreview({
  naturalW, naturalH, style, speed, replayKey,
}: {
  naturalW: number
  naturalH: number
  style: 'cube' | 'sweep'
  speed: number
  replayKey: number
}) {
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(0.5)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth || 480
      setScale(w / naturalW)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [naturalW])
  return (
    <div
      ref={boxRef}
      className="exco-preview-screen"
      style={{ height: Math.round(naturalH * scale) }}
    >
      <div
        className="exco-preview-viewport"
        style={{ width: naturalW, height: naturalH, transform: `scale(${scale})` }}
      >
        <BrandLoader key={replayKey} embedded style={style} speed={speed} label="Previewing the NAMETS loader…" />
      </div>
    </div>
  )
}

function LoaderPreviewModal({
  open, onClose, style, speed, enabled,
}: {
  open: boolean
  onClose: () => void
  style: 'cube' | 'sweep'
  speed: number
  enabled: boolean
}) {
  const [replayKey, setReplayKey] = useState(0)
  useEffect(() => {
    if (!open) return
    setReplayKey((k) => k + 1)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="exco-preview-overlay" role="dialog" aria-modal="true" aria-label="Loader animation preview"
         onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="exco-preview-modal">
        <header className="exco-preview-head">
          <div>
            <span className="exco-preview-eyebrow">Live preview</span>
            <h3>Homepage loader · {style === 'cube' ? 'Kaaba courtyard' : 'Golden sweep'}</h3>
            <p>{enabled ? `Speed ${speed}% · drag inside either screen to orbit the courtyard.` : 'The loader is currently hidden on the homepage — this preview still shows how it would look when enabled.'}</p>
          </div>
          <div className="exco-preview-actions">
            <button type="button" className="exco-btn ghost small" onClick={() => setReplayKey((k) => k + 1)}>
              <i className="fas fa-rotate-right" aria-hidden="true" /> Replay
            </button>
            <button type="button" className="exco-preview-close" onClick={onClose} aria-label="Close loader preview">
              <i className="fas fa-xmark" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="exco-preview-grid">
          <div className="exco-preview-col is-desktop">
            <div className="exco-preview-label">
              <i className="fas fa-display" aria-hidden="true" /> Desktop <span>1280 × 800</span>
            </div>
            <ScaledLoaderPreview naturalW={1280} naturalH={800} style={style} speed={speed} replayKey={replayKey} />
          </div>
          <div className="exco-preview-col is-mobile">
            <div className="exco-preview-label">
              <i className="fas fa-mobile-screen-button" aria-hidden="true" /> Mobile <span>390 × 844</span>
            </div>
            <ScaledLoaderPreview naturalW={390} naturalH={844} style={style} speed={speed} replayKey={replayKey} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function SiteTab() {
  const { user } = useAuth()
  const key = userCacheKey(user?.email, 'admin-site-settings')
  const { data, setData, loading, error, refresh, setError } = usePanelData<SiteSettingsPayload>(key, apiAdminSiteSettings)
  const [form, setForm] = useState<SiteSettingsPayload['settings'] | null>(null)
  const [baseline, setBaseline] = useState('')
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [loaderPreviewOpen, setLoaderPreviewOpen] = useState(false)
  const importRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (data?.settings) {
      setForm(data.settings)
      setBaseline(JSON.stringify(data.settings))
    }
  }, [data])

  const dirty = Boolean(form && JSON.stringify(form) !== baseline)

  function setField<K extends keyof SiteSettingsPayload['settings']>(k: K, v: SiteSettingsPayload['settings'][K]) {
    setForm((cur) => (cur ? { ...cur, [k]: v } : cur))
  }

  async function save() {
    if (!form) return
    setBusy('save')
    setNotice('')
    setError('')
    try {
      const res = await apiSaveSiteSettings(form as unknown as Record<string, unknown>) as unknown as { settings?: SiteSettingsPayload['settings'] }
      setBaseline(JSON.stringify(form))
      if (res.settings) {
        setData({ settings: res.settings })
        setForm(res.settings)
        setBaseline(JSON.stringify(res.settings))
      }
      setNotice('Site & rules saved. Public pages and workspace defaults refresh from the new values.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  function exportJson() {
    if (!form) return
    downloadLocal('namets-site-settings.json', JSON.stringify(form, null, 2))
  }

  async function importJson(file: File) {
    setNotice('')
    setError('')
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      if (!parsed || typeof parsed !== 'object') throw new Error('The file is not a settings JSON object.')
      if (form) {
        const next = { ...form }
        for (const keyName of Object.keys(form) as (keyof typeof form)[]) {
          if (keyName in parsed) {
            (next as Record<string, unknown>)[keyName] = typeof form[keyName] === 'boolean'
              ? Boolean(parsed[keyName])
              : typeof form[keyName] === 'number'
                ? Number(parsed[keyName])
                : String(parsed[keyName])
          }
        }
        setForm(next)
        setNotice('File loaded into the form. Review the values, then press Save site & rules.')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that file.')
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }

  if (loading && !form) {
    return <section className="exco-panel"><PageLoading label="Loading workspace rules…" /></section>
  }
  if (error && !form) {
    return (
      <section className="exco-panel">
        <div className="exco-panel-head"><div><h3>Workspace rules</h3><p>Site settings are restricted.</p></div></div>
        <p className="exco-alert" role="alert">{error}</p>
        <button type="button" className="exco-btn ghost" onClick={() => void refresh()}>Try again</button>
      </section>
    )
  }
  if (!form) return null

  const q = query.trim().toLowerCase()
  const visibleBools = SITE_BOOLS.filter((r) => !q || `${r.label} ${r.hint} ${r.group}`.toLowerCase().includes(q))
  const groups = [...new Set(visibleBools.map((r) => r.group))]

  return (
    <>
      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}

      <div className="exco-settings-toolbar">
        <div className="exco-search">
          <i className="fas fa-magnifying-glass" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)}
                 placeholder="Filter site switches…" aria-label="Filter site settings" />
        </div>
        <div className="exco-head-actions">
          <button type="button" className="exco-btn ghost small" onClick={exportJson}>
            <i className="fas fa-file-export" aria-hidden="true" /> Export JSON
          </button>
          <label className="exco-btn ghost small exco-file-btn">
            <i className="fas fa-file-import" aria-hidden="true" /> Import JSON
            <input ref={importRef} type="file" accept="application/json,.json" hidden
                   onChange={(e) => { const f = e.target.files?.[0]; if (f) void importJson(f) }} />
          </label>
          <button type="button" className="exco-btn primary small" disabled={!dirty || Boolean(busy)}
                  onClick={() => void save()}>
            <i className="fas fa-floppy-disk" aria-hidden="true" /> {busy === 'save' ? 'Saving…' : dirty ? 'Save site & rules' : 'Saved'}
          </button>
        </div>
      </div>

      <div className="exco-settings-grid">
        <section className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Identity</h3><p>Name, tagline and support email shown across the public site and print materials.</p></div>
          </div>
          <div className="exco-form-grid">
            <label>Site name
              <input value={form.site_name} maxLength={120}
                     onChange={(e) => setField('site_name', e.target.value)} />
            </label>
            <label>Support email
              <input type="email" value={form.support_email} maxLength={160}
                     onChange={(e) => setField('support_email', e.target.value)} />
            </label>
            <label className="span-2">Tagline
              <input value={form.site_tagline} maxLength={240}
                     onChange={(e) => setField('site_tagline', e.target.value)} />
            </label>
          </div>
        </section>

        <section className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Workspace defaults</h3><p>What a signed-in member starts with before they personalise appearance.</p></div>
          </div>
          <div className="exco-form-grid">
            <label>Default theme
              <select value={form.default_theme} onChange={(e) => setField('default_theme', e.target.value)}>
                <option value="auto">Follow the device</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label>Default accent
              <select value={form.default_accent} onChange={(e) => setField('default_accent', e.target.value)}>
                {ACCENTS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select>
            </label>
            <label>Default density
              <select value={form.default_density} onChange={(e) => setField('default_density', e.target.value)}>
                {DENSITIES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </label>
            <label>Default layout
              <select value={form.default_layout} onChange={(e) => setField('default_layout', e.target.value)}>
                {LAYOUTS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </label>
            <label>Default motion
              <select value={form.default_motion} onChange={(e) => setField('default_motion', e.target.value)}>
                <option value="on">On</option>
                <option value="off">Off</option>
              </select>
            </label>
            <label>Hero style
              <select value={form.hero_style} onChange={(e) => setField('hero_style', e.target.value)}>
                <option value="slides">Slides</option>
                <option value="glass">Liquid glass</option>
              </select>
            </label>
          </div>
        </section>
      </div>

      <section className="exco-panel">
        <div className="exco-panel-head">
          <div><h3>Application windows &amp; public switches</h3><p>Filtered by “{query || 'all'}”. {visibleBools.length} switch{visibleBools.length === 1 ? '' : 'es'} shown.</p></div>
        </div>
        {!visibleBools.length && <p className="exco-muted small">No switches match that filter.</p>}
        {groups.map((group) => (
          <div key={group} className="exco-switch-group">
            <span className="exco-perm-app">{group}</span>
            <div className="exco-switch-list">
              {visibleBools.filter((r) => r.group === group).map((row) => (
                <label key={row.key} className="exco-switch-row">
                  <span><strong>{row.label}</strong><small>{row.hint}</small></span>
                  <span className="exco-switch">
                    <input type="checkbox" checked={Boolean(form[row.key])}
                           onChange={(e) => setField(row.key, e.target.checked as never)} />
                    <span aria-hidden="true" />
                    <b>{form[row.key] ? 'On' : 'Off'}</b>
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </section>

      <div className="exco-settings-grid">
        <section className="exco-panel exco-loader-panel">
          <div className="exco-panel-head">
            <div><h3>Homepage load animation</h3><p>A short branded moment while the homepage feed and hero images load. Never shown on in-app navigation or for reduced-motion visitors.</p></div>
            <button type="button" className="exco-btn ghost small exco-loader-preview-btn"
                    onClick={() => setLoaderPreviewOpen(true)}>
              <i className="fas fa-eye" aria-hidden="true" /> Preview
            </button>
          </div>
          <label className="exco-switch-row">
            <span><strong>Show loader once per browser tab</strong><small>The full-screen night Kaaba courtyard plays on the first homepage load in a tab, then stays out of the way.</small></span>
            <span className="exco-switch">
              <input type="checkbox" checked={Boolean(form.loader_enabled)}
                     onChange={(e) => setField('loader_enabled', e.target.checked)} />
              <span aria-hidden="true" />
              <b>{form.loader_enabled ? 'On' : 'Off'}</b>
            </span>
          </label>
          <div className="exco-form-grid" style={{ marginTop: 14 }}>
            <label>Loader style
              <select value={form.loader_style} onChange={(e) => setField('loader_style', e.target.value)}>
                <option value="cube">Kaaba courtyard (night)</option>
                <option value="sweep">Kaaba courtyard (golden)</option>
              </select>
            </label>
            <label>Speed — {form.loader_speed}%
              <input type="range" min={50} max={200} step={10} value={form.loader_speed}
                     onChange={(e) => setField('loader_speed', Number(e.target.value))}
                     aria-label="Loader animation speed percent" />
            </label>
          </div>
          <label className="exco-switch-row" style={{ marginTop: 14 }}>
            <span><strong>Adapt timing to network speed</strong><small>Slow networks stretch the animation and hold longer; fast networks speed it up. Interpolated smoothly between thresholds.</small></span>
            <span className="exco-switch">
              <input type="checkbox" checked={form.loader_adaptive !== false}
                     onChange={(e) => setField('loader_adaptive', e.target.checked)} />
              <span aria-hidden="true" />
              <b>{form.loader_adaptive !== false ? 'On' : 'Off'}</b>
            </span>
          </label>
          <div className="exco-form-grid" style={{ marginTop: 14 }}>
            <label>Fast network threshold (ms)
              <input type="number" min={20} max={5000} step={10} value={form.loader_fast_ms ?? 150}
                     onChange={(e) => setField('loader_fast_ms', Number(e.target.value))} />
            </label>
            <label>Slow network threshold (ms)
              <input type="number" min={60} max={10000} step={10} value={form.loader_slow_ms ?? 600}
                     onChange={(e) => setField('loader_slow_ms', Number(e.target.value))} />
            </label>
            <label>Fast network hold (seconds)
              <input type="number" min={0.9} max={6} step={0.1} value={form.loader_fast_seconds ?? 2.2}
                     onChange={(e) => setField('loader_fast_seconds', Number(e.target.value))} />
            </label>
            <label>Slow network hold (seconds)
              <input type="number" min={0.9} max={6} step={0.1} value={form.loader_slow_seconds ?? 3.8}
                     onChange={(e) => setField('loader_slow_seconds', Number(e.target.value))} />
            </label>
          </div>
        </section>

        <section className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Homepage glass hero</h3><p>Wording used when the hero style is Liquid glass.</p></div>
          </div>
          <div className="exco-form-grid">
            <label className="span-2">Glass headline
              <input value={form.hero_glass_headline} maxLength={200}
                     onChange={(e) => setField('hero_glass_headline', e.target.value)} />
            </label>
            <label className="span-2">Glass subtext
              <input value={form.hero_glass_text} maxLength={300}
                     onChange={(e) => setField('hero_glass_text', e.target.value)} />
            </label>
          </div>
        </section>

        <section className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Print identity</h3><p>Motto, footer and watermark behind PDFs and printed certificates.</p></div>
          </div>
          <div className="exco-form-grid">
            <label className="span-2">Print motto
              <input value={form.print_motto} maxLength={200}
                     onChange={(e) => setField('print_motto', e.target.value)} />
            </label>
            <label className="span-2">Print footer
              <input value={form.print_footer} maxLength={240}
                     onChange={(e) => setField('print_footer', e.target.value)} />
            </label>
            <label className="span-2">Watermark opacity
              <input type="range" min={3} max={30} value={form.watermark_opacity}
                     onChange={(e) => setField('watermark_opacity', Number(e.target.value))} />
              <small>{form.watermark_opacity}%</small>
            </label>
          </div>
        </section>
      </div>
      <LoaderPreviewModal
        open={loaderPreviewOpen}
        onClose={() => setLoaderPreviewOpen(false)}
        style={(form.loader_style === 'sweep' ? 'sweep' : 'cube')}
        speed={Number(form.loader_speed) || 100}
        enabled={Boolean(form.loader_enabled)}
      />
    </>
  )
}

/* ------------------------------------------------------------------- roles */

function RolesTab({ canAssign }: { canAssign: boolean }) {
  const { user } = useAuth()
  const key = userCacheKey(user?.email, 'admin-roles')
  const { data, setData, loading, error, refresh, setError } = usePanelData<RolesPayload>(key, apiAdminRoles)
  const [query, setQuery] = useState('')
  const [rankDrafts, setRankDrafts] = useState<Record<number, number>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  const offices = useMemo(() => {
    const rows = [...(data?.offices ?? [])].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0) || a.name.localeCompare(b.name))
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((o) =>
      `${o.name} ${o.description} ${o.duties} ${(o.holders || []).map((h) => h.name).join(' ')}`.toLowerCase().includes(q))
  }, [data, query])

  async function saveRank(office: RoleOffice) {
    const rank = rankDrafts[office.id] ?? office.rank ?? 0
    setBusyId(office.id)
    setNotice('')
    setError('')
    try {
      const res = await apiSaveOfficeRank(office.id, rank)
      if (data) {
        setData({
          ...data,
          offices: data.offices.map((o) => (o.id === office.id ? { ...o, rank: res.office.rank } : o)),
        })
      }
      setRankDrafts((cur) => { const next = { ...cur }; delete next[office.id]; return next })
      setNotice(`${office.name} rank set to ${res.office.rank}. Memo routing and assignments use higher ranks as more senior.`)
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  if (loading && !data) return <section className="exco-panel"><PageLoading label="Reading the role map…" /></section>
  if (error && !data) return <section className="exco-panel"><p className="exco-alert" role="alert">{error}</p></section>
  if (!data) return null

  return (
    <>
      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}

      <div className="exco-stat-row">
        <article><span>Offices</span><strong>{data.totals.offices}</strong><small>roles defined</small></article>
        <article><span>Office holders</span><strong>{data.totals.holders}</strong><small>active assignments</small></article>
        <article><span>Executives</span><strong>{data.totals.exco}</strong><small>of {data.totals.members} members</small></article>
        <article className="accent"><span>Seniority</span><strong>Rank ↑</strong><small>higher rank = more senior in memo rules</small></article>
      </div>

      <section className="exco-panel">
        <div className="exco-panel-head">
          <div>
            <h3>Office ranks</h3>
            <p>
              Rank (0–99) decides seniority for memo routing rules and recipient minimums.
              Open the full permission map to inspect each office&apos;s rights.
            </p>
          </div>
          <div className="exco-head-actions">
            <div className="exco-search">
              <i className="fas fa-magnifying-glass" aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                     placeholder="Filter offices, holders…" aria-label="Filter offices" />
            </div>
            <Link to="/roles-studio" className="exco-btn ghost small">
              Full permission map <i className="fas fa-arrow-right" aria-hidden="true" />
            </Link>
            <button type="button" className="exco-btn ghost small" onClick={() => void refresh()}>
              <i className="fas fa-rotate" aria-hidden="true" /> Refresh
            </button>
          </div>
        </div>

        <div className="exco-table-wrap">
          <table className="exco-table">
            <thead>
              <tr>
                <th>Office</th>
                <th>Holders</th>
                <th>Rights</th>
                <th>Rank</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {offices.map((office) => {
                const draft = rankDrafts[office.id]
                const current = office.rank ?? 0
                const value = draft ?? current
                return (
                  <tr key={office.id}>
                    <td>
                      <strong>{office.name}</strong>
                      <small>{office.is_protected ? 'Protected office' : office.description || office.duties || 'Standard office'}</small>
                    </td>
                    <td className="num">{office.holder_count}</td>
                    <td className="num">{office.permissions.length} permission{office.permissions.length === 1 ? '' : 's'}</td>
                    <td>
                      <div className="exco-rank-cell">
                        <input
                          type="number"
                          min={0}
                          max={99}
                          aria-label={`Rank for ${office.name}`}
                          value={value}
                          disabled={!canAssign || busyId === office.id}
                          onChange={(e) => {
                            const n = Math.max(0, Math.min(99, Number(e.target.value) || 0))
                            setRankDrafts((cur) => ({ ...cur, [office.id]: n }))
                          }}
                        />
                        <span className="exco-muted small">/ 99</span>
                      </div>
                    </td>
                    <td className="actions">
                      <button
                        type="button"
                        className={`exco-btn small ${draft !== undefined && draft !== current ? 'primary' : 'ghost'}`}
                        disabled={!canAssign || busyId === office.id || draft === undefined || draft === current}
                        onClick={() => void saveRank(office)}
                      >
                        {busyId === office.id ? 'Saving…' : draft !== undefined && draft !== current ? 'Save rank' : 'Saved'}
                      </button>
                    </td>
                  </tr>
                )
              })}
              {!offices.length && (
                <tr><td colSpan={5}><span className="exco-muted small">No offices match that filter.</span></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="exco-panel exco-quiet">
        <div className="exco-panel-head">
          <div><h3>Related access panels</h3><p>Ranks feed the memo routing policy; rights are inspected in the roles studio.</p></div>
        </div>
        <div className="exco-link-grid">
          <Link to="/settings-studio?tab=memo">Memo routing rules <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
          <Link to="/roles-studio">Roles &amp; permissions studio <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
          <a href="/dashboard/offices/">Assign offices (office directory) <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
        </div>
      </section>
    </>
  )
}

/* -------------------------------------------------------------- memo policy */

const POLICY_FIELDS: { key: keyof MemoPolicyConfig; label: string; hint: string; tone: string }[] = [
  { key: 'allow_exco_internal', label: 'Exco members → internal memos', hint: 'Exco members without an office may draft and submit internal memos.', tone: 'mint' },
  { key: 'allow_exco_external', label: 'Exco members → external memos', hint: 'Exco members without an office may address memos to outside organisations.', tone: 'sky' },
  { key: 'allow_office_internal', label: 'Office holders → internal memos', hint: 'Members holding an active office may send internal memos.', tone: 'mint' },
  { key: 'allow_office_external', label: 'Office holders → external memos', hint: 'Members holding an active office may send external memos.', tone: 'sky' },
]

interface RuleDraft {
  id?: number
  label: string
  kind: string
  sender_office: number | ''
  sender_min_rank: number
  recipient_office: number | ''
  recipient_min_rank: number
  allow: boolean
  is_active: boolean
  priority: number
}

function blankRule(): RuleDraft {
  return {
    label: '', kind: 'internal', sender_office: '', sender_min_rank: 0,
    recipient_office: '', recipient_min_rank: 0, allow: true, is_active: true, priority: 10,
  }
}

function ruleToDraft(rule: MemoRouteRule): RuleDraft {
  return {
    id: rule.id,
    label: rule.label,
    kind: rule.kind,
    sender_office: rule.sender_office ?? '',
    sender_min_rank: rule.sender_min_rank ?? 0,
    recipient_office: rule.recipient_office ?? '',
    recipient_min_rank: rule.recipient_min_rank ?? 0,
    allow: rule.allow,
    is_active: rule.is_active,
    priority: rule.priority ?? 10,
  }
}

function officeName(rows: { id: number; name: string }[], id?: number | null) {
  if (!id) return 'Any office'
  return rows.find((o) => o.id === id)?.name || `Office #${id}`
}

function MemoTab() {
  const { user } = useAuth()
  const key = userCacheKey(user?.email, 'admin-memo-policy')
  const { data, setData, loading, error, refresh, setError } = usePanelData<MemoPolicyPayload>(key, apiAdminMemoPolicy)
  const [policy, setPolicy] = useState<MemoPolicyConfig | null>(null)
  const [policyDirty, setPolicyDirty] = useState(false)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [verdictFilter, setVerdictFilter] = useState('')
  const [editing, setEditing] = useState<RuleDraft | null>(null)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (data?.policy) {
      setPolicy(data.policy)
      setPolicyDirty(false)
    }
  }, [data?.policy])

  async function savePolicy() {
    if (!policy) return
    setBusy('policy')
    setNotice('')
    setError('')
    try {
      const res = await apiSaveMemoPolicy(policy)
      setData(res)
      setPolicy(res.policy)
      setPolicyDirty(false)
      setNotice('Memo sending policy saved. Open memo forms pick up the new permissions immediately.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function saveRules() {
    if (!editing) return
    setBusy('rule')
    setFormError('')
    setNotice('')
    try {
      const res = await apiSaveMemoRule({
        id: editing.id,
        label: editing.label,
        kind: editing.kind,
        sender_office: editing.sender_office === '' ? null : Number(editing.sender_office),
        sender_min_rank: editing.sender_min_rank,
        recipient_office: editing.recipient_office === '' ? null : Number(editing.recipient_office),
        recipient_min_rank: editing.recipient_min_rank,
        allow: editing.allow,
        is_active: editing.is_active,
        priority: editing.priority,
      })
      setData(res)
      setEditing(null)
      setNotice(res.created ? 'Routing rule created.' : 'Routing rule updated.')
    } catch (e) {
      setFormError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function removeRule(rule: MemoRouteRule) {
    if (!rule.id) return
    if (!window.confirm(`Delete routing rule “${rule.label}”? This cannot be undone.`)) return
    setBusy(`del-${rule.id}`)
    setNotice('')
    try {
      const res = await apiDeleteMemoRule(rule.id)
      setData(res)
      setNotice('Routing rule deleted.')
      if (editing?.id === rule.id) setEditing(null)
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  function exportRules() {
    if (!data) return
    downloadLocal('namets-memo-rules.json', JSON.stringify({ policy: data.policy, rules: data.rules }, null, 2))
  }

  const filteredRules = useMemo(() => {
    if (!data) return []
    const q = query.trim().toLowerCase()
    return data.rules.filter((r) => {
      if (kindFilter && r.kind !== kindFilter && r.kind !== 'both') return false
      if (stateFilter === 'active' && !r.is_active) return false
      if (stateFilter === 'inactive' && r.is_active) return false
      if (verdictFilter === 'allow' && !r.allow) return false
      if (verdictFilter === 'deny' && r.allow) return false
      if (!q) return true
      return `${r.label} ${r.kind_label || r.kind} ${r.sender_office_name || ''} ${r.recipient_office_name || ''}`.toLowerCase().includes(q)
    })
  }, [data, query, kindFilter, stateFilter, verdictFilter])

  if (loading && !data) return <section className="exco-panel"><PageLoading label="Loading memo routing policy…" /></section>
  if (error && !data) {
    return (
      <section className="exco-panel">
        <p className="exco-alert" role="alert">{error}</p>
        <button type="button" className="exco-btn ghost" onClick={() => void refresh()}>Try again</button>
      </section>
    )
  }
  if (!data || !policy) return null

  const offices = data.offices

  return (
    <>
      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}

      <section className="exco-panel">
        <div className="exco-panel-head">
          <div>
            <h3>Default sending policy</h3>
            <p>
              Capability defaults apply when no route rule matches. Exco admins and superadmins
              can always send. Turn a switch off to block that sender group entirely.
            </p>
          </div>
          <button type="button" className="exco-btn primary small" disabled={!policyDirty || busy === 'policy'}
                  onClick={() => void savePolicy()}>
            <i className="fas fa-floppy-disk" aria-hidden="true" /> {busy === 'policy' ? 'Saving…' : policyDirty ? 'Save policy' : 'Saved'}
          </button>
        </div>
        <div className="exco-policy-grid">
          {POLICY_FIELDS.map((f) => (
            <label key={f.key} className={`exco-policy-card ${f.tone}${policy[f.key] ? ' on' : ''}`}>
              <span>
                <strong>{f.label}</strong>
                <small>{f.hint}</small>
              </span>
              <span className="exco-switch">
                <input
                  type="checkbox"
                  checked={Boolean(policy[f.key])}
                  onChange={(e) => {
                    setPolicy({ ...policy, [f.key]: e.target.checked })
                    setPolicyDirty(true)
                  }}
                />
                <span aria-hidden="true" />
                <b>{policy[f.key] ? 'Allowed' : 'Blocked'}</b>
              </span>
            </label>
          ))}
        </div>
        <p className="exco-muted small">
          Updated {prettyDate(policy.updated_at)}. Rules below are evaluated first, in priority order
          (lower number runs first); the first matching rule decides allow or deny.
        </p>
      </section>

      <section className="exco-panel">
        <div className="exco-panel-head">
          <div>
            <h3>Route rules</h3>
            <p>
              Target senders by office and/or minimum rank, and recipients by office and/or
              minimum rank. Higher office ranks are more senior.
            </p>
          </div>
          <div className="exco-head-actions">
            <button type="button" className="exco-btn ghost small" onClick={exportRules}>
              <i className="fas fa-file-export" aria-hidden="true" /> Export rules
            </button>
            <button type="button" className="exco-btn primary small" onClick={() => { setEditing(blankRule()); setFormError('') }}>
              <i className="fas fa-plus" aria-hidden="true" /> New rule
            </button>
          </div>
        </div>

        <div className="exco-settings-toolbar">
          <div className="exco-search">
            <i className="fas fa-magnifying-glass" aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)}
                   placeholder="Filter rules by label or office…" aria-label="Filter routing rules" />
          </div>
          <div className="exco-filter-row">
            <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} aria-label="Filter by memo kind">
              <option value="">All memo kinds</option>
              {data.kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
            <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} aria-label="Filter by state">
              <option value="">Active &amp; paused</option>
              <option value="active">Active only</option>
              <option value="inactive">Paused only</option>
            </select>
            <select value={verdictFilter} onChange={(e) => setVerdictFilter(e.target.value)} aria-label="Filter by verdict">
              <option value="">Allow &amp; deny</option>
              <option value="allow">Allow rules</option>
              <option value="deny">Deny rules</option>
            </select>
          </div>
        </div>

        {editing && (
          <div className="exco-rule-editor" role="form" aria-label={editing.id ? 'Edit routing rule' : 'New routing rule'}>
            <div className="exco-panel-head tight">
              <h4>{editing.id ? 'Edit routing rule' : 'New routing rule'}</h4>
              <button type="button" className="exco-icon-btn" aria-label="Close editor" onClick={() => { setEditing(null); setFormError('') }}>
                <i className="fas fa-xmark" aria-hidden="true" />
              </button>
            </div>
            {formError && <p className="exco-alert" role="alert">{formError}</p>}
            <div className="exco-form-grid three">
              <label className="span-2">Rule label
                <input value={editing.label} maxLength={140} placeholder="e.g. Secretary General to all offices"
                       onChange={(e) => setEditing({ ...editing, label: e.target.value })} />
              </label>
              <label>Memo kind
                <select value={editing.kind} onChange={(e) => setEditing({ ...editing, kind: e.target.value })}>
                  {data.kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </select>
              </label>
            </div>
            <div className="exco-rule-scope">
              <div>
                <span className="exco-perm-app">Sender scope</span>
                <div className="exco-form-grid two">
                  <label>Sender office
                    <select value={editing.sender_office} onChange={(e) => setEditing({ ...editing, sender_office: e.target.value === '' ? '' : Number(e.target.value) })}>
                      <option value="">Any office (or no office)</option>
                      {offices.map((o) => <option key={o.id} value={o.id}>{o.name} · rank {o.rank}</option>)}
                    </select>
                  </label>
                  <label>Sender minimum rank
                    <input type="number" min={0} max={99} value={editing.sender_min_rank}
                           onChange={(e) => setEditing({ ...editing, sender_min_rank: Math.max(0, Math.min(99, Number(e.target.value) || 0)) })} />
                  </label>
                </div>
              </div>
              <div>
                <span className="exco-perm-app">Recipient scope</span>
                <div className="exco-form-grid two">
                  <label>Recipient office
                    <select value={editing.recipient_office} onChange={(e) => setEditing({ ...editing, recipient_office: e.target.value === '' ? '' : Number(e.target.value) })}>
                      <option value="">Any recipient office</option>
                      {offices.map((o) => <option key={o.id} value={o.id}>{o.name} · rank {o.rank}</option>)}
                    </select>
                  </label>
                  <label>Recipient minimum rank
                    <input type="number" min={0} max={99} value={editing.recipient_min_rank}
                           onChange={(e) => setEditing({ ...editing, recipient_min_rank: Math.max(0, Math.min(99, Number(e.target.value) || 0)) })} />
                  </label>
                </div>
              </div>
            </div>
            <div className="exco-form-grid three">
              <label>Priority (lower runs first)
                <input type="number" min={0} max={999} value={editing.priority}
                       onChange={(e) => setEditing({ ...editing, priority: Math.max(0, Math.min(999, Number(e.target.value) || 0)) })} />
              </label>
              <label className="exco-check-cell">
                <input type="checkbox" checked={editing.allow}
                       onChange={(e) => setEditing({ ...editing, allow: e.target.checked })} />
                <span><strong>{editing.allow ? 'Allow' : 'Deny'}</strong><small>Verdict when this rule matches</small></span>
              </label>
              <label className="exco-check-cell">
                <input type="checkbox" checked={editing.is_active}
                       onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
                <span><strong>{editing.is_active ? 'Active' : 'Paused'}</strong><small>Paused rules are ignored</small></span>
              </label>
            </div>
            <div className="exco-panel-foot">
              <span className="exco-muted small">Rules are audited with your name and timestamp.</span>
              <div className="exco-head-actions">
                <button type="button" className="exco-btn ghost small" onClick={() => { setEditing(null); setFormError('') }}>Cancel</button>
                <button type="button" className="exco-btn primary small" disabled={busy === 'rule'} onClick={() => void saveRules()}>
                  {busy === 'rule' ? 'Saving…' : editing.id ? 'Save rule' : 'Create rule'}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="exco-table-wrap">
          <table className="exco-table">
            <thead>
              <tr>
                <th>Priority</th>
                <th>Rule</th>
                <th>Sender scope</th>
                <th>Recipient scope</th>
                <th>Verdict</th>
                <th>State</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filteredRules.map((rule) => (
                <tr key={rule.id}>
                  <td className="num">{rule.priority}</td>
                  <td>
                    <strong>{rule.label}</strong>
                    <small>{rule.kind_label || rule.kind}</small>
                  </td>
                  <td>
                    <strong>{rule.sender_office ? rule.sender_office_name || officeName(offices, rule.sender_office) : 'Any office'}</strong>
                    <small>min rank {rule.sender_min_rank}{rule.sender_min_rank === 0 ? ' (any)' : ''}</small>
                  </td>
                  <td>
                    <strong>{rule.recipient_office ? rule.recipient_office_name || officeName(offices, rule.recipient_office) : 'Any office'}</strong>
                    <small>min rank {rule.recipient_min_rank}{rule.recipient_min_rank === 0 ? ' (any)' : ''}</small>
                  </td>
                  <td>{rule.allow ? <span className="exco-status on">Allow</span> : <span className="exco-status off">Deny</span>}</td>
                  <td>{rule.is_active ? <span className="exco-status on">Active</span> : <span className="exco-status wait">Paused</span>}</td>
                  <td className="actions">
                    <button type="button" className="exco-icon-btn" title="Edit rule" aria-label={`Edit ${rule.label}`}
                            onClick={() => { setEditing(ruleToDraft(rule)); setFormError('') }}>
                      <i className="fas fa-pen" aria-hidden="true" />
                    </button>
                    <button type="button" className="exco-icon-btn danger" title="Delete rule" aria-label={`Delete ${rule.label}`}
                            disabled={busy === `del-${rule.id}`}
                            onClick={() => void removeRule(rule)}>
                      <i className="fas fa-trash" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
              {!filteredRules.length && (
                <tr>
                  <td colSpan={7}>
                    <span className="exco-muted small">
                      {data.rules.length ? 'No routing rules match those filters.' : 'No route rules yet — capability defaults above decide every memo.'}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

/* ------------------------------------------------------------------ mosque */

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const MAX_IMAGE_BYTES = 12 * 1024 * 1024

function MosqueTab() {
  const { user } = useAuth()
  const key = userCacheKey(user?.email, 'admin-mosque')
  const { data, setData, loading, error, refresh, setError } = usePanelData<MosqueAdminPayload>(key, apiAdminMosque)
  const [info, setInfo] = useState<MosqueAdminPayload['info'] | null>(null)
  const [infoBaseline, setInfoBaseline] = useState('')
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [upload, setUpload] = useState({
    kind: 'slide', caption: '', order: 0, is_active: true, file: null as File | null, preview: '',
  })
  const [photoDrafts, setPhotoDrafts] = useState<Record<number, Partial<MosquePhotoAdmin>>>({})
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [previewIdx, setPreviewIdx] = useState(0)

  useEffect(() => {
    if (data?.info) {
      setInfo(data.info)
      setInfoBaseline(JSON.stringify(data.info))
    }
  }, [data?.info])

  useEffect(() => () => { if (upload.preview) URL.revokeObjectURL(upload.preview) }, [upload.preview])

  const infoDirty = Boolean(info && JSON.stringify(info) !== infoBaseline)
  const slideshow = data?.public?.slideshow as { id: number; url: string; caption: string }[] | undefined
  const coverUrl = (data?.public?.cover_url as string) || ''

  useEffect(() => {
    if (!slideshow?.length) { setPreviewIdx(0); return }
    const timer = window.setInterval(() => setPreviewIdx((i) => (i + 1) % slideshow.length), 4500)
    return () => window.clearInterval(timer)
  }, [slideshow?.length])

  async function saveInfo() {
    if (!info) return
    setBusy('info')
    setNotice('')
    setError('')
    try {
      const res = await apiSaveMosqueInfo(info)
      setData(res)
      setInfo(res.info)
      setInfoBaseline(JSON.stringify(res.info))
      setNotice('Mosque information saved. The homepage and Mosque page refresh immediately.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  function pickFile(file: File | null) {
    if (upload.preview) URL.revokeObjectURL(upload.preview)
    if (!file) { setUpload((u) => ({ ...u, file: null, preview: '' })); return }
    if (!IMAGE_TYPES.includes(file.type)) {
      setError('Choose a JPG, PNG, GIF or WebP image.')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Images must be 12 MB or smaller.')
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    setError('')
    setUpload((u) => ({ ...u, file, preview: URL.createObjectURL(file) }))
  }

  async function submitUpload() {
    if (!upload.file) { setError('Choose an image to upload first.'); return }
    setBusy('upload')
    setNotice('')
    setError('')
    try {
      const form = new FormData()
      form.append('image', upload.file)
      form.append('kind', upload.kind)
      form.append('caption', upload.caption)
      form.append('order', String(upload.order))
      form.append('is_active', upload.is_active ? '1' : '0')
      const res = await apiUploadMosquePhoto(form)
      setData(res)
      setUpload({ kind: upload.kind, caption: '', order: 0, is_active: true, file: null, preview: '' })
      if (fileRef.current) fileRef.current.value = ''
      setNotice(upload.kind === 'cover'
        ? 'Cover photo uploaded. It is now the homepage mosque showcase image.'
        : `Slideshow photo “${res.photo.filename}” added.`)
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function savePhoto(photo: MosquePhotoAdmin) {
    const draft = photoDrafts[photo.id]
    if (!draft) return
    setBusy(`photo-${photo.id}`)
    setNotice('')
    setError('')
    try {
      const res = await apiUpdateMosquePhoto(photo.id, {
        caption: draft.caption,
        order: draft.order,
        is_active: draft.is_active,
        kind: draft.kind,
      })
      setData(res)
      setPhotoDrafts((cur) => { const next = { ...cur }; delete next[photo.id]; return next })
      setNotice('Photo updated.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function removePhoto(photo: MosquePhotoAdmin) {
    if (!window.confirm(`Delete “${photo.caption || photo.filename}” from the mosque showcase?`)) return
    setBusy(`photo-${photo.id}`)
    setNotice('')
    try {
      const res = await apiDeleteMosquePhoto(photo.id)
      setData(res)
      setNotice('Photo deleted.')
      setPhotoDrafts((cur) => { const next = { ...cur }; delete next[photo.id]; return next })
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  if (loading && !data) return <section className="exco-panel"><PageLoading label="Loading mosque showcase…" /></section>
  if (error && !data) {
    return (
      <section className="exco-panel">
        <p className="exco-alert" role="alert">{error}</p>
        <button type="button" className="exco-btn ghost" onClick={() => void refresh()}>Try again</button>
      </section>
    )
  }
  if (!data || !info) return null

  const photos = data.photos
  const activeSlide = slideshow?.length ? slideshow[previewIdx % slideshow.length] : null

  return (
    <>
      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}

      <div className="exco-split wide-left">
        <section className="exco-panel">
          <div className="exco-panel-head">
            <div>
              <h3>Homepage &amp; Mosque page preview</h3>
              <p>The cover photo is the front-page mosque card; active slides rotate on the Mosque page.</p>
            </div>
            <a href="/mosque" target="_blank" rel="noreferrer" className="exco-btn ghost small">
              Open /mosque <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" />
            </a>
          </div>

          <div className="mosque-admin-preview">
            <Link to="/mosque" className="home-mosque-card home-mosque-card-preview">
              <div className="home-mosque-media">
                {coverUrl ? (
                  <img src={coverUrl} alt="Mosque cover preview" />
                ) : (
                  <span className="home-mosque-empty"><i className="fas fa-mosque" aria-hidden="true" /> No cover yet</span>
                )}
                <span className="home-mosque-tag"><i className="fas fa-mosque" aria-hidden="true" /> Mosque</span>
              </div>
              <div className="home-mosque-body">
                <strong>Engineering Mosque</strong>
                <span>{info.location || 'Add the mosque location so visitors know where to find it.'}</span>
                <em>View mosque details <i className="fas fa-arrow-right" aria-hidden="true" /></em>
              </div>
            </Link>

            <div className="mosque-admin-slides">
              <div className="mosque-admin-slide-frame">
                {activeSlide ? (
                  <img src={activeSlide.url} alt={activeSlide.caption || 'Mosque slideshow preview'} />
                ) : (
                  <span className="home-mosque-empty"><i className="fas fa-images" aria-hidden="true" /> No slideshow photos yet</span>
                )}
                {activeSlide?.caption && <span className="mosque-admin-slide-cap">{activeSlide.caption}</span>}
              </div>
              {!!slideshow?.length && (
                <div className="mosque-admin-dots" role="tablist" aria-label="Preview slideshow photos">
                  {slideshow.map((s, i) => (
                    <button key={`${s.id}-${i}`} type="button" role="tab"
                            aria-selected={i === previewIdx % slideshow.length}
                            aria-label={`Slide ${i + 1}`}
                            className={i === previewIdx % slideshow.length ? 'active' : ''}
                            onClick={() => setPreviewIdx(i)} />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="exco-panel-head tight">
            <h4>Upload cover or slideshow photo</h4>
          </div>
          <div className="mosque-upload-grid">
            <div className="mosque-upload-drop">
              {upload.preview ? (
                <img src={upload.preview} alt="Selected upload preview" />
              ) : (
                <>
                  <i className="fas fa-cloud-arrow-up" aria-hidden="true" />
                  <strong>Choose an image</strong>
                  <small>JPG, PNG, GIF or WebP · up to 12 MB</small>
                </>
              )}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp"
                     aria-label="Choose mosque photo"
                     onChange={(e) => pickFile(e.target.files?.[0] || null)} />
            </div>
            <div className="exco-form-grid">
              <label>Photo role
                <select value={upload.kind} onChange={(e) => setUpload({ ...upload, kind: e.target.value })}>
                  <option value="slide">Slideshow photo</option>
                  <option value="cover">Homepage cover</option>
                </select>
              </label>
              <label>Display order
                <input type="number" min={0} max={999} value={upload.order}
                       onChange={(e) => setUpload({ ...upload, order: Math.max(0, Math.min(999, Number(e.target.value) || 0)) })} />
              </label>
              <label className="span-2">Caption (optional)
                <input value={upload.caption} maxLength={200}
                       placeholder="e.g. Friday prayer at the Engineering Mosque"
                       onChange={(e) => setUpload({ ...upload, caption: e.target.value })} />
              </label>
              <label className="exco-check-cell span-2">
                <input type="checkbox" checked={upload.is_active}
                       onChange={(e) => setUpload({ ...upload, is_active: e.target.checked })} />
                <span><strong>{upload.is_active ? 'Published' : 'Uploaded paused'}</strong><small>Paused photos stay in the library but are hidden publicly</small></span>
              </label>
            </div>
          </div>
          <div className="exco-panel-foot">
            <span className="exco-muted small">{upload.file ? `${upload.file.name} · ${formatBytes(upload.file.size)}` : 'Nothing selected yet.'}</span>
            <button type="button" className="exco-btn primary small" disabled={!upload.file || busy === 'upload'}
                    onClick={() => void submitUpload()}>
              <i className="fas fa-upload" aria-hidden="true" /> {busy === 'upload' ? 'Uploading…' : 'Upload photo'}
            </button>
          </div>
        </section>

        <aside className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Mosque information</h3><p>Shown on /mosque and in contact blocks.</p></div>
          </div>
          <div className="exco-form-grid">
            <label className="span-2">Location
              <input value={info.location} maxLength={200}
                     onChange={(e) => setInfo({ ...info, location: e.target.value })} />
            </label>
            <label className="span-2">Description
              <textarea rows={4} value={info.description} maxLength={3000}
                        onChange={(e) => setInfo({ ...info, description: e.target.value })} />
            </label>
          </div>

          <div className="mosque-info-group">
            <h4><i className="fas fa-user-tie" aria-hidden="true" /> Imam</h4>
            <div className="exco-form-grid">
              <label className="span-2">Imam name
                <input value={info.imam_name} maxLength={160}
                       placeholder="e.g. Sheikh Ahmad Musa"
                       onChange={(e) => setInfo({ ...info, imam_name: e.target.value })} />
              </label>
              <label>Imam phone
                <input type="tel" value={info.imam_phone} maxLength={80}
                       placeholder="+234 800 000 0000"
                       onChange={(e) => setInfo({ ...info, imam_phone: e.target.value })} />
              </label>
              <label>Imam email
                <input type="email" value={info.imam_email} maxLength={254}
                       placeholder="imam@example.com"
                       onChange={(e) => setInfo({ ...info, imam_email: e.target.value })} />
              </label>
            </div>
          </div>

          <div className="mosque-info-group">
            <h4><i className="fas fa-user-shield" aria-hidden="true" /> Masjid Chairman</h4>
            <div className="exco-form-grid">
              <label className="span-2">Chairman name
                <input value={info.chairman_name} maxLength={160}
                       placeholder="e.g. Engr. Ibrahim Sani"
                       onChange={(e) => setInfo({ ...info, chairman_name: e.target.value })} />
              </label>
              <label>Chairman phone
                <input type="tel" value={info.chairman_phone} maxLength={80}
                       placeholder="+234 800 000 0000"
                       onChange={(e) => setInfo({ ...info, chairman_phone: e.target.value })} />
              </label>
              <label>Chairman email
                <input type="email" value={info.chairman_email} maxLength={254}
                       placeholder="chairman@example.com"
                       onChange={(e) => setInfo({ ...info, chairman_email: e.target.value })} />
              </label>
            </div>
          </div>

          <div className="mosque-info-group">
            <h4><i className="fas fa-phone" aria-hidden="true" /> Mosque office contact</h4>
            <div className="exco-form-grid">
              <label>Office email
                <input type="email" value={info.contact_email} maxLength={254}
                       onChange={(e) => setInfo({ ...info, contact_email: e.target.value })} />
              </label>
              <label>Office phone
                <input type="tel" value={info.contact_phone} maxLength={80}
                       onChange={(e) => setInfo({ ...info, contact_phone: e.target.value })} />
              </label>
            </div>
          </div>
          <div className="exco-panel-foot">
            <span className="exco-muted small">{infoDirty ? 'Unsaved changes' : 'All changes saved'}</span>
            <button type="button" className="exco-btn primary small" disabled={!infoDirty || busy === 'info'}
                    onClick={() => void saveInfo()}>
              {busy === 'info' ? 'Saving…' : 'Save information'}
            </button>
          </div>
        </aside>
      </div>

      <section className="exco-panel">
        <div className="exco-panel-head">
          <div>
            <h3>Photo library</h3>
            <p>{photos.length} photo{photos.length === 1 ? '' : 's'} · {data.cover ? 'cover active' : 'no cover set'} · {data.slides.filter((s) => s.is_active).length} active slide{data.slides.filter((s) => s.is_active).length === 1 ? '' : 's'}</p>
          </div>
          <button type="button" className="exco-btn ghost small" onClick={() => void refresh()}>
            <i className="fas fa-rotate" aria-hidden="true" /> Refresh
          </button>
        </div>
        {!photos.length ? (
          <p className="exco-muted small">No photos yet. Upload a cover for the homepage and slideshow photos for the Mosque page.</p>
        ) : (
          <div className="mosque-photo-grid">
            {photos.map((photo) => {
              const draft = { ...photo, ...photoDrafts[photo.id] }
              const dirty = Boolean(photoDrafts[photo.id])
              return (
                <article key={photo.id} className={`mosque-photo-card${draft.is_active ? '' : ' paused'}`}>
                  <div className="mosque-photo-thumb">
                    <img src={photo.url} alt={photo.caption || photo.filename} loading="lazy" />
                    <span className={`exco-status ${draft.kind === 'cover' ? 'on' : 'wait'}`}>{draft.kind === 'cover' ? 'Cover' : 'Slide'}</span>
                  </div>
                  <div className="mosque-photo-meta">
                    <strong title={photo.filename}>{photo.filename}</strong>
                    <small>{formatBytes(photo.size)} · {photo.content_type} · by {photo.uploaded_by || 'unknown'}</small>
                    <small>{prettyDate(photo.created_at)}</small>
                  </div>
                  <div className="exco-form-grid two">
                    <label>Role
                      <select value={draft.kind} onChange={(e) => setPhotoDrafts((cur) => ({ ...cur, [photo.id]: { ...cur[photo.id], kind: e.target.value } }))}>
                        <option value="slide">Slideshow</option>
                        <option value="cover">Cover</option>
                      </select>
                    </label>
                    <label>Order
                      <input type="number" min={0} max={999} value={draft.order ?? 0}
                             onChange={(e) => setPhotoDrafts((cur) => ({ ...cur, [photo.id]: { ...cur[photo.id], order: Math.max(0, Math.min(999, Number(e.target.value) || 0)) } }))} />
                    </label>
                    <label className="span-2">Caption
                      <input value={draft.caption || ''} maxLength={200}
                             onChange={(e) => setPhotoDrafts((cur) => ({ ...cur, [photo.id]: { ...cur[photo.id], caption: e.target.value } }))} />
                    </label>
                  </div>
                  <div className="mosque-photo-foot">
                    <label className="exco-switch">
                      <input type="checkbox" checked={Boolean(draft.is_active)}
                             onChange={(e) => setPhotoDrafts((cur) => ({ ...cur, [photo.id]: { ...cur[photo.id], is_active: e.target.checked } }))} />
                      <span aria-hidden="true" />
                      <b>{draft.is_active ? 'Published' : 'Paused'}</b>
                    </label>
                    <div className="exco-head-actions">
                      <button type="button" className="exco-btn ghost small" disabled={!dirty || busy === `photo-${photo.id}`}
                              onClick={() => savePhoto(photo)}>
                        {busy === `photo-${photo.id}` ? 'Saving…' : dirty ? 'Save' : 'Saved'}
                      </button>
                      <button type="button" className="exco-icon-btn danger" title="Delete photo"
                              aria-label={`Delete ${photo.filename}`}
                              disabled={busy === `photo-${photo.id}`}
                              onClick={() => void removePhoto(photo)}>
                        <i className="fas fa-trash" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}

/* ----------------------------------------------------------- notifications */

const NOTIFY_ROWS: { key: keyof NotifyPrefs; label: string; hint: string }[] = [
  { key: 'prayer', label: 'Prayer times', hint: 'Adhan alert as each prayer time enters, while NAMETS is open.' },
  { key: 'announcements', label: 'Announcements', hint: 'New association announcements for members.' },
  { key: 'events', label: 'Events', hint: 'New events and event updates.' },
  { key: 'reminders', label: 'Reminders', hint: 'Application, task and account reminders.' },
  { key: 'islam', label: 'Islam Center', hint: 'New lessons, certificates and Islam Center notices.' },
]

function NotificationsTab({ canSite }: { canSite: boolean }) {
  const { user } = useAuth()
  const [prefs, setPrefs] = useState<NotifyPrefs>(() => loadNotifyPrefs())
  const [perm, setPerm] = useState(() => notifyPermission())
  const [notice, setNotice] = useState('')

  // Admin master switch (site-wide) read from site settings.
  const siteKey = userCacheKey(user?.email, 'admin-site-settings')
  const [site, setSite] = useState<SiteSettingsPayload | null>(() => (canSite ? readCache<SiteSettingsPayload>(siteKey) : null))
  const [siteLoading, setSiteLoading] = useState(canSite && !site)
  const [masterBusy, setMasterBusy] = useState(false)

  useEffect(() => {
    if (!canSite) { setSiteLoading(false); return }
    const cached = readCache<SiteSettingsPayload>(siteKey)
    if (cached) { setSite(cached); setSiteLoading(false); return }
    let alive = true
    apiAdminSiteSettings()
      .then((res) => { if (alive) { writeCache(siteKey, res); setSite(res) } })
      .catch(() => {})
      .finally(() => { if (alive) setSiteLoading(false) })
    return () => { alive = false }
  }, [canSite, siteKey])

  useEffect(() => {
    const sync = () => { setPrefs(loadNotifyPrefs()); setPerm(notifyPermission()) }
    window.addEventListener(NOTIFY_EVENT, sync)
    return () => window.removeEventListener(NOTIFY_EVENT, sync)
  }, [])

  async function enable() {
    const result = await requestNotifyPermission()
    setPerm(result)
    if (result === 'granted') {
      const next = { ...prefs, enabled: true }
      setPrefs(next)
      saveNotifyPrefs(next)
      setNotice('Browser notifications enabled on this device.')
    }
  }

  function toggle(key: keyof NotifyPrefs, value: boolean) {
    const next = { ...prefs, [key]: value }
    setPrefs(next)
    saveNotifyPrefs(next)
  }

  async function toggleMaster(value: boolean) {
    if (!site) return
    setMasterBusy(true)
    setNotice('')
    try {
      const res = await apiSaveSiteSettings({ browser_notifications_enabled: value }) as unknown as { settings?: SiteSettingsPayload['settings'] }
      if (res.settings) {
        const next = { settings: res.settings }
        setSite(next)
        writeCache(siteKey, next)
      }
      setNotice(value
        ? 'Browser notifications are enabled site-wide.'
        : 'Browser notifications are paused site-wide. Members’ personal choices are kept.')
    } catch (e) {
      setNotice(apiErrorMessage(e))
    } finally {
      setMasterBusy(false)
    }
  }

  const masterOn = Boolean(site?.settings?.browser_notifications_enabled ?? true)

  return (
    <>
      {notice && <p className="exco-notice" role="status">{notice}</p>}
      <div className="exco-settings-grid">
        <section className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Browser notifications on this device</h3><p>Alerts shown by your browser while NAMETS is open in a tab.</p></div>
            <span className={`exco-status ${perm === 'granted' ? 'on' : perm === 'denied' ? 'off' : 'wait'}`}>
              {perm === 'granted' ? 'Permission granted' : perm === 'denied' ? 'Blocked by browser' : perm === 'unsupported' ? 'Unsupported' : 'Not enabled'}
            </span>
          </div>
          {perm === 'unsupported' ? (
            <p className="exco-muted small">This browser does not support notifications.</p>
          ) : perm === 'denied' ? (
            <p className="exco-muted">Your browser is blocking NAMETS notifications. Re-enable them in your browser site settings, then reload this page.</p>
          ) : perm !== 'granted' ? (
            <>
              <p className="exco-muted">Allow browser notifications to receive prayer-time alerts and reminders while NAMETS is open.</p>
              <button type="button" className="exco-btn primary" onClick={() => void enable()}>
                <i className="fas fa-bell" aria-hidden="true" /> Allow browser notifications
              </button>
            </>
          ) : (
            <>
              <div className="exco-feature-row">
                <label className="exco-switch">
                  <input type="checkbox" checked={prefs.enabled} onChange={(e) => toggle('enabled', e.target.checked)} />
                  <span aria-hidden="true" />
                  <b>Enable on this device</b>
                </label>
                <small>{prefs.enabled ? 'On — watching for alerts while NAMETS is open.' : 'Off — no browser alerts from NAMETS.'}</small>
              </div>
              <div className="exco-switch-list">
                {NOTIFY_ROWS.map((row) => (
                  <label key={row.key} className="exco-switch-row">
                    <span><strong>{row.label}</strong><small>{row.hint}</small></span>
                    <span className="exco-switch">
                      <input type="checkbox" checked={Boolean(prefs[row.key])} disabled={!prefs.enabled}
                             onChange={(e) => toggle(row.key, e.target.checked)} />
                      <span aria-hidden="true" />
                      <b>{prefs[row.key] ? 'On' : 'Off'}</b>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
        </section>

        <aside className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Site-wide master switch</h3><p>Pause every member&apos;s browser notifications during exams or holidays.</p></div>
          </div>
          {!canSite ? (
            <p className="exco-muted small">Only site-settings admins can change the site-wide switch. Your personal choices are saved.</p>
          ) : siteLoading && !site ? (
            <PageLoading label="Loading switch…" />
          ) : (
            <>
              <div className="exco-feature-row">
                <label className="exco-switch">
                  <input type="checkbox" checked={masterOn} disabled={masterBusy}
                         onChange={(e) => void toggleMaster(e.target.checked)} />
                  <span aria-hidden="true" />
                  <b>{masterOn ? 'Notifications active' : 'Notifications paused'}</b>
                </label>
                <small>{masterOn
                  ? 'Members with browser permission receive the categories they enabled.'
                  : 'Nothing fires while paused; members’ choices are kept and resume when switched back on.'}</small>
              </div>
              <div className="exco-panel-head tight"><h4>Inbox notifications</h4></div>
              <p className="exco-muted small">
                Task assignments, messages, memo decisions and certificate updates appear in{' '}
                <Link to="/notifications" className="exco-inline-link">Notifications</Link> inside the Exco shell,
                with unread badges on the sidebar and topbar.
              </p>
            </>
          )}
        </aside>
      </div>
    </>
  )
}

/* -------------------------------------------------------------------- data */

function DataTab({ canData }: { canData: boolean }) {
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function download(kind: 'export' | 'template') {
    setBusy(kind)
    setNotice('')
    setError('')
    try {
      if (kind === 'export') {
        await apiDownloadFile('/tasks/export', 'namets-tasks.csv')
        setNotice('Tasks CSV exported with the current desk filters.')
      } else {
        await apiDownloadFile('/tasks/import/template', 'namets-tasks-import-template.csv')
        setNotice('Import template downloaded. Fill it in, then use Import inside the Work Desk.')
      }
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}
      <div className="exco-settings-grid">
        <section className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Work Desk import &amp; export</h3><p>Tasks, assignments, progress and proofs travel via CSV with a preview before anything is inserted.</p></div>
          </div>
          <div className="exco-download-grid">
            <button type="button" className="exco-download-card" disabled={!canData || busy === 'export'} onClick={() => void download('export')}>
              <span className="exco-tool-icon"><i className="fas fa-file-csv" aria-hidden="true" /></span>
              <span><strong>{busy === 'export' ? 'Exporting…' : 'Export tasks CSV'}</strong><small>Every visible task with assignee, deadline, priority, category, status, progress and overdue flag.</small></span>
              <i className="fas fa-download" aria-hidden="true" />
            </button>
            <button type="button" className="exco-download-card" disabled={!canData || busy === 'template'} onClick={() => void download('template')}>
              <span className="exco-tool-icon"><i className="fas fa-plus-circle" aria-hidden="true" /></span>
              <span><strong>{busy === 'template' ? 'Downloading…' : 'Download import template'}</strong><small>Starter CSV with the exact columns the importer expects (assigned_to_email OR assigned_office).</small></span>
              <i className="fas fa-download" aria-hidden="true" />
            </button>
            <Link to="/tasks?import=1" className="exco-download-card">
              <span className="exco-tool-icon"><i className="fas fa-upload" aria-hidden="true" /></span>
              <span><strong>Import tasks</strong><small>Upload a CSV in the Work Desk, review valid/invalid rows, then confirm merge or skip duplicates.</small></span>
              <i className="fas fa-arrow-right" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <aside className="exco-panel">
          <div className="exco-panel-head">
            <div><h3>Workspace datasets</h3><p>Full archive export, safe import and the audit trail.</p></div>
          </div>
          <div className="exco-link-grid">
            <a href="/dashboard/datahub/" target="_blank" rel="noreferrer">Open Data Hub <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <Link to="/tasks">Work Desk <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
            <Link to="/notifications">Notifications inbox <i className="fas fa-arrow-right" aria-hidden="true" /></Link>
            <a href="/admin/" target="_blank" rel="noreferrer">Django admin <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
            <a href="/dashboard/activity/" target="_blank" rel="noreferrer">Activity &amp; audit log <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /></a>
          </div>
          <p className="exco-muted small" style={{ marginTop: 12 }}>
            Backups and imports are audited. Task proofs and memo attachments stay private behind signed-in downloads.
          </p>
        </aside>
      </div>
    </>
  )
}
