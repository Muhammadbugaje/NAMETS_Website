import { FormEvent, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import { apiLibraryDetail, BookDetail as BookDetailType } from '../lib/api'

function cookie(n: string): string {
  const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
  return m ? decodeURIComponent(m[2]) : ''
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const res = await fetch('/accounts/password-reset/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body: new URLSearchParams({ email }),
      redirect: 'manual',
    })
    if (res.type === 'opaqueredirect' || res.status === 302) {
      setSent(true)
      setMessage('If an account exists for that email, a reset link is on its way.')
    } else {
      setMessage('Enter a valid email address.')
    }
  }

  return (<>
    <PageHero badge="Account" title="Reset Password"
              subtitle="We'll email you a secure link to set a new password." />
    <div className="glass-card card-reveal" style={{ maxWidth: 520 }}>
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input type="email" placeholder="Your email address" required
               value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={sent}>Send reset link</button>
        {message && <p className={sent ? 'subscription-note' : 'error'}>{message}</p>}
      </form>
    </div>
    <div className="mt-md"><Link to="/login" className="btn btn-link">← Back to sign in</Link></div>
  </>)
}

export function Unsubscribe() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const res = await fetch('/communications/unsubscribe/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body: new URLSearchParams({ email }),
      redirect: 'manual',
    })
    setDone(true)
    setMessage(res.status === 429
      ? 'Too many attempts. Please wait a few minutes.'
      : 'If that email was subscribed, it has been unsubscribed.')
  }

  return (<>
    <PageHero badge="Stay in touch" title="Unsubscribe"
              subtitle="You will stop receiving NAMETS notification emails." />
    <div className="glass-card card-reveal" style={{ maxWidth: 520 }}>
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input type="email" placeholder="Your subscribed email" required
               value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" className="btn btn-secondary" disabled={done}>Unsubscribe</button>
        {message && <p className="subscription-note">{message}</p>}
      </form>
    </div>
  </>)
}

export function BookDetail() {
  const { id } = useParams()
  const { data, error } = useCachedData<BookDetailType>(`library-${id}`, () => apiLibraryDetail(Number(id)))
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>
  return (<>
    <div className="bd-wrap">
      <Link to="/academics/library" className="bd-back"><i className="fas fa-arrow-left"></i> Back to Library</Link>
      <div className="bd-hero">
        <div className="bd-cover-wrap">
          {data.cover ? <img src={data.cover} alt={data.title} /> : <i className="fas fa-book"></i>}
        </div>
        <div className="bd-info">
          {data.category && <span className="bd-cat">{data.category}</span>}
          <h1>{data.title}</h1>
          <p className="bd-author">{data.author}</p>
          {data.description && <p className="bd-desc">{data.description}</p>}
          {data.file && <a className="btn btn-primary" href={data.file} download>Download Book</a>}
        </div>
      </div>
    </div>
  </>)
}
