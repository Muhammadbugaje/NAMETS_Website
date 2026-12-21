import { useEffect } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  title: string
  url: string
  filename?: string
  onClose: () => void
  onDownload?: () => void | Promise<void>
  busy?: boolean
}

/**
 * Inline PDF viewer used for certificate previews and memo PDF previews.
 * The blob URL is created by the caller and revoked on close.
 */
export default function PdfPreviewModal({
  title, url, filename, onClose, onDownload, busy,
}: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return createPortal(
    <div
      className="exco-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="exco-modal pdf-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="exco-modal-head">
          <div className="exco-modal-title">
            <h3>{title}</h3>
            {filename && <small>{filename}</small>}
          </div>
          <div className="exco-modal-actions">
            <a className="exco-btn ghost small" href={url} target="_blank" rel="noreferrer">
              Open in new tab
            </a>
            {onDownload && (
              <button type="button" className="exco-btn primary small" disabled={busy}
                      onClick={() => void onDownload()}>
                {busy ? 'Downloading…' : 'Download PDF'}
              </button>
            )}
            <button type="button" className="exco-icon-btn" aria-label="Close preview"
                    onClick={onClose}>×</button>
          </div>
        </header>
        <iframe className="exco-pdf-frame" src={url} title={title} />
      </div>
    </div>,
    document.body,
  )
}
