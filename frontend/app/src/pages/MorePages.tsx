import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { useCachedData } from '../lib/cache'
import EmptyState from '../components/EmptyState'
import PageLoading from '../components/PageSkeleton'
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
  const { data, error, loading } = useCachedData<{ results: DonationCampaign[]; bank_accounts?: { id: number; bank_name: string; account_name: string; account_number: string }[] }>('donations', apiDonations)
  const [copiedId, setCopiedId] = useState<number | null>(null)

  async function copyNumber(id: number, number: string) {
    try {
      await navigator.clipboard.writeText(number)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000)
    } catch { /* clipboard unavailable */ }
  }

  return (<>
    <PageHero badge="Give" title="Support NAMETS" subtitle="Every gift given for Allah supports NAMETS programs, the masjid and our students. May Allah accept it from you and repay you in folds." />
    <Err error={error} />

    <div className="donation-steps card-reveal" aria-label="How to donate">
      <div className="donation-step"><span className="donation-step-num">1</span><div><strong>Choose a cause</strong><p>Pick a campaign below, or give generally.</p></div></div>
      <div className="donation-step"><span className="donation-step-num">2</span><div><strong>Transfer to a NAMETS account</strong><p>Use the bank details below — tap copy for the account number.</p></div></div>
      <div className="donation-step"><span className="donation-step-num">3</span><div><strong>Give sincerely, for Allah</strong><p>You donate for Allah alone — He is your Witness, and He will repay you many times over. No proof is needed beyond His pleasure.</p></div></div>
    </div>

    {loading ? <PageLoading label="Loading donation details…" /> : (<>
      {!!data?.bank_accounts?.length && (
        <section aria-label="Bank accounts">
          <div className="section-heading reveal mt-lg"><h2>Bank Accounts</h2><div className="section-heading-line"></div></div>
          <div className="donation-bank-grid">
            {data.bank_accounts.map((a) => (
              <div key={a.id} className="glass-card hover-lift card-reveal donation-bank-card">
                <div className="card-body">
                  <span className="donation-bank-icon" aria-hidden="true">🏦</span>
                  <h3 className="card-title">{a.bank_name || 'NAMETS Account'}</h3>
                  {a.account_name && <p className="card-desc"><strong>Account name:</strong> {a.account_name}</p>}
                  <p className="donation-account-number">{a.account_number}</p>
                  <div className="card-actions">
                    <button type="button" className="btn btn-primary btn-sm"
                            onClick={() => copyNumber(a.id, a.account_number)}>
                      {copiedId === a.id ? '✓ Copied' : 'Copy account number'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Donation campaigns">
        <div className="section-heading reveal mt-lg"><h2>Active Campaigns</h2><div className="section-heading-line"></div></div>
        {!data?.results.length ? (
          <EmptyState icon="🤲" title="No active campaigns right now"
                      message="You can still give generally to any account above. When a new donation campaign opens, it will appear here." />
        ) : (
          <div className="card-grid-1">
            {data.results.map((c) => (
              <div key={c.id} className="glass-card hover-lift card-reveal fr-donation-card donation-campaign-card">
                <div className="card-body">
                  <span className="donation-campaign-badge">🤲 Donation Campaign</span>
                  <h3 className="card-title">{c.title}</h3>
                  <p className="card-desc">{c.description}</p>
                  {!!c.goal_amount && Number(c.goal_amount) > 0 && (
                    <p className="donation-goal">Goal: <strong>₦{Number(c.goal_amount).toLocaleString()}</strong></p>
                  )}
                  {c.bank_details ? (
                    <div className="donation-bank-details">
                      <strong>Bank details for this campaign</strong>
                      <p style={{ whiteSpace: 'pre-line' }}>{c.bank_details}</p>
                    </div>
                  ) : (
                    <p className="card-desc">Use any NAMETS bank account above and mention “{c.title}” as the transfer narration.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {!data?.bank_accounts?.length && !data?.results.length && (
        <p className="card-desc mt-md">Bank details will appear here as soon as they are published by the association.</p>
      )}
    </>)}
  </>)
}

export function Resources() {
  const [q, setQ] = useState('')
  const { data, error } = useCachedData<{ results: ResourceItem[] }>('resources', () => apiResources(q))
  const items = data?.results ?? []
  return (<>
    <div className="resources-page">
      <div className="resources-header">
        <h1>📚 More Resources</h1>
        <p>Hand‑picked and community‑shared materials approved by NAMETS admin</p>
      </div>
      <Err error={error} />
      <div className="resources-search-bar">
        <form className="resources-search-form" onSubmit={(e: FormEvent) => e.preventDefault()}>
          <input type="text" placeholder="Search by title or description..."
                 value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search resources" />
          <button type="submit">Search</button>
        </form>
      </div>
      <div className="resources-action-buttons">
        <Link to="/resources/submit" className="resources-submit-button">
          ✍️ Submit a Resource
        </Link>
      </div>
      {!data ? <p>Loading…</p> : !items.length ? (
        <EmptyState icon="📚" title={q ? `No resources match “${q}”` : 'No resources yet'}
                    message={q ? 'Try a different search term.' : 'Be the first to share something useful with the community.'}>
          {q && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setQ('')}>Clear search</button>}
        </EmptyState>
      ) : (
        <div className="resources-grid">
          {items.map((r) => (
            <div key={r.id} className="resource-card card-reveal">
              <h3 className="resource-title">{r.title}</h3>
              <p className="resource-description">
                {(r.description || '').split(/\s+/).filter(Boolean).slice(0, 30).join(' ')}
              </p>
              <div className="resource-meta">
                {r.submitted_by && <span className="submitted-by">👤 {r.submitted_by}</span>}
                <span className="resource-spacer" />
                <span className="download-area">
                  <a href={`/academics/download/${r.id}/`} className="btn-download" download>📥 Download</a>
                  <span className="download-count" title="Downloads">⬇️ {r.download_count ?? 0}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-md"><Link to="/academics" className="btn btn-secondary">Back to Academics</Link></div>
    </div>
  </>)
}

export function CompetitionResults() {
  const { data, error } = useCachedData<{ results: CompetitionResult[]; events: string[] }>('competition-results', apiCompetitionResults)
  const [event, setEvent] = useState('')
  const [category, setCategory] = useState('')
  const [year, setYear] = useState('')
  const all = data?.results ?? []
  const categories = [...new Set(all.map((r) => r.category).filter(Boolean))]
  const years = [...new Set(all.map((r) => r.year).filter(Boolean))]
  const filtered = all.filter((r) =>
    (!event || r.event === event) && (!category || r.category === category) && (!year || r.year === year))
  const grouped = new Map<string, CompetitionResult[]>()
  filtered.forEach((r) => {
    const list = grouped.get(r.event) ?? []
    list.push(r)
    grouped.set(r.event, list)
  })
  const posClass = (pos: string) =>
    pos === '1st' ? 'comp-position-1st' : pos === '2nd' ? 'comp-position-2nd' : pos === '3rd' ? 'comp-position-3rd' : ''
  const fmtPoints = (v: string) => {
    const n = Number(v)
    return Number.isFinite(n) && v !== '' ? String(Number.isInteger(n) ? n : n) : (v || '—')
  }
  return (<>
    <div className="comp-page">
      <div className="comp-header">
        <h1>🏆 Competition Results</h1>
        <p>Celebrating excellence in academics and Qur'an competitions</p>
      </div>
      <Err error={error} />
      <form className="comp-filter-bar" onSubmit={(e: FormEvent) => e.preventDefault()}>
        <div className="comp-filter-group">
          <label htmlFor="comp-event">Event Name</label>
          <select id="comp-event" value={event} onChange={(e) => setEvent(e.target.value)}>
            <option value="">All Events</option>
            {(data?.events ?? []).map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </div>
        <div className="comp-filter-group">
          <label htmlFor="comp-category">Category</label>
          <select id="comp-category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="comp-filter-group">
          <label htmlFor="comp-year">Year</label>
          <select id="comp-year" value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">All Years</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="comp-filter-actions">
          <button type="submit" className="comp-btn-filter">Apply Filters</button>
          <button type="button" className="comp-btn-clear"
                  onClick={() => { setEvent(''); setCategory(''); setYear('') }}>Clear</button>
        </div>
      </form>

      {!data ? <p>Loading…</p> : !grouped.size ? (
        <div className="comp-empty">
          <p>No competition results match your selection. Try a different filter.</p>
        </div>
      ) : [...grouped.entries()].map(([eventName, results]) => (
        <div key={eventName} className="comp-event-section">
          <h2 className="comp-event-title">{eventName}</h2>
          <div className="comp-glass">
            <table className="comp-table">
              <thead>
                <tr><th>Position</th><th>Participant</th><th>Department</th><th>Points / Score</th></tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.id}>
                    <td><span className={`comp-position-badge ${posClass(r.position)}`}>{r.position}</span></td>
                    <td className="comp-participant-name">{r.participant || '—'}</td>
                    <td className="comp-department">{r.department || '—'}</td>
                    <td className="comp-points">{fmtPoints(r.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <div className="mt-md"><Link to="/academics" className="btn btn-secondary">Back to Academics</Link></div>
    </div>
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
        {m.pdf
          ? <a className="magazine-download-btn" href={m.pdf} download target="_blank" rel="noreferrer">📥 Download PDF</a>
          : <span className="btn btn-secondary disabled">PDF coming soon</span>}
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
