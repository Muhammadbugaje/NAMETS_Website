import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from 'react'
import { Link } from 'react-router-dom'
import { HeroSlide, HomeGalleryImage, HomePayload, MosqueBrief, PublishedCertificate, apiBlob, apiHome } from '../lib/api'
import { useCachedData } from '../lib/cache'
import { apiIslam } from '../lib/islam'
import IslamBand from '../components/IslamBand'
import PageLoading from '../components/PageSkeleton'
import { HomeBootLoader } from '../components/NametsLoader'
import PdfPreviewModal from '../components/PdfPreviewModal'
import CertificateCard from '../components/certificate/CertificateCard'
import { useI18n } from '../lib/i18n'
import { BOOT_PLAYED_KEY, LoaderConfig, loaderConfig, loaderTiming, prefersReducedMotion, probeNetworkLatency } from '../lib/config'
import '../styles/Home.css'

/** Module-scoped + sessionStorage guarded so the boot animation plays once
 *  per browser tab: in-app navigation and reloads never replay it, while a
 *  brand-new tab still gets the full entrance. */
let homeBootPlayed = false
/** Longest we wait for the 3D scene before carrying on without it. */
const BOOT_SCENE_WAIT_MS = 3500
function bootPlayedInTab(): boolean {
  if (homeBootPlayed) return true
  try { return window.sessionStorage.getItem(BOOT_PLAYED_KEY) === '1' } catch { return false }
}
function markBootPlayed() {
  homeBootPlayed = true
  try { window.sessionStorage.setItem(BOOT_PLAYED_KEY, '1') } catch { /* storage may be blocked */ }
}

/* Smart shared Verse of the Day. The backend rotates the verse, hijri date,
   occasion theme and Friday Al-Kahf reminder every 12 hours and caches the
   payload for every visitor, so the card is identical for everyone. */
function QuranSection() {
  const { t } = useI18n()
  const { data: votd, error } = useCachedData('islam:votd', apiIslam.votd)
  if (error) return null
  return (
    <section className={`namets-quran-section namets-quran-section--${votd?.theme.accent || 'green'}`} id="nametsQuranSection">
      <div className="namets-qs-inner">
        <div className="namets-qs-header">
          <span className="namets-qs-eyebrow">
            {votd?.theme.icon || '📖'} {votd ? votd.theme.label : t('Verse of the Day')}
          </span>
          <h2 className="namets-qs-title">{votd ? votd.theme.title : t('Guided by the Quran')}</h2>
          {votd && (
            <div className="namets-qs-meta">
              <span className="namets-qs-hijri" title={`${votd.hijri.weekday} · ${votd.hijri.gregorian}`}>
                <i className="fas fa-moon" aria-hidden="true" /> {votd.hijri.formatted}
                {votd.hijri.month_ar && <> <b lang="ar" dir="rtl">{votd.hijri.month_ar}</b></>}
              </span>
              <span className="namets-qs-weekday">{votd.weekday}</span>
            </div>
          )}
        </div>

        <div className="namets-qs-card">
          {!votd ? (
            <div className="namets-qs-skeleton">
              <div className="namets-sk-line namets-sk-arabic"></div>
              <div className="namets-sk-line namets-sk-trans"></div>
              <div className="namets-sk-line namets-sk-cite"></div>
            </div>
          ) : (
            <div className="namets-qs-content">
              <div className="namets-qs-ornament" aria-hidden="true">❧</div>
              <div className="namets-qs-quran">
                <div className="namets-qs-arabic" dir="rtl">{votd.verse.arabic}</div>
                <div className="namets-qs-translation">
                  {votd.verse.translation || 'Translation unavailable'}
                </div>
                <div className="namets-qs-reference">
                  {votd.verse.reference}
                  {votd.verse.translation_name && ` · ${votd.verse.translation_name}`}
                </div>
                <Link to={votd.verse.url} className="namets-qs-read">
                  {t('Read in the Islam Center →')}
                </Link>
              </div>
            </div>
          )}

          {votd && votd.theme.description && (
            <p className="namets-qs-note">{votd.theme.description}</p>
          )}

          {votd?.theme.hadith && (
            <blockquote className="namets-qs-hadith">
              <i className="fas fa-quote-left" aria-hidden="true" />
              <p>{votd.theme.hadith.text}</p>
              <cite>{votd.theme.hadith.source}</cite>
            </blockquote>
          )}

          {votd?.occasion && (
            <div className="namets-qs-occasion">
              <span>{votd.occasion.icon} {votd.occasion.label}</span>
              <p>{votd.occasion.hadith.text} <cite>— {votd.occasion.hadith.source}</cite></p>
            </div>
          )}

          {votd?.theme.prompt && (
            <div className="namets-qs-friday">
              <div className="namets-qs-friday-copy">
                <span className="namets-qs-friday-tag">🕌 {votd.theme.prompt.title}</span>
                <p>{votd.theme.prompt.text}</p>
                <blockquote>
                  “{votd.theme.prompt.hadith}”
                  <cite>{votd.theme.prompt.hadith_source}</cite>
                </blockquote>
              </div>
              <Link to={votd.theme.prompt.url} className="namets-qs-friday-cta">
                {votd.theme.prompt.cta} <i className="fas fa-arrow-right" aria-hidden="true" />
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
  '/support', '/awards', '/terms', '/privacy',
]
const EXTERNAL_DJANGO = [
  '/business/guest-lookup', '/business/lookup', '/business/shop/checkout',
  '/business/bookings/checkout', '/business/forms/checkout', '/business/paystack',
  '/paystack',
]

/* Public showcase: only approved certificates published by the ICT Officer
   appear here (see /api/v1/home published_certificates). Compact preview
   tiles link through to the full Awards page for search, filters and pages. */
function PublicCertificates({ items }: { items: PublishedCertificate[] }) {
  const { t } = useI18n()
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
      setPreview({
        url: urlRef.current,
        title: `${item.title || item.award_title || 'Certificate'} — ${item.name}`,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this certificate.')
    } finally {
      setBusy('')
    }
  }

  const shown = items.slice(0, 6)
  return (
    <>
      <section className="home-block home-certs" aria-labelledby="home-certs-title">
        <header className="home-block-head">
          <div className="home-block-title">
            <span className="home-block-eyebrow"><i className="fas fa-award" aria-hidden="true" /> Recognition</span>
            <h2 id="home-certs-title">Certificates of Honour</h2>
          </div>
          <Link to="/awards" className="home-block-more">{t('View All Awards →')}</Link>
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
        <div className="home-certs-grid home-certs-grid--compact">
          {shown.map((c) => (
            <CertificateCard
              key={c.id}
              item={c}
              previewOnly
              onPreview={(item) => void openPreview(item)}
              previewBusy={busy === `view:${c.id}`}
            />
          ))}
        </div>
        <div className="home-certs-more">
          <Link to="/awards" className="home-certs-all-btn">
            <i className="fas fa-award" aria-hidden="true" />
            <span>{t('View All Awards')}</span>
            <i className="fas fa-arrow-right" aria-hidden="true" />
          </Link>
        </div>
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

function AcademicsPremiumPanel() {
  const rows = [
    { icon: 'fas fa-chalkboard-user', title: 'Peer Tutorials', desc: 'Structured tutorials led by top students' },
    { icon: 'fas fa-mosque', title: 'Islamiyya Classes', desc: 'A structured path through the deen' },
    { icon: 'fas fa-brain', title: 'CBT Practice', desc: 'Timed mock tests with instant scores' },
    { icon: 'fas fa-trophy', title: 'Competitions', desc: 'Represent NAMETS and win honours' },
  ]
  return (
    <div className="biz-premium acad-premium" aria-label="NAMETS Academic Hub">
      <span className="biz-premium-shine" aria-hidden="true" />
      <div className="biz-premium-top">
        <span className="biz-premium-kicker">Academic Hub</span>
        <span className="biz-premium-mark" aria-hidden="true"><i className="fas fa-graduation-cap" /></span>
      </div>
      <div className="biz-premium-copy">
        <strong>Learn with structure.<br />Grow with your community.</strong>
        <span>Tutorials, Islamiyya, CBT practice and the e-library — all in one place.</span>
      </div>
      <div className="biz-premium-rows acad-premium-rows">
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
        <span><i className="fas fa-book-open" aria-hidden="true" /> E-library included</span>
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
  const [userPaused, setUserPaused] = useState(false)
  const [slide, setSlide] = useState(0)
  const holdTimerRef = useRef<number | undefined>(undefined)
  const touchRef = useRef<{ x: number; y: number; t: number } | null>(null)
  const suppressClickRef = useRef(false)

  const safeActive = active % groups.length
  const current = groups[safeActive]
  const next = groups.length > 1 ? groups[(safeActive + 1) % groups.length] : null
  const slideCount = current?.images.length || 0
  const safeSlide = slideCount ? Math.max(0, Math.min(slideCount - 1, slide)) : 0

  useEffect(() => {
    setActive(0)
    setSwitching(false)
    setSlide(0)
  }, [groups.length])

  useEffect(() => {
    setSlide(0)
  }, [safeActive, current?.key, slideCount])

  // Holding the animation while a visitor browses manually keeps the gallery
  // steady; it resumes on its own after a pause.
  function holdAuto() {
    setUserPaused(true)
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current)
    holdTimerRef.current = window.setTimeout(() => setUserPaused(false), 14000)
  }
  useEffect(() => () => { if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current) }, [])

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
    if (groups.length < 2 || paused || userPaused) return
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
  }, [active, groups.length, paused, userPaused])

  function chooseCategory(index: number) {
    if (index === safeActive) return
    holdAuto()
    setSwitching(false)
    setSlide(0)
    setActive(index)
  }

  function stepSlide(dir: 1 | -1) {
    if (slideCount < 2) return
    holdAuto()
    setSlide((s) => {
      const cur = Math.max(0, Math.min(slideCount - 1, s))
      return (cur + dir + slideCount) % slideCount
    })
  }

  // Touch swipe inside the active category (phones/tablets). Swiping left
  // advances to the next image, right returns to the previous one.
  function onTouchStart(e: ReactTouchEvent) {
    const t = e.touches[0]
    if (!t) return
    touchRef.current = { x: t.clientX, y: t.clientY, t: Date.now() }
    suppressClickRef.current = false
    holdAuto()
  }
  function onTouchEnd(e: ReactTouchEvent) {
    const start = touchRef.current
    touchRef.current = null
    if (!start) return
    const t = e.changedTouches[0]
    if (!t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) * 1.15 && slideCount > 1) {
      suppressClickRef.current = true
      stepSlide(dx < 0 ? 1 : -1)
      window.setTimeout(() => { suppressClickRef.current = false }, 90)
    }
  }
  function onClickCapture(e: ReactMouseEvent) {
    if (suppressClickRef.current) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  function renderGrid(group: GalleryGroup, hidden = false) {
    return (
      <div className="g-grid" aria-hidden={hidden || undefined}
           style={{ '--g-slide': hidden ? 0 : safeSlide } as CSSProperties}>
        {group.images.map((g, idx) => {
          const caption = g.caption && g.caption !== g.gallery ? g.caption : 'NAMETS moment'
          return (
            <Link
              key={`${group.key}-${g.id}`}
              to={g.gallery_id ? `/gallery/${g.gallery_id}` : '/gallery'}
              className="g-tile"
              data-slide-index={idx}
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
      <div
        className={`home-gallery-stage${switching ? ' is-switching' : ''}`}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => { touchRef.current = null }}
        onClickCapture={onClickCapture}
      >
        <div className="home-gallery-layer home-gallery-layer--current" key={`current-${current.key}`}>
          {renderGrid(current)}
        </div>
        {next && (
          <div className="home-gallery-layer home-gallery-layer--next" aria-hidden="true" key={`next-${next.key}`}>
            {renderGrid(next, true)}
          </div>
        )}
      </div>
      {slideCount > 1 && (
        <div className="home-gallery-swipebar">
          <button type="button" className="home-gallery-swipe-arrow" onClick={() => stepSlide(-1)}
                  aria-label="Previous image in this category">‹</button>
          <span className="home-gallery-swipe-dots" aria-hidden="true">
            {current.images.map((img, i) => (
              <i key={img.id ?? i} className={i === safeSlide ? 'is-active' : ''} />
            ))}
          </span>
          <span className="home-gallery-swipe-count" aria-live="polite">{safeSlide + 1} / {slideCount}</span>
          <button type="button" className="home-gallery-swipe-arrow" onClick={() => stepSlide(1)}
                  aria-label="Next image in this category">›</button>
          <span className="home-gallery-swipe-hint">Swipe to browse</span>
        </div>
      )}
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

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() =>
    typeof window !== 'undefined' && !!window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const onChange = () => setMatches(mq.matches)
    onChange()
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [query])
  return matches
}

/** Still image + optional short looping video (desktop & mobile variants). */
function HeroSlideMedia({ slide, active, loadSlide, highPriority }: {
  slide: import('../lib/api').HeroSlide
  active: boolean
  loadSlide: boolean
  highPriority: boolean
}) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [videoReady, setVideoReady] = useState(false)
  const hasVideo = !!(slide.video_desktop && slide.video_mobile)
  const videoSrc = hasVideo ? (isMobile ? slide.video_mobile! : slide.video_desktop!) : ''
  const poster = isMobile && slide.mobile_image ? slide.mobile_image : slide.desktop_image

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (active && !reduceMotion) {
      v.play?.().catch(() => { /* autoplay blocked: poster image stays */ })
    } else {
      v.pause?.()
    }
  }, [active, reduceMotion, videoSrc])

  useEffect(() => { setVideoReady(false) }, [videoSrc])

  return (
    <>
      {slide.desktop_image && loadSlide && (
        <img className="hero-bg hero-poster"
             src={slide.desktop_image}
             srcSet={slide.mobile_image
               ? `${slide.mobile_image} 828w, ${slide.desktop_image} 1600w`
               : undefined}
             sizes="100vw" alt={slide.title || 'Hero slide'}
             fetchPriority={highPriority ? 'high' : 'low'}
             decoding="async"
             onError={(ev) => { ev.currentTarget.style.display = 'none' }} />
      )}
      {hasVideo && !reduceMotion && active && (
        <video key={videoSrc} ref={videoRef}
               className={`hero-bg hero-video ${videoReady ? 'is-ready' : ''}`}
               muted loop playsInline autoPlay preload="auto"
               poster={poster}
               aria-hidden="true" tabIndex={-1}
               onCanPlay={() => setVideoReady(true)}
               onError={() => setVideoReady(false)}>
          <source src={videoSrc} type={videoSrc.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4'} />
        </video>
      )}
    </>
  )
}

function heroImageUrl(slide: HeroSlide | undefined, isMobile: boolean): string {
  if (!slide) return ''
  if (isMobile && slide.mobile_image) return slide.mobile_image
  return slide.desktop_image || slide.mobile_image || ''
}

/** Resolve only once the browser has fetched AND decoded the image, so a
 *  slide is never switched in while its picture is still blank/partial. */
function preloadHeroImage(url: string): Promise<boolean> {
  if (!url) return Promise.resolve(true)
  return new Promise((resolve) => {
    const img = new Image()
    let done = false
    const finish = (ok: boolean) => { if (!done) { done = true; resolve(ok) } }
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => finish(true)).catch(() => finish(true))
      } else finish(true)
    }
    img.onerror = () => finish(false)
    img.src = url
  })
}

export default function Home() {
  const { t } = useI18n()
  const { data, error, loading } = useCachedData<HomePayload>('home', apiHome)
  const [heroIdx, setHeroIdx] = useState(0)
  const [heroPaused, setHeroPaused] = useState(false)
  const [heroPrev, setHeroPrev] = useState<number | null>(null)
  const [heroPending, setHeroPending] = useState<number | null>(null)
  const [heroReady, setHeroReady] = useState<Record<number, boolean>>({ 0: true })
  const heroIdxRef = useRef(0)
  heroIdxRef.current = heroIdx
  const heroReqRef = useRef(0)
  const heroSlides = data?.hero_slides ?? []
  const heroCount = heroSlides.length

  /* Branded boot loader: runs once per full page load when enabled in Site
     Settings. It holds for a short, speed-scaled branded beat (or until the
     first data arrives, whichever is longer) and never traps the page. */
  const bootStarted = useRef(false)
  const [bootOn, setBootOn] = useState(false)
  const [bootLeaving, setBootLeaving] = useState(false)
  const [bootMinElapsed, setBootMinElapsed] = useState(false)
  const [bootCfg, setBootCfg] = useState<LoaderConfig>(() => loaderConfig())
  const [bootLatency, setBootLatency] = useState<number | null>(null)
  const [bootSceneReady, setBootSceneReady] = useState(false)
  const bootTiming = loaderTiming(bootCfg, bootLatency)
  const bootHoldMs = bootTiming.holdMs
  const bootExitMs = bootTiming.exitMs

  useEffect(() => {
    if (bootStarted.current) return
    bootStarted.current = true
    // Once per browser tab: reloads and in-app returns never replay the boot.
    if (bootPlayedInTab()) {
      homeBootPlayed = true
      document.documentElement.classList.remove('nm-booting')
      document.documentElement.classList.add('nm-boot-ready', 'nm-boot-skip')
      return
    }
    const cfg = loaderConfig()
    if (!cfg.enabled || prefersReducedMotion()) {
      document.documentElement.classList.remove('nm-booting')
      document.documentElement.classList.add('nm-boot-ready', 'nm-boot-skip')
      return
    }
    markBootPlayed()
    setBootCfg(cfg)
    setBootOn(true)
    if (cfg.adaptive) {
      // Measure real round-trip latency once; the timing interpolation is
      // smooth, so a later resolution gently re-times the hold/exit.
      let alive = true
      probeNetworkLatency(900).then((ms) => {
        if (alive && ms != null) setBootLatency(ms)
      }).catch(() => { /* keep baseline timing */ })
      return () => { alive = false }
    }
  }, [])

  useEffect(() => {
    if (!bootOn) return
    document.documentElement.classList.add('home-booting')
    return () => document.documentElement.classList.remove('home-booting')
  }, [bootOn])

  useEffect(() => {
    document.documentElement.classList.toggle('home-leaving', bootOn && bootLeaving)
    return () => { document.documentElement.classList.remove('home-leaving') }
  }, [bootOn, bootLeaving])

  useEffect(() => {
    if (!bootOn) return
    // three.js downloads separately; do not start the clock until its first
    // frame is on screen, or the entrance ends before anyone has seen it.
    const t = window.setTimeout(() => setBootSceneReady(true), BOOT_SCENE_WAIT_MS)
    return () => window.clearTimeout(t)
  }, [bootOn])

  useEffect(() => {
    if (!bootOn || !bootSceneReady) return
    const t = window.setTimeout(() => setBootMinElapsed(true), bootHoldMs)
    return () => window.clearTimeout(t)
  }, [bootOn, bootSceneReady, bootHoldMs])

  useEffect(() => {
    if (!bootOn || !bootMinElapsed) return
    if (loading && !error && !data) return
    const t1 = window.setTimeout(() => setBootLeaving(true), 80)
    const t2 = window.setTimeout(() => setBootOn(false), 80 + bootExitMs)
    return () => { window.clearTimeout(t1); window.clearTimeout(t2) }
  }, [bootOn, bootMinElapsed, loading, error, data, bootExitMs])

  useEffect(() => {
    if (!bootOn) return
    // Hard ceiling: never leave the visitor behind a loading curtain.
    const t1 = window.setTimeout(() => setBootLeaving(true), BOOT_SCENE_WAIT_MS + bootHoldMs + 2600)
    const t2 = window.setTimeout(() => setBootOn(false), BOOT_SCENE_WAIT_MS + bootHoldMs + 2600 + bootExitMs)
    return () => { window.clearTimeout(t1); window.clearTimeout(t2) }
  }, [bootOn, bootHoldMs, bootExitMs])

  // Warm the landing art (first two hero images) while the loader is still
  // playing so the hero is ready the instant the iris opens.
  useEffect(() => {
    if (!bootOn || !heroSlides.length) return
    const isMobile = window.matchMedia?.('(max-width: 767px)').matches ?? false
    heroSlides.slice(0, 2).forEach((slide) => {
      const url = heroImageUrl(slide, isMobile)
      if (!url) return
      const img = new Image()
      img.decoding = 'async'
      img.src = url
      if (typeof img.decode === 'function') img.decode().catch(() => { /* cached anyway */ })
    })
  }, [bootOn, data])
  const galleryGroups = useMemo(() => buildGalleryGroups(data), [data])
  const patrons = useMemo(() => {
    if (data?.featured_patrons?.length) return data.featured_patrons.slice(0, 3)
    return data?.featured_patron ? [data.featured_patron] : []
  }, [data])

  /* Switch slides with a variety of smooth, image-first transitions. */
  function switchHero(target: number) {
    if (target === heroIdx || target < 0 || target >= heroCount) return
    setHeroPrev(heroIdx)
    setHeroPending(null)
    setHeroIdx(target)
  }
  function requestHero(target: number) {
    if (target === heroIdx || target < 0 || target >= heroCount) return
    const isMobile = window.matchMedia?.('(max-width: 767px)').matches ?? false
    if (heroReady[target]) { switchHero(target); return }
    const token = ++heroReqRef.current
    setHeroPending(target)
    preloadHeroImage(heroImageUrl(heroSlides[target], isMobile)).then(() => {
      if (heroReqRef.current !== token) return
      setHeroReady((m) => (m[target] ? m : { ...m, [target]: true }))
      setHeroPrev(heroIdxRef.current)
      setHeroPending(null)
      setHeroIdx(target)
    })
  }

  // Preload the upcoming slide immediately (decode before it's shown).
  useEffect(() => {
    if (heroCount < 2) return
    const next = (heroIdx + 1) % heroCount
    if (heroReady[next]) return
    const isMobile = window.matchMedia?.('(max-width: 767px)').matches ?? false
    let alive = true
    preloadHeroImage(heroImageUrl(heroSlides[next], isMobile)).then(() => {
      if (alive) setHeroReady((m) => (m[next] ? m : { ...m, [next]: true }))
    })
    return () => { alive = false }
  }, [heroIdx, heroCount, data, heroReady])

  useEffect(() => {
    if (heroCount < 2 || heroPaused) return
    // Respect users who prefer reduced motion: no auto-advance.
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => {
      const current = heroIdxRef.current
      const next = (current + 1) % heroCount
      if (heroReady[next]) {
        setHeroPrev(current)
        setHeroIdx(next)
        return
      }
      const isMobile = window.matchMedia?.('(max-width: 767px)').matches ?? false
      const token = ++heroReqRef.current
      preloadHeroImage(heroImageUrl(heroSlides[next], isMobile)).then(() => {
        if (heroReqRef.current !== token) return
        setHeroReady((m) => (m[next] ? m : { ...m, [next]: true }))
        if (heroIdxRef.current !== current) return
        setHeroPrev(current)
        setHeroPending(null)
        setHeroIdx(next)
      })
    }, 6000)
    return () => clearInterval(t)
  }, [heroIdx, heroCount, heroPaused, heroReady, data])

  // Let the previous slide linger underneath only for the transition window.
  useEffect(() => {
    if (heroPrev == null) return
    const t = window.setTimeout(() => setHeroPrev(null), 1500)
    return () => window.clearTimeout(t)
  }, [heroPrev, heroIdx])

  return (
    <>
      <HomeBootLoader show={bootOn} leaving={bootLeaving} style={bootCfg.style} speed={bootCfg.speed}
                      timeFactor={bootTiming.timeFactor}
                      onReady={() => setBootSceneReady(true)}
                      onSkip={() => { setBootLeaving(true); window.setTimeout(() => setBootOn(false), bootExitMs) }} />
      {data?.hero_slides?.length ? (
        <section className="hero-carousel" id="heroCarousel" aria-roledescription="carousel"
                 aria-label="Featured highlights"
                 onMouseEnter={() => setHeroPaused(true)} onMouseLeave={() => setHeroPaused(false)}
                 onFocus={() => setHeroPaused(true)} onBlur={() => setHeroPaused(false)}>
          <div className="hero-track">
            <img className="hero-crest-img" src="/static/images/logo/namets-watermark.svg" alt="" aria-hidden="true" />
            {data.hero_slides.map((slide, idx) => {
              const nextIdx = (heroIdx + 1) % data.hero_slides!.length
              const loadSlide = idx === 0 || idx === heroIdx || idx === heroPrev
                || idx === heroPending || idx === nextIdx
              return (
            <div key={slide.id}
                 className={`hero-slide hero-tx-${idx % 4}${idx === heroIdx ? ' active' : ''}${idx === heroPrev ? ' is-prev' : ''}`}>
              <HeroSlideMedia slide={slide} active={idx === heroIdx} loadSlide={loadSlide}
                              highPriority={idx === heroIdx} />
              <div className="hero-overlay"></div>
              <div className="hero-inner">
                <div className="hero-content">
                  {slide.title && (idx === 0
                    ? <h1 className="hero-title">{slide.title}</h1>
                    : <h2 className="hero-title">{slide.title}</h2>)}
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
                        onClick={() => requestHero(idx)} />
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

      {loading && !bootOn && <PageLoading label="Loading the latest from NAMETS…" />}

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
              if (e.image) {
                return (
                  <article key={e.id} className="home-card home-card--news home-card--event-news">
                    <Link to={`/events/${e.slug}`} className="home-card-media" tabIndex={-1} aria-hidden="true">
                      <img src={e.image} alt="" loading="lazy"
                           onError={(ev) => { const box = ev.currentTarget.parentElement; if (box) box.style.display = 'none' }} />
                    </Link>
                    <div className="home-card-content">
                      <div className="home-card-body">
                        <span className="home-card-meta">{t('Event')}</span>
                        <h3 className="home-card-title"><Link to={`/events/${e.slug}`}>{e.title}</Link></h3>
                        <div className="home-event-meta">
                          {valid && (
                            <span>
                              <i className="far fa-calendar" aria-hidden="true" />
                              {dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </span>
                          )}
                          {valid && (
                            <span><i className="far fa-clock" aria-hidden="true" /> {dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                          )}
                          {e.location && <span><i className="fas fa-location-dot" aria-hidden="true" /> {e.location}</span>}
                        </div>
                      </div>
                      <div className="home-card-foot">
                        <Link to={`/events/${e.slug}`} className="home-card-link">
                          {t('View Event')} <i className="fas fa-arrow-right" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                )
              }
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
          <div className="split-text">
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
          <div className="split-visual acad-premium-visual">
            <AcademicsPremiumPanel />
          </div>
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
            <p className="split-desc">{t('Browse our shop, claim free items, book events, purchase forms, and support our mission.')}</p>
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
              <p>{t('Browse our shop, claim free items, book events, purchase forms, and support our mission.')}</p>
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
