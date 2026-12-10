import { useEffect, useRef, useState } from 'react'
import type { WorldHandle } from './types'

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
      <div className="pws-fallback" role="alert">
        <strong>The 3D world could not start.</strong>
        <span>{loadError}</span>
      </div>
    )
  }

  return <canvas ref={canvasRef} className={className ?? 'pws-canvas'} aria-label="Interactive 3D world of the prophets" />
}
