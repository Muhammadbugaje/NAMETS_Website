import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import { useAuth } from '../lib/auth'
import {
  apiBookings, apiFreeClaims, apiProfile, apiShopItem, apiSellableForms,
  BookingItem, SellableForm, ShopItem, ShopItemDetail,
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
  const csrf = useCsrf()
  const [qty, setQty] = useState(1)
  const total = price * Math.max(1, qty || 1)
  return (
    <form method="post" action={action} className="order-form">
      <input type="hidden" name="csrfmiddlewaretoken" value={csrf} />
      <div className="auth-field">
        <label htmlFor={`of-${prefix}-name`}>Full name</label>
        <input id={`of-${prefix}-name`} name={`${prefix}_name`} required autoComplete="name"
               defaultValue={prefill.name} placeholder="Your full name" />
      </div>
      <div className="auth-field">
        <label htmlFor={`of-${prefix}-email`}>Email address</label>
        <input id={`of-${prefix}-email`} type="email" name={`${prefix}_email`} required autoComplete="email"
               defaultValue={prefill.email} placeholder="you@example.com" />
      </div>
      <div className="auth-field">
        <label htmlFor={`of-${prefix}-phone`}>Phone number</label>
        <input id={`of-${prefix}-phone`} name={`${prefix}_phone`} autoComplete="tel"
               defaultValue={prefill.phone} placeholder="08012345678" />
      </div>
      <div className="auth-field" style={{ maxWidth: 170 }}>
        <label htmlFor={`of-${prefix}-qty`}>Quantity</label>
        <input id={`of-${prefix}-qty`} type="number" name="quantity" required min={1}
               max={maxQty} defaultValue={1} value={qty}
               onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
      </div>
      <div className="order-form-foot">
        {price > 0
          ? <strong>Total: ₦{total.toLocaleString()}</strong>
          : <strong>Free</strong>}
        <button type="submit" className="btn btn-primary">{submitLabel}</button>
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
  const [prefill, setPrefill] = useState<Prefill>({ name: '', email: '', phone: '' })
  useEffect(() => {
    if (!user) return
    apiProfile().then((d) => setPrefill({
      name: d.profile.full_name || '',
      email: d.profile.email || user.email || '',
      phone: d.profile.phone_number || '',
    })).catch(() => {})
  }, [user])
  return prefill
}

export function ShopItemPage() {
  const { id } = useParams()
  const prefill = usePrefill()
  const { data, error } = useCachedData<ShopItemDetail>(`shop-${id}`, () => apiShopItem(Number(id)))
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>
  return (<>
    <PageHero badge="NAMETS Shop" title={data.name} subtitle={`₦${Number(data.price).toLocaleString()} · ${data.stock} in stock`} />
    <div className="glass-card card-reveal shop-detail-card">
      {data.image && <img className="detail-img" src={data.image} alt={data.name} />}
      <div className="card-body">
        <p className="card-desc">{data.description}</p>
        <OrderForm
          action={`/business/shop/${data.id}/`}
          prefix="buyer"
          price={Number(data.price)}
          maxQty={data.stock}
          submitLabel={data.is_free ? 'Claim this item' : 'Continue to payment'}
          prefill={prefill}
        />
      </div>
    </div>
    <div className="btn-row mt-md"><Link to="/business" className="btn btn-secondary">← Back to Business</Link></div>
  </>)
}

function ItemGrid({ items, href }: { items: ShopItem[]; href: (x: ShopItem) => string }) {
  if (!items.length) return <div className="empty-state glass"><span className="empty-state-icon">🛒</span><h3>Nothing available right now</h3></div>
  return (
    <div className="card-grid-2">
      {items.map((x) => (
        <div key={x.id} className="glass-card hover-lift card-reveal">
          {x.image && <img className="card-img" src={x.image} alt={x.name} onError={(e) => { e.currentTarget.style.display = 'none' }} />}
          <div className="card-body">
            <h3 className="card-title">{x.name}</h3>
            <p className="card-desc">{x.description}</p>
          </div>
          <div className="card-footer"><a href={href(x)} className="btn btn-primary btn-sm">Open</a></div>
        </div>
      ))}
    </div>
  )
}

export function FreeClaims() {
  const { data, error } = useCachedData<{ results: ShopItem[] }>('free-claims', apiFreeClaims)
  return (<>
    <PageHero badge="NAMETS Shop" title="Free Claims" subtitle="Items you can claim at no cost." />
    <Err e={error} />
    {!data ? <p>Loading…</p> : <ItemGrid items={data.results} href={(x) => `/app/business/shop/${x.id}`} />}
  </>)
}

export function Bookings() {
  const prefill = usePrefill()
  const { data, error } = useCachedData<{ results: BookingItem[] }>('bookings', apiBookings)
  return (<>
    <PageHero badge="NAMETS Business" title="Bookings" subtitle="Reserve your spot for NAMETS programs." />
    <Err e={error} />
    {!data ? <p>Loading…</p> : (
      <div className="card-grid-2">
        {data.results.map((b) => (
          <div key={b.id} className="glass-card hover-lift card-reveal">
            {b.image && <img className="card-img" src={b.image} alt={b.title} />}
            <div className="card-body">
              <span className="card-meta">{b.date_time ? new Date(b.date_time).toLocaleString() : ''} · {b.available} left</span>
              <h3 className="card-title">{b.title}</h3>
              <p className="card-desc">{b.description}</p>
              <p className="card-meta">₦{Number(b.price).toLocaleString()}</p>
              <details className="bk-details mt-md">
                <summary className="btn btn-primary btn-sm">Book this spot</summary>
                <OrderForm
                  action={`/business/bookings/${b.id}/`}
                  prefix="booker"
                  price={Number(b.price)}
                  maxQty={b.available}
                  submitLabel={Number(b.price) === 0 ? 'Book for free' : 'Continue to payment'}
                  prefill={prefill}
                />
              </details>
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}

export function SellableForms() {
  const prefill = usePrefill()
  const { data, error } = useCachedData<{ results: SellableForm[] }>('sellable-forms', apiSellableForms)
  return (<>
    <PageHero badge="NAMETS Business" title="Forms" subtitle="Purchase official NAMETS forms." />
    <Err e={error} />
    {!data ? <p>Loading…</p> : (
      <div className="card-grid-2">
        {data.results.map((x) => (
          <div key={x.id} className="glass-card hover-lift card-reveal">
            <div className="card-body">
              <h3 className="card-title">{x.title}</h3>
              <p className="card-desc">{x.description}</p>
              <p className="card-meta">₦{Number(x.price).toLocaleString()}</p>
              <details className="bk-details mt-md">
                <summary className="btn btn-primary btn-sm">Purchase form</summary>
                <OrderForm
                  action={`/business/forms/${x.id}/purchase/`}
                  prefix="buyer"
                  price={Number(x.price)}
                  submitLabel="Continue to payment"
                  prefill={prefill}
                />
              </details>
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}
