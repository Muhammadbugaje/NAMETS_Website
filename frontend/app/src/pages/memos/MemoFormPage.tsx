import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import DashboardShell from '../../components/DashboardShell'
import MemoAttachments from '../../components/MemoAttachments'
import { apiErrorMessage } from '../../lib/api'
import { formatDateTime } from '../../lib/files'
import {
  ExternalRecipient, Memo, MemoPayload, MemoPermissionInfo, MemoPriority, MemoUserBrief,
  apiMemoAction, apiMemoCreate, apiMemoGet, apiMemoMeta, apiMemoRecipients, apiMemoUpdate,
} from '../../lib/memos'
import { MemoStatus, latestApproval, roleLabel } from './memoUi'

interface FormState {
  kind: 'internal' | 'external'
  subject: string
  body: string
  priority: MemoPriority
  visibility: 'selected' | 'all_exco'
  requires_acknowledgment: boolean
  targetIds: number[]
  externalRecipients: ExternalRecipient[]
}

function blankRecipient(): ExternalRecipient {
  return { organisation: '', name: '', email: '', address: '' }
}

function blankForm(): FormState {
  return {
    kind: 'internal',
    subject: '',
    body: '',
    priority: 'normal',
    visibility: 'selected',
    requires_acknowledgment: false,
    targetIds: [],
    externalRecipients: [],
  }
}

function formFromMemo(memo: Memo): FormState {
  return {
    kind: memo.kind === 'external' ? 'external' : 'internal',
    subject: memo.subject || '',
    body: memo.body || '',
    priority: (memo.priority === 'high' || memo.priority === 'urgent' ? memo.priority : 'normal'),
    visibility: memo.visibility === 'all_exco' ? 'all_exco' : 'selected',
    requires_acknowledgment: Boolean(memo.requires_acknowledgment),
    targetIds: (memo.target_users || []).map((u) => u.id),
    externalRecipients: (memo.external_recipients || []).length
      ? memo.external_recipients.map((r) => ({
          organisation: r.organisation || '',
          name: r.name || '',
          email: r.email || '',
          address: r.address || '',
        }))
      : (memo.kind === 'external' ? [blankRecipient()] : []),
  }
}

const PRIORITIES: { value: MemoPriority; label: string; hint: string }[] = [
  { value: 'normal', label: 'Normal', hint: 'Routine correspondence' },
  { value: 'high', label: 'High', hint: 'Needs prompt attention' },
  { value: 'urgent', label: 'Urgent', hint: 'Time-sensitive action' },
]

export default function MemoFormPage() {
  const params = useParams<{ id?: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const idParam = params.id
  const editId = idParam && /^\d+$/.test(idParam) ? Number(idParam) : 0
  const badId = Boolean(idParam) && !editId

  const [memo, setMemo] = useState<Memo | null>(null)
  const [form, setForm] = useState<FormState>(blankForm)
  const [loading, setLoading] = useState(Boolean(idParam))
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(
    () => ((location.state as { notice?: string } | null)?.notice) || '',
  )
  const [busy, setBusy] = useState<'' | 'save' | 'submit'>('')
  const [perms, setPerms] = useState<MemoPermissionInfo | null>(null)

  const [peopleQuery, setPeopleQuery] = useState('')
  const [people, setPeople] = useState<MemoUserBrief[]>([])
  const [peopleLoading, setPeopleLoading] = useState(false)
  const [known, setKnown] = useState<Record<number, MemoUserBrief>>({})

  // Sending permissions come from the routing policy in the workspace settings.
  useEffect(() => {
    let alive = true
    apiMemoMeta()
      .then((meta) => {
        if (!alive || !meta.permissions) return
        setPerms(meta.permissions)
        setForm((cur) => {
          if (cur.kind === 'external' && !meta.permissions!.can_send_external) {
            return { ...cur, kind: 'internal' as const }
          }
          if (cur.kind === 'internal' && !meta.permissions!.can_send_internal
              && meta.permissions!.can_send_external) {
            return { ...cur, kind: 'external' as const }
          }
          return cur
        })
      })
      .catch(() => { if (alive) setPerms(null) })
    return () => { alive = false }
  }, [])

  // Load memo when editing; reset for /memos/new.
  useEffect(() => {
    let alive = true
    setError('')
    setLoadError('')
    if (!editId) {
      if (!idParam) {
        setMemo(null)
        setForm(blankForm())
        setLoading(false)
      }
      return () => { alive = false }
    }
    setLoading(true)
    apiMemoGet(editId)
      .then(({ memo: loaded }) => {
        if (!alive) return
        setMemo(loaded)
        setForm(formFromMemo(loaded))
        const map: Record<number, MemoUserBrief> = {}
        for (const u of [...(loaded.target_users || []), ...(loaded.internal_recipients || [])]) {
          if (u && u.id) map[u.id] = u
        }
        if (Object.keys(map).length) setKnown((prev) => ({ ...prev, ...map }))
      })
      .catch((e) => {
        if (!alive) return
        setMemo(null)
        setLoadError(apiErrorMessage(e))
      })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [editId, idParam])

  // Recipient directory search (debounced).
  useEffect(() => {
    let alive = true
    setPeopleLoading(true)
    const timer = window.setTimeout(() => {
      apiMemoRecipients(peopleQuery.trim())
        .then((res) => {
          if (!alive) return
          setPeople(res.results)
          setKnown((prev) => {
            const next = { ...prev }
            for (const u of res.results) next[u.id] = u
            return next
          })
        })
        .catch(() => { if (alive) setPeople([]) })
        .finally(() => { if (alive) setPeopleLoading(false) })
    }, peopleQuery ? 260 : 0)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [peopleQuery])

  const update = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((cur) => ({ ...cur, [key]: value }))
  }, [])

  function toggleRecipient(id: number) {
    setForm((cur) => ({
      ...cur,
      targetIds: cur.targetIds.includes(id)
        ? cur.targetIds.filter((x) => x !== id)
        : [...cur.targetIds, id],
    }))
  }

  function addExternal() {
    setForm((cur) => (cur.externalRecipients.length >= 25
      ? cur
      : { ...cur, externalRecipients: [...cur.externalRecipients, blankRecipient()] }))
  }

  function updateExternal(index: number, key: keyof ExternalRecipient, value: string) {
    setForm((cur) => ({
      ...cur,
      externalRecipients: cur.externalRecipients.map((row, i) => (
        i === index ? { ...row, [key]: value } : row
      )),
    }))
  }

  function removeExternal(index: number) {
    setForm((cur) => ({
      ...cur,
      externalRecipients: cur.externalRecipients.filter((_, i) => i !== index),
    }))
  }

  function chooseKind(kind: 'internal' | 'external') {
    if (kind === 'external' && perms && !perms.can_send_external) {
      setError(perms.external_reason || 'Sending external memos is not permitted for your role.')
      return
    }
    if (kind === 'internal' && perms && !perms.can_send_internal) {
      setError(perms.internal_reason || 'Sending internal memos is not permitted for your role.')
      return
    }
    setError('')
    setForm((cur) => {
      if (cur.kind === kind) return cur
      return {
        ...cur,
        kind,
        externalRecipients: kind === 'external' && cur.externalRecipients.length === 0
          ? [blankRecipient()]
          : cur.externalRecipients,
      }
    })
  }

  const filledExternal = useMemo(
    () => form.externalRecipients.filter((r) => (
      r.organisation.trim() || r.name.trim() || r.email.trim() || r.address.trim()
    )),
    [form.externalRecipients],
  )

  function buildPayload(): MemoPayload {
    return {
      kind: form.kind,
      subject: form.subject.trim(),
      body: form.body.trim(),
      priority: form.priority,
      visibility: form.kind === 'internal' ? form.visibility : 'selected',
      requires_acknowledgment: form.requires_acknowledgment,
      target_user_ids: form.kind === 'internal' && form.visibility === 'selected'
        ? form.targetIds
        : [],
      external_recipients: form.kind === 'external'
        ? filledExternal.map((r) => ({
            organisation: r.organisation.trim(),
            name: r.name.trim(),
            email: r.email.trim(),
            address: r.address.trim(),
          }))
        : [],
    }
  }

  async function persist(submitAfter: boolean): Promise<Memo | null> {
    if (busy) return null
    setError('')
    setNotice('')

    if (form.kind === 'external') {
      if (filledExternal.some((r) => !r.organisation.trim())) {
        setError('Every external recipient needs an organisation or institution.')
        return null
      }
      if (submitAfter && filledExternal.length === 0) {
        setError('Add at least one external organisation before submitting for approval.')
        return null
      }
    }
    if (submitAfter && form.kind === 'internal' && form.visibility === 'selected'
        && form.targetIds.length === 0) {
      setError('Choose at least one Exco recipient before submitting for approval.')
      return null
    }
    if (submitAfter && !form.subject.trim()) {
      setError('Add a subject before submitting for approval.')
      return null
    }
    if (submitAfter && !form.body.trim()) {
      setError('Write the memo body before submitting for approval.')
      return null
    }

    setBusy(submitAfter ? 'submit' : 'save')
    try {
      const wasNew = !memo
      let working: Memo
      if (memo) {
        const res = await apiMemoUpdate(memo.id, buildPayload())
        working = res.memo
      } else {
        const res = await apiMemoCreate(buildPayload())
        working = res.memo
      }
      setMemo(working)

      if (wasNew && !submitAfter) {
        const message = 'Draft saved. Attach files if needed, then submit it for approval.'
        setNotice(message)
        navigate(`/memos/${working.id}/edit`, { replace: true, state: { notice: message } })
        return working
      }

      if (submitAfter && working.can_submit) {
        const res = await apiMemoAction(working.id, 'submit', {})
        working = res.memo
        setMemo(working)
        navigate(`/memos/${working.id}`, {
          replace: true,
          state: { notice: 'Memo submitted for approval. Required signatories have been notified.' },
        })
        return working
      }

      setNotice(submitAfter
        ? 'Changes saved.'
        : (memo ? 'Changes saved.' : 'Draft saved.'))
      return working
    } catch (e) {
      setError(apiErrorMessage(e))
      return null
    } finally {
      setBusy('')
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void persist(false)
  }

  if (badId) {
    return (
      <DashboardShell title="Memos">
        <div className="exco-alert" role="alert">
          Memo not found. <Link to="/memos" className="exco-inline-link">Back to memos</Link>
        </div>
      </DashboardShell>
    )
  }

  if (loading) {
    return (
      <DashboardShell title="Memos">
        <div className="memo-loading"><span className="memo-spinner" aria-hidden="true" /> Loading memo…</div>
      </DashboardShell>
    )
  }

  if (idParam && !memo) {
    return (
      <DashboardShell title="Memos">
        <div className="exco-alert" role="alert">
          {loadError || 'This memo could not be loaded.'}{' '}
          <Link to="/memos" className="exco-inline-link">Back to memos</Link>
        </div>
      </DashboardShell>
    )
  }

  if (memo && !memo.can_edit) {
    return (
      <DashboardShell title="Memos">
        <div className="exco-page-head memo-page-head">
          <div>
            <span className="exco-eyebrow">Memo desk · {memo.reference}</span>
            <h1>This memo can no longer be edited</h1>
            <p>Only draft or returned memos can be changed. Open the memo to review its status and approvals.</p>
          </div>
          <div className="exco-head-actions">
            <Link to="/memos" className="exco-btn ghost">Back to memos</Link>
            <Link to={`/memos/${memo.id}`} className="exco-btn primary">Open memo</Link>
          </div>
        </div>
        <div className="memo-callout">
          <div className="memo-callout-title">
            <MemoStatus memo={memo} />
            <strong>{memo.subject}</strong>
          </div>
        </div>
      </DashboardShell>
    )
  }

  const returned = memo?.status === 'returned' ? latestApproval(memo, 'returned') : undefined
  const isEdit = Boolean(memo)
  const title = isEdit
    ? (memo?.status === 'returned' ? 'Revise returned memo' : 'Edit memo draft')
    : 'New memo'

  return (
    <DashboardShell title="Memos">
      <div className="exco-page-head memo-page-head">
        <div>
          <span className="exco-eyebrow">
            Memo desk{memo ? ` · ${memo.reference}` : ' · Draft'}
          </span>
          <h1>{title}</h1>
          <p>
            {isEdit
              ? 'Update the wording or recipients, attach supporting files, then save or submit for sign-off.'
              : 'Draft an internal or external memo. Saving keeps it private to you until you submit it for sign-off.'}
          </p>
        </div>
        <div className="exco-head-actions">
          <Link to={memo ? `/memos/${memo.id}` : '/memos'} className="exco-btn ghost">
            <i className="fas fa-arrow-left" aria-hidden="true" /> {memo ? 'Back to memo' : 'Back to memos'}
          </Link>
        </div>
      </div>

      {memo?.status === 'returned' && returned && (
        <div className="memo-callout is-warn" role="status">
          <div className="memo-callout-title">
            <i className="fas fa-rotate-left" aria-hidden="true" />
            <strong>
              Returned for revision by {returned.role_title || roleLabel(returned.role)}
              {returned.approver_name ? ` (${returned.approver_name})` : ''}
              {returned.decided_at ? ` · ${formatDateTime(returned.decided_at)}` : ''}
            </strong>
          </div>
          {returned.note
            ? <blockquote className="memo-callout-quote">“{returned.note}”</blockquote>
            : <p>No note was left. Review the memo and resubmit when ready.</p>}
          <p className="memo-callout-hint">
            Saving and resubmitting starts a fresh approval round ({`revision ${(memo.revision || 0) + 1}`}).
          </p>
        </div>
      )}

      {error && (
        <div className="exco-alert" role="alert">
          {error}
          {error.toLowerCase().includes('signature') && (
            <> <Link to="/profile#exco-signature" className="exco-inline-link">Manage signature in Profile</Link></>
          )}
        </div>
      )}
      {notice && <p className="exco-notice" role="status">{notice}</p>}

      <form className="memo-form" onSubmit={onSubmit} noValidate>
        <section className="exco-panel memo-form-card">
          <div className="exco-panel-head">
            <div>
              <h3>Memo type &amp; routing</h3>
              <p>Internal memos stay within NAMETS Exco; external memos are addressed to outside organisations.</p>
            </div>
          </div>

          {perms && (!perms.can_send_internal || !perms.can_send_external) && (
            <div className="memo-policy-banner" role="status">
              <i className="fas fa-shield-halved" aria-hidden="true" />
              <div>
                <strong>Memo routing policy</strong>
                {!perms.can_send_internal && (
                  <p>Internal memos: {perms.internal_reason || 'not permitted for your role.'}</p>
                )}
                {!perms.can_send_external && (
                  <p>External memos: {perms.external_reason || 'not permitted for your role.'}</p>
                )}
              </div>
            </div>
          )}

          <div className="memo-kind-picker" role="radiogroup" aria-label="Memo type">
            <button
              type="button"
              role="radio"
              aria-checked={form.kind === 'internal'}
              disabled={Boolean(perms && !perms.can_send_internal && perms.can_send_external)}
              className={`memo-kind-option${form.kind === 'internal' ? ' active' : ''}${
                perms && !perms.can_send_internal ? ' is-locked' : ''}`}
              onClick={() => chooseKind('internal')}
            >
              <span className="memo-kind-icon"><i className="fas fa-building-columns" aria-hidden="true" /></span>
              <span>
                <strong>Internal memo</strong>
                <small>To Exco members · signed by the Secretary General (or the Wakeel when the SG is the sender)</small>
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={form.kind === 'external'}
              disabled={Boolean(perms && !perms.can_send_external && perms.can_send_internal)}
              className={`memo-kind-option${form.kind === 'external' ? ' active' : ''}${
                perms && !perms.can_send_external ? ' is-locked' : ''}`}
              onClick={() => chooseKind('external')}
            >
              <span className="memo-kind-icon"><i className="fas fa-globe" aria-hidden="true" /></span>
              <span>
                <strong>External memo</strong>
                <small>To outside organisations · requires both Wakeel and Secretary General signatures</small>
              </span>
            </button>
          </div>

          {form.kind === 'internal' ? (
            <div className="memo-routing-block">
              <span className="memo-field-label">Audience</span>
              <div className="memo-visibility-row" role="radiogroup" aria-label="Audience">
                <button
                  type="button"
                  role="radio"
                  aria-checked={form.visibility === 'selected'}
                  className={`memo-visibility-option${form.visibility === 'selected' ? ' active' : ''}`}
                  onClick={() => update('visibility', 'selected')}
                >
                  <strong>Selected Exco members</strong>
                  <small>Choose exactly who receives the memo</small>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={form.visibility === 'all_exco'}
                  className={`memo-visibility-option${form.visibility === 'all_exco' ? ' active' : ''}`}
                  onClick={() => update('visibility', 'all_exco')}
                >
                  <strong>All Exco members</strong>
                  <small>Delivered to every active Exco member</small>
                </button>
              </div>

              {form.visibility === 'selected' ? (
                <div className="memo-recipient-picker">
                  {form.targetIds.length > 0 && (
                    <div className="memo-selected-chips" aria-label="Selected recipients">
                      {form.targetIds.map((id) => {
                        const person = known[id]
                        return (
                          <span key={id} className="memo-chip">
                            {person ? person.name : `User #${id}`}
                            <button
                              type="button"
                              aria-label={`Remove ${person?.name || `user ${id}`}`}
                              onClick={() => toggleRecipient(id)}
                            >×</button>
                          </span>
                        )
                      })}
                    </div>
                  )}
                  <label className="exco-search memo-recipient-search">
                    <i className="fas fa-magnifying-glass" aria-hidden="true" />
                    <input
                      value={peopleQuery}
                      onChange={(e) => setPeopleQuery(e.target.value)}
                      placeholder="Search Exco members by name, email or office…"
                      aria-label="Search recipients"
                    />
                  </label>
                  {peopleLoading && people.length === 0 ? (
                    <p className="memo-muted">Searching members…</p>
                  ) : people.length === 0 ? (
                    <p className="memo-muted">No members match “{peopleQuery}”.</p>
                  ) : (
                    <ul className="memo-people-list">
                      {people.map((u) => {
                        const checked = form.targetIds.includes(u.id)
                        return (
                          <li key={u.id}>
                            <label className={`memo-person${checked ? ' is-selected' : ''}`}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleRecipient(u.id)}
                              />
                              <span>
                                <strong>{u.name}</strong>
                                <small>
                                  {u.email}
                                  {u.title ? ` · ${u.title}` : ''}
                                  {u.offices && u.offices.length ? ` · ${u.offices.join(', ')}` : ''}
                                </small>
                              </span>
                            </label>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  <small className="memo-field-hint">
                    {form.targetIds.length === 0
                      ? 'No recipients chosen yet.'
                      : `${form.targetIds.length} recipient${form.targetIds.length === 1 ? '' : 's'} selected.`}
                  </small>
                </div>
              ) : (
                <p className="memo-form-hint">
                  <i className="fas fa-circle-info" aria-hidden="true" /> This memo will be delivered to
                  every active Exco member when published. Individual recipients do not need to be selected.
                </p>
              )}
            </div>
          ) : (
            <div className="memo-routing-block">
              <span className="memo-field-label">External recipients</span>
              <p className="memo-form-hint">
                Organisation is required for each recipient. Include a contact name, email and postal
                address where known — they appear on the issued memo.
              </p>
              <div className="memo-ext-list">
                {form.externalRecipients.map((row, index) => (
                  <div key={index} className="memo-ext-row">
                    <span className="memo-ext-index" aria-hidden="true">{index + 1}</span>
                    <div className="exco-form-grid two memo-ext-grid">
                      <label>Organisation / institution *
                        <input
                          type="text"
                          value={row.organisation}
                          maxLength={160}
                          placeholder="e.g. Nigerian Society of Engineers"
                          onChange={(e) => updateExternal(index, 'organisation', e.target.value)}
                        />
                      </label>
                      <label>Contact name
                        <input
                          type="text"
                          value={row.name}
                          maxLength={120}
                          placeholder="e.g. Engr. A. B. Musa"
                          onChange={(e) => updateExternal(index, 'name', e.target.value)}
                        />
                      </label>
                      <label>Email address
                        <input
                          type="email"
                          value={row.email}
                          maxLength={120}
                          placeholder="name@organisation.org"
                          onChange={(e) => updateExternal(index, 'email', e.target.value)}
                        />
                      </label>
                      <label>Postal address
                        <input
                          type="text"
                          value={row.address}
                          maxLength={240}
                          placeholder="Street, city, state"
                          onChange={(e) => updateExternal(index, 'address', e.target.value)}
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      className="exco-icon-btn danger memo-ext-remove"
                      aria-label={`Remove external recipient ${index + 1}`}
                      title="Remove recipient"
                      onClick={() => removeExternal(index)}
                    >
                      <i className="fas fa-trash" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {form.externalRecipients.length === 0 && (
                  <p className="memo-muted">No external recipients added yet.</p>
                )}
                <button
                  type="button"
                  className="exco-btn ghost small"
                  disabled={form.externalRecipients.length >= 25}
                  onClick={addExternal}
                >
                  <i className="fas fa-plus" aria-hidden="true" /> Add external recipient
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="exco-panel memo-form-card">
          <div className="exco-panel-head">
            <div>
              <h3>Memo content</h3>
              <p>The subject and body appear on the memo head and in the PDF and DOCX exports.</p>
            </div>
          </div>

          <div className="memo-content-grid">
            <label className="memo-subject-field">Subject
              <input
                type="text"
                value={form.subject}
                maxLength={255}
                placeholder="e.g. Approval of Level 3 Study Hub certificate design"
                onChange={(e) => update('subject', e.target.value)}
              />
            </label>
            <label>Priority
              <select
                value={form.priority}
                onChange={(e) => update('priority', e.target.value as MemoPriority)}
              >
                {PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>{p.label} — {p.hint}</option>
                ))}
              </select>
            </label>
            <label className="memo-body-field">Memo body
              <textarea
                rows={12}
                value={form.body}
                placeholder="Write the memo body here…"
                onChange={(e) => update('body', e.target.value)}
              />
            </label>
          </div>

          <label className="memo-check memo-ack-check">
            <input
              type="checkbox"
              checked={form.requires_acknowledgment}
              onChange={(e) => update('requires_acknowledgment', e.target.checked)}
            />
            <span>
              <strong>Require recipients to acknowledge reading</strong>
              <small>Recipients will see an “Acknowledge” action and the sender can track acknowledgements.</small>
            </span>
          </label>
        </section>

        {memo && (
          <section className="exco-panel memo-form-card memo-form-attachments">
            <MemoAttachments memo={memo} onChanged={(next) => setMemo(next)} disabled={Boolean(busy)} />
          </section>
        )}

        {!memo && (
          <p className="memo-form-hint memo-new-hint">
            <i className="fas fa-paperclip" aria-hidden="true" /> Save the draft first to attach
            supporting files; you can attach them before submitting for approval.
          </p>
        )}

        <div className="memo-form-actions">
          <Link to={memo ? `/memos/${memo.id}` : '/memos'} className="exco-btn ghost">
            Cancel
          </Link>
          <button type="submit" className={`exco-btn ${memo?.can_submit ? 'ghost' : 'primary'}`}
                  disabled={Boolean(busy)}>
            {busy === 'save'
              ? 'Saving…'
              : memo
                ? 'Save changes'
                : 'Save draft'}
          </button>
          {memo?.can_submit && (
            <button
              type="button"
              className="exco-btn primary"
              disabled={Boolean(busy)}
              onClick={() => void persist(true)}
            >
              <i className="fas fa-paper-plane" aria-hidden="true" />
              {busy === 'submit' ? 'Submitting…' : 'Save & submit for approval'}
            </button>
          )}
        </div>
      </form>
    </DashboardShell>
  )
}
