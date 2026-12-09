import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import {
  AdminBlock, AdminModuleDetail, AdminQuiz, AdminQuizQuestion, AdminUnit,
  IslamAdminModule, IslamAdminOverview, IslamAdminPath, IslamCertificate,
  IslamLearner, MemorizationPlanAdmin, apiAdminIslamCertificates, apiAdminIslamLearners,
  apiAdminMemorizationPlans,
  apiAdminIslamModule, apiAdminIslamOverview, apiDecideCertificate,
  apiDeleteIslamUnit, apiSaveIslamModule, apiSaveIslamPath, apiSaveIslamUnit,
} from '../lib/exco'

type Tab = 'content' | 'learners' | 'certificates'

const KIND_OPTIONS = [
  ['quran', 'Quran'], ['hadith', 'Hadith'], ['sirah', 'Sirah'],
  ['prophets', 'Prophets'], ['tauheed', 'Tauheed'], ['fiqh', 'Fiqh'],
  ['tajweed', 'Tajweed'], ['duas', 'Duas'], ['history', 'History'],
  ['learning', 'Learning'], ['kids', 'Kids'],
]
const AUDIENCE_OPTIONS = [
  ['all', 'Everyone'], ['public', 'Public'], ['student', 'Signed-in students'], ['kids', 'Kids'],
]
const UNIT_TYPES = [
  ['lesson', 'Lesson'], ['chapter', 'Chapter'], ['timeline', 'Timeline'],
  ['article', 'Article'], ['quiz', 'Quiz'], ['practice', 'Practice'],
]
const BLOCK_KINDS = [
  ['markdown', 'Rich text'], ['callout', 'Callout note'], ['ayah', 'Quran ayah'],
  ['hadith', 'Hadith'], ['dua', 'Dua'], ['timeline', 'Timeline'],
  ['sirah', 'Sirah text (heading + prose)'],
]
const BLANK_QUIZ: AdminQuiz = {
  title: '', pass_mark: 80, time_limit_minutes: 0, is_assessed: true,
  is_published: false, questions: [],
}

function newQuestion(): AdminQuizQuestion {
  return { text: '', options: ['', ''], correct_index: 0, explanation: '', difficulty: 'medium' }
}

function blankUnit(order: number): AdminUnit {
  return {
    slug: '', title: '', summary: '', body_md: '', content_type: 'lesson',
    language: 'en', order, est_minutes: 5, is_published: false,
    blocks: [], quiz: null,
  }
}

function moduleForm(m: IslamAdminModule) {
  return {
    id: m.id, slug: m.slug, title: m.title, subtitle: m.subtitle,
    kind: m.kind, description_md: m.description_md, icon: m.icon,
    accent: m.accent, audience: m.audience, requires_auth: m.requires_auth,
    enabled: m.enabled, order: m.order, est_minutes: m.est_minutes,
    version: m.version, changelog: m.changelog || '',
  }
}

/** Payload fields the public renderer understands, per block kind. */
function defaultPayload(kind: string): Record<string, unknown> {
  if (kind === 'ayah') return { surah: 1, ayah_start: 1, ayah_end: 1 }
  if (kind === 'hadith') return { collection: 'bukhari', number: 1 }
  if (kind === 'dua') return { id: 0 }
  if (kind === 'callout' || kind === 'markdown') return { text: '' }
  if (kind === 'sirah') return { subbab: '', content_summary: '' }
  return {}
}

export default function ExcoIslam() {
  const [searchParams] = useSearchParams()
  const initialTab = searchParams.get('tab')
  const [tab, setTab] = useState<Tab>(
    initialTab === 'learners' || initialTab === 'certificates' ? initialTab : 'content')
  const [overview, setOverview] = useState<IslamAdminOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => { void load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [])

  async function load() {
    try {
      const payload = await apiAdminIslamOverview()
      setOverview(payload)
      setError('')
    } catch (e) {
      setError(String(e).includes('403')
        ? 'You do not have permission to manage the Islam Center.'
        : String(e))
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <DashboardShell title="Islam Center"><PageLoading label="Opening the content studio…" /></DashboardShell>
  }
  if (!overview) {
    return (
      <DashboardShell title="Islam Center">
        <p className="exco-alert" role="alert">{error || 'The studio could not be loaded.'}</p>
      </DashboardShell>
    )
  }

  return (
    <DashboardShell title="Islam Center">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Islam Center · Content studio</span>
          <h1>Modules, lessons &amp; learners</h1>
          <p>
            Everything the public Islam Center renders: modules, lessons, source-backed
            blocks, quizzes, XP and certificates. Saving invalidates only the affected keys.
          </p>
        </div>
        <div className="exco-head-actions">
          <a className="exco-btn ghost" href="/app/islam" target="_blank" rel="noreferrer">
            <i className="fas fa-arrow-up-right-from-square" aria-hidden="true" /> Public hub
          </a>
        </div>
      </div>

      <div className="exco-stat-row">
        <article><span>Modules</span><strong>{overview.counts.modules}</strong><small>{overview.counts.units} lessons</small></article>
        <article><span>Published</span><strong>{overview.counts.published_units}</strong><small>of {overview.counts.units} lessons live</small></article>
        <article><span>Learners</span><strong>{overview.counts.learners}</strong><small>{overview.counts.enrollments} path enrolments</small></article>
        <article><span>Certificates</span><strong>{overview.counts.certificates_pending}</strong><small>waiting for review</small></article>
      </div>

      <div className="exco-tabs" role="tablist">
        {([['content', 'Content', 'fa-layer-group'],
           ['learners', 'Learners', 'fa-user-graduate'],
           ['certificates', 'Certificates', 'fa-certificate']] as const).map(([key, label, icon]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key}
                  className={`exco-tab${tab === key ? ' active' : ''}`}
                  onClick={() => setTab(key)}>
            <i className={`fas ${icon}`} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}

      {tab === 'content' && (
        <ContentTab overview={overview} reload={load}
                    onNotice={setNotice} onError={setError} />
      )}
      {tab === 'learners' && <LearnersTab />}
      {tab === 'certificates' && <CertificatesTab />}
    </DashboardShell>
  )
}

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */
function ContentTab({
  overview, reload, onNotice, onError,
}: {
  overview: IslamAdminOverview
  reload: () => Promise<void>
  onNotice: (s: string) => void
  onError: (s: string) => void
}) {
  const [openSlug, setOpenSlug] = useState('')
  const [pathForm, setPathForm] = useState<Partial<IslamAdminPath> | null>(null)
  const [busyId, setBusyId] = useState(0)

  if (openSlug) {
    const meta = openSlug === '__new__'
      ? {
          id: 0, slug: '', title: '', subtitle: '', kind: 'learning',
          description_md: '', icon: 'book', accent: 'emerald', audience: 'all',
          requires_auth: false, enabled: false, order: overview.modules.length,
          est_minutes: 0, version: '1.0', changelog: '', published_at: null,
          unit_count: 0, published_units: 0, quiz_count: 0,
        }
      : overview.modules.find((m) => m.slug === openSlug)
    if (meta) {
      return (
        <ModuleStudio
          summary={meta}
          creating={!meta.id}
          onBack={() => setOpenSlug('')}
          onSaved={async (message) => { onNotice(message); await reload() }}
          onError={onError}
        />
      )
    }
  }

  async function toggleModule(m: IslamAdminModule) {
    setBusyId(m.id)
    try {
      await apiSaveIslamModule(moduleForm(m) as unknown as Record<string, unknown> & { enabled: boolean })
      onNotice(`${m.title} is now ${m.enabled ? 'hidden' : 'live'}.`)
      await reload()
    } catch (e) {
      onError(String(e))
    } finally {
      setBusyId(0)
    }
  }

  async function savePath() {
    if (!pathForm?.slug?.trim() || !pathForm?.title?.trim()) return
    try {
      await apiSaveIslamPath(pathForm as Record<string, unknown>)
      setPathForm(null)
      onNotice('Learning path saved.')
      await reload()
    } catch (e) {
      onError(String(e))
    }
  }

  return (
    <>
      <div className="exco-section-head">
        <div>
          <h2>Modules</h2>
          <p>Publish a module to show it on the public hub. Lessons publish individually.</p>
        </div>
        <button type="button" className="exco-btn primary"
                onClick={() => setOpenSlug('__new__')}>
          <i className="fas fa-plus" aria-hidden="true" /> New module
        </button>
      </div>

      <div className="exco-module-grid">
        {overview.modules.map((m) => (
          <article key={m.id} className="exco-panel exco-module-card">
            <div className="exco-module-top">
              <span className="exco-module-icon"><i className={`fas ${iconFor(m.icon)}`} aria-hidden="true" /></span>
              <div>
                <strong>{m.title}</strong>
                <small>{m.kind} · v{m.version}</small>
              </div>
              <span className={`exco-status${m.enabled ? ' on' : ''}`}>{m.enabled ? 'Live' : 'Hidden'}</span>
            </div>
            <p>{m.subtitle || m.description_md.slice(0, 120) || 'No description yet.'}</p>
            <div className="exco-module-stats">
              <span><b>{m.unit_count}</b> lessons</span>
              <span><b>{m.published_units}</b> live</span>
              <span><b>{m.quiz_count}</b> quizzes</span>
            </div>
            <div className="exco-module-actions">
              <button type="button" className="exco-btn ghost small" onClick={() => setOpenSlug(m.slug)}>
                Open studio
              </button>
              <button type="button" className="exco-switch-inline" disabled={busyId === m.id}
                      aria-label={`${m.enabled ? 'Hide' : 'Publish'} ${m.title}`}
                      onClick={() => toggleModule(m)}>
                <span className={`exco-status${m.enabled ? ' on' : ''}`}>{m.enabled ? 'Published' : 'Draft'}</span>
              </button>
            </div>
          </article>
        ))}
        {!overview.modules.length && (
          <p className="exco-muted">No modules exist yet. Run the Islam seed or create one from the legacy admin, then return here.</p>
        )}
      </div>

      <div className="exco-section-head">
        <div>
          <h2>Learning paths</h2>
          <p>A path sequences modules from beginner to advanced and unlocks a certificate.</p>
        </div>
        <button type="button" className="exco-btn ghost"
                onClick={() => setPathForm({ level: 'beginner', audience: 'all', est_weeks: 4, order: overview.paths.length, is_published: false })}>
          <i className="fas fa-plus" aria-hidden="true" /> New path
        </button>
      </div>

      {pathForm && (
        <div className="exco-inline-form wrap">
          <label>Slug<input value={pathForm.slug || ''} placeholder="foundations"
                        onChange={(e) => setPathForm({ ...pathForm, slug: e.target.value })} /></label>
          <label>Title<input value={pathForm.title || ''} placeholder="Foundations of the deen"
                       onChange={(e) => setPathForm({ ...pathForm, title: e.target.value })} /></label>
          <label>Level
            <select value={pathForm.level || 'beginner'}
                    onChange={(e) => setPathForm({ ...pathForm, level: e.target.value })}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
          <label>Weeks<input type="number" value={pathForm.est_weeks ?? 4}
                       onChange={(e) => setPathForm({ ...pathForm, est_weeks: Number(e.target.value) })} /></label>
          <label className="check">
            <input type="checkbox" checked={Boolean(pathForm.is_published)}
                   onChange={(e) => setPathForm({ ...pathForm, is_published: e.target.checked })} />
            Published
          </label>
          <button type="button" className="exco-btn primary" onClick={savePath}>Save path</button>
          <button type="button" className="exco-btn ghost" onClick={() => setPathForm(null)}>Cancel</button>
        </div>
      )}

      <div className="exco-table-wrap">
        <table className="exco-table">
          <thead><tr><th>Path</th><th>Level</th><th>Modules</th><th>Weeks</th><th>Status</th></tr></thead>
          <tbody>
            {overview.paths.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.title}</strong><small>{p.slug}</small></td>
                <td>{p.level}</td>
                <td>{p.module_count}</td>
                <td>{p.est_weeks}</td>
                <td>
                  <button type="button" className="exco-switch-inline"
                          onClick={() => setPathForm({
                            id: p.id, slug: p.slug, title: p.title, level: p.level,
                            audience: p.audience, est_weeks: p.est_weeks,
                            order: p.order, is_published: p.is_published,
                          })}>
                    <span className={`exco-status${p.is_published ? ' on' : ''}`}>{p.is_published ? 'Published' : 'Draft'}</span>
                  </button>
                </td>
              </tr>
            ))}
            {!overview.paths.length && <tr><td colSpan={5} className="exco-muted">No learning paths yet.</td></tr>}
          </tbody>
        </table>
      </div>

      {overview.editors.length > 0 && (
        <>
          <div className="exco-section-head"><div><h2>Editors</h2><p>People with delegated access to specific modules.</p></div></div>
          <div className="exco-chip-row">
            {overview.editors.map((e) => (
              <span key={e.id} className="exco-chip">
                {e.user} · {e.role}{e.module ? ` · ${e.module}` : ' · all modules'}
              </span>
            ))}
          </div>
        </>
      )}
    </>
  )
}

function iconFor(icon: string) {
  const map: Record<string, string> = {
    book: 'fa-book-open', quran: 'fa-book-quran', hadith: 'fa-scroll',
    sirah: 'fa-route', prophets: 'fa-star', tauheed: 'fa-circle-nodes',
    fiqh: 'fa-scale-balanced', tajweed: 'fa-wave-square', duas: 'fa-hands-praying',
    history: 'fa-landmark', kids: 'fa-child', learning: 'fa-graduation-cap',
  }
  return map[icon] || 'fa-book-open'
}

/* ------------------------------------------------------------------ */
/* Module studio                                                       */
/* ------------------------------------------------------------------ */
function ModuleStudio({
  summary, creating, onBack, onSaved, onError,
}: {
  summary: IslamAdminModule
  creating: boolean
  onBack: () => void
  onSaved: (message: string) => Promise<void>
  onError: (s: string) => void
}) {
  const [detail, setDetail] = useState<AdminModuleDetail | null>(null)
  const [form, setForm] = useState(() => moduleForm(summary))
  const [unit, setUnit] = useState<AdminUnit | null>(null)
  const [busy, setBusy] = useState('')
  const [needReload, setNeedReload] = useState(0)

  useEffect(() => {
    if (creating) {
      setDetail({ module: { ...summary, description_md: summary.description_md || '' }, units: [], sources: [] })
      return
    }
    let alive = true
    setDetail(null)
    apiAdminIslamModule(summary.slug).then((payload) => {
      if (alive) setDetail(payload)
    }).catch((e) => { if (alive) onError(String(e)) })
    return () => { alive = false }
  }, [summary.slug, creating, needReload]) // eslint-disable-line react-hooks/exhaustive-deps

  async function saveModule() {
    setBusy('module')
    try {
      await apiSaveIslamModule({
        ...form, id: form.id || undefined,
        requires_auth: form.requires_auth,
        enabled: form.enabled,
      } as Record<string, unknown>)
      await onSaved(`${form.title} saved.`)
      if (creating) { onBack(); return }
      setNeedReload((n) => n + 1)
    } catch (e) {
      onError(String(e))
    } finally {
      setBusy('')
    }
  }

  async function deleteUnit(u: AdminUnit) {
    if (!u.id || !window.confirm(`Delete lesson “${u.title}”? Progress rows for this lesson are removed.`)) return
    setBusy(`delete-${u.id}`)
    try {
      await apiDeleteIslamUnit(u.id)
      await onSaved(`${u.title} deleted.`)
      setNeedReload((n) => n + 1)
    } catch (e) {
      onError(String(e))
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="exco-studio">
      <button type="button" className="exco-back" onClick={onBack}>
        <i className="fas fa-arrow-left" aria-hidden="true" /> All modules
      </button>

      <div className="exco-studio-head">
        <div>
          <span className="exco-eyebrow">{summary.kind} module</span>
          <h2>{summary.title}</h2>
          <p>{summary.unit_count} lessons · {summary.published_units} published · {summary.quiz_count} quizzes</p>
        </div>
        <div className="exco-head-actions">
          <a className="exco-btn ghost" href={`/app/islam/${summary.slug}`} target="_blank" rel="noreferrer">
            Preview ↗
          </a>
          <button type="button" className="exco-btn primary" disabled={busy === 'module'} onClick={saveModule}>
            {busy === 'module' ? 'Saving…' : 'Save module'}
          </button>
        </div>
      </div>

      <div className="exco-split wide-left">
        <section className="exco-panel">
          <div className="exco-panel-head"><h3>Module details</h3></div>
          <div className="exco-form-grid">
            <label>Title<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <label>Slug<input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></label>
            <label className="span-2">Subtitle<input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} /></label>
            <label>Kind
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                {KIND_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label>Audience
              <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                {AUDIENCE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label>Order<input type="number" value={form.order}
                        onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} /></label>
            <label>Est. minutes<input type="number" value={form.est_minutes}
                        onChange={(e) => setForm({ ...form, est_minutes: Number(e.target.value) })} /></label>
            <label>Version<input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} /></label>
            <label>Icon<input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} placeholder="book" /></label>
            <label className="span-2">Description (Markdown)
              <textarea rows={5} value={form.description_md}
                        onChange={(e) => setForm({ ...form, description_md: e.target.value })} />
            </label>
            <label className="check">
              <input type="checkbox" checked={form.enabled}
                     onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
              Published on the public hub
            </label>
            <label className="check">
              <input type="checkbox" checked={form.requires_auth}
                     onChange={(e) => setForm({ ...form, requires_auth: e.target.checked })} />
              Requires sign-in
            </label>
          </div>
        </section>

        <aside className="exco-panel exco-side-notes">
          <div className="exco-panel-head"><h3>At a glance</h3></div>
          <dl className="exco-facts">
            <div><dt>Lessons</dt><dd>{summary.unit_count}</dd></div>
            <div><dt>Live lessons</dt><dd>{summary.published_units}</dd></div>
            <div><dt>Quizzes</dt><dd>{summary.quiz_count}</dd></div>
            <div><dt>Version</dt><dd>v{summary.version}</dd></div>
            <div><dt>Published</dt><dd>{summary.published_at ? 'Yes' : 'Not yet'}</dd></div>
          </dl>
          <p className="exco-muted small">
            Lesson edits refresh <code>islam-module-{summary.slug}</code> and the
            module's public lesson cache only — the rest of the catalogue stays warm.
          </p>
        </aside>
      </div>

      <div className="exco-section-head">
        <div><h2>Lessons</h2><p>Reorder with the order field. Only published lessons appear publicly.</p></div>
        <button type="button" className="exco-btn primary"
                onClick={() => setUnit(blankUnit((detail?.units.length || 0) + 1))}>
          <i className="fas fa-plus" aria-hidden="true" /> New lesson
        </button>
      </div>

      {!detail ? <PageLoading label="Loading lessons…" /> : (
        <div className="exco-table-wrap">
          <table className="exco-table lessons">
            <thead>
              <tr><th>#</th><th>Lesson</th><th>Type</th><th>Minutes</th><th>Blocks</th><th>Quiz</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {detail.units.map((u) => (
                <tr key={u.id}>
                  <td className="num">{u.order}</td>
                  <td><strong>{u.title}</strong><small>{u.slug}</small></td>
                  <td>{u.content_type}</td>
                  <td>{u.est_minutes}</td>
                  <td>{u.blocks.length}</td>
                  <td>{u.quiz ? `${u.quiz.questions.length}q · ${u.quiz.pass_mark}%` : '—'}</td>
                  <td><span className={`exco-status${u.is_published ? ' on' : ''}`}>{u.is_published ? 'Live' : 'Draft'}</span></td>
                  <td className="actions">
                    <button type="button" className="exco-icon-btn" title="Edit lesson"
                            onClick={() => setUnit({ ...u, quiz: u.quiz ? { ...u.quiz } : null })}>
                      <i className="fas fa-pen" aria-hidden="true" />
                    </button>
                    <button type="button" className="exco-icon-btn danger" title="Delete lesson"
                            disabled={busy === `delete-${u.id}`}
                            onClick={() => deleteUnit(u)}>
                      <i className="fas fa-trash" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
              {!detail.units.length && (
                <tr><td colSpan={8} className="exco-muted">No lessons yet — create the first one.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {unit && (
        <UnitStudio
          moduleSlug={summary.slug}
          moduleId={summary.id}
          unit={unit}
          sources={detail?.sources || []}
          onClose={() => setUnit(null)}
          onSaved={async (message) => {
            setUnit(null)
            await onSaved(message)
            setNeedReload((n) => n + 1)
          }}
          onError={onError}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Lesson studio                                                       */
/* ------------------------------------------------------------------ */
function UnitStudio({
  moduleSlug, moduleId, unit: initial, onClose, onSaved, onError,
}: {
  moduleSlug: string
  moduleId: number
  unit: AdminUnit
  sources?: { id: number; citation: string }[]
  onClose: () => void
  onSaved: (message: string) => Promise<void>
  onError: (s: string) => void
}) {
  const [unit, setUnit] = useState<AdminUnit>(initial)
  const [busy, setBusy] = useState(false)
  const quiz = unit.quiz

  function set<K extends keyof AdminUnit>(key: K, value: AdminUnit[K]) {
    setUnit((u) => ({ ...u, [key]: value }))
  }

  function setQuiz(next: AdminQuiz) {
    setUnit((u) => ({ ...u, quiz: next }))
  }

  function patchBlock(index: number, patch: Partial<AdminBlock>) {
    setUnit((u) => ({
      ...u,
      blocks: u.blocks.map((b, i) => i === index ? { ...b, ...patch, payload: patch.payload ?? b.payload } : b),
    }))
  }

  function addBlock(kind = 'markdown') {
    setUnit((u) => ({
      ...u,
      blocks: [...u.blocks, {
        kind, order: u.blocks.length + 1, payload: defaultPayload(kind), source_id: null,
      }],
    }))
  }

  function removeBlock(index: number) {
    setUnit((u) => ({ ...u, blocks: u.blocks.filter((_, i) => i !== index) }))
  }

  function moveBlock(index: number, delta: number) {
    const next = [...unit.blocks]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setUnit((u) => ({ ...u, blocks: next.map((b, i) => ({ ...b, order: i + 1 })) }))
  }

  function patchQuestion(index: number, patch: Partial<AdminQuizQuestion>) {
    if (!quiz) return
    setQuiz({ ...quiz, questions: quiz.questions.map((q, i) => i === index ? { ...q, ...patch } : q) })
  }

  async function save() {
    setBusy(true)
    try {
      await apiSaveIslamUnit({
        module: moduleSlug,
        id: unit.id,
        slug: unit.slug,
        title: unit.title,
        summary: unit.summary,
        body_md: unit.body_md,
        content_type: unit.content_type,
        language: unit.language,
        order: unit.order,
        est_minutes: unit.est_minutes,
        is_published: unit.is_published,
        blocks: unit.blocks.map((b, i) => ({
          kind: b.kind, order: i + 1, payload: b.payload,
          source_id: b.source_id || null, media_id: b.media_id || null,
        })),
        quiz: quiz ? {
          title: quiz.title || unit.title,
          pass_mark: quiz.pass_mark,
          time_limit_minutes: quiz.time_limit_minutes,
          is_assessed: quiz.is_assessed,
          is_published: quiz.is_published,
          questions: quiz.questions.map((q) => ({
            text: q.text, options: q.options,
            correct_index: q.correct_index,
            explanation: q.explanation, difficulty: q.difficulty,
          })),
        } : null,
      })
      await onSaved(`${unit.title} saved.`)
    } catch (e) {
      onError(String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="exco-sheet-scrim" role="presentation" onClick={onClose}>
      <div className="exco-sheet" role="dialog" aria-modal="true"
           aria-label={unit.id ? `Edit ${unit.title}` : 'New lesson'}
           onClick={(e) => e.stopPropagation()}>
        <header className="exco-sheet-head">
          <div>
            <span className="exco-eyebrow">{unit.id ? 'Edit lesson' : 'New lesson'} · module {moduleId}</span>
            <h2>{unit.title || 'Untitled lesson'}</h2>
          </div>
          <button type="button" className="exco-icon-btn" aria-label="Close" onClick={onClose}>×</button>
        </header>

        <div className="exco-sheet-body">
          <div className="exco-form-grid">
            <label className="span-2">Title<input value={unit.title}
                       onChange={(e) => set('title', e.target.value)} placeholder="Lesson title" /></label>
            <label>Slug<input value={unit.slug}
                       onChange={(e) => set('slug', e.target.value)} placeholder="lesson-slug" /></label>
            <label>Type
              <select value={unit.content_type} onChange={(e) => set('content_type', e.target.value)}>
                {UNIT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label>Order<input type="number" value={unit.order}
                       onChange={(e) => set('order', Number(e.target.value))} /></label>
            <label>Est. minutes<input type="number" value={unit.est_minutes}
                       onChange={(e) => set('est_minutes', Number(e.target.value))} /></label>
          </div>
          <label>Summary<textarea rows={2} value={unit.summary}
                    onChange={(e) => set('summary', e.target.value)} /></label>
          <label>Body (Markdown)<textarea rows={5} value={unit.body_md}
                    onChange={(e) => set('body_md', e.target.value)}
                    placeholder="Wrap up the lesson. Blocks below render inside it." /></label>
          <label className="check">
            <input type="checkbox" checked={unit.is_published}
                   onChange={(e) => set('is_published', e.target.checked)} />
            Published — visible to learners
          </label>

          <div className="exco-subhead">
            <div><h3>Content blocks</h3><p>Rendered in order below the lesson body.</p></div>
            <div className="exco-block-add">
              {BLOCK_KINDS.map(([v, l]) => (
                <button key={v} type="button" className="exco-chip-btn" onClick={() => addBlock(v)}>+ {l}</button>
              ))}
            </div>
          </div>

          <div className="exco-block-list">
            {unit.blocks.map((block, index) => (
              <div key={index} className="exco-block">
                <div className="exco-block-head">
                  <span className="exco-block-order">{index + 1}</span>
                  <select value={block.kind}
                          onChange={(e) => patchBlock(index, { kind: e.target.value, payload: defaultPayload(e.target.value) })}>
                    {BLOCK_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <div className="exco-block-tools">
                    <button type="button" className="exco-icon-btn" aria-label="Move up" onClick={() => moveBlock(index, -1)}>↑</button>
                    <button type="button" className="exco-icon-btn" aria-label="Move down" onClick={() => moveBlock(index, 1)}>↓</button>
                    <button type="button" className="exco-icon-btn danger" aria-label="Remove block" onClick={() => removeBlock(index)}>×</button>
                  </div>
                </div>
                <BlockFields block={block} onChange={(patch) => patchBlock(index, patch)} />
              </div>
            ))}
            {!unit.blocks.length && <p className="exco-muted">No blocks yet. Add rich text or a sourced ayah.</p>}
          </div>

          <div className="exco-subhead">
            <div><h3>Lesson quiz</h3><p>Optional. A pass marks the lesson complete and awards XP.</p></div>
            <button type="button" className="exco-btn ghost small"
                    onClick={() => set('quiz', quiz ? null : { ...BLANK_QUIZ, title: unit.title })}>
              {quiz ? 'Remove quiz' : 'Add quiz'}
            </button>
          </div>

          {quiz && (
            <div className="exco-quiz">
              <div className="exco-form-grid">
                <label>Quiz title<input value={quiz.title}
                           onChange={(e) => setQuiz({ ...quiz, title: e.target.value })} /></label>
                <label>Pass mark (%)<input type="number" min={1} max={100} value={quiz.pass_mark}
                           onChange={(e) => setQuiz({ ...quiz, pass_mark: Number(e.target.value) })} /></label>
                <label>Time limit (min)<input type="number" min={0} value={quiz.time_limit_minutes}
                           onChange={(e) => setQuiz({ ...quiz, time_limit_minutes: Number(e.target.value) })} /></label>
                <label className="check">
                  <input type="checkbox" checked={quiz.is_published}
                         onChange={(e) => setQuiz({ ...quiz, is_published: e.target.checked })} />
                  Quiz published
                </label>
                <label className="check">
                  <input type="checkbox" checked={quiz.is_assessed}
                         onChange={(e) => setQuiz({ ...quiz, is_assessed: e.target.checked })} />
                  Counts as an assessment
                </label>
              </div>

              {quiz.questions.map((q, qi) => (
                <div key={qi} className="exco-question">
                  <div className="exco-block-head">
                    <span className="exco-block-order">Q{qi + 1}</span>
                    <input value={q.text} placeholder="Question"
                           onChange={(e) => patchQuestion(qi, { text: e.target.value })} />
                    <button type="button" className="exco-icon-btn danger" aria-label="Remove question"
                            onClick={() => setQuiz({ ...quiz, questions: quiz.questions.filter((_, i) => i !== qi) })}>×</button>
                  </div>
                  {q.options.map((option, oi) => (
                    <label key={oi} className="exco-option">
                      <input type="radio" name={`correct-${qi}`}
                             checked={q.correct_index === oi}
                             onChange={() => patchQuestion(qi, { correct_index: oi })} />
                      <span className="exco-option-letter">{String.fromCharCode(65 + oi)}</span>
                      <input value={option} placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                             onChange={(e) => patchQuestion(qi, {
                               options: q.options.map((o, i) => i === oi ? e.target.value : o),
                             })} />
                      {q.options.length > 2 && (
                        <button type="button" className="exco-icon-btn danger" aria-label="Remove option"
                                onClick={() => patchQuestion(qi, {
                                  options: q.options.filter((_, i) => i !== oi),
                                  correct_index: Math.min(q.correct_index, q.options.length - 2),
                                })}>×</button>
                      )}
                    </label>
                  ))}
                  <div className="exco-question-foot">
                    <input value={q.explanation} placeholder="Explanation shown after marking"
                           onChange={(e) => patchQuestion(qi, { explanation: e.target.value })} />
                    <button type="button" className="exco-btn ghost small"
                            onClick={() => patchQuestion(qi, { options: [...q.options, ''] })}>
                      + Option
                    </button>
                    <button type="button" className="exco-btn ghost small"
                            onClick={() => setQuiz({ ...quiz, questions: [...quiz.questions, newQuestion()] })}>
                      + Question
                    </button>
                  </div>
                </div>
              ))}
              {!quiz.questions.length && (
                <button type="button" className="exco-btn ghost small"
                        onClick={() => setQuiz({ ...quiz, questions: [newQuestion()] })}>
                  Add the first question
                </button>
              )}
            </div>
          )}
        </div>

        <footer className="exco-sheet-foot">
          <span className="exco-muted">
            {unit.blocks.length} block{unit.blocks.length === 1 ? '' : 's'}
            {quiz ? ` · ${quiz.questions.length} question${quiz.questions.length === 1 ? '' : 's'}` : ''}
          </span>
          <div className="exco-editor-actions">
            <button type="button" className="exco-btn ghost" onClick={onClose}>Cancel</button>
            <button type="button" className="exco-btn primary" disabled={busy || !unit.title || !unit.slug}
                    onClick={save}>
              {busy ? 'Saving…' : 'Save lesson'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

function BlockFields({
  block, onChange,
}: { block: AdminBlock; onChange: (patch: Partial<AdminBlock>) => void }) {
  const payload = block.payload || {}
  const text = String(payload.text || '')

  if (block.kind === 'markdown' || block.kind === 'callout') {
    return (
      <textarea rows={block.kind === 'callout' ? 3 : 4} value={text}
                placeholder={block.kind === 'callout' ? 'A short, highlighted note…' : 'Markdown text…'}
                onChange={(e) => onChange({ payload: { ...payload, text: e.target.value } })} />
    )
  }
  if (block.kind === 'ayah') {
    return (
      <div className="exco-form-grid four">
        <label>Surah<input type="number" min={1} max={114} value={Number(payload.surah || 1)}
                   onChange={(e) => onChange({ payload: { ...payload, surah: Number(e.target.value) } })} /></label>
        <label>From ayah<input type="number" min={1} value={Number(payload.ayah_start || 1)}
                   onChange={(e) => onChange({ payload: { ...payload, ayah_start: Number(e.target.value) } })} /></label>
        <label>To ayah<input type="number" min={1} value={Number(payload.ayah_end || 1)}
                   onChange={(e) => onChange({ payload: { ...payload, ayah_end: Number(e.target.value) } })} /></label>
      </div>
    )
  }
  if (block.kind === 'hadith') {
    return (
      <div className="exco-form-grid">
        <label>Collection slug<input value={String(payload.collection || '')}
                   onChange={(e) => onChange({ payload: { ...payload, collection: e.target.value } })} /></label>
        <label>Number in book<input type="number" min={1} value={Number(payload.number || 1)}
                   onChange={(e) => onChange({ payload: { ...payload, number: Number(e.target.value) } })} /></label>
      </div>
    )
  }
  if (block.kind === 'dua') {
    return (
      <div className="exco-form-grid">
        <label>Dua ID<input type="number" min={0} value={Number(payload.id || 0)}
                  onChange={(e) => onChange({ payload: { ...payload, id: Number(e.target.value) } })} /></label>
      </div>
    )
  }
  if (block.kind === 'sirah' || typeof payload.content_summary === 'string' || typeof payload.subbab === 'string') {
    return (
      <div className="exco-form-grid">
        <label>Section heading (subbab)<input value={String(payload.subbab || '')}
                   placeholder="e.g. Kelahiran"
                   onChange={(e) => onChange({ payload: { ...payload, subbab: e.target.value } })} /></label>
        <label>Prose (Markdown)<textarea rows={5}
                   value={String(payload.content_summary || payload.text || '')}
                   placeholder="Lesson prose…"
                   onChange={(e) => onChange({ payload: { ...payload, content_summary: e.target.value } })} /></label>
      </div>
    )
  }
  return (
    <textarea rows={3} value={text} placeholder="Timeline payload (JSON)"
              onChange={(e) => {
                try {
                  onChange({ payload: JSON.parse(e.target.value) })
                } catch {
                  onChange({ payload: { ...payload, text: e.target.value } })
                }
              }} />
  )
}

/* ------------------------------------------------------------------ */
/* Learners                                                            */
/* ------------------------------------------------------------------ */
function LearnersTab() {
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<IslamLearner[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    const timer = window.setTimeout(() => {
      apiAdminIslamLearners(query).then((payload) => {
        if (alive) { setRows(payload.results); setError('') }
      }).catch((e) => { if (alive) setError(String(e)) })
        .finally(() => { if (alive) setLoading(false) })
    }, query ? 300 : 0)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [query])

  const totals = useMemo(() => ({
    xp: rows.reduce((sum, r) => sum + r.xp, 0),
    done: rows.reduce((sum, r) => sum + r.completed, 0),
    certs: rows.reduce((sum, r) => sum + r.certificates, 0),
  }), [rows])

  return (
    <>
      <div className="exco-section-head">
        <div>
          <h2>Enrolled learners</h2>
          <p>Everyone with lesson progress, a path enrolment or a certificate.</p>
        </div>
        <div className="exco-search">
          <i className="fas fa-magnifying-glass" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)}
                 placeholder="Search name, email or matric" aria-label="Search learners" />
        </div>
      </div>

      <div className="exco-mini-stats">
        <span><b>{rows.length}</b> learners shown</span>
        <span><b>{totals.done}</b> lessons completed</span>
        <span><b>{totals.xp.toLocaleString()}</b> XP earned</span>
        <span><b>{totals.certs}</b> certificates</span>
      </div>

      {error && <p className="exco-alert" role="alert">{error}</p>}
      {loading ? <PageLoading label="Loading learners…" /> : (
        <div className="exco-table-wrap">
          <table className="exco-table">
            <thead>
              <tr><th>Learner</th><th>Matric</th><th>Started</th><th>Completed</th><th>XP</th><th>Level</th><th>Streak</th><th>Certificates</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.name}</strong><small>{r.email}</small></td>
                  <td>{r.matric_number || '—'}</td>
                  <td>{r.started}</td>
                  <td><span className="exco-meter"><i style={{ width: `${r.started ? Math.round(r.completed / r.started * 100) : 0}%` }} /></span>{r.completed}</td>
                  <td>{r.xp.toLocaleString()}</td>
                  <td>{r.level}</td>
                  <td>{r.streak ? `${r.streak} days` : '—'}</td>
                  <td>{r.certificates}{r.certificates_pending ? ` (${r.certificates_pending} pending)` : ''}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={8} className="exco-muted">No learners match that search yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <MemorizationPlans />
    </>
  )
}

function MemorizationPlans() {
  const [plans, setPlans] = useState<MemorizationPlanAdmin[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    apiAdminMemorizationPlans()
      .then((payload) => { if (alive) setPlans(payload.results) })
      .catch((e) => { if (alive) setError(String(e)) })
    return () => { alive = false }
  }, [])

  return (
    <div style={{ marginTop: 26 }}>
      <div className="exco-section-head">
        <div>
          <h2>Memorization plans</h2>
          <p>Students currently memorizing with a guided plan — reach out and help anyone who is stuck.</p>
        </div>
        <span className="exco-chip">{plans.length} active</span>
      </div>
      {error && <p className="exco-alert" role="alert">{error}</p>}
      {plans.length ? (
        <div className="exco-table-wrap">
          <table className="exco-table">
            <thead>
              <tr><th>Learner</th><th>Surah</th><th>Pace</th><th>Progress</th><th>Next ayah</th><th>Audio-checked</th><th>Reminder</th><th>Updated</th></tr>
            </thead>
            <tbody>
              {plans.map((pl) => (
                <tr key={pl.id}>
                  <td><strong>{pl.name}</strong><small>{pl.email}</small></td>
                  <td>{pl.surah_name || `Surah ${pl.surah}`}</td>
                  <td>{pl.pace} · {pl.chunk_size}/day</td>
                  <td>
                    <span className="exco-meter"><i style={{ width: `${pl.pct}%` }} /></span>
                    {pl.completed_ayahs}/{pl.total_verses} ({pl.pct}%)
                  </td>
                  <td>{pl.next_ayah ?? 'Done ✓'}</td>
                  <td>{pl.validated_ayahs ?? 0} audio-checked</td>
                  <td>{pl.remind_time || '—'}</td>
                  <td>{pl.updated_at ? pl.updated_at.slice(0, 10) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="exco-muted">No active memorization plans yet. Students create one from the Learn button in the Quran reader.</p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Certificates                                                        */
/* ------------------------------------------------------------------ */
function CertificatesTab() {
  const [status, setStatus] = useState('')
  const [rows, setRows] = useState<IslamCertificate[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    try {
      const payload = await apiAdminIslamCertificates(status)
      setRows(payload.results)
      setError('')
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [status])

  async function decide(cert: IslamCertificate, decision: 'approved' | 'rejected' | 'revoked') {
    const note = decision === 'rejected'
      ? (window.prompt('Reason for rejecting (sent to the reviewer log):') || '')
      : ''
    setBusy(cert.id)
    try {
      await apiDecideCertificate(cert.id, decision, note)
      setNotice(`${cert.number} ${decision}.`)
      await load()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(0)
    }
  }

  return (
    <>
      <div className="exco-section-head">
        <div><h2>Certificate review</h2><p>Approve, reject or revoke issued certificates.</p></div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter certificates">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>
      {notice && <p className="exco-notice" role="status">{notice}</p>}
      {error && <p className="exco-alert" role="alert">{error}</p>}
      {loading ? <PageLoading label="Loading certificates…" /> : (
        <div className="exco-table-wrap">
          <table className="exco-table">
            <thead><tr><th>Number</th><th>Learner</th><th>Award</th><th>Score</th><th>Status</th><th>Issued</th><th></th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.number}</strong><small>{c.kind}</small></td>
                  <td><strong>{c.user}</strong><small>{c.email}</small></td>
                  <td>{c.module || c.path || '—'}</td>
                  <td>{c.score ?? '—'}</td>
                  <td><span className={`exco-status ${c.status === 'approved' ? 'on' : c.status === 'pending' ? 'wait' : 'off'}`}>{c.status}</span></td>
                  <td>{c.issued_at ? new Date(c.issued_at).toLocaleDateString() : '—'}</td>
                  <td className="actions">
                    {c.status !== 'approved' && (
                      <button type="button" className="exco-btn ghost small" disabled={busy === c.id}
                              onClick={() => decide(c, 'approved')}>Approve</button>
                    )}
                    {c.status === 'pending' && (
                      <button type="button" className="exco-btn ghost small danger" disabled={busy === c.id}
                              onClick={() => decide(c, 'rejected')}>Reject</button>
                    )}
                    {c.status === 'approved' && (
                      <button type="button" className="exco-btn ghost small danger" disabled={busy === c.id}
                              onClick={() => decide(c, 'revoked')}>Revoke</button>
                    )}
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={7} className="exco-muted">No certificates with that status.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
