/**
 * The prophet world engine: one place on screen at a time.
 *
 * Places are small GLB files built by art-source/prophet-world. A mesh's name
 * says how it behaves: water, glow, flame, beam, glass, and prefixes such as
 * "bob-", "orbit-" or "drift-" for things that move on their own.
 */
import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group,
  HalfFloatType, HemisphereLight, InstancedMesh, InterleavedBuffer, InterleavedBufferAttribute, Material, Matrix4, Mesh, MeshBasicMaterial, MeshPhongMaterial,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Points, Scene, ShaderMaterial,
  Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type MeshStandardMaterialParameters,
} from 'three'
import { assetUrl } from '../storyLoader'
import { skinOf, stageActs, type Show } from './acts'
import { makeFilm, type Film } from './film'
import { makeLens } from './lens'
import { dressShader, ELEPHANT, legs, makeUniforms, swellAt, type Make } from './look'
import { LEAVES, MARKS, VERSION, type Place } from './places'

/** What can be heard once: see ambience.ts. */
export type Sound = 'hiss' | 'strike' | 'knock' | 'rumble' | 'trumpet' | 'splash' | 'wave' | 'stamp'
export type Light = 'own' | 'day' | 'dusk' | 'night'
export type Quality = 'low' | 'medium' | 'high'

export interface World {
  /** Load a place and fly into it. Resolves once it is on screen. */
  go(place: Place): Promise<void>
  /** Fetch a place quietly, so that going there is instant. */
  warm(place: Place): void
  setLight(light: Light): void
  setWeather(on: boolean): void
  setQuality(q: Quality): void
  setStill(still: boolean): void
  /** Name leaves that turn gold, because their place has been explored. */
  setLit(indexes: number[]): void
  /** Let the view circle the place slowly when nobody is touching it. */
  setTurning(on: boolean): void
  /** Walk: forward and sideways, in metres. */
  walk(forward: number, side: number): void
  /** The page's own scrolling turns the view: an angle and a distance. */
  ride(yaw: number, zoom: number): void
  recentre(): void
  /** Something happens in this place, and it can be watched again. */
  storied(): boolean
  replay(): void
  /** Jump to a moment of the story, in seconds. */
  seek(seconds: number): void
  /** Turn the view with the keyboard. */
  turn(yaw: number, pitch: number, zoom?: number): void
  /** Space taken by panels, in pixels, so the subject sits in what is left. */
  setInsets(left: number, bottom: number): void
  dispose(): void
}

export interface WorldOptions {
  /** The names written on the leaves of the tree, in order. */
  names: { en: string; ar: string }[]
  onLantern(index: number): void
  onHover(index: number, x: number, y: number): void
  onLost(): void
  onThunder?(): void
  /** A sound made by something in the story. */
  onSound?(name: Sound, power: number): void
  /** Even the smallest picture is too slow to keep moving. */
  onSlow?(): void
}

/* ------------------------------------------------------------------ skies */
interface Sky {
  top: number; mid: number; low: number; sun: number; sunAt: [number, number, number]; sunPower: number
  above: number; below: number; fill: number; near: number; far: number; stars: number; disc: number; sea: number
}
const SKIES: Record<string, Sky> = {
  day: { top: 0x3f8fd0, mid: 0x9ccbe6, low: 0xeadfc6, sun: 0xfff0d2, sunAt: [-.5, .8, .42], sunPower: 2.7, above: 0xcfe6ff, below: 0xb59468, fill: 1.35, near: 34, far: 105, stars: 0, disc: 1, sea: .07 },
  dawn: { top: 0x6b93c4, mid: 0xf3c9b0, low: 0xffe2b4, sun: 0xffd3a0, sunAt: [.62, .42, .5], sunPower: 2.7, above: 0xe6d6ec, below: 0xa98465, fill: 1.35, near: 26, far: 95, stars: 0, disc: 1, sea: .05 },
  dusk: { top: 0x33406f, mid: 0xc9728a, low: 0xffb26b, sun: 0xffa463, sunAt: [-.72, .34, .36], sunPower: 2.9, above: 0xb7a3d6, below: 0x8a5a4c, fill: 1.25, near: 30, far: 105, stars: .25, disc: 1, sea: .06 },
  night: { top: 0x070d24, mid: 0x15264d, low: 0x35507c, sun: 0xa9c4ff, sunAt: [.45, .72, .3], sunPower: 1.25, above: 0x5f7fc0, below: 0x2a2d48, fill: 1.05, near: 28, far: 105, stars: 1, disc: 1, sea: .05 },
  storm: { top: 0x26323f, mid: 0x54646f, low: 0x93a09f, sun: 0xd5e2ea, sunAt: [-.35, .8, .4], sunPower: 1.7, above: 0xa9bccb, below: 0x4a5358, fill: 1.35, near: 22, far: 95, stars: 0, disc: 0, sea: .45 },
  cave: { top: 0x0d0a0e, mid: 0x17110f, low: 0x231811, sun: 0xffe0a8, sunAt: [.12, .8, .45], sunPower: 1.5, above: 0xa58f8a, below: 0x4e3524, fill: 1.0, near: 16, far: 60, stars: 0, disc: 0, sea: 0 },
  deep: { top: 0x2b93ad, mid: 0x135f7c, low: 0x0c4259, sun: 0x9fe6ee, sunAt: [.1, .95, .2], sunPower: 3.4, above: 0x9fe4ee, below: 0x1d5a6c, fill: 2.3, near: 12, far: 60, stars: 0, disc: 0, sea: 0 },
}

/* ------------------------------------------------------------------ weather */
interface Air { n: number; color: number; size: number; fall: number; drift: number; wander: number; glow: boolean; shape: number; top: number; twinkle: number }
const AIR: Record<string, Air> = {
  rain: { n: 5200, color: 0xe2f0f8, size: 21, fall: -25, drift: 2.4, wander: 0, glow: false, shape: 2, top: 16, twinkle: 0 },
  spray: { n: 420, color: 0xe6f6f8, size: 3.4, fall: -1.4, drift: .5, wander: .8, glow: false, shape: 0, top: 12, twinkle: 0 },
  dust: { n: 130, color: 0xffe9c4, size: 4.2, fall: .05, drift: .5, wander: .7, glow: false, shape: 0, top: 9, twinkle: .4 },
  sand: { n: 700, color: 0xf0c68c, size: 2.8, fall: -.4, drift: 8, wander: .5, glow: false, shape: 0, top: 9, twinkle: 0 },
  mist: { n: 46, color: 0xffffff, size: 120, fall: .02, drift: .35, wander: .5, glow: false, shape: 3, top: 2.4, twinkle: 0 },
  motes: { n: 130, color: 0xffe2a4, size: 2, fall: .08, drift: .06, wander: .5, glow: true, shape: 0, top: 6, twinkle: .8 },
  embers: { n: 160, color: 0xff9a45, size: 3, fall: 1.4, drift: .5, wander: .8, glow: true, shape: 0, top: 10, twinkle: 1 },
  fireflies: { n: 90, color: 0xffe37a, size: 4.4, fall: .03, drift: .06, wander: 1.4, glow: true, shape: 0, top: 6, twinkle: 1 },
  petals: { n: 110, color: 0xffe3e6, size: 4, fall: -.5, drift: .7, wander: 1.1, glow: false, shape: 1, top: 9, twinkle: 0 },
  gold: { n: 170, color: 0xffcf5c, size: 4.4, fall: -1.7, drift: .2, wander: .5, glow: true, shape: 1, top: 10, twinkle: .9 },
  bubbles: { n: 150, color: 0xc9f4f6, size: 5, fall: 1.0, drift: .1, wander: .6, glow: false, shape: 4, top: 13, twinkle: 0 },
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => 1 - (1 - t) ** 4

/* ------------------------------------------------------------------ files */
interface Piece { name: string; geometry: BufferGeometry; at: Vector3; size: number }

/** Read the simple GLB files that build.py writes. */
function readGlb(data: ArrayBuffer): Piece[] {
  const view = new DataView(data)
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Not a scene file')
  const jsonLength = view.getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, jsonLength)))
  const start = 28 + jsonLength
  return doc.nodes.map((node: { name: string; mesh: number; translation: number[]; extras?: { s: number } }) => {
    const prim = doc.meshes[node.mesh].primitives[0]
    const read = (i: number) => ({ ...doc.accessors[i], at: start + doc.bufferViews[doc.accessors[i].bufferView].byteOffset })
    const p = read(prim.attributes.POSITION), c = read(prim.attributes.COLOR_0), k = read(prim.indices), n = read(prim.attributes.NORMAL)
    const geometry = new BufferGeometry()
    const spots = new InterleavedBuffer(new Int16Array(data, p.at, p.count * 4), 4)
    geometry.setAttribute('position', new InterleavedBufferAttribute(spots, 3, 0, true))
    geometry.setAttribute('stuff', new InterleavedBufferAttribute(spots, 1, 3, false))
    geometry.setAttribute('normal', new InterleavedBufferAttribute(new InterleavedBuffer(new Int8Array(data, n.at, n.count * 4), 4), 3, 0, true))
    geometry.setAttribute('color', new BufferAttribute(new Uint8Array(data, c.at, c.count * 4), 4, true))
    geometry.setIndex(new BufferAttribute(k.componentType === 5125 ? new Uint32Array(data, k.at, k.count) : new Uint16Array(data, k.at, k.count), 1))
    return { name: node.name, geometry, at: new Vector3(...node.translation), size: node.extras?.s ?? 1 }
  })
}

const files = new Map<string, Promise<Piece[]>>()
function load(id: string): Promise<Piece[]> {
  let job = files.get(id)
  if (!job) {
    job = fetch(assetUrl(`world/${id}.glb?v=${VERSION}`)).then((r) => {
      if (!r.ok) throw new Error(`Scene ${r.status}`)
      return r.arrayBuffer()
    }).then(readGlb)
    job.catch(() => files.delete(id))
    files.set(id, job)
  }
  return job
}

/* ------------------------------------------------------------------ engine */
export function createWorld(canvas: HTMLCanvasElement, options: WorldOptions): World {
  const renderer = new WebGLRenderer({ canvas, antialias: true, stencil: false, powerPreference: 'high-performance' })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.18
  renderer.localClippingEnabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false

  const scene = new Scene()
  const camera = new PerspectiveCamera(38, 1, .3, 400)
  const fog = new Fog(0x000000, 30, 100)
  scene.fog = fog
  const hemi = new HemisphereLight()
  const sun = new DirectionalLight()
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 110 })
  sun.shadow.bias = -.0006
  sun.shadow.normalBias = .05
  const lamps = [0, 1, 2].map(() => new PointLight(0xffa85a, 0, 18, 1.6))
  scene.add(hemi, sun, sun.target, ...lamps)

  const uniforms = makeUniforms()
  let fine = true, film: Film | null = null
  const sound = (name: Sound, power: number) => { if (!gone && !still && !hushed) options.onSound?.(name, power) }
  const lens = makeLens((power) => sound('splash', power))
  let tremble = 0, dimmed = 0, hushed = false

  /* Colours are stored as they look on screen; the shader makes them linear. */
  const make = (o: Make = {}, look: MeshStandardMaterialParameters = {}, own?: Record<string, { value: unknown }>) => {
    const material = new MeshStandardMaterial({ vertexColors: true, ...look }), dressed = dressShader(uniforms, o)
    material.onBeforeCompile = own ? (shader) => { dressed(shader); Object.assign(shader.uniforms, own) } : dressed
    material.customProgramCacheKey = () => JSON.stringify(o)
    material.defines = { ...material.defines, FINE: '' }
    return material
  }
  const patch = <M extends Material>(material: M, move: string, late = '0.'): M => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uBuild;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor = vec4(pow(vColor.rgb, vec3(2.2)), 1.0);')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 w = (modelMatrix * vec4(position, 1.0)).xyz;\n${move}
          float g = clamp((uBuild - ${late}) / (1. - ${late}) * 2.3 - length(w.xz) / 62., 0., 1.) - 1.;
          transformed.y += w.y * (g * g * (2.1 * g + 1.1)) * .01;`)
    }
    material.customProgramCacheKey = () => move + late
    return material
  }
  const sways = 'float gust = .6 + .4 * sin(uTime * .5 + w.x * .07 + w.z * .05); transformed.xz += vec2(sin(uTime * 1.5 + w.x * .5 + w.z * .3) + sin(uTime * 4.1 + w.x * 2. + w.y * 3.) * .25, cos(uTime * 1.2 + w.z * .5)) * sway * uWind * gust * .0013 * clamp(w.y * .35, 0., 2.);'
  const land = make({ move: sways })
  const cloth = make({ move: 'float run = uTime * 2.6 + w.x * 1.5 + w.y * 1.9; transformed.z += (sin(run) + sin(run * 2.3 + 1.) * .4) * .0017 * uWind * clamp(3.4 - w.y, .2, 3.); transformed.y += cos(run) * .0004 * uWind;' }, { side: DoubleSide })
  const sea = make({ water: true, move: 'transformed.y += (sin(w.x * .55 + uTime * 1.1) + sin(w.z * .7 - uTime * .9 + w.x * .2)) * uSea * .008; if (uSwell > .01) transformed.y += swell(w.xz, uTime).x * uSwell * .01;' })
  const cascade = make({ water: true, fall: true }, { side: DoubleSide })
  const wall = make({ water: true, move: 'transformed.x += sin(w.y * 1.4 - uTime * 2.2 + w.z * .7) * .0016; transformed.y += sin(w.z * .8 + uTime * 1.4) * .0014 * step(.5, w.y);' })
  const glow = patch(new MeshBasicMaterial({ vertexColors: true, fog: false }), 'vColor.rgb *= 2.6 * (.86 + .14 * sin(uTime * 2.6 + w.x * 1.7 + w.z * 2.3) * sin(uTime * 1.1 + w.z));', '.25')
  const flame = patch(new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .85, depthWrite: false }),
    'float lick = clamp(position.y * 40., 0., 1.6); transformed.x += (sin(uTime * 7. + w.z * 4. + w.y * 3.) + sin(uTime * 13. + w.x * 6. + w.y * 5.) * .5) * .0016 * lick * w.y; transformed.z += cos(uTime * 8.3 + w.x * 4. + w.y * 4.) * .0012 * lick * w.y; transformed.y *= 1. + sin(uTime * 9. + w.x * 5.) * .09 + sin(uTime * 15. + w.z * 7.) * .05; vColor.rgb *= 2.9;', '.55')
  // Each animal has its own legs: hip and knee heights, stride, lift, steps a second, and how the fore legs follow the hind.
  const GAITS = { camel: legs(1.45, .62, .42, .24, .12), sheep: legs(.42, .2, .12, .07, .5), elephant: ELEPHANT }
  const camel = make({ move: GAITS.camel }), sheep = make({ move: GAITS.sheep }), elephant = make({ move: GAITS.elephant })
  /* Every animal that walks has a skin of its own, because each of them is at a different step. */
  let coats: MeshStandardMaterial[] = []
  // A great fish beats its tail up and down, and the beat runs along it; its head leads along +x.
  const whale = make({ move: 'float along = position.x * 100., tail = clamp((2.5 - along) / 13., 0., 1.15); transformed.y += sin(uTime * 1.25 + along * .32) * .019 * tail * tail; float fin = clamp(abs(position.z * 100.) - 1.9, 0., 4.) * step(-1., along) * step(along, 4.5); transformed.y += sin(uTime * 1.1 + 1.) * .0042 * fin;' })
  const beam = patch(new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .1, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }), '')
  const glass = patch(new MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: .42, shininess: 120, specular: 0xffffff, depthWrite: false }), '')
  const solids: MeshStandardMaterial[] = [land, camel, sheep, elephant, whale, cloth, sea, wall, cascade]
  const materials: Material[] = [...solids, glow, flame, beam, glass]
  const dress = (name: string): Material => {
    const skin = skinOf(name)
    if (skin) return skin === 'camel' ? camel : skin === 'sheep' ? sheep : skin === 'elephant' ? elephant : skin === 'water' ? sea : skin === 'cloth' ? cloth : skin === 'flame' ? flame : skin === 'glow' ? glow : land
    return name.endsWith('-whale') ? whale : name === 'water' ? sea : name === 'glow' ? glow : name === 'flame' ? flame : name === 'beam' ? beam
      : name === 'glass' ? glass : name === 'seawall' ? wall : name.startsWith('cascade') ? cascade : name.startsWith('cloth') ? cloth : land
  }

  /* sky */
  const skyUniforms = {
    uNoise: uniforms.uNoise, uFilm: { value: 1 }, cloud: { value: .4 }, cloudDark: { value: 0 },
    top: { value: new Color() }, mid: { value: new Color() }, low: { value: new Color() }, sunColor: { value: new Color() },
    sunAt: { value: new Vector3(0, 1, 0) }, stars: { value: 0 }, disc: { value: 1 }, uTime: uniforms.uTime, veil: { value: 0 }, veilColor: { value: new Color() }, flash: { value: 0 },
  }
  const dome = new Mesh(new SphereGeometry(300, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sunColor, sunAt, veilColor; uniform float stars, disc, uTime, veil, flash, cloud, cloudDark, uFilm; uniform mediump sampler3D uNoise;
      float puff(vec2 p){ vec3 q = vec3(p, uTime * .02); return texture(uNoise, q * .03125).r * .5 + texture(uNoise, q * .0693 + .3).r * .26 + texture(uNoise, q * .146 + .6).r * .15 + texture(uNoise, q * .31 + .1).r * .09; }
      float hash(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 v = normalize(d); float h = max(v.y, 0.);
        vec3 c = mix(low, mid, smoothstep(0., .24, h)); c = mix(c, top, smoothstep(.12, .72, h));
        float s = max(dot(v, sunAt), 0.);
        c += sunColor * (pow(s, 14.) * .16 + pow(s, 220.) * .35) * disc;
        c = mix(c, sunColor * 3.4 + .2, smoothstep(.9984, .9991, s) * disc);
        // Clouds lie on a high sheet; the side toward the sun is bright and their edges glow.
        if (cloud > .01 && v.y > .015) {
          vec2 at = v.xz / (v.y + .14) * 3.4 + vec2(uTime * .035, uTime * .012); vec2 to = normalize(sunAt.xz + .001) * .55;
          float thick = smoothstep(.62 - cloud * .3, .86 - cloud * .22, puff(at)), toward = smoothstep(.62 - cloud * .3, .9 - cloud * .2, puff(at + to));
          float lit = clamp(1. - toward * .75, 0., 1.); vec3 body = mix(mix(mid, top, .35) * .62, mix(vec3(1.), sunColor, .5) * (low * .5 + .62), lit); body = mix(body, body * vec3(.3, .33, .38), cloudDark);
          body += sunColor * pow(s, 24.) * (1. - thick) * 1.6 * disc; body *= 1. - clamp(stars, 0., 1.) * .72;
          c = mix(c, body, thick * smoothstep(.015, .16, v.y) * .94);
        }
        if (stars > .01) {
          vec3 q = v * 95.; vec3 cell = floor(q); float r = hash(cell);
          float near = 1. - smoothstep(.04, .34, length(fract(q) - .5));
          float band = exp(-pow(dot(v, normalize(vec3(.5, .55, -.65))) * 3.4, 2.)) * .5;
          c += near * step(.972 - band * .05, r) * (.55 + .45 * sin(uTime * (1. + r * 2.) + r * 90.)) * stars * smoothstep(.02, .3, h);
          c += vec3(.13, .15, .25) * band * stars * .5;
        }
        c += vec3(.5, .55, .7) * flash * (1. - h * .5);
        if (stars > .3) { float n = floor(uTime / 7.); vec3 m = normalize(vec3(sin(n * 3.1), .55, cos(n * 5.3))); vec3 o = v - m; float a = fract(uTime / 7.) * 9.;
          float along = dot(o, normalize(vec3(.7, -.35, .2))); c += vec3(1.) * (1. - smoothstep(0., .004, length(o - normalize(vec3(.7, -.35, .2)) * along))) * smoothstep(a * .5 - .22, a * .5, along) * step(along, a * .5) * step(a, 1.); }
        c = mix(c, veilColor, veil);
        gl_FragColor = vec4(c, 1. - uFilm);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  dome.renderOrder = -1
  scene.add(dome)

  /* weather: one cloud of points, moved entirely by the shader */
  const airUniforms = {
    uTime: uniforms.uTime, uColor: { value: new Color() }, uSize: { value: 1 }, uFall: { value: 0 }, uDrift: { value: 0 }, uWander: { value: 0 },
    uShape: { value: 0 }, uTop: { value: 10 }, uTwinkle: { value: 0 }, uFade: { value: 0 }, uSoft: { value: 1 }, uScale: { value: 1 },
  }
  const airGeometry = new BufferGeometry()
  const seeds = new Float32Array(5200 * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
  airGeometry.setAttribute('position', new BufferAttribute(seeds, 3))
  const airMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: airUniforms,
    vertexShader: `uniform float uTime, uSize, uFall, uDrift, uWander, uTop, uTwinkle, uScale; varying float a; varying float r;
      void main(){
        vec3 s = position; r = fract(s.x * 7.13 + s.y * 3.7);
        vec3 p = vec3((fract(s.x + uTime * uDrift * (.7 + r * .6) / 40.) - .5) * 40., fract(s.y + uTime * uFall * (.7 + r * .6) / uTop) * uTop, (s.z - .55) * 38.);
        p.x += sin(uTime * .6 + r * 40.) * uWander; p.z += cos(uTime * .5 + r * 60.) * uWander; p.y += sin(uTime * .7 + r * 30.) * uWander * .4;
        a = mix(1., .35 + .65 * abs(sin(uTime * (.6 + r) + r * 50.)), uTwinkle) * smoothstep(0., .1, p.y / uTop) * (1. - smoothstep(.75, 1., p.y / uTop));
        vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
        gl_PointSize = min(uSize * uScale * (.6 + r * .8) * 14. / max(-m.z, 1.), 260.);
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uShape, uFade, uSoft; varying float a; varying float r;
      void main(){
        vec2 q = gl_PointCoord - .5; float k;
        if (uShape < .5) k = smoothstep(.5, 0., length(q)) * uSoft;
        else if (uShape < 1.5) k = 1. - smoothstep(.2, .26, length(q * vec2(1. + r, 1.9)));
        else if (uShape < 2.5) k = (1. - smoothstep(.006, .03, abs(q.x - q.y * .14))) * .8 * smoothstep(.5, .1, abs(q.y));
        else if (uShape < 3.5) k = smoothstep(.5, 0., length(q)) * .09;
        else k = smoothstep(.5, .44, length(q)) * smoothstep(.3, .46, length(q)) + smoothstep(.12, .04, length(q - vec2(-.14, -.16))) * .7;
        gl_FragColor = vec4(uColor, k * a * uFade);
        if (gl_FragColor.a < .01) discard;
        #include <colorspace_fragment>
      }`,
  })
  const air = new Points(airGeometry, airMaterial)
  air.frustumCulled = false
  scene.add(air)

  /* soft halos around lamps and fires */
  const haloMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uScale: airUniforms.uScale, uPower: { value: 1 }, uTime: uniforms.uTime },
    vertexShader: `attribute float size; attribute vec3 tint; varying vec3 c; uniform float uScale, uTime;
      void main(){ c = tint; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_Position.z -= .02;
        gl_PointSize = min(size * uScale * (1. + .05 * sin(uTime * 3. + position.x * 9.)) * 320. / max(-m.z, 1.), 700.); }`,
    fragmentShader: `varying vec3 c; uniform float uPower; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = pow(max(1. - d, 0.), 2.4);
      gl_FragColor = vec4(c * k * uPower, k); }`,
  })

  /* fire: tongues of flame that rise, curl, break up and turn to smoke */
  const fireMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: uniforms.uTime, uScale: airUniforms.uScale, uNoise: uniforms.uNoise, uBurn: { value: 1 }, uWind: uniforms.uWind },
    vertexShader: `attribute vec3 seed; attribute float size; varying float life; varying float s; uniform float uTime, uScale, uBurn, uWind;
      void main(){ s = seed.x; life = fract(uTime * (.62 + seed.y * .5) + seed.z * 7.); vec3 p = position; float h = life * size * (1.7 + seed.y) * uBurn;
        p.xz += (seed.xy - .5) * size * .8 * (1. - life * .6); p.x += sin(uTime * 2.3 + seed.z * 20. + h) * .12 * size * life + life * life * size * .22 * uWind; p.y += h - size * .1;
        vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_Position.z -= .01;
        gl_PointSize = min(uScale * size * (.55 + .8 * sin(life * 2.6 + .3)) * uBurn * 900. / max(-m.z, 1.), 420.); }`,
    fragmentShader: `varying float life; varying float s; uniform mediump sampler3D uNoise; uniform float uTime;
      void main(){ vec2 q = gl_PointCoord * 2. - 1.; q.y = -q.y; float n = texture(uNoise, vec3(q * 1.6 + s * 31., uTime * 1.1 + s * 9.) * .03125 * 1.6 + vec3(0., -uTime * .06, 0.)).r * .65 + texture(uNoise, vec3(q * 4. + s * 11., uTime * 2.) * .03125 * 1.6 + vec3(0., -uTime * .11, 0.)).r * .35;
        // Narrow at the tip, broad at the foot, eaten away as it rises.
        float w = length(vec2(q.x * (1.25 + max(q.y, 0.) * 1.3), q.y * .92)); float k = smoothstep(1., .25, w + (n - .5) * 1.5 + life * .55) * smoothstep(0., .08, life) * (1. - smoothstep(.6, 1., life));
        float hot = clamp(1.25 - life * 1.2 - w * .55 + (n - .5) * .5, 0., 1.); vec3 c = mix(vec3(.85, .09, .01), vec3(2., .62, .08), smoothstep(.1, .5, hot)); c = mix(c, vec3(2.8, 1.9, .9), smoothstep(.55, .95, hot));
        gl_FragColor = vec4(c * k * .42, k); }`,
  })

  /* state */
  let place: Place | null = null
  /* 0 is bare ground, 1 is the finished place. The veil is the dust between two places. */
  let build = 1, buildTo = 1, buildSpeed = 1, veil = 0, veilTo = 0, turning = true
  const point = new Vector3()
  let stage = new Group()
  const leaves: Mesh[] = []
  const tree = new Group()
  let lit = new Set<number>()
  let hover = -1
  let light: Light = 'own'
  let weatherOn = true
  let still = false
  let quality: Quality = 'medium'
  let shadowsDue = 2
  let show: Show | null = null, story = 0, covering = false, frames = 0
  let moving: { mesh: Mesh; kind: string; y: number; x: number }[] = []
  let gone = false
  let ticket = 0
  let inset = { left: 0, bottom: 0 }
  scene.add(stage)

  /* camera: turns around the subject, within limits, and drifts when left alone */
  const LEAF_SIZE = 1.02
  const view = { yaw: 0, pitch: 0, zoom: 1, yawTo: 0, pitchTo: 0, zoomTo: 1, base: 1, baseYaw: 0, basePitch: 0, look: new Vector3(), home: new Vector3(), lookTo: new Vector3(), low: 0, intro: 1, introAt: 0, touched: 0, pace: 1.5 }
  function frame(p: Place) {
    view.look.set(...p.look); view.home.copy(view.look); view.lookTo.copy(view.look)
    const d = new Vector3(...p.eye).sub(view.look)
    view.base = d.length()
    view.baseYaw = Math.atan2(d.x, d.z)
    view.basePitch = Math.asin(d.y / view.base)
    view.low = camera.position.y
    Object.assign(view, { yaw: 0, pitch: 0, zoom: 1, yawTo: 0, pitchTo: 0, zoomTo: 1, pace: 1.5, intro: still ? 1 : 0, introAt: performance.now() })
  }
  const limits = () => (place?.inside ? { yaw: .75, up: .5, down: .3, near: .3, far: 1.2, roam: 5 } : show?.facing ? { yaw: 1.05, up: .7, down: .3, near: .2, far: 1.3, roam: 24 } : { yaw: Infinity, up: .95, down: .55, near: .14, far: 1.55, roam: place?.id === 'tree' ? 34 : 20 })

  /* colours glide from one sky to the next */
  const now = { ...SKIES.day }
  const colors = {
    top: new Color(), mid: new Color(), low: new Color(), sun: new Color(), above: new Color(), below: new Color(), sunAt: new Vector3(0, 1, 0),
  }
  let skyMix = 0
  function skyName(): string {
    const own = show?.sky?.(story).name ?? place?.sky ?? 'day'
    return light === 'own' || own === 'cave' || own === 'deep' ? own : light
  }
  function paintSky(t: number) {
    const s = SKIES[skyName()]
    for (const k of ['top', 'mid', 'low', 'sun', 'above', 'below'] as const) colors[k].lerp(new Color(s[k]), t)
    const cue = light === 'own' ? show?.sky?.(story) : undefined
    colors.sunAt.lerp(new Vector3(...(cue?.sunAt ?? s.sunAt)).normalize(), cue?.sunAt ? Math.max(t, .2) : t).normalize()
    for (const k of ['sunPower', 'fill', 'near', 'far', 'stars', 'disc', 'sea'] as const) now[k] += (s[k] - now[k]) * t
    skyUniforms.top.value.copy(colors.top); skyUniforms.mid.value.copy(colors.mid); skyUniforms.low.value.copy(colors.low)
    skyUniforms.sunColor.value.copy(colors.sun); skyUniforms.sunAt.value.copy(colors.sunAt)
    skyUniforms.stars.value = now.stars; skyUniforms.disc.value = cue?.disc ?? now.disc
    const wide = place?.id === 'tree' ? 1.9 : place?.id === 'sulayman-palace' ? 2.5 : 1.15
    fog.color.copy(colors.low).lerp(colors.mid, .35); fog.near = now.near * wide * (1 - veil); fog.far = now.far * wide * (1 - veil) + 3 * veil
    skyUniforms.veil.value = veil ** .6; skyUniforms.veilColor.value.copy(fog.color)
    uniforms.uTop.value.copy(colors.top); uniforms.uMid.value.copy(colors.mid); uniforms.uLow.value.copy(colors.low); uniforms.uGround.value.copy(colors.below).multiplyScalar(.45)
    uniforms.uFogTint.value.copy(fog.color); uniforms.uSunAt.value.copy(colors.sunAt); uniforms.uSunTint.value.copy(colors.sun).multiplyScalar(now.disc * clamp(now.sunPower / 2.7, .2, 1.1)); uniforms.uHaze.value = place?.inside ? 0 : .55 * (1 - veil)
    hemi.color.copy(colors.above); hemi.groundColor.copy(colors.below); hemi.intensity = now.fill * 1.75
    sun.color.copy(colors.sun); sun.intensity = now.sunPower * (1 + flash * .6) * (1 - dimmed * .55); hemi.intensity = hemi.intensity * (1 - dimmed) + flash ** 2 * 3
    sun.shadow.intensity = clamp(build * 1.6 - .6, 0, 1)
    sun.position.copy(colors.sunAt); if (cue) sun.position.setY(Math.max(.35, sun.position.y)).normalize()
    sun.position.multiplyScalar(55).add(sun.target.position)
    uniforms.uSea.value = now.sea
    const dark = clamp(1.6 - now.sunPower * .55 + now.stars * .5, .25, 1.4)
    haloMaterial.uniforms.uPower.value = .35 + dark * .45
    lamps.forEach((l) => { l.intensity = (l.userData.power ?? 0) * dark * clamp(build * 3 - 2, 0, 1) })
    haloMaterial.uniforms.uPower.value *= clamp(build * 3 - 2, 0, 1)
    rayMaterial.uniforms.uPower.value = clamp(build * 4 - 3, 0, 1) * (.42 + dark * .5) * (.9 + .1 * Math.sin(uniforms.uTime.value * .8))
  }

  function setAir(fade: number) {
    const kind = AIR[place?.weather ?? '']
    air.visible = !!kind && fade > .01
    if (!kind) return
    airGeometry.setDrawRange(0, Math.round(kind.n * (quality === 'low' ? .4 : quality === 'medium' ? .75 : 1)))
    airUniforms.uColor.value.set(kind.color)
    airUniforms.uSize.value = kind.size; airUniforms.uFall.value = kind.fall; airUniforms.uDrift.value = kind.drift
    airUniforms.uWander.value = kind.wander; airUniforms.uShape.value = kind.shape; airUniforms.uTop.value = kind.top; airUniforms.uTwinkle.value = kind.twinkle
    airUniforms.uFade.value = fade; airUniforms.uSoft.value = kind.glow ? 1 : .5
    airMaterial.blending = kind.glow ? AdditiveBlending : 1
  }

  /* Find where the lamps and flames are, to light the ground around them. */
  function lampsFrom(pieces: Piece[]) {
    const cells = new Map<string, { x: number; y: number; z: number; n: number; r: number; g: number; b: number; fire: boolean; low: number; high: number }>()
    for (const p of pieces) {
      if (p.name !== 'glow' && p.name !== 'flame') continue
      const pos = p.geometry.getAttribute('position'), col = p.geometry.getAttribute('color')
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) * 100 + p.at.x, y = pos.getY(i) * 100 + p.at.y, z = pos.getZ(i) * 100 + p.at.z
        const key = `${Math.round(x / 1.6)},${Math.round(y / 2.4)},${Math.round(z / 1.6)}`
        const c = cells.get(key) ?? { x: 0, y: 0, z: 0, n: 0, r: 0, g: 0, b: 0, fire: p.name === 'flame', low: Infinity, high: -Infinity }
        c.low = Math.min(c.low, y); c.high = Math.max(c.high, y); c.x += x; c.y += y; c.z += z; c.r += col.getX(i); c.g += col.getY(i); c.b += col.getZ(i); c.n++
        cells.set(key, c)
      }
    }
    return [...cells.values()].map((c) => ({ ...c, x: c.x / c.n, y: c.y / c.n, z: c.z / c.n, r: c.r / c.n, g: c.g / c.n, b: c.b / c.n }))
  }

  function raise(p: Place, pieces: Piece[]) {
    scene.remove(stage)
    stage.traverse((o) => { if (o instanceof Points || o instanceof InstancedMesh) { o.geometry.dispose(); if (o instanceof InstancedMesh) o.dispose() } })
    show?.dispose(); show = null; coats.forEach((m) => m.dispose()); coats = []; dimmed = tremble = 0; lens.enter(p.id)
    stage = new Group()
    const named = new Map<string, Mesh>()
    moving = []
    leaves.length = 0
    tree.clear()
    for (const piece of pieces) {
      const mesh = new Mesh(piece.geometry, dress(piece.name))
      mesh.scale.setScalar(100 * piece.size)
      mesh.position.copy(piece.at)
      mesh.frustumCulled = false
      const solid = mesh.material === land || mesh.material === cloth || mesh.material === whale || mesh.material === elephant || mesh.material === camel || mesh.material === sheep
      mesh.castShadow = solid
      mesh.receiveShadow = solid || mesh.material === sea || mesh.material === wall || mesh.material === cascade
      named.set(piece.name, mesh)
      const kind = piece.name[0] === '@' ? '' : piece.name.split('-')[0]
      if (kind && piece.name.includes('-') || kind === 'whale') moving.push({ mesh, kind, x: piece.at.x, y: piece.at.y })
      if (kind === 'grow') tree.add(mesh)
      else stage.add(mesh)
    }
    if (p.id === 'tree') { hangLeaves(); stage.add(tree) }
    const spots = lampsFrom(pieces).slice(0, 90)
    readGround(pieces)
    uniforms.uClear.value = p.id === 'sulayman-palace' ? 1 : 0
    hangMirror()
    mirror?.setSize(Math.round(canvas.width * sharp()), Math.round(canvas.height * sharp()))
    setRay(p)
    dressSky(p)
    if (spots.length) {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(spots.flatMap((s) => [s.x, s.y, s.z])), 3))
      g.setAttribute('tint', new BufferAttribute(new Float32Array(spots.flatMap((s) => [s.r ** 2 * .8, s.g ** 2 * .62, s.b ** 2 * .5])), 3))
      g.setAttribute('size', new BufferAttribute(new Float32Array(spots.map((s) => (s.fire ? 2.3 : 1.35))), 1))
      const halo = new Points(g, haloMaterial)
      halo.frustumCulled = false
      stage.add(halo)
    }
    const fires = spots.filter((s) => s.fire)
    if (fires.length) {
      const each = Math.max(8, Math.min(22, Math.round(300 / fires.length))), n = fires.length * each, at = new Float32Array(n * 3), seed = new Float32Array(n * 3).map(() => Math.random()), size = new Float32Array(n)
      fires.forEach((s, i) => { for (let k = 0; k < each; k++) { const o = i * each + k; at.set([s.x, s.low, s.z], o * 3); size[o] = clamp((s.high - s.low) * .78, .35, 2.4) } })
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(at, 3)); g.setAttribute('seed', new BufferAttribute(seed, 3)); g.setAttribute('size', new BufferAttribute(size, 1))
      const blaze = new Points(g, fireMaterial)
      blaze.frustumCulled = false; stage.add(blaze)
      const cones = named.get('flame'); if (cones) cones.visible = false
      fireMaterial.uniforms.uBurn.value = 1
    }
    // The three lamps that matter most are the ones nearest the subject.
    const near = [...spots].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).filter((s, i, all) => !all.slice(0, i).some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 3))
    lamps.forEach((l, i) => {
      const s = near[i]
      l.userData.power = s && p.sky !== 'storm' ? (s.fire ? 34 : 16) : 0
      if (s) { l.position.set(s.x, s.y + .5, s.z + .4); l.color.setRGB(1, .62 + s.g * .15, .3 + s.b * .25) }
    })
    uniforms.uWind.value = weatherOn ? 1 : .25
    show = stageActs(p, named, {
      stage, land, camel, sheep, elephant, make, ray, groundAt,
      walk(mesh, metres, size, trunk = 0, kneel = 0, empty = 0) {
        if (size) mesh.scale.setScalar(size * 100)
        if (!mesh.userData.pace) {
          const was = mesh.material as Material, gait = was === camel ? 'camel' : was === sheep ? 'sheep' : 'elephant', pace = { uStep: { value: 0 }, uTrunk: { value: 0 }, uKneel: { value: 0 }, uGone: { value: 0 } }
          mesh.userData.pace = pace; mesh.material = make({ move: GAITS[gait] }, {}, pace); coats.push(mesh.material as MeshStandardMaterial)
          if (!fine) { delete (mesh.material as MeshStandardMaterial).defines!.FINE }
        }
        const pace = mesh.userData.pace as Record<'uStep' | 'uTrunk' | 'uKneel' | 'uGone', { value: number }>
        pace.uStep.value = metres / (mesh.scale.x / 100); pace.uTrunk.value = trunk; pace.uKneel.value = kneel; pace.uGone.value = empty
      }, uniforms: { ...uniforms, uScale: airUniforms.uScale, uBurn: fireMaterial.uniforms.uBurn },
      flash() { if (hushed) return; flash = 1; if (!gone) options.onThunder?.() },
      sound, hush(on) { hushed = on }, splash: (power) => { if (!still && !hushed) lens.splash(power) }, lens: (l) => { if (!still && !hushed) lens.touch(l) }, shake(power) { if (!still && !hushed) tremble = Math.max(tremble, power) }, sun(dim) { dimmed = dim },
      look(x, y, z, zoom, yaw, pitch, pace = 1.5) {
        if (still || build < 1 || performance.now() - view.touched < 2500) return
        view.lookTo.set(x, y, z); view.zoomTo = zoom; view.pace = pace
        if (yaw !== undefined) view.yawTo = yaw
        if (pitch !== undefined) view.pitchTo = pitch
      },
    })
    begin()
    show.grain(fine); findWater(pieces)
    scene.add(stage)
    shadowsDue = 2
  }

  /** Put the story at its first moment, or at the one that is worth a picture. */
  function begin() {
    story = 0; covering = false
    if (!show) return
    if (!still) { show.update(0, 0, true); return }
    // Bodies that bend are followed step by step, so the picture is one that could have happened.
    for (let t = 0; t < show.still; t += .05) show.update(t, .05, true)
    story = show.still
  }

  /* The names, written once on one picture and cut out as leaves. */
  const leafShape = new Shape()
  leafShape.moveTo(-1.5, 0); leafShape.bezierCurveTo(-1, .18, -.72, .5, -.05, .46); leafShape.bezierCurveTo(.62, .42, 1, .12, 1.5, .03)
  leafShape.bezierCurveTo(1, -.06, .66, -.44, .02, -.46); leafShape.bezierCurveTo(-.66, -.47, -1.02, -.2, -1.5, 0)
  const leafGeometry = new ShapeGeometry(leafShape, 9)
  let names: CanvasTexture | null = null
  const CELL = [400, 240]
  function writeNames() {
    const c = document.createElement('canvas')
    c.width = CELL[0] * 5; c.height = CELL[1] * 5
    const g = c.getContext('2d')!
    options.names.forEach((n, i) => {
      const x = (i % 5) * CELL[0], y = Math.floor(i / 5) * CELL[1], cx = x + CELL[0] / 2, gold = lit.has(i)
      const fill = g.createLinearGradient(x, y, x, y + CELL[1])
      fill.addColorStop(0, gold ? '#b9852c' : '#1d6a55'); fill.addColorStop(1, gold ? '#7c5212' : '#0b3b32')
      g.fillStyle = fill; g.fillRect(x, y, CELL[0], CELL[1])
      g.strokeStyle = 'rgba(244,214,140,.34)'; g.lineWidth = 2
      for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + 24, cx * 0 + y + 120); g.quadraticCurveTo(cx, y + 120 + d * 84, x + 376, y + 118); g.stroke() }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff1cf'
      let size = 54
      do { g.font = `700 ${size}px Merriweather, Georgia, serif`; size -= 2 } while (g.measureText(n.en).width > 262)
      g.fillText(n.en, cx, y + 108)
      g.font = '700 32px Amiri, serif'; g.fillStyle = '#f0cf86'; g.fillText(n.ar, cx, y + 160)
    })
    names?.dispose()
    names = new CanvasTexture(c)
    names.colorSpace = SRGBColorSpace; names.anisotropy = 4
    leafFace.map = names; leafFace.needsUpdate = true
  }
  const leafFace = new MeshBasicMaterial({ side: DoubleSide, fog: false })
  const leafEdge = new MeshBasicMaterial({ color: 0xd9a441, side: DoubleSide, fog: false })
  function hangLeaves() {
    writeNames()
    LEAVES.forEach(([x, y, z], i) => {
      const face = leafGeometry.clone(), at = face.getAttribute('position'), uv = face.getAttribute('uv')
      for (let k = 0; k < at.count; k++) uv.setXY(k, ((i % 5) + (at.getX(k) + 1.5) / 3) / 5, 1 - (Math.floor(i / 5) + (1 - (at.getY(k) + .9) / 1.8)) / 5)
      const leaf = new Mesh(face, leafFace), edge = new Mesh(leafGeometry, leafEdge)
      edge.scale.set(1.045, 1.13, 1); edge.position.z = -.03
      leaf.add(edge)
      leaf.position.set(x, y, z)
      leaf.rotation.x = -.06
      leaves.push(leaf); tree.add(leaf)
    })
  }

  /* Where the ground is, so the view never sinks into it. */
  const GRID = 48, STEP = 2.5
  const floor = new Float32Array(GRID * GRID)
  function readGround(pieces: Piece[]) {
    floor.fill(Infinity)
    const land = pieces.find((x) => x.name === 'land')
    if (!land) { floor.fill(0); return }
    const pos = land.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const cx = Math.floor((pos.getX(i) * 100 + land.at.x) / STEP + GRID / 2), cz = Math.floor((pos.getZ(i) * 100 + land.at.z) / STEP + GRID / 2)
      if (cx >= 0 && cz >= 0 && cx < GRID && cz < GRID) { const k = cz * GRID + cx; floor[k] = Math.min(floor[k], pos.getY(i) * 100 + land.at.y) }
    }
    for (let pass = 0; pass < 6; pass++) {
      for (let k = 0; k < floor.length; k++) {
        if (floor[k] !== Infinity) continue
        const around = [k - 1, k + 1, k - GRID, k + GRID].map((q) => floor[q]).filter((v) => v !== undefined && v !== Infinity)
        if (around.length) floor[k] = around.reduce((a, b) => a + b, 0) / around.length
      }
    }
  }
  function groundAt(x: number, z: number) {
    const fx = clamp(x / STEP + GRID / 2 - .5, 0, GRID - 1.01), fz = clamp(z / STEP + GRID / 2 - .5, 0, GRID - 1.01)
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, at = (a: number, b: number) => { const q = floor[b * GRID + a]; return q === Infinity ? 0 : q }
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
  }

  /* A ray of light stands where the story happened. Nobody is ever drawn. */
  const rayMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uTime: uniforms.uTime, uPower: { value: 0 } },
    vertexShader: 'varying vec3 n; varying vec3 e; varying float h; varying vec3 q; void main(){ h = uv.y; q = position; vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 n; varying vec3 e; varying float h; varying vec3 q; uniform float uTime, uPower;
      void main(){ float core = pow(abs(dot(n, e)), 2.6); float a = atan(q.x, q.z);
        float shafts = .72 + .28 * sin(a * 7. + uTime * .5) * sin(a * 4. - uTime * .35);
        float k = core * shafts * pow(1. - h, 1.25) * smoothstep(0., .03, h) * uPower;
        gl_FragColor = vec4(vec3(1., .86, .56) * k, k);
        #include <colorspace_fragment>
      }`,
  })
  const ray = new Group()
  const shaft = new Mesh(new CylinderGeometry(1.5, .6, 30, 28, 1, true), rayMaterial), core = new Mesh(new CylinderGeometry(.55, .2, 30, 20, 1, true), rayMaterial)
  shaft.position.y = core.position.y = 15
  const sparks = new BufferGeometry()
  const sparkSeeds = new Float32Array(70 * 3).map(() => Math.random())
  sparks.setAttribute('position', new BufferAttribute(sparkSeeds, 3))
  const sparkMaterial = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: uniforms.uTime, uPower: rayMaterial.uniforms.uPower, uScale: airUniforms.uScale },
    vertexShader: `uniform float uTime, uScale; varying float a; void main(){ float h = fract(position.y + uTime * (.03 + position.x * .05)); float t = position.z * 6.28 + uTime * (.3 + position.x * .5); float r = .25 + position.x * 1.1 * (1. - h * .5);
      a = smoothstep(0., .08, h) * (1. - h); vec4 m = modelViewMatrix * vec4(cos(t) * r, h * 9., sin(t) * r, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(uScale * (1. + position.x * 2.) * 46. / max(-m.z, 1.), 40.); }`,
    fragmentShader: 'varying float a; uniform float uPower; void main(){ float k = pow(max(1. - length(gl_PointCoord - .5) * 2., 0.), 2.) * a * min(uPower * 2., 1.); gl_FragColor = vec4(vec3(1., .88, .6) * k, k); }',
  })
  const sparkle = new Points(sparks, sparkMaterial)
  sparkle.frustumCulled = shaft.frustumCulled = core.frustumCulled = false
  ray.add(shaft, core, sparkle)
  scene.add(ray)
  function setRay(p: Place) {
    ray.visible = !!p.ray
    if (p.ray) ray.position.set(...p.ray)
  }

  /* Birds are one small shape, drawn many times. */
  const birdShape = new BufferGeometry()
  birdShape.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, .5, 0, 0, -.5, .95, .1, -.1, 0, 0, .5, -.95, .1, -.1, 0, 0, -.5]), 3))
  const birdMaterial = new ShaderMaterial({
    side: DoubleSide, uniforms: { uTime: uniforms.uTime, uColor: { value: new Color() } },
    vertexShader: `uniform float uTime; void main(){ vec3 q = position; float s = instanceMatrix[3][0] * .7 + instanceMatrix[3][2]; q.y += abs(q.x) * sin(uTime * (7. + fract(s) * 3.) + s) * .75 * smoothstep(-.4, .6, sin(uTime * .8 + s)); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(q, 1.); }`,
    fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.);\n#include <colorspace_fragment>\n }',
  })
  const birds = new InstancedMesh(birdShape, birdMaterial, 16)
  birds.frustumCulled = false
  scene.add(birds)
  const matrix = new Matrix4()
  let flying = false
  function dressSky(p: Place) {
    skyUniforms.cloud.value = p.id === 'ibrahim-stars' || p.sky === 'cave' || p.sky === 'deep' ? 0 : p.sky === 'storm' ? 1.25 : p.sky === 'night' ? .22 : .5   // nothing may cover the moon
    skyUniforms.cloudDark.value = p.sky === 'storm' ? 1 : 0
    flying = p.sky === 'day' || p.sky === 'dawn' || p.sky === 'dusk'
    birds.visible = flying
    birdMaterial.uniforms.uColor.value.set(p.sky === 'dusk' ? 0x3a2b3d : 0x46515a)
  }
  function moveSky(t: number) {
    if (flying) {
      for (let i = 0; i < 16; i++) {
        const flock = i < 9 ? 0 : 1, row = flock ? i - 9 : i, side = row % 2 ? 1 : -1, back = Math.ceil(row / 2)
        const a = -(t * .07 + flock * 2.6) + back * .045, d = 30 + flock * 9 + side * back * 1.3
        matrix.makeRotationY(-a + Math.PI).scale(point.setScalar(.8)).setPosition(Math.cos(a) * d, 17 + flock * 5 + Math.sin(t * .4 + i) * .5, Math.sin(a) * d)
        birds.setMatrixAt(i, matrix)
      }
      birds.instanceMatrix.needsUpdate = true
    }
  }

  /* Lightning: a forked line, a flash on the ground, and the sound after it. */
  const bolt = new Mesh(new PlaneGeometry(1, 1, 1, 14), new MeshBasicMaterial({ color: 0xe9f1ff, fog: false, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }))
  bolt.visible = false; bolt.frustumCulled = false
  scene.add(bolt)
  let flash = 0, strikeAt = 4
  function storm(dt: number, t: number) {
    flash = Math.max(0, flash - dt * 2.6)
    if (place?.sky === 'storm' && weatherOn && build >= 1 && t > strikeAt) {
      strikeAt = t + (place.id === 'nuh-flood' ? 2.2 + Math.random() * 4 : 5 + Math.random() * 8)
      flash = 1
      const a = view.baseYaw + Math.PI + (Math.random() - .5) * 1.6, d = 60 + Math.random() * 20, pos = bolt.geometry.getAttribute('position')
      let x = 0
      for (let i = 0; i <= 14; i++) { if (i) x += (Math.random() - .5) * 5; const w = .34 * (1 - i / 17); pos.setXYZ(i * 2, x - w, 46 - i * 3.3, 0); pos.setXYZ(i * 2 + 1, x + w, 46 - i * 3.3, 0) }
      pos.needsUpdate = true
      bolt.position.set(Math.sin(a) * d, 0, Math.cos(a) * d); bolt.rotation.y = a
      setTimeout(() => { if (!gone) options.onThunder?.() }, 500 + Math.random() * 900)
    }
    bolt.visible = flash > .35
    ;(bolt.material as MeshBasicMaterial).opacity = flash
    uniforms.uFlash.value = flash ** 2
    skyUniforms.flash.value = flash ** 2 * (Math.sin(t * 60) > -.4 ? 1 : .3)
  }

  /* Still water gives back what stands over it: the scene, seen from under its surface. */
  let mirror: WebGLRenderTarget | null = null, mirrorAt: number | null = null
  const under = new PerspectiveCamera(), plane = new Plane(), cut = new Vector4(), corner = new Vector4(), aim = new Vector3()
  function findWater(pieces: Piece[]) {
    mirrorAt = null
    const water = pieces.find((x) => x.name === 'water')
    if (!water || place?.sky === 'deep') return
    if (uniforms.uSwell.value > 0) { mirrorAt = 0; return }      // a heaving sea gives back broken pieces of what floats on it
    const pos = water.geometry.getAttribute('position'), idx = water.geometry.getIndex()!, heights = new Map<number, number>()
    for (let i = 0; i < idx.count; i += 3) {
      const [a, b, c] = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]
      const size = Math.abs((pos.getX(b) - pos.getX(a)) * (pos.getZ(c) - pos.getZ(a)) - (pos.getX(c) - pos.getX(a)) * (pos.getZ(b) - pos.getZ(a))) * 5000
      const k = Math.round((pos.getY(a) * 100 + water.at.y) * 20) / 20
      heights.set(k, (heights.get(k) ?? 0) + size)
    }
    const [best] = [...heights].sort((a, b) => b[1] - a[1])
    if (best && best[1] > 12) mirrorAt = best[0]
  }
  function reflect() {
    uniforms.uMirrorOn.value = 0
    if (!mirror || mirrorAt === null || camera.position.y < mirrorAt + .1 || (still && uniforms.uSwell.value > 0 && quality === 'low')) return
    const y = mirrorAt
    under.position.set(camera.position.x, 2 * y - camera.position.y, camera.position.z)
    camera.getWorldDirection(aim)
    under.up.set(0, 1, 0).applyQuaternion(camera.quaternion); under.up.y *= -1
    under.lookAt(under.position.x + aim.x, under.position.y - aim.y, under.position.z + aim.z)
    under.updateMatrixWorld(); under.projectionMatrix.copy(camera.projectionMatrix)
    uniforms.uMirrorAt.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse)
    // Cut away whatever lies below the water, so that only what is above is seen in it.
    plane.normal.set(0, 1, 0); plane.constant = -y + .02; plane.applyMatrix4(under.matrixWorldInverse)
    cut.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const m = under.projectionMatrix.elements
    corner.set((Math.sign(cut.x) + m[8]) / m[0], (Math.sign(cut.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14])
    cut.multiplyScalar(2 / cut.dot(corner))
    m[2] = cut.x; m[6] = cut.y; m[10] = cut.z + 1; m[14] = cut.w
    const hidden = [air, ...stage.children.filter((o) => o instanceof Mesh && (o.material === sea || o.material === wall))].filter((o) => o.visible)
    hidden.forEach((o) => { o.visible = false })
    const due = renderer.shadowMap.needsUpdate
    uniforms.uMirror.value = null      // what is being drawn cannot be looked at
    renderer.shadowMap.needsUpdate = false
    renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, under); renderer.setRenderTarget(null)
    renderer.shadowMap.needsUpdate = due
    hidden.forEach((o) => { o.visible = true })
    uniforms.uMirror.value = mirror.texture; uniforms.uMirrorOn.value = .94
  }

  /* drawing */
  /** Where the floor is a mirror, the mirror is drawn finely. */
  const sharp = () => (uniforms.uClear.value > 0 ? (spared < 1 ? .8 : .42) : .5)
  let ratio = 1, spared = 0
  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    const freeW = Math.max(200, w - inset.left), freeH = Math.max(200, h - inset.bottom)
    const aspect = freeW / freeH
    // Narrow screens get a taller view, so the whole subject still fits across.
    const tall = 38 * Math.PI / 180
    const v = clamp(2 * Math.atan(Math.tan(tall / 2) * Math.max(1, 1.32 / aspect)), tall, 1.25)
    camera.fov = v * 180 / Math.PI
    camera.aspect = aspect
    camera.setViewOffset(freeW, freeH, -inset.left, 0, w, h)
    camera.updateProjectionMatrix()
    airUniforms.uScale.value = ratio * freeH / 700
    film?.size(Math.round(w * ratio), Math.round(h * ratio))
    mirror?.setSize(Math.round(w * ratio * sharp()), Math.round(h * ratio * sharp()))
    draw()
  }
  /** Leave work out on a device that cannot keep up: first the mirror, then the grain, then the film. */
  /** Where the floor itself is the mirror it is never left out, only drawn smaller. */
  function hangMirror() {
    const wanted = spared < 1 || uniforms.uClear.value > 0
    if (wanted && !mirror) mirror = new WebGLRenderTarget(4, 4, { type: HalfFloatType })
    else if (!wanted && mirror) { mirror.dispose(); mirror = null; uniforms.uMirror.value = null; uniforms.uMirrorOn.value = 0 }
  }
  function spare(level: number) {
    spared = level
    if (level < 3 && !film) film = makeFilm(renderer, lens.uniforms, uniforms.uNoise)
    if (level >= 3) { film?.dispose(); film = null }
    skyUniforms.uFilm.value = film ? 1 : 0
    hangMirror()
    const wants = level < 2
    if (wants !== fine) { fine = wants; [...solids, ...coats].forEach((m) => { if (fine) m.defines!.FINE = ''; else delete m.defines!.FINE; m.needsUpdate = true }); show?.grain(fine) }
  }
  function applyQuality() {
    const dpr = window.devicePixelRatio || 1
    ratio = Math.min(dpr, quality === 'low' ? 1 : quality === 'medium' ? 1.4 : 1.8)
    spare(quality === 'low' ? 3 : 0)
    renderer.shadowMap.enabled = quality !== 'low'
    sun.castShadow = quality !== 'low'
    const size = quality === 'high' ? 2048 : 1024
    if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null }
    ;[...materials, ...coats].forEach((m) => { m.needsUpdate = true })
    shadowsDue = 2
    resize()
  }

  let last = performance.now(), slow = 0, count = 0, raf = 0, strain = -1
  function step(time: number) {
    raf = 0
    if (gone) return
    const real = clamp((time - last) / 1000, 0, 1), dt = Math.min(.1, real)
    last = time
    if (!still) uniforms.uTime.value += dt
    // On a struggling device, draw fewer pixels; if that is not enough, stop
    // the constant motion and draw only when the visitor moves the view.
    if (!still && view.intro >= 1) {
      slow += real; count++
      if (slow > 1.5 && count > 3) {
        const frame = slow / count
        slow = 0; count = 0
        // One bad second may be anything; two in a row mean the device cannot keep up.
        strain = frame > .042 ? strain + 1 : 0
        if (strain > 1) {
          strain = 0
          if (ratio > 1.1) { ratio = Math.max(1, ratio * .8); resize() }
          else if (spared < 3) { spare(frame > .1 ? 3 : spared + 1); resize() }
          else if (ratio > .7) { ratio = Math.max(.7, ratio * (frame > .1 ? .5 : .8)); resize() }
          else if (frame > .1) options.onSlow?.()
        }
      }
    }
    if (build !== buildTo) { build = buildTo > build ? Math.min(buildTo, build + dt * buildSpeed) : Math.max(buildTo, build - dt * buildSpeed); setAir(weatherOn ? clamp(build * 3 - 2, 0, 1) : 0) }
    if (veil !== veilTo) veil = veilTo > veil ? Math.min(veilTo, veil + dt * 1.7) : Math.max(veilTo, veil - dt * .75)
    uniforms.uBuild.value = build
    if (show && !still && build >= 1 && buildTo === 1) {
      const name = skyName()
      story += dt
      if (show.storied && story > show.length) {
        if (show.seamless) story -= show.length
        else if (!covering) { covering = true; veilTo = 1 }
        else if (veil >= 1) { begin(); veilTo = 0 }
      }
      // The ground light follows what moves, at half the pace of the picture.
      if (show.update(story, dt, false) && ++frames % (quality === 'high' ? 2 : 4) === 0) shadowsDue = Math.max(shadowsDue, 1)
      const air = show.sky?.(story).air
      if (air !== undefined && weatherOn) airUniforms.uFade.value = air
      if (skyName() !== name) skyMix = 0
      else if (show.sky && skyMix >= 1) paintSky(.03)
    }
    storm(dt, uniforms.uTime.value)
    if (!still) lens.step(dt, build >= 1 && weatherOn ? show?.sky?.(story).air ?? 1 : 0, place?.id === 'ibrahim-fire' ? clamp(fireMaterial.uniforms.uBurn.value / 1.4, 0, 1) : 1)
    if (skyMix < 1) { skyMix = Math.min(1, skyMix + dt * .9); shadowsDue = Math.max(shadowsDue, 1) }
    paintSky(still ? 1 : skyMix < 1 ? .09 : 0)
    if (turning && !still && !pointers.size && !place?.inside && !show?.facing && build >= 1 && performance.now() - view.touched > 3500) { const d = dt * .055; view.yaw += d; view.yawTo += d }
    draw(dt)
    if (!still || skyMix < 1 || build !== buildTo || veil !== veilTo || view.look.distanceToSquared(view.lookTo) > .0004 || Math.abs(view.yaw - view.yawTo) + Math.abs(view.pitch - view.pitchTo) + Math.abs(view.zoom - view.zoomTo) > .001) schedule()
  }
  function schedule() { if (!raf && !gone && !document.hidden) { raf = requestAnimationFrame(step) } }
  function wake() { last = performance.now(); schedule() }

  function draw(dt = .016) {
    const t = uniforms.uTime.value
    if (view.intro < 1) view.intro = clamp((performance.now() - view.introAt) / 5200, 0, 1)
    // Quick under the hand, slow and heavy when the story moves it.
    const k = still ? 1 : 1 - Math.exp(-dt * (performance.now() - view.touched < 2600 ? 6 : view.pace))
    view.look.lerp(view.lookTo, k)
    view.yaw += (view.yawTo - view.yaw) * k; view.pitch += (view.pitchTo - view.pitch) * k; view.zoom += (view.zoomTo - view.zoom) * k
    const e = 1 - ease(view.intro)
    const idle = still ? 0 : Math.min(1, Math.max(0, (performance.now() - view.touched) / 4000 - 1))
    const yaw = view.baseYaw + view.yaw + e * 1.1 + (place?.inside || show?.facing || !turning ? Math.sin(t * .11) * .05 * idle : 0)
    const pitch = clamp(view.basePitch + view.pitch + e * .16 + Math.sin(t * .08) * .012 * idle, Math.min(.02, view.basePitch - .45), 1.3)
    const d = view.base * view.zoom * (1 + e * .5)
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d).add(view.look)
    // Stay above the ground, gliding over hills instead of jumping.
    const rough = uniforms.uSwell.value
    // No wave may stand between the camera and what it looks at.
    const clear = (f: number, free: number) => (swellAt(mix(camera.position.x, view.look.x, f), mix(camera.position.z, view.look.z, f), t, rough) + free - view.look.y * f) / (1 - f)
    const want = rough > .3 ? Math.max(clear(0, 2.2), clear(.1, 1.6), clear(.2, 1.1), clear(.3, .9), clear(.4, .6), clear(.52, .2)) : groundAt(camera.position.x, camera.position.z) * build + .75
    view.low += (want - view.low) * Math.min(1, k * (rough > .3 && want > view.low ? 4 : 1.5))
    camera.position.y = Math.max(camera.position.y, view.low, .35)
    camera.lookAt(view.look)
    if (!still) {
      // A hand holds this camera: a blow shakes it, and a rough sea rolls it.
      const roll = rough > .3 ? Math.sin(t * .7) * .022 * Math.min(rough, 3) + Math.sin(t * 1.9) * .006 : 0
      if (tremble > .004) { const s = tremble * tremble * .05; camera.position.x += Math.sin(t * 47) * s * 3; camera.position.y += Math.abs(Math.sin(t * 39)) * s * 3; camera.rotateX(Math.sin(t * 53) * s * .4); tremble *= Math.exp(-dt * 2.2) }
      if (roll) camera.rotateZ(roll)
    }
    dome.position.copy(camera.position)
    moveSky(t)
    if (leaves.length) {
      // The tree keeps its names toward the visitor while the land turns around it.
      tree.rotation.y = yaw
      const grown = 1 - (1 - clamp(build * 1.15, 0, 1)) ** 3
      tree.scale.setScalar(Math.max(.02, grown))
      leaves.forEach((m, i) => {
        const on = clamp(build * 2.6 - 1.2 - i * .016, 0, 1), back = 1 + 2.2 * (on - 1) ** 3 + 1.2 * (on - 1) ** 2
        m.scale.setScalar(Math.max(.001, back * (i === hover ? 1.16 : 1)) * LEAF_SIZE)
        m.rotation.z = Math.sin(t * .8 + i * 1.7) * .035; m.rotation.y = Math.sin(t * .6 + i) * .07
      })
    }
    for (const m of moving) {
      const s = m.mesh
      if (m.kind === 'bob') { s.position.y = m.y + Math.sin(t * .9) * .12 * (1 + now.sea * 6); s.rotation.z = Math.sin(t * .7) * (.02 + now.sea * .16); s.rotation.x = Math.cos(t * .55) * (.015 + now.sea * .09) }
      else if (m.kind === 'orbit') { s.rotation.y = t * .16; s.position.y = m.y + Math.sin(t * .5) * .4 }
      else if (m.kind === 'drift') s.position.x = m.x + Math.sin(t * .05) * 5
      else if (m.kind === 'swim') { s.position.x = m.x + Math.sin(t * .16) * 1.6; s.position.y = m.y + Math.sin(t * .4) * .35; s.rotation.z = Math.sin(t * .4 + 1) * .04; s.rotation.y = Math.sin(t * .16 + 1.5) * .12 }
      else if (m.kind === 'hover') { s.position.y = m.y + Math.sin(t * 1.6) * .22; s.position.x = m.x + Math.sin(t * .5) * .3 }
      else if (m.kind === 'peck') s.rotation.z = Math.max(0, Math.sin(t * 2.6)) ** 6 * .5 * (Math.sin(t * .4) > 0 ? 1 : .1)
      else if (m.kind === 'walk') { s.rotation.y = -t * .035; s.position.y = m.y + Math.abs(Math.sin(t * 2.4)) * .05 }
      else if (m.kind === 'sail') { s.rotation.y = t * .018; s.position.y = m.y + Math.sin(t * .8) * .14 }
      else if (m.kind === 'spin') s.rotation.y = t * .5
      else if (m.kind === 'march') s.position.x = m.x + Math.sin(t * .12) * 3.2
      else if (m.kind === 'whale') s.position.y = m.y + Math.sin(t * .35) * .8 - .3
    }
    if (shadowsDue > 0 && renderer.shadowMap.enabled) { renderer.shadowMap.needsUpdate = true; shadowsDue-- }
    reflect()
    // A sudden approach blurs the edges of the picture, as a film camera would.
    const pace = still || dt <= 0 ? 0 : Math.abs(d - lastFar) / d / dt
    lastFar = d; smear += (clamp(pace * .05 - .004, 0, .05) - smear) * .2
    if (film) film.draw(scene, camera, uniforms.uSunAt.value, uniforms.uSunTint.value, place?.inside || place?.sky === 'storm' ? 0 : .34 + now.stars * .1, t, smear)
    else renderer.render(scene, camera)
  }
  let lastFar = 1, smear = 0

  /* touch, mouse, wheel */
  const pointers = new Map<number, { x: number; y: number }>()
  let travel = 0, spread = 0, tapAt = 0, sliding = false, mid = { x: 0, y: 0 }
  function turn(yaw: number, pitch: number, zoom = 0) {
    const l = limits()
    view.yawTo = clamp(view.yawTo + yaw, -l.yaw, l.yaw)
    if (view.intro < 1 && (yaw || pitch || zoom)) view.introAt -= 400
    view.pitchTo = clamp(view.pitchTo + pitch, -l.down, l.up)
    view.zoomTo = clamp(view.zoomTo * (1 + zoom), l.near, l.far)
    view.touched = performance.now()
    wake()
  }
  /** Move the point the view turns around, staying near the place. */
  function roam(forward: number, side: number) {
    const a = view.baseYaw + view.yaw, l = limits()
    view.lookTo.x += -Math.sin(a) * forward + Math.cos(a) * side
    view.lookTo.z += -Math.cos(a) * forward - Math.sin(a) * side
    const dx = view.lookTo.x - view.home.x, dz = view.lookTo.z - view.home.z, d = Math.hypot(dx, dz)
    if (d > l.roam) { view.lookTo.x = view.home.x + dx / d * l.roam; view.lookTo.z = view.home.z + dz / d * l.roam }
    const far = Math.min(1, Math.hypot(view.lookTo.x - view.home.x, view.lookTo.z - view.home.z) / 7)
    view.lookTo.y = view.home.y * (1 - far) + (groundAt(view.lookTo.x, view.lookTo.z) + 1.3) * far
    view.touched = performance.now()
    wake()
  }
  /** Double tap: go and look at whatever is there. */
  function approach(x: number, y: number) {
    const box = canvas.getBoundingClientRect()
    point.set(0, 0, 0)
    const nx = (x - inset.left) / Math.max(1, box.width - inset.left) * 2 - 1, ny = 1 - y / Math.max(1, box.height - inset.bottom) * 2
    const way = new Vector3(nx, ny, .5).unproject(camera).sub(camera.position).normalize()
    let t = 2
    for (; t < 70; t += .5) { point.copy(camera.position).addScaledVector(way, t); if (point.y < groundAt(point.x, point.z) + .2) break }
    if (t >= 70) return turn(0, 0, -.35)
    const l = limits(), dx = point.x - view.home.x, dz = point.z - view.home.z, d = Math.hypot(dx, dz), f = d > l.roam ? l.roam / d : 1
    view.lookTo.set(view.home.x + dx * f, groundAt(point.x, point.z) + 1, view.home.z + dz * f)
    view.zoomTo = clamp(Math.min(view.zoomTo, 7 / view.base), l.near, l.far)
    view.touched = performance.now() + 4000
    wake()
  }
  function lanternAt(x: number, y: number): number {
    if (!leaves.length || build < .9) return -1
    const box = canvas.getBoundingClientRect()
    let best = -1, near = 1
    leaves.forEach((m, i) => {
      m.getWorldPosition(point)
      const size = box.height / (2 * Math.tan(camera.fov * Math.PI / 360) * point.distanceTo(camera.position)) * (box.height - inset.bottom) / box.height
      point.project(camera)
      // Measured as a leaf: wide, not tall.
      const d = Math.hypot(((point.x + 1) / 2 * box.width - x) / Math.max(20, size * 1.5), ((1 - point.y) / 2 * box.height - y) / Math.max(15, size * .55))
      if (d < near) { near = d; best = i }
    })
    if (best < 0) {
      // The things standing around the tree belong to prophets too.
      near = 30
      MARKS.forEach((at, i) => {
        point.set(at[0], at[1] + 1, at[2]).project(camera)
        if (point.z > 1) return
        const d = Math.hypot((point.x + 1) / 2 * box.width - x, (1 - point.y) / 2 * box.height - y)
        if (d < near) { near = d; best = i }
      })
    }
    return best
  }
  const local = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
  const down = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, local(e)); if (pointers.size === 1) { travel = 0; sliding = e.button === 2 || e.shiftKey }
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; spread = Math.hypot(a.x - b.x, a.y - b.y); mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }
  const reach = () => view.base * view.zoom * .0016
  const move = (e: PointerEvent) => {
    const p = local(e), was = pointers.get(e.pointerId)
    if (!was) {
      const i = lanternAt(p.x, p.y)
      if (i !== hover) { hover = i; canvas.style.cursor = i >= 0 ? 'pointer' : ''; options.onHover(i, p.x, p.y); wake() }
      return
    }
    pointers.set(e.pointerId, p)
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], s = Math.hypot(a.x - b.x, a.y - b.y)
      if (spread) turn(0, 0, (spread - s) * .004)
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      roam((m.y - mid.y) * reach(), -(m.x - mid.x) * reach())
      spread = s; mid = m; travel = 99
      return
    }
    travel += Math.abs(p.x - was.x) + Math.abs(p.y - was.y)
    if (travel > 5 && sliding) roam((p.y - was.y) * reach(), -(p.x - was.x) * reach())
    else if (travel > 5) turn(-(p.x - was.x) * .004, (p.y - was.y) * .003)
  }
  const up = (e: PointerEvent) => {
    if (pointers.delete(e.pointerId) && travel <= 5 && e.type === 'pointerup') {
      const p = local(e), i = lanternAt(p.x, p.y)
      if (i >= 0) { const at = MARKS[i]; if (at && !still) { view.lookTo.set(at[0], at[1] + 2, at[2]); view.zoomTo = .5; view.touched = performance.now() + 4000 } options.onLantern(i) }
      else if (e.timeStamp - tapAt < 340) { tapAt = 0; approach(p.x, p.y) }
      else tapAt = e.timeStamp
    }
  }
  const wheel = (e: WheelEvent) => { e.preventDefault(); turn(0, 0, clamp(e.deltaY * .0009, -.12, .12)) }
  const lost = (e: Event) => { e.preventDefault(); options.onLost() }
  const noMenu = (e: Event) => e.preventDefault()
  canvas.addEventListener('contextmenu', noMenu)
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('wheel', wheel, { passive: false }); canvas.addEventListener('webglcontextlost', lost)
  document.addEventListener('visibilitychange', wake)
  const watch = new ResizeObserver(resize)
  watch.observe(canvas)
  applyQuality()

  return {
    async go(next) {
      const mine = ++ticket
      const file = load(next.id)
      const first = !place
      if (!first && !still) {
        // The old place sinks back into the dust before the new one rises from it.
        buildTo = 0; buildSpeed = 1.25; veilTo = 1; wake()
        await Promise.all([file, new Promise((r) => setTimeout(r, 950))])
      }
      const pieces = await file
      if (gone || mine !== ticket) return
      place = next
      hover = -1
      for (const k of files.keys()) if (files.size > 6 && k !== 'tree' && k !== next.id) { files.delete(k); break }
      raise(next, pieces)
      frame(next)
      build = still ? 1 : 0; buildTo = 1; buildSpeed = next.id === 'tree' ? .34 : .42
      veil = first || still ? 0 : 1; veilTo = 0
      uniforms.uBuild.value = build
      flash = 0; strikeAt = uniforms.uTime.value + 4
      skyMix = 0
      paintSky(1); skyMix = 1
      setAir(weatherOn ? build : 0)
      if (first) resize()
      last = performance.now(); count = 0; slow = 0; strain = -1
      draw(); schedule()
    },
    warm(next) { load(next.id).catch(() => { /* it will be tried again when opened */ }) },
    setLight(next) { light = next; skyMix = 0; shadowsDue = 2; wake() },
    setWeather(on) { weatherOn = on; setAir(on ? 1 : 0); uniforms.uWind.value = on ? 1 : .25; wake() },
    storied: () => !!show?.storied,
    replay() { if (show && !still) { covering = true; story = show.length + 1; veilTo = 1; if (show.seamless) { begin(); veilTo = 0 } wake() } },
    seek(seconds) { if (!show) return; begin(); while (story < seconds) { const d = Math.min(.05, seconds - story); story += d; show.update(story, d, true) } skyMix = 0; wake() },
    setQuality(next) { quality = next; applyQuality(); setAir(weatherOn ? 1 : 0); wake() },
    setStill(on) { still = on; if (on) { lens.enter(''); view.intro = 1; build = buildTo; veil = veilTo; uniforms.uBuild.value = build; setAir(weatherOn ? build : 0) } if (place) begin(); shadowsDue = 2; wake() },
    setLit(indexes) { lit = new Set(indexes); if (leaves.length) writeNames(); wake() },
    setTurning(on) { turning = on; wake() },
    walk: roam,
    ride(yaw, zoom) { view.yawTo = yaw; view.zoomTo = zoom; view.touched = performance.now(); schedule() },
    recentre() { view.yawTo = Math.round(view.yaw / (Math.PI * 2)) * Math.PI * 2; view.pitchTo = 0; view.zoomTo = 1; view.lookTo.copy(view.home); view.touched = performance.now(); wake() },
    turn,
    setInsets(left, bottom) { if (inset.left === left && inset.bottom === bottom) return; inset = { left, bottom }; resize() },
    dispose() {
      gone = true
      show?.dispose()
      cancelAnimationFrame(raf)
      watch.disconnect()
      document.removeEventListener('visibilitychange', wake)
      canvas.removeEventListener('contextmenu', noMenu)
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('webglcontextlost', lost)
      files.forEach((job) => job.then((pieces) => pieces.forEach((p) => p.geometry.dispose())).catch(() => {}))
      files.clear()
      materials.forEach((m) => m.dispose()); coats.forEach((m) => m.dispose())
      dome.geometry.dispose(); (dome.material as Material).dispose(); airGeometry.dispose(); airMaterial.dispose(); haloMaterial.dispose(); fireMaterial.dispose()
      names?.dispose(); [leafFace, leafEdge, rayMaterial, sparkMaterial, birdMaterial].forEach((m) => m.dispose()); [leafGeometry, sparks, birdShape, shaft.geometry, core.geometry, bolt.geometry].forEach((g) => g.dispose())
      film?.dispose(); mirror?.dispose(); uniforms.uNoise.value.dispose()
      renderer.dispose()
    },
  }
}
