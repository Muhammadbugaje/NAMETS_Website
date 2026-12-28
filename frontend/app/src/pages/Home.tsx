import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { HomeGalleryImage, HomePayload, MosqueBrief, PublishedCertificate, apiBlob, apiHome, certificateDownloadUrl, downloadBlob } from '../lib/api'
import { useCachedData } from '../lib/cache'
import { apiIslam } from '../lib/islam'
import IslamBand from '../components/IslamBand'
import PageLoading from '../components/PageSkeleton'
import PdfPreviewModal from '../components/PdfPreviewModal'
import { useI18n } from '../lib/i18n'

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
  const { t } = useI18n()
  const [surah, ayah] = ayahOfTheDay()
  const { data: verse, error } = useCachedData(`islam:votd:${surah}:${ayah}`, () => apiIslam.ayah(surah, ayah))

  // The API answers unknown/missing corpus rows with `{error: 'not_found'}`.
  // Hide the card rather than rendering an empty verse and a /undefined link.
  const validVerse = verse && !('error' in verse)
    && Number.isFinite(Number(verse.surah)) && Number.isFinite(Number(verse.number))
    && !!verse.text_uthmani ? verse : null
  if (error || (verse && !validVerse)) return null
  return (
    <section className="namets-quran-section" id="nametsQuranSection">
      <div className="namets-qs-inner">
        <div className="namets-qs-header">
          <span className="namets-qs-eyebrow">{t('Verse of the Day')}</span>
          <h2 className="namets-qs-title">{t('Guided by the Quran')}</h2>
        </div>
        <div className="namets-qs-card">
          {!validVerse ? (
            <div className="namets-qs-skeleton">
              <div className="namets-sk-line namets-sk-arabic"></div>
              <div className="namets-sk-line namets-sk-trans"></div>
              <div className="namets-sk-line namets-sk-cite"></div>
            </div>
          ) : (
            <div className="namets-qs-content" style={{ display: 'flex' }}>
              <div className="namets-qs-ornament">❧</div>
              <div className="namets-qs-quran">
                <div className="namets-qs-arabic" dir="rtl">{validVerse.text_uthmani}</div>
                <div className="namets-qs-translation">
                  {validVerse.translations?.[0]?.text ?? 'No translation available'}
                </div>
                <div className="namets-qs-reference">
                  Quran {validVerse.surah}:{validVerse.number}
                  {validVerse.translations?.[0]?.name && ` · ${validVerse.translations?.[0]?.name}`}
                </div>
                </div>
                <Link to={`/islam/quran/${validVerse.surah}?ayah=${validVerse.number}`} className="namets-qs-reference" style={{ display: 'inline-block', marginTop: 6, fontWeight: 600 }}>
                  {t('Read in the Islam Center →')}
                </Link>
              </div>
          )}
        </div>
      </div>
    </section>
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
  '/support',
]
const EXTERNAL_DJANGO = [
  '/business/guest-lookup', '/business/lookup', '/business/shop/checkout',
  '/business/bookings/checkout', '/business/forms/checkout', '/business/paystack',
  '/paystack',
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
      <section className="home-block home-certs" aria-labelledby="home-certs-title">
        <header className="home-block-head">
          <div className="home-block-title">
            <span className="home-block-eyebrow"><i className="fas fa-award" aria-hidden="true" /> Recognition</span>
            <h2 id="home-certs-title">Certificates of Honour</h2>
          </div>
        </header>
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
              <div className="home-cert-frame">
                <div className="home-cert-paper">
                  <span className="home-cert-paper-glow" aria-hidden="true" />
                  <span className="home-cert-corner home-cert-corner--tl" aria-hidden="true" />
                  <span className="home-cert-corner home-cert-corner--tr" aria-hidden="true" />
                  <span className="home-cert-corner home-cert-corner--bl" aria-hidden="true" />
                  <span className="home-cert-corner home-cert-corner--br" aria-hidden="true" />
                  <span className="home-cert-seal" aria-hidden="true"><i className="fas fa-award" /></span>
                  <span className="home-cert-kind">{c.category_label || 'Certificate'}</span>
                  <h3>{c.title || c.award_title || 'Certificate of Honour'}</h3>
                  <span className="home-cert-rule" aria-hidden="true"><i /></span>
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

/** Premium editorial panel for Business & Services (no cartoon artwork).
 *  Deep emerald + gold foil lines, serif headline and quiet service rows. */
function BusinessPremiumPanel() {
  const rows = [
    { icon: 'fas fa-bag-shopping', title: 'NAMETS Shop', desc: 'Books, merchandise & essentials' },
    { icon: 'fas fa-ticket', title: 'Bookings', desc: 'Events, forms & reservations' },
    { icon: 'fas fa-hand-holding-heart', title: 'Donations', desc: 'Support causes that matter' },
  ]
  return (
    <div className="biz-premium" aria-label="NAMETS Business and Services">
      <span className="biz-premium-shine" aria-hidden="true" />
      <div className="biz-premium-top">
        <span className="biz-premium-kicker">Member Services</span>
        <span className="biz-premium-mark" aria-hidden="true"><i className="fas fa-certificate" /></span>
      </div>
      <div className="biz-premium-copy">
        <strong>One community.<br />Every service in reach.</strong>
        <span>Thoughtfully built for NAMETS members, from study materials to giving back.</span>
      </div>
      <div className="biz-premium-rows">
        {rows.map((r) => (
          <div key={r.title} className="biz-premium-row">
            <span className="biz-premium-ico" aria-hidden="true"><i className={r.icon} /></span>
            <span className="biz-premium-row-text">
              <b>{r.title}</b>
              <small>{r.desc}</small>
            </span>
            <i className="fas fa-arrow-right biz-premium-arrow" aria-hidden="true" />
          </div>
        ))}
      </div>
      <div className="biz-premium-foot">
        <span><i className="fas fa-lock" aria-hidden="true" /> Secure checkout</span>
        <span><i className="fas fa-circle-check" aria-hidden="true" /> Verified by NAMETS</span>
      </div>
    </div>
  )
}

type GalleryGroup = { key: string; label: string; images: HomeGalleryImage[] }

function buildGalleryGroups(data: HomePayload | null): GalleryGroup[] {
  if (!data) return []
  const grouped: GalleryGroup[] = []
  const seenGroups = new Set<string>()
  for (const [index, group] of (data.gallery_categories || []).entries()) {
    const images = (group.images || []).filter(Boolean).slice(0, 7)
    if (!images.length) continue
    const key = group.category || `category-${index}`
    if (seenGroups.has(key)) continue
    seenGroups.add(key)
    grouped.push({ key, label: group.label || group.category || 'Gallery', images })
  }
  if (grouped.length) return grouped

  // Fallback for older payloads: group recent images by category/gallery.
  const fallback = new Map<string, GalleryGroup>()
  for (const img of data.recent_gallery_images || []) {
    const key = img.category || img.gallery || 'gallery'
    let group = fallback.get(key)
    if (!group) {
      group = { key, label: img.category_label || img.category || 'Gallery', images: [] }
      fallback.set(key, group)
    }
    if (group.images.length < 7) group.images.push(img)
  }
  return [...fallback.values()]
}

function HomeGallery({ groups }: { groups: GalleryGroup[] }) {
  const { t } = useI18n()
  const [active, setActive] = useState(0)
  const [switching, setSwitching] = useState(false)
  const [paused, setPaused] = useState(false)

  const safeActive = active % groups.length
  const current = groups[safeActive]
  const next = groups.length > 1 ? groups[(safeActive + 1) % groups.length] : null

  useEffect(() => {
    setActive(0)
    setSwitching(false)
  }, [groups.length])

  // Warm the next category's images while the current one is on screen so
  // the 3-second cross-fade never reveals half-loaded tiles.
  useEffect(() => {
    if (!next || typeof window === 'undefined') return
    for (const img of next.images) {
      const pre = new window.Image()
      pre.decoding = 'async'
      pre.src = img.image
    }
  }, [next?.key])

  useEffect(() => {
    if (groups.length < 2 || paused) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let swapTimer: number | undefined
    // Hold the current category for ~6s, then cross-fade into the next over ~3s.
    const holdTimer = window.setTimeout(() => {
      setSwitching(true)
      swapTimer = window.setTimeout(() => {
        setActive((i) => (i + 1) % groups.length)
        setSwitching(false)
      }, 3000)
    }, 6000)
    return () => {
      window.clearTimeout(holdTimer)
      if (swapTimer) window.clearTimeout(swapTimer)
    }
  }, [active, groups.length, paused])

  function chooseCategory(index: number) {
    if (index === safeActive) return
    setSwitching(false)
    setActive(index)
  }

  function renderGrid(group: GalleryGroup, hidden = false) {
    return (
      <div className="g-grid" aria-hidden={hidden || undefined}>
        {group.images.map((g) => {
          const caption = g.caption && g.caption !== g.gallery ? g.caption : 'NAMETS moment'
          return (
            <Link
              key={`${group.key}-${g.id}`}
              to={g.gallery_id ? `/gallery/${g.gallery_id}` : '/gallery'}
              className="g-tile"
              tabIndex={hidden ? -1 : undefined}
              aria-label={`View album: ${g.gallery || 'NAMETS gallery'}`}
            >
              <img
                src={g.image}
                alt={caption}
                loading="lazy"
                decoding="async"
                onError={(ev) => { ev.currentTarget.style.display = 'none' }}
              />
              <span className="g-tile-cap">
                <span>
                  <span className="g-tile-copy">
                    <span className="g-tile-album">{g.category_label || group.label || 'Gallery'}</span>
                    <span className="g-tile-desc">
                      {g.gallery || 'Gallery'}{caption && caption !== g.gallery ? ` — ${caption}` : ''}
                    </span>
                  </span>
                  <span className="g-tile-view"><i className="fas fa-arrow-right" /></span>
                </span>
                <span className="g-tile-cta"><i className="fas fa-folder-open" /> View album</span>
              </span>
            </Link>
          )
        })}
      </div>
    )
  }

  return (
    <section className="home-block home-gallery" aria-labelledby="home-gallery-title"
             onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
             onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <header className="home-block-head">
        <div className="home-block-title">
          <span className="home-block-eyebrow">
            <i className="far fa-images" aria-hidden="true" /> {t('Life at NAMETS')}
            <span className="home-gallery-current">· {current.label}</span>
          </span>
          <h2 id="home-gallery-title">{t('Recent Moments')}</h2>
        </div>
        <Link to="/gallery" className="home-block-more">{t('View Full Gallery →')}</Link>
      </header>
      <div className={`home-gallery-stage${switching ? ' is-switching' : ''}`}>
        <div className="home-gallery-layer home-gallery-layer--current" key={`current-${current.key}`}>
          {renderGrid(current)}
        </div>
        {next && (
          <div className="home-gallery-layer home-gallery-layer--next" aria-hidden="true" key={`next-${next.key}`}>
            {renderGrid(next, true)}
          </div>
        )}
      </div>
      {groups.length > 1 && (
        <div className="home-gallery-tabs" role="tablist" aria-label="Gallery categories">
          {groups.map((group, index) => (
            <button
              key={group.key}
              type="button"
              role="tab"
              aria-selected={index === safeActive}
              className={`home-gallery-tab${index === safeActive ? ' is-active' : ''}`}
              onClick={() => chooseCategory(index)}
            >
              <span>{group.label}</span>
              <small>{group.images.length}</small>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function HomeMosque({ mosque }: { mosque: MosqueBrief }) {
  const { t } = useI18n()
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
        <span className="home-mosque-eyebrow"><i className="fas fa-mosque" aria-hidden="true" /> {t('Mosque')}</span>
        <h2 id="home-mosque-title">{t('A place of worship, learning and community')}</h2>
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
          {mosque.chairman_name && (
            <span><i className="fas fa-user-shield" aria-hidden="true" /> Masjid Chairman: {mosque.chairman_name}</span>
          )}
          {mosque.imam_phone && (
            <a href={`tel:${mosque.imam_phone.replace(/\s+/g, '')}`}>
              <i className="fas fa-phone" aria-hidden="true" /> Imam: {mosque.imam_phone}
            </a>
          )}
          {mosque.chairman_phone && (
            <a href={`tel:${mosque.chairman_phone.replace(/\s+/g, '')}`}>
              <i className="fas fa-phone" aria-hidden="true" /> Chairman: {mosque.chairman_phone}
            </a>
          )}
          {mosque.contact_email && (
            <a href={`mailto:${mosque.contact_email}`}>
              <i className="fas fa-envelope" aria-hidden="true" /> {mosque.contact_email}
            </a>
          )}
        </div>
        <Link to={href} className="home-mosque-cta">
          {t('Visit the mosque page')} <i className="fas fa-arrow-right" aria-hidden="true" />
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
          <em>{t('View mosque details')} <i className="fas fa-arrow-right" aria-hidden="true" /></em>
        </Link>
      </article>
    </section>
  )
}

export default function Home() {
  const { t } = useI18n()
  const { data, error, loading } = useCachedData<HomePayload>('home', apiHome)
  const [heroIdx, setHeroIdx] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)
  const [preloadNext, setPreloadNext] = useState(false)
  const galleryGroups = useMemo(() => buildGalleryGroups(data), [data])
  const patrons = useMemo(() => {
    if (data?.featured_patrons?.length) return data.featured_patrons.slice(0, 3)
    return data?.featured_patron ? [data.featured_patron] : []
  }, [data])

  useEffect(() => {
    const n = data?.hero_slides?.length ?? 0
    if (n < 2 || heroPaused) return
    // Respect users who prefer reduced motion: no auto-advance.
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setHeroIdx((i) => (i + 1) % n), 6000)
    return () => clearInterval(t)
  }, [data?.hero_slides?.length, heroPaused])

  // Only the active slide downloads for the first paint. Queue the next
  // slide shortly after so the carousel stays seamless without blocking LCP.
  useEffect(() => {
    if (!data?.hero_slides?.length) return
    setPreloadNext(false)
    const t = window.setTimeout(() => setPreloadNext(true), 1200)
    return () => window.clearTimeout(t)
  }, [data?.hero_slides?.length, heroIdx])

  return (
    <>
      {data?.hero_slides?.length ? (
        <section className="hero-carousel" id="heroCarousel" aria-roledescription="carousel"
                 aria-label="Featured highlights"
                 onMouseEnter={() => setHeroPaused(true)} onMouseLeave={() => setHeroPaused(false)}
                 onFocus={() => setHeroPaused(true)} onBlur={() => setHeroPaused(false)}>
          <div className="hero-track">
            <img className="hero-crest-img" src="/static/images/logo/namets-watermark.svg" alt="" aria-hidden="true" />
            {data.hero_slides.map((slide, idx) => {
              const nextIdx = (heroIdx + 1) % data.hero_slides!.length
              const loadSlide = idx === 0 || idx === heroIdx || (preloadNext && idx === nextIdx)
              return (
            <div key={slide.id} className={`hero-slide ${idx === heroIdx ? 'active' : ''}`}>
              {slide.desktop_image && loadSlide && (
                <img className="hero-bg"
                     src={slide.desktop_image}
                     srcSet={slide.mobile_image
                       ? `${slide.mobile_image} 828w, ${slide.desktop_image} 1600w`
                       : undefined}
                     sizes="100vw" alt={slide.title || 'Hero slide'}
                     fetchPriority={idx === heroIdx ? 'high' : 'low'}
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
              )
            })}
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

      {loading && <PageLoading label="Loading the latest from NAMETS…" />}

      {error && <p className="text-danger">{error}</p>}

      {!!data?.pinned_announcements?.length && (
        <section className="home-block" aria-labelledby="home-announcements-title">
          <header className="home-block-head">
            <div className="home-block-title">
              <span className="home-block-eyebrow"><i className="fas fa-bullhorn" aria-hidden="true" /> {t('Notice board')}</span>
              <h2 id="home-announcements-title">{t('Announcements')}</h2>
            </div>
            <Link to="/announcements" className="home-block-more">{t('View All Announcements →')}</Link>
          </header>
          <div className="home-cards home-cards--news">
            {data.pinned_announcements.map((a) => (
              <article key={a.id} className="home-card home-card--news">
                {a.image ? (
                  <Link to={`/announcements/${a.slug}`} className="home-card-media" tabIndex={-1} aria-hidden="true">
                    <img src={a.image} alt="" loading="lazy"
                         onError={(ev) => { const box = ev.currentTarget.parentElement; if (box) box.style.display = 'none' }} />
                  </Link>
                ) : (
                  <div className="home-card-media home-card-media--fallback" aria-hidden="true">
                    <i className="fas fa-bullhorn" />
                  </div>
                )}
                <div className="home-card-content">
                  <div className="home-card-body">
                    {a.category && <span className="home-card-meta">{a.category}</span>}
                    <h3 className="home-card-title"><Link to={`/announcements/${a.slug}`}>{a.title}</Link></h3>
                    <p className="home-card-text">
                      {a.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180)}
                    </p>
                  </div>
                  <div className="home-card-foot">
                    <Link to={`/announcements/${a.slug}`} className="home-card-link">
                      {t('Read More')} <i className="fas fa-arrow-right" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {!!data?.upcoming_events?.length && (
        <section className="home-block" aria-labelledby="home-events-title">
          <header className="home-block-head">
            <div className="home-block-title">
              <span className="home-block-eyebrow"><i className="far fa-calendar-check" aria-hidden="true" /> {t('What’s coming up')}</span>
              <h2 id="home-events-title">{t('Upcoming Events')}</h2>
            </div>
            <Link to="/events" className="home-block-more">{t('View All Events →')}</Link>
          </header>
          <div className="home-cards home-cards--events">
            {data.upcoming_events.map((e) => {
              const dt = new Date(e.start_datetime)
              const valid = !Number.isNaN(dt.getTime())
              return (
                <article key={e.id} className="home-card home-card--event">
                  <div className="home-event-date" aria-hidden="true">
                    <strong>{valid ? dt.toLocaleDateString('en-GB', { day: 'numeric' }) : '•'}</strong>
                    <span>{valid ? dt.toLocaleDateString('en-GB', { month: 'short' }) : ''}</span>
                  </div>
                  <div className="home-event-info">
                    <h3 className="home-card-title"><Link to={`/events/${e.slug}`}>{e.title}</Link></h3>
                    <div className="home-event-meta">
                      {valid && (
                        <span><i className="far fa-clock" aria-hidden="true" /> {dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                      )}
                      {e.location && <span><i className="fas fa-location-dot" aria-hidden="true" /> {e.location}</span>}
                    </div>
                  </div>
                  <Link to={`/events/${e.slug}`} className="home-event-go" aria-label={`View ${e.title}`}>
                    <i className="fas fa-arrow-right" aria-hidden="true" />
                  </Link>
                </article>
              )
            })}
          </div>
        </section>
      )}

      <section className="split-banner academic">
        <div className="split-inner">
          <div className="split-text" data-emoji="📚">
            <span className="split-eyebrow"><i className="fas fa-graduation-cap" aria-hidden="true" /> {t('Academic Excellence')}</span>
            <h2 className="split-title">{t('Balance University Success')}<br />{t('with Spiritual Growth')}</h2>
            <p className="split-desc">{t('Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.')}</p>
            <div className="split-pills">
              <span className="split-pill"><i className="fas fa-book"></i> Tutorials</span>
              <span className="split-pill"><i className="fas fa-mosque"></i> Islamiyya</span>
              <span className="split-pill"><i className="fas fa-brain"></i> CBT Tests</span>
              <span className="split-pill"><i className="fas fa-trophy"></i> Competitions</span>
              <span className="split-pill"><i className="fas fa-book-open"></i> Library</span>
            </div>
            <Link to="/academics" className="split-cta">{t('Explore Academics')} <i className="fas fa-arrow-right"></i></Link>
          </div>
          <div className="split-visual"><span className="visual-emoji">📚</span></div>
        </div>
      </section>

      <QuranSection />

      <IslamBand />

      <section className="split-banner business">
        <div className="split-inner">
          <div className="split-visual biz-premium-visual">
            <BusinessPremiumPanel />
          </div>
          <div className="split-text">
            <span className="split-eyebrow"><i className="fas fa-store" aria-hidden="true" /> {t('Business & Services')}</span>
            <h2 className="split-title">{t('Everything NAMETS Offers,')}<br />{t('In One Place')}</h2>
            <p className="split-desc">{t('Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.')}</p>
            <div className="split-pills">
              <span className="split-pill"><i className="fas fa-shopping-bag"></i> Shop</span>
              <span className="split-pill"><i className="fas fa-gift"></i> Free Claims</span>
              <span className="split-pill"><i className="fas fa-ticket-alt"></i> Bookings</span>
              <span className="split-pill"><i className="fas fa-hand-holding-heart"></i> Donations</span>
            </div>
            <Link to="/business" className="split-cta">{t('Visit Business Hub')} <i className="fas fa-arrow-right"></i></Link>
          </div>
        </div>
      </section>

      <section className="split-banner academic" style={{ ['--accent' as string]: '#0d7a6b' }}>
        <div className="split-inner">
          <div className="split-text" data-emoji="📖">
            <span className="split-eyebrow"><i className="fas fa-book-open" aria-hidden="true" /> {t('NAMETS E-Library')}</span>
            <h2 className="split-title">{t('Books, References')}<br />{t('& Digital Resources')}</h2>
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
            <Link to="/academics/library" className="split-cta">{t('Enter Library')} <i className="fas fa-arrow-right"></i></Link>
          </div>
          <div className="split-visual"><span className="visual-emoji">📖</span></div>
        </div>
      </section>

      {!!data?.upcoming_sessions?.length && (
        <section className="home-block" aria-labelledby="home-sessions-title">
          <header className="home-block-head">
            <div className="home-block-title">
              <span className="home-block-eyebrow"><i className="fas fa-chalkboard-user" aria-hidden="true" /> {t('Learning schedule')}</span>
              <h2 id="home-sessions-title">{t('Upcoming Tutorials & Islamiyya')}</h2>
            </div>
            <Link to="/academics" className="home-block-more">{t('View All Academics →')}</Link>
          </header>
          <div className="home-cards home-cards--sessions">
            {data.upcoming_sessions.map((s) => (
              <article key={s.id} className="home-card home-card--session">
                <span className="home-session-icon" aria-hidden="true"><i className="fas fa-chalkboard-user" /></span>
                <div className="home-session-info">
                  <h3 className="home-card-title">{s.course || s.title}</h3>
                  <div className="home-event-meta">
                    <span><i className="far fa-calendar" aria-hidden="true" /> {s.date}{s.start_time ? ` · ${s.start_time}` : ''}</span>
                    {s.location && <span><i className="fas fa-location-dot" aria-hidden="true" /> {s.location}</span>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {!!data?.recent_lost_found?.length && (
        <section className="home-block" aria-labelledby="home-lost-title">
          <header className="home-block-head">
            <div className="home-block-title">
              <span className="home-block-eyebrow"><i className="fas fa-magnifying-glass" aria-hidden="true" /> {t('Lost & Found')}</span>
              <h2 id="home-lost-title">{t('Recently Lost & Found')}</h2>
            </div>
            <Link to="/lostfound" className="home-block-more">{t('View All Items →')}</Link>
          </header>
          <div className="home-cards home-cards--lost">
            {data.recent_lost_found.map((i) => (
              <article key={i.id} className="home-card home-card--lost">
                <div className="home-card-media">
                  {i.image
                    ? <img src={i.image} alt={i.title} loading="lazy"
                           onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
                    : <span className="home-card-placeholder" aria-hidden="true"><i className="fas fa-box-open" /></span>}
                  <span className={`home-lost-badge is-${i.status}`}>{i.status_display}</span>
                </div>
                <div className="home-card-content">
                  <div className="home-card-body">
                    <h3 className="home-card-title">{i.title}</h3>
                    {i.description && <p className="home-card-text">{i.description.slice(0, 110)}</p>}
                  </div>
                  <div className="home-card-foot">
                    <Link to={`/lostfound/${i.id}`} className="home-card-link">
                      {t('Details')} <i className="fas fa-arrow-right" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {!!patrons.length && (
        <section className="home-block home-patrons" aria-labelledby="home-patrons-title">
          <header className="home-block-head">
            <div className="home-block-title">
              <span className="home-block-eyebrow"><i className="fas fa-handshake-angle" aria-hidden="true" /> {t('Guidance & support')}</span>
              <h2 id="home-patrons-title">{t('Our Patrons')}</h2>
            </div>
          </header>
          <div className="home-patrons-grid">
            {patrons.map((patron, index) => (
              <article key={patron.id ?? index} className="home-patron-card">
                <div className="home-patron-media">
                  {patron.image
                    ? <img src={patron.image} alt={patron.name} loading="lazy"
                           onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
                    : <span className="home-patron-initial" aria-hidden="true">{patron.name.charAt(0)}</span>}
                </div>
                <div className="home-patron-body">
                  {patron.designation && <span className="home-patron-role">{patron.designation}</span>}
                  <h3>{patron.name}</h3>
                  {patron.bio && <p>{patron.bio.slice(0, 170)}</p>}
                </div>
              </article>
            ))}
          </div>
          <div className="home-patrons-foot">
            <Link to="/patrons" className="home-feature-cta home-feature-cta--patrons">
              {t('View All Patrons')} <i className="fas fa-arrow-right" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      {!!data?.active_campaigns?.length ? (
        <section className="home-block" aria-labelledby="home-causes-title">
          <header className="home-block-head">
            <div className="home-block-title">
              <span className="home-block-eyebrow"><i className="fas fa-hand-holding-heart" aria-hidden="true" /> {t('Give with purpose')}</span>
              <h2 id="home-causes-title">{t('Support Our Causes')}</h2>
            </div>
            <Link to="/donations" className="home-block-more">{t('View All Donations →')}</Link>
          </header>
          <div className="home-cards home-cards--causes">
            {data.active_campaigns.map((c) => {
              const goal = Number(c.goal_amount)
              return (
                <article key={c.id} className="home-card home-card--cause">
                  <div className="home-cause-top">
                    <span className="home-cause-icon" aria-hidden="true"><i className="fas fa-hand-holding-heart" /></span>
                    {Number.isFinite(goal) && goal > 0 && (
                      <span className="home-cause-goal">
                        {t('Goal')}: ₦{new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 }).format(goal)}
                      </span>
                    )}
                  </div>
                  <div className="home-card-body">
                    <h3 className="home-card-title">{c.title}</h3>
                    <p className="home-card-text">{c.description?.slice(0, 140)}</p>
                  </div>
                  <div className="home-card-foot">
                    <Link to="/donations" className="home-card-link">
                      {t('Learn More')} <i className="fas fa-arrow-right" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      ) : (!loading && !error && (
        <section className="home-block home-support-callout" aria-labelledby="home-donate-title">
          <div className="home-support-card">
            <span className="home-support-icon" aria-hidden="true"><i className="fas fa-hand-holding-heart" /></span>
            <div className="home-support-copy">
              <h2 id="home-donate-title">{t('Support Our Causes')}</h2>
              <p>{t('Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.')}</p>
            </div>
            <Link to="/donations" className="home-support-cta">
              {t('Learn More')} <i className="fas fa-arrow-right" aria-hidden="true" />
            </Link>
          </div>
        </section>
      ))}

      {data?.mosque && <HomeMosque mosque={data.mosque} />}

      {galleryGroups.length > 0 && <HomeGallery groups={galleryGroups} />}

      {!!data?.published_certificates?.length && (
        <PublicCertificates items={data.published_certificates} />
      )}

    </>
  )
}
