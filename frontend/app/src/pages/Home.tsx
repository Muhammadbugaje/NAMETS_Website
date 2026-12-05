import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiHome, HomePayload } from '../lib/api'

const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const

export default function Home() {
  const [data, setData] = useState<HomePayload | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    apiHome().then(setData).catch((e) => setError(String(e)))
  }, [])

  return (
    <>
      {data?.hero_slides?.length ? (
        <section className="hero-section">
          <h1 className="hero-title">{data.hero_slides[0].title}</h1>
          <p className="hero-subtitle text-muted">{data.hero_slides[0].subtitle}</p>
          <div className="hero-actions">
            {data.hero_slides[0].primary_text && (
              <a className="btn btn-primary btn-lg" style={{ borderRadius: 13 }}
                 href={data.hero_slides[0].primary_url}>{data.hero_slides[0].primary_text}</a>
            )}
            {data.hero_slides[0].secondary_text && (
              <a className="btn btn-secondary btn-lg" style={{ borderRadius: 13 }}
                 href={data.hero_slides[0].secondary_url}>{data.hero_slides[0].secondary_text}</a>
            )}
          </div>
        </section>
      ) : (
        <section className="hero-section">
          <div className="hero-geo" aria-hidden="true"></div>
          <div className="hero-geo-2" aria-hidden="true"></div>
          <h1 className="hero-title">Welcome to <span className="text-accent">NAMETS</span></h1>
          <p className="hero-subtitle text-muted">
            National Association of Muslim Engineering and Technology Students.
            The university-based Islamic student association fostering community,
            knowledge, and faith on the campus of Ahmadu Bello University.
          </p>
          <div className="hero-actions">
            <Link to="/events" className="btn btn-primary btn-lg" style={{ borderRadius: 13 }}>View Events</Link>
            <a href="/community/about/" className="btn btn-secondary btn-lg" style={{ borderRadius: 13 }}>About Us</a>
          </div>
        </section>
      )}

      {error && <p className="text-danger">{error}</p>}

      {data?.prayer && (
        <section className="prayer-strip glass-card">
          <strong>Today&apos;s Prayer Times</strong>
          <div className="prayer-times-row">
            {PRAYERS.map((p) => (
              <span key={p} className="prayer-time">
                <span className="prayer-name">{p}</span>
                <span className="prayer-clock">{data.prayer![p]}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {!!data?.pinned_announcements.length && (
        <>
          <div className="section-heading reveal">
            <h2>Announcements</h2><div className="section-heading-line"></div>
          </div>
          <div className="card-grid-1">
            {data.pinned_announcements.map((a) => (
              <div key={a.id} className="glass-card hover-lift card-reveal">
                <div className="card-body">
                  <h3 className="card-title"><a href={`/communications/announcements/${a.slug}/`}>{a.title}</a></h3>
                  <p className="card-desc">{a.content.replace(/<[^>]+>/g, ' ').slice(0, 180)}</p>
                </div>
                <div className="card-footer">
                  <a href={`/communications/announcements/${a.slug}/`} className="btn btn-primary btn-sm">Read More</a>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-md"><Link to="/announcements" className="btn btn-link">View All Announcements →</Link></div>
        </>
      )}

      {!!data?.upcoming_events.length && (
        <>
          <div className="section-heading reveal">
            <h2>Upcoming Events</h2><div className="section-heading-line"></div>
          </div>
          <div className="card-grid-2">
            {data.upcoming_events.map((e) => (
              <div key={e.id} className="glass-card hover-lift card-reveal-s">
                <div className="card-body">
                  <span className="card-meta">{new Date(e.start_datetime).toLocaleDateString()}</span>
                  <h3 className="card-title"><a href={`/events/${e.slug}/`}>{e.title}</a></h3>
                  <p className="card-desc"><i className="fas fa-location-dot"></i> {e.location}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-md"><Link to="/events" className="btn btn-link">View All Events →</Link></div>
        </>
      )}

      <section className="split-banner academic">
        <div className="split-inner">
          <div className="split-text" data-emoji="📚">
            <span className="split-eyebrow">📚 Academic Excellence</span>
            <h2 className="split-title">Balance University Success<br />with Spiritual Growth</h2>
            <p className="split-desc">
              Peer-led tutorials, structured Islamiyya classes, practice tests,
              an e-library, and competition results.
            </p>
            <div className="split-pills">
              <span className="split-pill"><i className="fas fa-book"></i> Tutorials</span>
              <span className="split-pill"><i className="fas fa-mosque"></i> Islamiyya</span>
              <span className="split-pill"><i className="fas fa-brain"></i> CBT Tests</span>
              <span className="split-pill"><i className="fas fa-trophy"></i> Competitions</span>
              <span className="split-pill"><i className="fas fa-book-open"></i> Library</span>
            </div>
            <a href="/academics/" className="split-cta">Explore Academics <i className="fas fa-arrow-right"></i></a>
          </div>
          <div className="split-visual"><span className="visual-emoji">📚</span></div>
        </div>
      </section>

      <section className="split-banner business">
        <div className="split-inner">
          <div className="split-visual"><span className="visual-emoji">🛒</span></div>
          <div className="split-text" data-emoji="🛒">
            <span className="split-eyebrow">🛒 Business &amp; Services</span>
            <h2 className="split-title">Everything NAMETS Offers,<br />In One Place</h2>
            <p className="split-desc">
              Browse our shop, claim free items, book events, purchase forms,
              support our mission, and track your orders.
            </p>
            <div className="split-pills">
              <span className="split-pill"><i className="fas fa-shopping-bag"></i> Shop</span>
              <span className="split-pill"><i className="fas fa-gift"></i> Free Claims</span>
              <span className="split-pill"><i className="fas fa-ticket-alt"></i> Bookings</span>
              <span className="split-pill"><i className="fas fa-hand-holding-heart"></i> Donations</span>
            </div>
            <a href="/business/" className="split-cta">Visit Business Hub <i className="fas fa-arrow-right"></i></a>
          </div>
        </div>
      </section>
    </>
  )
}
