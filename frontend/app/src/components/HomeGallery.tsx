import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { apiGallery, type HomeGalleryImage } from '../lib/api'
import { useI18n } from '../lib/i18n'

export type GalleryGroup = { key: string; label: string; images: HomeGalleryImage[] }
type Photo = { id: number; image: string; caption?: string; gallery?: string }

const SWAP_MS = 4200
/** A category with this many photos gets a wider tile that shows three at once. */
const WIDE_FROM = 5

function Shot({ photo, delay, onMissing }: { photo: Photo; delay: number; onMissing: (id: number) => void }) {
  // The last photo stays underneath while the new one fades in over it.
  const [pair, setPair] = useState<{ now: Photo; was: Photo | null }>({ now: photo, was: null })
  useEffect(() => {
    if (photo.id === pair.now.id) return
    let alive = true
    const img = new Image()
    img.src = photo.image
    const show = () => { if (alive) setPair((p) => ({ now: photo, was: p.now })) }
    img.decode().then(show, () => onMissing(photo.id))
    return () => { alive = false }
  }, [photo, pair.now.id, onMissing])
  return (
    <span className="hg-shot">
      {pair.was && <img src={pair.was.image} alt="" aria-hidden="true" />}
      <img key={pair.now.id} src={pair.now.image} alt="" decoding="async" loading="lazy"
           className={pair.was ? 'is-new' : ''} style={{ animationDelay: `${delay}ms` }}
           onError={() => onMissing(pair.now.id)} />
    </span>
  )
}

/** Every category at once; each tile keeps changing to its own next photo. */
export default function HomeGallery({ groups: all }: { groups: GalleryGroup[] }) {
  const { t } = useI18n()
  // Photos deleted from storage are left out, and so is a category with none left.
  const [missing, setMissing] = useState<ReadonlySet<number>>(new Set())
  const drop = useCallback((id: number) => setMissing((s) => (s.has(id) ? s : new Set(s).add(id))), [])
  const groups = useMemo(() => all
    .map((g) => ({ ...g, images: g.images.filter((p) => !missing.has(p.id)) }))
    .filter((g) => g.images.length), [all, missing])
  const [tick, setTick] = useState(0)
  const [open, setOpen] = useState<GalleryGroup | null>(null)
  const root = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (open || !root.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer = 0
    let seen = false
    const sync = () => {
      window.clearInterval(timer)
      if (seen && !document.hidden) {
        timer = window.setInterval(() => setTick((n) => n + 1), SWAP_MS / Math.max(1, Math.min(groups.length, 4)))
      }
    }
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync() })
    io.observe(root.current)
    document.addEventListener('visibilitychange', sync)
    return () => { io.disconnect(); window.clearInterval(timer); document.removeEventListener('visibilitychange', sync) }
  }, [open, groups.length])

  if (!groups.length) return null
  const lanes = Math.max(1, Math.min(groups.length, 4))
  return (
    <section className="home-block hg" aria-labelledby="home-gallery-title" ref={root}>
      <header className="hx-head">
        <h2 id="home-gallery-title">{t('Life at NAMETS')}</h2>
        <p>{t('Open a category to see all its photos.')}</p>
      </header>
      <div className="hg-grid">
        {groups.map((g, i) => {
          // One tile changes at a time, so the section moves gently.
          const step = Math.floor((tick + lanes - 1 - (i % lanes)) / lanes)
          const wide = g.images.length >= WIDE_FROM
          const at = (k: number) => g.images[(step + k) % g.images.length]
          return (
            <button key={g.key} type="button" className={`hg-tile${wide ? ' is-wide' : ''}`} onClick={() => setOpen(all.find((x) => x.key === g.key) || g)}
                    aria-label={`${g.label}: ${t('open photos')}`}>
              <span className="hg-shots">
                <Shot photo={at(0)} delay={0} onMissing={drop} />
                {wide && <><Shot photo={at(1)} delay={140} onMissing={drop} /><Shot photo={at(2)} delay={280} onMissing={drop} /></>}
              </span>
              <span className="hg-label">{g.label}</span>
            </button>
          )
        })}
      </div>
      <Link to="/gallery" className="hx-all">{t('See the full gallery')}</Link>
      {open && <GalleryModal group={open} missing={missing} onMissing={drop} onClose={() => setOpen(null)} />}
    </section>
  )
}

function GalleryModal({ group, missing, onMissing, onClose }: {
  group: GalleryGroup; missing: ReadonlySet<number>; onMissing: (id: number) => void; onClose: () => void
}) {
  const { t } = useI18n()
  const [every, setPhotos] = useState<Photo[]>(group.images)
  const photos = every.filter((p) => !missing.has(p.id))
  const [index, setIndex] = useState(0)
  const track = useRef<HTMLDivElement | null>(null)
  const thumbs = useRef<HTMLDivElement | null>(null)
  const closeBtn = useRef<HTMLButtonElement | null>(null)
  const drag = useRef<{ x: number; left: number } | null>(null)

  // The home page carries a few photos per category; fetch the rest on opening.
  useEffect(() => {
    let alive = true
    apiGallery().then(({ results }) => {
      if (!alive) return
      const first = new Set(group.images.map((p) => p.id))
      const rest = results.filter((g) => g.category === group.key)
        .flatMap((g) => g.images.map((p) => ({ ...p, gallery: g.title })))
        .filter((p) => p.image && !first.has(p.id))
      if (rest.length) setPhotos([...group.images, ...rest])
    }).catch(() => { /* the first few are already on screen */ })
    return () => { alive = false }
  }, [group])

  const go = (i: number) => {
    const el = track.current
    if (el) el.scrollTo({ left: Math.max(0, Math.min(photos.length - 1, i)) * el.clientWidth, behavior: 'smooth' })
  }
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtn.current?.focus()
    return () => { document.body.style.overflow = overflow; before?.focus?.() }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(index + 1)
      if (e.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  useEffect(() => {
    const strip = thumbs.current
    const el = strip?.children[index] as HTMLElement | undefined
    if (strip && el) strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' })
  }, [index])

  // Touch swipes natively; a mouse can drag the same way.
  const down = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || !track.current) return
    drag.current = { x: e.clientX, left: track.current.scrollLeft }
    track.current.setPointerCapture(e.pointerId)
    track.current.classList.add('is-dragging')
  }
  const move = (e: PointerEvent) => {
    if (drag.current && track.current) track.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x)
  }
  const up = (e: PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d || !track.current) return
    const moved = e.clientX - d.x
    const from = Math.round(d.left / track.current.clientWidth)
    go(Math.abs(moved) > 40 ? from + (moved < 0 ? 1 : -1) : from)
    window.setTimeout(() => track.current?.classList.remove('is-dragging'), 380)
  }

  const now = photos[index] || photos[0]
  const caption = [now?.gallery, now?.caption !== now?.gallery ? now?.caption : ''].filter(Boolean).join('. ')
  return createPortal(
    <div className="hg-modal" role="dialog" aria-modal="true" aria-label={`${group.label} ${t('photos')}`}
         onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="hg-panel">
        <header>
          <h3>{group.label}</h3>
          <span aria-live="polite">{index + 1} / {photos.length}</span>
          <button ref={closeBtn} type="button" onClick={onClose} aria-label={t('Close')}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div className="hg-track" ref={track} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
             onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
          {photos.map((p, i) => (
            <figure key={p.id}>
              {Math.abs(i - index) < 3 && <img src={p.image} alt={p.caption || p.gallery || group.label} draggable={false} onError={() => onMissing(p.id)} />}
            </figure>
          ))}
        </div>
        <p className="hg-caption">{caption}</p>
        {photos.length > 1 && (
          <div className="hg-thumbs" ref={thumbs}>
            {photos.map((p, i) => (
              <button key={p.id} type="button" className={i === index ? 'is-on' : ''} onClick={() => go(i)}
                      aria-label={`${t('Photo')} ${i + 1}`} aria-current={i === index || undefined}>
                <img src={p.image.replace(/w_\d+/, 'w_160')} alt="" onError={() => onMissing(p.id)} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>, document.body)
}
