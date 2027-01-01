/**
 * What happens in a place, once you are standing in it.
 *
 * Every place has a story clock. Pieces built in Blender carry their cue in
 * their name ("@topple:11:2:84:200#3" falls at second 11, for 2 seconds), and
 * the scenes that need more than a cue are written out below: the serpents,
 * the parting of the sea, the star and the moon and the sun, the ants.
 *
 * No prophet, angel or person is ever drawn. A ray of light stands for them.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshPhongMaterial, Points, Quaternion, ShaderMaterial, SphereGeometry, Vector3,
} from 'three'
import type { Place } from './places'

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const DEG = Math.PI / 180

/** What the engine lends to a place while its story plays. */
export interface Ground {
  stage: Group
  uniforms: { uTime: { value: number }; uWind: { value: number }; uSwell: { value: number }; uScale: { value: number } }
  /** Still-standing land, and the two skins whose legs walk. */
  land: Material; camel: Material; sheep: Material
  ray: Group
  groundAt(x: number, z: number): number
  flash(): void
  /** Move what the visitor looks at, unless they are looking around themselves. */
  look(x: number, y: number, z: number, zoom: number): void
}
interface SkyCue { name: string; sunAt?: [number, number, number]; disc?: number; /** How much of the weather is in the air, 0 to 1. */ air?: number }
interface Scene {
  length: number
  /** The moment shown when movement is turned off. */
  still: number
  /** The end runs into the beginning, so nothing needs to be covered. */
  seamless?: boolean
  /** The view stays in front, because there is something solid on the other sides. */
  facing?: boolean
  update(T: number, dt: number): void
  sky?(T: number): SkyCue
  dispose?(): void
}

/* ------------------------------------------------------------------ cues */
interface Act { mesh: Mesh; kind: string; start: number; dur: number; a: number; b: number; home: Vector3; spot: Vector3; onGround: boolean; was: number; skin: string; rest: Material }
const CUE = /^@(\w+):([^:]+):([^:]+):([^:]+):([^#]+)#([a-z]*)/
export const skinOf = (name: string) => CUE.exec(name)?.[6] ?? ''

/** Ground dust, splashes and falling stones: a small pool of dots. */
function puffs(uScale: { value: number }) {
  const N = 260, at = new Float32Array(N * 3), look = new Float32Array(N * 2), tint = new Float32Array(N * 3)
  const speed = new Float32Array(N * 3), life = new Float32Array(N), full = new Float32Array(N), pull = new Float32Array(N), size = new Float32Array(N)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(at, 3)); geometry.setAttribute('look', new BufferAttribute(look, 2)); geometry.setAttribute('tint', new BufferAttribute(tint, 3))
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uScale },
    vertexShader: 'attribute vec2 look; attribute vec3 tint; varying vec4 c; uniform float uScale; void main(){ c = vec4(tint, look.y); vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(look.x * uScale * 900. / max(-m.z, 1.), 260.); }',
    fragmentShader: 'varying vec4 c; void main(){ float k = smoothstep(.5, .12, length(gl_PointCoord - .5)) * c.a; if (k < .01) discard; gl_FragColor = vec4(c.rgb, k);\n#include <colorspace_fragment>\n }',
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  const color = new Color()
  let next = 0, live = 0
  return {
    points,
    emit(x: number, y: number, z: number, hex: number, o: { up?: number; out?: number; size?: number; life?: number; pull?: number } = {}) {
      const i = next; next = (next + 1) % N
      const a = Math.random() * 6.283, r = (o.out ?? 1) * (.3 + Math.random() * .7)
      at.set([x, y, z], i * 3); speed.set([Math.cos(a) * r, (o.up ?? 1) * (.6 + Math.random() * .6), Math.sin(a) * r], i * 3)
      full[i] = life[i] = (o.life ?? 1.4) * (.7 + Math.random() * .6); pull[i] = o.pull ?? 0; size[i] = o.size ?? .5
      color.set(hex); tint.set([color.r, color.g, color.b], i * 3)
      live = 2
    },
    step(dt: number) {
      if (!live) return
      let any = false
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { look[i * 2 + 1] = 0; continue }
        any = true
        life[i] -= dt
        speed[i * 3 + 1] -= pull[i] * dt
        const slow = pull[i] ? 1 : Math.exp(-dt * 1.6)
        for (let k = 0; k < 3; k++) { speed[i * 3 + k] *= slow; at[i * 3 + k] += speed[i * 3 + k] * dt }
        const t = clamp(life[i] / full[i])
        look[i * 2] = size[i] * (pull[i] ? 1 : 1.7 - t); look[i * 2 + 1] = pull[i] ? Math.min(1, t * 3) : t * t * .55
      }
      if (!any) live--
      for (const k of ['position', 'look', 'tint']) geometry.getAttribute(k).needsUpdate = true
    },
    dispose() { geometry.dispose(); material.dispose() },
  }
}
type Puffs = ReturnType<typeof puffs>

const back = (t: number) => { const u = t - 1; return 1 + 2.3 * u ** 3 + 1.3 * u ** 2 }
const axis = new Vector3(), turnBy = new Quaternion()

function play(c: Act, T: number, t: number, g: Ground, dust: Puffs, quiet: boolean) {
  const m = c.mesh, e = clamp((T - c.start) / c.dur), before = c.was
  c.was = e
  const busy = e > 0 && e < 1
  switch (c.kind) {
    case 'grow': m.scale.setScalar(Math.max(.01, 100 * back(e))); m.visible = e > 0; break
    case 'show': m.scale.setScalar(Math.max(.01, 100 * back(e))); m.visible = e > 0
      if (!quiet && before === 0 && busy) for (let i = 0; i < 5; i++) dust.emit(c.spot.x, c.spot.y, c.spot.z, 0xffdf8f, { up: .8, out: .9, size: .22, life: .9 })
      break
    case 'hide': m.scale.setScalar(Math.max(.01, 100 * (1 - e))); m.visible = e < 1; break
    case 'tall': m.scale.y = Math.max(.01, 100 * (1 - (1 - e) ** 2)); m.visible = e > 0; break
    case 'drop': {
      const f = Math.min(1, e / .72), b = e > .72 ? Math.sin((e - .72) / .28 * Math.PI) * .05 : 0
      m.visible = e > 0; m.position.y = c.home.y + c.a * (1 - f * f + b); break
    }
    case 'lower': m.visible = e > 0; m.position.y = c.home.y + c.a * (1 - e) ** 2 * (1 + e)
      if (!quiet && busy && Math.random() < .5) dust.emit(c.spot.x + (Math.random() - .5) * 6, m.position.y + c.spot.y, c.spot.z + (Math.random() - .5) * 2, 0xffe3a0, { up: .6, out: .4, size: .25, life: 1.8 })
      break
    case 'rise': m.position.y = c.home.y - c.a * (1 - smooth(0, 1, e)); break
    case 'slide': m.position.x = c.home.x + c.a * smooth(0, 1, e)
      if (busy) { m.position.z = c.home.z + Math.sin(t * 40) * .03; if (!quiet && Math.random() < .5) dust.emit(c.spot.x - c.a * .3, c.spot.y, c.spot.z + 1, 0xd8b08a, { size: .8, up: 1.2 }) }
      break
    case 'topple': {
      // It shudders first, then goes over like a hollow trunk.
      const shake = T > c.start - 1.6 && e === 0 ? Math.sin(t * 34 + c.start) * .008 * smooth(c.start - 1.6, c.start, T) : 0
      const f = Math.min(1, e / .8), swing = f ** 2.6 - (e > .8 ? Math.sin((e - .8) / .2 * Math.PI) * .025 : 0)
      const d = c.b * DEG
      axis.set(Math.sin(d) * -1, 0, -Math.cos(d))   // across the way it falls, in the ground's own plane
      m.quaternion.setFromAxisAngle(axis, c.a * DEG * swing + shake)
      if (!quiet && before < .8 && e >= .8) for (let i = 0; i < 9; i++) {
        const far = (c.spot.y - c.home.y) * 2 * Math.random()
        dust.emit(c.home.x + Math.cos(d) * far, c.home.y + .5, c.home.z - Math.sin(d) * far, 0xdcc09a, { size: 1.1, up: 1.3, out: 2.2, life: 2 })
      }
      break
    }
    case 'come': case 'sail': {
      const ox = c.a * (1 - e), oz = -c.b * (1 - e), x = c.spot.x + ox, z = c.spot.z + oz
      let y = c.home.y
      if (c.onGround) y += g.groundAt(x, z) - g.groundAt(c.spot.x, c.spot.z)
      if (c.skin === 'camel' || c.skin === 'sheep') {
        m.rotation.y = Math.atan2(-c.b, c.a) * -1 + Math.PI
        m.material = busy ? (c.skin === 'camel' ? g.camel : g.sheep) : c.rest
        y += busy ? Math.abs(Math.sin(t * 2.6 + c.start)) * .05 : 0
      } else if (c.kind === 'sail') { y += Math.sin(t * 1.5) * .06 + (c.skin === 'cloth' ? Math.sin(t * 2.2) * .7 * (1 - e) + 4 * (1 - e) : 0); m.rotation.y = Math.sin(t * .5) * .35 * (c.skin === 'cloth' ? 1 - e : 1) }
      m.position.set(c.home.x + ox, y, c.home.z + oz)
      break
    }
    case 'turn': m.rotation.y = c.a * DEG * smooth(0, 1, e); break
    case 'tilt': m.rotation.z = Math.sin(t * 1.1) * .2 * (1 - smooth(c.start, c.start + 6, T)) + Math.sin(t * .8) * .02; break
    case 'dip': m.scale.y = 100 * (1 + c.a * Math.sin(Math.PI * e) ** 1.3); break
    case 'stroll': {
      // A slow round about its own patch of grass, with a stop now and then to graze.
      const v = t * .55 / c.a + c.start, a = v + Math.sin(v * 3) * .33, go = 1 + Math.cos(v * 3) > .12
      const x = c.home.x + Math.cos(a) * c.a, z = c.home.z + Math.sin(a) * c.a
      m.position.set(x, c.home.y + g.groundAt(x, z) - g.groundAt(c.home.x, c.home.z), z)
      m.rotation.y = -a - Math.PI / 2
      m.material = go ? (c.skin === 'camel' ? g.camel : g.sheep) : c.rest
    }
  }
  // Water that is arriving throws drops of itself into the air.
  if (!quiet && c.b === 1 && c.skin === 'water' && e > 0 && Math.random() < (T < c.start + 9 ? .5 : .16)) {
    dust.emit(c.home.x, c.home.y + .1, c.home.z, Math.random() < .5 ? 0xffffff : 0xa9e6e2, { up: 2.6, out: .9, size: .13, life: .9, pull: 7 })
  }
  return busy
}

/* ------------------------------------------------------------------ a body that bends */
class Tube {
  readonly mesh: Mesh
  private at: Float32Array
  constructor(readonly rings: number, color: (ring: number, side: number, out: Color) => void, material: Material, private readonly sides = 8) {
    const n = rings * this.sides, c = new Color(), colors = new Float32Array(n * 3), index: number[] = []
    this.at = new Float32Array(n * 3)
    for (let i = 0; i < rings; i++) for (let k = 0; k < this.sides; k++) {
      color(i, k, c); colors.set([c.r, c.g, c.b], (i * this.sides + k) * 3)
      if (i < rings - 1) { const a = i * this.sides + k, b = i * this.sides + (k + 1) % this.sides; index.push(a, b, a + this.sides, b, b + this.sides, a + this.sides) }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(this.at, 3)); geometry.setAttribute('color', new BufferAttribute(colors, 3)); geometry.setIndex(index)
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true
  }
  /** Bend it along these points, as thick as `radius` says at each. */
  set(points: Vector3[], radius: (i: number) => number) {
    const d = Tube.d, s = Tube.s, u = Tube.u
    for (let i = 0; i < this.rings; i++) {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(this.rings - 1, i + 1)], p = points[i], r = radius(i)
      d.subVectors(b, a); if (d.lengthSq() < 1e-9) d.set(1, 0, 0); d.normalize()
      s.crossVectors(Tube.up, d); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize()
      u.crossVectors(d, s)
      for (let k = 0; k < this.sides; k++) {
        const t = k / this.sides * Math.PI * 2, x = Math.cos(t) * r * 1.08, y = Math.sin(t) * r * .92, o = (i * this.sides + k) * 3
        this.at[o] = p.x + s.x * x + u.x * y; this.at[o + 1] = p.y + s.y * x + u.y * y; this.at[o + 2] = p.z + s.z * x + u.z * y
      }
    }
    this.mesh.geometry.getAttribute('position').needsUpdate = true
  }
  private static up = new Vector3(0, 1, 0); private static d = new Vector3(); private static s = new Vector3(); private static u = new Vector3()
}

/* ------------------------------------------------------------------ Musa: the staff and the ropes */
function serpents(g: Ground, dust: Puffs): Scene {
  const skin = new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }), all = new Group()
  g.stage.add(all)
  const FLOOR = .02, trash: { dispose(): void }[] = [skin]

  /* What the magicians threw: ropes and staffs that only seem to live. */
  const browns = [0xc8a46c, 0x8a6238, 0xb98a4e, 0xd6bd8c, 0x74502f]
  const spots: [number, number, number][] = [[1.5, 1.9, .25], [-1.5, -1.4, 1.2], [3.0, -2.6, 2.7], [-3.0, -5, .7], [1.1, -6, 1.9]]
  const RINGS = 22, FIRST = 13.4, EACH = 1.75
  const prey = Array.from({ length: 10 }, (_, k) => {
    const [x, z, turn] = spots[k >> 1], side = k % 2 ? 1 : -1, base = browns[k % 5]
    const tube = new Tube(RINGS, (i, s, c) => { c.set(base); if ((i + (s > 4 ? 1 : 0)) % 4 < 2) c.multiplyScalar(.62); if (s === 6) c.lerp(new Color(0xf0dfb6), .4) }, skin)
    all.add(tube.mesh); trash.push(tube.mesh.geometry)
    return { tube, x, z, turn, side, k, points: Array.from({ length: RINGS }, () => new Vector3()), lie: turn + (k * 2.4) % 1.9 - .9 }
  })
  // Pairs are swallowed one after the other, so that each fight loses one and then the other.
  const turnOf = (k: number) => k
  const beads = new InstancedMesh(new SphereGeometry(.035, 6, 5), new MeshBasicMaterial({ color: 0x1a0d06 }), 20)
  beads.frustumCulled = false; all.add(beads); trash.push(beads.geometry, beads.material as Material)
  const matrix = new Matrix4()

  /* The staff of Musa, and what Allah made of it. */
  const LONG = 46
  const body = new Tube(LONG, (i, s, c) => {
    // Dark diamonds along the back, a gold edge, and a pale belly.
    const belly = s > 7 && s < 13, ridge = Math.abs(s - 3.5), d = Math.abs((i % 8) - 4)
    c.set(belly ? (i % 2 ? 0xd9c486 : 0xc4ab68) : ridge + d < 3.4 ? 0x0f3326 : ridge + d < 4.1 ? 0xc79a32 : 0x23704a)
  }, skin, 14)
  const nodes = Array.from({ length: LONG }, () => new Vector3()), shown = nodes.map(() => new Vector3())
  all.add(body.mesh); trash.push(body.mesh.geometry)
  const head = new Group(), jaw = new Group(), tongue = new Group()
  const ball = new SphereGeometry(1, 12, 9), fang = new ConeGeometry(.07, .42, 5), strip = new BoxGeometry(.05, .02, 1)
  const green = new MeshLambertMaterial({ color: 0x1f6a45, flatShading: true }), pale = new MeshLambertMaterial({ color: 0xd9c486, flatShading: true })
  const mouth = new MeshLambertMaterial({ color: 0x8f1d24, flatShading: true }), ivory = new MeshBasicMaterial({ color: 0xfff6dc }), amber = new MeshBasicMaterial({ color: 0xffc02e }), black = new MeshBasicMaterial({ color: 0x100804 })
  trash.push(ball, fang, strip, green, pale, mouth, ivory, amber, black)
  const add = (to: Group, geo: BufferGeometry, mat: Material, s: [number, number, number], p: [number, number, number], rx = 0) => { const m = new Mesh(geo, mat); m.scale.set(...s); m.position.set(...p); m.rotation.x = rx; m.castShadow = mat === green || mat === pale; m.frustumCulled = false; to.add(m); return m }
  add(head, ball, green, [1.12, .5, 1.7], [0, .24, .75]); add(head, ball, green, [1.25, .62, .95], [0, .2, -.1]); add(head, ball, mouth, [.95, .2, 1.5], [0, -.02, .78])
  for (const q of [-1, 1]) {
    add(head, ball, green, [.3, .24, .4], [q * .72, .55, .75]); add(head, ball, amber, [.2, .2, .2], [q * .86, .5, .95]); add(head, ball, black, [.06, .17, .12], [q * .98, .5, 1.08])
    add(head, fang, ivory, [1.3, 1.5, 1.3], [q * .5, -.32, 2.0], Math.PI)
    add(jaw, fang, ivory, [.9, .8, .9], [q * .45, .26, 1.9])
    add(tongue, strip, mouth, [1.3, 1, .5], [q * .07, 0, 1.2]).rotation.y = q * .28
  }
  add(jaw, ball, pale, [.98, .26, 1.55], [0, -.16, .8]); add(jaw, ball, mouth, [.84, .16, 1.4], [0, -.02, .8])
  add(tongue, strip, mouth, [1.6, 1, 1], [0, 0, .5])
  tongue.position.set(0, .02, 1.4)
  head.add(jaw, tongue); all.add(head)

  const aim = new Vector3(), nose = new Vector3(), face = new Vector3(), d = new Vector3(), STAFF = new Vector3(-2.3, 0, 2.6), WAY = new Vector3(.55, 0, -1).normalize()
  let lastT = Infinity, bulges: number[] = [], eaten = 0
  const ballR = (T: number) => smooth(9.6, 12, T) * (1 - smooth(33.2, 36.4, T))
  const END = FIRST + EACH * 10

  function lieDown(fall: number, step: number) {
    const tilt = fall * Math.PI / 2
    nodes.forEach((n, i) => { const up = (LONG - 1 - i) * step; n.copy(STAFF).addScaledVector(WAY, up * Math.sin(tilt)); n.y = up * Math.cos(tilt) })
    nose.copy(nodes[0])
  }
  function bend(p: (typeof prey)[number], T: number, q: number) {
    const live = smooth(2.2, 5.5, T), fight = smooth(5, 7.5, T), t = T + p.k * 1.3, a = mix(p.lie, p.turn, smooth(3, 6.5, T))
    const dx = Math.cos(a) * p.side, dz = Math.sin(a) * p.side
    const beat = Math.sin(T * 2.3 + (p.k >> 1) * 1.7) * p.side, lunge = fight * Math.max(0, beat) ** 2 * .75
    for (let i = 0; i < RINGS; i++) {
      const u = i / (RINGS - 1), along = .55 + u * 2.3 - lunge * (1 - u), side = Math.sin(u * 8.5 - t * 5.2) * (.1 + u * .2) * live
      const rear = fight * Math.max(0, 1 - u * 3) ** 1.3 * (.62 + .2 * Math.sin(t * 3.1))
      p.points[i].set(p.x + dx * along - dz * side, FLOOR + .07 + rear, p.z + dz * along + dx * side)
      if (q > 0) {
        const held = clamp((u - q) / .5), into = 1 - smooth(0, 1, held)
        p.points[i].lerp(face, Math.max(into, q * .35)); if (u < q) p.points[i].copy(face)
      }
    }
  }

  function update(T: number, dt: number) {
    if (T < lastT - .5) { lieDown(0, .055); bulges = []; eaten = 0 }
    lastT = T
    const m = ballR(T), step = mix(.055, .235, m), r = mix(.045, .36, m), k = Math.floor((T - FIRST) / EACH), f = ((T - FIRST) / EACH) % 1
    const hunting = T >= FIRST && k < 10
    let gape = 0
    if (T < 9.6) lieDown(smooth(8.3, 9.1, T) ** 2, .055)
    else {
      let quick = 3.2
      if (hunting) {
        const p = prey[turnOf(k)], grip = p.points[0]
        if (f < .5) { d.subVectors(nose, grip).setY(0); if (d.lengthSq() < .01) d.set(0, 0, 1); d.normalize(); aim.copy(grip).addScaledVector(d, 2.1).setY(2.5); gape = smooth(.12, .42, f) }
        else if (f < .64) { aim.copy(grip).setY(.5); quick = 16; gape = 1 }
        else { aim.set(p.x, 2.1, p.z).addScaledVector(d, 1.3); gape = 1 - smooth(.8, .97, f); quick = 5 }
      } else if (T < FIRST) { aim.set(Math.sin(T * 1.4) * 1.4 - .6, mix(.4, 3, smooth(10.5, 12.4, T)), 1.2); gape = smooth(12, 12.5, T) * (1 - smooth(12.9, 13.3, T)) }
      else if (T < 33) { const a = (T - END) * 1.5; aim.set(Math.cos(a) * 2.6, mix(1.9, 1.2, smooth(END, 33, T)), Math.sin(a) * 2.6 - .5) }
      else { aim.copy(STAFF).addScaledVector(WAY, 2.5).setY(.05); quick = 4 }
      nose.lerp(aim, 1 - Math.exp(-dt * quick))
      nodes[0].copy(nose)
      const settle = smooth(34.6, 37, T)
      for (let i = 1; i < LONG; i++) {
        const n = nodes[i], ahead = nodes[i - 1]
        d.subVectors(n, ahead).setY(0); const far = Math.hypot(d.x, d.z) || 1
        // The neck stands up; the rest of the body rests on the floor.
        const up = nose.y * Math.max(0, 1 - i / 13) ** 1.25, drop = Math.abs(up - ahead.y), flat = Math.sqrt(Math.max(step * step - drop * drop, (step * .25) ** 2))
        d.divideScalar(far)
        // A thick body does not fold: it leans toward going straight on.
        if (i > 1) { const p = nodes[i - 2], sx = ahead.x - p.x, sz = ahead.z - p.z, l = Math.hypot(sx, sz) || 1; d.x += sx / l * .3; d.z += sz / l * .3; const q = Math.hypot(d.x, d.z) || 1; d.x /= q; d.z /= q }
        n.x = ahead.x + d.x * flat; n.z = ahead.z + d.z * flat; n.y = up
        if (settle) { axis.copy(STAFF).addScaledVector(WAY, (LONG - 1 - i) * step); n.lerp(axis.setY(0), settle * .2) }
      }
      d.subVectors(nose, aim)
    }
    // The body swings from side to side as it goes; the head does not.
    for (let i = 0; i < LONG; i++) {
      const a = nodes[Math.max(0, i - 1)], b = nodes[Math.min(LONG - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1
      const s = Math.sin(i * .42 - T * 3.4) * .34 * m * clamp(i / 9) * (1 - smooth(33, 35.5, T))
      shown[i].copy(nodes[i]); shown[i].x += -dz / l * s; shown[i].z += dx / l * s; shown[i].y += r * .92 + FLOOR
    }
    bulges = bulges.map((b) => b + dt * 11).filter((b) => b < LONG)
    body.set(shown, (i) => {
      const u = i / (LONG - 1), snake = (i < 3 ? .74 + i * .06 : .95) * (1 - Math.max(0, u - .45) ** 1.5 * 2.1)
      return r * mix(1, Math.max(.06, snake), m) * (1 + bulges.reduce((v, b) => v + .62 * Math.exp(-(((i - b) / 2.1) ** 2)), 0))
    })
    // The head looks where it is about to strike.
    head.visible = m > .03; head.position.copy(shown[0]); head.scale.setScalar(r * 1.02)
    d.subVectors(shown[0], shown[2]).normalize()
    if (hunting && f < .64) { axis.subVectors(prey[turnOf(k)].points[0], shown[0]).normalize(); d.lerp(axis, .85) } else d.y = clamp(d.y, -.3, .12)
    axis.copy(head.position).add(d); head.lookAt(axis)
    jaw.rotation.x = gape * .95 + .03
    tongue.visible = gape < .2 && Math.sin(T * 2.1) > .2; tongue.scale.z = .5 + .6 * Math.abs(Math.sin(T * 17))
    face.copy(head.position).addScaledVector(d, r * 1.5)

    prey.forEach((p) => {
      const mine = turnOf(p.k), q = T < FIRST ? 0 : mine < k || k >= 10 ? 1 : mine === k ? smooth(.6, .96, f) : 0
      p.tube.mesh.visible = q < 1
      if (q < 1) { bend(p, T, q); p.tube.set(p.points, (i) => { const u = i / (RINGS - 1), s = smooth(2.2, 5, T); return mix(.07, (u < .09 ? .13 : u < .2 ? .085 : .115 * (1 - Math.max(0, u - .4) * 1.35)), s) * (q > 0 ? 1 - q * .3 : 1) }) }
      for (const s of [0, 1]) {
        const on = q === 0 && T > 3.5, a = p.points[0], b = p.points[2], l = Math.hypot(a.x - b.x, a.z - b.z) || 1, sx = (s ? 1 : -1) * .1
        if (on) matrix.makeScale(1, 1, 1).setPosition(a.x - (a.z - b.z) / l * sx, a.y + .06, a.z + (a.x - b.x) / l * sx); else matrix.makeScale(0, 0, 0)
        beads.setMatrixAt(p.k * 2 + s, matrix)
      }
    })
    beads.instanceMatrix.needsUpdate = true
    const done = T < FIRST ? 0 : Math.min(10, k + (f > .9 ? 1 : 0))
    if (done > eaten) { eaten = done; bulges.push(3) }
    if (hunting && f > .6 && f < .68) for (let i = 0; i < 2; i++) dust.emit(nose.x, .2, nose.z, 0xe8d4ac, { size: .6, up: .9, out: 1.8 })
    if (T > 9 && T < 9.4) dust.emit(nodes[10].x, .1, nodes[10].z, 0xffe6ad, { size: .7, up: .8, out: 1.6 })
  }
  return { length: 42, still: 15.05, facing: true, update, dispose: () => trash.forEach((x) => x.dispose()) }
}

/* ------------------------------------------------------------------ Musa: the sea */
function partedSea(g: Ground): Scene {
  const u = { uTime: g.uniforms.uTime, uScale: g.uniforms.uScale, uPart: { value: 0 }, uHeave: { value: 0 }, uCrash: { value: 0 } }
  /* One description of the water, for the surface and for the spray that leaves it. */
  const SEA = `uniform float uTime, uPart, uHeave, uCrash;
    float roadAt(float z){ return -1.2 * sin(z * .09); }
    float opened(float z){ return smoothstep(0., 1., uPart * 2.3 - clamp((11. - z) / 95., 0., 1.) * 1.3); }
    float crestAt(float z, float s){ return (17. + 2.2 * sin(z * .21 + s * 2.) + 1.1 * sin(z * .7 + s) + .5 * sin(z * 1.3 + uTime * 1.2)) * smoothstep(10., -9., z); }
    float gapAt(float z, float s){ return 4.7 + .6 * sin(z * .37 + s * 2.); }
    float swellAt(vec2 p){ return (sin(p.x * .31 + uTime * 1.1) + sin(p.y * .4 - uTime * 1.25 + p.x * .14) + .55 * sin((p.x + p.y) * .9 + uTime * 2.)) * (.24 + uHeave * .62); }`
  const D = [...Array.from({ length: 15 }, (_, i) => i / 14 * 1.6), ...Array.from({ length: 34 }, (_, i) => 1.6 + ((i + 1) / 34) ** 1.9 * 84)], ROWS = 104
  const at: number[] = [], index: number[] = []
  for (const side of [-1, 1]) {
    const base = at.length / 3
    for (let j = 0; j <= ROWS; j++) for (const x of D) at.push(x, side, 15 - (j / ROWS) ** 1.35 * 118)
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < D.length - 1; i++) { const a = base + j * D.length + i, b = a + D.length; index.push(a, a + 1, b, a + 1, b + 1, b) }
  }
  const sheet = new BufferGeometry()
  sheet.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); sheet.setIndex(index)
  const water = new MeshPhongMaterial({ flatShading: true, side: DoubleSide, shininess: 60, specular: 0x6f9aa6, color: 0xffffff })
  water.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSea; varying vec4 vAt;\n${SEA}`).replace('#include <begin_vertex>', `
      float side = position.y, z = position.z, road = roadAt(z), p = opened(z), x0 = position.x;
      float crest = crestAt(z, side) * (.25 + .75 * p) * (1. - .45 * uCrash), face = clamp(x0 / 1.6, 0., 1.), beyond = max(x0 - 1.6, 0.);
      float wave = swellAt(vec2(road + side * x0, z));
      // Lying flat, and standing up as a wall with the sea piled behind it.
      float high = mix(-4.2, crest, pow(face, .8));
      float lean = -1.5 * pow(face, 5.) + .9 * sin(face * 3.14) + (sin(high * 1.1 + z * .6 + uTime * 3.2) * .13 + sin(high * 2.3 - z * 1.1 + uTime * 4.4) * .07) * sin(face * 3.14);
      float stood = gapAt(z, side) + face * 1.5 + lean + beyond, up = high * exp(-beyond / 21.) + wave * smoothstep(0., 5., beyond) * .9;
      // Before it opens, the water draws itself up on either side.
      float drawn = wave + uHeave * 4.6 * exp(-pow((x0 - 6.) / 5., 2.)) * smoothstep(9., -4., z) * (1. - uCrash) * (.7 + .3 * sin(z * .3 + uTime)) - uHeave * 1.3 * exp(-x0 * x0 / 5.) * (1. - uCrash);
      drawn += uCrash * 6.5 * exp(-x0 * x0 / 16.) * smoothstep(9., -4., z) * (.6 + .4 * sin(z * .55 + uTime * 2.));
      float q = smoothstep(0., 1., p);
      vec3 transformed = vec3(road + side * mix(x0, stood, q), mix(drawn, up, q), z);
      float top = smoothstep(.8, 1., face) * (1. - smoothstep(0., 2.6 + 1.6 * sin(z * 1.9 + side) * sin(z * .8 + uTime), beyond)) * q, foot = (1. - smoothstep(0., .12, face)) * q;
      float edge = smoothstep(.02, .3, p) * (1. - smoothstep(.45, .95, p)) * (1. - smoothstep(0., 7., x0));
      vec3 c = mix(vec3(.006, .05, .075), vec3(.02, .19, .235), smoothstep(-4., 7., transformed.y));
      c = mix(c, vec3(.05, .40, .42), smoothstep(5., 17., transformed.y) * q + (1. - q) * smoothstep(.4, 2.6, drawn) * .8);
      vSea = mix(c, vec3(.78, .9, .92), clamp(top * .7 + foot * .8 + edge * .9 + (1. - q) * smoothstep(1.5, 3.4, wave + uCrash * 1.5) * .7 + uCrash * .5 * exp(-x0 / 9.), 0., 1.));
      vAt = vec4(face * (1. - smoothstep(0., 9., beyond)) * q, transformed.y, z, side);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea; varying vec4 vAt; uniform float uTime;').replace('#include <color_fragment>', `
      // White water runs down the faces of the walls.
      float fall = pow(.5 + .5 * sin(vAt.z * 3.1 + sin(vAt.y * .55 + uTime * 3.) * 1.1 + vAt.w), 9.) + pow(.5 + .5 * sin(vAt.z * 7.3 + sin(vAt.y * .9 + uTime * 5.) * .9), 12.) * .6;
      float run = .55 + .45 * sin(vAt.y * 1.7 + uTime * 6. + sin(vAt.z * 2.) * 3.);
      diffuseColor.rgb *= mix(vSea, vec3(.72, .9, .92), clamp(fall * run * smoothstep(.02, .2, vAt.x) * .6, 0., .75));`)
  }
  const surface = new Mesh(sheet, water)
  surface.frustumCulled = false; surface.receiveShadow = true

  const SPRAY = 900, seeds = new Float32Array(SPRAY * 3).map(() => Math.random()), drops = new BufferGeometry()
  drops.setAttribute('position', new BufferAttribute(seeds, 3))
  const mist = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `${SEA} uniform float uScale; varying float a;
      void main(){ float z = 8. - position.x * position.x * 80., s = position.y < .5 ? -1. : 1., n = fract(position.y * 7.1), h = fract(position.z + uTime * (.28 + n * .3)), p = opened(z), crest = crestAt(z, s);
        float fromTop = step(.35, n); vec3 q;
        q.x = roadAt(z) + s * (gapAt(z, s) + mix(.2, .6, n) - h * mix(1.2, 2.9, n)); q.y = mix(-3.4 + sin(h * 3.14) * 2.6, crest + .6 - h * h * (crest + 4.), fromTop); q.z = z + sin(position.z * 40.) * .8;
        float busy = smoothstep(.05, .4, p); vec3 r = vec3(roadAt(z) + s * n * 7., -.5 + sin(h * 3.14) * (2. + n * 5.) * uCrash, z); q = mix(r, q, step(.01, busy) * (1. - step(.2, uCrash)));
        a = max(busy * (1. - step(.2, uCrash)), step(.05, uCrash)) * smoothstep(0., .1, h) * (1. - h * .8); vec4 m = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(uScale * (.12 + n * .34) * 900. / max(-m.z, 1.), 90.); }`,
    fragmentShader: 'varying float a; void main(){ float k = smoothstep(.5, .05, length(gl_PointCoord - .5)) * a * .5; if (k < .01) discard; gl_FragColor = vec4(.88, .96, .98, k);\n#include <colorspace_fragment>\n }',
  })
  const spray = new Points(drops, mist)
  spray.frustumCulled = false
  g.stage.add(surface, spray)
  let struck = false
  return {
    length: 48, still: 20, seamless: true, facing: true,
    update(T) {
      u.uPart.value = smooth(6.2, 15.5, T) * (1 - smooth(34, 37.4, T) ** 1.6)
      u.uCrash.value = smooth(34.6, 36.6, T) * (1 - smooth(37.4, 43, T))
      u.uHeave.value = Math.max(smooth(2.5, 6.4, T) * (1 - .6 * smooth(13, 17, T)), smooth(33.5, 36, T)) * (1 - smooth(39, 47, T))
      if (T < 1) struck = false
      if (T > 6 && !struck) { struck = true; if (T < 7) g.flash() }
      // Then the way lies open, and the view goes in between the walls.
      const e = smooth(16, 26, T) * (1 - smooth(31, 35, T))
      g.look(0, mix(4.6, 3.4, e), mix(-8, -25, e), mix(1, .8, e))
    },
    dispose() { sheet.dispose(); water.dispose(); drops.dispose(); mist.dispose() },
  }
}

/* ------------------------------------------------------------------ Ibrahim: a star, the moon, the sun */
function thingsThatSet(g: Ground): Scene {
  const glow = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, uniforms: { uTime: g.uniforms.uTime, uScale: g.uniforms.uScale },
    vertexShader: 'uniform float uScale; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = 74. * uScale; }',
    fragmentShader: 'uniform float uTime; void main(){ vec2 q = gl_PointCoord - .5; float r = length(q) * 2., ray = max(0., 1. - abs(q.x * q.y) * 260.) * pow(max(1. - r, 0.), 1.6); float k = smoothstep(.16, .06, r) + pow(max(1. - r, 0.), 3.) * .5 + ray * (.6 + .15 * sin(uTime * 3.)); gl_FragColor = vec4(1., .96, .82, min(k, 1.)); }',
  })
  const dot = new BufferGeometry(); dot.setAttribute('position', new BufferAttribute(new Float32Array(3), 3))
  const star = new Points(dot, glow); star.frustumCulled = false
  g.stage.add(star)
  /* Each one climbs a little, then sinks behind the far hills. */
  const arc = (e: number, side: number): [number, number, number] => [side + (e - .5) * .4, .05 + .31 * Math.sin(Math.PI * clamp(e * .78 + .28)) - .1 * smooth(.85, 1, e), -1]
  return {
    length: 46, still: 5, seamless: true, facing: true,
    update(T) { const [x, y, z] = arc(clamp(T / 11), -.34); star.visible = T < 11.4; star.position.set(x * 120, y * 120, z * 120) },
    sky(T) {
      if (T < 12) return { name: 'night', disc: 0 }
      if (T < 24) return { name: 'night', sunAt: arc((T - 12) / 12, .3) }
      if (T < 29) return { name: 'dawn', sunAt: arc((T - 24) / 16, -.3) }
      if (T < 36) return { name: 'day', sunAt: arc((T - 24) / 16, -.3) }
      if (T < 41) return { name: 'dusk', sunAt: arc((T - 24) / 16, -.3) }
      return { name: 'night', disc: 0 }
    },
    dispose() { dot.dispose(); glow.dispose() },
  }
}

/* ------------------------------------------------------------------ Sulayman: the valley of the ants */
function ants(g: Ground, model: Mesh, land: Mesh): Scene {
  const N = 15, many = new InstancedMesh(model.geometry, model.material as Material, N)
  many.frustumCulled = false; many.castShadow = true
  model.visible = false; g.stage.add(many)
  const way = (t: number): [number, number] => [3.8 - 5.2 * t + Math.sin(t * 9) * .25, 2.6 - 3.2 * t - Math.cos(t * 7) * .3]
  // How high the ground is along the way, read once from the land itself.
  const pos = land.geometry.getAttribute('position'), idx = land.geometry.getIndex()!, STEPS = 48
  const near: number[][] = []
  for (let i = 0; i < idx.count; i += 3) {
    const v = [0, 1, 2].flatMap((k) => { const q = idx.getX(i + k); return [pos.getX(q) * 100 + land.position.x, pos.getY(q) * 100 + land.position.y, pos.getZ(q) * 100 + land.position.z] })
    if (Math.max(v[0], v[3], v[6]) > -2.5 && Math.min(v[0], v[3], v[6]) < 5 && Math.max(v[2], v[5], v[8]) > -2 && Math.min(v[2], v[5], v[8]) < 4) near.push(v)
  }
  const heights = Array.from({ length: STEPS + 1 }, (_, i) => {
    const [x, z] = way(i / STEPS); let low = Infinity
    for (const v of near) {
      const D = (v[5] - v[8]) * (v[0] - v[6]) + (v[6] - v[3]) * (v[2] - v[8]); if (Math.abs(D) < 1e-7) continue
      const a = ((v[5] - v[8]) * (x - v[6]) + (v[6] - v[3]) * (z - v[8])) / D, b = ((v[8] - v[2]) * (x - v[6]) + (v[0] - v[6]) * (z - v[8])) / D
      if (a >= 0 && b >= 0 && a + b <= 1) low = Math.min(low, v[1] * a + v[4] * b + v[7] * (1 - a - b))
    }
    return low === Infinity ? g.groundAt(x, z) : low
  })
  const up = new Vector3(0, 1, 0), size = new Vector3(), p = new Vector3(), matrix = new Matrix4()
  let run = 0
  return {
    length: 40, still: 6, seamless: true,
    update(T, dt) {
      // They keep a steady file, then one calls out and they all hurry home.
      run += dt * mix(.03, .085, smooth(14, 17, T) * (1 - smooth(32, 36, T)))
      for (let i = 0; i < N; i++) {
        const t = (i / N + run) % 1, [x, z] = way(t), [x2, z2] = way(t + .01), h = t * STEPS, k = Math.floor(h)
        const s = 100 * smooth(0, .04, t) * (1 - smooth(.95, 1, t))
        p.set(x, mix(heights[k], heights[Math.min(STEPS, k + 1)], h - k) + Math.abs(Math.sin(run * 240 + i)) * .012, z)
        turnBy.setFromAxisAngle(up, -Math.atan2(z2 - z, x2 - x) + Math.sin(run * 200 + i * 2) * .06)
        many.setMatrixAt(i, matrix.compose(p, turnBy, size.setScalar(Math.max(.01, s))))
      }
      many.instanceMatrix.needsUpdate = true
    },
    dispose() { many.dispose() },
  }
}

/* ------------------------------------------------------------------ the sea that carries ships */
const swell = (x: number, z: number, t: number, s: number) => (Math.sin(x * .11 + t * .75) + Math.sin(z * .14 - t * .6 + x * .05) * .8) * s

/** Places whose sky changes while the story is told. */
const SKY_CUES: Record<string, (T: number) => SkyCue> = {
  'lut-town': (T) => (T < 23 ? { name: 'night' } : { name: 'dawn', sunAt: [.1, .05 + .25 * smooth(23, 40, T), -1] }),
  'ilyas-rain': (T) => (T < 10 ? { name: 'day', air: 0 } : T < 30 ? { name: 'storm', air: smooth(11, 14, T) } : { name: 'day', air: 1 - smooth(29, 32, T) }),
  'musa-sea': (T) => (T < 2.5 || T > 44 ? { name: 'dusk', air: .1 } : { name: 'storm', air: 1 }),
}

/* ------------------------------------------------------------------ one place */
export interface Show {
  /** Something happens here that can be watched again. */
  storied: boolean
  facing: boolean
  seamless: boolean
  length: number
  still: number
  /** Draw the moment T of the story. Returns whether anything solid moved. */
  update(T: number, dt: number, quiet: boolean): boolean
  sky?: (T: number) => SkyCue
  dispose(): void
}

export function stageActs(place: Place, meshes: Map<string, Mesh>, g: Ground): Show {
  const dust = puffs(g.uniforms.uScale), acts: Act[] = []
  g.stage.add(dust.points)
  const find = (start: string) => [...meshes].find(([n]) => n.startsWith(start))?.[1]
  for (const [name, mesh] of meshes) {
    const m = CUE.exec(name)
    if (!m) continue
    mesh.geometry.computeBoundingBox()
    const box = mesh.geometry.boundingBox!, home = mesh.position.clone()
    const spot = box.getCenter(new Vector3()).multiplyScalar(100).add(home), low = box.min.y * 100 + home.y
    const c: Act = { mesh, kind: m[1], start: +m[2], dur: +m[3], a: +m[4], b: +m[5], skin: m[6], home, spot, onGround: m[1] === 'come' && low - g.groundAt(spot.x, spot.z) < 1.6, was: 0, rest: mesh.material as Material }
    if (c.skin === 'camel' || c.skin === 'sheep') c.spot = home.clone()
    if (c.kind === 'stroll') mesh.castShadow = false
    acts.push(c)
  }
  const cued = acts.filter((c) => c.kind !== 'stroll'), last = Math.max(0, ...cued.map((c) => c.start + c.dur))

  let own: Scene | null = null
  if (place.id === 'musa-court') own = serpents(g, dust)
  else if (place.id === 'musa-sea') own = partedSea(g)
  else if (place.id === 'ibrahim-stars') own = thingsThatSet(g)
  else if (place.id === 'sulayman-ants' && find('actor-ant') && meshes.get('land')) own = ants(g, find('actor-ant')!, meshes.get('land')!)

  const rough = place.id === 'nuh-flood' ? 2.1 : place.id === 'yunus-ship' ? 1.35 : 0
  g.uniforms.uSwell.value = rough
  const afloat = [...meshes].filter(([n]) => n.startsWith('float-')).map(([, m]) => ({ m, y: m.position.y }))
  const breach = find('actor-whale'), cruiser = find('cruise-whale'), flames = place.id === 'ibrahim-fire' ? find('flame') : undefined
  const birds = [...meshes].filter(([n]) => n.includes('@') && !n.startsWith('@')).map(([n, mesh]) => ({ mesh, from: +n.split('@')[1] }))
  const rayHome = g.ray.position.clone()
  const shake = place.id === 'hud-iram' ? 5 : 0

  return {
    storied: !!own || cued.length > 0, facing: !!own?.facing, seamless: !!own?.seamless,
    length: own ? own.length : last + 11, still: own ? own.still : last + .1, sky: own?.sky ?? SKY_CUES[place.id],
    update(T, dt, quiet) {
      const t = g.uniforms.uTime.value
      let solid = !!own && !own.sky
      for (const c of acts) solid = (play(c, T, t, g, dust, quiet) && c.kind !== 'stroll') || solid
      own?.update(T, dt)
      for (const f of afloat) {
        const { x, z } = f.m.position, y = swell(x, z, t, rough), dx = swell(x + 3, z, t, rough) - swell(x - 3, z, t, rough), dz = swell(x, z + 2, t, rough) - swell(x, z - 2, t, rough)
        f.m.position.y = f.y + y * .92; f.m.rotation.z = Math.atan2(dx, 6) + Math.sin(t * 1.1) * .03; f.m.rotation.x = -Math.atan2(dz, 4) * .8
        g.ray.position.y = rayHome.y + y * .92
        solid = true
        if (!quiet && Math.random() < .5) { const s = Math.random() < .5 ? -1 : 1; dust.emit(x + s * (3 + Math.random() * 2), y + .2, z + 1.5, 0xe9f6f8, { up: 2.4 + Math.abs(dx), out: 1.6, size: .3, life: 1.1, pull: 6 }) }
      }
      if (breach) {
        // It comes up beside the ship, hangs for a moment, and goes down again.
        const e = (t * .075) % 1, a = clamp((e - .1) / .62), x = mix(15, -13, a), y = -7 + 11.5 * Math.sin(Math.PI * a) ** 1.4, slope = Math.cos(Math.PI * a)
        breach.visible = a > 0 && a < 1; breach.position.set(x, y, -9.5); breach.rotation.set(0, Math.PI, -slope * .75)
        if (!quiet && breach.visible && Math.abs(y + 1) < 1.8) for (let i = 0; i < 3; i++) dust.emit(x - slope * -3, .4, -9.5 + Math.random() * 3, 0xf1fafb, { up: 5, out: 3.4, size: .55, life: 1.5, pull: 7 })
      }
      if (cruiser) {
        const a = t * .13, x = Math.sin(a) * 4.2, z = -5 - Math.cos(a) * 2.4, y = 5.4 + Math.sin(t * .37) * .8
        const vx = Math.cos(a) * 4.2, vz = Math.sin(a) * 2.4
        cruiser.position.set(x, y, z); cruiser.rotation.set(Math.sin(t * .4) * .05, Math.atan2(-vz, vx), Math.cos(t * .37) * .07)
        g.ray.position.set(rayHome.x + x, rayHome.y + y - 5.4, rayHome.z + z + 3)
      }
      if (flames) { const f = 1.25 - 1.16 * smooth(11, 16, T); flames.scale.set(100, 100 * f, 100); flames.visible = T < 30 }
      for (const b of birds) { const e = clamp((T - b.from) / 1.5); b.mesh.visible = e > 0; b.mesh.scale.setScalar(Math.max(.01, 100 * e)) }
      if (shake) g.uniforms.uWind.value = mix(1, 7, smooth(3, 10, T)) * (1 - .8 * smooth(last, last + 6, T))
      if (place.id === 'lut-town' && !quiet && T > 24 && T < 37) for (let i = 0; i < 2; i++) dust.emit((Math.random() - .5) * 34, 20, -4 - Math.random() * 24, Math.random() < .5 ? 0x5a3626 : 0xc4572a, { up: -9, out: .6, size: .34, life: 1.6, pull: 9 })
      if (place.id === 'sulayman-throne' && !quiet && T > 5.4 && T < 7.4) for (let i = 0; i < 2; i++) dust.emit((Math.random() - .5) * 3, 1.6 + Math.random() * 3, -3.2 + (Math.random() - .5) * 2, 0xffd777, { up: 1.2, out: 1.6, size: .34, life: 1.5 })
      dust.step(dt)
      return solid
    },
    dispose() { own?.dispose?.(); dust.dispose() },
  }
}
