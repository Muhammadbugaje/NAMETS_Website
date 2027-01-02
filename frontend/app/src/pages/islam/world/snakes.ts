/**
 * The court of the magicians: ropes that seem to live, and the staff that swallows them.
 *
 * A real snake pushes itself along a winding track, and every part of its body
 * passes over the same ground as its head. So each one here leaves a trail, and
 * its body is laid along it. When it rears, the front of it leaves the ground on
 * a curve that ends in the head, which looks wherever it wants to look.
 */
import { BufferAttribute, BufferGeometry, ConeGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Matrix4, Vector3, type Material } from 'three'
import type { Ground, Puffs, Scene } from './acts'

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const near = (rate: number, dt: number) => 1 - Math.exp(-dt * rate)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const UP = new Vector3(0, 1, 0)

/* ------------------------------------------------------------------ a body that bends */
/** A smooth skin drawn along a row of points, which may move. */
class Tube {
  readonly mesh: Mesh
  /** Which way the back faces at the head end, and which way the head end points. */
  readonly back = new Vector3(0, 1, 0)
  readonly way = new Vector3(0, 0, 1)
  private at: Float32Array
  private out: Float32Array
  private round: Float32Array
  constructor(private readonly nodes: number, private readonly rings: number, private readonly sides: number, rows: number, pattern: number, hex: number, material: Material) {
    const n = rings * (sides + 1), colors = new Float32Array(n * 4), spot = new Float32Array(n * 3), kind = new Float32Array(n).fill(11), index: number[] = []
    this.at = new Float32Array(n * 3); this.out = new Float32Array(n * 3)
    for (let i = 0; i < rings; i++) for (let k = 0; k <= sides; k++) {
      const o = i * (sides + 1) + k
      // The fourth number says which kind of snake it is; look.ts paints its markings.
      colors.set([(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255, pattern], o * 4)
      spot.set([i / (rings - 1) * rows, k / sides * 24, k / sides], o * 3)
      if (i < rings - 1 && k < sides) index.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1)
    }
    this.round = new Float32Array((sides + 1) * 2); for (let k = 0; k <= sides; k++) { this.round[k * 2] = Math.cos(k / sides * Math.PI * 2); this.round[k * 2 + 1] = Math.sin(k / sides * Math.PI * 2) }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(this.at, 3)); geometry.setAttribute('normal', new BufferAttribute(this.out, 3))
    geometry.setAttribute('color', new BufferAttribute(colors, 4)); geometry.setAttribute('spot', new BufferAttribute(spot, 3)); geometry.setAttribute('stuff', new BufferAttribute(kind, 1)); geometry.setIndex(index)
    this.mesh = new Mesh(geometry, material)
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true
  }
  /** Bend it along these points, head first. `hood` says how far the neck is spread at a node. */
  set(points: Vector3[], radius: (i: number) => number, hood?: (i: number) => number) {
    const N = this.nodes - 1, { back, way } = this
    back.set(0, 1, 0)
    // From the tail forward, so that the back stays on top and turns with the body when it rears.
    for (let i = this.rings - 1; i >= 0; i--) {
      const x = i / (this.rings - 1) * N, r = radius(x), wide = hood ? hood(x) : 0, slope = (radius(Math.min(N, x + .4)) - radius(Math.max(0, x - .4))) * .8
      this.along(points, x, p, d)
      const long = d.length() || 1
      if (d.lengthSq() < 1e-9) d.copy(way).negate(); d.normalize()
      s.crossVectors(back, d); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize()
      u.crossVectors(d, s); back.copy(u); way.copy(d).negate()
      if (d.y * d.y < .1) back.lerp(UP, .12).normalize()
      const a = 1.08 + wide * 1.9, b = .92 - Math.min(wide, 1) * .42, lean = -slope / Math.max(long, .01)
      for (let k = 0; k <= this.sides; k++) {
        const cx = this.round[k * 2], cy = this.round[k * 2 + 1], o = (i * (this.sides + 1) + k) * 3
        // Flat underneath, where its weight rests; a spread hood curls forward at its edges.
        const w = (cy < -.35 ? .88 : 1) * b, curl = -wide * .5 * cx * cx
        const ox = cx * a * r, oy = (cy * w + curl) * r, l = Math.sqrt(cx * cx / a / a + cy * cy / b / b) || 1, nx = cx / a / l, ny = cy / b / l
        this.at[o] = p.x + s.x * ox + u.x * oy; this.at[o + 1] = p.y + s.y * ox + u.y * oy; this.at[o + 2] = p.z + s.z * ox + u.z * oy
        this.out[o] = s.x * nx + u.x * ny + d.x * lean; this.out[o + 1] = s.y * nx + u.y * ny + d.y * lean; this.out[o + 2] = s.z * nx + u.z * ny + d.z * lean
      }
    }
    this.mesh.geometry.getAttribute('position').needsUpdate = true; this.mesh.geometry.getAttribute('normal').needsUpdate = true
  }
  /** The point at x along the row, and which way the row runs there. */
  private along(pts: Vector3[], x: number, out: Vector3, way: Vector3) {
    const N = this.nodes - 1, i = Math.min(N - 1, Math.floor(x)), t = x - i, a = pts[i ? i - 1 : 0], b = pts[i], c = pts[i + 1], e = pts[i + 2 > N ? N : i + 2], t2 = t * t, t3 = t2 * t
    const wa = .5 * (-t + 2 * t2 - t3), wb = .5 * (2 - 5 * t2 + 3 * t3), wc = .5 * (t + 4 * t2 - 3 * t3), we = .5 * (t3 - t2), va = .5 * (-1 + 4 * t - 3 * t2), vb = .5 * (-10 * t + 9 * t2), vc = .5 * (1 + 8 * t - 9 * t2), ve = .5 * (3 * t2 - 2 * t)
    out.set(a.x * wa + b.x * wb + c.x * wc + e.x * we, a.y * wa + b.y * wb + c.y * wc + e.y * we, a.z * wa + b.z * wb + c.z * wc + e.z * we)
    way.set(a.x * va + b.x * vb + c.x * vc + e.x * ve, a.y * va + b.y * vb + c.y * vc + e.y * ve, a.z * va + b.z * vb + c.z * vc + e.z * ve)
  }
}
const d = new Vector3(), s = new Vector3(), u = new Vector3(), p = new Vector3(), q = new Vector3()

/* ------------------------------------------------------------------ one snake */
interface Kind { name: string; pattern: number; rope: number; r: number; len: number; hood: number; head: number }
const DS = .07, FLOOR = .02

class Snake {
  readonly tube: Tube
  readonly nodes: Vector3[]
  readonly head = new Group()
  readonly jaw = new Group()
  readonly tongue = new Group()
  /** Its state: where it is going and how it holds itself. */
  x = 0; z = 0; heading = 0; speed = 0; phase = 0
  lift = 0; flare = 0; gape = 0; alive = 0; len: number; r: number
  readonly offset = new Vector3(0, .1, 0)
  readonly gaze = new Vector3(0, 0, 1)
  readonly tip = new Vector3()
  private tx: number[] = []; private tz: number[] = []; private since = 0
  private readonly turned = { value: 0 }
  readonly skin: MeshStandardMaterial
  constructor(g: Ground, readonly kind: Kind, N: number, rings: number, sides: number, rows: number, models: [Mesh, Mesh], readonly stage: Group, red: Material, fork: BufferGeometry) {
    this.skin = g.make({ spot: true }, { side: DoubleSide }, { uStep: this.turned }); const skin = this.skin
    this.len = kind.len; this.r = kind.r
    this.tube = new Tube(N, rings, sides, rows, kind.pattern, kind.rope, skin)
    this.nodes = Array.from({ length: N }, () => new Vector3())
    const part = (m: Mesh, to: Group) => { const c = new Mesh(m.geometry, m.material); c.scale.setScalar(100); c.castShadow = c.receiveShadow = true; c.frustumCulled = false; to.add(c) }
    part(models[0], this.head); part(models[1], this.jaw)
    const stem = new Mesh(fork, red); stem.rotation.x = Math.PI / 2; stem.scale.set(1.5, 1.7, .7); stem.position.z = .8; this.tongue.add(stem)
    for (const k of [-1, 1]) { const t = new Mesh(fork, red); t.rotation.set(Math.PI / 2, 0, -k * .32); t.scale.set(.7, .8, .5); t.position.set(k * .1, 0, 1.75); this.tongue.add(t) }
    this.tongue.position.set(0, -.04, 2.3); this.jaw.position.set(0, 0, -.1)
    this.head.add(this.jaw, this.tongue); stage.add(this.tube.mesh, this.head)
  }
  /** Lay it down with its head here, winding away behind. */
  lay(x: number, z: number, heading: number, wind: number, turn = 0) {
    this.x = x; this.z = z; this.heading = heading; this.speed = this.lift = this.flare = this.gape = this.since = 0; this.tx = []; this.tz = []
    let a = heading, px = x, pz = z
    for (let i = 0; i < this.kind.len / DS + 6; i++) { this.tx.push(px); this.tz.push(pz); a = heading + Math.sin(i * DS * 2.6 + this.phase) * wind + i * DS * turn; px -= Math.sin(a) * DS; pz -= Math.cos(a) * DS }
    this.offset.set(0, this.kind.r, 0); this.gaze.set(Math.sin(heading), 0, Math.cos(heading))
  }
  /** The ground its body lies on, so far back from the head. */
  trail(back: number, out: Vector3) {
    if (back < this.since) { const t = this.since ? back / this.since : 0; return out.set(mix(this.x, this.tx[0], t), 0, mix(this.z, this.tz[0], t)) }
    const k = (back - this.since) / DS, i = Math.min(this.tx.length - 1, Math.floor(k)), j = Math.min(this.tx.length - 1, i + 1), t = clamp(k - i)
    return out.set(mix(this.tx[i], this.tx[j], t), 0, mix(this.tz[i], this.tz[j], t))
  }
  /** Go toward a point. `wind` is how widely it swings from side to side as it goes. */
  crawl(dt: number, gx: number, gz: number, fast: number, wind: number, agile = 2.6) {
    const far = Math.hypot(gx - this.x, gz - this.z)
    this.speed += (fast * clamp(far / .8) - this.speed) * near(3.2, dt)
    if (this.speed < .02) return far
    this.heading += clamp(wrap(Math.atan2(gx - this.x, gz - this.z) - this.heading), -agile * dt, agile * dt)
    const step = this.speed * dt, wave = this.kind.len * .36
    for (let left = step; left > 0; left -= DS / 2) {
      const e = Math.min(left, DS / 2); this.phase += e / wave * 6.283
      const a = this.heading + Math.cos(this.phase) * wind
      this.x += Math.sin(a) * e; this.z += Math.cos(a) * e; this.since += e
      if (this.since >= DS) { this.tx.unshift(this.x); this.tz.unshift(this.z); this.since = 0; const most = Math.ceil(Math.max(this.len, this.kind.len) / DS) + 8; if (this.tx.length > most) { this.tx.length = most; this.tz.length = most } }
    }
    return far
  }
  /** Hold the head: this high, looking there, and thrown this far toward it. `reach` takes the head all the way to a point. */
  hold(dt: number, high: number, look: Vector3, thrust: number, sway: number, quick: number, reach?: Vector3) {
    this.lift += (high - this.lift) * near(2.6, dt)
    const R = this.neck()
    this.trail(Math.max(0, R - Math.sqrt(Math.max(R * R * .84 - this.lift * this.lift, 0))), p); this.trail(0, q)
    d.subVectors(look, this.tip).setY((look.y - this.tip.y) * .6); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize()
    u.set(p.x - q.x + d.x * thrust - d.z * sway, this.lift + this.r * .9 + FLOOR - Math.max(0, thrust) * .25, p.z - q.z + d.z * thrust + d.x * sway)
    if (reach) u.subVectors(reach, q)
    this.offset.lerp(u, near(quick, dt))
    this.gaze.lerp(d, near(reach ? 14 : 5, dt)); if (this.gaze.lengthSq() < .01) this.gaze.copy(d); this.gaze.normalize()
    this.tip.addVectors(q, this.offset); this.tip.y = Math.max(this.tip.y, this.r * .9 + FLOOR)
  }
  neck() { return this.lift * 1.3 + this.r * 3 }
  /** Work out where every part of the body is. */
  settle() {
    const R = this.neck(), N = this.nodes.length, y = this.r * .88 + FLOOR
    this.trail(R, q); this.trail(R + .12, p); const f = d.subVectors(q, p); if (f.lengthSq() < 1e-6) f.set(Math.sin(this.heading), 0, Math.cos(this.heading)); f.normalize()
    const k = Math.max(R, this.tip.distanceTo(q)), ax = q.x, ay = y, az = q.z
    const bx = ax + f.x * k * .42, by = ay + this.lift * .06, bz = az + f.z * k * .42
    const cx = this.tip.x - this.gaze.x * k * .36, cy = this.tip.y - this.gaze.y * k * .36 - this.lift * .05, cz = this.tip.z - this.gaze.z * k * .36
    for (let i = 0; i < N; i++) {
      const back = i / (N - 1) * this.len, n = this.nodes[i]
      if (back < R) {
        const t = 1 - back / R, m = 1 - t, w0 = m * m * m, w1 = 3 * m * m * t, w2 = 3 * m * t * t, w3 = t * t * t
        n.set(ax * w0 + bx * w1 + cx * w2 + this.tip.x * w3, Math.max(y, ay * w0 + by * w1 + cy * w2 + this.tip.y * w3), az * w0 + bz * w1 + cz * w2 + this.tip.z * w3)
      } else { this.trail(back, n); n.y = y }
    }
  }
  /** Draw it: as thick as it is, the neck spread if it is angry, the head set on the end. */
  draw(T: number, bulge?: (i: number) => number, shrink = 1) {
    const N = this.nodes.length - 1, a = smooth(.15, .9, this.alive), slim = this.kind.pattern === 2 || this.kind.pattern === 4 ? .62 : .78, breath = 1 + Math.sin(T * 2.1 + this.kind.len) * .02 * a
    const taper = this.kind.pattern === 5 ? 1.5 : 1.25, spread = this.flare * this.kind.hood
    this.turned.value = this.alive
    this.tube.set(this.nodes, (i) => {
      const v = i / N, body = mix(slim, 1, smooth(.02, .22, v)) * Math.max(.06, 1 - Math.max(0, v - .45) ** taper * 2.05)
      return this.r * mix(.62, body, a) * breath * shrink * (1 + (bulge?.(i) ?? 0))
    }, spread > .01 ? (i) => { const m = i / N * this.len / (this.kind.r * 1); return spread * smooth(1.2, 4.6, m) * (1 - smooth(6.5, 12.5, m)) } : undefined)
    this.head.visible = a > .05 && shrink > .3
    if (!this.head.visible) return
    // The head sits on the end of the neck and looks where it is looking.
    d.copy(this.tube.way).lerp(this.gaze, .78).normalize(); s.crossVectors(this.tube.back, d); if (s.lengthSq() < 1e-3) s.set(1, 0, 0); s.normalize(); u.crossVectors(d, s)
    this.head.quaternion.setFromRotationMatrix(basis.makeBasis(s, u, d)); this.head.position.copy(this.nodes[0]).addScaledVector(d, this.r * .7)
    this.head.scale.setScalar(this.r * slim * this.kind.head * a); this.head.rotateX(-this.gape * .34); this.jaw.rotation.x = this.gape * 1.05 + .02
    const flick = Math.sin(T * 1.9 + this.kind.len * 7)
    this.tongue.visible = flick > .2 && this.gape < .7; this.tongue.scale.set(.8, .8, .3 + .8 * Math.abs(Math.sin(T * 11))); this.tongue.rotation.x = Math.sin(T * 27) * .24 - .05
  }
  show(on: boolean) { this.tube.mesh.visible = on; if (!on) this.head.visible = false }
}
const basis = new Matrix4()

/* ------------------------------------------------------------------ the story */
export function serpents(g: Ground, dust: Puffs, find: (name: string) => Mesh): Scene {
  const all = new Group(), trash: { dispose(): void }[] = []
  g.stage.add(all)
  const red = new MeshStandardMaterial({ color: 0x1c0a10, roughness: .3 }), fork = new ConeGeometry(.05, 1, 6); trash.push(red, fork)
  const models = Object.fromEntries(['cobra', 'black', 'horned', 'saw', 'great'].map((n) => {
    const jaw = find(`snake-${n}-jaw`), head = find(`snake-${n}`); jaw.visible = head.visible = false
    return [n, [head, jaw] as [Mesh, Mesh]]
  }))
  const kinds: Record<string, Kind> = {
    cobra: { name: 'cobra', pattern: 1, rope: 0xc8a46c, r: .105, len: 3.7, hood: 1.25, head: 1.32 },
    black: { name: 'black', pattern: 3, rope: 0x74502f, r: .125, len: 4.3, hood: 1.3, head: 1.3 },
    horned: { name: 'horned', pattern: 2, rope: 0xd6bd8c, r: .135, len: 2.7, hood: 0, head: 1.4 },
    saw: { name: 'saw', pattern: 4, rope: 0x8a6238, r: .115, len: 2.6, hood: 0, head: 1.4 },
  }
  /* Ten of them: who they are, where they take their stand, and how high they rear. The black one leads. */
  const cast: [string, number, number, number, number][] = [
    ['black', -.2, -.5, 1.55, .25], ['cobra', 1.7, -1.3, 1.3, -.5], ['cobra', -2.2, -1.5, 1.25, .7], ['horned', .9, .7, .42, .9], ['saw', -1.5, .5, .38, -.8],
    ['horned', 3.6, -.6, .45, -1.1], ['cobra', 3.5, -3.5, 1.45, .4], ['black', 2.3, -3.7, 1.45, -.3], ['cobra', -3.4, -4, 1.4, .5], ['saw', -4.2, -1.4, .42, 1.2],
  ]
  const pack = cast.map(([name, px, pz, high, turn], k) => {
    const sn = new Snake(g, kinds[name], 26, 78, 12, kinds[name].len / kinds[name].r * 1.55, models[name], all, red, fork)
    trash.push(sn.tube.mesh.geometry, sn.skin)
    return { sn, k, px, pz, high, turn, gone: false, gx: 0, gz: 0, think: 0, grip: 0, fall: 1.05 + (k * 7 % 10) * .1, sx: px * 1.05 + (k % 3 - 1) * .5, sz: -5.4 + (k * 3 % 5) * .95, from: k % 2 ? 1 : -1 }
  })
  type Prey = (typeof pack)[number]
  const GREAT: Kind = { name: 'great', pattern: 5, rope: 0x6b4526, r: .4, len: 11.5, hood: .95, head: 1.22 }
  const great = new Snake(g, GREAT, 56, 210, 26, GREAT.len / GREAT.r * 5.2, models.great, all, red, fork)
  trash.push(great.tube.mesh.geometry, great.skin)

  /* When each thing happens, in seconds. */
  const WAKE = 2.8, POSE = 9, DUEL = 11.5, FALL = 18, CHANGE = 19.6, TOWER = 24.2, PANIC = 26.2, HUNT = 27, EACH = 1.8, LAST = HUNT + EACH * 9, DONE = LAST + 4.6, HOME = DONE + 6.6, WOOD = HOME + 4.4, STAND = WOOD + 1.2, LENGTH = STAND + 4.2
  const STAFF = new Vector3(-2.3, 0, 2.6), WAY = new Vector3(.42, 0, -1).normalize(), LONG = 2.5, STICK = .05
  const lens = new Vector3(-1.2, 3.1, 8.5), look = new Vector3(), mouth = new Vector3(), spot = new Vector3(), heart = new Vector3()
  let lastT = Infinity, prey: Prey | null = null, slot = -1, bulges: number[] = [], eaten = 0, woke = false, went = false
  const heard = new Set<string>()
  const say = (name: string, sound: Parameters<Ground['sound']>[0], power = 1) => { if (!heard.has(name)) { heard.add(name); g.sound(sound, power) } }

  function begin() {
    prey = null; slot = -1; bulges = []; eaten = 0; woke = went = false; heard.clear()
    pack.forEach((m) => { m.gone = false; m.grip = 0; m.think = 0; m.sn.phase = m.k * 1.7; m.sn.alive = 0; m.sn.len = m.sn.kind.len; m.sn.lay(m.sx, m.sz, m.turn * 1.6, .7, (m.k % 2 ? 1 : -1) * .5); m.sn.hold(1, 0, lens, 0, 0, 99) })
    great.alive = 0; great.len = LONG; great.r = STICK; great.lay(STAFF.x + WAY.x * LONG, STAFF.z + WAY.z * LONG, Math.atan2(WAY.x, WAY.z), 0)
  }
  /** The staff, leaning over by this much: 0 stands, 1 lies on the floor. */
  function stick(lean: number) {
    const a = lean * Math.PI / 2, N = great.nodes.length - 1
    great.nodes.forEach((n, i) => { const h = (1 - i / N) * LONG; n.copy(STAFF).addScaledVector(WAY, h * Math.sin(a)); n.y = h * Math.cos(a) + STICK * .9 + FLOOR })
  }

  function crowd(m: Prey, T: number, dt: number) {
    const { sn, k } = m, hooded = sn.kind.hood > 0
    sn.alive = smooth(WAKE + k * .14, WAKE + 2.6 + k * .14, T)
    const cowed = smooth(FALL + 1, CHANGE + 3.4, T), frightened = T > PANIC + (k % 4) * .12
    if (T < WAKE + 2 + k * .1) { sn.hold(dt, 0, lens, 0, 0, 8); return }
    if (frightened) {
      // Away from it, along the walls, and never for long in one line.
      m.think -= dt
      if (m.think <= 0) {
        m.think = .55 + (k * 13 % 7) * .09
        const ax = sn.x - great.tip.x, az = sn.z - great.tip.z, l = Math.hypot(ax, az) || 1, turn = (k % 2 ? 1 : -1) * (.5 + (k % 3) * .3)
        m.gx = clamp(sn.x + (ax * Math.cos(turn) - az * Math.sin(turn)) / l * 3.4, -5, 5); m.gz = clamp(sn.z + (ax * Math.sin(turn) + az * Math.cos(turn)) / l * 3.4, -8, 3.4)
        if (Math.hypot(m.gx - sn.x, m.gz - sn.z) < 1.2) { m.gx = -sn.x * .9; m.gz = -7 + (k * 5 % 9) }
      }
      const held = m === prey ? 1 - smooth(.3, .52, (T - HUNT) / EACH - slot) * .75 : 1, last = k === 0 && slot >= 9
      if (last) {
        // The leader is the last of them. It turns at bay and spreads its hood once more.
        const bay = smooth(LAST + .2, LAST + 1.1, T); sn.crawl(dt, sn.x, sn.z, 0, 0)
        sn.flare += (bay - sn.flare) * near(5, dt); sn.gape += (smooth(LAST + 1.2, LAST + 1.6, T) - sn.gape) * near(9, dt)
        sn.hold(dt, 1.45 * bay, great.tip, -.25 + .5 * Math.max(0, Math.sin((T - LAST - 1.6) * 5)) * bay, Math.sin(T * 2.4) * .12, 6)
        return
      }
      sn.crawl(dt, m.gx, m.gz, (2.5 + (k % 3) * .35) * held, .95, 6)
      sn.flare += (0 - sn.flare) * near(6, dt); sn.gape += (.25 * (k % 2) - sn.gape) * near(4, dt)
      look.set(sn.x + Math.sin(sn.heading) * 3, .25, sn.z + Math.cos(sn.heading) * 3); sn.hold(dt, .16, look, 0, 0, 14)
      return
    }
    const far = sn.crawl(dt, m.px, m.pz, T < FALL ? 1.9 * clamp((T - WAKE - 1.6) / 2) : 0, .8, 4.2)
    const up = smooth(POSE + k * .22, POSE + 1.6 + k * .22, T) * clamp(2.1 - far)
    const partner = k === 6 ? pack[7] : k === 7 ? pack[6] : k === 8 ? pack[2] : null, duel = partner ? smooth(DUEL, DUEL + 1, T) * (1 - smooth(FALL - .9, FALL, T)) : 0
    // They stare at whoever is watching, then at the staff, then at what it becomes.
    look.copy(lens); look.x += Math.sin(T * .4 + k) * 1.5
    if (T > 14.5) look.lerp(spot.copy(STAFF).setY(1.4), smooth(14.5, 15.5, T)); if (T > CHANGE) look.copy(great.tip)
    const beat = T * 1.15 + k * .63, pulse = Math.max(0, Math.sin(beat * 2)) ** 10, charge = smooth(15.6, 16, T) * (1 - smooth(16.4, 17.2, T))
    let high = m.high * up, thrust = (pulse * .55 + charge * .8) * up, gape = up * Math.max(pulse, charge, smooth(POSE + 1 + k * .22, POSE + 1.5 + k * .22, T) * (1 - smooth(POSE + 2.2 + k * .22, POSE + 3 + k * .22, T)))
    let flare = hooded ? up : 0, sway = Math.sin(T * 1.5 + k * 1.1) * .16 * up
    if (duel > .01 && partner && k !== 8) {
      // Two males wrestle upright, winding about each other, each trying to force the other down.
      const a = T * 3.1 + (k === 6 ? 0 : Math.PI), slam = smooth(.62, .8, (T * .31) % 1) * (1 - smooth(.86, 1, (T * .31) % 1)), loser = Math.floor(T * .31) % 2 === (k === 6 ? 0 : 1)
      heart.set((pack[6].px + pack[7].px) / 2, 0, (pack[6].pz + pack[7].pz) / 2)
      spot.set(heart.x + Math.cos(a) * .3, 1.75 + Math.sin(T * 2.1) * .2 - slam * (loser ? 1.35 : .5), heart.z + Math.sin(a) * .3)
      high = mix(high, 1.75, duel); sn.flare += (flare * (1 - duel) - sn.flare) * near(5, dt); sn.gape += (slam * duel - sn.gape) * near(10, dt)
      look.copy(partner.sn.tip); sn.hold(dt, high, look, 0, 0, 7, duel > .4 ? spot : undefined)
      if (slam > .5 && loser && dt > .001 && Math.random() < .5) dust.emit(spot.x, .1, spot.z, 0xe8d4ac, { size: .5, up: .7, out: 1.6 })
      return
    }
    // When the great one stands over them they sink, draw back, and their hoods close.
    high *= 1 - cowed * .62; thrust = thrust * (1 - cowed) - cowed * .5; flare *= 1 - cowed; gape *= 1 - cowed; sway *= 1 - cowed * .5; if (cowed > .3) sway += Math.sin(T * 23 + k * 2) * .018
    sn.flare += (flare - sn.flare) * near(4, dt); sn.gape += (gape - sn.gape) * near(9, dt)
    sn.hold(dt, high, look, thrust, sway, 5 + pulse * 9 + charge * 8)
  }

  function giant(T: number, dt: number) {
    if (T < CHANGE) { stick(smooth(FALL, FALL + .75, T) ** 1.7); if (T > FALL + .74) stick(1 - Math.max(0, Math.sin((T - FALL - .75) * 9)) * .05 * Math.exp(-(T - FALL - .75) * 5)); great.alive = 0; great.r = STICK; great.len = LONG; great.tip.copy(great.nodes[0]); return }
    if (!woke) { woke = true; great.hold(1, 0, look.set(0, .2, -4), 0, 0, 99) }
    const grown = smooth(CHANGE + .2, TOWER - .2, T), small = smooth(HOME + 1.4, WOOD - .4, T), size = grown * (1 - small)
    great.alive = smooth(CHANGE, CHANGE + 2.6, T) * (1 - smooth(HOME + 2.8, WOOD, T))
    great.r = mix(STICK, GREAT.r, size ** .9)
    let wind = .5, fast = 0, gx = great.x, gz = great.z, high = 0, thrust = 0, quick = 3.4, gape = 0, flare = 0, sway = Math.sin(T * 1.1) * .2, reach: Vector3 | undefined, agile = 1.9
    look.set(0, .6, -3)
    if (T < TOWER) {
      // It pours out of the staff, growing as it goes, round in front of them.
      const a = smooth(CHANGE + .6, TOWER, T); gx = mix(1.6, -2.2, a); gz = mix(.2, 1.9, smooth(.45, 1, a)); gx = a < .45 ? 2.6 : gx; gz = a < .45 ? 2.3 : gz
      fast = smooth(CHANGE + .7, CHANGE + 1.8, T) * 2.7 * (1 - smooth(TOWER - .7, TOWER, T)); high = smooth(CHANGE + 1.2, TOWER, T) * 1.2
      look.set(0, .7, -2.2); flare = smooth(TOWER - 1, TOWER, T)
    } else if (T < HUNT) {
      high = 3.3; flare = 1; look.set(0, .5, -2.4); gape = smooth(TOWER + .7, TOWER + 1.1, T) * (1 - smooth(PANIC, HUNT, T)); thrust = smooth(TOWER + .7, TOWER + 1.1, T) * .9; quick = 3
    } else if (T < DONE) {
      const n = Math.min(9, Math.floor((T - HUNT) / EACH)), f = n < 9 ? (T - HUNT) / EACH - n : clamp((T - LAST) / (DONE - LAST)), at = n < 9 ? .5 : .55
      if (n !== slot) {
        slot = n; const left = pack.filter((m) => !m.gone && (m.k !== 0 || n === 9))
        prey = left.sort((a, b) => Math.hypot(a.sn.x - great.x, a.sn.z - great.z) - Math.hypot(b.sn.x - great.x, b.sn.z - great.z))[0] ?? null
        heard.delete('strike')
      }
      if (prey) {
        const t = prey.sn, far = Math.hypot(t.x - great.x, t.z - great.z), time = Math.max(.12, (at - f) * (n < 9 ? EACH : DONE - LAST)); look.copy(t.nodes[2])
        if (f < at) {
          gx = t.x; gz = t.z; fast = clamp((far - .9) / time, n < 9 ? 2 : .6, 8.5); high = n < 9 ? .9 : mix(1.1, 2.9, smooth(.1, .4, f)); agile = 5; wind = .42; quick = 5
          gape = smooth(at - .26, at - .06, f); flare = n < 9 ? .25 : 1; thrust = -smooth(at - .3, at - .12, f) * .5
          if (f > at - .09) { reach = t.nodes[1]; quick = 22; gape = 1 }
        } else {
          // Caught: it lifts the head, and swallows.
          const e = (f - at) / (1 - at); prey.grip = Math.max(prey.grip, smooth(.05, .9, e)); high = 1.5 + (n === 9 ? .9 : 0); look.set(great.x + Math.sin(great.heading) * 4, 2.2, great.z + Math.cos(great.heading) * 4); gape = 1 - smooth(.72, .98, e); quick = 6; fast = 1; gx = great.x * .4 + Math.sin(great.heading); gz = -2; wind = .4
          say('strike', 'strike')
          if (e > .96 && !prey.gone) { prey.gone = true; eaten++; bulges.push(3) }
        }
      }
    } else if (T < HOME) {
      // Nothing is left. It looks over the empty court, and then at us.
      if (!went) { went = true; pack.forEach((m) => { m.gone = true }); prey = null }
      const a = T - DONE, round = a < 1.3; gx = round ? 2.4 : -.3; gz = round ? -5.6 : .6; fast = 4.2 * (1 - smooth(3, 3.9, a)); agile = 3.2; high = mix(1.1, 2.9, smooth(2, 3.6, a)); look.copy(lens); if (a < 2) look.set(great.x + Math.sin(great.heading) * 4, 1, great.z + Math.cos(great.heading) * 4)
      flare = smooth(2.8, 3.8, a) * (1 - smooth(6, 6.6, a)); gape = smooth(4.1, 4.4, a) * (1 - smooth(5.3, 5.9, a)); thrust = gape * 1.5
    } else {
      // Back over its own place, smaller and smaller, until it lies there as it was thrown.
      const a = smooth(HOME, HOME + 2.6, T); gx = STAFF.x + WAY.x * LONG * a; gz = STAFF.z + WAY.z * LONG * a; if (a < .3) { gx = STAFF.x - .4; gz = STAFF.z + .2 }
      fast = 3.2 * (1 - smooth(HOME + 2.2, HOME + 3, T)); wind = .4 * (1 - small); agile = 5; look.copy(great.tip).addScaledVector(WAY, 3).setY(.1)
    }
    great.crawl(dt, gx, gz, fast, wind * clamp(great.r / .2, .3, 1), agile)
    great.len = T < HOME ? mix(great.len, mix(LONG, GREAT.len, grown), near(6, dt)) : mix(GREAT.len, LONG, small)
    great.flare += (flare - great.flare) * near(3.4, dt); great.gape += (gape - great.gape) * near(13, dt)
    great.hold(dt, high * clamp(great.r / .3), look, thrust, sway * clamp(great.r / .3), quick, reach); great.settle()
    const laid = smooth(HOME + 2, WOOD - .2, T)
    if (laid > 0) { const N = great.nodes.length - 1; great.nodes.forEach((n, i) => { spot.copy(STAFF).addScaledVector(WAY, (1 - i / N) * LONG); spot.y = great.r * .9 + FLOOR; n.lerp(spot, laid) }) }
    if (T > STAND) stick(1 - smooth(STAND, STAND + 1.9, T))
  }

  function update(T: number, dt: number) {
    if (T < lastT - .5) begin()
    lastT = T
    g.sun(smooth(FALL - 1.5, FALL, T) * (1 - smooth(DONE, HOME, T)) * .45)
    giant(T, dt)
    mouth.copy(great.nodes[0]).addScaledVector(great.gaze, great.r * 2.6)
    for (const m of pack) {
      m.sn.show(!m.gone); if (m.gone) continue
      if (m.grip <= 0) crowd(m, T, dt)
      m.sn.settle()
      const fly = smooth(m.fall - .9, m.fall, T)
      if (fly < 1) {
        // Thrown in from both sides, turning over in the air.
        m.sn.nodes.forEach((n, i) => { const e = clamp(fly * 1.25 - i / 25 * .25), up = (1 - e) * 2.6 + Math.sin(e * Math.PI) * 1.6; n.x = mix(m.from * 8.5, n.x, e); n.z = mix(-7.5, n.z, e); n.y += up + Math.sin(i * .5 + T * 9) * .18 * (1 - e) })
      } else if (!heard.has('land' + m.k)) { heard.add('land' + m.k); if (dt > .001) for (let i = 0; i < 9; i++) dust.emit(m.sn.nodes[i * 2].x, .1, m.sn.nodes[i * 2].z, 0xe8d4ac, { size: .6, up: .5, out: 1.1 }) }
      if (m.grip > 0) {
        // Drawn in head first, the tail still whipping.
        m.sn.nodes.forEach((n, i) => {
          const v = i / 25, into = 1 - smooth(0, 1, (v - m.grip) / .55), whip = Math.sin(T * 17 - i * .55) * .3 * v * (1 - m.grip * .6)
          n.x += Math.cos(T * 3 + m.k) * whip; n.z += Math.sin(T * 3 + m.k) * whip; n.y += Math.abs(whip) * .9
          n.lerp(mouth, Math.max(into, m.grip * .5)); if (v < m.grip) n.copy(mouth)
        })
        m.sn.gaze.copy(great.gaze).negate(); m.sn.gape = .6
      }
      m.sn.draw(T, undefined, m.grip > 0 ? 1 - m.grip * .25 : 1); if (m.grip > .12) m.sn.head.visible = false
      if (T > PANIC && dt > .001 && m.sn.speed > 1.2 && Math.random() < .25) dust.emit(m.sn.x, .06, m.sn.z, 0xe8d4ac, { size: .45, up: .3, out: .6, life: 1.4 })
    }
    bulges = bulges.map((b) => b + dt * 9).filter((b) => b < 50)
    great.draw(T, bulges.length ? (i) => bulges.reduce((v, b) => v + .34 * Math.exp(-(((i - b) / 2.4) ** 2)), 0) : undefined)

    if (dt > .001) {
      if (T > FALL + .7 && T < FALL + .85) for (let i = 0; i < 5; i++) { const n = great.nodes[Math.floor(Math.random() * 55)]; dust.emit(n.x, .1, n.z, 0xf0dcb2, { size: .8, up: .8, out: 2 }) }
      if (T > CHANGE && T < CHANGE + 3 && Math.random() < .8) { const n = great.nodes[Math.floor(Math.random() * 40)]; dust.emit(n.x, n.y + .1, n.z, 0xffd58a, { size: .16, up: 1.5, out: .9, life: 1.3, pull: 1.5, hot: 2.2 }) }
      if (great.r > .25 && great.speed > 1 && Math.random() < .55) { const n = great.nodes[6 + Math.floor(Math.random() * 40)]; dust.emit(n.x, .08, n.z, 0xe8d4ac, { size: .8, up: .35, out: .8, life: 1.8 }) }
    }
    if (T > POSE + .6) say('hiss1', 'hiss', .5); if (T > 12.4) say('hiss2', 'hiss', .7); if (T > 15.7) say('hiss3', 'hiss', .9)
    if (T > FALL + .72) say('fall', 'knock'); if (T > CHANGE + .4) say('grow', 'rumble', .7); if (T > TOWER + .7) say('roar', 'hiss', 1.6)
    if (T > LAST + 1.3) say('bay', 'hiss', .7); if (T > DONE + 4.1) say('stare', 'hiss', 1.4); if (T > WOOD) say('wood', 'knock', .6)
    if (T > FALL + .74 && T < FALL + 1) g.lens({ dust: .5 }); if (T > TOWER + .8 && T < PANIC) { g.shake(.5); g.lens({ dust: .35 }) }
    film(T)
  }
  /** Where the camera goes: low among them, up at the great one, then along with the hunt. */
  function film(T: number) {
    const lead = pack[0].sn
    if (T < 4.5) g.look(0, .9, -3.2, mix(.95, .7, T / 4.5), mix(-.2, .05, T / 4.5), -.02)
    else if (T < POSE) g.look(0, .5, -2.4, .5, mix(.35, .1, (T - 4.5) / 4.5), -.15)
    else if (T < DUEL + .5) g.look(mix(-2.4, 2, (T - POSE) / 3), 1, -.9, .36, mix(.4, -.25, (T - POSE) / 3), -.2)
    else if (T < 15.4) g.look(2.6, 1.3, -3, .42, mix(-.35, .1, (T - 12) / 3.4), -.19)
    else if (T < FALL) g.look(-.6, 1.1, 0, .5, -.3, -.16)
    else if (T < CHANGE + .8) g.look(-1.7, .35, 1.3, .36, mix(-.25, .1, (T - FALL) / 2.4), -.12, 2.6)
    else if (T < TOWER) g.look(great.tip.x * .7, .7 + great.r, great.tip.z * .7, mix(.4, .62, smooth(CHANGE + 1, TOWER, T)), mix(.2, .6, smooth(CHANGE, TOWER, T)), -.14, 2)
    else if (T < PANIC) g.look(mix(great.tip.x, 0, .35), 1.9, -.3, .64, .55, -.18, 2)
    else if (T < DONE) { const t = prey?.sn ?? lead, f = T > LAST ? .46 : .55; g.look((great.tip.x + t.x) * .5, .95, (great.tip.z + t.z) * .5 - .2, f, Math.sin((T - HUNT) * .28) * .6, mix(-.1, -.04, Math.sin(T * .7) * .5 + .5), 2.4) }
    else if (T < HOME) g.look(great.tip.x * .8, mix(1.2, 2.1, smooth(DONE + 2, DONE + 4, T)), great.tip.z * .6, .5, 0, -.16, 2)
    else if (T < WOOD) g.look(-1.6, .6, 1, .5, -.1, -.03, 1.7)
    else g.look(-1.5, 1.3, .5, mix(.5, .9, smooth(WOOD, LENGTH, T)), mix(-.1, .1, smooth(WOOD, LENGTH, T)), 0)
  }
  return {
    length: LENGTH, still: TOWER + 1.4, facing: true, update,
    grain: (on) => [great, ...pack.map((m) => m.sn)].forEach(({ skin }) => { if (on) skin.defines!.FINE = ''; else delete skin.defines!.FINE; skin.needsUpdate = true }),
    dispose: () => trash.forEach((x) => x.dispose()),
  }
}
