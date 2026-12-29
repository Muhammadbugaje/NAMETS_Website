import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import EmptyState from '../components/EmptyState'
import PageLoading, { CardSkeletonGrid } from '../components/PageSkeleton'
import ActionButton from '../components/ActionButton'
import { burstConfetti } from '../lib/micro'
import { useCachedData, userCacheKey } from '../lib/cache'
import { useAuth } from '../lib/auth'
import {
  apiBooking, apiBookings, apiFreeClaims, apiProfile, apiShopItem, apiSellableForms,
  BookingItem, ProfilePayload, SellableForm, ShopItem, ShopItemDetail,
} from '../lib/api'

const Err = ({ e }: { e: string }) => e ? <p className="text-danger">{e}</p> : null

function useCsrf(): string {
  const [csrf, setCsrf] = useState('')
  useEffect(() => {
    const m = document.cookie.match(/(?:^|; )csrftoken=([^;]*)/)
    if (m) setCsrf(decodeURIComponent(m[1]))
  }, [])
  return csrf
}

interface Prefill { name: string; email: string; phone: string }

/** Order form posting to the Django shop/booking/forms endpoints, which
 *  create the order and redirect to the Paystack checkout page. */
function OrderForm({ action, prefix, price, maxQty, submitLabel, prefill }: {
  action: string
  prefix: 'buyer' | 'booker'
  price: number
  maxQty?: number
  submitLabel: string
  prefill: Prefill
}) {
  const { user } = useAuth()
  const csrf = useCsrf()
  const [qty, setQty] = useState(1)
  const [submitting, setSubmitting] = useState(false)
  const [name, setName] = useState(prefill.name)
  const [email, setEmail] = useState(prefill.email)
  const [phone, setPhone] = useState(prefill.phone)
  useEffect(() => { if (!name && prefill.name) setName(prefill.name) }, [prefill.name, name])
  useEffect(() => { if (!email && prefill.email) setEmail(prefill.email) }, [prefill.email, email])
  useEffect(() => { if (!phone && prefill.phone) setPhone(prefill.phone) }, [prefill.phone, phone])
  const total = price * Math.max(1, qty || 1)
  const initials = (prefill.name || email || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return (
    <form method="post" action={action} className="order-form"
          onSubmit={(e) => {
            if (submitting) { e.preventDefault(); return }
            setSubmitting(true)
            const r = e.currentTarget.getBoundingClientRect()
            burstConfetti({ x: r.left + r.width / 2, y: Math.max(80, r.top + 60) })
          }}>
      <input type="hidden" name="csrfmiddlewaretoken" value={csrf} />
      {user && (prefill.name || prefill.email) ? (
        <div className="order-profile-chip">
          <span className="order-profile-avatar" aria-hidden="true">{initials || '•'}</span>
          <span className="order-profile-id">
            <span>Ordering as <strong>{prefill.name || user.email}</strong></span>
            <small>{prefill.email || user.email}</small>
          </span>
          <Link to="/profile" className="order-profile-link">Edit profile</Link>
          <Link to="/dashboard#dash-purchases" className="order-profile-link">Your orders</Link>
        </div>
      ) : !user ? (
        <p className="order-signin-note">
          <i className="fas fa-user-circle" aria-hidden="true" /> Have an account?{" "}
          <Link to="/login">Sign in</Link> to keep this order on your dashboard.
        </p>
      ) : null}
      <div className="auth-field">
        <label htmlFor={`of-${prefix}-name`}>Full name</label>
        <input id={`of-${prefix}-name`} name={`${prefix}_name`} required autoComplete="name"
               value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
      </div>
      <div className="auth-field">
        <label htmlFor={`of-${prefix}-email`}>Email address</label>
        <input id={`of-${prefix}-email`} type="email" name={`${prefix}_email`} required autoComplete="email"
               value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </div>
      <div className="auth-field">
        <label htmlFor={`of-${prefix}-phone`}>Phone number</label>
        <input id={`of-${prefix}-phone`} name={`${prefix}_phone`} autoComplete="tel"
               value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08012345678" />
      </div>
      <div className="auth-field auth-field-narrow">
        <label htmlFor={`of-${prefix}-qty`}>Quantity</label>
        <input id={`of-${prefix}-qty`} type="number" name="quantity" required min={1}
               max={maxQty} value={qty}
               onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
      </div>
      <div className="order-form-foot">
        {price > 0
          ? <strong>Total: ₦{total.toLocaleString()}</strong>
          : <strong>Free</strong>}
        <ActionButton type="submit" className="btn btn-primary" loading={submitting} disabled={submitting}>
          {submitLabel}
        </ActionButton>
      </div>
      <p className="order-form-note">
        {price > 0
          ? 'You will continue to a secure Paystack checkout to complete payment.'
          : 'Free — your collection code appears right after you submit.'}
      </p>
    </form>
  )
}

function usePrefill(): Prefill {
  const { user } = useAuth()
  const key = userCacheKey(user?.email, 'profile')
  // Shares the dashboard's cached profile payload, so opening an order form
  // does not trigger a fresh profile request.
  const { data } = useCachedData<ProfilePayload>(
    key,
    () => (user ? apiProfile() : Promise.reject(new Error('signed out'))),
  )
  if (!user) return { name: '', email: '', phone: '' }
  return {
    name: data?.profile.full_name || '',
    email: data?.profile.email || user.email || '',
    phone: data?.profile.phone_number || '',
  }
}

function SignedInBar() {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div className="biz-account-bar">
      <span>
        <i className="fas fa-circle-user" aria-hidden="true" />{" "}
        Signed in as <strong>{user.email}</strong>
      </span>
      <Link to="/dashboard#dash-purchases" className="btn btn-secondary btn-sm">Your orders &amp; claims</Link>
    </div>
  )
}

export function ShopItemPage() {
  const { id } = useParams()
  const prefill = usePrefill()
  const { data, error } = useCachedData<ShopItemDetail>(`shop-${id}`, () => apiShopItem(Number(id)))
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <PageLoading label="Opening item…" />
  return (<>
    <div className="shop-detail-page">
      <Link to={data.is_free ? '/business/free-claims' : '/business'} className="back-link">
        <i className="fas fa-arrow-left"></i> {data.is_free ? 'Back to Free Claims' : 'Back to Business'}
      </Link>
      <div className="detail-card card-reveal">
        <div className="detail-image">
          {data.image
            ? <img src={data.image} alt={data.name} onError={(e) => { e.currentTarget.style.display = 'none' }} />
            : <div className="no-image">🛍️</div>}
        </div>
        <div className="detail-body">
          <span className="category">{data.is_free ? 'Free Claim' : 'NAMETS Shop'}</span>
          <h1>{data.name}</h1>
          <div className="meta-list">
            <span><i className="fas fa-box"></i> {data.stock} in stock</span>
          </div>
          <div className="big-price">
            {data.is_free ? 'Free' : `₦${Number(data.price).toLocaleString()}`}
          </div>
          <p className="description">{data.description || 'No description provided.'}</p>
          {data.stock > 0 ? (
            <OrderForm
              action={`/business/shop/${data.id}/`}
              prefix="buyer"
              price={Number(data.price)}
              maxQty={data.stock}
              submitLabel={data.is_free ? 'Claim this item' : 'Continue to payment'}
              prefill={prefill}
            />
          ) : (
            <div className="instructions"><strong>Out of stock.</strong> This item is currently unavailable — please check back later.</div>
          )}
        </div>
      </div>
    </div>
  </>)
}

function ItemGrid({ items }: { items: ShopItem[] }) {
  if (!items.length) return (
    <EmptyState icon="🎁" title="No free items right now"
                message="Free claim items will appear here as soon as they are added." />
  )
  return (
    <div className="featured-grid">
      {items.map((x) => (
        <Link key={x.id} to={`/business/shop/${x.id}`} className="featured-card">
          <div className="fc-image">
            {x.image
              ? <img src={x.image} alt={x.name} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
              : '🎁'}
          </div>
          <div className="fc-body">
            <div className="fc-name">{x.name}</div>
            <div className="fc-price"><span className="free">🆓 Free</span></div>
            <div className="fc-meta">{x.stock} available · Claim →</div>
          </div>
        </Link>
      ))}
    </div>
  )
}

export function FreeClaims() {
  const { data, error } = useCachedData<{ results: ShopItem[] }>('free-claims', apiFreeClaims)
  return (<>
    <PageHero badge="NAMETS Shop" title="Free Claims" subtitle="Items you can claim at no cost — while they last." />
    <SignedInBar />
    <Err e={error} />
    {!data ? <CardSkeletonGrid count={4} /> : <ItemGrid items={data.results} />}
  </>)
}

const fmtPrice = (n: string | number) => `₦${Number(n).toLocaleString()}`
const fmtDate = (d: string | null) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''
const fmtTime = (d: string | null) => d ? new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''

export function Bookings() {
  const { data, error } = useCachedData<{ results: BookingItem[] }>('bookings', apiBookings)
  return (<>
    <div className="bookings-page">
      <div className="bookings-hero">
        <span className="hero-badge">Bookings &amp; Tickets</span>
        <h1>🎟️ Bookings &amp; Tickets</h1>
        <p>Browse available events, workshops, and travel bookings.</p>
      </div>
      <SignedInBar />
      <Err e={error} />
      {!data ? <CardSkeletonGrid count={6} /> : !data.results.length ? (
        <EmptyState icon="🎟️" title="No bookings available"
                    message="Check back later for upcoming events and travel slots." />
      ) : (
        <div className="bookings-grid">
          {data.results.map((b) => (
            <Link key={b.id} to={`/business/bookings/${b.id}`} className="booking-card card-reveal">
              <div className="image">
                {b.image
                  ? <img src={b.image} alt={b.title} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                  : <div className="no-image">🎟️</div>}
                {b.category_display && <span className="category-badge">{b.category_display}</span>}
              </div>
              <div className="body">
                <div className="title">{b.title}</div>
                <div className="meta">
                  {b.date_time && <span><i className="far fa-calendar-alt"></i> {fmtDate(b.date_time)}</span>}
                  {b.date_time && <span><i className="far fa-clock"></i> {fmtTime(b.date_time)}</span>}
                  {(b.venue || b.location) && <span><i className="fas fa-map-marker-alt"></i> {(b.venue || b.location)}</span>}
                </div>
                <div className="desc">{b.description || 'No description provided.'}</div>
                <div className="footer">
                  <span className="price">{fmtPrice(b.price)}</span>
                  <span className="btn-book">Book →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
      <div className="mt-md"><Link to="/business" className="btn btn-secondary">← Back to Business</Link></div>
    </div>
  </>)
}

export function BookingDetail() {
  const { id } = useParams()
  const prefill = usePrefill()
  const { data, error } = useCachedData<BookingItem>(`booking-${id}`, () => apiBooking(Number(id)))
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <PageLoading label="Opening booking…" />
  const venue = data.venue || data.location
  return (<>
    <div className="booking-detail-page">
      <Link to="/business/bookings" className="back-link"><i className="fas fa-arrow-left"></i> Back to Bookings</Link>
      <div className="detail-card card-reveal">
        <div className="detail-image">
          {data.image
            ? <img src={data.image} alt={data.title} onError={(e) => { e.currentTarget.style.display = 'none' }} />
            : <div className="no-image">🎟️</div>}
        </div>
        <div className="detail-body">
          <span className="category">{data.category_display || 'Booking'}</span>
          <h1>{data.title}</h1>
          <div className="meta-list">
            {data.date_time && <span><i className="far fa-calendar-alt"></i> {new Date(data.date_time).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>}
            {data.date_time && <span><i className="far fa-clock"></i> {fmtTime(data.date_time)}</span>}
            {venue && <span><i className="fas fa-map-marker-alt"></i> {venue}</span>}
            <span><i className="fas fa-ticket-alt"></i> {data.available} left</span>
          </div>
          <div className="big-price">{fmtPrice(data.price)}</div>
          <p className="description">{data.description || 'No description provided.'}</p>
          {data.instructions && (
            <div className="instructions"><strong>📌 Important:</strong> {data.instructions}</div>
          )}
          {data.available > 0 ? (
            <OrderForm
              action={`/business/bookings/${data.id}/`}
              prefix="booker"
              price={Number(data.price)}
              maxQty={data.available}
              submitLabel={Number(data.price) === 0 ? 'Book for free' : 'Continue to payment'}
              prefill={prefill}
            />
          ) : (
            <div className="instructions"><strong>Sold out.</strong> This booking is no longer available.</div>
          )}
        </div>
      </div>
    </div>
  </>)
}

export function SellableForms() {
  const { data, error } = useCachedData<{ results: SellableForm[] }>('sellable-forms', apiSellableForms)
  return (<>
    <div className="forms-page">
      <div className="forms-hero">
        <span className="hero-badge">Paid Forms</span>
        <h1>📄 Forms &amp; Registration</h1>
        <p>Purchase access to registration forms and applications.</p>
      </div>
      <SignedInBar />
      <Err e={error} />
      {!data ? <CardSkeletonGrid count={6} /> : !data.results.length ? (
        <EmptyState icon="📄" title="No forms available"
                    message="Check back later for available forms." />
      ) : (
        <div className="forms-grid">
          {data.results.map((x) => (
            <Link key={x.id} to={`/business/forms/${x.id}`} className="form-card card-reveal">
              {x.image ? (
                <div className="form-card-image">
                  <img src={x.image} alt={x.title} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                </div>
              ) : (
                <div className="icon">📄</div>
              )}
              <div className="title">{x.title}</div>
              <div className="desc">{x.description || 'Click to purchase and get access.'}</div>
              <div className="price">{fmtPrice(x.price)}</div>
              <span className="btn-buy">Purchase →</span>
              <div className="methods">Secure payment via Paystack</div>
            </Link>
          ))}
        </div>
      )}
      <div className="mt-md"><Link to="/business" className="btn btn-secondary">← Back to Business</Link></div>
    </div>
  </>)
}

export function SellableFormDetail() {
  const { id } = useParams()
  const prefill = usePrefill()
  const { data, error } = useCachedData<{ results: SellableForm[] }>('sellable-forms', apiSellableForms)
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <PageLoading label="Opening form…" />
  const form = data.results.find((x) => x.id === Number(id))
  if (!form) return (<>
    <div className="form-detail-page">
      <Link to="/business/forms" className="back-link"><i className="fas fa-arrow-left"></i> Back to Forms</Link>
      <EmptyState icon="📄" title="Form not found" message="This form is no longer available. Browse the other forms instead.">
        <Link to="/business/forms" className="btn btn-primary btn-sm">← All Forms</Link>
      </EmptyState>
    </div>
  </>)
  return (<>
    <div className="form-detail-page">
      <Link to="/business/forms" className="back-link"><i className="fas fa-arrow-left"></i> Back to Forms</Link>
      <div className="detail-card card-reveal">
        <div className="detail-image">
          {form.image
            ? <img src={form.image} alt={form.title} onError={(e) => { e.currentTarget.style.display = 'none' }} />
            : <div className="no-image">📄</div>}
        </div>
        <div className="detail-body">
          <span className="category">Paid Form</span>
          <h1>{form.title}</h1>
          <div className="big-price">{fmtPrice(form.price)}</div>
          <p className="description">{form.description || 'Click to purchase and get access.'}</p>
          <OrderForm
            action={`/business/forms/${form.id}/purchase/`}
            prefix="buyer"
            price={Number(form.price)}
            submitLabel="Continue to payment"
            prefill={prefill}
          />
        </div>
      </div>
    </div>
  </>)
}
