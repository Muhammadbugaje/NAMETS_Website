import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { apiProfile } from '../lib/api'

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

export default function SubmitResource() {
  const { user } = useAuth()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [submittedBy, setSubmittedBy] = useState('')
  const [email, setEmail] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (!user) return
    setEmail((cur) => cur || user.email || '')
    const metaName = (user.user_metadata?.full_name as string) || ''
    if (metaName) setSubmittedBy((cur) => cur || metaName)
    apiProfile().then((d) => {
      if (d.profile.full_name) setSubmittedBy((cur) => cur || d.profile.full_name)
      if (d.profile.email) setEmail((cur) => cur || d.profile.email)
    }).catch(() => {})
  }, [user])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!file) {
      setOk(false)
      setMessage('Please choose a file to share (PDF, DOC/DOCX, images, ZIP, PPTX or TXT — max 10MB).')
      return
    }
    setBusy(true); setMessage(''); setOk(false)
    try {
      const body = new FormData()
      body.append('title', title.trim())
      body.append('description', description.trim())
      body.append('submitted_by', submittedBy.trim())
      body.append('email', email.trim())
      body.append('file', file)
      const res = await fetch('/academics/submit-resource/', {
        method: 'POST',
        headers: { 'X-CSRFToken': cookie('csrftoken') },
        body,
        redirect: 'manual',
      })
      if (res.type === 'opaqueredirect' || res.status === 302) {
        setOk(true)
        setMessage('Jazakallah khair! Your resource was submitted and will appear on the Resources page after approval by the admin.')
        setTitle(''); setDescription(''); setFile(null)
      } else if (res.status === 429) {
        setMessage('Too many submissions right now — please wait a few minutes and try again.')
      } else {
        setMessage('Could not submit. Please check the title, description and file (max 10MB), then try again.')
      }
    } catch {
      setMessage('Could not submit right now. Please check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (<>
    <PageHero badge="Academics" title="Submit a Resource"
              subtitle="Share past questions, notes or study materials with the NAMETS community. Submissions are reviewed before they appear publicly." />
    <div className="glass-card card-reveal" style={{ maxWidth: 680, marginLeft: 'auto', marginRight: 'auto' }}>
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="res-title">Resource title *</label>
          <input id="res-title" required placeholder="e.g. MTH101 past questions 2023–2025"
                 value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="res-desc">Description *</label>
          <textarea id="res-desc" required rows={4} placeholder="What does this resource contain, and which weeks/topics does it cover?"
                    value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="res-file">File * <span style={{ opacity: .6, fontWeight: 400 }}>(PDF, DOC, DOCX, JPG, PNG, ZIP, PPTX, TXT — max 10MB)</span></label>
          <input id="res-file" type="file" required
                 accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.zip,.pptx,.xlsx,.txt"
                 onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {file && <p className="auth-hint" style={{ marginTop: 6 }}>Selected: {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)</p>}
        </div>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="res-by">Your name</label>
          <input id="res-by" autoComplete="name" placeholder="Your name (optional)"
                 value={submittedBy} onChange={(e) => setSubmittedBy(e.target.value)} />
        </div>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="res-email">Email <span style={{ opacity: .6, fontWeight: 400 }}>(to receive the approval notification)</span></label>
          <input id="res-email" type="email" autoComplete="email" placeholder="you@example.com"
                 value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary auth-submit" style={{ width: 'auto', padding: '12px 30px' }} disabled={busy}>
          {busy ? 'Submitting…' : '✍️ Submit Resource'}
        </button>
        {message && <p className={ok ? 'auth-ok' : 'auth-error'} role={ok ? 'status' : 'alert'}>{message}</p>}
        <p className="card-desc" style={{ margin: 0 }}>
          <Link to="/resources">← Back to More Resources</Link>
        </p>
      </form>
    </div>
  </>)
}
