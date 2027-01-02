import { FormEvent, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useAuth } from '../lib/auth'
import { useAuthModal } from '../components/SignInModal'
import { useCachedData } from '../lib/cache'
import EmptyState from '../components/EmptyState'
import PageLoading from '../components/PageSkeleton'
import {
  apiBusiness, apiCompetitionResults, apiDonations, apiLostFoundClaim, apiLostFoundDetail,
  apiMagazines, apiQuestions, apiResources, BusinessPayload,
  CompetitionResult, DonationCampaign, LostFoundDetail as LFDetail,
  MagazineItem, QuestionItem, ResourceItem, ShopItem, apiSellableForms, SellableForm,
} from '../lib/api'
import '../styles/MorePages.css'

const Err = ({ error }: { error: string }) => error ? <p className="text-danger">{error}</p> : null

type Selling = { key: string; kind: 'shop' | 'free' | 'booking' | 'form'; to: string; name: string; text: string; price: string; image: string; note: string; gone: boolean }
const KINDS: [Selling['kind'] | '', string][] = [['', 'Everything'], ['shop', 'Shop'], ['free', 'Free'], ['booking', 'Events and trips'], ['form', 'Forms']]
const naira = (v: string | number) => `₦${Number(v).toLocaleString()}`

export function Business() {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<Selling['kind'] | ''>('')
  const { data, error } = useCachedData<BusinessPayload>('business', apiBusiness)
  const { data: forms } = useCachedData<{ results: SellableForm[] }>('sellable-forms', apiSellableForms)
  const left = (n: number) => (n > 0 ? `${n} left` : 'Sold out')
  const all: Selling[] = [
    ...[...new Map([...(data?.shop_items ?? []), ...(data?.free_items ?? [])].map((x) => [x.id, x])).values()].map((x): Selling => ({
      key: `s${x.id}`, kind: x.is_free ? 'free' : 'shop', to: `/business/shop/${x.id}`, name: x.name, text: x.description, price: x.is_free ? 'Free' : naira(x.price), image: x.image, note: left(x.stock), gone: x.stock <= 0 })),
    ...(data?.bookings ?? []).map((b): Selling => ({
      key: `b${b.id}`, kind: 'booking', to: `/business/bookings/${b.id}`, name: b.title, text: `${b.description || ''} ${b.venue || ''}`, price: Number(b.price) ? naira(b.price) : 'Free', image: b.image,
      note: [b.date_time && new Date(b.date_time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }), typeof b.available === 'number' && left(b.available)].filter(Boolean).join(', '), gone: b.available === 0 })),
    ...(forms?.results ?? []).map((f): Selling => ({ key: `f${f.id}`, kind: 'form', to: `/business/forms/${f.id}`, name: f.title, text: f.description, price: Number(f.price) ? naira(f.price) : 'Free', image: f.image, note: 'Form', gone: false })),
  ]
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const found = all.filter((x) => words.every((w) => `${x.name} ${x.text}`.toLowerCase().includes(w)))
  const items = found.filter((x) => !kind || x.kind === kind).sort((a, b) => Number(a.gone) - Number(b.gone))
  const more: [string, string, string][] = [
    ['Your orders and claims', 'Codes, receipts and what is ready to collect.', '/dashboard#dash-purchases'],
    ['Free claims', 'Items you can reserve without paying.', '/business/free-claims'],
    ['Bookings and tickets', 'Events, workshops and travel, with a code for entry.', '/business/bookings'],
    ['Forms', 'Registration forms for NAMETS programmes.', '/business/forms'],
    ['Donate', 'The official accounts for NAMETS campaigns.', '/donations'],
  ]
  return (
    <div className="biz">
      <PageHero badge="Business" title="Business hub" subtitle="Order online, pay safely and collect on campus.">
        <label className="biz-find">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search items, events and forms" aria-label="Search items, events and forms" />
        </label>
      </PageHero>

      <section id="featured-shop" aria-label="Available now">
        <div className="biz-kinds" role="group" aria-label="Show">
          {KINDS.map(([k, label]) => {
            const n = k ? found.filter((x) => x.kind === k).length : found.length
            return (!k || n > 0 || kind === k) && <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{label}{data && <> <span>{n}</span></>}</button>
          })}
        </div>
        <Err error={data ? '' : error} />
        {!data && !error ? <div className="biz-grid" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="biz-wait" />)}</div>
          : items.length ? (
            <div className="biz-grid">
              {items.map((x) => (
                <Link key={x.key} to={x.to} className={`featured-card biz-card${x.gone ? ' is-gone' : ''}`}>
                  <span className="biz-pic">
                    <i aria-hidden="true">{x.name.trim().charAt(0)}</i>
                    {x.image && <img src={x.image} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
                  </span>
                  <span className="biz-info"><strong>{x.name}</strong><b>{x.price}</b><small>{x.note}</small></span>
                </Link>
              ))}
            </div>
          ) : data && <EmptyState icon="" title={query || kind ? 'Nothing matches that' : 'Nothing is on sale right now'}
                         message={query || kind ? 'Try another word, or choose Everything.' : 'New items show here as soon as they are added.'} />}
      </section>

      <nav className="biz-more" aria-label="More in business">
        {more.map(([title, text, to]) => <Link key={title} to={to}><strong>{title}</strong><span>{text}</span></Link>)}
      </nav>
    </div>
  )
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
      <PageHero badge="Resources" title="More Resources" subtitle="Hand‑picked and community‑shared materials approved by NAMETS." />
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
      <PageHero badge="Competitions" title="Competition Results" subtitle="Celebrating excellence in academics and Qur'an competitions." />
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
  const { data, error } = useCachedData<LFDetail>(`lostfound-item-${id}`, () => apiLostFoundDetail(Number(id)))
  const { user } = useAuth()
  const { signInHere } = useAuthModal()
  const [claim, setClaim] = useState<{ claimed_by_name: string; claimed_by_contact: string } | null>(null)
  const [claimError, setClaimError] = useState(false)
  const member = user?.email
  const claimed = data?.status === 'claimed'
  useEffect(() => {
    let alive = true
    setClaim(null)
    setClaimError(false)
    if (!member || !claimed) return
    apiLostFoundClaim(Number(id))
      .then((d) => { if (alive) setClaim(d) })
      .catch(() => { if (alive) setClaimError(true) })
    return () => { alive = false }
  }, [id, member, claimed])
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
            <h3>{member ? 'Claimed by' : 'This item has been claimed'}</h3>
            {!member ? (
              <p><button type="button" className="linklike" onClick={signInHere}>Sign in</button> to see who collected it.</p>
            ) : claimError ? (
              <p>The claimer's details could not be loaded. Reload the page or sign in again.</p>
            ) : (<>
              <p><strong>Name:</strong> {claim ? claim.claimed_by_name || 'Not provided' : 'Loading…'}</p>
              <p><strong>Contact:</strong> {claim ? claim.claimed_by_contact || 'Not provided' : 'Loading…'}</p>
            </>)}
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
    <div className="glass-card card-reveal form-shell">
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
    <div className="glass-card card-reveal form-shell">
      <form className="card-body" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input placeholder="your@email.com / U22EE1001 / ISL-2025-0001" aria-label="your@email.com / U22EE1001 / ISL-2025-0001" required
               value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
        <button type="submit" className="btn btn-primary">Check Status</button>
        {message && <p className="error">{message}</p>}
      </form>
    </div>
    <div className="mt-md"><Link to="/academics/islamiyya" className="btn btn-link">← Back to Islamiyya</Link></div>
  </>)
}
