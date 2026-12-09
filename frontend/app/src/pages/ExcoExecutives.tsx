import { ChangeEvent, useEffect, useMemo, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import {
  AdminExecutive, AdminYear, apiAdminExecutives, apiArchiveExecutive,
  apiSaveExecutive, apiSaveExecutiveYear,
} from '../lib/exco'

const BLANK: AdminExecutive = {
  id: 0, name: '', role: '', slug: '', photo: '', year_id: 0, year: '',
  bio: '', manifesto: '', contributions: '', contribution_summary: '',
  display_order: 0, is_active: true,
}

export default function ExcoExecutives() {
  const [years, setYears] = useState<AdminYear[]>([])
  const [rows, setRows] = useState<AdminExecutive[]>([])
  const [selected, setSelected] = useState<AdminExecutive>(BLANK)
  const [year, setYear] = useState('all')
  const [query, setQuery] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [removePhoto, setRemovePhoto] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [yearForm, setYearForm] = useState<{ id?: number; year_label: string; display_order: number } | null>(null)
  const [loading, setLoading] = useState(true)

  async function load(keepId?: number) {
    try {
      const payload = await apiAdminExecutives()
      setYears(payload.years)
      setRows(payload.results)
      const target = payload.results.find((r) => r.id === (keepId ?? selected.id))
        || payload.results[0] || BLANK
      setSelected(target)
      setPhoto(null)
      setRemovePhoto(false)
      setPreview(target.photo || '')
    } catch (e) {
      setError(String(e).includes('403')
        ? 'You do not have permission to manage executives.'
        : String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [])

  useEffect(() => {
    if (!photo) return
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function choose(row: AdminExecutive) {
    setSelected(row)
    setPhoto(null)
    setRemovePhoto(false)
    setPreview(row.photo || '')
    setError('')
    setNotice('')
  }

  function newExec() {
    setSelected({ ...BLANK, year_id: years[0]?.id || 0, year: years[0]?.year_label || '' })
    setPhoto(null)
    setRemovePhoto(false)
    setPreview('')
    setNotice('')
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((r) => {
      if (year !== 'all' && String(r.year_id) !== year) return false
      if (q && !`${r.name} ${r.role} ${r.year}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [rows, year, query])

  const withManifesto = rows.filter((r) => r.manifesto.trim()).length
  const withoutPhoto = rows.filter((r) => !r.photo).length

  function set<K extends keyof AdminExecutive>(key: K, value: AdminExecutive[K]) {
    setSelected((s) => ({ ...s, [key]: value }))
  }

  async function save() {
    setBusy('save')
    setError('')
    setNotice('')
    try {
      const fd = new FormData()
      if (selected.id) fd.append('id', String(selected.id))
      fd.append('name', selected.name)
      fd.append('role', selected.role)
      fd.append('year_id', String(selected.year_id))
      fd.append('bio', selected.bio)
      fd.append('manifesto', selected.manifesto)
      fd.append('contributions', selected.contributions)
      fd.append('contribution_summary', selected.contribution_summary)
      fd.append('display_order', String(selected.display_order))
      fd.append('is_active', selected.is_active ? '1' : '0')
      if (photo) fd.append('photo', photo)
      if (removePhoto) fd.append('remove_photo', '1')
      const r = await apiSaveExecutive(fd)
      setNotice(selected.id ? 'Executive updated. The public profile refreshed.' : 'Executive created.')
      await load(r.executive.id)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  async function archive() {
    if (!selected.id || !window.confirm(`Archive ${selected.name}? Their profile will disappear from the public site.`)) return
    setBusy('archive')
    try {
      await apiArchiveExecutive(selected.id)
      setNotice('Executive archived.')
      await load()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  async function saveYear() {
    if (!yearForm?.year_label.trim()) return
    setBusy('year')
    try {
      await apiSaveExecutiveYear(yearForm)
      setYearForm(null)
      await load()
      setNotice('Executive year saved.')
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  if (loading) {
    return <DashboardShell title="Executives & Manifestos"><PageLoading label="Loading leadership records…" /></DashboardShell>
  }

  return (
    <DashboardShell title="Executives & Manifestos">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Community · Leadership</span>
          <h1>Executives &amp; manifestos</h1>
          <p>
            The public leadership pages read from this studio. Add the photo, biography,
            manifesto and contributions for each office holder — changes are live immediately.
          </p>
        </div>
        <div className="exco-head-actions">
          <button type="button" className="exco-btn ghost" onClick={() => setYearForm({ year_label: '', display_order: years.length })}>
            <i className="fas fa-calendar-plus" aria-hidden="true" /> New year
          </button>
          <button type="button" className="exco-btn primary" onClick={newExec}>
            <i className="fas fa-plus" aria-hidden="true" /> New executive
          </button>
        </div>
      </div>

      <div className="exco-stat-row">
        <article><span>Executives</span><strong>{rows.length}</strong><small>{years.length} session{years.length === 1 ? '' : 's'}</small></article>
        <article><span>Manifestos</span><strong>{withManifesto}</strong><small>{rows.length - withManifesto} still blank</small></article>
        <article><span>Missing photos</span><strong>{withoutPhoto}</strong><small>profiles look best with a portrait</small></article>
        <article className="accent"><span>Public page</span><strong>Live</strong><a href="/app/executives" target="_blank" rel="noreferrer">Open executives ↗</a></article>
      </div>

      {yearForm && (
        <div className="exco-inline-form">
          <label>Session label
            <input value={yearForm.year_label} placeholder="e.g. 2026/2027"
                   onChange={(e) => setYearForm({ ...yearForm, year_label: e.target.value })} />
          </label>
          <label>Order
            <input type="number" value={yearForm.display_order}
                   onChange={(e) => setYearForm({ ...yearForm, display_order: Number(e.target.value) })} />
          </label>
          <button type="button" className="exco-btn primary" disabled={busy === 'year'} onClick={saveYear}>Save year</button>
          <button type="button" className="exco-btn ghost" onClick={() => setYearForm(null)}>Cancel</button>
        </div>
      )}

      {error && <p className="exco-alert" role="alert">{error}</p>}
      {notice && <p className="exco-notice" role="status">{notice}</p>}

      <div className="exco-split">
        <section className="exco-panel exco-list-panel">
          <div className="exco-panel-head">
            <div className="exco-search">
              <i className="fas fa-magnifying-glass" aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)}
                     placeholder="Search by name, role or session" aria-label="Search executives" />
            </div>
            <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Filter by session">
              <option value="all">All sessions</option>
              {years.map((y) => <option key={y.id} value={y.id}>{y.year_label} ({y.count})</option>)}
            </select>
          </div>
          <div className="exco-exec-list">
            {visible.map((r) => (
              <button key={r.id} type="button"
                      className={`exco-exec-row${selected.id === r.id ? ' active' : ''}`}
                      onClick={() => choose(r)}>
                <span className="exco-exec-thumb">
                  {r.photo ? <img src={r.photo} alt="" loading="lazy" /> : <span>{r.name.charAt(0)}</span>}
                </span>
                <span className="exco-exec-copy">
                  <strong>{r.name}</strong>
                  <small>{r.role} · {r.year}</small>
                </span>
                <span className={`exco-status${r.is_active ? ' on' : ''}`}>{r.is_active ? 'Live' : 'Hidden'}</span>
                {!r.manifesto.trim() && <span className="exco-mini-flag" title="No manifesto yet">!</span>}
              </button>
            ))}
            {!visible.length && <p className="exco-muted">No executives match that filter.</p>}
          </div>
        </section>

        <section className="exco-panel exco-editor-panel">
          <div className="exco-editor-top">
            <div className="exco-photo-edit">
              <div className="exco-photo-frame">
                {preview ? <img src={preview} alt="Preview" /> : <span>{selected.name.charAt(0) || '?'}</span>}
              </div>
              <div className="exco-photo-actions">
                <label className="exco-btn ghost small">
                  <i className="fas fa-camera" aria-hidden="true" /> Replace photo
                  <input type="file" accept="image/*" hidden
                         onChange={(e: ChangeEvent<HTMLInputElement>) => {
                           setPhoto(e.target.files?.[0] || null)
                           setRemovePhoto(false)
                         }} />
                </label>
                {(preview || selected.photo) && (
                  <button type="button" className="exco-link-danger"
                          onClick={() => { setPhoto(null); setRemovePhoto(true); setPreview('') }}>
                    Remove photo
                  </button>
                )}
                <small>Portrait, landscape or square — the whole image is shown.</small>
              </div>
            </div>
            <div className="exco-editor-title">
              <span className="exco-eyebrow">{selected.id ? 'Editing profile' : 'New profile'}</span>
              <h2>{selected.name || 'Unnamed executive'}</h2>
              {selected.slug && <small className="exco-muted">/executives/{selected.slug}</small>}
            </div>
            <label className="exco-switch">
              <input type="checkbox" checked={selected.is_active}
                     onChange={(e) => set('is_active', e.target.checked)} />
              <span aria-hidden="true" />
              <b>{selected.is_active ? 'Published' : 'Hidden'}</b>
            </label>
          </div>

          <div className="exco-form-grid">
            <label className="span-2">Full name
              <input value={selected.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Aisha Bello" />
            </label>
            <label>Office / role
              <input value={selected.role} onChange={(e) => set('role', e.target.value)} placeholder="e.g. President" />
            </label>
            <label>Session
              <select value={selected.year_id || ''} onChange={(e) => set('year_id', Number(e.target.value))}>
                <option value="">Choose a session…</option>
                {years.map((y) => <option key={y.id} value={y.id}>{y.year_label}</option>)}
              </select>
            </label>
            <label>Display order
              <input type="number" value={selected.display_order}
                     onChange={(e) => set('display_order', Number(e.target.value))} />
            </label>
            <label className="span-2">Short summary (card subtitle)
              <input value={selected.contribution_summary}
                     onChange={(e) => set('contribution_summary', e.target.value)}
                     placeholder="One line that appears under the name on the list" />
            </label>
          </div>

          <div className="exco-field-stack">
            <label>Biography
              <textarea rows={4} value={selected.bio} onChange={(e) => set('bio', e.target.value)}
                        placeholder="Who they are, what they study and the office they hold." />
            </label>
            <label>Manifesto / agenda
              <textarea rows={6} value={selected.manifesto} onChange={(e) => set('manifesto', e.target.value)}
                        placeholder="Campaign promises, priorities and the plan for the session. This appears in the Manifesto section of the public profile." />
            </label>
            <label>Contributions
              <textarea rows={4} value={selected.contributions} onChange={(e) => set('contributions', e.target.value)}
                        placeholder="What they delivered during their tenure." />
            </label>
          </div>

          <div className="exco-editor-foot">
            <span>{selected.manifesto.trim() ? `${selected.manifesto.trim().split(/\s+/).length} words in the manifesto` : 'No manifesto yet — the public page shows a gentle placeholder.'}</span>
            <div className="exco-editor-actions">
              {selected.slug && <a className="exco-btn ghost" href={`/app/executives/${selected.slug}`} target="_blank" rel="noreferrer">Preview ↗</a>}
              {selected.id > 0 && (
                <button type="button" className="exco-link-danger" onClick={archive}>Archive</button>
              )}
              <button type="button" className="exco-btn primary" disabled={busy === 'save' || !selected.name || !selected.role}
                      onClick={save}>
                {busy === 'save' ? 'Saving…' : selected.id ? 'Save changes' : 'Create executive'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </DashboardShell>
  )
}
