import { FormEvent, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { HomePayload, apiHome } from '../lib/api'
import { useCachedData } from '../lib/cache'

const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const

/* A small, deterministic Quran card (same markup/classes as the partial). */
const REFS: [number, number][] = [
  [2, 286], [3, 139], [13, 28], [65, 3], [94, 6], [103, 3], [39, 53], [2, 152],
]

function QuranSection() {
  const [verse, setVerse] = useState<{ arabic: string; translation: string; reference: string } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const day = Math.floor(Date.now() / 86400000)
    const [surah] = REFS[day % REFS.length]
    fetch(`https://api.alquran.cloud/v1/ayah/${surah}:${REFS[day % REFS.length][1]}/editions/quran-uthmani,en.asad`)
      .then((r) => r.json())
      .then((j) => {
        const [ar, en] = j.data
        const su = ar.surah || {}
        setVerse({
          arabic: ar.text,
          translation: (en || ar).text,
          reference: `${su.englishName || 'Quran'} ${su.number || ''}:${ar.numberInSurah}`,
        })
      })
      .catch((e) => { console.error('quran-widget', e); setFailed(true) })
  }, [])

  if (failed) return null
  return (
    <section className="namets-quran-section" id="nametsQuranSection">
      <div className="namets-qs-inner">
        <div className="namets-qs-header">
          <span className="namets-qs-eyebrow">Verse of the Day</span>
          <h2 className="namets-qs-title">Guided by the Quran</h2>
        </div>
        <div className="namets-qs-card">
          {!verse ? (
            <div className="namets-qs-skeleton">
              <div className="namets-sk-line namets-sk-arabic"></div>
              <div className="namets-sk-line namets-sk-trans"></div>
              <div className="namets-sk-line namets-sk-cite"></div>
            </div>
          ) : (
            <div className="namets-qs-content" style={{ display: 'flex' }}>
              <div className="namets-qs-ornament">❧</div>
              <div className="namets-qs-quran">
                <div className="namets-qs-arabic" dir="rtl">{verse.arabic}</div>
                <div className="namets-qs-translation">{verse.translation}</div>
                <div className="namets-qs-reference">{verse.reference}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function SubscribeCard() {
  const [email, setEmail] = useState('')
  const [prefs, setPrefs] = useState({ notify_announcements: true, notify_events: true, notify_prayer_changes: false })
  const [message, setMessage] = useState('')

  function cookie(name: string): string {
    const m = document.cookie.match(new RegExp('(^|; )' + name + '=([^;]*)'))
    return m ? decodeURIComponent(m[2]) : ''
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const body = new URLSearchParams({
      email,
      notify_announcements: String(prefs.notify_announcements),
      notify_events: String(prefs.notify_events),
      notify_prayer_changes: String(prefs.notify_prayer_changes),
    })
    const res = await fetch('/communications/subscribe/', {
      method: 'POST',
      headers: { 'X-CSRFToken': cookie('csrftoken') },
      body,
      redirect: 'manual',
    })
    setMessage(res.status === 429
      ? 'Too many attempts. Please wait a few minutes and try again.'
      : 'Thanks! Check your inbox to confirm your subscription.')
    setEmail('')
  }

  return (
    <div className="home-subscription reveal">
      <div className="glass-card subscription-card">
        <h2 className="section-title">Stay Updated</h2>
        <p className="subscription-intro">Subscribe to receive notifications about announcements, events, and prayer time changes.</p>
        <form onSubmit={submit} className="subscription-form" id="homeSubscribeForm">
          <div className="form-row">
            <input type="email" name="email" placeholder="Your email address" required
                   className="subscription-input" value={email}
                   onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" className="btn btn-primary">Subscribe</button>
          </div>
          <div className="preferences">
            <label className="checkbox-label">
              <input type="checkbox" checked={prefs.notify_announcements}
                     onChange={(e) => setPrefs({ ...prefs, notify_announcements: e.target.checked })} /> Announcements
            </label>
            <label className="checkbox-label">
              <input type="checkbox" checked={prefs.notify_events}
                     onChange={(e) => setPrefs({ ...prefs, notify_events: e.target.checked })} /> Events
            </label>
            <label className="checkbox-label">
              <input type="checkbox" checked={prefs.notify_prayer_changes}
                     onChange={(e) => setPrefs({ ...prefs, notify_prayer_changes: e.target.checked })} /> Prayer time changes
            </label>
          </div>
        </form>
        {message && <p className="subscription-note">{message}</p>}
        <p className="subscription-note">We respect your privacy. <a href="/communications/unsubscribe/" style={{ color: '#a89008', textDecoration: 'underline' }}><b>Unsubscribe</b></a> at any time.</p>
      </div>
    </div>
  )
}

export default function Home() {
  const { data, error } = useCachedData<HomePayload>('home', apiHome)

  return (
    <>
      {data?.hero_slides?.length ? (
        <section className="hero-carousel" id="heroCarousel">
          <div className="hero-track">
            <div className="hero-slide active">
              {data.hero_slides[0].desktop_image && (
                <img className="hero-bg"
                     src={data.hero_slides[0].desktop_image}
                     srcSet={data.hero_slides[0].mobile_image
                       ? `${data.hero_slides[0].mobile_image} 720w, ${data.hero_slides[0].desktop_image} 1920w`
                       : undefined}
                     sizes="100vw" alt={data.hero_slides[0].title || 'Hero slide'}
                     onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
              )}
              <div className="hero-overlay"></div>
              <div className="hero-inner">
                <div className="hero-content">
                  {data.hero_slides[0].title && <h1 className="hero-title">{data.hero_slides[0].title}</h1>}
                  {data.hero_slides[0].subtitle && <p className="hero-subtitle">{data.hero_slides[0].subtitle}</p>}
                  {(data.hero_slides[0].primary_text || data.hero_slides[0].secondary_text) && (
                    <div className="hero-actions">
                      {data.hero_slides[0].primary_text && (
                        <a href={data.hero_slides[0].primary_url} className="hero-btn primary">
                          <span>{data.hero_slides[0].primary_text}</span><i className="fas fa-arrow-right"></i>
                        </a>
                      )}
                      {data.hero_slides[0].secondary_text && (
                        <a href={data.hero_slides[0].secondary_url} className="hero-btn ghost">
                          <span>{data.hero_slides[0].secondary_text}</span><i className="fas fa-arrow-right"></i>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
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
            <a href="/app/about" className="btn btn-secondary btn-lg" style={{ borderRadius: 13 }}>About Us</a>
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
          <div className="section-heading reveal"><h2>Announcements</h2><div className="section-heading-line"></div></div>
          <div className="card-grid-1">
            {data.pinned_announcements.map((a) => (
              <div key={a.id} className="glass-card hover-lift card-reveal">
                <div className="card-body">
                  <h3 className="card-title"><Link to={`/announcements/${a.slug}`}>{a.title}</Link></h3>
                  <p className="card-desc">{a.content.replace(/<[^>]+>/g, ' ').slice(0, 180)}</p>
                </div>
                <div className="card-footer">
                  <Link to={`/announcements/${a.slug}`} className="btn btn-primary btn-sm">Read More</Link>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-md"><Link to="/announcements" className="btn btn-link">View All Announcements →</Link></div>
        </>
      )}

      {!!data?.upcoming_events.length && (
        <>
          <div className="section-heading reveal"><h2>Upcoming Events</h2><div className="section-heading-line"></div></div>
          <div className="card-grid-2">
            {data.upcoming_events.map((e) => (
              <div key={e.id} className="glass-card hover-lift card-reveal-s">
                <div className="card-body">
                  <span className="card-meta">{new Date(e.start_datetime).toLocaleDateString()}</span>
                  <h3 className="card-title"><Link to={`/events/${e.slug}`}>{e.title}</Link></h3>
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
            <p className="split-desc">Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.</p>
            <div className="split-pills">
              <span className="split-pill"><i className="fas fa-book"></i> Tutorials</span>
              <span className="split-pill"><i className="fas fa-mosque"></i> Islamiyya</span>
              <span className="split-pill"><i className="fas fa-brain"></i> CBT Tests</span>
              <span className="split-pill"><i className="fas fa-trophy"></i> Competitions</span>
              <span className="split-pill"><i className="fas fa-book-open"></i> Library</span>
            </div>
            <Link to="/academics" className="split-cta">Explore Academics <i className="fas fa-arrow-right"></i></Link>
          </div>
          <div className="split-visual"><span className="visual-emoji">📚</span></div>
        </div>
      </section>

      <QuranSection />

      <section className="split-banner business">
        <div className="split-inner">
          <div className="split-visual"><span className="visual-emoji">🛒</span></div>
          <div className="split-text" data-emoji="🛒">
            <span className="split-eyebrow">🛒 Business &amp; Services</span>
            <h2 className="split-title">Everything NAMETS Offers,<br />In One Place</h2>
            <p className="split-desc">Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.</p>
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

      {!!data?.upcoming_sessions.length && (
        <>
          <div className="section-heading reveal"><h2>Upcoming Tutorials &amp; Islamiyya</h2><div className="section-heading-line"></div></div>
          <div className="glass session-list card-reveal" style={{ padding: '20px 24px' }}>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.upcoming_sessions.map((s) => (
                <li key={s.id} style={{ fontSize: 14, color: '#1A1A1A' }}>
                  <strong>{s.date}</strong> – {s.course} at {s.location}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-md"><Link to="/academics" className="btn btn-link">View All Academics →</Link></div>
        </>
      )}

      {!!data?.recent_lost_found.length && (
        <>
          <div className="section-heading reveal"><h2>Recently Lost &amp; Found</h2><div className="section-heading-line"></div></div>
          <div className="card-grid-1">
            {data.recent_lost_found.map((i) => (
              <div key={i.id} className="glass-card hover-lift card-reveal" style={{ maxWidth: 300 }}>
                {i.image && <img className="card-img" src={i.image} alt={i.title} style={{ borderRadius: '14px 14px 0 0' }} onError={(ev) => { ev.currentTarget.style.display = 'none' }} />}
                <div className="card-body">
                  <span className={`badge badge-${i.status}`}>{i.status_display}</span>
                  <h3 className="card-title">{i.title}</h3>
                  <p className="card-desc">{i.description?.slice(0, 90)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-md"><Link to="/lostfound" className="btn btn-link">View All Items →</Link></div>
        </>
      )}

      {!!data?.active_campaigns.length && (
        <>
          <div className="section-heading reveal"><h2>Support Our Causes</h2><div className="section-heading-line"></div></div>
          <div className="card-grid-1">
            {data.active_campaigns.map((c) => (
              <div key={c.id} className="fr-donation-card glass-card hover-lift card-reveal" style={{ maxWidth: 300 }}>
                <div className="card-body">
                  <h3 className="card-title">{c.title}</h3>
                  <p className="card-desc">{c.description?.slice(0, 120)}</p>
                  <a href="/business/donations/" className="btn btn-primary btn-sm">Learn More</a>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-md"><a href="/business/donations/" className="btn btn-link">View All Donations →</a></div>
        </>
      )}

      {data?.featured_patron && (
        <>
          <div className="section-heading reveal"><h2>Our Patrons</h2><div className="section-heading-line"></div></div>
          <div className="glass-card hover-lift card-reveal" style={{ maxWidth: 480 }}>
            {data.featured_patron.image && (
              <img className="card-img" src={data.featured_patron.image} alt={data.featured_patron.name} style={{ borderRadius: '14px 14px 0 0' }} onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
            )}
            <div className="card-body">
              <h3 className="card-title">{data.featured_patron.name}</h3>
              <p className="card-meta" style={{ marginBottom: 8 }}>{data.featured_patron.designation}</p>
              <p className="card-desc">{data.featured_patron.bio?.slice(0, 140)}</p>
              <div style={{ marginTop: 16 }}><Link to="/patrons" className="btn btn-primary btn-sm">View All Patrons</Link></div>
            </div>
          </div>
        </>
      )}

      <div className="explore-strip-bottom">
        <div className="explore-label">Explore NAMETS</div>
        <div className="explore-mini-grid">
          {[
            ['📚', 'green', 'Academics', 'Tutorials · Islamiyya · CBT', '/app/academics'],
            ['📖', 'teal', 'Library', 'Books · References · Digital', '/academics/library/'],
            ['🛒', 'gold', 'Business', 'Shop · Forms · Bookings', '/business/'],
            ['📅', 'blue', 'Events', 'Workshops · Lectures', '/app/events'],
            ['👥', 'purple', 'Community', 'Executives · Patrons', '/app/about'],
            ['🔍', 'red', 'Track Order', 'Look up · Download QR', '/business/guest-lookup/'],
          ].map(([icon, tone, title, sub, href]) => (
            <a key={title} href={href} className="explore-mini">
              <div className={`em-icon ${tone}`}>{icon}</div>
              <div className="em-body">
                <div className="em-title">{title}</div>
                <div className="em-sub">{sub}</div>
              </div>
              <i className="fas fa-arrow-right em-arrow"></i>
            </a>
          ))}
        </div>
      </div>

      {!!data?.recent_gallery_images.length && (
        <section className="home-gallery reveal">
          <h2 className="section-title">Recent Moments</h2>
          <div className="gallery-swiper" style={{ display: 'flex', gap: 16, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 8 }}>
            {data.recent_gallery_images.map((g) => (
              <figure key={g.id} style={{ minWidth: 280, scrollSnapAlign: 'start', margin: 0 }}>
                <img src={g.image} alt={g.caption || g.gallery} style={{ width: '100%', borderRadius: 14 }} onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
                {g.caption && <figcaption className="slide-caption">{g.caption}</figcaption>}
              </figure>
            ))}
          </div>
          <div className="text-center mt-md"><Link to="/gallery" className="btn btn-link">View Full Gallery →</Link></div>
        </section>
      )}

      <SubscribeCard />
    </>
  )
}
