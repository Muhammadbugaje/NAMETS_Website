import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export interface LightboxImage { id: number | string; image: string; caption?: string }

/** Full-screen photo viewer: swipe on touch, arrow keys and buttons elsewhere. */
export default function Lightbox({ images, index, title, onIndex, onClose }: {
  images: LightboxImage[]
  index: number
  title: string
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const [drag, setDrag] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const many = images.length > 1
  const current = images[index]

  const step = useCallback((delta: number) => {
    if (many) onIndex((index + delta + images.length) % images.length)
  }, [many, index, images.length, onIndex])

  useEffect(() => { setLoaded(false); setFailed(false); setDrag(0) }, [current?.image])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, onClose])
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => { document.body.style.overflow = overflow; before?.focus?.() }
  }, [])
  // Fetch the neighbours so a swipe lands on a ready photo.
  useEffect(() => {
    if (!many) return
    for (const d of [1, -1]) new Image().src = images[(index + d + images.length) % images.length].image
  }, [index, images, many])

  if (!current) return null

  const endDrag = () => {
    if (!start.current) return
    start.current = null
    if (Math.abs(drag) > 48) step(drag < 0 ? 1 : -1)
    setDrag(0)
  }

  return createPortal(
    <div className="lbx" role="dialog" aria-modal="true" aria-label={`${title} photo viewer`} onClick={onClose}>
      <div
        className="lbx-stage"
        onTouchStart={(e) => { start.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null }}
        onTouchMove={(e) => {
          if (!start.current || !many) return
          const dx = e.touches[0].clientX - start.current.x
          if (Math.abs(dx) > Math.abs(e.touches[0].clientY - start.current.y)) setDrag(dx)
        }}
        onTouchEnd={endDrag}
        onTouchCancel={() => { start.current = null; setDrag(0) }}
      >
        {failed && <p className="lbx-failed">This photo could not be loaded. Check your connection, then open it again.</p>}
        {!loaded && !failed && <span className="lbx-wait" aria-hidden="true" />}
        <img
          key={current.image}
          src={current.image}
          alt={current.caption || title}
          draggable={false}
          className={loaded ? 'is-loaded' : ''}
          style={{ transform: `translateX(${drag}px)`, transition: drag ? 'none' : undefined }}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          onClick={(e) => e.stopPropagation()}
        />
      </div>
      <div className="lbx-foot" onClick={(e) => e.stopPropagation()}>
        <span aria-live="polite">{current.caption || title}</span>
        {many && <span className="lbx-count">{index + 1} of {images.length}</span>}
      </div>
      {many && (<>
        <button type="button" className="lbx-btn lbx-prev" aria-label="Previous photo"
                onClick={(e) => { e.stopPropagation(); step(-1) }}><i className="fas fa-chevron-left" /></button>
        <button type="button" className="lbx-btn lbx-next" aria-label="Next photo"
                onClick={(e) => { e.stopPropagation(); step(1) }}><i className="fas fa-chevron-right" /></button>
      </>)}
      <button ref={closeRef} type="button" className="lbx-btn lbx-close" aria-label="Close viewer"
              onClick={(e) => { e.stopPropagation(); onClose() }}><i className="fas fa-times" /></button>
    </div>,
    document.body,
  )
}
