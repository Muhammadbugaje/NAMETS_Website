import type { PublishedCertificate } from '../../lib/api'

export function certDate(value: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function CertificatePaper({ item }: { item: PublishedCertificate }) {
  const style = {
    ['--cert-paper' as string]: item.swatch?.paper || '#fbf7ec',
    ['--cert-accent' as string]: item.swatch?.accent || '#0f5132',
    ['--cert-gold' as string]: item.swatch?.gold || '#b28a3f',
    ['--cert-ink' as string]: item.swatch?.ink || '#17352b',
  }
  return (
    <div className="home-cert-frame" style={style}>
      <div className="home-cert-paper">
        <span className="home-cert-paper-glow" aria-hidden="true" />
        <span className="home-cert-corner home-cert-corner--tl" aria-hidden="true" />
        <span className="home-cert-corner home-cert-corner--tr" aria-hidden="true" />
        <span className="home-cert-corner home-cert-corner--bl" aria-hidden="true" />
        <span className="home-cert-corner home-cert-corner--br" aria-hidden="true" />
        <span className="home-cert-seal" aria-hidden="true"><i className="fas fa-award" /></span>
        <span className="home-cert-kind">{item.category_label || 'Certificate'}</span>
        <h3>{item.title || item.award_title || 'Certificate of Honour'}</h3>
        <span className="home-cert-rule" aria-hidden="true"><i /></span>
        <p className="home-cert-name">presented to</p>
        <p className="home-cert-recipient">{item.name}</p>
        {item.reason && <p className="home-cert-reason">“{item.reason}”</p>}
      </div>
      <div className="home-cert-meta">
        <span><i className="fas fa-certificate" aria-hidden="true" /> {item.number}</span>
        {item.issued_at && <span><i className="fas fa-calendar-day" aria-hidden="true" /> {certDate(item.issued_at)}</span>}
        {item.group_label && <span><i className="fas fa-users" aria-hidden="true" /> {item.group_label}</span>}
      </div>
    </div>
  )
}

interface CertificateCardProps {
  item: PublishedCertificate
  onPreview: (item: PublishedCertificate) => void
  previewBusy?: boolean
  /** Only supplied by pages that allow downloads; still gated by can_download. */
  onDownload?: (item: PublishedCertificate) => void
  downloadBusy?: boolean
  /** Homepage showcase: preview only, no download control. */
  previewOnly?: boolean
}

/**
 * Golden-frame certificate card. Previews are public; the download control
 * only appears when the API marks the certificate as downloadable for the
 * signed-in viewer (owner, ICT head/officer or super admin).
 */
export default function CertificateCard({
  item, onPreview, previewBusy, onDownload, downloadBusy, previewOnly = false,
}: CertificateCardProps) {
  const style = {
    ['--cert-paper' as string]: item.swatch?.paper || '#fbf7ec',
    ['--cert-accent' as string]: item.swatch?.accent || '#0f5132',
    ['--cert-gold' as string]: item.swatch?.gold || '#b28a3f',
    ['--cert-ink' as string]: item.swatch?.ink || '#17352b',
  }
  const canDownload = !previewOnly && Boolean(onDownload) && item.can_download === true
  return (
    <article className="home-cert-card cert-card" style={style}>
      <div className="home-cert-frame">
        <div className="home-cert-paper">
          <span className="home-cert-paper-glow" aria-hidden="true" />
          <span className="home-cert-corner home-cert-corner--tl" aria-hidden="true" />
          <span className="home-cert-corner home-cert-corner--tr" aria-hidden="true" />
          <span className="home-cert-corner home-cert-corner--bl" aria-hidden="true" />
          <span className="home-cert-corner home-cert-corner--br" aria-hidden="true" />
          <span className="home-cert-seal" aria-hidden="true"><i className="fas fa-award" /></span>
          <span className="home-cert-kind">{item.category_label || 'Certificate'}</span>
          <h3>{item.title || item.award_title || 'Certificate of Honour'}</h3>
          <span className="home-cert-rule" aria-hidden="true"><i /></span>
          <p className="home-cert-name">presented to</p>
          <p className="home-cert-recipient">{item.name}</p>
          {item.reason && <p className="home-cert-reason">“{item.reason}”</p>}
        </div>
        <div className="home-cert-meta">
          <span><i className="fas fa-certificate" aria-hidden="true" /> {item.number}</span>
          {item.issued_at && <span><i className="fas fa-calendar-day" aria-hidden="true" /> {certDate(item.issued_at)}</span>}
          {item.group_label && <span><i className="fas fa-users" aria-hidden="true" /> {item.group_label}</span>}
        </div>
        <div className="home-cert-actions">
          <button type="button" className="home-cert-btn primary" disabled={previewBusy}
                  onClick={() => onPreview(item)}>
            <i className="fas fa-eye" aria-hidden="true" /> {previewBusy ? 'Opening…' : 'View certificate'}
          </button>
          {canDownload && (
            <button type="button" className="home-cert-btn" disabled={downloadBusy}
                    onClick={() => onDownload?.(item)}
                    aria-label={`Download ${item.name}'s certificate PDF`}>
              <i className="fas fa-download" aria-hidden="true" /> {downloadBusy ? 'Preparing…' : 'Download'}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
