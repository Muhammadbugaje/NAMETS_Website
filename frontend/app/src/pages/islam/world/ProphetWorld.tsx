import { useEffect, useRef, useState } from 'react'
import type { WorldHandle } from './types'
import { PROPHETS } from '../prophetsData'
import { storyMeta } from '../storyManifest'
import { assetUrl } from '../storyLoader'

interface Props {
  scene: string
  prophetSlug?: string
  activeIndex?: number
  onReady?: (handle: WorldHandle) => void
  onProgress?: (percent: number, label: string) => void
  onNodePick?: (index: number) => void
  className?: string
}

/**
 * Three.js canvas for the Prophet world.
 *
 * three.js + GLTFLoader live behind a dynamic import inside the engine, so the
 * 2D landing never pays for the 3D bundle. The engine composes the Blender GLB
 * library and exposes a small imperative handle; this component simply keeps
 * the canvas mounted and pushes the latest selection into the live world.
 */
export default function ProphetWorld({ scene, prophetSlug, activeIndex, onReady, onProgress, onNodePick, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const handleRef = useRef<WorldHandle | null>(null)
  const latest = useRef({ scene, prophetSlug, activeIndex })
  const cb = useRef({ onReady, onProgress, onNodePick })
  const [loadError, setLoadError] = useState<string | null>(null)

  latest.current = { scene, prophetSlug, activeIndex }
  cb.current = { onReady, onProgress, onNodePick }

  useEffect(() => {
    let live = true
    import('./prophetWorldEngine').then((m) => {
      if (!live || !canvasRef.current) return
      try {
        const h = m.createProphetWorld(canvasRef.current, {
          scene: latest.current.scene,
          prophetSlug: latest.current.prophetSlug,
          activeIndex: latest.current.activeIndex,
          onProgress: (pct, label) => cb.current.onProgress?.(pct, label),
          onNodePick: (i) => cb.current.onNodePick?.(i),
          onReady: (h2) => {
            if (!live) return
            handleRef.current = h2
            const l = latest.current
            if (l.prophetSlug) h2.setProphet(l.prophetSlug)
            else h2.setScene(l.scene)
            if (typeof l.activeIndex === 'number') h2.setActiveIndex(l.activeIndex)
            cb.current.onReady?.(h2)
          },
        })
        handleRef.current = h
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : '3D world unavailable')
      }
    }).catch(() => setLoadError('three.js unavailable'))
    return () => {
      live = false
      handleRef.current?.dispose()
      handleRef.current = null
    }
  }, [])

  // push selection changes into the live engine
  useEffect(() => {
    const h = handleRef.current
    if (!h) return
    if (prophetSlug) h.setProphet(prophetSlug)
    else h.setScene(scene)
    if (typeof activeIndex === 'number') h.setActiveIndex(activeIndex)
  }, [scene, prophetSlug, activeIndex])

  if (loadError) {
    return (
      <div className="pws-fallback pws-fallback-2d" role="alert">
        <div className="pws-fallback-intro"><strong>The 3D world could not start — here is the illustrated 2D version.</strong><span>{loadError}</span></div>
        <div className="pws-fallback-grid" aria-label="Twenty-five prophet story cards">
          {[...PROPHETS].sort((a,b)=>a.order-b.order).map((p,i)=>{const meta=storyMeta(p.slug);const cover=meta?.cover || '/art/photos/garden.jpg';return <article key={p.slug} className={prophetSlug===p.slug?'is-active':''}><img src={assetUrl(cover)} alt="" loading="lazy"/><div><span>{String(p.order).padStart(2,'0')}</span><h2>{p.name_en} <em dir="rtl">{p.name_ar}</em></h2><p>{p.tagline}</p><small>{meta?.chapters.length??0} chapters · sourced story + scene</small><nav><button type="button" onClick={()=>cb.current.onNodePick?.(i)}>Show scene details</button><a href={`/islam/prophets/${p.slug}`}>Read story →</a></nav></div></article>})}
        </div>
      </div>
    )
  }

  return <canvas ref={canvasRef} className={className ?? 'pws-canvas'} aria-label="Interactive 3D world of the prophets" />
}
