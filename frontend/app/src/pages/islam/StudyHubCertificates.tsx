import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from './Icon'
import PdfPreviewModal from '../../components/PdfPreviewModal'
import { apiErrorMessage } from '../../lib/api'
import { invalidateCache } from '../../lib/cache'
import { useAuth } from '../../lib/auth'
import {
  apiIslam, CertificateApprovalRoleState, LearnerCertificate,
  LearnerCertificatesPayload,
} from '../../lib/islam'

function shortDate(value?: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

function approvalStatusText(state?: CertificateApprovalRoleState): string {
  if (!state) return 'Awaiting sign-off'
  if (state.decision === 'approved') {
    return `Signed${state.approver_name ? ` by ${state.approver_name}` : ''}`
  }
  if (state.decision === 'rejected') return 'Declined'
  if (state.decision === 'revoked') return 'Revoked'
  return 'Awaiting sign-off'
}

function ApprovalChip({ state, fallbackTitle }: {
  state?: CertificateApprovalRoleState
  fallbackTitle: string
}) {
  const decision = state?.decision || null
  const cls = decision === 'approved'
    ? 'is-approved'
    : decision === 'rejected' || decision === 'revoked'
      ? 'is-declined'
      : 'is-waiting'
  return (
    <span className={`sh-approval-chip ${cls}`}>
      <span className="sh-approval-dot" aria-hidden="true">
        {decision === 'approved' ? '✓' : decision === 'rejected' || decision === 'revoked' ? '×' : '•'}
      </span>
      <span>
        <strong>{state?.title || fallbackTitle}</strong>
        <small>{approvalStatusText(state)}</small>
      </span>
    </span>
  )
}

/** Learner-facing certificate panel on the Study Hub. */
export default function StudyHubCertificates() {
  const { user, ready } = useAuth()
  const [data, setData] = useState<LearnerCertificatesPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(0)
  const [preview, setPreview] = useState<{ url: string; cert: LearnerCertificate } | null>(null)

  const load = useCallback(async () => {
    if (!ready || !user) return
    setLoading(true)
    try {
      const payload = await apiIslam.certificates()
      setData(payload)
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [ready, user])

  useEffect(() => {
    if (!ready) return
    if (!user) {
      setLoading(false)
      setData(null)
      return
    }
    void load()
  }, [ready, user, load])

  useEffect(() => () => {
    // Revoke any open preview when the panel unmounts.
    setPreview((cur) => {
      if (cur) URL.revokeObjectURL(cur.url)
      return null
    })
  }, [])

  const refreshCaches = () => {
    if (!user) return
    invalidateCache([`progress:hub:${user.id}`, `continue:${user.id}`])
  }

  async function requestCertificate(level: number) {
    setBusy(level)
    setError('')
    setNotice('')
    try {
      const res = await apiIslam.requestCertificate(level)
      setData(res.studyhub)
      setNotice(`Your Level ${level} certificate request was sent. The Wakeel and Secretary General have been notified.`)
      refreshCaches()
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy(0)
    }
  }

  async function openPreview(cert: LearnerCertificate) {
    setBusy(cert.id)
    setError('')
    try {
      const url = await apiIslam.previewCertificate(cert.id)
      setPreview({ url, cert })
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy(0)
    }
  }

  async function download(cert: LearnerCertificate) {
    setBusy(cert.id)
    setError('')
    setNotice('')
    try {
      await apiIslam.downloadCertificate(cert.id, `${cert.number}-certificate.pdf`)
      setNotice(`Downloaded ${cert.number}-certificate.pdf.`)
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy(0)
    }
  }

  function closePreview() {
    setPreview((cur) => {
      if (cur) URL.revokeObjectURL(cur.url)
      return null
    })
  }

  if (!ready) return null

  if (!user) {
    return (
      <section id="certificates" className="studyhub-certs sh-certs" aria-label="Certificates">
        <div className="sh-certs-head">
          <h3><Icon name="award" size={18} /> Certificates</h3>
          <p className="sh-certs-sub">
            Pass a level exam, request your certificate, and download it once the
            Wakeel and Secretary General have both signed it.
          </p>
        </div>
        <div className="sh-certs-signin">
          <p>Sign in to track your levels and request certificates.</p>
          <Link to="/login" className="sh-cta"><Icon name="graduation" size={15} /> Sign in to begin</Link>
        </div>
      </section>
    )
  }

  const eligible = (data?.levels ?? []).filter((l) => l.exam_passed || l.certificate)
  const locked = (data?.levels ?? []).filter((l) => !l.exam_passed && !l.certificate)
  const certsById = new Map((data?.certificates ?? []).map((c) => [c.id, c]))

  return (
    <section id="certificates" className="studyhub-certs sh-certs" aria-label="Your certificates">
      <div className="sh-certs-head">
        <div>
          <h3><Icon name="award" size={18} /> Your certificates</h3>
          <p className="sh-certs-sub">
            Pass a level exam, request your certificate, then preview, print and
            download it once the Wakeel and Secretary General have both signed.
          </p>
        </div>
        <button type="button" className="sh-certs-refresh" onClick={() => void load()} disabled={loading}
                aria-label="Refresh certificate status">
          <Icon name="sparkle" size={13} /> {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <p className="sh-certs-alert" role="alert">
          <Icon name="info" size={14} /> {error}
          <button type="button" className="sh-certs-linkbtn" onClick={() => void load()}>Try again</button>
        </p>
      )}
      {notice && <p className="sh-certs-notice" role="status"><Icon name="check" size={14} /> {notice}</p>}

      {loading && !data ? (
        <p className="sh-certs-loading"><span className="sh-certs-spinner" aria-hidden="true" /> Checking your certificate eligibility…</p>
      ) : data ? (
        <>
          <div className="sh-signatories" aria-label="Certificate signatories">
            {(['wakeel', 'secretary_general'] as const).map((role) => {
              const signer = data.signatories[role]
              const status = data.signatory_status?.[role]
              return (
                <div key={role} className="sh-signatory">
                  <span className="sh-signatory-seal" aria-hidden="true"><Icon name="award" size={14} /></span>
                  <span>
                    <strong>{signer.title}</strong>
                    <small>
                      {signer.holder || 'Office seat vacant'}
                      {status && !status.has_signature ? ' · signature pending' : ''}
                    </small>
                  </span>
                </div>
              )
            })}
          </div>

          {eligible.length === 0 ? (
            <div className="sh-certs-empty">
              <span className="sh-certs-empty-icon" aria-hidden="true"><Icon name="graduation" size={22} /></span>
              <div>
                <strong>No level completed yet</strong>
                <p>
                  Finish the lessons in a level and pass its exam to unlock your certificate.
                  {locked.length > 0 && (
                    <> Not yet eligible: {locked.map((l) => `Level ${l.level} (${l.name})`).join(' · ')}.</>
                  )}
                </p>
              </div>
            </div>
          ) : (
            <div className="sh-cert-grid">
              {eligible.map((lvl) => {
                const cert = lvl.certificate
                const detail = cert ? certsById.get(cert.id) || cert : null
                const status = cert?.status ?? ''
                const ready = Boolean(detail?.ready_to_download)
                const pendingRequest = Boolean(cert && cert.status === 'pending' && !lvl.requested)
                const canRequest = lvl.can_request && (!cert || pendingRequest)
                const justPassed = !cert && lvl.exam_passed
                const reqBusy = busy === lvl.level || (detail ? busy === detail.id : false)
                return (
                  <article key={lvl.level} className={`sh-cert-card${ready ? ' is-ready' : ''}`}>
                    <div className="sh-cert-card-top">
                      <span className="sh-cert-seal" aria-hidden="true">
                        <Icon name={ready ? 'award' : 'graduation'} size={20} />
                      </span>
                      <div className="sh-cert-card-title">
                        <strong>{lvl.title}</strong>
                        <small>{cert ? cert.number : 'Study Hub Level Certificate'}</small>
                      </div>
                      {cert && (
                        <span className={`sh-cert-state${ready ? ' is-ready' : status === 'pending' ? ' is-waiting' : ' is-off'}`}>
                          {ready ? 'Ready to download' : status === 'pending' ? (lvl.requested ? 'Awaiting sign-off' : 'Request needed') : status === 'rejected' ? 'Declined' : status === 'revoked' ? 'Revoked' : cert.status}
                        </span>
                      )}
                      {!cert && <span className="sh-cert-state is-waiting">Request needed</span>}
                    </div>

                    {cert && detail ? (
                      <>
                        <div className="sh-approval-row">
                          <ApprovalChip state={detail.approvals?.wakeel} fallbackTitle={data.signatories.wakeel.title} />
                          <ApprovalChip state={detail.approvals?.secretary_general} fallbackTitle={data.signatories.secretary_general.title} />
                        </div>

                        {ready ? (
                          <>
                            <p className="sh-cert-copy">
                              Signed by both offices{detail.approved_at ? ` on ${shortDate(detail.approved_at)}` : ''}.
                              Preview, print or download your certificate.
                            </p>
                            <div className="sh-cert-actions">
                              <button type="button" className="sh-cert-btn primary" disabled={reqBusy}
                                      onClick={() => void openPreview(detail)}>
                                <Icon name="expand" size={14} /> {reqBusy ? 'Preparing…' : 'Preview & print'}
                              </button>
                              <button type="button" className="sh-cert-btn" disabled={reqBusy}
                                      onClick={() => void download(detail)}>
                                <Icon name="download" size={14} /> {reqBusy ? 'Working…' : 'Download PDF'}
                              </button>
                            </div>
                          </>
                        ) : canRequest ? (
                          <>
                            <p className="sh-cert-copy">
                              You passed the {lvl.level === 7 ? 'Tajweed course' : `Level ${lvl.level}`} exam. Request your certificate to send it
                              to the Wakeel and Secretary General for sign-off.
                            </p>
                            <div className="sh-cert-actions">
                              <button type="button" className="sh-cert-btn primary" disabled={reqBusy}
                                      onClick={() => void requestCertificate(lvl.level)}>
                                <Icon name="award" size={14} /> {reqBusy ? 'Sending request…' : 'Request certificate'}
                              </button>
                            </div>
                          </>
                        ) : status === 'pending' ? (
                          <p className="sh-cert-copy">
                            Requested{detail.requested_at ? ` ${shortDate(detail.requested_at)}` : ''}. Your
                            certificate unlocks for preview and download as soon as both offices approve.
                            {data.signatory_status && (
                              (!data.signatory_status.wakeel.has_signature || !data.signatory_status.secretary_general.has_signature)
                                ? ' The Islam Center office is still setting up an official signature.'
                                : ''
                            )}
                          </p>
                        ) : status === 'rejected' ? (
                          <p className="sh-cert-copy">
                            This certificate request was declined
                            {detail.approvals && Object.values(detail.approvals).find((a) => a.decision === 'rejected')?.note
                              ? `: “${Object.values(detail.approvals).find((a) => a.decision === 'rejected')?.note}”`
                              : ''}. Contact the Islam Center office if you believe this is a mistake.
                          </p>
                        ) : status === 'revoked' ? (
                          <p className="sh-cert-copy">
                            This certificate was revoked. Please contact the Islam Center office for assistance.
                          </p>
                        ) : (
                          <p className="sh-cert-copy">
                            This certificate is being processed. Refresh to check its latest status.
                          </p>
                        )}
                      </>
                    ) : justPassed ? (
                      <>
                        <p className="sh-cert-copy">
                          You passed the {lvl.level === 7 ? 'Tajweed course' : `Level ${lvl.level}`} exam. Request your certificate to send it
                          to the Wakeel and Secretary General for sign-off.
                        </p>
                        <div className="sh-cert-actions">
                          <button type="button" className="sh-cert-btn primary" disabled={reqBusy}
                                  onClick={() => void requestCertificate(lvl.level)}>
                            <Icon name="award" size={14} /> {reqBusy ? 'Sending request…' : 'Request certificate'}
                          </button>
                        </div>
                      </>
                    ) : null}
                  </article>
                )
              })}
            </div>
          )}

          {eligible.length > 0 && locked.length > 0 && (
            <p className="sh-certs-locked">
              <Icon name="clock" size={13} /> Still to unlock: {locked.map((l) => `Level ${l.level} · ${l.name}`).join('  ·  ')}
            </p>
          )}
        </>
      ) : null}

      <p className="studyhub-note">
        Certificates confirm course completion only — they make no claim to religious authority.
      </p>

      {preview && (
        <PdfPreviewModal
          title={`Level ${preview.cert.level ?? ''} certificate · ${preview.cert.number}`}
          filename={`${preview.cert.number}-certificate.pdf`}
          url={preview.url}
          onClose={closePreview}
          busy={busy === preview.cert.id}
          onDownload={() => download(preview.cert)}
        />
      )}
    </section>
  )
}
