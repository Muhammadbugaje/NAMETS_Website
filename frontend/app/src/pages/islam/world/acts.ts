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
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Plane, Points, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type MeshStandardMaterialParameters,
} from 'three'
import { swellAt, type Make } from './look'
import type { Place } from './places'

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const DEG = Math.PI / 180

/** What the engine lends to a place while its story plays. */
export interface Ground {
  stage: Group
  uniforms: { uTime: { value: number }; uWind: { value: number }; uSwell: { value: number }; uScale: { value: number }; uBurn: { value: number } }
  /** Still-standing land, and the two skins whose legs walk. */
  land: Material; camel: Material; sheep: Material; elephant: Material
  /** A new material of ours. */
  make(o?: Make, look?: MeshStandardMaterialParameters): MeshStandardMaterial
  ray: Group
  /** Say how far an animal has walked; its feet follow. */
  walk(mesh: Mesh, metres: number, size?: number): void
  groundAt(x: number, z: number): number
  flash(): void
  /** Move what the visitor looks at, unless they are looking around themselves. */
  look(x: number, y: number, z: number, zoom: number, yaw?: number, pitch?: number): void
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
  grain?(fine: boolean): void
  dispose?(): void
}

/* ------------------------------------------------------------------ cues */
interface Act { mesh: Mesh; kind: string; start: number; dur: number; a: number; b: number; home: Vector3; spot: Vector3; onGround: boolean; was: number; skin: string; rest: Material; cut?: Plane; from: number; to: number }
const CUE = /^@(\w+):([^:]+):([^:]+):([^:]+):([^#]+)#([a-z]*)/
export const skinOf = (name: string) => CUE.exec(name)?.[6] ?? ''

/** Ground dust, splashes and falling stones: a small pool of dots. */
function puffs(uScale: { value: number }) {
  const N = 1500, at = new Float32Array(N * 3), look = new Float32Array(N * 2), tint = new Float32Array(N * 3)
  const speed = new Float32Array(N * 3), life = new Float32Array(N), full = new Float32Array(N), pull = new Float32Array(N), size = new Float32Array(N)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(at, 3)); geometry.setAttribute('look', new BufferAttribute(look, 2)); geometry.setAttribute('tint', new BufferAttribute(tint, 3))
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uScale },
    vertexShader: 'attribute vec2 look; attribute vec3 tint; varying vec4 c; uniform float uScale; void main(){ c = vec4(tint, look.y); vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(look.x * uScale * 900. / max(-m.z, 1.), 260.); }',
    fragmentShader: 'varying vec4 c; void main(){ vec2 q = gl_PointCoord - .5; float k = smoothstep(.5, 0., length(q)); k *= k * c.a * (.62 + .38 * sin(q.x * 17. + c.a * 40.) * sin(q.y * 15. + c.a * 31.)); if (k < .01) discard; gl_FragColor = vec4(c.rgb, k);\n#include <colorspace_fragment>\n }',
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  const color = new Color()
  let next = 0, live = 0
  return {
    points,
    emit(x: number, y: number, z: number, hex: number, o: { up?: number; out?: number; size?: number; life?: number; pull?: number; hot?: number } = {}) {
      const i = next; next = (next + 1) % N
      const a = Math.random() * 6.283, r = (o.out ?? 1) * (.3 + Math.random() * .7)
      at.set([x, y, z], i * 3); speed.set([Math.cos(a) * r, (o.up ?? 1) * (.6 + Math.random() * .6), Math.sin(a) * r], i * 3)
      full[i] = life[i] = (o.life ?? 1.4) * (.7 + Math.random() * .6); pull[i] = o.pull ?? 0; size[i] = o.size ?? .5
      color.set(hex); const hot = o.hot ?? 1; tint.set([color.r * hot, color.g * hot, color.b * hot], i * 3)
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
        look[i * 2] = size[i] * (pull[i] ? 1.9 - t : 1.7 - t); look[i * 2 + 1] = pull[i] ? (size[i] > .25 ? t * t * .34 : Math.min(1, t * 3)) : t * t * .5
      }
      if (!any) live--
      for (const k of ['position', 'look', 'tint']) geometry.getAttribute(k).needsUpdate = true
    },
    dispose() { geometry.dispose(); material.dispose() },
  }
}
type Puffs = ReturnType<typeof puffs>

const walks = (skin: string) => skin === 'camel' || skin === 'sheep' || skin === 'elephant'
const back = (t: number) => { const u = t - 1; return 1 + 2.3 * u ** 3 + 1.3 * u ** 2 }
const axis = new Vector3(), turnBy = new Quaternion(), roll = new Quaternion()
/** Fine grain on or off, for a material a scene made for itself. */
const grained = (m: MeshStandardMaterial, on: boolean) => { if (on) m.defines!.FINE = ''; else delete m.defines!.FINE; m.needsUpdate = true }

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
      // Let down by hand: it comes in quietly, slows as it nears its place, and settles.
      const f = 1 - (1 - e) ** 4
      m.visible = e > 0; m.position.y = c.home.y + Math.min(c.a, 2.2) * (1 - f); m.scale.setScalar(Math.max(.01, 100 * smooth(0, .35, e)))
      if (!quiet && before < .55 && e >= .55) for (let i = 0; i < 3; i++) dust.emit(c.spot.x, c.spot.y, c.spot.z, 0xe0c8a0, { up: .3, out: .9, size: .5, life: 1.2 })
      break
    }
    case 'build': {
      // Work that moves along: everything behind the front stands, everything ahead of it is still to come.
      const f = e * e * (3 - 2 * e) * .6 + e * .4
      m.visible = e > 0
      if (c.cut) c.cut.constant = mix(c.from, c.to, f) + .02
      if (!quiet && busy && c.cut && Math.random() < .35) {
        const n = c.cut.normal, far = mix(c.from, c.to, f), y = -n.y > .7 ? far : c.spot.y + (Math.random() - .5) * 1.2
        dust.emit(Math.abs(n.x) > .3 ? -n.x * far : c.spot.x + (Math.random() - .5) * 8, y, c.spot.z + 2.6 + Math.random(), 0xe8cda0, { up: .5, out: .7, size: .32, life: 1.3 })
      }
      break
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
      if (walks(c.skin)) {
        // Its steps are counted from the ground it has covered, so its feet never slide.
        m.rotation.y = Math.atan2(-c.b, c.a) * -1 + Math.PI
        if (!quiet && busy && Math.random() < (c.skin === 'elephant' ? .4 : .12)) dust.emit(x + (Math.random() - .5), y + .1, z + (Math.random() - .5), 0xd9bd90, { up: .5, out: .7, size: .6, life: 1.5 })
      } else if (c.kind === 'sail') { y += Math.sin(t * 1.5) * .06 + (c.skin === 'cloth' ? Math.sin(t * 2.2) * .7 * (1 - e) + 4 * (1 - e) : 0); m.rotation.y = Math.sin(t * .5) * .35 * (c.skin === 'cloth' ? 1 - e : 1) }
      m.position.set(c.home.x + ox, y, c.home.z + oz)
      if (walks(c.skin)) g.walk(m, Math.hypot(c.a, c.b) * e)
      break
    }
    case 'turn': m.rotation.y = c.a * DEG * smooth(0, 1, e); break
    case 'tilt': m.rotation.z = Math.sin(t * 1.1) * .2 * (1 - smooth(c.start, c.start + 6, T)) + Math.sin(t * .8) * .02; break
    case 'dip': m.scale.y = 100 * (1 + c.a * Math.sin(Math.PI * e) ** 1.3); break
    case 'stroll': {
      // A slow round about its own patch of grass, with a stop now and then to graze.
      const v = t * .55 / c.a + c.start, a = v + Math.sin(v * 3) * .33
      const x = c.home.x + Math.cos(a) * c.a, z = c.home.z + Math.sin(a) * c.a
      m.position.set(x, c.home.y + g.groundAt(x, z) - g.groundAt(c.home.x, c.home.z), z)
      m.rotation.y = -a - Math.PI / 2
      g.walk(m, a * c.a)
    }
  }
  // Water that is arriving throws drops of itself into the air.
  if (!quiet && c.b === 1 && c.skin === 'water' && e > 0 && Math.random() < (T < c.start + 9 ? .5 : .16)) {
    dust.emit(c.home.x, c.home.y + .1, c.home.z, Math.random() < .5 ? 0xffffff : 0xa9e6e2, { up: 2.6, out: .9, size: .13, life: .9, pull: 7 })
  }
  return busy
}

/* ------------------------------------------------------------------ a body that bends */
/** A smooth skin drawn along a row of points, which may move. */
class Tube {
  readonly mesh: Mesh
  private at: Float32Array
  private out: Float32Array
  constructor(readonly nodes: number, private readonly rings: number, private readonly sides: number, stuff: number, rows: number, color: (along: number, around: number) => number, material: Material) {
    const n = rings * (sides + 1), colors = new Float32Array(n * 4), spot = new Float32Array(n * 3), kind = new Float32Array(n).fill(stuff), index: number[] = []
    this.at = new Float32Array(n * 3); this.out = new Float32Array(n * 3)
    for (let i = 0; i < rings; i++) for (let k = 0; k <= sides; k++) {
      const o = i * (sides + 1) + k, hex = color(i / (rings - 1), k / sides)
      colors.set([(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255, 0], o * 4)
      spot.set([i / (rings - 1) * rows, k / sides * 24, k / sides], o * 3)
      if (i < rings - 1 && k < sides) index.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(this.at, 3)); geometry.setAttribute('normal', new BufferAttribute(this.out, 3))
    geometry.setAttribute('color', new BufferAttribute(colors, 4)); geometry.setAttribute('spot', new BufferAttribute(spot, 3)); geometry.setAttribute('stuff', new BufferAttribute(kind, 1)); geometry.setIndex(index)
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true
  }
  /** Bend it along these points, as thick as `radius` says at each of them. */
  set(points: Vector3[], radius: (i: number) => number) {
    const { d, s, u, p, q } = Tube, N = this.nodes - 1
    const at = (x: number, out: Vector3) => {
      const i = Math.min(N - 1, Math.floor(x)), t = x - i, a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], e = points[Math.min(N, i + 2)], t2 = t * t, t3 = t2 * t
      for (const k of ['x', 'y', 'z'] as const) out[k] = .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t3)
      return out
    }
    for (let i = 0; i < this.rings; i++) {
      const x = i / (this.rings - 1) * N, r = radius(x), slope = (radius(Math.min(N, x + .4)) - radius(Math.max(0, x - .4))) * .8
      at(x, p); at(Math.min(N, x + .15), d).sub(at(Math.max(0, x - .15), q)); const long = d.length() / .3 || 1
      if (d.lengthSq() < 1e-9) d.set(1, 0, 0); d.normalize()
      s.crossVectors(Tube.up, d); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize()
      u.crossVectors(d, s)
      for (let k = 0; k <= this.sides; k++) {
        const t = k / this.sides * Math.PI * 2, cx = Math.cos(t), cy = Math.sin(t), o = (i * (this.sides + 1) + k) * 3, lean = -slope / Math.max(long, .01)
        const nx = s.x * cx + u.x * cy, ny = s.y * cx + u.y * cy, nz = s.z * cx + u.z * cy
        // Flat underneath, where its weight rests.
        const w = cy < -.35 ? .9 : 1
        this.at[o] = p.x + (s.x * cx * 1.1 + u.x * cy * .9 * w) * r; this.at[o + 1] = p.y + (s.y * cx * 1.1 + u.y * cy * .9 * w) * r; this.at[o + 2] = p.z + (s.z * cx * 1.1 + u.z * cy * .9 * w) * r
        this.out[o] = nx + d.x * lean; this.out[o + 1] = ny + d.y * lean; this.out[o + 2] = nz + d.z * lean
      }
    }
    this.mesh.geometry.getAttribute('position').needsUpdate = true; this.mesh.geometry.getAttribute('normal').needsUpdate = true
  }
  private static up = new Vector3(0, 1, 0); private static d = new Vector3(); private static s = new Vector3(); private static u = new Vector3(); private static p = new Vector3(); private static q = new Vector3()
}

/* ------------------------------------------------------------------ Musa: the staff and the ropes */
function serpents(g: Ground, dust: Puffs, headModel: Mesh, jawModel: Mesh): Scene {
  const skin = g.make({ spot: true }, { side: DoubleSide }), all = new Group()
  g.stage.add(all)
  const FLOOR = .02, trash: { dispose(): void }[] = [skin]

  /* What the magicians threw: ropes and staffs that only seem to live. */
  const browns = [0xc8a46c, 0x8a6238, 0xb98a4e, 0xd6bd8c, 0x74502f]
  const spots: [number, number, number][] = [[1.5, 1.9, .25], [-1.5, -1.4, 1.2], [3.0, -2.6, 2.7], [-3.0, -5, .7], [1.1, -6, 1.9]]
  const RINGS = 22, FIRST = 13.4, EACH = 1.75
  const prey = Array.from({ length: 10 }, (_, k) => {
    const [x, z, turn] = spots[k >> 1], side = k % 2 ? 1 : -1, base = browns[k % 5]
    const tube = new Tube(RINGS, 64, 12, 12, 46, () => base, skin)
    all.add(tube.mesh); trash.push(tube.mesh.geometry)
    return { tube, x, z, turn, side, k, points: Array.from({ length: RINGS }, () => new Vector3()), lie: turn + (k * 2.4) % 1.9 - .9 }
  })
  const beads = new InstancedMesh(new SphereGeometry(.035, 8, 6), new MeshStandardMaterial({ color: 0x0c0603, roughness: .12 }), 20)
  beads.frustumCulled = false; all.add(beads); trash.push(beads.geometry, beads.material as Material)
  const matrix = new Matrix4()

  /* The staff of Musa, and what Allah made of it. */
  const LONG = 46
  const body = new Tube(LONG, 190, 26, 11, 150, (u, a) => {
    // Dark saddles along the back, edged with gold, over a pale belly.
    const belly = a > .6 && a < .9, ridge = Math.abs(a - .25) * 11, d = Math.abs(((u * 17) % 1) * 2 - 1) * 2.1
    return belly ? 0xcdbb84 : ridge + d < 1.9 ? 0x10281c : ridge + d < 2.3 ? 0xb08a34 : 0x2f6a49
  }, skin)
  const nodes = Array.from({ length: LONG }, () => new Vector3()), shown = nodes.map(() => new Vector3())
  all.add(body.mesh); trash.push(body.mesh.geometry)
  const head = new Group(), jaw = new Group(), tongue = new Group()
  for (const [m, to] of [[headModel, head], [jawModel, jaw]] as const) { m.removeFromParent(); m.position.set(0, 0, 0); m.castShadow = true; m.receiveShadow = true; to.add(m) }
  const red = new MeshStandardMaterial({ color: 0x5c0d14, roughness: .35 }), fork = new ConeGeometry(.05, 1, 6)
  trash.push(red, fork)
  const stem = new Mesh(fork, red); stem.rotation.x = Math.PI / 2; stem.scale.set(1.5, 1.7, .7); stem.position.z = .8; tongue.add(stem)
  for (const q of [-1, 1]) { const tip = new Mesh(fork, red); tip.rotation.set(Math.PI / 2, 0, -q * .3); tip.scale.set(.7, .8, .5); tip.position.set(q * .1, 0, 1.75); tongue.add(tip) }
  tongue.position.set(0, -.02, 2.1); jaw.position.set(0, .02, -.1)
  head.add(jaw, tongue); all.add(head)

  const aim = new Vector3(), nose = new Vector3(), face = new Vector3(), d = new Vector3(), gaze = new Vector3(0, 0, 1), STAFF = new Vector3(-2.3, 0, 2.6), WAY = new Vector3(.55, 0, -1).normalize()
  let lastT = Infinity, bulges: number[] = [], eaten = 0
  const ballR = (T: number) => smooth(9.6, 12.4, T) * (1 - smooth(33.2, 36.4, T))
  const END = FIRST + EACH * 10

  function lieDown(fall: number, step: number) {
    const tilt = fall * Math.PI / 2
    nodes.forEach((n, i) => { const up = (LONG - 1 - i) * step; n.copy(STAFF).addScaledVector(WAY, up * Math.sin(tilt)); n.y = up * Math.cos(tilt) })
    nose.copy(nodes[0])
  }
  function bend(p: (typeof prey)[number], T: number, q: number) {
    const live = smooth(2.2, 5.5, T), fight = smooth(5, 7.5, T), t = T + p.k * 1.3, a = mix(p.lie, p.turn, smooth(3, 6.5, T))
    const dx = Math.cos(a) * p.side, dz = Math.sin(a) * p.side
    const beat = Math.sin(T * 1.9 + (p.k >> 1) * 1.7) * p.side, lunge = fight * Math.max(0, beat) ** 4 * .85
    for (let i = 0; i < RINGS; i++) {
      const u = i / (RINGS - 1), along = .55 + u * 2.3 - lunge * (1 - u), side = Math.sin(u * 8.5 - t * 4.2) * (.1 + u * .2) * live
      const rear = fight * Math.max(0, 1 - u * 3) ** 1.3 * (.66 + .16 * Math.sin(t * 2.3) - lunge * .3)
      p.points[i].set(p.x + dx * along - dz * side, FLOOR + .07 + rear, p.z + dz * along + dx * side)
      if (q > 0) {
        const held = clamp((u - q) / .5), into = 1 - smooth(0, 1, held)
        p.points[i].lerp(face, Math.max(into, q * .35)); if (u < q) p.points[i].copy(face)
      }
    }
  }

  function update(T: number, dt: number) {
    if (T < lastT - .5) { lieDown(0, .055); bulges = []; eaten = 0; gaze.set(0, 0, 1) }
    lastT = T
    const m = ballR(T), step = mix(.055, .27, m), r = mix(.045, .44, m), k = Math.floor((T - FIRST) / EACH), f = ((T - FIRST) / EACH) % 1
    const hunting = T >= FIRST && k < 10
    let gape = 0
    if (T < 9.6) lieDown(smooth(8.3, 9.1, T) ** 2, .055)
    else {
      let quick = 3
      if (hunting) {
        const p = prey[k], grip = p.points[0]
        if (f < .5) {
          // It draws back and holds still before it strikes.
          d.subVectors(nose, grip).setY(0); if (d.lengthSq() < .01) d.set(0, 0, 1); d.normalize()
          aim.copy(grip).addScaledVector(d, 2.0 + smooth(.22, .46, f) * .9).setY(2.5 + smooth(.22, .46, f) * .5 + Math.sin(T * 2.6) * .07); gape = smooth(.2, .46, f) ** 2; quick = 4.4
        } else if (f < .64) { aim.copy(grip).setY(.55); quick = 19; gape = 1 }
        else { aim.set(p.x, 2.2, p.z).addScaledVector(d, 1.3); gape = 1 - smooth(.76, .97, f); quick = 4.6 }
      } else if (T < FIRST) { aim.set(Math.sin(T * 1.2) * 1.3 - .6, mix(.4, 3.3, smooth(10.5, 12.6, T)), 1.2); gape = smooth(12, 12.6, T) * (1 - smooth(13, 13.3, T)) }
      else if (T < 33) { const a = (T - END) * 1.35; aim.set(Math.cos(a) * 2.9, mix(2.1, 1.3, smooth(END, 33, T)), Math.sin(a) * 2.9 - .5) }
      else { aim.copy(STAFF).addScaledVector(WAY, 2.5).setY(.05); quick = 4 }
      nose.lerp(aim, 1 - Math.exp(-dt * quick))
      nodes[0].copy(nose)
      const settle = smooth(34.6, 37, T)
      for (let i = 1; i < LONG; i++) {
        const n = nodes[i], ahead = nodes[i - 1]
        d.subVectors(n, ahead).setY(0); const far = Math.hypot(d.x, d.z) || 1
        // The neck stands up in a curve; the rest of the body rests on the floor.
        const v = Math.max(0, 1 - i / 14), up = nose.y * (v * v * (3 - 2 * v)), drop = Math.abs(up - ahead.y), flat = Math.sqrt(Math.max(step * step - drop * drop, (step * .25) ** 2))
        d.divideScalar(far)
        // A thick body does not fold: it leans toward going straight on.
        if (i > 1) { const p = nodes[i - 2], sx = ahead.x - p.x, sz = ahead.z - p.z, l = Math.hypot(sx, sz) || 1; d.x += sx / l * .42; d.z += sz / l * .42; const q = Math.hypot(d.x, d.z) || 1; d.x /= q; d.z /= q }
        n.x = ahead.x + d.x * flat; n.z = ahead.z + d.z * flat; n.y = up
        if (settle) { axis.copy(STAFF).addScaledVector(WAY, (LONG - 1 - i) * step); n.lerp(axis.setY(0), settle * .2) }
      }
    }
    // The body swings from side to side as it goes; the head does not.
    const idle = T * 2.5
    for (let i = 0; i < LONG; i++) {
      const a = nodes[Math.max(0, i - 1)], b = nodes[Math.min(LONG - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1
      const s = Math.sin(i * .36 - idle) * .42 * m * clamp((i - 2) / 10) * (1 - smooth(33, 35.5, T))
      shown[i].copy(nodes[i]); shown[i].x += -dz / l * s; shown[i].z += dx / l * s; shown[i].y += r * .9 + FLOOR
    }
    bulges = bulges.map((b) => b + dt * 8).filter((b) => b < LONG)
    const breath = 1 + Math.sin(T * 1.9) * .018 * m
    body.set(shown, (i) => {
      const u = i / (LONG - 1), snake = mix(.72, 1, smooth(.5, 9, i)) * (1 - Math.max(0, u - .42) ** 1.35 * 1.95)
      return r * mix(1, Math.max(.05, snake), m) * breath * (1 + bulges.reduce((v, b) => v + .5 * Math.exp(-(((i - b) / 2.3) ** 2)), 0))
    })
    // The head looks where it is about to strike.
    head.visible = m > .03; head.scale.setScalar(r * .82)
    d.subVectors(shown[0], shown[2]).normalize()
    if (hunting && f < .64) { axis.subVectors(prey[k].points[0], shown[0]).normalize(); d.lerp(axis, .85).normalize() } else d.y = clamp(d.y, -.34, .1)
    gaze.lerp(d, 1 - Math.exp(-dt * 9)).normalize()
    head.position.copy(shown[0]); axis.copy(head.position).add(gaze); head.lookAt(axis)
    head.rotateX(-gape * .22); jaw.rotation.x = gape * .82 + .02
    tongue.visible = gape < .15 && Math.sin(T * 1.7) > .1; tongue.scale.set(1, 1, .4 + .7 * Math.abs(Math.sin(T * 13))); tongue.rotation.x = Math.sin(T * 26) * .16
    face.copy(head.position).addScaledVector(gaze, r * 1.5)

    prey.forEach((p) => {
      const q = T < FIRST ? 0 : p.k < k || k >= 10 ? 1 : p.k === k ? smooth(.6, .96, f) : 0
      p.tube.mesh.visible = q < 1
      if (q < 1) { bend(p, T, q); p.tube.set(p.points, (i) => { const u = i / (RINGS - 1), s = smooth(2.2, 5, T); return mix(.07, (u < .1 ? .085 + .05 * Math.sin(u * 31) : u < .2 ? .088 : .115 * (1 - Math.max(0, u - .4) * 1.5)), s) * (q > 0 ? 1 - q * .3 : 1) }) }
      for (const s of [0, 1]) {
        const on = q === 0 && T > 3.5, a = p.points[0], b = p.points[2], l = Math.hypot(a.x - b.x, a.z - b.z) || 1, sx = (s ? 1 : -1) * .085
        if (on) matrix.makeScale(1, 1, 1).setPosition(a.x - (a.z - b.z) / l * sx, a.y + .06, a.z + (a.x - b.x) / l * sx); else matrix.makeScale(0, 0, 0)
        beads.setMatrixAt(p.k * 2 + s, matrix)
      }
    })
    beads.instanceMatrix.needsUpdate = true
    const done = T < FIRST ? 0 : Math.min(10, k + (f > .9 ? 1 : 0))
    if (done > eaten) { eaten = done; bulges.push(3) }
    if (hunting && f > .56 && f < .68) for (let i = 0; i < 4; i++) dust.emit(nose.x, .15, nose.z, 0xe8d4ac, { size: .7, up: .9, out: 2.4 })
    if (m > .5 && Math.random() < .3) { const n = shown[8 + Math.floor(Math.random() * 30)]; dust.emit(n.x, .08, n.z, 0xe8d4ac, { size: .5, up: .25, out: .5, life: 1.6 }) }
    if (T > 9 && T < 9.4) dust.emit(nodes[10].x, .1, nodes[10].z, 0xffe6ad, { size: .7, up: .8, out: 1.6 })
    // The camera leans in for the change, and stays close while it feeds.
    const close = smooth(8, 11, T) * (1 - smooth(32, 36, T))
    g.look(mix(0, nose.x * .5, close), mix(1.7, 1.6, close), mix(-3.4, nose.z * .5 - .6, close), mix(1, .66, close), Math.sin(T * .16) * .3 * close, 0)
  }
  return { length: 42, still: 15.05, facing: true, update, grain: (on) => grained(skin, on), dispose: () => trash.forEach((x) => x.dispose()) }
}

/* ------------------------------------------------------------------ the Year of the Elephant */
function elephants(g: Ground, dust: Puffs, find: (name: string) => Mesh): Scene {
  const all = new Group(), up = new Vector3(0, 1, 0), v = new Vector3(), w = new Vector3(), matrix = new Matrix4(), size = new Vector3(1, 1, 1)
  g.stage.add(all)
  const models = ['herd-lead', 'herd-a', 'herd-b'].map(find); models.forEach((m) => { m.visible = false })
  // Where each of them halts. The first is the great one that would not go on.
  const posts: [number, number, number, number][] = [[3.2, 1.2, 0, 1.18], [-2.2, 4.6, 1, 1.02], [-2.8, -2.4, 1, 1], [-7.4, 1.4, 2, .96], [-8.4, 7, 2, .92], [-8.8, -4.6, 1, .98], [-13.4, 3.8, 1, .95], [-14, -1.6, 2, .93], [-19, 1.2, 2, .9]]
  const WALK = 30, HALT = 13.5, STRIKE = 27
  const herd = posts.map(([x, z, k, s], i) => {
    const mesh = new Mesh(models[k].geometry, g.elephant)
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; all.add(mesh)
    return { mesh, x, z: -z, s, late: i * .22, fall: i === 0 ? Infinity : STRIKE + 3 + ((i * 5) % 8) * 1.45, side: i % 2 ? 1 : -1, hit: false }
  })

  /* Birds in flocks, one wheel after another over the army. */
  const BIRDS = 240, birdModel = find('herd-bird'), wing = g.make({ move: 'float beat = uTime * 11. + instanceMatrix[3].x * 2.1 + instanceMatrix[3].z * 1.3, out_ = abs(position.z) * 100.; transformed.y += (sin(beat) * .55 * out_ + sin(beat - .9) * .35 * max(out_ - .45, 0.)) * .01;' }, { side: DoubleSide })
  const birds = new InstancedMesh(birdModel.geometry, wing, BIRDS)
  birdModel.visible = false; birds.frustumCulled = false; birds.castShadow = true; all.add(birds)
  const seeds = Array.from({ length: BIRDS }, (_, i) => ({ a: Math.random() * 6.283, r: 5 + Math.random() * 13, y: 8 + Math.random() * 7, late: Math.random() * 5 + (i % 5) * .9, pace: .5 + Math.random() * .25, was: new Vector3(), now: new Vector3() }))
  const birdAt = (b: (typeof seeds)[number], T: number, out: Vector3) => {
    const come = clamp((T - 17 - b.late) / 7), go = clamp((T - 45 - b.late * .6) / 9), a = b.a + T * b.pace
    out.set(-6 + Math.cos(a) * b.r * 1.35, b.y + Math.sin(a * 2.3) * 1.4, -1.5 + Math.sin(a) * b.r)
    const e = 1 - (1 - come) ** 3
    out.x = mix(-78 - b.r * 2, out.x, e); out.y = mix(34 + b.y, out.y, e); out.z = mix(-46 + b.r * 3, out.z, e)
    if (go > 0) { const o = go * go; out.x += o * 90; out.y += o * 34; out.z -= o * 60 }
    return out
  }

  /* Stones of baked clay. Each leaves a streak of light as long as its speed. */
  const STONES = 150, stoneModel = find('herd-stone'), ember = new MeshBasicMaterial({ color: new Color(3.2, 1.05, .3) })
  const stones = new InstancedMesh(stoneModel.geometry, ember, STONES)
  const streakShape = new ConeGeometry(.17, 1, 7, 1, true); streakShape.translate(0, .5, 0)
  const streakLook = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uTime: g.uniforms.uTime },
    vertexShader: 'varying float h; varying vec2 q; void main(){ h = position.y; q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float h; varying vec2 q; uniform float uTime; void main(){ float k = pow(1. - h, 2.2) * (.75 + .25 * sin(h * 30. - uTime * 60. + q.x * 20.)); gl_FragColor = vec4(mix(vec3(1.5, .28, .04), vec3(3., 1.5, .5), pow(1. - h, 6.)) * k, k); }',
  })
  const streaks = new InstancedMesh(streakShape, streakLook, STONES)
  stoneModel.visible = false; stones.frustumCulled = streaks.frustumCulled = false; all.add(stones, streaks)
  const shots = Array.from({ length: STONES }, (_, i) => {
    const e = herd[1 + i % (herd.length - 1)], near = i % 3 !== 0
    return { at: STRIKE + i / STONES * 16 + Math.random() * .5, x: (near ? e.x : -7) + (Math.random() - .5) * (near ? 3 : 24), z: (near ? e.z : -1) + (Math.random() - .5) * (near ? 3 : 15), dx: (Math.random() - .5) * 5 - 3, dz: (Math.random() - .5) * 5, landed: false }
  })

  /* What is left: chaff, like a field after the beasts have eaten it. */
  const STRAW = 420, straw = new InstancedMesh(new ConeGeometry(.035, .8, 4), new MeshStandardMaterial({ color: 0xc9a765, roughness: 1 }), STRAW)
  straw.frustumCulled = false; straw.receiveShadow = true; all.add(straw)
  for (let i = 0; i < STRAW; i++) {
    const x = -7 + (Math.random() + Math.random() - 1) * 19, z = -1 + (Math.random() + Math.random() - 1) * 12
    v.set(Math.random() - .5, .12 + Math.random() * .16, Math.random() - .5).normalize()
    straw.setMatrixAt(i, matrix.compose(w.set(x, g.groundAt(x, z) + .06, z), turnBy.setFromUnitVectors(up, v), size.setScalar(.6 + Math.random() * .9)))
  }
  size.setScalar(1)
  let lastT = Infinity

  return {
    length: 66, still: 35.5, facing: true,
    update(T, dt) {
      if (T < lastT - .5) { herd.forEach((e) => { e.hit = false }); shots.forEach((s) => { s.landed = s.at + .9 < T }) }
      lastT = T
      const time = g.uniforms.uTime.value
      herd.forEach((e, i) => {
        // They come on, slow, and stop; the first one goes down on its knees.
        const u = clamp((T - e.late) / (HALT + i * .25)), go = u < .86 ? u / .93 : 1 - (1 - u) ** 2 / (.14 * .93 * 2) * 1, e1 = clamp(u < .86 ? go : Math.max(go, .925))
        const x = e.x - WALK * (1 - e1), y = g.groundAt(x, e.z), kneel = i === 0 ? smooth(14.5, 17.5, T) * (1 - smooth(52, 56, T)) : 0
        const shy = smooth(STRIKE - 3, STRIKE + 1, T) * (T < e.fall ? 1 : 0) * (i === 0 ? .2 : 1)
        const f = clamp((T - e.fall) / 2.1), down = f ** 2.4, rest = f >= 1 ? Math.exp(-(T - e.fall - 2.1) * 3) * Math.sin((T - e.fall - 2.1) * 14) * .03 : 0
        g.walk(e.mesh, e1 * WALK / e.s + shy * Math.sin(T * 2.2 + i) * .25, e.s)
        e.mesh.position.set(x + shy * Math.sin(T * 2.2 + i) * .22 - kneel * .2, y - kneel * 1.05 * e.s + down * .78 * e.s, e.z)
        e.mesh.rotation.set(-e.side * (down * 1.46 + rest), Math.sin(T * .31 + i) * .04 + shy * Math.sin(T * 1.3 + i * 2) * .22, -kneel * .1 + shy * Math.abs(Math.sin(T * 2.2 + i)) * .05)
        if (u > 0 && u < 1 && dt && Math.random() < .5) dust.emit(x - 1 + Math.random() * 2, y + .1, e.z + (Math.random() - .5) * 2, 0xdcbd8c, { up: .7, out: 1, size: 1.1, life: 2.2 })
        if (f > .82 && !e.hit) { e.hit = true; for (let n = 0; n < 26; n++) dust.emit(x + (Math.random() - .5) * 5, y + .2, e.z + e.side * (1 + Math.random() * 2), 0xd8b684, { up: 1.7, out: 3.4, size: 1.7, life: 2.8 }) }
      })
      for (let i = 0; i < BIRDS; i++) {
        const b = seeds[i]; birdAt(b, T, b.now); birdAt(b, T + .08, w)
        v.subVectors(w, b.now); const flat = Math.hypot(v.x, v.z)
        turnBy.setFromAxisAngle(up, Math.atan2(-v.z, v.x)); axis.set(0, 0, 1); roll.setFromAxisAngle(axis, Math.atan2(v.y, flat)); turnBy.multiply(roll)
        birds.setMatrixAt(i, matrix.compose(b.now, turnBy, size.setScalar(T > 15 && T < 62 ? 78 : .01)))
      }
      birds.instanceMatrix.needsUpdate = true; birds.visible = T > 15 && T < 62
      shots.forEach((s, i) => {
        const e = (T - s.at) / .9, y = g.groundAt(s.x, s.z)
        if (e <= 0 || e >= 1) { matrix.makeScale(0, 0, 0); stones.setMatrixAt(i, matrix); streaks.setMatrixAt(i, matrix) }
        else {
          v.set(s.x + s.dx * (1 - e), y + 11 * (1 - e * e), s.z + s.dz * (1 - e)); w.set(s.dx, 22 * e + 1, s.dz).normalize()
          turnBy.setFromUnitVectors(up, w)
          stones.setMatrixAt(i, matrix.compose(v, turnBy, size.setScalar(85))); streaks.setMatrixAt(i, matrix.compose(v, turnBy, size.set(1, 1.2 + e * 4.2, 1)))
        }
        if (e >= 1 && !s.landed) {
          s.landed = true
          if (e < 1.4 && dt) {
            for (let n = 0; n < 5; n++) dust.emit(s.x, y + .1, s.z, 0xffa04a, { up: 4.2, out: 3.2, size: .15, life: .8, pull: 9, hot: 4 })
            for (let n = 0; n < 4; n++) dust.emit(s.x, y + .2, s.z, 0xc39c6c, { up: 1.5, out: 1.5, size: 1, life: 1.9 })
          }
        }
      })
      stones.instanceMatrix.needsUpdate = streaks.instanceMatrix.needsUpdate = true
      straw.visible = T > STRIKE + 5; straw.scale.y = Math.max(.01, smooth(STRIKE + 5, STRIKE + 17, T))
      if (T > 45 && dt && Math.random() < .35) dust.emit(-7 + (Math.random() - .5) * 22, .4, (Math.random() - .5) * 14, 0xdcc08a, { up: .5, out: 1.1, size: .8, life: 3 })
      // Shots: with the marching feet, up to the sky, out to the whole field, and home to the House.
      const lead = herd[0].mesh.position
      if (T < 14) g.look(lead.x - 2, 2.6, lead.z + .5, mix(.46, .62, T / 14), mix(.75, .2, T / 14), mix(-.2, -.1, T / 14))
      else if (T < 20) g.look(5, 2, -1, .5, mix(.2, -.3, (T - 14) / 6), -.12)
      else if (T < 27) g.look(-8, mix(7, 9, (T - 20) / 7), -2, .8, mix(-.15, .1, (T - 20) / 7), -.22)
      else if (T < 46) g.look(-6, 2.6, -1, mix(.9, .62, (T - 27) / 19), mix(.1, .62, (T - 27) / 19), mix(.05, -.08, (T - 27) / 19))
      else g.look(mix(-4, 15, smooth(46, 56, T)), mix(2.4, 3.6, smooth(46, 56, T)), mix(-1, -6, smooth(46, 56, T)), mix(.8, .62, smooth(46, 58, T)), mix(.5, -.2, smooth(46, 58, T)), -.06)
      void time
    },
    sky(T) {
      if (T < 18) return { name: 'day', air: .6 }
      if (T < 46) return { name: 'storm', sunAt: [-.55, .5, .2], air: .3 }
      return { name: 'dawn', air: .8 }
    },
    grain: (on) => grained(wing, on),
    dispose() { birds.dispose(); stones.dispose(); streaks.dispose(); straw.dispose(); straw.geometry.dispose(); (straw.material as Material).dispose(); streakShape.dispose(); streakLook.dispose(); ember.dispose(); wing.dispose() },
  }
}

/* ------------------------------------------------------------------ Yunus: the lot, and the fish */
function greatFish(g: Ground, dust: Puffs, fish: Mesh, rough: number): Scene {
  const rayHome = g.ray.position.clone(), side = new Vector3()
  // Each pass: when, how long, from where to where, how high it comes, and whether it blows.
  const passes: [number, number, number, number, number, number, number][] = [[3, 11, 24, -24, -17, 1.1, 1], [16, 8, -28, 18, -19, 7.5, 0], [37, 12, -14, 26, -14, 3.2, 1]]
  function splash(x: number, z: number, n: number, high: number) { const y = swellAt(x, z, g.uniforms.uTime.value, rough); for (let i = 0; i < n * 1.6; i++) dust.emit(x + (Math.random() - .5) * 4, y + .3, z + (Math.random() - .5) * 3.4, Math.random() < .6 ? 0xffffff : 0xcfe8ec, { up: high, out: 3.6, size: Math.random() < .4 ? .12 : .6 + Math.random() * 1.3, life: 1.7, pull: 8 }) }
  return {
    length: 52, still: 19.6,
    update(T, dt) {
      fish.visible = false
      for (const [start, dur, x0, x1, z, high, blows] of passes) {
        const e = (T - start) / dur
        if (e <= 0 || e >= 1) continue
        const x = mix(x0, x1, e), y = -7.5 + (high + 7.5) * Math.sin(Math.PI * e) ** 1.15, way = Math.sign(x1 - x0), rise = (high + 7.5) * Math.cos(Math.PI * e) * Math.PI / Math.abs(x1 - x0)
        fish.visible = true; fish.position.set(x, y, z); fish.rotation.set(high > 5 ? way * (e - .3) * .9 : 0, way > 0 ? 0 : Math.PI, Math.atan(rise) * .9)
        if (!dt) continue
        const nose = x + way * 7
        if (y > -4.4 && y < 4 && Math.random() < .9) splash(high > 5 ? (e < .5 ? x - way * 4 : nose) : x + (Math.random() - .5) * 14, z + 1.5, high > 5 ? 9 : 3, high > 5 ? 7.5 : 2.4)
        if (blows && e > .42 && e < .56) for (let i = 0; i < 4; i++) dust.emit(x + way * 5.2, y + 2, z, 0xf0f8fa, { up: 9, out: .9, size: .6, life: 1.8, pull: 3.4 })
      }
      // He is put over the side: the light goes down to the water, and the fish comes up around it.
      const over = smooth(25, 28, T), y0 = swellAt(4.5, 7, g.uniforms.uTime.value, rough), taken = smooth(30.4, 31.6, T)
      if (T > 24 && T < 50) {
        side.set(mix(rayHome.x, 4.5, over), mix(g.ray.position.y, y0 - .4, over), mix(rayHome.z, 7, over)); side.y += Math.sin(over * Math.PI) * 1.6
        g.ray.position.copy(side)
      }
      g.ray.scale.setScalar(Math.max(.001, 1 - taken) * 1)
      if (T > 51) g.ray.scale.setScalar(Math.max(.001, smooth(51, 52, T)))
      if (T > 28.6 && T < 36) {
        const e = (T - 28.6) / 7.4, rise = Math.sin(Math.PI * clamp(e * 1.02)) ** .8
        fish.visible = true; fish.position.set(4.5 + e * 3, -13.5 + rise * 16.5, 7.4); fish.rotation.set(0, 0, mix(1.42, -.75, smooth(.28, .95, e)))
        if (dt && e > .08 && e < .96) splash(4.5 + e * 6, 7.4, 8, 6)
      }
      if (T < 15) g.look(0, 3.2, -4, .92, Math.sin(T * .2) * .12, 0)
      else if (T < 25) g.look(-2, 3.4, -7, 1.02, mix(-.3, .15, (T - 15) / 10), -.03)
      else if (T < 38) g.look(3.6, 2.6, 2, mix(.78, 1.12, smooth(28, 30.5, T)), .2, mix(.1, .2, smooth(28, 30.5, T)))
      else g.look(2, 2.4, -5, .95, mix(.2, -.1, (T - 38) / 14), 0)
    },
    dispose() { g.ray.scale.setScalar(1) },
  }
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
  const water = new ShaderMaterial({
    side: DoubleSide, fog: true,
    uniforms: { ...(g.uniforms as unknown as Record<string, { value: unknown }>), ...u, fogColor: { value: new Color() }, fogNear: { value: 1 }, fogFar: { value: 100 } },
    vertexShader: `${SEA}
      varying vec3 vSea, vPlace, vN; varying vec4 vAt; varying float vWhite, vDeep;
      float gDrawn, gWave;
      vec3 seaAt(float x0, float side, float z){
        float road = roadAt(z), p = opened(z), crest = crestAt(z, side) * (.25 + .75 * p) * (1. - .45 * uCrash), face = clamp(x0 / 1.6, 0., 1.), beyond = max(x0 - 1.6, 0.);
        float wave = swellAt(vec2(road + side * x0, z));
        // Lying flat, and standing up as a wall with the sea piled behind it.
        float high = mix(-4.2, crest, pow(face, .8));
        float lean = -1.5 * pow(face, 5.) + .9 * sin(face * 3.14) + (sin(high * 1.1 + z * .6 + uTime * 3.2) * .13 + sin(high * 2.3 - z * 1.1 + uTime * 4.4) * .07) * sin(face * 3.14);
        float stood = gapAt(z, side) + face * 1.5 + lean + beyond, up = high * exp(-beyond / 21.) + wave * smoothstep(0., 5., beyond) * .9;
        // Before it opens, the water draws itself up on either side.
        float drawn = wave + uHeave * 4.6 * exp(-pow((x0 - 6.) / 5., 2.)) * smoothstep(9., -4., z) * (1. - uCrash) * (.7 + .3 * sin(z * .3 + uTime)) - uHeave * 1.3 * exp(-x0 * x0 / 5.) * (1. - uCrash);
        drawn += uCrash * 6.5 * exp(-x0 * x0 / 16.) * smoothstep(9., -4., z) * (.6 + .4 * sin(z * .55 + uTime * 2.));
        gDrawn = drawn; gWave = wave; float q = smoothstep(0., 1., p);
        return vec3(road + side * mix(x0, stood, q), mix(drawn, up, q), z); }
      #include <fog_pars_vertex>
      void main(){
        float side = position.y, z = position.z, x0 = position.x, p = opened(z), q = smoothstep(0., 1., p), face = clamp(x0 / 1.6, 0., 1.), beyond = max(x0 - 1.6, 0.);
        vec3 at = seaAt(x0, side, z); float drawn = gDrawn, wave = gWave;
        // The true slope of the water here, so that light runs smoothly over it.
        vec3 ax = seaAt(x0 + .06, side, z) - at, az = seaAt(x0, side, z + .12) - at;
        vN = normalize(cross(az, ax)) * side;
        float top = smoothstep(.8, 1., face) * (1. - smoothstep(0., 3.2, beyond)) * q, foot = (1. - smoothstep(0., .14, face)) * q;
        float edge = smoothstep(.02, .3, p) * (1. - smoothstep(.45, .95, p)) * (1. - smoothstep(0., 7., x0));
        vSea = mix(vec3(.004, .035, .055), vec3(.012, .12, .15), smoothstep(-4., 7., at.y));
        vSea = mix(vSea, vec3(.03, .27, .28), smoothstep(5., 17., at.y) * q + (1. - q) * smoothstep(.4, 2.6, drawn) * .6);
        vWhite = clamp(top + foot * .9 + edge + (1. - q) * smoothstep(2., 4.2, wave + uCrash * 1.5) * .6 + uCrash * .7 * exp(-x0 / 9.), 0., 1.);
        vAt = vec4(face * (1. - smoothstep(0., 2., beyond)) * q, at.y, z, side); vDeep = smoothstep(16., 2., at.y); vPlace = (modelMatrix * vec4(at, 1.)).xyz;
        vec4 mvPosition = modelViewMatrix * vec4(at, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform mediump sampler3D uNoise; uniform vec3 uTop, uMid, uLow, uSunTint, uSunAt, uFogTint;
      varying vec3 vSea, vPlace, vN; varying vec4 vAt; varying float vWhite, vDeep;
      #include <fog_pars_fragment>
      float nz(vec3 p){ return texture(uNoise, p * .03125).r; }
      vec3 skyAt(vec3 d){ float h = max(d.y, 0.); return mix(mix(uLow, uMid, smoothstep(0., .24, h)), uTop, smoothstep(.12, .72, h)); }
      // Ripples on the level sea; on a wall, water that falls in long threads.
      float skin(vec3 p){ vec3 down = vec3(p.x * 1.2, p.y * .34 + uTime * 2.3, p.z * 2.1);
        float fall = nz(down * 1.4) * .6 + nz(vec3(down.x, down.y * 1.5, down.z * 2.6) + 4.) * .4, lie = nz(vec3(p.xz * 1.3 + uTime * .4, uTime * .6)) * .6 + nz(vec3(p.zx * 3.9 - uTime * .6, uTime)) * .4;
        return mix(lie, fall, smoothstep(.02, .3, vAt.x)); }
      void main(){
        vec3 eye = normalize(cameraPosition - vPlace), n = normalize(vN); if (dot(n, eye) < 0.) n = -n;
        float e = .11, s0 = skin(vPlace); vec3 slope = vec3(skin(vPlace + vec3(e, 0., 0.)), skin(vPlace + vec3(0., e, 0.)), skin(vPlace + vec3(0., 0., e))) - s0;
        float near = 1. - smoothstep(30., 90., distance(cameraPosition, vPlace));
        n = normalize(n - (slope - n * dot(slope, n)) * 3.2 * near);
        float ndv = max(dot(n, eye), .02), fres = .025 + .62 * pow(1. - ndv, 4.5); vec3 back = reflect(-eye, n); back.y = abs(back.y);
        float sun = max(dot(n, uSunAt), 0.);
        vec3 c = vSea * (.55 + .5 * sun) * (uMid + .25) * 1.5;
        // Light comes through the thin tops of the walls.
        c += vSea * vec3(.5, 1.25, 1.1) * (1. - vDeep) * (.35 + pow(max(dot(-eye, uSunAt) * .5 + .5, 0.), 3.)) * 1.3;
        c = mix(c, skyAt(back) * .8, fres) + uSunTint * pow(max(dot(back, uSunAt), 0.), 120.) * 1.6;
        float threads = smoothstep(.58, .74, skin(vPlace * vec3(1.6, 1., 1.6))) * smoothstep(.02, .25, vAt.x) * .5 * near;
        float froth = nz(vec3(vPlace.xz * 2.4, vPlace.y * 2.4 + uTime * 2.)) * .6 + nz(vec3(vPlace.zx * 6., vPlace.y * 5. + uTime * 3.)) * .4;
        float white = clamp(threads + smoothstep(1. - vWhite * .72, 1.18 - vWhite * .5, froth + .12), 0., 1.);
        c = mix(c, (mix(uLow, uMid, .5) * .8 + uSunTint * sun * .45 + .08), white * .88);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const surface = new Mesh(sheet, water)
  surface.frustumCulled = false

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
  grain(fine: boolean): void
  length: number
  still: number
  /** Draw the moment T of the story. Returns whether anything solid moved. */
  update(T: number, dt: number, quiet: boolean): boolean
  sky?: (T: number) => SkyCue
  dispose(): void
}

export function stageActs(place: Place, meshes: Map<string, Mesh>, g: Ground): Show {
  const dust = puffs(g.uniforms.uScale), acts: Act[] = [], made: MeshStandardMaterial[] = []
  g.stage.add(dust.points)
  const find = (start: string) => [...meshes].find(([n]) => n.startsWith(start))?.[1]
  for (const [name, mesh] of meshes) {
    const m = CUE.exec(name)
    if (!m) continue
    mesh.geometry.computeBoundingBox()
    const box = mesh.geometry.boundingBox!, home = mesh.position.clone()
    const spot = box.getCenter(new Vector3()).multiplyScalar(100).add(home), low = box.min.y * 100 + home.y
    const c: Act = { mesh, kind: m[1], start: +m[2], dur: +m[3], a: +m[4], b: +m[5], skin: m[6], home, spot, onGround: m[1] === 'come' && low - g.groundAt(spot.x, spot.z) < 1.6, was: 0, rest: mesh.material as Material, from: 0, to: 0 }
    if (c.kind === 'build') {
      // Its own copy of the material, cut off where the work has got to.
      const d = c.a * DEG, way = c.b ? new Vector3(0, 0, c.b) : new Vector3(Math.cos(d), Math.sin(d), 0), at = new Vector3()
      c.from = Infinity; c.to = -Infinity
      for (let k = 0; k < 8; k++) { at.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).multiplyScalar(100).add(home); const q = at.dot(way); c.from = Math.min(c.from, q); c.to = Math.max(c.to, q) }
      c.cut = new Plane(way.negate(), c.from)
      const own = g.make({ move: 'transformed += 0.;' }, { clippingPlanes: [c.cut], clipShadows: true, side: DoubleSide }); mesh.material = own; made.push(own)
    }
    if (walks(c.skin)) c.spot = home.clone()
    if (c.kind === 'stroll') mesh.castShadow = false
    acts.push(c)
  }
  const cued = acts.filter((c) => c.kind !== 'stroll'), last = Math.max(0, ...cued.map((c) => c.start + c.dur))

  let own: Scene | null = null
  if (place.id === 'musa-court') own = serpents(g, dust, find('serpent-head')!, find('serpent-jaw')!)
  else if (place.id === 'muhammad-elephants') own = elephants(g, dust, (n) => find(n)!)
  else if (place.id === 'yunus-ship') own = greatFish(g, dust, find('actor-whale')!, 1.5)
  else if (place.id === 'musa-sea') own = partedSea(g)
  else if (place.id === 'ibrahim-stars') own = thingsThatSet(g)
  else if (place.id === 'sulayman-ants' && find('actor-ant') && meshes.get('land')) own = ants(g, find('actor-ant')!, meshes.get('land')!)

  const rough = place.id === 'nuh-flood' ? 2.4 : place.id === 'yunus-ship' ? 1.5 : 0
  g.uniforms.uSwell.value = rough
  const afloat = [...meshes].filter(([n]) => n.startsWith('float-')).map(([, m]) => ({ m, y: m.position.y }))
  const cruiser = find('cruise-whale'), flames = place.id === 'ibrahim-fire'
  const birds = [...meshes].filter(([n]) => n.includes('@') && !n.startsWith('@')).map(([n, mesh]) => ({ mesh, from: +n.split('@')[1] }))
  const rayHome = g.ray.position.clone()
  const shake = place.id === 'hud-iram' ? 5 : 0
  /* The camera follows the story: it turns toward whatever is happening, and steps back when it is over. */
  const eye = { x: place.look[0], y: place.look[1], z: place.look[2], zoom: 1 }, mid = new Vector3()
  function direct(T: number, dt: number) {
    if (own || !cued.length || place.inside) return
    let weight = 0; mid.set(0, 0, 0)
    for (const c of cued) {
      const w = smooth(c.start - 1.4, c.start + .4, T) * (1 - smooth(c.start + c.dur * .7, c.start + c.dur + 1.6, T))
      if (w > .01) { weight += w; mid.addScaledVector(c.kind === 'come' || c.kind === 'sail' ? c.mesh.position : c.spot, w) }
    }
    const k = 1 - Math.exp(-dt * .9), on = Math.min(1, weight), [hx, hy, hz] = place.look
    if (weight > .01) mid.divideScalar(weight)
    const far = Math.hypot(mid.x - hx, mid.z - hz), f = on * .62 * Math.min(1, 9 / Math.max(far, .01))
    eye.x += (hx + (mid.x - hx) * f - eye.x) * k; eye.y += (hy + (clamp(mid.y, .5, 9) - hy) * f * .6 - eye.y) * k; eye.z += (hz + (mid.z - hz) * f - eye.z) * k; eye.zoom += (1 - on * .24 - eye.zoom) * k
    g.look(eye.x, eye.y, eye.z, eye.zoom)
  }

  return {
    grain(on) { made.forEach((m) => grained(m, on)); own?.grain?.(on) },
    storied: !!own || cued.length > 0, facing: !!own?.facing, seamless: !!own?.seamless,
    length: own ? own.length : last + 11, still: own ? own.still : last + .1, sky: own?.sky ?? SKY_CUES[place.id],
    update(T, dt, quiet) {
      const t = g.uniforms.uTime.value
      let solid = !!own && !own.sky
      for (const c of acts) solid = (play(c, T, t, g, dust, quiet) && c.kind !== 'stroll') || solid
      for (const f of afloat) {
        const { x, z } = f.m.position, y = swellAt(x, z, t, rough), dx = swellAt(x + 7, z, t, rough) - swellAt(x - 7, z, t, rough), dz = swellAt(x, z + 3, t, rough) - swellAt(x, z - 3, t, rough)
        f.m.position.y = f.y + y * .8; f.m.rotation.z = Math.tanh(Math.atan2(dx, 14) * 2.2) * .34 + Math.sin(t * .8) * .02; f.m.rotation.x = -Math.tanh(Math.atan2(dz, 6) * 1.4) * .22
        if (!own) g.ray.position.y = rayHome.y + y * .8
        else if (T < 24) g.ray.position.set(rayHome.x, rayHome.y + y * .8, rayHome.z)
        solid = true
        if (!quiet && Math.random() < .5) { const s = Math.random() < .5 ? -1 : 1, far = place.id === 'nuh-flood' ? 11.5 : 6; for (let k = 0; k < 5 + Math.abs(dx) * 3; k++) dust.emit(x + s * far * (.8 + Math.random() * .3), y + .2, z + 1.5 + Math.random() * 2, 0xe9f6f8, { up: 2.6 + Math.abs(dx) * 1.5, out: 2, size: Math.random() < .5 ? .1 : .5 + Math.random() * .9, life: 1.3, pull: 6 }) }
      }
      own?.update(T, quiet ? 0.0001 : dt)
      direct(T, dt)
      if (cruiser) {
        // A slow round through the deep, leaning into every turn.
        const a = t * .1, x = Math.sin(a) * 9, z = -9 - Math.cos(a) * 6.5, y = 6.6 + Math.sin(t * .31) * 1.3, vx = Math.cos(a) * 9, vz = Math.sin(a) * 6.5
        cruiser.scale.setScalar(78); cruiser.position.set(x, y, z); cruiser.rotation.set(-.16, Math.atan2(-vz, vx), Math.cos(t * .31) * .11, 'YXZ')
        g.ray.position.set(x, y - 1.2, z)
        if (!quiet && Math.random() < .12) dust.emit(x, y + 2, z, 0xbfeef2, { up: 1.6, out: .4, size: .2, life: 3 })
      }
      if (flames) g.uniforms.uBurn.value = Math.max(.001, 1.9 - 1.9 * smooth(11, 17, T))
      for (const b of birds) { const e = clamp((T - b.from) / 1.5); b.mesh.visible = e > 0; b.mesh.scale.setScalar(Math.max(.01, 100 * e)) }
      if (shake) g.uniforms.uWind.value = mix(1, 7, smooth(3, 10, T)) * (1 - .8 * smooth(last, last + 6, T))
      if (place.id === 'lut-town' && !quiet && T > 24 && T < 37) for (let i = 0; i < 2; i++) dust.emit((Math.random() - .5) * 34, 20, -4 - Math.random() * 24, Math.random() < .5 ? 0x5a3626 : 0xc4572a, { up: -9, out: .6, size: .34, life: 1.6, pull: 9 })
      if (place.id === 'sulayman-throne' && !quiet && T > 5.4 && T < 7.4) for (let i = 0; i < 2; i++) dust.emit((Math.random() - .5) * 3, 1.6 + Math.random() * 3, -3.2 + (Math.random() - .5) * 2, 0xffd777, { up: 1.2, out: 1.6, size: .34, life: 1.5 })
      dust.step(dt)
      return solid
    },
    dispose() { own?.dispose?.(); made.forEach((m) => m.dispose()); dust.dispose() },
  }
}
