import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { useCachedData } from '../lib/cache'
import EmptyState from '../components/EmptyState'
import {
  apiBusiness, apiCompetitionResults, apiDonations, apiLostFoundDetail,
  apiMagazines, apiQuestions, apiResources, BusinessPayload,
  CompetitionResult, DonationCampaign, LostFoundDetail as LFDetail,
  MagazineItem, QuestionItem, ResourceItem, ShopItem,
} from '../lib/api'

const Err = ({ error }: { error: string }) => error ? <p className="text-danger">{error}</p> : null

export function Business() {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const { data, error } = useCachedData<BusinessPayload>('business', apiBusiness)
  const q = query.trim().toLowerCase()
  const matchQ = (t: string, d: string) => !q || `${t} ${d}`.toLowerCase().includes(q)
  const shopItems = (data?.shop_items ?? []).filter((x) => matchQ(x.name, x.description))
  const bookings = (data?.bookings ?? []).filter((b) => matchQ(b.title, b.description || ''))
  const trackHref = user ? '/dashboard' : '/business/guest-lookup/'
  const services: { icon: string; tone: string; title: string; desc: string; cta: string; href: string }[] = [
    { icon: '🛒', tone: 'green', title: 'Shop', desc: 'Browse merchandise, stationery, books, lab coats and more — pay online and collect at your convenience.', cta: 'Visit Shop', href: '#featured-shop' },
    { icon: '🎁', tone: 'teal', title: 'Free Claims', desc: 'Claim free items on a first-come basis. Reserve yours now and pick it up from any collection center.', cta: 'Claim Free Items', href: '/business/free-claims' },
    { icon: '🎟️', tone: 'purple', title: 'Bookings & Tickets', desc: 'Reserve your spot for events, workshops, and travel slots. Get a QR-code ticket for entry.', cta: 'Browse Bookings', href: '/business/bookings' },
    { icon: '📄', tone: 'blue', title: 'Forms & Registration', desc: 'Purchase access to registration forms for Islamiyyah, workshops, and other NAMETS programs.', cta: 'View Forms', href: '/business/forms' },
    { icon: '🤲', tone: 'orange', title: 'Donate', desc: 'Support NAMETS programs and campaigns. View verified bank accounts and contribute securely.', cta: 'Donate Now', href: '/donations' },
    { icon: '🔍', tone: 'gold', title: 'Track Your Order', desc: 'Enter your code or contact info to check the status of any order, claim, booking, or form purchase.', cta: 'Track Now', href: trackHref },
  ]
  return (<>
    <div className="landing-page">
      <div className="landing-hero">
        <span className="hero-badge">NAMETS Business &amp; Services</span>
        <h1>Everything NAMETS Offers,<br />In One Place</h1>
        <p>
          Browse our shop, claim free items, book events and workshops, purchase
          registration forms, support our mission — and track all your orders
          with a single code.
        </p>
        <div className="hero-actions">
          <a href="#featured-shop" className="hero-btn hero-btn-primary">
            <i className="fas fa-shopping-bag"></i> Browse Shop
          </a>
          {user ? (
            <Link to="/dashboard" className="hero-btn hero-btn-outline">
              <i className="fas fa-search"></i> Track Your Order
            </Link>
          ) : (
            <a href="/business/guest-lookup/" className="hero-btn hero-btn-outline">
              <i className="fas fa-search"></i> Track Your Order
            </a>
          )}
        </div>
      </div>

      <h2 className="section-title">🧭 Explore Our Services</h2>
      <div className="services-grid">
        {services.map((svc) => (
          svc.href.startsWith('#') || svc.href.startsWith('/business/guest') ? (
            <a key={svc.title} href={svc.href} className="service-card">
              <div className={`svc-icon ${svc.tone}`}>{svc.icon}</div>
              <div className="svc-title">{svc.title}</div>
              <div className="svc-desc">{svc.desc}</div>
              <span className="svc-link">{svc.cta} <i className="fas fa-arrow-right"></i></span>
            </a>
          ) : (
            <Link key={svc.title} to={svc.href} className="service-card">
              <div className={`svc-icon ${svc.tone}`}>{svc.icon}</div>
              <div className="svc-title">{svc.title}</div>
              <div className="svc-desc">{svc.desc}</div>
              <span className="svc-link">{svc.cta} <i className="fas fa-arrow-right"></i></span>
            </Link>
          )
        ))}
      </div>

      <Err error={error} />
      {!data ? <p>Loading…</p> : (<>
        <div className="filter-bar biz-search" style={{ marginTop: 26 }}>
          <input type="text" className="search-input" placeholder="Search shop items & bookings…"
                 value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search shop items and bookings" />
          <span className="result-count">{shopItems.length + bookings.length} result{shopItems.length + bookings.length === 1 ? '' : 's'}</span>
        </div>

        <h2 className="section-title" id="featured-shop">🛍️ Featured Shop Items</h2>
        {shopItems.length ? (
          <div className="featured-grid">
            {shopItems.map((x) => (
              <Link key={x.id} to={`/business/shop/${x.id}`} className="featured-card">
                <div className="fc-image">
                  {x.image
                    ? <img src={x.image} alt={x.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                    : '🛍️'}
                </div>
                <div className="fc-body">
                  <div className="fc-name">{x.name}</div>
                  <div className="fc-price">
                    {x.is_free ? <span className="free">🆓 Free</span> : `₦${Number(x.price).toLocaleString()}`}
                  </div>
                  <div className="fc-meta">{x.stock} in stock · View item →</div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState icon="🛍️" title={q ? 'No shop items match your search' : 'No shop items right now'}
                      message={q ? 'Try a different search term.' : 'New items will appear here as soon as they are added to the shop.'} />
        )}

        <h2 className="section-title">🎟️ Upcoming Bookings</h2>
        {bookings.length ? (
          <div className="featured-grid">
            {bookings.map((b) => (
              <Link key={b.id} to={`/business/bookings/${b.id}`} className="featured-card">
                <div className="fc-image">
                  {b.image
                    ? <img src={b.image} alt={b.title} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                    : '🎟️'}
                </div>
                <div className="fc-body">
                  <div className="fc-name">{b.title.length > 34 ? `${b.title.slice(0, 34)}…` : b.title}</div>
                  <div className="fc-price">₦{Number(b.price).toLocaleString()}</div>
                  <div className="fc-meta">
                    {b.date_time ? new Date(b.date_time).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                    {b.venue ? ` · ${b.venue}` : ''}
                    {typeof b.available === 'number' ? ` · ${b.available} left` : ''} · Book →
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState icon="🎟️" title={q ? 'No bookings match your search' : 'No bookings available right now'}
                      message={q ? 'Try a different search term.' : 'Event tickets and travel slots will appear here once they are published.'} />
        )}

        <div className="cta-banner">
          <div className="cta-text">
            <h3>Already placed an order?</h3>
            <p>Track it instantly with your code or contact details.</p>
          </div>
          {user ? (
            <Link to="/dashboard" className="cta-btn"><i className="fas fa-search"></i> Track My Order</Link>
          ) : (
            <a href="/business/guest-lookup/" className="cta-btn"><i className="fas fa-search"></i> Track My Order</a>
          )}
        </div>
      </>)}
    </div>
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
        {!data.results.length && (
          <EmptyState icon="🤲" title="No active campaigns right now"
                      message="When a new donation campaign opens, it will appear here." />
        )}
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
        {!data.results.filter((r) => !q || r.title.toLowerCase().includes(q.toLowerCase())).length && (
          <EmptyState icon="📚" title={q ? 'No resources match that search' : 'No resources yet'}
                      message={q ? 'Try a different search term.' : 'Community-contributed materials will appear here once shared.'} />
        )}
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
    {!data ? <p>Loading…</p> : !data.results.filter((r) => !event || r.event === event).length ? (
      <EmptyState icon="🏆" title={event ? 'No results for this event yet' : 'No competition results yet'}
                  message="Published competition results will appear here once they are released." />
    ) : (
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
    <div className="lf-page">
      <article className="lf-item-detail card-reveal">
        <h1>{data.title}</h1>
        <div className="meta">
          <span className={`badge badge-${data.status}`}>{data.status_display || data.status}</span>
          <span className="lf-category-tag">{data.category_display || data.category}</span>
        </div>
        {data.image && <img src={data.image} alt={data.title} className="lf-detail-image" />}
        <p className="description">{data.description}</p>
        <p className="text-muted">Reported: {new Date(data.reported_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
        {data.status === 'claimed' && (
          <div className="lf-claimant-info">
            <h3>Claimed by:</h3>
            <p><strong>Name:</strong> {data.claimed_by_name || 'Not provided'}</p>
            <p><strong>Contact:</strong> {data.claimed_by_contact || 'Not provided'}</p>
            <p><strong>Date claimed:</strong> {data.claimed_at ? new Date(data.claimed_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '—'}</p>
          </div>
        )}
      </article>
      <Link to="/lostfound" className="btn btn-link lf-back-link">← Back to List</Link>
    </div>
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
  const { data } = useCachedData<{ results: QuestionItem[] }>('questions', apiQuestions)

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
      <div className="qa-list">
        {data.results.map((q) => (
          <article key={q.id} className="qa-item card-reveal">
            <div className="question">
              <p className="question-meta">Asked by {q.name}</p>
              <h3 className="qa-question-text">{q.question_text}</h3>
              {q.category && <span className="category-tag">{q.category}</span>}
            </div>
            {q.answer?.trim() ? (
              <div className="answer">
                <span className="answer-label"><i className="fas fa-check-circle"></i> Answered by NAMETS</span>
                <p className="answer-text">{q.answer}</p>
              </div>
            ) : (
              <p className="qa-pending-note">Answer coming soon — thank you for asking.</p>
            )}
          </article>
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
