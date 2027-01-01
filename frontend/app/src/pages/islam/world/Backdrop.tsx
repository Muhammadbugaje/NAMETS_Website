import { useEffect, useRef, useState } from 'react'
import { assetUrl } from '../storyLoader'
import type { World } from './engine'
import { VERSION, type Place } from './places'
import { worldSupport } from './support'

export interface BackdropHandle { ride(yaw: number, zoom: number): void }

/**
 * A place behind a page that scrolls. It shows the painted picture at once,
 * then the living scene over it where the device can draw one.
 */
export default function Backdrop({ place, next, moving, handle }: { place: Place; next?: Place; moving: boolean; handle: { current: BackdropHandle | null } }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const [ready, setReady] = useState(false)
  const [live, setLive] = useState(false)
  const [pictures, setPictures] = useState([place])

  useEffect(() => { setPictures((was) => (was[was.length - 1].id === place.id ? was : [...was.slice(-1), place])) }, [place])

  useEffect(() => {
    if (!moving) return
    let on = true
    // The words come first: the scene starts once the page is quiet.
    const wait = setTimeout(async () => {
      const s = await worldSupport()
      if (!on || s.flat) return
      try {
        const { createWorld } = await import('./engine')
        if (!on || !canvas.current) return
        const w = createWorld(canvas.current, { names: [], onLantern() {}, onHover() {}, onLost: () => setLive(false), onSlow: () => w.setStill(true) })
        w.setQuality(window.innerWidth < 900 ? 'low' : 'medium')
        w.setTurning(false)
        world.current = w
        handle.current = w
        setReady(true)
      } catch { /* the picture stays */ }
    }, 900)
    return () => { on = false; clearTimeout(wait); world.current?.dispose(); world.current = null; handle.current = null; setReady(false); setLive(false) }
  }, [moving, handle])

  useEffect(() => {
    if (!ready) return
    let on = true
    world.current?.go(place).then(() => { if (on) setLive(true) }).catch(() => { if (on) setLive(false) })
    if (next) world.current?.warm(next)
    return () => { on = false }
  }, [ready, place, next])

  return (
    <div className="st-scene" aria-hidden="true">
      {pictures.map((p) => <img key={p.id} src={assetUrl(`world/posters/${p.id}.webp?v=${VERSION}`)} alt="" width={960} height={600} />)}
      {moving && <canvas ref={canvas} className={live ? 'is-live' : undefined} />}
      <i />
    </div>
  )
}
