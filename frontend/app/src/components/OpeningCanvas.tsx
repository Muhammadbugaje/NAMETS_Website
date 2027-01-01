import { useEffect, useRef } from 'react'

/** Two light openings drawn on a plain canvas: lanterns over a city, and a gold star pattern. */
export default function OpeningCanvas({ scene, speed = 100, onReady }: { scene: 'lanterns' | 'pattern'; speed?: number; onReady?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const ready = useRef(onReady)
  ready.current = onReady
  useEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext('2d')
    if (!c) { ready.current?.(); return }
    const pace = Math.max(50, Math.min(200, speed)) / 100
    let w = 0, h = 0, raf = 0, t = 0, last = performance.now(), told = false, small = 1, frames = -25, spent = 0
    const draw = scene === 'lanterns' ? lanterns() : pattern()
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * small
      w = canvas.clientWidth || 1; h = canvas.clientHeight || 1
      canvas.width = w * dpr; canvas.height = h * dpr
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()
    const watch = new ResizeObserver(size)
    watch.observe(canvas)
    const frame = (now: number) => {
      t += Math.min(.08, Math.max(0, (now - last) / 1000)) * pace
      if (frames >= 0) spent += Math.min(120, now - last)
      last = now
      if (++frames === 20) { if (spent > 680 && small > .5) { small *= .7; size() } frames = 0; spent = 0 }
      draw(c, w, h, t)
      if (!told) { told = true; ready.current?.() }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); watch.disconnect() }
  }, [scene, speed])
  return <canvas ref={ref} className="nm-opening-canvas" aria-hidden="true" />
}

type Draw = (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void
const rand = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
const ease = (x: number) => 1 - (1 - Math.max(0, Math.min(1, x))) ** 3

/** Domes and minarets in three depths, with lit windows, under a crescent. */
function lanterns(): Draw {
  const N = 46
  const city = (c: CanvasRenderingContext2D, w: number, base: number, unit: number, seed: number, colour: string, lit: boolean) => {
    c.fillStyle = colour
    c.beginPath(); c.moveTo(0, base + 999)
    let x = -unit, i = seed
    c.lineTo(0, base)
    const windows: [number, number][] = []
    while (x < w + unit) {
      const kind = rand(i), a = unit * (.8 + rand(i + .3) * .7)
      if (kind < .3) { // minaret
        const mw = unit * .16, mh = unit * (2.2 + rand(i + .6)), m = x + unit * .2
        c.lineTo(m, base); c.lineTo(m, base - mh); c.lineTo(m - mw * .5, base - mh); c.lineTo(m - mw * .5, base - mh - mw * .6); c.lineTo(m, base - mh - mw * .6)
        c.lineTo(m + mw * .5, base - mh - mw * 3.4); c.lineTo(m + mw, base - mh - mw * .6); c.lineTo(m + mw * 1.5, base - mh - mw * .6); c.lineTo(m + mw * 1.5, base - mh); c.lineTo(m + mw, base - mh); c.lineTo(m + mw, base)
        x = m + mw + unit * .1
      } else if (kind < .62) { // dome on a drum
        const r = a * .5, y = base - a * .7
        c.lineTo(x, base); c.lineTo(x, y); c.bezierCurveTo(x - r * .15, y - r * .8, x + r * .7, y - r * 1.05, x + r, y - r * 1.65); c.bezierCurveTo(x + r * 1.3, y - r * 1.05, x + r * 2.15, y - r * .8, x + a, y); c.lineTo(x + a, base)
        windows.push([x + a * .5, y + a * .3]); x += a
      } else { // house
        const y = base - a * (.35 + rand(i + .8) * .6)
        c.lineTo(x, y); c.lineTo(x + a, y); windows.push([x + a * .3, y + a * .22], [x + a * .68, y + a * .22]); x += a
      }
      i++
    }
    c.lineTo(w, base); c.lineTo(w, base + 999); c.closePath(); c.fill()
    if (!lit) return
    c.fillStyle = '#ffcf7a'
    for (const [wx, wy] of windows) { const s = unit * .055; c.beginPath(); c.arc(wx, wy, s, Math.PI, 0); c.lineTo(wx + s, wy + s * 2.4); c.lineTo(wx - s, wy + s * 2.4); c.fill() }
  }
  return (c, w, h, t) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#081226'); sky.addColorStop(.45, '#1d2a52'); sky.addColorStop(.72, '#6a4664'); sky.addColorStop(1, '#c87a55')
    c.globalAlpha = 1; c.fillStyle = sky; c.fillRect(0, 0, w, h)
    c.fillStyle = '#f2ecff'
    for (let i = 0; i < 90; i++) { c.globalAlpha = (.25 + .6 * rand(i + 5)) * (.7 + .3 * Math.sin(t * 2 + i)); c.fillRect(rand(i) * w, rand(i + 400) * h * .5, 1.6, 1.6) }
    c.globalAlpha = 1
    const u = Math.max(46, Math.min(110, w / 11)), up = (1 - ease(t / 1.6)) * u, mx = w * .78, my = h * .17, mr = Math.min(w, h) * .055
    c.save(); c.shadowColor = '#ffe9b0'; c.shadowBlur = 36; c.fillStyle = '#fff3cf'
    c.beginPath(); c.arc(mx, my, mr, .35 * Math.PI, 1.72 * Math.PI); c.arc(mx + mr * .42, my - mr * .2, mr * .8, 1.62 * Math.PI, .42 * Math.PI, true); c.fill(); c.restore()
    city(c, w, h * .74 + up * .5, u * .62, 3, '#4b3a5c', false)
    const lamp = (i: number) => {
      const depth = .35 + rand(i + 90) * .65, age = (t * (.05 + .035 * depth) + rand(i + 20) + .18) % 1.15
      const y = h * (.92 - age), x = (rand(i) * 1.1 - .05) * w + Math.sin(t * .6 + i) * 14 * depth, s = 6 + 17 * depth * Math.min(1, w / 900 + .35)
      const a = Math.min(1, age * 7) * Math.min(1, Math.max(0, 1.1 - age) * 5)
      if (a <= 0) return
      c.save(); c.translate(x, y); c.rotate(Math.sin(t * .9 + i) * .07)
      c.globalAlpha = a * .55
      const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 3.4); g.addColorStop(0, 'rgba(255,190,90,.75)'); g.addColorStop(1, 'rgba(255,160,60,0)')
      c.fillStyle = g; c.fillRect(-s * 3.4, -s * 3.4, s * 6.8, s * 6.8)
      c.globalAlpha = a
      const b = c.createLinearGradient(0, -s, 0, s); b.addColorStop(0, '#d9662a'); b.addColorStop(.55, '#ff9f3f'); b.addColorStop(1, '#fff0b8')
      c.fillStyle = b; c.beginPath(); c.moveTo(-s * .5, s); c.bezierCurveTo(-s * .9, s * .1, -s * .8, -s, 0, -s); c.bezierCurveTo(s * .8, -s, s * .9, s * .1, s * .5, s); c.closePath(); c.fill()
      c.fillStyle = '#7c3315'; c.fillRect(-s * .5, s * .95, s, s * .14); c.restore()
    }
    for (let i = 0; i < N / 2; i++) lamp(i)
    city(c, w, h * .82 + up * .8, u * .9, 41, '#2a2340', true)
    for (let i = N / 2; i < N; i++) lamp(i)
    city(c, w, h * .93 + up, u * 1.25, 77, '#120f20', true)
  }
}

/** Eight-pointed stars and the crosses between them, drawn outward from the middle. */
function pattern(): Draw {
  const R8 = Math.PI / 4
  return (c, w, h, t) => {
    const bg = c.createRadialGradient(w / 2, h * .42, 0, w / 2, h * .42, Math.max(w, h) * .75)
    bg.addColorStop(0, '#14614a'); bg.addColorStop(.5, '#0b3a2c'); bg.addColorStop(1, '#041811')
    c.globalAlpha = 1; c.fillStyle = bg; c.fillRect(0, 0, w, h)
    const s = Math.max(104, Math.min(190, w / 7)), cx = w / 2, cy = h * .4, far = Math.hypot(w, h) / 2
    c.save(); c.translate(cx, cy); c.rotate(Math.sin(t * .12) * .05); const zoom = 1.12 - .12 * ease(t / 3.4); c.scale(zoom, zoom)
    c.lineCap = 'round'; c.lineJoin = 'round'
    const nx = Math.ceil(w / s / 2) + 1, ny = Math.ceil(h / s / 1.5) + 1
    for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) {
      const x = i * s, y = j * s, d = Math.hypot(x, y), p = ease((t - d / far * 1.9) / 1.5)
      if (p <= 0) continue
      const wave = .5 + .5 * Math.sin(t * 1.5 - d / s * .9), r = s * .5, inner = r * .765
      c.save(); c.translate(x, y)
      // the star itself: two squares turned by 45 degrees, traced as one outline
      const pts: [number, number][] = []
      for (let k = 0; k < 16; k++) { const q = k * R8 / 2 - Math.PI / 2, rr = k % 2 ? inner : r; pts.push([Math.cos(q) * rr, Math.sin(q) * rr]) }
      c.globalAlpha = p * (.1 + .16 * wave); c.fillStyle = '#e9c87c'; c.beginPath(); pts.forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath(); c.fill()
      const line = (path: [number, number][], width: number, alpha: number) => {
        let len = 0; for (let k = 1; k < path.length; k++) len += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1])
        c.setLineDash([len * p, len]); c.lineWidth = width; c.globalAlpha = alpha; c.beginPath(); path.forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke()
      }
      c.strokeStyle = '#f3d68f'; line([...pts, pts[0]], 2, .55 + .45 * wave)
      // a smaller star turning slowly inside
      c.save(); c.rotate(t * .22 * ((i + j) % 2 ? 1 : -1))
      for (const turn of [0, R8]) { const q: [number, number][] = [0, 1, 2, 3, 4].map((k) => [Math.cos(k * 2 * R8 + turn) * r * .44, Math.sin(k * 2 * R8 + turn) * r * .44]); c.strokeStyle = '#d9ad52'; line(q, 1.3, .8) }
      c.restore()
      // straps that fill the cross between four stars
      c.strokeStyle = '#8fc9ac'
      for (let k = 0; k < 4; k++) { c.save(); c.rotate(k * 2 * R8); line([[r * .707, r * .707], [s * .5, s * .36]], 1.1, .5); line([[r * .707, r * .707], [s * .36, s * .5]], 1.1, .5); c.restore() }
      c.restore()
    }
    c.restore(); c.setLineDash([]); c.globalAlpha = 1
    const glow = c.createRadialGradient(cx, cy, 0, cx, cy, Math.min(w, h) * .42); glow.addColorStop(0, `rgba(255,226,150,${.3 * ease(t / 2)})`); glow.addColorStop(1, 'rgba(255,226,150,0)')
    c.fillStyle = glow; c.fillRect(0, 0, w, h)
  }
}
