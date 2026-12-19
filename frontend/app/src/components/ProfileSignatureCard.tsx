import { PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiErrorMessage } from '../lib/api'
import { formatDateTime, readFileAsDataUrl } from '../lib/files'
import {
  SIGNATURE_INKS, SignatureInk, SignatureState,
  apiAcceptSignature, apiDiscardSignature, apiDrawSignature,
  apiRemoveSignature, apiSignatureState, apiUploadSignature,
} from '../lib/signature'

interface Props {
  /** Called after the active signature changes (accept / remove) so the
      profile cache and workspace permissions refresh. */
  onChanged?: () => void
}

const CANVAS_W = 720
const CANVAS_H = 260

function inkHex(ink: SignatureInk | string): string {
  return SIGNATURE_INKS.find((i) => i.value === ink)?.hex || '#17305e'
}

function inkLabel(ink: string): string {
  return SIGNATURE_INKS.find((i) => i.value === ink)?.label || `${ink} ink`
}

function sourceLabel(sig: { source_kind: string; source_name?: string }): string {
  if (sig.source_kind === 'draw') return 'Drawn on screen'
  const name = (sig.source_name || '').trim()
  if (name && name !== 'signature') return `Uploaded · ${name}`
  return 'Uploaded image'
}

function paintStrokes(
  canvas: HTMLCanvasElement,
  strokes: Array<Array<{ x: number; y: number }>>,
  color: string,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 3.6
  for (const pts of strokes) {
    if (!pts.length) continue
    if (pts.length === 1) {
      ctx.beginPath()
      ctx.arc(pts[0].x, pts[0].y, 1.8, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2
      const midY = (pts[i].y + pts[i + 1].y) / 2
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY)
    }
    const last = pts[pts.length - 1]
    ctx.lineTo(last.x, last.y)
    ctx.stroke()
  }
}

export default function ProfileSignatureCard({ onChanged }: Props) {
  const [state, setState] = useState<SignatureState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [mode, setMode] = useState<'upload' | 'draw'>('upload')
  const [ink, setInk] = useState<SignatureInk>('navy')
  const [file, setFile] = useState<File | null>(null)
  const [hasInk, setHasInk] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const strokesRef = useRef<Array<Array<{ x: number; y: number }>>>([])
  const drawingRef = useRef(false)
  const activePointer = useRef<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiSignatureState()
      setState(data)
      setError('')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const repaint = useCallback(() => {
    const canvas = canvasRef.current
    if (canvas) paintStrokes(canvas, strokesRef.current, inkHex(ink))
  }, [ink])

  useEffect(() => { repaint() }, [repaint, mode])

  function clearPad() {
    strokesRef.current = []
    setHasInk(false)
    repaint()
  }

  function pointerPos(e: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = e.currentTarget
    const rect = canvas.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    }
  }

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    e.preventDefault()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* not supported */ }
    drawingRef.current = true
    activePointer.current = e.pointerId
    strokesRef.current = [...strokesRef.current, [pointerPos(e)]]
    setHasInk(true)
    repaint()
  }

  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || activePointer.current !== e.pointerId) return
    const stroke = strokesRef.current[strokesRef.current.length - 1]
    if (!stroke) return
    const last = stroke[stroke.length - 1]
    const pt = pointerPos(e)
    // Skip micro-moves so strokes stay crisp.
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.2) return
    stroke.push(pt)
    repaint()
  }

  function endStroke(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (activePointer.current !== e.pointerId) return
    drawingRef.current = false
    activePointer.current = null
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* not supported */ }
  }

  function undoStroke() {
    if (!strokesRef.current.length) return
    strokesRef.current = strokesRef.current.slice(0, -1)
    setHasInk(strokesRef.current.length > 0)
    repaint()
  }

  async function handleUpload() {
    if (!file) {
      setError('Choose a signature image (PNG, JPG or WebP) first.')
      return
    }
    setBusy('upload')
    setError('')
    setNotice('')
    try {
      const dataUrl = await readFileAsDataUrl(file)
      const res = await apiUploadSignature({ data_url: dataUrl, ink, filename: file.name })
      setState(res.state)
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
      setNotice('Image received. Review it below and accept it to make it your active signature.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function handleDraw() {
    const canvas = canvasRef.current
    if (!canvas || !strokesRef.current.length || !hasInk) {
      setError('Draw your signature on the pad before saving.')
      return
    }
    setBusy('draw')
    setError('')
    setNotice('')
    try {
      const dataUrl = canvas.toDataURL('image/png')
      const res = await apiDrawSignature({ data_url: dataUrl, ink })
      setState(res.state)
      clearPad()
      setNotice('Drawing received. Review it below and accept it to make it your active signature.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function acceptPending() {
    setBusy('accept')
    setError('')
    setNotice('')
    try {
      const res = await apiAcceptSignature()
      setState(res.state)
      setNotice('Your signature is now active. It will be used on certificates and external memos you approve.')
      onChanged?.()
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function discardPending() {
    setBusy('discard')
    setError('')
    setNotice('')
    try {
      const res = await apiDiscardSignature()
      setState(res.state)
      setNotice('Pending signature discarded.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function removeActive() {
    if (!window.confirm('Remove your active signature? You will not be able to sign certificates or external memos until you accept a new one.')) return
    setBusy('remove')
    setError('')
    setNotice('')
    try {
      const res = await apiRemoveSignature()
      setState(res.state)
      setNotice('Active signature removed.')
      onChanged?.()
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const active = state?.active ?? null
  const pending = state?.pending ?? null
  const roles = state?.roles ?? []

  return (
    <div className="glass-card card-reveal profile-sig-card" id="exco-signature">
      <div className="card-body">
        <h3 className="card-title sig-title" style={{ marginTop: 0 }}>
          <i className="fas fa-signature" aria-hidden="true" /> Exco signature
        </h3>
        <p className="sig-lede">
          Used when you sign off certificates or external memos as Wakeel or Secretary General.
          Stored privately in NAMETS and embedded only into final approved documents.
        </p>

        {loading && !state ? <p className="sig-muted">Loading your signature…</p> : state && (
          <>
            {error && <p className="sig-alert" role="alert">{error}</p>}
            {notice && <p className="sig-notice" role="status">{notice}</p>}

            {active && (
              <div className="sig-current">
                <div className="sig-preview-frame">
                  {active.preview
                    ? <img src={active.preview} alt="Your active signature" />
                    : <span className="sig-muted">No preview available</span>}
                </div>
                <div className="sig-current-meta">
                  <span className="sig-state-pill is-active"><i className="fas fa-circle-check" aria-hidden="true" /> Active signature</span>
                  <small>{sourceLabel(active)} · {inkLabel(active.ink)}</small>
                  {active.accepted_at && <small>In use since {formatDateTime(active.accepted_at)}</small>}
                </div>
                <button type="button" className="sig-btn ghost danger" disabled={Boolean(busy)}
                        onClick={() => void removeActive()}>
                  {busy === 'remove' ? 'Removing…' : 'Remove signature'}
                </button>
              </div>
            )}

            {pending && (
              <div className="sig-pending">
                <div className="sig-pending-head">
                  <span className="sig-state-pill is-pending"><i className="fas fa-hourglass-half" aria-hidden="true" /> Pending approval</span>
                  <small>Not used on documents until you accept it{active ? ' — accepting replaces your current signature.' : '.'}</small>
                </div>
                <div className="sig-preview-frame">
                  {pending.preview
                    ? <img src={pending.preview} alt="Pending signature preview" />
                    : <span className="sig-muted">No preview available</span>}
                </div>
                <small className="sig-pending-meta">{sourceLabel(pending)} · {inkLabel(pending.ink)}</small>
                <div className="sig-actions">
                  <button type="button" className="sig-btn primary" disabled={Boolean(busy)}
                          onClick={() => void acceptPending()}>
                    <i className="fas fa-check" aria-hidden="true" /> {busy === 'accept' ? 'Activating…' : 'Accept & use signature'}
                  </button>
                  <button type="button" className="sig-btn ghost" disabled={Boolean(busy)}
                          onClick={() => void discardPending()}>
                    {busy === 'discard' ? 'Discarding…' : 'Discard'}
                  </button>
                </div>
              </div>
            )}

            {!active && !pending && (
              <p className="sig-empty"><i className="fas fa-circle-info" aria-hidden="true" /> No signature on file yet. Add one below.</p>
            )}

            {roles.length === 0 && (
              <p className="sig-hint">
                You do not currently hold the Wakeel or Secretary General office. You can prepare
                your signature now; it becomes usable when you are assigned either office.
              </p>
            )}

            {roles.length > 0 && (
              <p className="sig-roles">
                Signing as: {roles.map((r) => r === 'wakeel' ? 'Wakeel' : r === 'secretary_general' ? 'Secretary General' : r).join(' · ')}
              </p>
            )}

            <div className="sig-compose">
              <div className="sig-compose-head">
                <div className="sig-tabs" role="tablist" aria-label="Add a signature">
                  <button type="button" role="tab" aria-selected={mode === 'upload'}
                          className={`sig-tab${mode === 'upload' ? ' active' : ''}`}
                          onClick={() => setMode('upload')}>
                    <i className="fas fa-upload" aria-hidden="true" /> Upload image
                  </button>
                  <button type="button" role="tab" aria-selected={mode === 'draw'}
                          className={`sig-tab${mode === 'draw' ? ' active' : ''}`}
                          onClick={() => setMode('draw')}>
                    <i className="fas fa-pen-nib" aria-hidden="true" /> Draw signature
                  </button>
                </div>
              </div>

              <div className="sig-ink-row" role="radiogroup" aria-label="Signature ink">
                <span className="sig-ink-label">Ink</span>
                {SIGNATURE_INKS.map((item) => (
                  <button key={item.value} type="button" role="radio" aria-checked={ink === item.value}
                          className={`sig-ink${ink === item.value ? ' active' : ''}`}
                          title={item.hint}
                          onClick={() => setInk(item.value)}>
                    <span className="sig-ink-swatch" style={{ background: item.hex }} aria-hidden="true" />
                    {item.label}
                  </button>
                ))}
              </div>

              {mode === 'upload' ? (
                <div className="sig-upload">
                  <label className="sig-file-label">
                    <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp"
                           onChange={(e) => {
                             const f = e.target.files?.[0] || null
                             setFile(f)
                             setError('')
                             if (f && f.size > 8 * 1024 * 1024) {
                               setError('The signature image must be 8 MB or smaller.')
                             }
                           }} />
                    <span><i className="fas fa-image" aria-hidden="true" /> {file ? file.name : 'Choose a PNG, JPG or WebP image'}</span>
                  </label>
                  <p className="sig-tip">
                    Sign on plain white paper with dark ink and crop tightly, or upload a clear
                    transparent PNG. The background is cleaned automatically.
                  </p>
                  <button type="button" className="sig-btn primary" disabled={!file || busy === 'upload'}
                          onClick={() => void handleUpload()}>
                    {busy === 'upload' ? 'Uploading…' : 'Upload & preview'}
                  </button>
                </div>
              ) : (
                <div className="sig-draw">
                  <div className="sig-pad-wrap">
                    <canvas
                      ref={canvasRef}
                      width={CANVAS_W}
                      height={CANVAS_H}
                      className="sig-pad"
                      aria-label="Signature drawing pad"
                      onPointerDown={onPointerDown}
                      onPointerMove={onPointerMove}
                      onPointerUp={endStroke}
                      onPointerCancel={endStroke}
                      onPointerLeave={(e) => { if (drawingRef.current) endStroke(e) }}
                    />
                    {!hasInk && <span className="sig-pad-placeholder" aria-hidden="true">Sign here with your mouse, stylus or finger</span>}
                  </div>
                  <div className="sig-draw-actions">
                    <button type="button" className="sig-btn ghost small" disabled={!hasInk} onClick={undoStroke}>
                      Undo
                    </button>
                    <button type="button" className="sig-btn ghost small" disabled={!hasInk} onClick={clearPad}>
                      Clear
                    </button>
                    <button type="button" className="sig-btn primary small" disabled={!hasInk || busy === 'draw'}
                            onClick={() => void handleDraw()}>
                      {busy === 'draw' ? 'Saving…' : 'Use this drawing'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <p className="sig-foot">
              Need to sign certificates or memos? <Link to="/memos">Open memos</Link>
            </p>
          </>
        )}
      </div>
    </div>
  )
}
