import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import EmptyState from '../components/EmptyState'
import { useAuth } from '../lib/auth'
import { apiErrorMessage } from '../lib/api'
import { useCachedData, userCacheKey } from '../lib/cache'
import { formatBytes, readFileAsDataUrl } from '../lib/files'
import {
  MessageContact, MessageItem, MessageThread, ThreadDetailPayload, ThreadListPayload,
  apiCreateThread, apiMessageAttachmentDownload, apiMessageContacts, apiSendMessage,
  apiThreadDetail, apiThreads,
} from '../lib/exco'

const MAX_FILES = 5
const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_TOTAL_BYTES = 20 * 1024 * 1024

function timeAgo(iso?: string | null): string {
  if (!iso) return ''
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d`
  return new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function clock(iso?: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function initials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((word) => word[0]).join('').toUpperCase() || '?'
}

function threadInitials(thread: MessageThread): string {
  if (thread.kind === 'direct') {
    const other = thread.participants.find((p) => p.initials)
    return other?.initials || initials(thread.title)
  }
  return initials(thread.subject || thread.title)
}

export default function MessagesPage() {
  const { user } = useAuth()
  const email = user?.email || null
  const [params, setParams] = useSearchParams()
  const activeId = Number(params.get('thread') || 0) || 0
  const composing = params.get('compose') === '1'

  const listKey = userCacheKey(email, 'messages-threads')
  const {
    data: allThreads, error: listError, loading: listLoading, refetch: refetchThreads,
  } = useCachedData<ThreadListPayload>(listKey, () => apiThreads(''))

  const [search, setSearch] = useState('')
  const [found, setFound] = useState<ThreadListPayload | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchTick, setSearchTick] = useState(0)

  const [detail, setDetail] = useState<ThreadDetailPayload | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  const [body, setBody] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)

  const [composeKind, setComposeKind] = useState<'direct' | 'group'>('direct')
  const [contactQuery, setContactQuery] = useState('')
  const [contacts, setContacts] = useState<MessageContact[]>([])
  const [contactsLoading, setContactsLoading] = useState(false)
  const [picked, setPicked] = useState<MessageContact[]>([])
  const [groupSubject, setGroupSubject] = useState('')
  const [composeError, setComposeError] = useState('')
  const [creating, setCreating] = useState(false)

  const display = found ?? allThreads
  const threads = display?.results ?? []
  const unread = display?.unread ?? 0

  const loadDetail = useCallback(async (id: number, silent = false) => {
    if (!silent) {
      setDetailLoading(true)
      setDetailError('')
    }
    try {
      const payload = await apiThreadDetail(id)
      setDetail(payload)
      setDetailError('')
      if (!silent) void refetchThreads()
    } catch (e) {
      if (!silent) setDetailError(apiErrorMessage(e))
    } finally {
      if (!silent) setDetailLoading(false)
    }
  }, [refetchThreads])

  useEffect(() => {
    if (!activeId) {
      setDetail(null)
      setDetailError('')
      return
    }
    void loadDetail(activeId)
  }, [activeId, loadDetail])

  // Debounced thread search (server filters title, people and last message).
  useEffect(() => {
    const q = search.trim()
    if (!q) {
      setFound(null)
      setSearching(false)
      return
    }
    let alive = true
    setSearching(true)
    const timer = window.setTimeout(() => {
      apiThreads(q)
        .then((payload) => { if (alive) { setFound(payload); setSearching(false) } })
        .catch(() => { if (alive) setSearching(false) })
    }, 280)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [search, searchTick])

  // Thread list revalidation every 30 s, active conversation every 12 s.
  useEffect(() => {
    if (!email) return
    const timer = window.setInterval(() => {
      if (document.hidden) return
      refetchThreads()
      setSearchTick((tick) => tick + 1)
    }, 30000)
    return () => window.clearInterval(timer)
  }, [email, refetchThreads])

  useEffect(() => {
    if (!activeId) return
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadDetail(activeId, true)
    }, 12000)
    return () => window.clearInterval(timer)
  }, [activeId, loadDetail])

  // Contact search for the compose panel.
  useEffect(() => {
    if (!composing) return
    let alive = true
    setContactsLoading(true)
    const timer = window.setTimeout(() => {
      apiMessageContacts(contactQuery)
        .then((payload) => { if (alive) setContacts(payload.results) })
        .catch((e) => { if (alive) setComposeError(apiErrorMessage(e)) })
        .finally(() => { if (alive) setContactsLoading(false) })
    }, 240)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [composing, contactQuery])

  useEffect(() => {
    if (!composing) return
    setComposeError('')
  }, [composing])

  useEffect(() => {
    if (!detail) return
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [detail?.messages.length, detail?.thread.id])

  function selectThread(id: number) {
    setParams({ thread: String(id) })
  }

  function openCompose() {
    setComposeError('')
    setPicked([])
    setGroupSubject('')
    setContactQuery('')
    setComposeKind('direct')
    setParams({ compose: '1' })
  }

  function closeCompose() {
    setParams(activeId ? { thread: String(activeId) } : {})
  }

  function addFiles(list: FileList | null) {
    if (!list?.length) return
    const next = [...files]
    let problem = ''
    for (const file of Array.from(list)) {
      if (next.length >= MAX_FILES) { problem = `Attach at most ${MAX_FILES} files.`; break }
      if (file.size > MAX_FILE_BYTES) { problem = `${file.name} is larger than 10 MB.`; continue }
      if (next.some((f) => f.name === file.name && f.size === file.size)) continue
      next.push(file)
    }
    const total = next.reduce((sum, file) => sum + file.size, 0)
    if (total > MAX_TOTAL_BYTES) problem = 'Attachments must total 20 MB or less.'
    setFiles(next)
    setSendError(problem)
    if (fileRef.current) fileRef.current.value = ''
  }

  async function send() {
    if (!detail) return
    const text = body.trim()
    if (!text && !files.length) {
      setSendError('Write a message or attach a file.')
      return
    }
    setSending(true)
    setSendError('')
    try {
      const attachments = await Promise.all(files.map(async (file) => ({
        filename: file.name,
        data_url: await readFileAsDataUrl(file),
      })))
      const res = await apiSendMessage(detail.thread.id, {
        body: text,
        ...(attachments.length ? { attachments } : {}),
      })
      setDetail((cur) => (cur
        ? { ...cur, messages: [...cur.messages, res.message] }
        : cur))
      setBody('')
      setFiles([])
      void refetchThreads()
    } catch (e) {
      setSendError(apiErrorMessage(e))
    } finally {
      setSending(false)
    }
  }

  async function downloadAttachment(id: number, filename: string) {
    try {
      await apiMessageAttachmentDownload(id, filename)
    } catch (e) {
      setSendError(apiErrorMessage(e))
    }
  }

  async function startDirect(contact: MessageContact) {
    setCreating(true)
    setComposeError('')
    try {
      const res = await apiCreateThread({ kind: 'direct', user_id: contact.id })
      setParams({ thread: String(res.thread.id) })
      setContactQuery('')
      setPicked([])
      setGroupSubject('')
      void refetchThreads()
    } catch (e) {
      setComposeError(apiErrorMessage(e))
    } finally {
      setCreating(false)
    }
  }

  async function createGroup() {
    if (!picked.length) {
      setComposeError('Choose at least one participant.')
      return
    }
    setCreating(true)
    setComposeError('')
    try {
      const res = await apiCreateThread({
        kind: 'group',
        participant_ids: picked.map((p) => p.id),
        subject: groupSubject.trim(),
      })
      setParams({ thread: String(res.thread.id) })
      setPicked([])
      setGroupSubject('')
      setContactQuery('')
      void refetchThreads()
    } catch (e) {
      setComposeError(apiErrorMessage(e))
    } finally {
      setCreating(false)
    }
  }

  function togglePick(contact: MessageContact) {
    setPicked((cur) => (cur.some((p) => p.id === contact.id)
      ? cur.filter((p) => p.id !== contact.id)
      : [...cur, contact]))
  }

  const activeThread = detail?.thread ?? threads.find((t) => t.id === activeId) ?? null
  const listEmpty = !listLoading && !threads.length && !search.trim()
  const searchEmpty = !listLoading && !searching && !threads.length && Boolean(search.trim())
  const visibleMessages = useMemo<MessageItem[]>(() => detail?.messages ?? [], [detail])

  return (
    <DashboardShell title="Messages">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Correspondence · Messages</span>
          <h1>Executive messages</h1>
          <p>
            Direct and group conversations for the Exco workspace. Attachments stay private:
            every download is checked against your thread membership.
          </p>
        </div>
        <div className="exco-head-actions">
          <button type="button" className="exco-btn ghost small" onClick={() => void refetchThreads()}>
            <i className="fas fa-rotate" aria-hidden="true" /> Refresh
          </button>
          <button type="button" className="exco-btn primary" onClick={openCompose}>
            <i className="fas fa-pen-nib" aria-hidden="true" /> New message
          </button>
        </div>
      </div>

      {listError && !allThreads && (
        <p className="exco-alert" role="alert">{listError}</p>
      )}

      <div className={`msg-shell${activeId || composing ? ' has-open' : ''}`}>
        <aside className="msg-panel" aria-label="Conversations">
          <div className="msg-panel-head">
            <div>
              <strong>Threads</strong>
              <small>{unread > 0 ? `${unread} unread message${unread === 1 ? '' : 's'}` : 'All caught up'}</small>
            </div>
            <button type="button" className="msg-new" onClick={openCompose} aria-label="New message">
              <i className="fas fa-plus" aria-hidden="true" />
            </button>
          </div>

          <div className="msg-search">
            <i className="fas fa-magnifying-glass" aria-hidden="true" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search people or messages"
              aria-label="Search conversations"
            />
            {searching && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
            {!!search && !searching && (
              <button type="button" className="msg-search-clear" aria-label="Clear search"
                      onClick={() => setSearch('')}>
                <i className="fas fa-xmark" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="msg-threads">
            {listLoading && !display ? (
              <PageLoading label="Loading conversations…" />
            ) : listEmpty ? (
              <EmptyState icon="💬" title="No conversations yet"
                          message="Start a direct message or gather the Exco into a group thread.">
                <button type="button" className="exco-btn primary small" onClick={openCompose}>
                  New message
                </button>
              </EmptyState>
            ) : searchEmpty ? (
              <EmptyState icon="🔍" title="No thread matches that search"
                          message="Try another name, office or phrase from the conversation." />
            ) : (
              threads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  className={`msg-thread${thread.id === activeId ? ' active' : ''}${thread.unread_count ? ' unread' : ''}`}
                  onClick={() => selectThread(thread.id)}
                >
                  <span className="msg-thread-avatar" aria-hidden="true">{threadInitials(thread)}</span>
                  <span className="msg-thread-body">
                    <span className="msg-thread-top">
                      <strong>{thread.title}</strong>
                      <time>{timeAgo(thread.last_message_at)}</time>
                    </span>
                    <span className="msg-thread-sub">
                      {thread.kind === 'group' ? `${thread.kind_label} · ${thread.subtitle}` : thread.subtitle}
                    </span>
                    <span className="msg-thread-preview">
                      {thread.last_message?.sender_name
                        ? `${thread.last_message.sender_name.split(/\s+/)[0]}: `
                        : ''}
                      {thread.last_message?.body || 'No messages yet'}
                    </span>
                  </span>
                  {thread.unread_count > 0 && (
                    <span className="msg-unread">{thread.unread_count > 99 ? '99+' : thread.unread_count}</span>
                  )}
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="msg-conversation" aria-label="Conversation">
          {composing ? (
            <div className="msg-compose">
              <div className="msg-conversation-head">
                <div>
                  <strong>New message</strong>
                  <small>Direct thread or a group across offices</small>
                </div>
                <button type="button" className="exco-btn ghost small" onClick={closeCompose}>
                  Cancel
                </button>
              </div>

              <div className="exco-tabs msg-compose-tabs" role="tablist" aria-label="Conversation type">
                {([['direct', 'Direct message', 'fa-user'], ['group', 'Group', 'fa-users']] as const).map(([key, label, icon]) => (
                  <button key={key} type="button" role="tab" aria-selected={composeKind === key}
                          className={`exco-tab${composeKind === key ? ' active' : ''}`}
                          onClick={() => { setComposeKind(key); setComposeError('') }}>
                    <i className={`fas ${icon}`} aria-hidden="true" /> {label}
                  </button>
                ))}
              </div>

              {composeError && <p className="exco-alert" role="alert">{composeError}</p>}

              {composeKind === 'group' && (
                <label className="msg-compose-field">
                  Subject (optional)
                  <input value={groupSubject} maxLength={180}
                         placeholder="e.g. Shura preparation for the AGM"
                         onChange={(e) => setGroupSubject(e.target.value)} />
                </label>
              )}

              {composeKind === 'group' && picked.length > 0 && (
                <div className="msg-picked">
                  {picked.map((contact) => (
                    <span key={contact.id} className="exco-chip accent">
                      {contact.name}
                      <button type="button" aria-label={`Remove ${contact.name}`}
                              onClick={() => togglePick(contact)}>
                        <i className="fas fa-xmark" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="msg-search msg-compose-search">
                <i className="fas fa-magnifying-glass" aria-hidden="true" />
                <input value={contactQuery} onChange={(e) => setContactQuery(e.target.value)}
                       placeholder="Search members by name, email or matric number"
                       aria-label="Search contacts" />
                {contactsLoading && <i className="fas fa-spinner fa-spin" aria-hidden="true" />}
              </div>

              <div className="msg-contact-list">
                {!contactsLoading && !contacts.length && (
                  <p className="exco-muted small">No members match that search.</p>
                )}
                {contacts.map((contact) => {
                  const selected = picked.some((p) => p.id === contact.id)
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      className={`msg-contact${selected ? ' selected' : ''}`}
                      disabled={creating}
                      onClick={() => (composeKind === 'direct' ? void startDirect(contact) : togglePick(contact))}
                    >
                      <span className="msg-thread-avatar" aria-hidden="true">{contact.initials || initials(contact.name)}</span>
                      <span className="msg-contact-body">
                        <strong>{contact.name}</strong>
                        <small>{contact.title}{contact.offices.length ? ` · ${contact.offices.join(', ')}` : ''}</small>
                        <small>{contact.email}</small>
                      </span>
                      {composeKind === 'group' ? (
                        <span className={`msg-contact-check${selected ? ' on' : ''}`} aria-hidden="true">
                          {selected && <i className="fas fa-check" />}
                        </span>
                      ) : (
                        <i className="fas fa-arrow-right msg-contact-go" aria-hidden="true" />
                      )}
                    </button>
                  )
                })}
              </div>

              {composeKind === 'group' && (
                <div className="msg-compose-foot">
                  <span className="exco-muted small">
                    {picked.length ? `${picked.length} participant${picked.length === 1 ? '' : 's'} selected` : 'Pick at least one participant'}
                  </span>
                  <button type="button" className="exco-btn primary" disabled={creating || !picked.length}
                          onClick={() => void createGroup()}>
                    {creating ? 'Creating…' : 'Create group'}
                  </button>
                </div>
              )}
            </div>
          ) : !activeId ? (
            <EmptyState icon="✉️" title="Choose a conversation"
                        message="Select a thread on the left, or start a new direct or group message.">
              <button type="button" className="exco-btn primary small" onClick={openCompose}>
                New message
              </button>
            </EmptyState>
          ) : detailLoading && !detail ? (
            <PageLoading label="Opening conversation…" />
          ) : detailError && !detail ? (
            <div className="msg-error-panel">
              <p className="exco-alert" role="alert">{detailError}</p>
              <button type="button" className="exco-btn ghost" onClick={() => void loadDetail(activeId)}>
                Try again
              </button>
            </div>
          ) : detail ? (
            <>
              <div className="msg-conversation-head">
                <button type="button" className="msg-back" aria-label="Back to conversations"
                        onClick={() => setParams({})}>
                  <i className="fas fa-arrow-left" aria-hidden="true" />
                </button>
                <span className="msg-thread-avatar large" aria-hidden="true">{threadInitials(detail.thread)}</span>
                <div className="msg-conversation-title">
                  <strong>{detail.thread.title}</strong>
                  <small>
                    {detail.thread.kind === 'group'
                      ? `${detail.thread.kind_label} · ${detail.thread.participants.length} participants`
                      : detail.thread.subtitle}
                  </small>
                </div>
                <button type="button" className="exco-icon-btn" title="Refresh conversation"
                        aria-label="Refresh conversation" onClick={() => void loadDetail(activeId)}>
                  <i className="fas fa-rotate" aria-hidden="true" />
                </button>
              </div>

              {detail.thread.kind === 'group' && (
                <div className="msg-participants">
                  {detail.thread.participants.map((p) => (
                    <span key={p.id} className="exco-chip">{p.name}</span>
                  ))}
                </div>
              )}

              <div className="msg-stream">
                {!visibleMessages.length && (
                  <p className="msg-stream-empty">No messages yet — send the first one below.</p>
                )}
                {visibleMessages.map((message) => (
                  <article key={message.id} className={`msg-bubble${message.is_mine ? ' is-mine' : ''}`}>
                    {!message.is_mine && <span className="msg-bubble-who">{message.sender.name}</span>}
                    {message.body && <p>{message.body}</p>}
                    {!!message.attachments.length && (
                      <div className="msg-attachments">
                        {message.attachments.map((att) => (
                          <button key={att.id} type="button" className="msg-attachment"
                                  title={`Download ${att.filename}`}
                                  onClick={() => void downloadAttachment(att.id, att.filename)}>
                            <i className="fas fa-paperclip" aria-hidden="true" />
                            <span>{att.filename}</span>
                            <small>{formatBytes(att.size)}</small>
                            <i className="fas fa-download" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                    <time>{clock(message.created_at)}</time>
                  </article>
                ))}
                <div ref={endRef} />
              </div>

              <form className="msg-composer" onSubmit={(e) => { e.preventDefault(); void send() }}>
                {files.length > 0 && (
                  <div className="msg-file-chips">
                    {files.map((file, index) => (
                      <span key={`${file.name}-${index}`} className="msg-file-chip">
                        <i className="fas fa-file" aria-hidden="true" />
                        <span>{file.name}</span>
                        <small>{formatBytes(file.size)}</small>
                        <button type="button" aria-label={`Remove ${file.name}`}
                                onClick={() => setFiles((cur) => cur.filter((_, i) => i !== index))}>
                          <i className="fas fa-xmark" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="msg-composer-row">
                  <button type="button" className="exco-icon-btn" title="Attach files"
                          aria-label="Attach files" onClick={() => fileRef.current?.click()}>
                    <i className="fas fa-paperclip" aria-hidden="true" />
                  </button>
                  <textarea
                    value={body}
                    rows={2}
                    maxLength={8000}
                    placeholder={`Message ${detail.thread.kind === 'direct' ? detail.thread.title : detail.thread.title}…`}
                    aria-label="Message"
                    onChange={(e) => setBody(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        void send()
                      }
                    }}
                  />
                  <button type="submit" className="exco-btn primary" disabled={sending}>
                    <i className="fas fa-paper-plane" aria-hidden="true" />
                    {sending ? 'Sending…' : 'Send'}
                  </button>
                </div>
                <input ref={fileRef} type="file" multiple hidden
                       onChange={(e: ChangeEvent<HTMLInputElement>) => addFiles(e.target.files)} />
                <div className="msg-composer-foot">
                  <span>{files.length ? `${files.length} of ${MAX_FILES} attachments` : 'Enter to send · Shift+Enter for a new line'}</span>
                  {sendError && <span className="msg-send-error" role="alert">{sendError}</span>}
                </div>
              </form>
            </>
          ) : null}
        </section>
      </div>
    </DashboardShell>
  )
}
