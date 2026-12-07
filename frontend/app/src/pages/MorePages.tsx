import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { useCachedData } from '../lib/cache'
import {
  apiBusiness, apiCompetitionResults, apiDonations, apiLostFoundDetail,
  apiMagazines, apiQuestions, apiResources, BusinessPayload,
  CompetitionResult, DonationCampaign, LostFoundDetail as LFDetail,
  MagazineItem, ResourceItem, ShopItem,
} from '../lib/api'

const Err = ({ error }: { error: string }) => error ? <p className="text-danger">{error}</p> : null

export function Business() {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const { data, error } = useCachedData<BusinessPayload>('business', apiBusiness)
  const q = query.trim().toLowerCase()
  const matchQ = (t: string, d: string) => !q || `${t} ${d}`.toLowerCase().includes(q)
  const Card = ({ x, free }: { x: ShopItem; free?: boolean }) => (
    <div className="glass-card hover-lift card-reveal">
      {x.image && <img className="card-img" src={x.image} alt={x.name} onError={(e) => { e.currentTarget.style.display = 'none' }} />}
      <div className="card-body">
        <span className="card-meta">{free ? 'Free claim' : `₦${Number(x.price).toLocaleString()}`}</span>
        <h3 className="card-title">{x.name}</h3>
        <p className="card-desc">{x.description}</p>
      </div>
      <div className="card-footer">
        <Link to={`/business/shop/${x.id}`} className="btn btn-primary btn-sm">{free ? 'Claim' : 'View Item'}</Link>
      </div>
    </div>
  )
  return (<>
    <section className="biz-hero">
      <span className="hero-badge">NAMETS Business</span>
      <h1>Business &amp; Services</h1>
      <p>Shop, free claims, bookings, forms, donations and order tracking in one hub.</p>
    </section>
    <div className="filter-bar biz-search">
      <input type="text" className="search-input" placeholder="Search shop items…"
             value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search shop items" />
    </div>
    <Err error={error} />
    {!data ? <p>Loading…</p> : (<>
      <div className="section-heading reveal mt-lg"><h2>🛍️ Shop</h2><div className="section-heading-line"></div></div>
      <div className="card-grid-2">{data.shop_items.filter((x) => !x.is_free && matchQ(x.name, x.description)).map((x) => <Card key={x.id} x={x} />)}</div>
      {!!q && !data.shop_items.some((x) => !x.is_free && matchQ(x.name, x.description)) && (
        <p className="text-muted">No shop items match “{query}”.</p>
      )}
      {!!data.free_items.length && <>
        <div className="section-heading reveal mt-lg"><h2>🎁 Free Claims</h2><div className="section-heading-line"></div></div>
        <div className="card-grid-2">{data.free_items.map((x) => <Card key={x.id} x={x} free />)}</div>
      </>}
      {!!data.bookings.length && <>
        <div className="section-heading reveal mt-lg"><h2>🎟️ Bookings</h2><div className="section-heading-line"></div></div>
        <div className="card-grid-2">{data.bookings.map((b) => (
          <div key={b.id} className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <span className="card-meta">{b.date_time ? new Date(b.date_time).toLocaleString() : ''}</span>
              <h3 className="card-title">{b.title}</h3>
              <p className="card-desc">{b.description}</p>
            </div>
          </div>
        ))}</div>
      </>}
      <div className="explore-strip-bottom">
        <div className="explore-label">More Business</div>
        <div className="explore-mini-grid">
          <Link to="/donations" className="explore-mini"><div className="em-icon gold">💝</div><div className="em-body"><div className="em-title">Donations</div><div className="em-sub">Support our causes</div></div><i className="fas fa-arrow-right em-arrow"></i></Link>
          {user ? (
            <Link to="/dashboard" className="explore-mini"><div className="em-icon red">🔍</div><div className="em-body"><div className="em-title">Your Orders</div><div className="em-sub">Receipts &amp; status on your dashboard</div></div><i className="fas fa-arrow-right em-arrow"></i></Link>
          ) : (
            <a href="/business/guest-lookup/" className="explore-mini"><div className="em-icon red">🔍</div><div className="em-body"><div className="em-title">Track Order</div><div className="em-sub">Look up · Download QR</div></div><i className="fas fa-arrow-right em-arrow"></i></a>
          )}
          <Link to="/business/forms" className="explore-mini"><div className="em-icon blue">📄</div><div className="em-body"><div className="em-title">Forms</div><div className="em-sub">Purchase official forms</div></div><i className="fas fa-arrow-right em-arrow"></i></Link>
        </div>
      </div>
    </>)}
  </>)
}

export function Donations() {
  const { data, error } = useCachedData<{ results: DonationCampaign[]; bank_accounts?: { id: number; bank_name: string; account_name: string; account_number: string }[] }>('donations', apiDonations)
  return (<>
    <PageHero badge="Give" title="Support Our Causes" subtitle="Every contribution supports NAMETS programs and the masjid." />
    <Err error={error} />
    {!!data?.bank_accounts?.length && (
      <div className="glass-card card-reveal mt-md">
        <div className="card-body">
          <h3 className="card-title">Bank Accounts</h3>
          {data.bank_accounts.map((a) => (
            <p key={a.id} className="card-desc">
              <strong>{a.bank_name}</strong> · {a.account_number}
              {a.account_name ? ` · ${a.account_name}` : ''}
            </p>
          ))}
        </div>
      </div>
    )}
    {!data ? <p>Loading…</p> : (
      <div className="card-grid-1">
        {data.results.map((c) => (
          <div key={c.id} className="fr-donation-card glass-card hover-lift card-reveal">
            <div className="card-body">
              <h3 className="card-title">{c.title}</h3>
              <p className="card-desc">{c.description}</p>
              <p className="card-meta">Goal: ₦{Number(c.goal_amount).toLocaleString()}</p>
              {c.bank_details && <p className="card-desc" style={{ whiteSpace: 'pre-line' }}>{c.bank_details}</p>}
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}

export function Resources() {
  const [q, setQ] = useState('')
  const { data, error } = useCachedData<{ results: ResourceItem[] }>('resources', () => apiResources(q))
  return (<>
    <PageHero badge="Academics" title="More Resources" subtitle="Community-contributed materials, notes and references." />
    <form className="filter-bar" onSubmit={(e: FormEvent) => e.preventDefault()}>
      <input className="search-input" placeholder="Search resources…" value={q} onChange={(e) => setQ(e.target.value)} />
      <span className="result-count">{data?.results.length ?? 0} resources</span>
    </form>
    <Err error={error} />
    {!data ? <p>Loading…</p> : (
      <div className="card-grid-2">
        {data.results.filter((r) => !q || r.title.toLowerCase().includes(q.toLowerCase())).map((r) => (
          <div key={r.id} className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <h3 className="card-title">{r.title}</h3>
              <p className="card-desc">{r.description}</p>
            </div>
            {r.file && <div className="card-footer"><a className="btn btn-primary btn-sm" href={r.file}>Download</a></div>}
          </div>
        ))}
      </div>
    )}
  </>)
}

export function CompetitionResults() {
  const { data, error } = useCachedData<{ results: CompetitionResult[]; events: string[] }>('competition-results', apiCompetitionResults)
  const [event, setEvent] = useState('')
  return (<>
    <PageHero badge="Academics" title="Competition Results" subtitle="Musabaqah, quizzes and other NAMETS competitions." />
    <div className="filter-bar">
      <select value={event} onChange={(e) => setEvent(e.target.value)}>
        <option value="">All events</option>
        {data?.events.map((e) => <option key={e} value={e}>{e}</option>)}
      </select>
      <span className="result-count">{data?.results.filter((r) => !event || r.event === event).length ?? 0} entries</span>
    </div>
    <Err error={error} />
    {!data ? <p>Loading…</p> : (
      <div className="glass-card card-reveal"><div className="card-body">
        <table className="table">
          <thead><tr><th>Event</th><th>Category</th><th>Position</th><th>Participant</th><th>Points</th></tr></thead>
          <tbody>
            {data.results.filter((r) => !event || r.event === event).map((r) => (
              <tr key={r.id}><td>{r.event}</td><td>{r.category}</td><td>{r.position}</td><td>{r.participant}</td><td>{r.points}</td></tr>
            ))}
          </tbody>
        </table>
      </div></div>
    )}
  </>)
}

export function LostFoundDetail() {
  const { id } = useParams()
  const { data, error } = useCachedData<LFDetail>(`lostfound-${id}`, () => apiLostFoundDetail(Number(id)))
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>
  return (<>
    <PageHero badge="Lost & Found" title={data.title} subtitle={data.status_display} />
    <div className="glass-card card-reveal">
      {data.image && <img className="card-img detail-img" src={data.image} alt={data.title} />}
      <div className="card-body">
        <p className="card-desc">{data.description}</p>
        <p className="card-meta">Reported {new Date(data.reported_at).toLocaleDateString()} · {data.category}</p>
      </div>
    </div>
    <div className="mt-md"><Link to="/lostfound" className="btn btn-secondary">← Back to Lost & Found</Link></div>
  </>)
}

export function MagazineDetail() {
  const { slug } = useParams()
  const { data } = useCachedData<{ results: MagazineItem[] }>('magazines', apiMagazines)
  const m = data?.results.find((x) => x.slug === slug)
  if (!m) return <p>Loading…</p>
  return (<>
    <PageHero badge="Publications" title={m.title} subtitle={m.published_date} />
    <div className="glass-card card-reveal">
      {m.cover_image && <img className="card-img" src={m.cover_image} alt={m.title} />}
      <div className="card-body">
        <p className="card-desc">{m.description}</p>
        {m.pdf && <a className="btn btn-primary" href={m.pdf} target="_blank" rel="noreferrer">Read Issue</a>}
      </div>
    </div>
    <div className="mt-md"><Link to="/magazines" className="btn btn-secondary">← All Issues</Link></div>
  </>)
}

export function AskQuestion() {
  const { user } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [question, setQuestion] = useState('')
  const [message, setMessage] = useState('')
  const { data } = useCachedData<{ results: { id: number; question_text: string; name: string; category: string }[] }>('questions', apiQuestions)

  useEffect(() => {
    if (!user) return
    setEmail((current) => current || user.email || '')
    const display = (user.user_metadata?.full_name as string) || ''
    if (display) setName((current) => current || display)
  }, [user])

  function cookie(n: string): string {
    const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
    return m ? decodeURIComponent(m[2]) : ''
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const res = await fetch('/community/ask/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body: new URLSearchParams({ name, email, question_text: question }),
      redirect: 'manual',
    })
    setMessage(res.status === 429
      ? 'Too many submissions. Please wait a few minutes.'
      : 'Jazakallah khair! Your question was submitted and will appear after moderation.')
    setName(''); setEmail(''); setQuestion('')
  }

  return (<>
    <PageHero badge="Ask & Learn" title="Ask a Question" subtitle="Your question is reviewed before it appears publicly." />
    <div className="glass-card card-reveal" style={{ maxWidth: 640 }}>
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="ask-name">Your name</label>
          <input id="ask-name" autoComplete="name" placeholder="Your name" value={name} required onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="ask-email">Email <span style={{ opacity: .6, fontWeight: 400 }}>(optional — links the answer to your dashboard)</span></label>
          <input id="ask-email" type="email" autoComplete="email" placeholder="you@example.com" value={email}
                 onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="auth-field" style={{ marginBottom: 0 }}>
          <label htmlFor="ask-question">Your question</label>
          <textarea id="ask-question" rows={4} placeholder="Write your question…" value={question} required onChange={(e) => setQuestion(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary auth-submit" style={{ width: 'auto', padding: '12px 28px' }}>Submit Question</button>
        {message && <p className="subscription-note">{message}</p>}
        {user && <p className="card-desc" style={{ margin: 0 }}>
          Answers to questions you submit with this email appear under <strong>My Questions</strong> on your dashboard.
        </p>}
      </form>
    </div>
    {!!data?.results.length && <>
      <div className="section-heading reveal mt-lg"><h2>Public Questions</h2><div className="section-heading-line"></div></div>
      <div className="card-grid-1">
        {data.results.map((q) => (
          <div key={q.id} className="glass-card card-reveal"><div className="card-body">
            {q.category && <span className="card-meta">{q.category}</span>}
            <h3 className="card-title">{q.question_text}</h3>
            <p className="card-desc">Asked by {q.name}</p>
          </div></div>
        ))}
      </div>
    </>}
  </>)
}

export function IslamiyyaStatus() {
  const [identifier, setIdentifier] = useState('')
  const [message, setMessage] = useState('')

  function cookie(n: string): string {
    const m = document.cookie.match(new RegExp('(^|; )' + n + '=([^;]*)'))
    return m ? decodeURIComponent(m[2]) : ''
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const res = await fetch('/academics/islamiyya/status/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body: new URLSearchParams({ identifier }),
      redirect: 'manual',
    })
    if (res.type === 'opaqueredirect' || res.status === 302) {
      window.location.href = '/academics/islamiyya/dashboard/'
    } else {
      setMessage('No registration found with that email, ID, or registration number.')
    }
  }

  return (<>
    <PageHero badge="NAMETS Islamiyya" title="Check Registration Status"
              subtitle="Enter your email, registration number, or application ID." />
    <div className="glass-card card-reveal" style={{ maxWidth: 560 }}>
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input placeholder="your@email.com / U22EE1001 / ISL-2025-0001" required
               value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
        <button type="submit" className="btn btn-primary">Check Status</button>
        {message && <p className="error">{message}</p>}
      </form>
    </div>
    <div className="mt-md"><Link to="/academics/islamiyya" className="btn btn-link">← Back to Islamiyya</Link></div>
  </>)
}
