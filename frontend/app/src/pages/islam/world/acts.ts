/**
 * What happens in a place, once you are standing in it.
 *
 * Every place has a story clock. Pieces built in Blender carry their cue in
 * their name ("@topple:11:2:84:200#3" falls at second 11, for 2 seconds), and
 * the scenes that need more than a cue are written out below (the serpents have
 * their own file): the parting of the sea, the star and the moon and the sun, the ants.
 *
 * No prophet, angel or person is ever drawn. A ray of light stands for them.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Plane, Points, Quaternion, ShaderMaterial, Vector3, type MeshStandardMaterialParameters,
} from 'three'
import { MARCH, swellAt, type Make } from './look'
import type { Levels } from './lens'
import type { Sound } from './engine'
import type { Place } from './places'
import { serpents } from './snakes'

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
  make(o?: Make, look?: MeshStandardMaterialParameters, own?: Record<string, { value: unknown }>): MeshStandardMaterial
  ray: Group
  /** Say how far an animal has walked; its feet follow. */
  walk(mesh: Mesh, metres: number, size?: number, trunk?: number, kneel?: number, empty?: number): void
  groundAt(x: number, z: number): number
  flash(): void
  sound(name: Sound, power: number): void
  /** Water strikes the glass of the camera. */
  splash(power: number): void
  /** Dust, heat or wet on the glass, which clears by itself. */
  lens(levels: Partial<Levels>): void
  shake(power: number): void
  /** Be silent while a story is wound forward. */
  hush(on: boolean): void
  /** Take some of the light away, 0 to 1. */
  sun(dim: number): void
  /** Move what the visitor looks at, unless they are looking around themselves. */
  look(x: number, y: number, z: number, zoom: number, yaw?: number, pitch?: number, pace?: number): void
}
interface SkyCue { name: string; sunAt?: [number, number, number]; disc?: number; /** How much of the weather is in the air, 0 to 1. */ air?: number }
export interface Scene {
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
  let next = 0, live = 0, hushed = false
  return {
    points,
    /** While a story is being wound forward, nothing is thrown up. */
    hush(on: boolean) { hushed = on },
    emit(x: number, y: number, z: number, hex: number, o: { up?: number; out?: number; size?: number; life?: number; pull?: number; hot?: number } = {}) {
      if (hushed) return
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
export type Puffs = ReturnType<typeof puffs>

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

/* ------------------------------------------------------------------ the Year of the Elephant */
function elephants(g: Ground, dust: Puffs, find: (name: string) => Mesh): Scene {
  const all = new Group(), up = new Vector3(0, 1, 0), v = new Vector3(), w = new Vector3(), matrix = new Matrix4(), size = new Vector3(1, 1, 1)
  g.stage.add(all)
  const models = ['herd-lead', 'herd-a', 'herd-b'].map(find); models.forEach((m) => { m.visible = false })
  // Where each of them halts. The first is the great one that would not go on.
  const posts: [number, number, number, number][] = [[3.4, 1, 0, 1.2], [-2.6, 5.6, 1, 1.02], [-3.2, -3, 2, 1.04], [-9.4, 1.8, 1, .98], [-10.6, 8.6, 2, .94], [-11, -6.4, 1, 1], [-17, 4.8, 2, .95], [-18, -2, 1, .95]]
  const WALK = 34, HALT = 17, STRIKE = 31, END = 72
  const herd = posts.map(([x, z, k, s], i) => {
    const mesh = new Mesh(models[k].geometry, g.elephant)
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; all.add(mesh)
    return { mesh, x, z: -z, s, late: i * .25, fall: i === 0 ? Infinity : STRIKE + 3.5 + ((i * 5) % 7) * 1.5, side: i % 2 ? 1 : -1, hit: false, cry: 0, gone: 0 }
  })

  /* The army on foot, in files between the elephants. */
  const MEN = 120, man = find('herd-man'), pace = { uStep: { value: 0 } }, coat = g.make({ move: MARCH }, {}, pace), men = new InstancedMesh(man.geometry, coat, MEN), tint = new Color()
  man.visible = false; men.frustumCulled = false; men.castShadow = men.receiveShadow = true; all.add(men)
  const ranks = Array.from({ length: MEN }, (_, i) => {
    const file = i % 10, row = Math.floor(i / 10), side = file < 5 ? 1 : -1, z = side * (10.6 + (file % 5) * 1.25 + (row % 3) * .2), x = 1 - row * 2.1 + (Math.sin(i * 12.9) * .25)
    tint.setHSL([.0, .58, .1, .04][(row >> 2) % 4], .4, .62 + Math.sin(i * 7.7) * .1); men.setColorAt(i, tint)
    return { x, z, s: .96 + Math.sin(i * 3.3) * .05, fall: STRIKE + 1 + Math.abs(Math.sin(i * 41.3)) * 15, turn: Math.sin(i * 91.7) * 1.2, down: false }
  })

  /* Birds in flocks, one wheel after another over the army. */
  const BIRDS = 260, birdModel = find('herd-bird'), wing = g.make({ move: 'float beat = uTime * 11. + instanceMatrix[3].x * 2.1 + instanceMatrix[3].z * 1.3, out_ = abs(position.z) * 100.; transformed.y += (sin(beat) * .55 * out_ + sin(beat - .9) * .35 * max(out_ - .45, 0.)) * .01;' }, { side: DoubleSide })
  const birds = new InstancedMesh(birdModel.geometry, wing, BIRDS)
  birdModel.visible = false; birds.frustumCulled = false; birds.castShadow = true; all.add(birds)
  const COME = HALT + 4
  const seeds = Array.from({ length: BIRDS }, (_, i) => ({ a: Math.random() * 6.283, r: 5 + Math.random() * 14, y: 8 + Math.random() * 7, late: Math.random() * 5 + (i % 5) * .9, pace: .5 + Math.random() * .25, now: new Vector3() }))
  const birdAt = (b: (typeof seeds)[number], T: number, out: Vector3) => {
    const come = clamp((T - COME - b.late) / 7), go = clamp((T - STRIKE - 18 - b.late * .6) / 9), a = b.a + T * b.pace
    out.set(-8 + Math.cos(a) * b.r * 1.35, b.y + Math.sin(a * 2.3) * 1.4, -1.5 + Math.sin(a) * b.r)
    const e = 1 - (1 - come) ** 3
    out.x = mix(-78 - b.r * 2, out.x, e); out.y = mix(34 + b.y, out.y, e); out.z = mix(-46 + b.r * 3, out.z, e)
    if (go > 0) { const o = go * go; out.x += o * 90; out.y += o * 34; out.z -= o * 60 }
    return out
  }

  /* Stones of baked clay. Each leaves a streak of light as long as its speed. */
  const STONES = 170, stoneModel = find('herd-stone'), ember = new MeshBasicMaterial({ color: new Color(3.2, 1.05, .3) })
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
    const e = herd[1 + i % (herd.length - 1)], m = ranks[(i * 7) % MEN], at = i % 2 ? e : m
    return { at: STRIKE + i / STONES * 17 + Math.random() * .5, x: at.x + (Math.random() - .5) * 3, z: at.z + (Math.random() - .5) * 3, dx: (Math.random() - .5) * 5 - 3, dz: (Math.random() - .5) * 5, landed: false }
  })

  /* What is left of them: eaten straw, blown about on the plain. */
  const STRAW = 900, straw = new InstancedMesh(new PlaneStraw(), new MeshStandardMaterial({ color: 0xcfae6e, roughness: .9, side: DoubleSide }), STRAW)
  straw.frustumCulled = false; straw.receiveShadow = true; all.add(straw)
  for (let i = 0; i < STRAW; i++) {
    const on = i % 3 ? ranks[i % MEN] : herd[1 + i % (herd.length - 1)], x = on.x + (Math.random() - .5) * 4.5, z = on.z + (Math.random() - .5) * 3.5
    turnBy.setFromAxisAngle(axis.set(Math.random() - .5, 1.6, Math.random() - .5).normalize(), Math.random() * 6.28)
    straw.setMatrixAt(i, matrix.compose(v.set(x, g.groundAt(x, z) + .03 + Math.random() * .1, z), turnBy, size.set(.5 + Math.random() * .8, 1, 1)))
  }

  let lastT = Infinity
  const heard = new Set<string>(), say = (key: string, name: Sound, power: number) => { if (!heard.has(key)) { heard.add(key); g.sound(name, power) } }
  return {
    length: END, still: STRIKE + 8,
    update(T, dt) {
      if (T < lastT - .5) { herd.forEach((e) => { e.hit = false; e.cry = 0 }); ranks.forEach((m) => { m.down = false }); shots.forEach((s) => { s.landed = s.at < T - 1 }); heard.clear() }
      lastT = T
      // The ground answers their feet before they are close.
      const gaitAt = (late: number) => { const u = clamp((T + 2 - late) / (HALT + 2 - late)); return u < .8 ? u * 1.1111 : .8889 + (1 - (1 - (u - .8) / .2) ** 2) * .1111 }
      herd.forEach((e, i) => {
        const far = gaitAt(e.late), x = e.x - WALK * (1 - far), { mesh } = e, walking = far < 1
        const f = clamp((T - e.fall) / 1.6), y = g.groundAt(x, e.z), sink = smooth(8, 18, T - e.fall)
        // They call out as they come, when they halt, and when the stones begin.
        const call = (at: number, long: number) => smooth(at, at + .7, T) * (1 - smooth(at + long, at + long + .9, T))
        let trunk = Math.max(call(3 + i * 2.3, 1.5), i === 0 ? Math.max(call(HALT - .6, 2.6), call(STRIKE + 1, 3)) : call(STRIKE - 1 + (i % 4) * .7, 30)); if (f > 0) trunk *= 1 - f * .6
        const kneel = i === 0 ? smooth(HALT + 3, HALT + 5.2, T) * (1 - smooth(62, 66, T)) * .46 : 0
        g.walk(mesh, WALK * far + (T > STRIKE && f === 0 && i ? Math.sin((T - STRIKE) * 2.3 + i) * .35 : 0), e.s, trunk, .06 + kneel, i === 0 ? smooth(STRIKE + 5, STRIKE + 5.4, T) : 0)
        const step = WALK * far / e.s * 2.7, sway = walking ? 1 : 0
        mesh.position.set(x, y + Math.sin(step * 2) * .025 * sway - f * .2 - sink * 1.7, e.z)
        mesh.rotation.set(e.side * 1.45 * f ** 2.4 + Math.sin(step) * .03 * sway + (T > STRIKE && f === 0 && i ? Math.sin(T * 6 + i) * .02 : 0), i && T > STRIKE ? Math.sin(i * 2.1) * .5 * smooth(STRIKE, STRIKE + 2.5, T) : 0, Math.sin(step * 2 + 1) * .012 * sway - kneel * .16)
        mesh.visible = sink < 1
        const beat = Math.floor(step / 1.5708)
        if (walking && beat !== e.cry && dt) {
          e.cry = beat
          for (let n = 0; n < 7; n++) dust.emit(x + (Math.random() < .5 ? 1 : -1.1) * e.s + (Math.random() - .5) * .6, y + .08, e.z + (Math.random() < .5 ? .55 : -.55), 0xe0c090, { up: .7, out: 1.2, size: 1.1, life: 1.9 })
          if (i < 3) { g.sound('stamp', i ? .35 : .7); if (i === 0 && T < 13) g.shake(.26) }
        }
        if (f > .8 && !e.hit) { e.hit = true; g.sound('stamp', 1.3); g.shake(.5); g.lens({ dust: .6 }); for (let n = 0; n < 30; n++) dust.emit(x + (Math.random() - .5) * 5, y + .2, e.z + e.side * (1 + Math.random() * 2), 0xd8b684, { up: 1.9, out: 3.6, size: 1.9, life: 3 }) }
      })
      for (const [i, at] of [[0, 3.1], [1, 5.4], [2, 7.7], [3, 10], [4, HALT - .5], [5, STRIKE - .2], [6, STRIKE + 1.1], [7, STRIKE + 4], [8, STRIKE + 7]]) if (T > at && T < at + 1) say('cry' + i, 'trumpet', .9)
      if (T > COME) say('wings', 'rumble', .8); if (T < 14) g.lens({ dust: .34 })

      pace.uStep.value = WALK * gaitAt(.5) * .5
      const marched = WALK * (1 - gaitAt(.5))
      ranks.forEach((m, i) => {
        const f = clamp((T - m.fall) / .7), rot = smooth(5, 13, T - m.fall), x = m.x - marched, y = g.groundAt(x, m.z)
        turnBy.setFromAxisAngle(up, f > 0 ? m.turn : 0); if (f > 0) turnBy.multiply(roll.setFromAxisAngle(axis.set(0, 0, 1), -1.5 * f * f))
        men.setMatrixAt(i, matrix.compose(v.set(x, y + .08 * f, m.z), turnBy, size.set(100 * m.s, 100 * m.s * Math.max(.03, 1 - rot), 100 * m.s)))
        if (f > .9 && !m.down) { m.down = true; if (dt) for (let n = 0; n < 4; n++) dust.emit(x + .6, y + .1, m.z, 0xdcbd8c, { up: .8, out: 1.1, size: .8, life: 1.6 }) }
      })
      men.instanceMatrix.needsUpdate = true; men.visible = T < STRIKE + 30
      if (T < HALT && dt && Math.random() < .7) { const m = ranks[Math.floor(Math.random() * MEN)]; dust.emit(m.x - marched, .15, m.z, 0xe2c597, { up: .6, out: .7, size: 1.3, life: 2.4 }) }

      const flock = T > COME - 1 && T < STRIKE + 34
      if (flock) {
        for (let i = 0; i < BIRDS; i++) {
          const b = seeds[i]; birdAt(b, T, b.now); birdAt(b, T + .08, w)
          v.subVectors(w, b.now); const flat = Math.hypot(v.x, v.z)
          turnBy.setFromAxisAngle(up, Math.atan2(-v.z, v.x)); axis.set(0, 0, 1); roll.setFromAxisAngle(axis, Math.atan2(v.y, flat)); turnBy.multiply(roll)
          birds.setMatrixAt(i, matrix.compose(b.now, turnBy, size.setScalar(78)))
        }
        birds.instanceMatrix.needsUpdate = true
      }
      birds.visible = flock
      const raining = T > STRIKE - 1 && T < STRIKE + 20
      stones.visible = streaks.visible = raining
      if (raining) {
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
              if (i % 3 === 0) { g.sound('strike', .35); g.shake(.18) }
              for (let n = 0; n < 5; n++) dust.emit(s.x, y + .1, s.z, 0xffa04a, { up: 4.2, out: 3.2, size: .15, life: .8, pull: 9, hot: 4 })
              for (let n = 0; n < 4; n++) dust.emit(s.x, y + .2, s.z, 0xc39c6c, { up: 1.5, out: 1.5, size: 1.1, life: 1.9 })
            }
          }
        })
        stones.instanceMatrix.needsUpdate = streaks.instanceMatrix.needsUpdate = true
      }
      straw.visible = T > STRIKE + 5; straw.scale.y = Math.max(.01, smooth(STRIKE + 5, STRIKE + 17, T))
      if (T > STRIKE + 18 && dt && Math.random() < .35) dust.emit(-7 + (Math.random() - .5) * 22, .4, (Math.random() - .5) * 14, 0xdcc08a, { up: .5, out: 1.1, size: .8, life: 3 })
      // Shots: among the marching feet, up along the great one, over the host, to the sky, out to the whole field, and home to the House.
      const lead = herd[0].mesh.position, e = (a: number, b: number) => smooth(a, b, T)
      if (T < 6) g.look(lead.x + 1.5, 1.5, lead.z + .8, mix(.3, .4, e(0, 6)), mix(1.2, .9, e(0, 6)), -.13, 1.4)
      else if (T < 12) g.look(lead.x, mix(1.8, 3.1, e(6, 11)), lead.z, mix(.4, .55, e(6, 12)), mix(.9, .15, e(6, 12)), mix(-.13, -.06, e(6, 12)))
      else if (T < HALT - 1) g.look(mix(lead.x, -7, e(12, 16)), 2.4, -.5, mix(.55, 1.15, e(12, 16)), mix(.15, -.35, e(12, 16)), mix(-.06, .14, e(12, 16)))
      else if (T < COME + .5) g.look(4.6, mix(2.6, 1.9, e(HALT + 2, HALT + 4)), -1, .42, mix(.75, .35, e(HALT, COME)), -.1, 1.3)
      else if (T < STRIKE) g.look(mix(4, -8, e(COME, COME + 3)), mix(3, 8, e(COME, COME + 4)), -2, mix(.5, .92, e(COME, COME + 4)), mix(.3, -.1, e(COME, STRIKE)), -.2, 1.1)
      else if (T < STRIKE + 19) g.look(-7, 2.4, -.5, mix(.8, .6, e(STRIKE, STRIKE + 16)), mix(-.1, .55, e(STRIKE, STRIKE + 19)), -.09, 1.2)
      else g.look(mix(-4, 15, e(STRIKE + 19, STRIKE + 30)), mix(2.2, 3.8, e(STRIKE + 19, STRIKE + 30)), mix(-1, -6, e(STRIKE + 19, STRIKE + 30)), mix(.8, .72, e(STRIKE + 19, STRIKE + 32)), mix(.5, -.2, e(STRIKE + 19, STRIKE + 32)), -.04, 1)
    },
    sky(T) {
      if (T < COME) return { name: 'day', air: .7 }
      if (T < STRIKE + 20) return { name: 'storm', sunAt: [-.55, .5, .2], air: .3 }
      return { name: 'dawn', air: .8 }
    },
    grain: (on) => { grained(wing, on); grained(coat, on) },
    dispose() { men.dispose(); coat.dispose(); birds.dispose(); stones.dispose(); streaks.dispose(); straw.dispose(); straw.geometry.dispose(); (straw.material as Material).dispose(); streakShape.dispose(); streakLook.dispose(); ember.dispose(); wing.dispose() },
  }
}
/** One blade of straw, lying down. */
class PlaneStraw extends BufferGeometry {
  constructor() {
    super()
    this.setAttribute('position', new BufferAttribute(new Float32Array([-.5, 0, -.012, .5, .03, -.008, .5, .03, .008, -.5, 0, .012]), 3)); this.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); this.setIndex([0, 2, 1, 0, 3, 2])
  }
}

/* ------------------------------------------------------------------ Nuh: the flood */
function flood(g: Ground, dust: Puffs): Scene {
  const swell = g.uniforms.uSwell, SLAPS = [13.5, 24, 33.5, 41], CALM = 46, END = 68
  let lastT = Infinity
  const done = new Set<number>()
  return {
    length: END, still: 20,
    update(T, dt) {
      if (T < lastT - .5) done.clear()
      lastT = T
      const t = g.uniforms.uTime.value
      // It builds, it breaks over everything, and then the earth is told to swallow its water.
      swell.value = mix(1.3, 3.1, smooth(0, 18, T)) * (1 - smooth(CALM, CALM + 13, T)) + .32 * smooth(CALM, CALM + 13, T)
      SLAPS.forEach((at, k) => {
        if (T > at - 1.5 && !done.has(k + 10)) { done.add(k + 10); g.sound('wave', 1.1) }
        if (T > at && !done.has(k)) { done.add(k); if (T < at + .4) { g.splash(1.1); g.shake(.6) } }
        if (dt && T > at - .2 && T < at + .7) for (let i = 0; i < 16; i++) { const x = (k % 2 ? 1 : -1) * (6 + Math.random() * 6), z = 3 + Math.random() * 4; dust.emit(x, swellAt(x, z, t, swell.value) + .4, z, Math.random() < .5 ? 0xffffff : 0xcfe4ea, { up: 9 + Math.random() * 5, out: 3.5, size: Math.random() < .35 ? .14 : 1 + Math.random() * 1.6, life: 2, pull: 8 }) }
      })
      // The wind tears the tops off the waves.
      if (dt && swell.value > 1) for (let i = 0; i < 9; i++) {
        const x = (Math.random() - .5) * 52, z = (Math.random() - .6) * 46, y = swellAt(x, z, t, swell.value)
        if (y > swell.value * .95) for (let n = 0; n < 3; n++) dust.emit(x + n * .5, y + .25, z, 0xe6f2f4, { up: 1.1, out: 2.6, size: .9 + Math.random() * 1.1, life: 1.1, pull: 2.4 })
      }
      const e = (p: number, q: number) => smooth(p, q, T)
      if (T < 10) g.look(0, 3.6, 0, mix(1.05, .82, e(0, 10)), mix(.1, .45, e(0, 10)), -.06, 1)
      else if (T < 20) g.look(5, 2.6, 2, .5, mix(.45, .95, e(10, 20)), -.12, 1)
      else if (T < 29) g.look(-3, 4.4, 0, mix(.5, .78, e(20, 27)), mix(.95, .2, e(20, 29)), -.1, 1)
      else if (T < 40) g.look(-6, 3, 2, .46, mix(.2, -.55, e(29, 40)), -.1, 1)
      else if (T < CALM + 3) g.look(0, 4, 0, .8, mix(-.55, -.1, e(40, 48)), -.05, 1)
      else g.look(0, 4.6, 0, mix(.8, 1.15, e(CALM + 3, END)), mix(-.1, .3, e(CALM + 3, END)), mix(-.05, .02, e(CALM + 3, END)), .9)
    },
    sky(T) {
      if (T < CALM + 4) return { name: 'storm', air: 1 - .6 * smooth(CALM - 2, CALM + 4, T) }
      return { name: 'dawn', air: 0, sunAt: [-.5, .16 + .2 * smooth(CALM + 4, END, T), -.9] }
    },
  }
}

/* ------------------------------------------------------------------ Sulayman: the palace in the water */
function palace(g: Ground, dust: Puffs): Scene {
  /* Every jet is a stream of drops thrown up once and brought down by their own weight. */
  const G = 9.8, from: number[] = [], throw_: number[] = [], seed: number[] = []
  const jet = (x: number, y: number, z: number, high: number, dx: number, dz: number, n: number, group: number, loose: number, size: number) => {
    const vy = Math.sqrt(2 * G * high), T = 2 * vy / G
    for (let i = 0; i < n; i++) { const w = Math.random() * 6.28, r = Math.random() * loose; from.push(x, y, z); throw_.push(dx / T + Math.cos(w) * r, vy * (1 - Math.random() * loose * .05), dz / T + Math.sin(w) * r); seed.push(Math.random(), group, size * (.6 + Math.random() * .8)) }
  }
  for (const x of [-4.6, 4.6]) for (const z of [5.5, -2.4]) { jet(x, .6, z, 3.6, 0, 0, 620, 0, .34, .042); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; jet(x, .55, z, 1.5, Math.cos(a) * .95, Math.sin(a) * .95, 66, 0, .05, .036) } }
  for (let k = 0; k < 6; k++) for (const q of [-1, 1]) jet(q * 7.7, .35, 10.4 - k * 3.05, 4.3, -q * 6.1, 0, 420, 1, .07, .042)
  for (const [x, z, h] of [[-15, 1, 13], [15, 1, 13], [-27, -14, 21], [27, -14, 21]]) jet(x, .1, z, h, 0, 0, 1000, 2, 1, .17)
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(from), 3)); shape.setAttribute('way', new BufferAttribute(new Float32Array(throw_), 3)); shape.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 3))
  const power = { value: new Vector3() }
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: g.uniforms.uTime, uScale: g.uniforms.uScale, uPower: power, uMid: (g.uniforms as unknown as Record<string, { value: unknown }>).uMid, uSunTint: (g.uniforms as unknown as Record<string, { value: unknown }>).uSunTint, uWind: g.uniforms.uWind },
    vertexShader: `attribute vec3 way, seed; uniform float uTime, uScale, uWind; uniform vec3 uPower; varying float a;
      void main(){ float k = seed.y < .5 ? uPower.x : seed.y < 1.5 ? uPower.y : uPower.z, s = sqrt(max(k, .0001)), T = 2. * way.y * s / 9.8, e = fract(uTime / max(2. * way.y / 9.8, .1) + seed.x), t = e * T;
        vec3 p = position + vec3(way.x, 0., way.z) * t * (seed.y > .5 && seed.y < 1.5 ? 1. / s * s : 1.) + vec3(.12 * uWind * t * t, way.y * s * t - 4.9 * t * t, 0.); p.y = max(p.y, .03);
        a = smoothstep(.02, .1, k) * (.5 + .5 * smoothstep(.0, .4, e)) * (1. - smoothstep(.94, 1., e)); vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uScale * seed.z * (1. + e * .8) * 900. / max(-m.z, 1.), 1., 16.); }`,
    fragmentShader: 'varying float a; uniform vec3 uMid, uSunTint; void main(){ float d = length(gl_PointCoord - .5); float k = smoothstep(.5, .1, d) * a * .62; if (k < .01) discard; gl_FragColor = vec4((uMid * .55 + uSunTint * .55 + .22) * (1. + smoothstep(.2, .0, length(gl_PointCoord - vec2(.38, .34))) * .8), k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }',
  })
  const jets = new Points(shape, look); jets.frustumCulled = false; g.stage.add(jets)
  const LENGTH = 66
  let lastT = Infinity
  const heard = new Set<string>()
  return {
    length: LENGTH, still: 27, facing: true,
    update(T, dt) {
      if (T < lastT - .5) heard.clear()
      lastT = T
      const e = (p: number, q: number) => smooth(p, q, T)
      // The small ones wake first, then the arches over the walk, then the great ones in the lagoon, and they dance.
      power.value.set(e(3, 5.5) * (.8 + .2 * Math.sin(T * 1.7)), e(8.5, 11) * (1 - e(47, 50)) * (.92 + .08 * Math.sin(T * 1.3)), e(15, 20) * (.72 + .28 * Math.sin(T * .8)))
      if (T > 9.6 && !heard.has('a')) { heard.add('a'); g.splash(.7) }
      if (T > 15 && !heard.has('b')) { heard.add('b'); g.sound('wave', .6) }
      if (dt && Math.random() < .6) { const k = Math.floor(Math.random() * 4), x = k & 1 ? 4.6 : -4.6, z = k & 2 ? 5.5 : -2.4; dust.emit(x + (Math.random() - .5) * 1.8, .05, z + (Math.random() - .5) * 1.8, 0xf2fbfb, { up: 1.2, out: .5, size: .1, life: .5, pull: 7 }) }
      if (dt && power.value.z > .2) for (let n = 0; n < 2; n++) { const x = (Math.random() < .5 ? -1 : 1) * (Math.random() < .5 ? 15 : 27); dust.emit(x + (Math.random() - .5) * 3, .4, Math.abs(x) > 20 ? -14 : 1, 0xeaf6f6, { up: 1.2, out: 1.6, size: 2, life: 1.8 }) }
      for (let n = 0; dt && n < 2; n++) { const a = [-.62, -.33, .33, .62][Math.floor(Math.random() * 4)]; dust.emit(Math.sin(a) * 31.6, .4, -46 + Math.cos(a) * 31.6, 0xeef8f8, { up: 1, out: 1.4, size: 2.2, life: 2 }) }
      // Low over the water, under the arches, up the stairs of water, over the whole of it by night, and down to what swims below the glass.
      if (T < 8) g.look(mix(-1.2, 0, e(0, 8)), 1.5, mix(9, 3, T / 8), .42, mix(.3, 0, e(0, 8)), .13, 1.1)
      else if (T < 17) g.look(0, mix(1.7, 4.5, e(10, 17)), mix(3, -9, e(8, 17)), mix(.42, .6, e(8, 17)), mix(0, -.14, e(8, 17)), mix(.13, .1, e(8, 17)), 1)
      else if (T < 45) g.look(0, mix(4.5, 15, e(17, 27)), mix(-9, -38, e(17, 27)), mix(.6, 4.3, e(17, 31)), mix(-.14, .22, e(20, 45)), mix(.1, .03, e(17, 25)), .9)
      else if (T < 60) g.look(0, mix(15, .1, e(45, 50)), mix(-38, 4, e(45, 50)), mix(4.3, .34, e(45, 50.5)), mix(.22, 0, e(45, 51)), mix(.03, .95, e(47, 52.5)), 1.3)
      else g.look(0, mix(.1, 6.4, e(60, LENGTH)), mix(4, -4, e(60, LENGTH)), mix(.34, 1, e(60, LENGTH)), 0, mix(.95, 0, e(60, LENGTH)), 1)
    },
    sky(T) {
      if (T < 29) return { name: 'dusk', sunAt: [-.62, .3, -.5] }
      if (T < 48) return { name: 'night', sunAt: [.5, .5, -.4] }
      return { name: 'dawn', sunAt: [-.4, .7, .5] }
    },
    dispose() { shape.dispose(); look.dispose() },
  }
}

/* ------------------------------------------------------------------ Hud: the wind */
function sandstorm(g: Ground): Scene {
  /* A wall of sand: great soft clouds of it, and grains that run before the wind. */
  const CLOUDS = 420, GRAINS = 2600, N = CLOUDS + GRAINS, seed = new Float32Array(N * 4)
  for (let i = 0; i < N; i++) seed.set([Math.random(), Math.random(), Math.random(), i < CLOUDS ? 1 : 0], i * 4)
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3)); shape.setAttribute('seed', new BufferAttribute(seed, 4))
  const run = { value: 0 }, front = { value: -80 }, thick = { value: 0 }, lit = { value: new Color(0xc98a52) }
  const look = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uScale: g.uniforms.uScale, run, front, thick, lit },
    vertexShader: `attribute vec4 seed; uniform float uScale, run, front, thick; varying vec3 c;
      void main(){ bool big = seed.w > .5; float wide = big ? 130. : 70., x = mod(seed.x * wide + run * (big ? 1. : 1.7 + seed.y), wide) - wide * .5;
        float high = big ? seed.y * seed.y * 15. : seed.y * seed.y * 9.; vec3 p = vec3(x, high + sin(run * .3 + seed.z * 30.) * (big ? 1.2 : .5), mix(-34., big ? 7. : 15., seed.z));
        float in_ = smoothstep(front + 4., front - 14., x + high * .5), edge = smoothstep(wide * .5, wide * .4, abs(x));
        vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; float near_ = smoothstep(3., 9., -m.z);
        c = vec3(in_ * edge * thick * (big ? .3 * near_ : .6), seed.z, seed.w); gl_PointSize = c.x < .004 ? 0. : big ? clamp(uScale * (7. + seed.x * 6.) * 900. / max(-m.z, 1.), 1., 420.) : clamp(uScale * (.5 + seed.x * .5) * 900. / max(-m.z, 1.), 2., 60.); }`,
    fragmentShader: `varying vec3 c; uniform vec3 lit; uniform float run; void main(){ vec2 q = gl_PointCoord - .5; float k;
      if (c.z > .5) { k = smoothstep(.5, .05, length(q)) * (.62 + .38 * sin(q.x * 13. + c.y * 40. + run * .2) * sin(q.y * 11. + c.y * 23.)); } else k = smoothstep(.035, .0, abs(q.y + q.x * .07)) * smoothstep(.5, .1, abs(q.x));
      k *= c.x; if (k < .005) discard; gl_FragColor = vec4(lit * mix(.62, 1.1, c.y) * (c.z > .5 ? 1. : 1.25), k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }`,
  })
  const sand = new Points(shape, look); sand.frustumCulled = false; sand.renderOrder = 4; g.stage.add(sand)
  /* What the wind has torn loose. */
  const BITS = 46, bitShape = new ConeGeometry(.3, .7, 5), bitLook = new MeshStandardMaterial({ color: 0x8a4a30, roughness: 1, flatShading: true }), bits = new InstancedMesh(bitShape, bitLook, BITS), m = new Matrix4(), at = new Vector3(), size = new Vector3()
  bits.frustumCulled = false; bits.castShadow = true; g.stage.add(bits)
  const END = 46, FALLS = [13.6, 15.8, 18, 20.2, 22.4], heard = new Set<number>()
  let lastT = Infinity
  return {
    length: END, still: 16.5,
    update(T) {
      if (T < lastT - .5) heard.clear()
      lastT = T
      const e = (p: number, q: number) => smooth(p, q, T), gale = e(4, 11) * (1 - .92 * e(26, 34))
      // Distance run, not speed times time, so that the wind can rise and drop without a jump.
      run.value = T < 4 ? T * 2 : 8 + (T - 4) * 17 - 9 * Math.max(0, T - 30)
      front.value = mix(-64, 76, clamp((T - 3.5) / 9)); thick.value = e(2.5, 7) * (1 - e(27, 37)); g.sun(.62 * e(7, 12) * (1 - e(27, 36)))
      for (const [k, t] of [[20, 4.5], [21, 9], [22, 13], [23, 17.5], [24, 22]]) if (T > t && !heard.has(k)) { heard.add(k); if (T < t + 1) g.sound('rumble', 1) }
      if (T > 8 && T < 27) { g.shake(.1 + .07 * Math.sin(T * 2.3)); g.lens({ dust: .7 }) }
      FALLS.forEach((t, k) => { if (T > t && !heard.has(k)) { heard.add(k); if (T < t + .5) { g.sound('stamp', 1.4); g.sound('knock', .8); g.shake(.75) } } })
      bits.visible = gale > .1
      if (bits.visible) {
        for (let i = 0; i < BITS; i++) {
          const a = (i * .618) % 1, b = (i * .387) % 1, x = ((a * 60 + run.value * (1 + b * .6)) % 60) - 30
          at.set(x, .5 + Math.abs(Math.sin(run.value * .11 * (1 + a) + i)) * (1 + b * 6), mix(-14, 8, b)); turnBy.setFromAxisAngle(axis.set(a - .5, b, .6).normalize(), run.value * (.4 + a))
          bits.setMatrixAt(i, m.compose(at, turnBy, size.setScalar(x > front.value ? 0 : gale * (.35 + a * .8))))
        }
        bits.instanceMatrix.needsUpdate = true
      }
      // The cloud far off; down among the pillars as it strikes; then back, to what was left of them.
      if (T < 7) g.look(mix(-3, -9, e(1, 6)), mix(3.4, 4.6, e(1, 6)), 0, mix(1, .85, e(0, 6)), mix(.1, .62, e(0, 6)), -.1, .9)
      else if (T < 13) g.look(mix(-9, -5, e(7, 12)), 4, -3, mix(.85, .7, e(7, 12)), mix(.62, .1, e(7, 12)), -.12, 1)
      else if (T < 25) g.look(mix(-5, 5, e(13, 23)), 3.4, -3, .78, mix(.1, -.3, e(13, 23)), -.11, 1)
      else g.look(0, 2.2, -2, mix(.78, 1.18, e(25, 38)), mix(-.3, .12, e(25, END)), mix(-.11, .06, e(25, 38)), .8)
    },
    sky(T) { return T < 6 ? { name: 'dusk' } : T < 29 ? { name: 'storm', air: 1 } : { name: 'dusk', air: .5 } },
    dispose() { shape.dispose(); look.dispose(); bitShape.dispose(); bitLook.dispose(); bits.dispose(); g.sun(0) },
  }
}

/* ------------------------------------------------------------------ Yunus: the lot, and the fish */
function greatFish(g: Ground, dust: Puffs, fish: Mesh, rough: number): Scene {
  const rayHome = g.ray.position.clone(), side = new Vector3(), heard = new Set<number>()
  // Each pass: when, how long, from where to where, how high it comes, and whether it blows.
  const passes: [number, number, number, number, number, number, number][] = [[3, 11, 24, -24, -17, 1.1, 1], [16, 8, -28, 18, -19, 7.5, 0], [37, 12, -14, 26, -14, 3.2, 1]]
  function splash(x: number, z: number, n: number, high: number) { const y = swellAt(x, z, g.uniforms.uTime.value, rough); for (let i = 0; i < n * 1.6; i++) dust.emit(x + (Math.random() - .5) * 4, y + .3, z + (Math.random() - .5) * 3.4, Math.random() < .6 ? 0xffffff : 0xcfe8ec, { up: high, out: 3.6, size: Math.random() < .4 ? .12 : .6 + Math.random() * 1.3, life: 1.7, pull: 8 }) }
  return {
    length: 52, still: 19.6,
    update(T, dt) {
      if (T < 1) heard.clear()
      if (T > 29.4 && !heard.has(-1)) { heard.add(-1); if (T < 31) { g.splash(1.1); g.shake(.8); g.sound('wave', 1.3) } }
      fish.visible = false
      for (const [start, dur, x0, x1, z, high, blows] of passes) {
        const e = (T - start) / dur
        if (e <= 0 || e >= 1) continue
        const x = mix(x0, x1, e), y = -7.5 + (high + 7.5) * Math.sin(Math.PI * e) ** 1.15, way = Math.sign(x1 - x0), rise = (high + 7.5) * Math.cos(Math.PI * e) * Math.PI / Math.abs(x1 - x0)
        fish.visible = true; fish.position.set(x, y, z); fish.rotation.set(high > 5 ? way * (e - .3) * .9 : 0, way > 0 ? 0 : Math.PI, Math.atan(rise) * .9)
        if (!dt) continue
        const nose = x + way * 7
        if (high > 5 && e > .82 && !heard.has(start)) { heard.add(start); g.splash(1); g.shake(.6); g.sound('wave', 1.1) }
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
  let struck = false, fell = false
  return {
    length: 48, still: 20, seamless: true, facing: true,
    update(T) {
      u.uPart.value = smooth(6.2, 15.5, T) * (1 - smooth(34, 37.4, T) ** 1.6)
      u.uCrash.value = smooth(34.6, 36.6, T) * (1 - smooth(37.4, 43, T))
      u.uHeave.value = Math.max(smooth(2.5, 6.4, T) * (1 - .6 * smooth(13, 17, T)), smooth(33.5, 36, T)) * (1 - smooth(39, 47, T))
      if (T < 1) struck = fell = false
      if (T > 6 && !struck) { struck = true; if (T < 7) { g.flash(); g.shake(.7); g.sound('wave', 1.3); g.splash(.7) } }
      if (T > 8 && T < 15) g.shake(.16)
      if (T > 34.6 && !fell) { fell = true; if (T < 36) { g.sound('wave', 1.4); g.shake(1); g.splash(1.2) } }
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
  if (place.id === 'musa-court') own = serpents(g, dust, (n) => meshes.get(n)!)
  else if (place.id === 'muhammad-elephants') own = elephants(g, dust, (n) => find(n)!)
  else if (place.id === 'yunus-ship') own = greatFish(g, dust, find('actor-whale')!, 1.5)
  else if (place.id === 'nuh-flood') own = flood(g, dust)
  else if (place.id === 'hud-iram') own = sandstorm(g)
  else if (place.id === 'sulayman-palace') own = palace(g, dust)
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
      g.hush(quiet); dust.hush(quiet)
      const t = g.uniforms.uTime.value
      let solid = !!own && !own.sky
      for (const c of acts) solid = (play(c, T, t, g, dust, quiet) && c.kind !== 'stroll') || solid
      for (const f of afloat) {
        const rough = g.uniforms.uSwell.value, { x, z } = f.m.position, y = swellAt(x, z, t, rough), dx = swellAt(x + 7, z, t, rough) - swellAt(x - 7, z, t, rough), dz = swellAt(x, z + 3, t, rough) - swellAt(x, z - 3, t, rough)
        f.m.position.y = f.y + y * .8; f.m.rotation.z = Math.tanh(Math.atan2(dx, 14) * 2.2) * .34 + Math.sin(t * .8) * .02; f.m.rotation.x = -Math.tanh(Math.atan2(dz, 6) * 1.4) * .22
        if (!own) g.ray.position.y = rayHome.y + y * .8
        else if (T < 24) g.ray.position.set(rayHome.x, rayHome.y + y * .8, rayHome.z)
        solid = true
        if (!quiet && Math.random() < .5) { const s = Math.random() < .5 ? -1 : 1, far = place.id === 'nuh-flood' ? 11.5 : 6; for (let k = 0; k < 5 + Math.abs(dx) * 3; k++) dust.emit(x + s * far * (.8 + Math.random() * .3), y + .2, z + 1.5 + Math.random() * 2, 0xe9f6f8, { up: 2.6 + Math.abs(dx) * 1.5, out: 2, size: Math.random() < .5 ? .1 : .5 + Math.random() * .9, life: 1.3, pull: 6 }) }
      }
      own?.update(T, dt)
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
