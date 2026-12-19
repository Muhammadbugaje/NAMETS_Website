import { useCallback, useEffect, useRef, useState } from 'react'
import PdfPreviewModal from '../../components/PdfPreviewModal'
import { ApiRequestError, apiErrorMessage } from '../../lib/api'
import {
  CertificateDesign, CertificateDesignPayload, apiAdminCertificateDesign,
  apiPreviewCertificateDesign, apiResetCertificateDesign, apiSaveCertificateDesign,
} from '../../lib/exco'
import { SignatoryStrip } from './CertificateShared'

const ORIENTATION_LABELS: Record<string, string> = {
  landscape: 'Landscape (A4)',
  portrait: 'Portrait (A4)',
}

const BORDER_LABELS: Record<string, string> = {
  ornate: 'Ornate · classic certificate',
  double: 'Double rule',
  geometric: 'Islamic geometric',
  minimal: 'Minimal line',
}

const LOGO_POSITION_LABELS: Record<string, string> = {
  'top-center': 'Top centre',
  'top-left': 'Top left',
  watermark: 'Watermark behind text',
}

const SIGNATURE_STYLE_LABELS: Record<string, string> = {
  line: 'Signature line',
  underline: 'Underline',
}

const TEMPLATE_FIELD_LABELS: Record<string, string> = {
  name: 'Learner name',
  level: 'Level number',
  level_title: 'Level title',
  date: 'Issue date',
  number: 'Certificate number',
  score: 'Exam score',
  organisation: 'Organisation',
}

const TEMPLATE_FALLBACK = [
  'name', 'level', 'level_title', 'date', 'number', 'score', 'organisation',
]

const BOOL_FIELDS: { key: keyof CertificateDesign; label: string; hint: string }[] = [
  { key: 'show_logo', label: 'NAMETS logo', hint: 'Brand mark on the certificate' },
  { key: 'show_seal', label: 'Official seal', hint: 'Gold seal with Islamic motif' },
  { key: 'show_qr', label: 'Verification QR', hint: 'Links to the certificate number' },
  { key: 'show_score', label: 'Exam score', hint: 'Include the learner score' },
  { key: 'show_number', label: 'Certificate number', hint: 'Show the serial number' },
]

function extractErrors(e: unknown): Record<string, string> {
  const errors = (e as ApiRequestError)?.errors
  return errors && typeof errors === 'object' ? errors : {}
}

function cleanEnum(values: string[] | undefined, labels: Record<string, string>, fallback: string[]) {
  const list = values && values.length ? values : fallback
  return list.map((value) => ({ value, label: labels[value] || value }))
}

export default function CertificateDesignStudio() {
  const [data, setData] = useState<CertificateDesignPayload | null>(null)
  const [form, setForm] = useState<CertificateDesign | null>(null)
  const [baseline, setBaseline] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [sampleName, setSampleName] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const previewUrlRef = useRef<string | null>(null)
  const bodyRef = useRef<HTMLTextAreaElement | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const payload = await apiAdminCertificateDesign()
      setData(payload)
      setForm({ ...payload.design })
      setBaseline(JSON.stringify(payload.design))
      setFieldErrors({})
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
  }, [])

  function closePreview() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = null
    setPreviewOpen(false)
  }

  function setField<K extends keyof CertificateDesign>(key: K, value: CertificateDesign[K]) {
    setForm((cur) => (cur ? { ...cur, [key]: value } : cur))
    setFieldErrors((cur) => {
      const name = String(key)
      if (!cur[name]) return cur
      const next = { ...cur }
      delete next[name]
      return next
    })
  }

  const dirty = Boolean(form && baseline && JSON.stringify(form) !== baseline)
  const canDesign = Boolean(data?.can_design)
  const locked = !canDesign || busy === 'save' || busy === 'reset'

  function insertField(field: string) {
    if (!form || locked) return
    const token = `{${field}}`
    const el = bodyRef.current
    const current = form.body_template || ''
    const start = el?.selectionStart ?? current.length
    const end = el?.selectionEnd ?? current.length
    const next = current.slice(0, start) + token + current.slice(end)
    setField('body_template', next)
    window.setTimeout(() => {
      if (!el) return
      el.focus()
      const pos = start + token.length
      el.setSelectionRange(pos, pos)
    }, 0)
  }

  async function save() {
    if (!form || !canDesign) return
    setBusy('save')
    setError('')
    setNotice('')
    setFieldErrors({})
    try {
      const res = await apiSaveCertificateDesign(form)
      setData((cur) => (cur ? {
        ...cur,
        design: res.design,
        signatory_status: res.signatory_status || cur.signatory_status,
        signatories: res.signatories || cur.signatories,
      } : cur))
      setForm({ ...res.design })
      setBaseline(JSON.stringify(res.design))
      setNotice(
        'Certificate design saved. New previews and issued certificates use it immediately; '
        + 'already-issued certificates keep their frozen design and signatures.',
      )
    } catch (e) {
      setFieldErrors(extractErrors(e))
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  async function reset() {
    if (!canDesign) return
    if (!window.confirm('Reset the certificate design to the NAMETS default layout and wording?')) return
    setBusy('reset')
    setError('')
    setNotice('')
    setFieldErrors({})
    try {
      const res = await apiResetCertificateDesign()
      setData((cur) => (cur ? {
        ...cur,
        design: res.design,
        signatory_status: res.signatory_status || cur.signatory_status,
        signatories: res.signatories || cur.signatories,
      } : cur))
      setForm({ ...res.design })
      setBaseline(JSON.stringify(res.design))
      setNotice('Certificate design reset to the default NAMETS template.')
    } catch (e) {
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  function discard() {
    if (!data) return
    setForm({ ...data.design })
    setBaseline(JSON.stringify(data.design))
    setFieldErrors({})
    setError('')
    setNotice('Unsaved design changes discarded.')
  }

  async function preview() {
    if (!form) return
    setBusy('preview')
    setError('')
    setNotice('')
    setFieldErrors({})
    try {
      const url = await apiPreviewCertificateDesign(form, sampleName)
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = url
      setPreviewOpen(true)
    } catch (e) {
      setFieldErrors(extractErrors(e))
      setError(apiErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  if (loading && !data) {
    return (
      <>
        <div className="exco-section-head">
          <div>
            <h2>Certificate design</h2>
            <p>Loading the certificate canvas…</p>
          </div>
        </div>
        <p className="exco-muted cert-loading">Loading certificate design…</p>
      </>
    )
  }

  if (!data || !form) {
    return (
      <>
        <div className="exco-section-head">
          <div>
            <h2>Certificate design</h2>
            <p>Customise the Study Hub certificate template.</p>
          </div>
        </div>
        <div className="exco-alert" role="alert">
          {error || 'The certificate design could not be loaded.'}{' '}
          <button type="button" className="exco-inline-link" onClick={() => void load()}>
            Try again
          </button>
        </div>
      </>
    )
  }

  const enums = data.enums || {}
  const orientations = cleanEnum(enums.orientation, ORIENTATION_LABELS, ['landscape', 'portrait'])
  const borders = cleanEnum(enums.border_style, BORDER_LABELS, ['ornate', 'double', 'geometric', 'minimal'])
  const logoPositions = cleanEnum(enums.logo_position, LOGO_POSITION_LABELS, ['top-center', 'top-left', 'watermark'])
  const signatureStyles = cleanEnum(enums.signature_style, SIGNATURE_STYLE_LABELS, ['line', 'underline'])
  const templateFields = data.template_fields?.length ? data.template_fields : TEMPLATE_FALLBACK
  const errorFields = Object.entries(fieldErrors)

  const text = (key: keyof CertificateDesign, label: string, opts: {
    maxLength?: number; placeholder?: string; hint?: string; rtl?: boolean; multiline?: boolean
  } = {}) => {
    const value = String(form[key] ?? '')
    const err = fieldErrors[String(key)]
    return (
      <div className={`cert-design-field${err ? ' has-error' : ''}`}>
        <label htmlFor={`cert-${String(key)}`}>{label}</label>
        {opts.multiline ? (
          <textarea
            id={`cert-${String(key)}`}
            ref={key === 'body_template' ? bodyRef : undefined}
            rows={4}
            value={value}
            maxLength={opts.maxLength}
            placeholder={opts.placeholder}
            disabled={locked}
            dir={opts.rtl ? 'rtl' : undefined}
            lang={opts.rtl ? 'ar' : undefined}
            onChange={(e) => setField(key, e.target.value as CertificateDesign[typeof key])}
          />
        ) : (
          <input
            id={`cert-${String(key)}`}
            type="text"
            value={value}
            maxLength={opts.maxLength}
            placeholder={opts.placeholder}
            disabled={locked}
            dir={opts.rtl ? 'rtl' : undefined}
            lang={opts.rtl ? 'ar' : undefined}
            onChange={(e) => setField(key, e.target.value as CertificateDesign[typeof key])}
          />
        )}
        {opts.hint && !err && <small className="cert-field-hint">{opts.hint}</small>}
        {err && <small className="cert-field-error" role="alert">{err}</small>}
      </div>
    )
  }

  const colorField = (key: keyof CertificateDesign, label: string) => {
    const value = String(form[key] ?? '')
    const err = fieldErrors[String(key)]
    const valid = /^#[0-9a-fA-F]{6}$/.test(value)
    return (
      <div className={`cert-design-field cert-color-field${err ? ' has-error' : ''}`}>
        <label htmlFor={`cert-${String(key)}`}>{label}</label>
        <span className="cert-color-input">
          <input
            type="color"
            className="cert-color-picker"
            value={valid ? value : '#000000'}
            disabled={locked}
            aria-label={`${label} picker`}
            onChange={(e) => setField(key, e.target.value as CertificateDesign[typeof key])}
          />
          <input
            id={`cert-${String(key)}`}
            type="text"
            value={value}
            maxLength={7}
            spellCheck={false}
            disabled={locked}
            placeholder="#0f5132"
            onChange={(e) => setField(key, e.target.value as CertificateDesign[typeof key])}
          />
        </span>
        {err && <small className="cert-field-error" role="alert">{err}</small>}
      </div>
    )
  }

  return (
    <>
      <div className="exco-section-head">
        <div>
          <h2>Certificate design</h2>
          <p>
            Shape the Study Hub certificate that learners preview, print and download — paper,
            borders, wording, Arabic lines, emblems and signature labels. Changes apply to newly
            issued certificates; issued certificates keep their frozen snapshot.
          </p>
        </div>
        <div className="exco-head-actions">
          <button type="button" className="exco-btn ghost" disabled={Boolean(busy)}
                  onClick={() => void load()}>
            <i className="fas fa-rotate" aria-hidden="true" /> Reload
          </button>
          <button type="button" className="exco-btn ghost" disabled={!canDesign || Boolean(busy)}
                  onClick={() => void reset()}>
            {busy === 'reset' ? 'Resetting…' : 'Reset to default'}
          </button>
          <button type="button" className="exco-btn ghost" disabled={!dirty || Boolean(busy)}
                  onClick={discard}>
            Discard changes
          </button>
          <button type="button" className="exco-btn primary"
                  disabled={!canDesign || !dirty || Boolean(busy)}
                  onClick={() => void save()}>
            <i className="fas fa-floppy-disk" aria-hidden="true" />
            {busy === 'save' ? 'Saving…' : dirty ? 'Save design' : 'Saved'}
          </button>
        </div>
      </div>

      {!canDesign && (
        <p className="cert-design-permission">
          <i className="fas fa-lock" aria-hidden="true" /> You can inspect the certificate design, but
          saving changes requires the certificate design permission (Exco admin or superadmin).
        </p>
      )}
      {error && (
        <div className="exco-alert" role="alert">
          {error}
          {errorFields.length > 0 && (
            <ul className="cert-error-list">
              {errorFields.map(([key, message]) => (
                <li key={key}><b>{key.replace(/_/g, ' ')}</b>: {message}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {notice && <p className="exco-notice" role="status">{notice}</p>}

      <SignatoryStrip status={data.signatory_status} />

      <div className="cert-design-layout">
        <fieldset className="cert-design-fields" disabled={locked}>
          <section className="cert-design-card exco-panel">
            <div className="exco-panel-head">
              <div>
                <h3>Format &amp; frame</h3>
                <p>Page orientation and the border motif drawn around the certificate.</p>
              </div>
            </div>
            <div className="cert-design-grid two">
              <div className={`cert-design-field${fieldErrors.orientation ? ' has-error' : ''}`}>
                <label htmlFor="cert-orientation">Orientation</label>
                <select id="cert-orientation" value={form.orientation}
                        onChange={(e) => setField('orientation', e.target.value)}>
                  {orientations.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {fieldErrors.orientation && <small className="cert-field-error" role="alert">{fieldErrors.orientation}</small>}
              </div>
              <div className={`cert-design-field${fieldErrors.border_style ? ' has-error' : ''}`}>
                <label htmlFor="cert-border_style">Border style</label>
                <select id="cert-border_style" value={form.border_style}
                        onChange={(e) => setField('border_style', e.target.value)}>
                  {borders.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {fieldErrors.border_style && <small className="cert-field-error" role="alert">{fieldErrors.border_style}</small>}
              </div>
            </div>
          </section>

          <section className="cert-design-card exco-panel">
            <div className="exco-panel-head">
              <div>
                <h3>Palette</h3>
                <p>Use six-digit hex colours. The paper colour fills the page; the ink colours style text and ornaments.</p>
              </div>
            </div>
            <div className="cert-design-grid three">
              {colorField('paper_color', 'Paper')}
              {colorField('ink_color', 'Ink')}
              {colorField('muted_color', 'Muted text')}
              {colorField('accent_color', 'Accent')}
              {colorField('gold_color', 'Gold ornament')}
            </div>
          </section>

          <section className="cert-design-card exco-panel">
            <div className="exco-panel-head">
              <div>
                <h3>Headings &amp; wording</h3>
                <p>Main title, issuing line and the two framing labels above the learner name.</p>
              </div>
            </div>
            <div className="cert-design-grid two">
              {text('title', 'Main title', { maxLength: 80 })}
              {text('subtitle', 'Subtitle / issuer', { maxLength: 80 })}
              {text('certifies_label', 'Label above the learner name', { maxLength: 80 })}
              {text('presented_label', 'Label after the learner name', { maxLength: 100 })}
            </div>
            <div className={`cert-design-field cert-body-field${fieldErrors.body_template ? ' has-error' : ''}`}>
              <label htmlFor="cert-body_template">Body template</label>
              <textarea
                id="cert-body_template"
                ref={bodyRef}
                rows={5}
                value={form.body_template}
                maxLength={420}
                disabled={locked}
                onChange={(e) => setField('body_template', e.target.value)}
              />
              <div className="cert-placeholder-row" aria-label="Insert placeholder">
                <span>Insert placeholder:</span>
                {templateFields.map((field) => (
                  <button
                    key={field}
                    type="button"
                    className="cert-placeholder-chip"
                    disabled={locked}
                    title={`Insert {${field}}`}
                    onClick={() => insertField(field)}
                  >
                    {`{${field}}`}
                    <small>{TEMPLATE_FIELD_LABELS[field] || field}</small>
                  </button>
                ))}
              </div>
              <small className="cert-field-hint">
                Must include <code>{'{name}'}</code>. Allowed placeholders:{' '}
                <code>{templateFields.map((f) => `{${f}}`).join(' ')}</code>
              </small>
              {fieldErrors.body_template && <small className="cert-field-error" role="alert">{fieldErrors.body_template}</small>}
            </div>
          </section>

          <section className="cert-design-card exco-panel">
            <div className="exco-panel-head">
              <div>
                <h3>Arabic calligraphy</h3>
                <p>Rendered right-to-left in the Amiri typeface. Leave blank to omit a line.</p>
              </div>
            </div>
            <div className="cert-design-grid two">
              {text('arabic_bismillah', 'Opening invocation', { maxLength: 180, rtl: true })}
              {text('arabic_line', 'Qur’anic line', { maxLength: 180, rtl: true })}
            </div>
          </section>

          <section className="cert-design-card exco-panel">
            <div className="exco-panel-head">
              <div>
                <h3>Emblems &amp; marks</h3>
                <p>Decide which brand and verification marks appear on the certificate.</p>
              </div>
            </div>
            <div className="cert-toggle-grid">
              {BOOL_FIELDS.map((item) => (
                <label key={String(item.key)} className="cert-design-check">
                  <input
                    type="checkbox"
                    checked={Boolean(form[item.key])}
                    disabled={locked}
                    onChange={(e) => setField(item.key, e.target.checked as CertificateDesign[typeof item.key])}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.hint}</small>
                  </span>
                </label>
              ))}
            </div>
            <div className="cert-design-grid two cert-logo-options">
              <div className={`cert-design-field${fieldErrors.logo_position ? ' has-error' : ''}`}>
                <label htmlFor="cert-logo_position">Logo position</label>
                <select id="cert-logo_position" value={form.logo_position} disabled={locked || !form.show_logo}
                        onChange={(e) => setField('logo_position', e.target.value)}>
                  {logoPositions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {fieldErrors.logo_position && <small className="cert-field-error" role="alert">{fieldErrors.logo_position}</small>}
              </div>
            </div>
          </section>

          <section className="cert-design-card exco-panel">
            <div className="exco-panel-head">
              <div>
                <h3>Signatures &amp; footer</h3>
                <p>Office titles shown under the two signature blocks and the closing footer text.</p>
              </div>
            </div>
            <div className="cert-design-grid two">
              <div className={`cert-design-field${fieldErrors.signature_style ? ' has-error' : ''}`}>
                <label htmlFor="cert-signature_style">Signature rule</label>
                <select id="cert-signature_style" value={form.signature_style}
                        onChange={(e) => setField('signature_style', e.target.value)}>
                  {signatureStyles.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {fieldErrors.signature_style && <small className="cert-field-error" role="alert">{fieldErrors.signature_style}</small>}
              </div>
              <div className="cert-design-spacer" aria-hidden="true" />
              {text('wakeel_title', 'Wakeel title', { maxLength: 60 })}
              {text('secretary_general_title', 'Secretary General title', { maxLength: 60 })}
              {text('footer_text', 'Footer organisation', { maxLength: 160, hint: 'Shown across the bottom of the certificate.' })}
              {text('footer_note', 'Footer note', { maxLength: 220, hint: 'Completion disclaimer under the organisation line.' })}
            </div>
          </section>
        </fieldset>

        <aside className="cert-design-side">
          <div className="exco-panel cert-preview-card">
            <div className="exco-panel-head">
              <div>
                <h3>Design preview</h3>
                <p>Live PDF using the active offices and a sample learner.</p>
              </div>
            </div>

            <div className="cert-preview-sheet" style={{
              background: form.paper_color,
              color: form.ink_color,
              borderColor: form.gold_color,
            }}>
              <span className="cert-preview-frame" style={{ borderColor: form.gold_color }} aria-hidden="true" />
              <small style={{ color: form.muted_color }}>{form.subtitle}</small>
              <strong>{form.title}</strong>
              <span className="cert-preview-ar" dir="rtl" lang="ar" style={{ color: form.accent_color }}>
                {form.arabic_bismillah || form.arabic_line || 'بِسْمِ اللَّهِ'}
              </span>
              <em style={{ color: form.muted_color }}>{form.certifies_label}</em>
              <b>{sampleName.trim() || 'Aisha Bello'}</b>
              <p style={{ color: form.muted_color }}>{form.presented_label} · Level 3</p>
              <div className="cert-preview-signs">
                <span style={{ borderColor: form.ink_color }}>{form.wakeel_title || 'Wakeel'}</span>
                <span style={{ borderColor: form.ink_color }}>{form.secretary_general_title || 'Secretary General'}</span>
              </div>
            </div>

            <div className="cert-preview-controls">
              <label htmlFor="cert-sample-name">Preview learner name (optional)</label>
              <input
                id="cert-sample-name"
                type="text"
                value={sampleName}
                maxLength={80}
                placeholder="Sample learner — e.g. Aisha Bello"
                onChange={(e) => setSampleName(e.target.value)}
              />
              <button type="button" className="exco-btn primary"
                      disabled={Boolean(busy)}
                      onClick={() => void preview()}>
                <i className="fas fa-eye" aria-hidden="true" />
                {busy === 'preview' ? 'Rendering preview…' : 'Preview PDF'}
              </button>
              {dirty && (
                <p className="cert-preview-dirty">
                  <i className="fas fa-circle-info" aria-hidden="true" /> Preview shows unsaved edits.
                </p>
              )}
              {fieldErrors.config && (
                <p className="cert-field-error" role="alert">{fieldErrors.config}</p>
              )}
            </div>

            <dl className="cert-preview-meta">
              <div><dt>Orientation</dt><dd>{ORIENTATION_LABELS[form.orientation] || form.orientation}</dd></div>
              <div><dt>Border</dt><dd>{BORDER_LABELS[form.border_style] || form.border_style}</dd></div>
              <div><dt>Logo</dt><dd>{form.show_logo ? (LOGO_POSITION_LABELS[form.logo_position] || form.logo_position) : 'Hidden'}</dd></div>
              <div><dt>Signature rule</dt><dd>{SIGNATURE_STYLE_LABELS[form.signature_style] || form.signature_style}</dd></div>
              <div><dt>Marks</dt><dd>{[
                form.show_seal && 'Seal', form.show_qr && 'QR', form.show_score && 'Score', form.show_number && 'Number',
              ].filter(Boolean).join(' · ') || 'None'}</dd></div>
            </dl>
          </div>
        </aside>
      </div>

      {previewOpen && previewUrlRef.current && (
        <PdfPreviewModal
          title="Certificate design preview"
          filename="certificate-design-preview.pdf"
          url={previewUrlRef.current}
          onClose={closePreview}
          busy={busy === 'preview'}
        />
      )}
    </>
  )
}
