import { useRef, useState } from 'react'
import { apiErrorMessage } from '../lib/api'
import { formatBytes, formatDateTime, readFileAsDataUrl } from '../lib/files'
import {
  Memo, apiMemoAddAttachment, apiMemoDeleteAttachment, apiMemoDownloadAttachment,
} from '../lib/memos'

const MAX_BYTES = 10 * 1024 * 1024

interface Props {
  memo: Memo
  onChanged: (memo: Memo) => void
  disabled?: boolean
}

/** Private memo attachments — upload while editable, download for viewers. */
export default function MemoAttachments({ memo, onChanged, disabled }: Props) {
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)
  const canEdit = Boolean(memo.can_edit) && !disabled

  async function upload(files: FileList | null) {
    if (!files || !files.length) return
    setError('')
    setBusy('upload')
    try {
      const list = Array.from(files)
      let latest: Memo | null = null
      for (const file of list) {
        if (file.size === 0) {
          setError(`${file.name} is empty and was skipped.`)
          continue
        }
        if (file.size > MAX_BYTES) {
          setError(`${file.name} is larger than 10 MB and was skipped.`)
          continue
        }
        const dataUrl = await readFileAsDataUrl(file)
        const res = await apiMemoAddAttachment(memo.id, {
          filename: file.name,
          content_type: file.type || 'application/octet-stream',
          data: dataUrl,
        })
        latest = res.memo
        onChanged(res.memo)
      }
      if (!latest && list.length) setError('No attachments were added.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function download(attId: number, filename: string) {
    const att = memo.attachments.find((a) => a.id === attId)
    if (!att) return
    setBusy(`dl-${attId}`)
    setError('')
    try {
      await apiMemoDownloadAttachment(memo.id, { ...att, filename: filename || att.filename })
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function remove(attId: number, filename: string) {
    if (!window.confirm(`Remove “${filename}” from this memo?`)) return
    setBusy(`del-${attId}`)
    setError('')
    try {
      const res = await apiMemoDeleteAttachment(memo.id, attId)
      onChanged(res.memo)
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="memo-attachments" aria-label="Attachments">
      <div className="memo-attachments-head">
        <h4>
          <i className="fas fa-paperclip" aria-hidden="true" /> Attachments
          {memo.attachments.length > 0 && (
            <span className="memo-count-pill">{memo.attachments.length}</span>
          )}
        </h4>
        {canEdit && (
          <>
            <input
              ref={inputRef}
              id={`memo-attachments-${memo.id}`}
              type="file"
              multiple
              className="memo-file-input"
              disabled={busy === 'upload'}
              onChange={(e) => void upload(e.target.files)}
            />
            <label
              htmlFor={`memo-attachments-${memo.id}`}
              className={`exco-btn ghost small memo-file-label${busy === 'upload' ? ' is-busy' : ''}`}
            >
              <i className="fas fa-upload" aria-hidden="true" />
              {busy === 'upload' ? 'Uploading…' : 'Attach file'}
            </label>
          </>
        )}
      </div>
      {canEdit && (
        <p className="memo-attachments-hint">
          Private to the memo · PDF, DOCX, images and office files up to 10 MB each.
        </p>
      )}
      {error && <p className="memo-inline-error" role="alert">{error}</p>}
      {memo.attachments.length === 0 ? (
        <p className="memo-muted">No attachments{memo.status === 'published' ? ' were issued with this memo' : ' yet'}.</p>
      ) : (
        <ul className="memo-attachment-list">
          {memo.attachments.map((att) => (
            <li key={att.id}>
              <span className="memo-att-icon" aria-hidden="true"><i className="fas fa-file-lines" /></span>
              <span className="memo-att-meta">
                <strong>{att.filename}</strong>
                <small>
                  {formatBytes(att.size)}
                  {att.created_at ? ` · ${formatDateTime(att.created_at)}` : ''}
                </small>
              </span>
              <button
                type="button"
                className="exco-btn ghost small"
                disabled={busy === `dl-${att.id}`}
                onClick={() => void download(att.id, att.filename)}
              >
                <i className="fas fa-download" aria-hidden="true" />
                {busy === `dl-${att.id}` ? 'Downloading…' : 'Download'}
              </button>
              {canEdit && (
                <button
                  type="button"
                  className="exco-btn ghost small danger"
                  disabled={Boolean(busy)}
                  title={`Remove ${att.filename}`}
                  aria-label={`Remove ${att.filename}`}
                  onClick={() => void remove(att.id, att.filename)}
                >
                  <i className="fas fa-trash" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
