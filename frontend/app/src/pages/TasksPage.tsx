import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../lib/auth'
import { apiDownloadFile, apiErrorMessage } from '../lib/api'
import { invalidateCache, useCachedData, userCacheKey } from '../lib/cache'
import { formatDate, formatDateTime } from '../lib/files'
import {
  TaskFilter, TaskImportPreview, TaskItem, TaskListPayload, TaskMeta, TaskOption,
  TaskUserBrief, apiDeleteTask, apiSaveTask, apiTaskImportConfirm,
  apiTaskImportPreview, apiTaskMeta, apiTaskPeople, apiTaskProofDownload, apiTaskStatus,
  apiTasks, apiUploadTaskProof,
} from '../lib/exco'

type FormMode = 'person' | 'office'

interface TaskDraft {
  id?: number
  title: string
  description: string
  priority: string
  category: string
  status: string
  deadline: string
  progress: number
  mode: FormMode
  assignedToId: number | null
  assignedToName: string
  assignedOfficeId: number | null
}

const EMPTY_FILTERS: TaskFilter = {
  status: '', priority: '', category: '', scope: '', assignee: '', office: '',
  q: '', sort: '',
}

function toLocalInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromLocalInput(value: string): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString()
}

function emptyDraft(): TaskDraft {
  return {
    title: '', description: '', priority: 'medium', category: 'general',
    status: 'pending', deadline: '', progress: 0, mode: 'person',
    assignedToId: null, assignedToName: '', assignedOfficeId: null,
  }
}

function draftFromTask(task: TaskItem): TaskDraft {
  return {
    id: task.id,
    title: task.title,
    description: task.description || '',
    priority: task.priority,
    category: task.category,
    status: task.status,
    deadline: toLocalInput(task.deadline),
    progress: task.progress,
    mode: task.assigned_office ? 'office' : 'person',
    assignedToId: task.assigned_to?.id ?? null,
    assignedToName: task.assigned_to?.name ?? '',
    assignedOfficeId: task.assigned_office?.id ?? null,
  }
}

function buildQuery(filters: TaskFilter): string {
  const p = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 0) {
      p.set(key, String(value))
    }
  })
  return p.toString()
}

const STATUS_TONE: Record<string, string> = {
  pending: 'neutral', in_progress: 'amber', completed: 'green', cancelled: 'red',
}

function statusLabel(options: TaskOption[], value: string): string {
  return options.find((o) => o.value === value)?.label || value
}

export default function TasksPage() {
  const { user } = useAuth()
  const email = user?.email || null
  const [params, setParams] = useSearchParams()

  const metaKey = userCacheKey(email, 'tasks-meta')
  const { data: meta, error: metaError, loading: metaLoading, refetch: refetchMeta } =
    useCachedData<TaskMeta>(metaKey, () => apiTaskMeta())

  const [filters, setFilters] = useState<TaskFilter>(() => ({
    ...EMPTY_FILTERS,
    status: params.get('status') || '',
    priority: params.get('priority') || '',
    scope: params.get('scope') || '',
  }))
  const [searchInput, setSearchInput] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [people, setPeople] = useState<TaskUserBrief[]>([])
  const [peopleQuery, setPeopleQuery] = useState('')
  const [peopleLoading, setPeopleLoading] = useState(false)

  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const [formOpen, setFormOpen] = useState(params.get('new') === '1')
  const [draft, setDraft] = useState<TaskDraft>(emptyDraft)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [personSearch, setPersonSearch] = useState('')
  const [personResults, setPersonResults] = useState<TaskUserBrief[]>([])
  const [personSearchLoading, setPersonSearchLoading] = useState(false)

  const [detailId, setDetailId] = useState<number | null>(() => {
    const raw = Number(params.get('task') || 0)
    return raw > 0 ? raw : null
  })

  const [importOpen, setImportOpen] = useState(params.get('import') === '1')
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importPreview, setImportPreview] = useState<TaskImportPreview | null>(null)
  const [importToken, setImportToken] = useState('')
  const [importMode, setImportMode] = useState<'merge' | 'skip'>('merge')
  const [importBusy, setImportBusy] = useState(false)
  const [importError, setImportError] = useState('')
  const [importResult, setImportResult] = useState<{
    total: number; inserted: number; skipped: number; failed: number
    errors: { row: number; title: string; error: string }[]
  } | null>(null)
  const importInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(searchInput.trim()), 280)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const effectiveFilters = useMemo<TaskFilter>(() => ({
    ...filters,
    q: debouncedQ,
  }), [filters, debouncedQ])

  const query = buildQuery(effectiveFilters)
  const listKey = userCacheKey(email, `tasks:${query || 'all'}`)
  const { data: list, error: listError, loading: listLoading, refetch: refetchList } =
    useCachedData<TaskListPayload>(listKey, () => apiTasks(effectiveFilters))

  // Tasks for ?task=ID when it may not be on the current filtered page.
  const allKey = userCacheKey(email, 'tasks:__lookup')
  const { data: lookup } = useCachedData<TaskListPayload>(
    allKey,
    () => apiTasks({}),
    { freshMs: 15 * 1000 },
  )

  // People for the assignee filter when an admin can see everyone's tasks.
  const canManageAll = Boolean(meta?.can_manage_all || list?.can_manage_all)
  const canManage = Boolean(meta?.can_manage ?? list?.can_manage)

  useEffect(() => {
    if (!canManageAll) return
    let alive = true
    setPeopleLoading(true)
    apiTaskPeople('')
      .then((payload) => { if (alive) setPeople(payload.results) })
      .catch(() => { /* filter is optional */ })
      .finally(() => { if (alive) setPeopleLoading(false) })
    return () => { alive = false }
  }, [canManageAll])

  // Debounced person search inside the task form.
  useEffect(() => {
    if (!formOpen || draft.mode !== 'person') return
    let alive = true
    setPersonSearchLoading(true)
    const timer = window.setTimeout(() => {
      apiTaskPeople(personSearch.trim())
        .then((payload) => { if (alive) setPersonResults(payload.results) })
        .catch(() => { /* keep current results */ })
        .finally(() => { if (alive) setPersonSearchLoading(false) })
    }, 240)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [formOpen, draft.mode, personSearch])

  const tasks = list?.results ?? []
  const stats = list?.stats ?? meta?.stats ?? {
    total: 0, pending: 0, in_progress: 0, completed: 0, cancelled: 0, overdue: 0, urgent: 0,
  }
  const statuses = meta?.statuses ?? []
  const priorities = meta?.priorities ?? []
  const categories = meta?.categories ?? []
  const offices = meta?.offices ?? []

  const detailTask = useMemo(() => {
    if (!detailId) return null
    return tasks.find((t) => t.id === detailId)
      ?? lookup?.results.find((t) => t.id === detailId)
      ?? null
  }, [detailId, tasks, lookup])

  const refreshAll = useCallback(() => {
    invalidateCache([
      userCacheKey(email, 'tasks:'),
      userCacheKey(email, 'tasks-meta'),
    ])
  }, [email])

  function openCreate() {
    setDraft(emptyDraft())
    setFormError('')
    setPersonSearch('')
    setPersonResults([])
    setFormOpen(true)
    const next = new URLSearchParams(params)
    next.delete('task')
    next.set('new', '1')
    setParams(next, { replace: true })
  }

  function openEdit(task: TaskItem) {
    setDraft(draftFromTask(task))
    setFormError('')
    setPersonSearch('')
    setPersonResults([])
    setFormOpen(true)
    const next = new URLSearchParams(params)
    next.delete('new')
    next.delete('import')
    setParams(next, { replace: true })
  }

  function closeForm() {
    setFormOpen(false)
    setFormError('')
    const next = new URLSearchParams(params)
    next.delete('new')
    setParams(next, { replace: true })
  }

  function openImport() {
    setImportOpen(true)
    setImportError('')
    setImportPreview(null)
    setImportToken('')
    setImportResult(null)
    setImportFile(null)
    const next = new URLSearchParams(params)
    next.delete('new')
    next.set('import', '1')
    setParams(next, { replace: true })
  }

  function closeImport() {
    setImportOpen(false)
    setImportError('')
    const next = new URLSearchParams(params)
    next.delete('import')
    setParams(next, { replace: true })
  }

  function openTask(id: number) {
    setDetailId(id)
    const next = new URLSearchParams(params)
    next.set('task', String(id))
    setParams(next, { replace: true })
  }

  function closeTask() {
    setDetailId(null)
    const next = new URLSearchParams(params)
    next.delete('task')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    const next = new URLSearchParams(params)
    if (filters.status) next.set('status', filters.status); else next.delete('status')
    if (filters.priority) next.set('priority', filters.priority); else next.delete('priority')
    if (filters.scope) next.set('scope', filters.scope); else next.delete('scope')
    if (next.toString() !== params.toString()) setParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.status, filters.priority, filters.scope])

  // Honour ?task=ID arriving after navigation (e.g. notification click).
  useEffect(() => {
    const raw = Number(params.get('task') || 0)
    if (raw > 0) setDetailId(raw)
  }, [params])

  function setFilter<K extends keyof TaskFilter>(key: K, value: TaskFilter[K]) {
    setFilters((cur) => ({ ...cur, [key]: value }))
  }

  function clearFilters() {
    setFilters({ ...EMPTY_FILTERS })
    setSearchInput('')
    setDebouncedQ('')
  }

  const activeFilterCount = [
    effectiveFilters.status, effectiveFilters.priority, effectiveFilters.category,
    effectiveFilters.scope, effectiveFilters.assignee, effectiveFilters.office,
    effectiveFilters.q, effectiveFilters.sort,
  ].filter(Boolean).length

  async function runStatus(task: TaskItem, body: { status?: string; progress?: number; note?: string }) {
    setBusyId(task.id)
    setActionError('')
    setNotice('')
    try {
      const res = await apiTaskStatus(task.id, body)
      setNotice(`“${res.task.title}” is now ${res.task.status_label.toLowerCase()}.`)
      refreshAll()
    } catch (e) {
      setActionError(apiErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  async function saveDraft(e: FormEvent) {
    e.preventDefault()
    if (!draft.title.trim()) {
      setFormError('Give the task a title.')
      return
    }
    if (draft.mode === 'person' && !draft.assignedToId) {
      setFormError('Choose a person to assign this task to.')
      return
    }
    if (draft.mode === 'office' && !draft.assignedOfficeId) {
      setFormError('Choose an office to assign this task to.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const payload: Record<string, unknown> = {
        title: draft.title.trim(),
        description: draft.description.trim(),
        priority: draft.priority,
        category: draft.category,
        status: draft.status,
        deadline: fromLocalInput(draft.deadline),
        progress: draft.status === 'completed' ? 100 : Math.max(0, Math.min(100, Number(draft.progress) || 0)),
        assigned_to: draft.mode === 'person' ? draft.assignedToId : '',
        assigned_office: draft.mode === 'office' ? draft.assignedOfficeId : '',
      }
      if (draft.id) payload.id = draft.id
      const res = await apiSaveTask(payload)
      setNotice(res.created ? `Task “${res.task.title}” created and assigned.` : `Task “${res.task.title}” saved.`)
      setFormOpen(false)
      const next = new URLSearchParams(params)
      next.delete('new')
      next.delete('task')
      setParams(next, { replace: true })
      setDetailId(null)
      refreshAll()
    } catch (err) {
      setFormError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteTask(task: TaskItem) {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return
    setBusyId(task.id)
    setActionError('')
    setNotice('')
    try {
      await apiDeleteTask(task.id)
      setNotice(`Task “${task.title}” deleted.`)
      if (detailId === task.id) closeTask()
      refreshAll()
    } catch (e) {
      setActionError(apiErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  async function uploadProof(task: TaskItem, file: File | null) {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      setActionError('Proof files must be 10 MB or smaller.')
      return
    }
    setBusyId(task.id)
    setActionError('')
    setNotice('')
    try {
      const form = new FormData()
      form.append('proof', file)
      await apiUploadTaskProof(task.id, form)
      setNotice(`Proof attached to “${task.title}”.`)
      refreshAll()
    } catch (e) {
      setActionError(apiErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  async function downloadProof(task: TaskItem) {
    setActionError('')
    try {
      await apiTaskProofDownload(task.id, task.title)
    } catch (e) {
      setActionError(apiErrorMessage(e))
    }
  }

  async function exportCsv() {
    setActionError('')
    try {
      const qs = buildQuery(effectiveFilters)
      const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
      await apiDownloadFile(`/tasks/export${qs ? `?${qs}` : ''}`, `namets-tasks-${stamp}.csv`)
    } catch (e) {
      setActionError(apiErrorMessage(e))
    }
  }

  async function downloadTemplate() {
    setActionError('')
    try {
      await apiDownloadFile('/tasks/import/template', 'namets-tasks-import-template.csv')
    } catch (e) {
      setActionError(apiErrorMessage(e))
    }
  }

  async function handleImportFile(file: File | null) {
    if (!file) return
    setImportFile(file)
    setImportBusy(true)
    setImportError('')
    setImportPreview(null)
    setImportResult(null)
    try {
      const res = await apiTaskImportPreview(file)
      setImportPreview(res.preview)
      setImportToken(res.token)
    } catch (e) {
      setImportError(apiErrorMessage(e))
    } finally {
      setImportBusy(false)
    }
  }

  async function confirmImport() {
    if (!importToken) return
    setImportBusy(true)
    setImportError('')
    try {
      const res = await apiTaskImportConfirm(importToken, importMode)
      setImportResult(res.result)
      setImportPreview(null)
      setImportToken('')
      if (res.result.inserted) {
        setNotice(`${res.result.inserted} of ${res.result.total} task${res.result.total === 1 ? '' : 's'} imported.`)
      }
      refreshAll()
    } catch (e) {
      setImportError(apiErrorMessage(e))
    } finally {
      setImportBusy(false)
    }
  }

  if (metaLoading && !meta && listLoading && !list) {
    return (
      <DashboardShell title="Work Desk">
        <PageLoading label="Opening the Work Desk…" />
      </DashboardShell>
    )
  }

  return (
    <DashboardShell title="Work Desk">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Operations · Work Desk</span>
          <h1>Tasks &amp; assignments</h1>
          <p>
            Assign work to people or offices, track progress and deadlines, attach completion
            proof, and move the plan forward with CSV import and export.
          </p>
        </div>
        <div className="exco-head-actions">
          <button type="button" className="exco-btn ghost small" onClick={() => void downloadTemplate()}>
            <i className="fas fa-file-csv" aria-hidden="true" /> Template
          </button>
          <button type="button" className="exco-btn ghost small" onClick={() => void exportCsv()}>
            <i className="fas fa-download" aria-hidden="true" /> Export CSV
          </button>
          {canManage && (
            <button type="button" className="exco-btn ghost small" onClick={openImport}>
              <i className="fas fa-file-import" aria-hidden="true" /> Import CSV
            </button>
          )}
          {canManage && (
            <button type="button" className="exco-btn primary" onClick={openCreate}>
              <i className="fas fa-plus" aria-hidden="true" /> New task
            </button>
          )}
        </div>
      </div>

      {(metaError || listError) && !list && (
        <p className="exco-alert" role="alert">
          {metaError || listError}{' '}
          <button type="button" className="exco-inline-link" onClick={() => { refetchMeta(); refetchList() }}>
            Try again
          </button>
        </p>
      )}
      {actionError && <p className="exco-alert" role="alert">{actionError}</p>}
      {notice && <p className="exco-notice" role="status">{notice}</p>}

      <div className="task-stats" role="group" aria-label="Task summary">
        {(
          [
            ['total', 'All tasks', stats.total, 'neutral'],
            ['pending', 'Pending', stats.pending, 'neutral'],
            ['in_progress', 'In progress', stats.in_progress, 'amber'],
            ['completed', 'Completed', stats.completed, 'green'],
            ['overdue', 'Overdue', stats.overdue, 'red'],
            ['urgent', 'Urgent', stats.urgent, 'gold'],
          ] as const
        ).map(([key, label, value, tone]) => {
          const active = key === 'total'
            ? !effectiveFilters.status && !effectiveFilters.scope
            : (key === 'overdue' ? effectiveFilters.scope === 'overdue' : effectiveFilters.status === key)
          const onClick = () => {
            if (key === 'total') setFilters((cur) => ({ ...cur, status: '', scope: '' }))
            else if (key === 'overdue') setFilters((cur) => ({ ...cur, status: '', scope: cur.scope === 'overdue' ? '' : 'overdue' }))
            else setFilters((cur) => ({ ...cur, scope: cur.scope === 'overdue' ? '' : cur.scope, status: cur.status === key ? '' : key }))
          }
          return (
            <button key={key} type="button" className={`task-stat ${tone}${active ? ' active' : ''}`}
                    onClick={onClick} aria-pressed={active}>
              <span>{label}</span>
              <strong>{value}</strong>
            </button>
          )
        })}
      </div>

      <section className="exco-panel task-filter-panel" aria-label="Filter tasks">
        <div className="task-filter-row">
          <div className="task-search">
            <i className="fas fa-magnifying-glass" aria-hidden="true" />
            <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                   placeholder="Search title, description or assignee"
                   aria-label="Search tasks" />
            {searchInput && (
              <button type="button" className="msg-search-clear" aria-label="Clear search"
                      onClick={() => setSearchInput('')}>
                <i className="fas fa-xmark" aria-hidden="true" />
              </button>
            )}
          </div>
          <select value={filters.status || ''} aria-label="Filter by status"
                  onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select value={filters.priority || ''} aria-label="Filter by priority"
                  onChange={(e) => setFilter('priority', e.target.value)}>
            <option value="">All priorities</option>
            {priorities.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
          <select value={filters.category || ''} aria-label="Filter by category"
                  onChange={(e) => setFilter('category', e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <select value={filters.scope || ''} aria-label="Filter by scope"
                  onChange={(e) => setFilter('scope', e.target.value)}>
            <option value="">Everyone&apos;s tasks</option>
            <option value="mine">Assigned to me</option>
            <option value="created">Created by me</option>
            <option value="overdue">Overdue only</option>
          </select>
          <select value={filters.office || ''} aria-label="Filter by office"
                  onChange={(e) => setFilter('office', e.target.value)}>
            <option value="">All offices</option>
            {offices.map((o) => <option key={o.id} value={String(o.id)}>{o.name}</option>)}
          </select>
          {canManageAll && (
            <select value={filters.assignee || ''} aria-label="Filter by assignee"
                    disabled={peopleLoading}
                    onChange={(e) => setFilter('assignee', e.target.value)}>
              <option value="">{peopleLoading ? 'Loading people…' : 'All assignees'}</option>
              {people.map((person) => (
                <option key={person.id} value={String(person.id)}>{person.name || person.email}</option>
              ))}
            </select>
          )}
          <select value={filters.sort || ''} aria-label="Sort tasks"
                  onChange={(e) => setFilter('sort', e.target.value)}>
            <option value="">Priority &amp; due date</option>
            <option value="deadline">Deadline first</option>
            <option value="created">Newest first</option>
          </select>
          {activeFilterCount > 0 && (
            <button type="button" className="exco-btn ghost small" onClick={clearFilters}>
              <i className="fas fa-filter-circle-xmark" aria-hidden="true" /> Clear ({activeFilterCount})
            </button>
          )}
        </div>
      </section>

      {listLoading && !list ? (
        <PageLoading label="Loading tasks…" />
      ) : !tasks.length ? (
        <EmptyState
          icon="🗂️"
          title={activeFilterCount ? 'No tasks match these filters' : 'No tasks yet'}
          message={activeFilterCount
            ? 'Try clearing a filter or searching for something else.'
            : canManage
              ? 'Create the first task, or import a CSV to get started quickly.'
              : 'Tasks assigned to you or your office will appear here.'}
        >
          {activeFilterCount ? (
            <button type="button" className="exco-btn ghost small" onClick={clearFilters}>Clear filters</button>
          ) : canManage ? (
            <button type="button" className="exco-btn primary small" onClick={openCreate}>New task</button>
          ) : null}
        </EmptyState>
      ) : (
        <div className="task-list" aria-busy={listLoading}>
          {tasks.map((task) => {
            const tone = STATUS_TONE[task.status] || 'neutral'
            const priorityColor = task.priority_color || '#6e6e73'
            return (
              <article key={task.id}
                       className={`task-card${task.is_overdue ? ' overdue' : ''}${task.status === 'completed' ? ' done' : ''}${detailId === task.id ? ' selected' : ''}`}>
                <div className="task-card-stripe" style={{ background: priorityColor }} aria-hidden="true" />
                <div className="task-card-main">
                  <div className="task-card-top">
                    <button type="button" className="task-title-btn" onClick={() => openTask(task.id)}>
                      {task.title}
                    </button>
                    <span className="task-badge priority" style={{ ['--pcolor' as string]: priorityColor }}>
                      <i className="fas fa-flag" aria-hidden="true" /> {task.priority_label}
                    </span>
                    <span className={`task-badge status ${tone}`}>{task.status_label}</span>
                    {task.is_overdue && (
                      <span className="task-badge overdue"><i className="fas fa-clock" aria-hidden="true" /> Overdue</span>
                    )}
                  </div>
                  {task.description && <p className="task-desc">{task.description}</p>}
                  <div className="task-meta">
                    <span><i className="fas fa-user" aria-hidden="true" /> {task.assignee_label}</span>
                    <span><i className="fas fa-tag" aria-hidden="true" /> {task.category_label}</span>
                    {task.deadline && (
                      <span className={task.is_overdue ? 'due-overdue' : ''}>
                        <i className="far fa-calendar" aria-hidden="true" /> Due {formatDate(task.deadline)}
                      </span>
                    )}
                    {task.assigned_by && (
                      <span className="muted"><i className="fas fa-user-pen" aria-hidden="true" /> by {task.assigned_by.name || task.assigned_by.email}</span>
                    )}
                    {task.completed_at && (
                      <span className="muted"><i className="fas fa-circle-check" aria-hidden="true" /> Completed {formatDateTime(task.completed_at)}</span>
                    )}
                  </div>
                  <div className="task-progress-row">
                    <div className="task-progress" role="progressbar" aria-valuenow={task.progress}
                         aria-valuemin={0} aria-valuemax={100} aria-label={`${task.title} progress`}>
                      <span style={{ width: `${task.progress}%` }} />
                    </div>
                    <small>{task.progress}%</small>
                  </div>
                </div>

                <div className="task-card-side">
                  <div className="task-actions">
                    {task.can_complete && task.status === 'pending' && (
                      <button type="button" className="exco-btn ghost small" disabled={busyId === task.id}
                              onClick={() => void runStatus(task, { status: 'in_progress' })}>
                        <i className="fas fa-play" aria-hidden="true" /> Start
                      </button>
                    )}
                    {task.can_complete && task.status !== 'completed' && task.status !== 'cancelled' && (
                      <button type="button" className="exco-btn primary small" disabled={busyId === task.id}
                              onClick={() => void runStatus(task, { status: 'completed' })}>
                        <i className="fas fa-check" aria-hidden="true" /> Complete
                      </button>
                    )}
                    {task.can_complete && (task.status === 'pending' || task.status === 'in_progress') && (
                      <button type="button" className="exco-btn ghost small" disabled={busyId === task.id}
                              onClick={() => void runStatus(task, { status: 'cancelled' })}>
                        Cancel
                      </button>
                    )}
                    {task.status === 'completed' && task.can_complete && (
                      <button type="button" className="exco-btn ghost small" disabled={busyId === task.id}
                              onClick={() => void runStatus(task, { status: 'in_progress', progress: 80 })}>
                        Reopen
                      </button>
                    )}
                    {task.can_edit && (
                      <button type="button" className="exco-icon-btn" title="Edit task" aria-label={`Edit ${task.title}`}
                              onClick={() => openEdit(task)}>
                        <i className="fas fa-pen" aria-hidden="true" />
                      </button>
                    )}
                    {task.can_delete && (
                      <button type="button" className="exco-icon-btn danger" title="Delete task"
                              aria-label={`Delete ${task.title}`} disabled={busyId === task.id}
                              onClick={() => void deleteTask(task)}>
                        <i className="fas fa-trash" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {task.has_proof ? (
                    <button type="button" className="task-proof-chip" onClick={() => void downloadProof(task)}>
                      <i className="fas fa-paperclip" aria-hidden="true" />
                      Proof attached
                      <i className="fas fa-download" aria-hidden="true" />
                    </button>
                  ) : task.can_complete || task.can_edit ? (
                    <label className="task-proof-upload">
                      <i className="fas fa-upload" aria-hidden="true" /> Attach proof
                      <input type="file" hidden onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        void uploadProof(task, e.target.files?.[0] ?? null)
                        e.target.value = ''
                      }} />
                    </label>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {detailTask && !formOpen && (
        <div className="exco-modal-backdrop" role="presentation" onClick={closeTask}>
          <div className="exco-modal" role="dialog" aria-modal="true" aria-label={detailTask.title}
               onClick={(e) => e.stopPropagation()}>
            <div className="exco-modal-head">
              <div className="exco-modal-title">
                <h3>{detailTask.title}</h3>
                <small>{detailTask.assignee_label} · {detailTask.category_label} · {detailTask.priority_label} priority</small>
              </div>
              <div className="exco-modal-actions">
                <button type="button" className="exco-icon-btn" aria-label="Close" onClick={closeTask}>
                  <i className="fas fa-xmark" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="exco-modal-body task-detail">
              {detailTask.description ? (
                <p className="task-detail-desc">{detailTask.description}</p>
              ) : (
                <p className="exco-muted">No description was added for this task.</p>
              )}
              <div className="exco-chip-row">
                <span className={`task-badge status ${STATUS_TONE[detailTask.status] || 'neutral'}`}>{detailTask.status_label}</span>
                <span className="exco-chip accent">{detailTask.progress}% complete</span>
                {detailTask.deadline && <span className="exco-chip">Due {formatDateTime(detailTask.deadline)}</span>}
                {detailTask.is_overdue && <span className="task-badge overdue">Overdue</span>}
              </div>
              <div className="task-progress-row">
                <div className="task-progress" role="progressbar" aria-valuenow={detailTask.progress}
                     aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${detailTask.progress}%` }} />
                </div>
                <small>{detailTask.progress}%</small>
              </div>
              <dl className="task-detail-grid">
                <div><dt>Assignee</dt><dd>{detailTask.assignee_label}</dd></div>
                <div><dt>Assigned by</dt><dd>{detailTask.assigned_by?.name || detailTask.assigned_by?.email || '—'}</dd></div>
                <div><dt>Created</dt><dd>{formatDateTime(detailTask.created_at)}</dd></div>
                <div><dt>Completed</dt><dd>{detailTask.completed_at ? `${formatDateTime(detailTask.completed_at)}${detailTask.completed_by ? ` · ${detailTask.completed_by.name || detailTask.completed_by.email}` : ''}` : '—'}</dd></div>
              </dl>
              <div className="task-detail-actions">
                {detailTask.can_edit && (
                  <button type="button" className="exco-btn primary small" onClick={() => { closeTask(); openEdit(detailTask) }}>
                    <i className="fas fa-pen" aria-hidden="true" /> Edit task
                  </button>
                )}
                {detailTask.has_proof && (
                  <button type="button" className="exco-btn ghost small" onClick={() => void downloadProof(detailTask)}>
                    <i className="fas fa-download" aria-hidden="true" /> Download proof
                  </button>
                )}
                {detailTask.can_delete && (
                  <button type="button" className="exco-btn ghost small danger" onClick={() => void deleteTask(detailTask)}>
                    <i className="fas fa-trash" aria-hidden="true" /> Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {formOpen && (
        <div className="exco-modal-backdrop" role="presentation" onClick={closeForm}>
          <div className="exco-modal wide" role="dialog" aria-modal="true"
               aria-label={draft.id ? 'Edit task' : 'New task'} onClick={(e) => e.stopPropagation()}>
            <div className="exco-modal-head">
              <div className="exco-modal-title">
                <h3>{draft.id ? 'Edit task' : 'New task'}</h3>
                <small>Assign to a person or an office, set priority, deadline and progress.</small>
              </div>
              <div className="exco-modal-actions">
                <button type="button" className="exco-icon-btn" aria-label="Close" onClick={closeForm}>
                  <i className="fas fa-xmark" aria-hidden="true" />
                </button>
              </div>
            </div>
            <form className="exco-modal-body" onSubmit={saveDraft}>
              {formError && <p className="exco-alert" role="alert">{formError}</p>}
              <div className="exco-form-grid">
                <label className="span-2">
                  Title
                  <input value={draft.title} maxLength={200} required autoFocus
                         placeholder="e.g. Prepare Shura briefing"
                         onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                </label>
                <label className="span-2">
                  Description
                  <textarea value={draft.description} rows={3}
                            placeholder="Context, links and what “done” looks like"
                            onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                </label>
              </div>

              <fieldset className="task-assign-field">
                <legend>Assign to</legend>
                <div className="exco-tabs">
                  <button type="button" className={`exco-tab${draft.mode === 'person' ? ' active' : ''}`}
                          onClick={() => setDraft({ ...draft, mode: 'person' })}>
                    <i className="fas fa-user" aria-hidden="true" /> A person
                  </button>
                  <button type="button" className={`exco-tab${draft.mode === 'office' ? ' active' : ''}`}
                          onClick={() => setDraft({ ...draft, mode: 'office' })}>
                    <i className="fas fa-building-columns" aria-hidden="true" /> An office
                  </button>
                </div>

                {draft.mode === 'person' ? (
                  <div className="task-person-picker">
                    {draft.assignedToId && (
                      <div className="exco-chip accent task-picked-person">
                        {draft.assignedToName || `Member #${draft.assignedToId}`}
                        <button type="button" aria-label="Clear assignee"
                                onClick={() => setDraft({ ...draft, assignedToId: null, assignedToName: '' })}>
                          <i className="fas fa-xmark" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                    <div className="task-search">
                      <i className="fas fa-magnifying-glass" aria-hidden="true" />
                      <input value={personSearch} onChange={(e) => setPersonSearch(e.target.value)}
                             placeholder="Search members by name, email or matric number"
                             aria-label="Search members" />
                      {personSearchLoading && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
                    </div>
                    <select
                      aria-label="Choose assignee"
                      value={draft.assignedToId ? String(draft.assignedToId) : ''}
                      onChange={(e) => {
                        const id = e.target.value ? Number(e.target.value) : null
                        const found = personResults.find((p) => p.id === id)
                        setDraft({
                          ...draft,
                          assignedToId: id,
                          assignedToName: found ? (found.name || found.email) : draft.assignedToName,
                        })
                      }}
                    >
                      <option value="">{personSearchLoading ? 'Searching…' : 'Choose a member…'}</option>
                      {draft.assignedToId && !personResults.some((p) => p.id === draft.assignedToId) && (
                        <option value={String(draft.assignedToId)}>{draft.assignedToName || `Member #${draft.assignedToId}`}</option>
                      )}
                      {personResults.map((person) => (
                        <option key={person.id} value={String(person.id)}>
                          {person.name || person.email}{person.offices.length ? ` — ${person.offices.join(', ')}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <select aria-label="Choose office" value={draft.assignedOfficeId ? String(draft.assignedOfficeId) : ''}
                          onChange={(e) => setDraft({
                            ...draft,
                            assignedOfficeId: e.target.value ? Number(e.target.value) : null,
                          })}>
                    <option value="">Choose an office…</option>
                    {offices.map((office) => (
                      <option key={office.id} value={String(office.id)}>
                        {office.name}{office.rank ? ` · Rank ${office.rank}` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </fieldset>

              <div className="exco-form-grid four task-form-grid">
                <label>
                  Priority
                  <select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value })}>
                    {priorities.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </label>
                <label>
                  Category
                  <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                    {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </label>
                <label>
                  Status
                  <select value={draft.status} onChange={(e) => setDraft({
                    ...draft,
                    status: e.target.value,
                    progress: e.target.value === 'completed' ? 100 : draft.progress,
                  })}>
                    {statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </label>
                <label>
                  Deadline
                  <input type="datetime-local" value={draft.deadline}
                         onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} />
                </label>
                <label className="span-2">
                  Progress — {draft.progress}%
                  <input type="range" min={0} max={100} step={5} value={draft.progress}
                         disabled={draft.status === 'completed'}
                         onChange={(e) => setDraft({ ...draft, progress: Number(e.target.value) })} />
                </label>
              </div>

              <div className="exco-modal-actions task-form-actions">
                <button type="button" className="exco-btn ghost" onClick={closeForm}>Cancel</button>
                <button type="submit" className="exco-btn primary" disabled={saving}>
                  <i className="fas fa-floppy-disk" aria-hidden="true" /> {saving ? 'Saving…' : draft.id ? 'Save changes' : 'Create task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {importOpen && (
        <div className="exco-modal-backdrop" role="presentation" onClick={closeImport}>
          <div className="exco-modal wide" role="dialog" aria-modal="true" aria-label="Import tasks from CSV"
               onClick={(e) => e.stopPropagation()}>
            <div className="exco-modal-head">
              <div className="exco-modal-title">
                <h3>Import tasks from CSV</h3>
                <small>Preview every row before committing. Columns: title, description, assigned_to_email, assigned_office, deadline, priority, category, status, progress.</small>
              </div>
              <div className="exco-modal-actions">
                <button type="button" className="exco-icon-btn" aria-label="Close" onClick={closeImport}>
                  <i className="fas fa-xmark" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="exco-modal-body task-import">
              {importError && <p className="exco-alert" role="alert">{importError}</p>}

              <div className="task-import-step">
                <button type="button" className="exco-btn ghost small" onClick={() => void downloadTemplate()}>
                  <i className="fas fa-file-csv" aria-hidden="true" /> Download template CSV
                </button>
                <label className="exco-btn ghost task-file-btn">
                  <i className="fas fa-upload" aria-hidden="true" /> {importFile ? 'Choose another file' : 'Choose CSV file'}
                  <input ref={importInputRef} type="file" accept=".csv,text/csv" hidden
                         onChange={(e) => void handleImportFile(e.target.files?.[0] ?? null)} />
                </label>
                {importFile && <span className="exco-muted small">{importFile.name}</span>}
                {importBusy && <span className="exco-muted small"><i className="fas fa-spinner fa-spin" /> Working…</span>}
              </div>

              {importPreview && (
                <>
                  <div className="task-import-summary">
                    <span className="exco-chip">{importPreview.rows_total} rows</span>
                    <span className="exco-chip accent">{importPreview.valid} valid</span>
                    {importPreview.invalid > 0 && (
                      <span className="exco-chip task-chip-danger">{importPreview.invalid} invalid</span>
                    )}
                  </div>

                  {importPreview.errors.length > 0 && (
                    <div className="task-import-errors">
                      <strong>Rows that need attention</strong>
                      <ul>
                        {importPreview.errors.map((err, index) => (
                          <li key={`${err.row}-${index}`}>
                            Row {err.row}{err.title ? ` · ${err.title}` : ''}: {err.errors.join('; ')}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="exco-table-wrap task-import-table">
                    <table className="exco-table">
                      <thead>
                        <tr>
                          <th>Row</th><th>Title</th><th>Assignee</th><th>Deadline</th>
                          <th>Priority</th><th>Status</th><th>Progress</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.rows.map((row) => (
                          <tr key={row.row}>
                            <td className="num">{row.row}</td>
                            <td><strong>{row.title || '—'}</strong>{row.description && <small>{row.description}</small>}</td>
                            <td>{row.assigned_to_name || row.assigned_office_name || '—'}</td>
                            <td>{row.deadline ? formatDate(row.deadline) : '—'}</td>
                            <td>{row.priority}</td>
                            <td>{row.status}</td>
                            <td className="num">{row.progress}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {importPreview.valid > 0 && (
                    <div className="task-import-commit">
                      <label>
                        Duplicate handling
                        <select value={importMode} onChange={(e) => setImportMode(e.target.value as 'merge' | 'skip')}>
                          <option value="merge">Merge — update existing tasks with the same title &amp; assignee</option>
                          <option value="skip">Skip — leave existing tasks untouched</option>
                        </select>
                      </label>
                      <button type="button" className="exco-btn primary" disabled={importBusy}
                              onClick={() => void confirmImport()}>
                        <i className="fas fa-file-import" aria-hidden="true" />
                        {importBusy ? 'Importing…' : `Import ${importPreview.valid} valid row${importPreview.valid === 1 ? '' : 's'}`}
                      </button>
                    </div>
                  )}
                </>
              )}

              {importResult && (
                <div className="task-import-result">
                  <strong>Import complete</strong>
                  <div className="task-import-summary">
                    <span className="exco-chip">{importResult.total} total</span>
                    <span className="exco-chip accent">{importResult.inserted} imported</span>
                    <span className="exco-chip">{importResult.skipped} skipped</span>
                    {importResult.failed > 0 && <span className="exco-chip task-chip-danger">{importResult.failed} failed</span>}
                  </div>
                  {importResult.errors.length > 0 && (
                    <ul className="task-import-errors">
                      {importResult.errors.map((err, index) => (
                        <li key={index}>Row {err.row} · {err.title}: {err.error}</li>
                      ))}
                    </ul>
                  )}
                  <button type="button" className="exco-btn ghost small" onClick={() => void downloadTemplate()}>
                    Import another file
                  </button>
                </div>
              )}

              {!importPreview && !importResult && !importBusy && (
                <p className="exco-muted">
                  Need a template? Download the sample CSV above, or export your current tasks with the Export CSV button.
                  Visit <Link to="/tasks" className="exco-inline-link" onClick={closeImport}>the Work Desk</Link> to review all tasks.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  )
}
