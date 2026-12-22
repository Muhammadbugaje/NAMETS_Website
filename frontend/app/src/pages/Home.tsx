import { FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { HomePayload, MosqueBrief, PublishedCertificate, apiBlob, apiHome, certificateDownloadUrl, downloadBlob } from '../lib/api'
import { useCachedData } from '../lib/cache'
import { apiIslam } from '../lib/islam'
import IslamBand from '../components/IslamBand'
import PageLoading from '../components/PageSkeleton'
import PdfPreviewModal from '../components/PdfPreviewModal'

/* A small, deterministic Quran card. The ayah comes from our own imported
   corpus (same origin, same citation as the reader) rather than a third-party
   widget API — one less network hop and nothing to break at the edge. */
const REFS: [number, number][] = [
  [2, 286], [3, 139], [13, 28], [65, 3], [94, 6], [103, 3], [39, 53], [2, 152],
]

function ayahOfTheDay() {
  const day = Math.floor(Date.now() / 86400000)
  return REFS[day % REFS.length]
}

function QuranSection() {
  const [surah, ayah] = ayahOfTheDay()
  const { data: verse, error } = useCachedData(`islam:votd:${surah}:${ayah}`, () => apiIslam.ayah(surah, ayah))

  if (error) return null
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
                <div className="namets-qs-arabic" dir="rtl">{verse.text_uthmani}</div>
                <div className="namets-qs-translation">
                  {verse.translations?.[0]?.text ?? 'No translation available'}
                </div>
                <div className="namets-qs-reference">
                  Quran {verse.surah}:{verse.number}
                  {verse.translations?.[0]?.name && ` · ${verse.translations?.[0]?.name}`}
                </div>
                </div>
                <Link to={`/islam/quran/${verse.surah}?ayah=${verse.number}`} className="namets-qs-reference" style={{ display: 'inline-block', marginTop: 6, fontWeight: 600 }}>
                  Read in the Islam Center →
                </Link>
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
        <p className="subscription-note">We respect your privacy. <Link to="/unsubscribe" style={{ color: '#a89008', textDecoration: 'underline' }}><b>Unsubscribe</b></Link> at any time.</p>
      </div>
    </div>
  )
}



/** Map legacy Django hero/explore links onto current SPA routes so showcase
 *  buttons never bounce visitors onto the old styled Django pages. Returns
 *  null for genuinely external/functional Django URLs (checkout, order
 *  tracking, the Exco portal), which stay as plain anchors. */
const LEGACY_PREFIXES: [string, string][] = [
  ['/communications/prayer-times', '/prayer-times'],
  ['/communications/announcements', '/announcements'],
  ['/communications/magazine', '/magazines'],
  ['/communications/articles', '/articles'],
  ['/communications/mosque-info', '/mosque'],
  ['/communications/mosque', '/mosque'],
  ['/community/executives', '/executives'],
  ['/community/patrons', '/patrons'],
  ['/community/developers', '/developers'],
  ['/community/questions', '/questions'],
  ['/community/ask', '/ask'],
  ['/community/about', '/about'],
  ['/academics/library', '/academics/library'],
  ['/academics/tutorials', '/academics/tutorials'],
  ['/academics/islamiyya', '/academics/islamiyya'],
  ['/academics/exams', '/academics/exams'],
  ['/academics/cbt', '/academics/cbt'],
  ['/academics/courses', '/academics/courses'],
  ['/business/free-claims', '/business/free-claims'],
  ['/business/bookings', '/business/bookings'],
  ['/business/forms', '/business/forms'],
  ['/business/donations', '/donations'],
  ['/accounts/namets-exco', '/login'],
  ['/accounts/login', '/login'],
  ['/accounts/signup', '/signup'],
  ['/accounts/register', '/signup'],
  ['/django-home', '/'],
]
const SPA_PREFIXES = [
  '/about', '/announcements', '/events', '/academics', '/lostfound', '/business',
  '/questions', '/ask', '/gallery', '/mosque', '/prayer-times', '/articles',
  '/magazines', '/patrons', '/executives', '/developers', '/contact', '/guide',
  '/dashboard', '/login', '/signup', '/forgot-password', '/reset-password',
  '/donations', '/resources', '/competition-results', '/profile', '/settings', '/unsubscribe',
]
const EXTERNAL_DJANGO = [
  '/business/guest-lookup', '/business/shop/checkout', '/business/bookings/checkout',
  '/business/forms/checkout', '/business/paystack', '/paystack',
]

function certDate(value: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/* Public showcase: only approved certificates published by the ICT Officer
   appear here (see /api/v1/home published_certificates). */
function PublicCertificates({ items }: { items: PublishedCertificate[] }) {
  const [expanded, setExpanded] = useState(false)
  const [preview, setPreview] = useState<{ url: string; title: string } | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const urlRef = useRef('')

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
  }, [])

  function closePreview() {
    setPreview(null)
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = ''
    }
  }

  async function openPreview(item: PublishedCertificate) {
    if (busy) return
    setError('')
    setBusy(`view:${item.id}`)
    try {
      const blob = await apiBlob(item.preview_url)
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = URL.createObjectURL(blob)
      setPreview({ url: urlRef.current, title: `${item.title || 'Certificate'} — ${item.name}` })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this certificate.')
    } finally {
      setBusy('')
    }
  }

  async function download(item: PublishedCertificate) {
    if (busy) return
    setError('')
    setBusy(`dl:${item.id}`)
    try {
      downloadBlob(await apiBlob(certificateDownloadUrl(item.preview_url)), `${item.number}-certificate.pdf`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download this certificate.')
    } finally {
      setBusy('')
    }
  }

  const shown = expanded ? items : items.slice(0, 6)
  return (
    <>
      <section className="home-certs reveal" aria-labelledby="home-certs-title">
        <div className="section-heading reveal">
          <h2 id="home-certs-title">Certificates of Honour</h2>
          <div className="section-heading-line"></div>
        </div>
        <p className="home-certs-lead">
          Verified certificates of appreciation, service and leadership awarded by NAMETS to
          deserving members and published by the ICT Officer for the whole community to celebrate.
        </p>
        {error && (
          <p className="home-certs-error" role="alert">
            <i className="fas fa-triangle-exclamation" aria-hidden="true" /> {error}
          </p>
        )}
        <div className="home-certs-grid">
          {shown.map((c) => (
            <article
              key={c.id}
              className="home-cert-card"
              style={{
                ['--cert-paper' as string]: c.swatch?.paper || '#fbf7ec',
                ['--cert-accent' as string]: c.swatch?.accent || '#0f5132',
                ['--cert-gold' as string]: c.swatch?.gold || '#b28a3f',
                ['--cert-ink' as string]: c.swatch?.ink || '#17352b',
              }}
            >
              <div className="home-cert-paper">
                <span className="home-cert-seal" aria-hidden="true"><i className="fas fa-award" /></span>
                <span className="home-cert-kind">{c.category_label || 'Certificate'}</span>
                <h3>{c.title || c.award_title || 'Certificate of Honour'}</h3>
                <p className="home-cert-name">presented to</p>
                <p className="home-cert-recipient">{c.name}</p>
                {c.reason && <p className="home-cert-reason">“{c.reason}”</p>}
              </div>
              <div className="home-cert-meta">
                <span><i className="fas fa-certificate" aria-hidden="true" /> {c.number}</span>
                {c.issued_at && <span><i className="fas fa-calendar-day" aria-hidden="true" /> {certDate(c.issued_at)}</span>}
                {c.group_label && <span><i className="fas fa-users" aria-hidden="true" /> {c.group_label}</span>}
              </div>
              <div className="home-cert-actions">
                <button type="button" className="home-cert-btn primary" disabled={busy === `view:${c.id}`}
                        onClick={() => void openPreview(c)}>
                  <i className="fas fa-eye" aria-hidden="true" /> {busy === `view:${c.id}` ? 'Opening…' : 'View certificate'}
                </button>
                <button type="button" className="home-cert-btn" disabled={busy === `dl:${c.id}`}
                        onClick={() => void download(c)} aria-label={`Download ${c.name}'s certificate PDF`}>
                  <i className="fas fa-download" aria-hidden="true" /> {busy === `dl:${c.id}` ? 'Preparing…' : 'Download'}
                </button>
              </div>
            </article>
          ))}
        </div>
        {items.length > 6 && (
          <div className="home-certs-more">
            <button type="button" className="btn btn-link" onClick={() => setExpanded((v) => !v)}>
              {expanded ? 'Show fewer certificates' : `Show all ${items.length} published certificates`}
            </button>
          </div>
        )}
      </section>
      {preview && (
        <PdfPreviewModal
          title={preview.title}
          url={preview.url}
          filename="namets-certificate.pdf"
          onClose={closePreview}
        />
      )}
    </>
  )
}

function spaPath(raw?: string): string | null {
  if (!raw?.trim()) return null
  let parsed: URL
  try {
    const cleaned = raw.trim().startsWith('/') || /^https?:\/\//i.test(raw.trim())
      ? raw.trim()
      : '/' + raw.trim()
    parsed = new URL(cleaned, window.location.origin)
  } catch {
    return null
  }
  let url = parsed.pathname.replace(/\/+$/, '') || '/'
  const suffix = parsed.search || ''
  if (EXTERNAL_DJANGO.some((pre) => url === pre || url.startsWith(pre + '/'))) return null
  if (url === '/app' || url.startsWith('/app/')) url = url.slice(4) || '/'
  if (url.startsWith('/dashboard/')) return null
  for (const [from, to] of LEGACY_PREFIXES) {
    if (url === from || url.startsWith(from + '/')) {
      const mapped = to === '/' ? url.slice(from.length) || '/' : to + url.slice(from.length)
      return mapped + suffix
    }
  }
  if (SPA_PREFIXES.some((pre) => url === pre || url.startsWith(pre + '/'))) return url + suffix
  return null
}

function HeroButton({ url, className, children }: {
  url?: string
  className: string
  children: React.ReactNode
}) {
  const to = spaPath(url)
  if (to) return <Link to={to} className={className}>{children}</Link>
  if (url) return <a href={url} className={className}>{children}</a>
  return null
}

function HomeMosque({ mosque }: { mosque: MosqueBrief }) {
  const slides = (() => {
    const list: { id: string; url: string; caption: string }[] = []
    const seen = new Set<string>()
    const push = (id: string, url: string, caption: string) => {
      if (!url || seen.has(url)) return
      seen.add(url)
      list.push({ id, url, caption: caption || '' })
    }
    const cover = mosque.cover_url || mosque.photo
    if (cover) push('cover', cover, '')
    ;(mosque.slideshow?.length ? mosque.slideshow : mosque.photos || []).forEach((photo, index) => {
      push(`slide-${photo.id ?? index}`, photo.url, photo.caption)
    })
    return list
  })()
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (slides.length < 2 || paused) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setIdx((i) => (i + 1) % slides.length), 6000)
    return () => window.clearInterval(timer)
  }, [slides.length, paused])

  if (!slides.length || !mosque) return null
  const current = slides[Math.min(idx, slides.length - 1)]
  const href = mosque.url || '/mosque'
  const excerpt = (mosque.description || '').trim()
  const shortExcerpt = excerpt.length > 230 ? `${excerpt.slice(0, 227).trimEnd()}…` : excerpt

  return (
    <section className="home-mosque-showcase" aria-labelledby="home-mosque-title">
      <div className="home-mosque-copy">
        <span className="home-mosque-eyebrow"><i className="fas fa-mosque" aria-hidden="true" /> Engineering Mosque</span>
        <h2 id="home-mosque-title">A place of worship, learning and community</h2>
        <p>
          {shortExcerpt || 'The NAMETS Engineering Mosque hosts daily prayers, Jumu‘ah, Ramadan and community programmes for students and staff.'}
        </p>
        <div className="home-mosque-facts">
          {mosque.location && (
            <span><i className="fas fa-location-dot" aria-hidden="true" /> {mosque.location}</span>
          )}
          {mosque.imam_name && (
            <span><i className="fas fa-user-tie" aria-hidden="true" /> Imam: {mosque.imam_name}</span>
          )}
        </div>
        <Link to={href} className="home-mosque-cta">
          Visit the mosque page <i className="fas fa-arrow-right" aria-hidden="true" />
        </Link>
      </div>

      <article
        className="home-mosque-card"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="home-mosque-media">
          <Link to={href} className="home-mosque-media-link" aria-label="Open the Engineering Mosque page">
            {slides.map((slide, i) => (
              <img
                key={slide.id}
                src={slide.url}
                alt={slide.caption || 'The NAMETS Engineering Mosque'}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className={i === idx ? 'active' : ''}
                onError={(ev) => { ev.currentTarget.style.display = 'none' }}
              />
            ))}
            <span className="home-mosque-shade" aria-hidden="true" />
            <span className="home-mosque-tag"><i className="fas fa-mosque" aria-hidden="true" /> Mosque</span>
            {current?.caption && <span className="home-mosque-caption">{current.caption}</span>}
          </Link>
          {slides.length > 1 && (
            <>
              <button type="button" className="home-mosque-arrow prev" aria-label="Previous mosque photo"
                      onClick={() => setIdx((i) => (i - 1 + slides.length) % slides.length)}>
                <i className="fas fa-chevron-left" aria-hidden="true" />
              </button>
              <button type="button" className="home-mosque-arrow next" aria-label="Next mosque photo"
                      onClick={() => setIdx((i) => (i + 1) % slides.length)}>
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </button>
              <div className="home-mosque-dots" role="tablist" aria-label="Choose a mosque photo">
                {slides.map((slide, i) => (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={i === idx}
                    aria-label={`Photo ${i + 1} of ${slides.length}`}
                    className={i === idx ? 'active' : ''}
                    onClick={() => setIdx(i)}
                  />
                ))}
              </div>
            </>
          )}
        </div>
        <Link to={href} className="home-mosque-body">
          <strong>Engineering Mosque</strong>
          <span>{mosque.location || 'Ahmadu Bello University, Zaria'}</span>
          <em>View mosque details <i className="fas fa-arrow-right" aria-hidden="true" /></em>
        </Link>
      </article>
    </section>
  )
}

export default function Home() {
  const { data, error, loading } = useCachedData<HomePayload>('home', apiHome)
  const [heroIdx, setHeroIdx] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)

  useEffect(() => {
    const n = data?.hero_slides?.length ?? 0
    if (n < 2 || heroPaused) return
    // Respect users who prefer reduced motion: no auto-advance.
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setHeroIdx((i) => (i + 1) % n), 6000)
    return () => clearInterval(t)
  }, [data?.hero_slides?.length, heroPaused])

  return (
    <>
      {data?.hero_slides?.length ? (
        <section className="hero-carousel" id="heroCarousel" aria-roledescription="carousel"
                 aria-label="Featured highlights"
                 onMouseEnter={() => setHeroPaused(true)} onMouseLeave={() => setHeroPaused(false)}
                 onFocus={() => setHeroPaused(true)} onBlur={() => setHeroPaused(false)}>
          <div className="hero-track">
            <img className="hero-crest-img" src="/static/images/logo/namets-watermark.svg" alt="" aria-hidden="true" />
            {data.hero_slides.map((slide, idx) => (
            <div key={slide.id} className={`hero-slide ${idx === heroIdx ? 'active' : ''}`}>
              {slide.desktop_image && (
                <img className="hero-bg"
                     src={slide.desktop_image}
                     srcSet={slide.mobile_image
                       ? `${slide.mobile_image} 828w, ${slide.desktop_image} 1600w`
                       : undefined}
                     sizes="100vw" alt={slide.title || 'Hero slide'}
                     fetchPriority={idx === 0 ? 'high' : 'auto'}
                     decoding="async"
                     onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
              )}
              <div className="hero-overlay"></div>
              <div className="hero-inner">
                <div className="hero-content">
                  {slide.title && <h1 className="hero-title">{slide.title}</h1>}
                  {slide.subtitle && <p className="hero-subtitle">{slide.subtitle}</p>}
                  {(slide.primary_text || slide.secondary_text) && (
                    <div className="hero-actions">
                      {slide.primary_text && (
                        <HeroButton url={slide.primary_url} className="hero-btn primary">
                          <span>{slide.primary_text}</span><i className="fas fa-arrow-right"></i>
                        </HeroButton>
                      )}
                      {slide.secondary_text && (
                        <HeroButton url={slide.secondary_url} className="hero-btn ghost">
                          <span>{slide.secondary_text}</span><i className="fas fa-arrow-right"></i>
                        </HeroButton>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
            ))}
          </div>
          <div className="hero-dots-wrap">
            <div className="hero-dots">
              {data.hero_slides.map((slide, idx) => (
                <button key={slide.id} className={`hero-dot ${idx === heroIdx ? 'active' : ''}`}
                        aria-label={`Show slide ${idx + 1} of ${data.hero_slides.length}`}
                        aria-current={idx === heroIdx ? 'true' : undefined}
                        onClick={() => setHeroIdx(idx)} />
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="hero-static">
          <div className="hero-static-inner">
            <div className="hero-static-content">
              <span className="hero-static-eyebrow">Ahmadu Bello University · Zaria</span>
              <h1 className="hero-static-title">Welcome to <span>NAMETS</span></h1>
              <p className="hero-static-desc">
                National Association of Muslim Engineering and Technology Students.
                The university-based Islamic student association fostering community,
                knowledge, and faith on the campus of Ahmadu Bello University.
              </p>
              <div className="hero-static-actions">
                <Link to="/events" className="hero-static-btn primary">View Events</Link>
                <Link to="/about" className="hero-static-btn ghost">About Us</Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {data?.mosque && <HomeMosque mosque={data.mosque} />}

      {loading && <PageLoading label="Loading the latest from NAMETS…" />}

      {error && <p className="text-danger">{error}</p>}

      {!!data?.pinned_announcements?.length && (
        <>
          <div className="section-heading reveal"><h2>Announcements</h2><div className="section-heading-line"></div></div>
          <div className="card-grid-1">
            {data.pinned_announcements.map((a) => (
              <div key={a.id} className="glass-card hover-lift card-reveal">
                {a.image && <img className="card-img" src={a.image} alt={a.title}
                                 style={{ borderRadius: '14px 14px 0 0' }}
                                 onError={(ev) => { ev.currentTarget.style.display = 'none' }} />}
                <div className="card-body">
                  {a.category && <span className="card-meta">{a.category}</span>}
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

      {!!data?.upcoming_events?.length && (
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

      {!!data?.published_certificates?.length && (
        <PublicCertificates items={data.published_certificates} />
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

      <IslamBand />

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
            <Link to="/business" className="split-cta">Visit Business Hub <i className="fas fa-arrow-right"></i></Link>
          </div>
        </div>
      </section>

      <section className="split-banner academic" style={{ ['--accent' as string]: '#0d7a6b' }}>
        <div className="split-inner">
          <div className="split-text" data-emoji="📖">
            <span className="split-eyebrow">📖 NAMETS E-Library</span>
            <h2 className="split-title">Books, References<br />&amp; Digital Resources</h2>
            <p className="split-desc">
              Browse our growing collection of academic books, Islamic references,
              and study materials. Download instantly — free and open to all.
            </p>
            <div className="split-pills">
              <span className="split-pill"><i className="fas fa-download"></i> Instant Download</span>
              <span className="split-pill"><i className="fas fa-graduation-cap"></i> Academic Books</span>
              <span className="split-pill"><i className="fas fa-quran"></i> Islamic References</span>
              <span className="split-pill"><i className="fas fa-cloud"></i> Digital Copies</span>
            </div>
            <Link to="/academics/library" className="split-cta">Enter Library <i className="fas fa-arrow-right"></i></Link>
          </div>
          <div className="split-visual"><span className="visual-emoji">📖</span></div>
        </div>
      </section>

      {!!data?.upcoming_sessions?.length && (
        <>
          <div className="section-heading reveal"><h2>Upcoming Tutorials &amp; Islamiyya</h2><div className="section-heading-line"></div></div>
          <div className="glass session-list card-reveal" style={{ padding: '20px 24px' }}>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.upcoming_sessions.map((s) => (
                <li key={s.id} style={{ fontSize: 14 }}>
                  <strong>{s.date}</strong> – {s.course} at {s.location}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-md"><Link to="/academics" className="btn btn-link">View All Academics →</Link></div>
        </>
      )}

      {!!data?.recent_lost_found?.length && (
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
                <div className="card-footer">
                  <Link to={`/lostfound/${i.id}`} className="btn btn-sm btn-primary">Details</Link>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-md"><Link to="/lostfound" className="btn btn-link">View All Items →</Link></div>
        </>
      )}

      {!!data?.active_campaigns?.length && (
        <>
          <div className="section-heading reveal"><h2>Support Our Causes</h2><div className="section-heading-line"></div></div>
          <div className="card-grid-1">
            {data.active_campaigns.map((c) => (
              <div key={c.id} className="fr-donation-card glass-card hover-lift card-reveal" style={{ maxWidth: 300 }}>
                <div className="card-body">
                  <h3 className="card-title">{c.title}</h3>
                  <p className="card-desc">{c.description?.slice(0, 120)}</p>
                  <Link to="/donations" className="btn btn-primary btn-sm">Learn More</Link>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-md"><Link to="/donations" className="btn btn-link">View All Donations →</Link></div>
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
            ['📚', 'green', 'Academics', 'Tutorials · Islamiyya · CBT', '/academics'],
            ['📖', 'teal', 'Library', 'Books · References · Digital', '/academics/library'],
            ['🛒', 'gold', 'Business', 'Shop · Forms · Bookings', '/business'],
            ['📅', 'blue', 'Events', 'Workshops · Lectures', '/events'],
            ['👥', 'purple', 'Community', 'Executives · Patrons', '/about'],
            ['🔍', 'red', 'Track Order', 'Look up · Download QR', '/business/guest-lookup/'],
          ].map(([icon, tone, title, sub, href]) => (
            href === '/business/guest-lookup/' ? (
            <a key={title} href={href} className="explore-mini">
              <div className={`em-icon ${tone}`}>{icon}</div>
              <div className="em-body">
                <div className="em-title">{title}</div>
                <div className="em-sub">{sub}</div>
              </div>
              <i className="fas fa-arrow-right em-arrow"></i>
            </a>
            ) : (
            <Link key={title} to={href} className="explore-mini">
              <div className={`em-icon ${tone}`}>{icon}</div>
              <div className="em-body">
                <div className="em-title">{title}</div>
                <div className="em-sub">{sub}</div>
              </div>
              <i className="fas fa-arrow-right em-arrow"></i>
            </Link>
            )
          ))}
        </div>
      </div>

      {!!data?.recent_gallery_images?.length && (
        <section className="home-gallery reveal">
          <div className="section-heading reveal"><h2>Recent Moments</h2><div className="section-heading-line"></div></div>
          <div className="g-grid">
            {data.recent_gallery_images.slice(0, 7).map((g) => {
              const caption = g.caption && g.caption !== g.gallery ? g.caption : 'NAMETS moment'
              return (
              <Link key={g.id} to={g.gallery_id ? `/gallery/${g.gallery_id}` : '/gallery'}
                      className="g-tile"
                      aria-label={`View album: ${g.gallery || 'NAMETS gallery'}`}>
                <img src={g.image} alt={caption} loading="lazy"
                     onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
                <span className="g-tile-cap">
                  <span>
                    <span>
                      <span className="g-tile-album">{g.category_label || 'Gallery'}</span>
                      <span>{g.gallery || 'Gallery'}{caption && caption !== g.gallery ? ` — ${caption}` : ''}</span>
                    </span>
                    <span className="g-tile-view"><i className="fas fa-arrow-right"></i></span>
                  </span>
                  <span className="g-tile-cta"><i className="fas fa-folder-open"></i> View album</span>
                </span>
              </Link>
              )
            })}
          </div>
          <div className="text-center mt-md"><Link to="/gallery" className="btn btn-secondary">View Full Gallery →</Link></div>
        </section>
      )}

      <SubscribeCard />

    </>
  )
}
