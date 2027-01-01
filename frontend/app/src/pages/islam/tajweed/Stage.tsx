import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../../lib/config'

/**
 * A small three.js stage. `rosette` is the gold flower that marks the end of an
 * ayah in decorated copies of the Qur'an. `lamp` is a glass mosque lamp, hung
 * for the learner of the week. It draws only while it is on screen.
 */
export default function Stage({ kind, lit = 1, burst = 0, className = '' }: { kind: 'rosette' | 'lamp'; lit?: number; burst?: number; className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const want = useRef({ lit, burst })
  want.current = { lit, burst }
  const [flat, setFlat] = useState(false)

  useEffect(() => {
    const el = host.current!
    let off = false, tidy = () => {}
    void (async () => {
      let T: typeof import('../../../lib/three')
      try { T = await import('../../../lib/three') } catch { setFlat(true); return }
      if (off) return
      let gl: InstanceType<typeof T.WebGLRenderer>
      try { gl = new T.WebGLRenderer({ antialias: window.innerWidth > 640, alpha: true, powerPreference: 'low-power' }) } catch { setFlat(true); return }
      const calm = prefersReducedMotion()
      gl.outputColorSpace = T.SRGBColorSpace
      el.appendChild(gl.domElement)
      const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 50)
      cam.position.set(0, 0, 8.4)
      scene.add(new T.HemisphereLight(0xfff3d6, 0x20304a, 1.5))
      const key = new T.DirectionalLight(0xfff0cf, 2.6); key.position.set(3, 4, 5); scene.add(key)
      const rim = new T.DirectionalLight(0x7fb4ff, 1.5); rim.position.set(-4, -1, -2); scene.add(rim)
      const body = new T.Group(); scene.add(body)
      const gold = new T.MeshStandardMaterial({ color: 0xf0b840, metalness: .22, roughness: .3, emissive: 0x5a3a00, emissiveIntensity: .5 })
      const blue = new T.MeshStandardMaterial({ color: 0x2f74d0, metalness: .1, roughness: .42 })
      const petals: { m: InstanceType<typeof T.Mesh>; mat: InstanceType<typeof T.MeshStandardMaterial> }[] = []
      const geos: { dispose(): void }[] = []
      const keep = <G extends { dispose(): void }>(g: G) => { geos.push(g); return g }

      if (kind === 'rosette') {
        const petal = (r: number, w: number, depth: number) => {
          const s = new T.Shape()
          s.moveTo(0, 0); s.bezierCurveTo(w, r * .25, w, r * .68, 0, r); s.bezierCurveTo(-w, r * .68, -w, r * .25, 0, 0)
          return keep(new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .035, bevelThickness: .045, bevelSegments: 2, curveSegments: 10 }))
        }
        const ring = (n: number, r: number, w: number, depth: number, z: number, base: InstanceType<typeof T.MeshStandardMaterial>, turn: number) => {
          const g = petal(r, w, depth)
          for (let i = 0; i < n; i++) {
            const mat = keep(base.clone()), m = new T.Mesh(g, mat)
            m.rotation.z = (i / n) * Math.PI * 2 + turn; m.position.z = z
            body.add(m); petals.push({ m, mat })
          }
        }
        ring(12, 1.95, .34, .1, -.16, blue, Math.PI / 12)
        ring(12, 1.6, .28, .12, .02, gold, 0)
        ring(8, .98, .26, .12, .18, blue, Math.PI / 8)
        ring(8, .74, .18, .12, .32, gold, 0)
        const boss = new T.Mesh(keep(new T.SphereGeometry(.26, 24, 16)), gold); boss.position.z = .44; body.add(boss)
        const rim1 = new T.Mesh(keep(new T.TorusGeometry(2.14, .045, 10, 72)), gold); body.add(rim1)
      } else {
        const line = [[.0, -1.5], [.34, -1.5], [.42, -1.42], [.2, -1.2], [.22, -1.05], [.78, -.6], [.98, -.1], [.84, .34], [.46, .62], [.5, .78], [.86, 1.34]].map(([x, y]) => new T.Vector2(x, y))
        const glass = new T.MeshStandardMaterial({ color: 0xf3d48a, emissive: 0xffa53a, emissiveIntensity: .55, metalness: .1, roughness: .2, transparent: true, opacity: .62, side: T.DoubleSide })
        body.add(new T.Mesh(keep(new T.LatheGeometry(line, 48)), glass))
        for (const [r, y, t] of [[.99, -.1, .05], [.47, .66, .045], [.86, 1.34, .04], [.38, -1.46, .05]]) { const m = new T.Mesh(keep(new T.TorusGeometry(r, t, 10, 64)), gold); m.rotation.x = Math.PI / 2; m.position.y = y; body.add(m) }
        const medal = keep(new T.SphereGeometry(.13, 16, 12))
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, m = new T.Mesh(medal, blue); m.scale.set(1, 1.3, .45); m.position.set(Math.sin(a) * .95, -.34, Math.cos(a) * .95); m.rotation.y = a; body.add(m) }
        const chain = keep(new T.CylinderGeometry(.018, .018, 1.9, 6))
        for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, m = new T.Mesh(chain, gold); m.position.set(Math.sin(a) * .42, 2.2, Math.cos(a) * .42); m.rotation.set(Math.cos(a) * -.47, 0, Math.sin(a) * .47); body.add(m) }
        const flame = new T.PointLight(0xffb04a, 9, 7); flame.position.y = -.2; body.add(flame)
        const wick = new T.Mesh(keep(new T.SphereGeometry(.14, 16, 12)), keep(new T.MeshBasicMaterial({ color: 0xfff1c4 }))); wick.scale.y = 1.9; wick.position.y = -.25; body.add(wick)
        body.scale.setScalar(.92); body.position.y = -.35
        geos.push(glass)
      }

      // gold dust: still motes, thrown outwards on a burst
      const N = 90, pos = new Float32Array(N * 3), vel: number[][] = []
      const reset = (i: number, out: boolean) => {
        const a = Math.random() * Math.PI * 2, r = out ? .4 : 1.2 + Math.random() * 2.2
        pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r; pos[i * 3 + 2] = Math.random() * 1.6 - .4
        vel[i] = out ? [Math.cos(a) * (2 + Math.random() * 4), Math.sin(a) * (2 + Math.random() * 4) + 1, Math.random() * 2] : [0, .05 + Math.random() * .12, 0]
      }
      for (let i = 0; i < N; i++) reset(i, false)
      const dustGeo = keep(new T.BufferGeometry()); dustGeo.setAttribute('position', new T.BufferAttribute(pos, 3))
      const dustMat = keep(new T.PointsMaterial({ color: 0xffd778, size: .055, transparent: true, opacity: .85, depthWrite: false }))
      scene.add(new T.Points(dustGeo, dustMat))

      let w = 0, h = 0
      const size = () => { w = el.clientWidth || 1; h = el.clientHeight || 1; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6)); gl.setSize(w, h); cam.aspect = w / h; cam.position.z = w < h ? 8.4 * Math.min(1.5, h / w) : 8.4; cam.updateProjectionMatrix() }
      size()
      const watch = new ResizeObserver(() => { size(); if (calm) draw(0) }); watch.observe(el)
      let px = 0, py = 0
      const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - .5) * 2; py = ((e.clientY - r.top) / r.height - .5) * 2; px = Math.max(-1.4, Math.min(1.4, px)); py = Math.max(-1.4, Math.min(1.4, py)) }
      window.addEventListener('pointermove', move, { passive: true })

      let t = 0, level = calm ? want.current.lit : 0, seen = calm ? want.current.burst : 0, kick = 0
      const grey = new T.Color(0x8d97a3)
      const colours = petals.map((p) => p.mat.color.clone())
      function draw(dt: number) {
        t += dt
        level += (want.current.lit - level) * Math.min(1, dt * 2.4 || 1)
        if (want.current.burst !== seen) { seen = want.current.burst; kick = 1; for (let i = 0; i < N; i++) reset(i, true) }
        kick *= Math.pow(.18, dt)
        petals.forEach((p, i) => {
          const on = Math.max(0, Math.min(1, level * petals.length - i))
          p.mat.color.copy(grey).lerp(colours[i], on)
          const s = .9 + on * .1 + kick * .16 * Math.sin(i * 1.7 + t * 14)
          p.m.scale.set(s, s, 1)
        })
        if (kind === 'rosette') { body.rotation.y += (px * .5 + Math.sin(t * .7) * .22 + kick * 3 - body.rotation.y) * Math.min(1, dt * 4 || 1); body.rotation.x += (py * .35 + Math.sin(t * .5) * .08 - body.rotation.x) * Math.min(1, dt * 4 || 1); body.rotation.z = t * .06 + (1 - Math.exp(-t * 1.6)) }
        else { body.rotation.y = t * .35 + px * .3; body.rotation.z = Math.sin(t * 1.1) * .07; body.rotation.x = Math.sin(t * .8) * .035 }
        for (let i = 0; i < N; i++) {
          const v = vel[i]; pos[i * 3] += v[0] * dt; pos[i * 3 + 1] += v[1] * dt; pos[i * 3 + 2] += v[2] * dt
          v[0] *= Math.pow(.25, dt); if (v[1] > .15) v[1] -= dt * 1.2; if (Math.abs(pos[i * 3 + 1]) > 3.4 || Math.abs(pos[i * 3]) > 5) reset(i, false)
        }
        dustGeo.attributes.position.needsUpdate = true
        gl.render(scene, cam)
      }
      let raf = 0, last = 0, seenNow = true
      const loop = (now: number) => { draw(Math.min(.05, last ? (now - last) / 1000 : .016)); last = now; raf = seenNow && !document.hidden ? requestAnimationFrame(loop) : 0 }
      const wake = () => { if (!raf && seenNow && !document.hidden && !calm) { last = 0; raf = requestAnimationFrame(loop) } }
      const eye = new IntersectionObserver(([e]) => { seenNow = e.isIntersecting; wake() }); eye.observe(el)
      document.addEventListener('visibilitychange', wake)
      if (calm) { t = 1; draw(0) } else raf = requestAnimationFrame(loop)
      tidy = () => { cancelAnimationFrame(raf); eye.disconnect(); watch.disconnect(); document.removeEventListener('visibilitychange', wake); window.removeEventListener('pointermove', move); geos.forEach((g) => g.dispose()); gold.dispose(); blue.dispose(); gl.dispose(); gl.forceContextLoss(); gl.domElement.remove() }
    })()
    return () => { off = true; tidy() }
  }, [kind])

  return <div ref={host} className={`tj-stage is-${kind} ${className}`} aria-hidden="true">{flat && <Rosette stars={3} />}</div>
}

/** The same flower, flat: used for every lesson on the path. */
export function Rosette({ stars, test, size = 76 }: { stars: number; test?: boolean; size?: number }) {
  const n = test ? 12 : 8
  const ring = (count: number, r: number, w: number, cls: string, turn = 0) => Array.from({ length: count }, (_, i) =>
    <path key={`${cls}${i}`} className={cls} transform={`rotate(${(i / count) * 360 + turn})`} d={`M0 0C${w} ${-r * .3} ${w} ${-r * .7} 0 ${-r}C${-w} ${-r * .7} ${-w} ${-r * .3} 0 0Z`} />)
  return (
    <svg className={`tj-ros s${stars}`} viewBox="-50 -50 100 100" width={size} height={size} aria-hidden="true">
      <circle r="47" className="r0" />
      <g className="g1">{ring(n, 45, 13, 'p1')}</g><g className="g2">{ring(n, 36, 10, 'p2', 180 / n)}</g><g className="g3">{ring(n, 25, 8, 'p3')}</g>
      <circle r="15" className="c" />
    </svg>
  )
}
