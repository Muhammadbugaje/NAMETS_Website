import { Link, useParams } from 'react-router-dom'
import PageHero from '../components/PageHero'
import { useCachedData } from '../lib/cache'
import {
  apiBookings, apiFreeClaims, apiShopItem, apiSellableForms,
  BookingItem, SellableForm, ShopItem, ShopItemDetail,
} from '../lib/api'

const Err = ({ e }: { e: string }) => e ? <p className="text-danger">{e}</p> : null

export function ShopItemPage() {
  const { id } = useParams()
  const { data, error } = useCachedData<ShopItemDetail>(`shop-${id}`, () => apiShopItem(Number(id)))
  if (error) return <p className="text-danger">{error}</p>
  if (!data) return <p>Loading…</p>
  return (<>
    <PageHero badge="NAMETS Shop" title={data.name} subtitle={`₦${Number(data.price).toLocaleString()} · ${data.stock} in stock`} />
    <div className="glass-card card-reveal" style={{ maxWidth: 560 }}>
      {data.image && <img className="card-img" src={data.image} alt={data.name} />}
      <div className="card-body">
        <p className="card-desc">{data.description}</p>
        <a href={`/business/shop/checkout/${data.id}/`} className="btn btn-primary">
          {data.is_free ? 'Claim this item' : 'Buy now'}
        </a>
      </div>
    </div>
    <div className="mt-md"><Link to="/business" className="btn btn-secondary">← Back to Business</Link></div>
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
            </div>
            <div className="card-footer">
              <a href={`/business/bookings/checkout/${b.id}/`} className="btn btn-primary btn-sm">Book</a>
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}

export function SellableForms() {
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
            </div>
            <div className="card-footer">
              <a href={`/business/forms/purchase/${x.id}/`} className="btn btn-primary btn-sm">Purchase</a>
            </div>
          </div>
        ))}
      </div>
    )}
  </>)
}
