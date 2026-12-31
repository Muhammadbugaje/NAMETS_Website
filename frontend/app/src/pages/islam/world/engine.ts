/**
 * The prophet world engine: one place on screen at a time.
 *
 * Places are small GLB files built by art-source/prophet-world. A mesh's name
 * says how it behaves: water, glow, flame, beam, glass, and prefixes such as
 * "bob-", "orbit-" or "drift-" for things that move on their own.
 */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Fog, Group,
  HemisphereLight, InstancedMesh, InterleavedBuffer, InterleavedBufferAttribute, Material, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshPhongMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PointLight, Points, Scene, ShaderMaterial,
  SphereGeometry, Vector3, WebGLRenderer,
} from 'three'
import { assetUrl } from '../storyLoader'
import { LANTERNS, VERSION, type Place } from './places'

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
  /** Lanterns that burn gold, because their place has been explored. */
  setLit(indexes: number[]): void
  recentre(): void
  /** Turn the view with the keyboard. */
  turn(yaw: number, pitch: number, zoom?: number): void
  /** Space taken by panels, in pixels, so the subject sits in what is left. */
  setInsets(left: number, bottom: number): void
  dispose(): void
}

export interface WorldOptions {
  onLantern(index: number): void
  onHover(index: number, x: number, y: number): void
  onLost(): void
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
  deep: { top: 0x0f5a72, mid: 0x0b3e55, low: 0x072a3e, sun: 0x9fe6ee, sunAt: [.1, .95, .2], sunPower: 1.7, above: 0x5fb6c6, below: 0x0f3a48, fill: 1.25, near: 9, far: 46, stars: 0, disc: 0, sea: 0 },
}

/* ------------------------------------------------------------------ weather */
interface Air { n: number; color: number; size: number; fall: number; drift: number; wander: number; glow: boolean; shape: number; top: number; twinkle: number }
const AIR: Record<string, Air> = {
  rain: { n: 900, color: 0xcfe4f2, size: 9, fall: -17, drift: 2.4, wander: 0, glow: false, shape: 2, top: 16, twinkle: 0 },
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
const ease = (t: number) => 1 - (1 - t) ** 4

/* ------------------------------------------------------------------ files */
interface Piece { name: string; geometry: BufferGeometry; at: Vector3 }

/** Read the simple GLB files that build.py writes. */
function readGlb(data: ArrayBuffer): Piece[] {
  const view = new DataView(data)
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('Not a scene file')
  const jsonLength = view.getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, jsonLength)))
  const start = 28 + jsonLength
  return doc.nodes.map((node: { name: string; mesh: number; translation: number[] }) => {
    const prim = doc.meshes[node.mesh].primitives[0]
    const read = (i: number) => ({ ...doc.accessors[i], at: start + doc.bufferViews[doc.accessors[i].bufferView].byteOffset })
    const p = read(prim.attributes.POSITION), c = read(prim.attributes.COLOR_0), k = read(prim.indices)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new InterleavedBufferAttribute(new InterleavedBuffer(new Int16Array(data, p.at, p.count * 4), 4), 3, 0, true))
    geometry.setAttribute('color', new BufferAttribute(new Uint8Array(data, c.at, c.count * 4), 4, true))
    geometry.setIndex(new BufferAttribute(k.componentType === 5125 ? new Uint32Array(data, k.at, k.count) : new Uint16Array(data, k.at, k.count), 1))
    return { name: node.name, geometry, at: new Vector3(...node.translation) }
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
    if (files.size > 6) {
      const oldest = files.keys().next().value as string
      if (oldest !== 'tree') files.delete(oldest)
    }
  }
  return job
}

/* ------------------------------------------------------------------ engine */
export function createWorld(canvas: HTMLCanvasElement, options: WorldOptions): World {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = NeutralToneMapping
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
  const lamps = [0, 1, 2].map(() => new PointLight(0xffa85a, 0, 16, 1.6))
  scene.add(hemi, sun, sun.target, ...lamps)

  const uniforms = { uTime: { value: 0 }, uWind: { value: 1 }, uSea: { value: .06 }, uNight: { value: 0 } }

  /* Colours are stored as they look on screen; the shader makes them linear. */
  const patch = <M extends Material>(material: M, move: string, declare = ''): M => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform float uTime; uniform float uWind; uniform float uSea; uniform float uNight;\n${declare}`)
        .replace('#include <color_vertex>', '#include <color_vertex>\nfloat sway = vColor.a; vColor = vec4(pow(vColor.rgb, vec3(2.2)), 1.0);')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 w = (modelMatrix * vec4(position, 1.0)).xyz;\n${move}`)
    }
    material.customProgramCacheKey = () => move
    return material
  }
  const sways = 'transformed.xz += vec2(sin(uTime * 1.5 + w.x * .5 + w.z * .3), cos(uTime * 1.2 + w.z * .5)) * sway * uWind * .0011 * clamp(w.y * .35, 0., 2.);'
  const land = patch(new MeshLambertMaterial({ vertexColors: true, flatShading: true }), sways)
  const cloth = patch(new MeshLambertMaterial({ vertexColors: true, flatShading: true, side: DoubleSide }),
    'transformed.z += sin(uTime * 2.2 + w.x * 1.6 + w.y * 2.) * .0016 * uWind * clamp(3.4 - w.y, .2, 3.);')
  const sea = patch(new MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 70, specular: 0x8fa9b0 }),
    'transformed.y += (sin(w.x * .55 + uTime * 1.1) + sin(w.z * .7 - uTime * .9 + w.x * .2) + sin((w.x + w.z) * 1.3 + uTime * 1.6) * .4) * uSea * .01;')
  const wall = patch(new MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 40, specular: 0x24363c }),
    'transformed.x += sin(w.y * 1.4 - uTime * 2.2 + w.z * .7) * .0016; transformed.y += sin(w.z * .8 + uTime * 1.4) * .0014 * step(.5, w.y);')
  const glow = patch(new MeshBasicMaterial({ vertexColors: true, fog: false }), '')
  const flame = patch(new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .92 }),
    'transformed.x += sin(uTime * 7. + w.z * 4. + w.y * 3.) * .0011 * w.y; transformed.y *= 1. + sin(uTime * 9. + w.x * 5.) * .06;')
  const beam = patch(new MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .1, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }), '')
  const glass = patch(new MeshPhongMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: .42, shininess: 120, specular: 0xffffff, depthWrite: false }), '')
  const materials = [land, cloth, sea, wall, glow, flame, beam, glass]
  const dress = (name: string): Material =>
    name === 'water' ? sea : name === 'glow' ? glow : name === 'flame' ? flame : name === 'beam' ? beam
      : name === 'glass' ? glass : name === 'seawall' ? wall : name.startsWith('cloth') ? cloth : land

  /* sky */
  const skyUniforms = {
    top: { value: new Color() }, mid: { value: new Color() }, low: { value: new Color() }, sunColor: { value: new Color() },
    sunAt: { value: new Vector3(0, 1, 0) }, stars: { value: 0 }, disc: { value: 1 }, uTime: uniforms.uTime,
  }
  const dome = new Mesh(new SphereGeometry(300, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: skyUniforms,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sunColor, sunAt; uniform float stars, disc, uTime;
      float hash(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 v = normalize(d); float h = max(v.y, 0.);
        vec3 c = mix(low, mid, smoothstep(0., .24, h)); c = mix(c, top, smoothstep(.12, .72, h));
        float s = max(dot(v, sunAt), 0.);
        c += sunColor * (pow(s, 14.) * .16 + pow(s, 220.) * .35) * disc;
        c = mix(c, sunColor * 1.15 + .12, smoothstep(.9985, .9991, s) * disc);
        if (stars > .01) {
          vec3 q = v * 95.; vec3 cell = floor(q); float r = hash(cell);
          float near = 1. - smoothstep(.04, .34, length(fract(q) - .5));
          float band = exp(-pow(dot(v, normalize(vec3(.5, .55, -.65))) * 3.4, 2.)) * .5;
          c += near * step(.972 - band * .05, r) * (.55 + .45 * sin(uTime * (1. + r * 2.) + r * 90.)) * stars * smoothstep(.02, .3, h);
          c += vec3(.13, .15, .25) * band * stars * .5;
        }
        gl_FragColor = vec4(c, 1.);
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
  const seeds = new Float32Array(900 * 3)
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
        else if (uShape < 2.5) k = (1. - smoothstep(.02, .06, abs(q.x))) * .5 * smoothstep(.5, .2, abs(q.y));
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

  /* state */
  let place: Place | null = null
  let stage = new Group()
  let lanternGlow: InstancedMesh | null = null
  let lit = new Set<number>()
  let hover = -1
  let light: Light = 'own'
  let weatherOn = true
  let still = false
  let quality: Quality = 'medium'
  let shadowsDue = 2
  let moving: { mesh: Mesh; kind: string; y: number; x: number }[] = []
  let gone = false
  let ticket = 0
  let inset = { left: 0, bottom: 0 }
  scene.add(stage)

  /* camera: turns around the subject, within limits, and drifts when left alone */
  const view = { yaw: 0, pitch: 0, zoom: 1, yawTo: 0, pitchTo: 0, zoomTo: 1, base: 1, baseYaw: 0, basePitch: 0, look: new Vector3(), intro: 1, introAt: 0, touched: 0 }
  function frame(p: Place) {
    view.look.set(...p.look)
    const d = new Vector3(...p.eye).sub(view.look)
    view.base = d.length()
    view.baseYaw = Math.atan2(d.x, d.z)
    view.basePitch = Math.asin(d.y / view.base)
    Object.assign(view, { yaw: 0, pitch: 0, zoom: 1, yawTo: 0, pitchTo: 0, zoomTo: 1, intro: still ? 1 : 0, introAt: performance.now() })
  }
  const limits = () => (place?.id === 'tree' ? { yaw: .55, up: .35, down: .2 } : { yaw: .7, up: .55, down: .22 })

  /* colours glide from one sky to the next */
  const now = { ...SKIES.day }
  const colors = {
    top: new Color(), mid: new Color(), low: new Color(), sun: new Color(), above: new Color(), below: new Color(), sunAt: new Vector3(0, 1, 0),
  }
  let skyMix = 0
  function skyName(): string {
    const own = place?.sky ?? 'day'
    return light === 'own' || own === 'cave' || own === 'deep' ? own : light
  }
  function paintSky(t: number) {
    const s = SKIES[skyName()]
    for (const k of ['top', 'mid', 'low', 'sun', 'above', 'below'] as const) colors[k].lerp(new Color(s[k]), t)
    colors.sunAt.lerp(new Vector3(...s.sunAt).normalize(), t).normalize()
    for (const k of ['sunPower', 'fill', 'near', 'far', 'stars', 'disc', 'sea'] as const) now[k] += (s[k] - now[k]) * t
    skyUniforms.top.value.copy(colors.top); skyUniforms.mid.value.copy(colors.mid); skyUniforms.low.value.copy(colors.low)
    skyUniforms.sunColor.value.copy(colors.sun); skyUniforms.sunAt.value.copy(colors.sunAt)
    skyUniforms.stars.value = now.stars; skyUniforms.disc.value = now.disc
    fog.color.copy(colors.low).lerp(colors.mid, .35); fog.near = now.near; fog.far = now.far
    hemi.color.copy(colors.above); hemi.groundColor.copy(colors.below); hemi.intensity = now.fill * 1.75
    sun.color.copy(colors.sun); sun.intensity = now.sunPower
    sun.position.copy(colors.sunAt).multiplyScalar(55).add(sun.target.position)
    uniforms.uSea.value = now.sea
    const dark = clamp(1.6 - now.sunPower * .55 + now.stars * .5, .25, 1.4)
    haloMaterial.uniforms.uPower.value = .35 + dark * .45
    lamps.forEach((l) => { l.intensity = (l.userData.power ?? 0) * dark })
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
    const cells = new Map<string, { x: number; y: number; z: number; n: number; r: number; g: number; b: number; fire: boolean }>()
    for (const p of pieces) {
      if (p.name !== 'glow' && p.name !== 'flame') continue
      const pos = p.geometry.getAttribute('position'), col = p.geometry.getAttribute('color')
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) * 100 + p.at.x, y = pos.getY(i) * 100 + p.at.y, z = pos.getZ(i) * 100 + p.at.z
        const key = `${Math.round(x / 1.6)},${Math.round(y / 2.4)},${Math.round(z / 1.6)}`
        const c = cells.get(key) ?? { x: 0, y: 0, z: 0, n: 0, r: 0, g: 0, b: 0, fire: p.name === 'flame' }
        c.x += x; c.y += y; c.z += z; c.r += col.getX(i); c.g += col.getY(i); c.b += col.getZ(i); c.n++
        cells.set(key, c)
      }
    }
    return [...cells.values()].map((c) => ({ ...c, x: c.x / c.n, y: c.y / c.n, z: c.z / c.n, r: c.r / c.n, g: c.g / c.n, b: c.b / c.n }))
  }

  function build(p: Place, pieces: Piece[]) {
    scene.remove(stage)
    stage.traverse((o) => { if (o instanceof Points || o instanceof InstancedMesh) { o.geometry.dispose(); if (o instanceof InstancedMesh) o.dispose() } })
    stage = new Group()
    moving = []
    lanternGlow = null
    for (const piece of pieces) {
      if (piece.name.startsWith('lantern')) {
        const mesh = new InstancedMesh(piece.geometry, piece.name === 'lantern' ? land : new MeshBasicMaterial({ fog: false }), LANTERNS.length)
        LANTERNS.forEach((at, i) => mesh.setMatrixAt(i, new Matrix4().makeScale(100, 100, 100).setPosition(...at)))
        mesh.frustumCulled = false
        if (piece.name === 'lanternglow') lanternGlow = mesh
        stage.add(mesh)
        continue
      }
      const mesh = new Mesh(piece.geometry, dress(piece.name))
      mesh.scale.setScalar(100)
      mesh.position.copy(piece.at)
      mesh.frustumCulled = false
      const solid = mesh.material === land || mesh.material === cloth || mesh.material === wall
      mesh.castShadow = solid
      mesh.receiveShadow = solid || mesh.material === sea
      const kind = piece.name.split('-')[0]
      if (piece.name.includes('-') || kind === 'whale') moving.push({ mesh, kind, x: piece.at.x, y: piece.at.y })
      stage.add(mesh)
    }
    const spots = p.id === 'tree'
      ? LANTERNS.map(([x, y, z]) => ({ x, y: y - .1, z, n: 14, r: 1, g: .74, b: .36, fire: false }))
      : lampsFrom(pieces).slice(0, 90)
    if (spots.length) {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(spots.flatMap((s) => [s.x, s.y, s.z])), 3))
      g.setAttribute('tint', new BufferAttribute(new Float32Array(spots.flatMap((s) => [s.r ** 2 * .8, s.g ** 2 * .62, s.b ** 2 * .5])), 3))
      g.setAttribute('size', new BufferAttribute(new Float32Array(spots.map((s) => (s.fire ? 2.3 : 1.35))), 1))
      const halo = new Points(g, haloMaterial)
      halo.frustumCulled = false
      stage.add(halo)
    }
    // The three lamps that matter most are the ones nearest the subject.
    const near = [...spots].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).filter((s, i, all) => !all.slice(0, i).some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 3))
    lamps.forEach((l, i) => {
      const s = near[i]
      l.userData.power = s && p.sky !== 'storm' ? (s.fire ? 34 : 16) : 0
      if (s) { l.position.set(s.x, s.y + .5, s.z + .4); l.color.setRGB(1, .62 + s.g * .15, .3 + s.b * .25) }
    })
    scene.add(stage)
    paintLanterns()
    shadowsDue = 2
  }

  function paintLanterns() {
    if (!lanternGlow) return
    LANTERNS.forEach((_, i) => {
      const c = new Color(lit.has(i) ? 0xffc24a : 0xffefcf)
      if (i === hover) c.multiplyScalar(1.6)
      lanternGlow!.setColorAt(i, c)
    })
    if (lanternGlow.instanceColor) lanternGlow.instanceColor.needsUpdate = true
  }

  /* drawing */
  let ratio = 1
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
    draw()
  }
  function applyQuality() {
    const dpr = window.devicePixelRatio || 1
    ratio = Math.min(dpr, quality === 'low' ? 1 : quality === 'medium' ? 1.5 : 2)
    renderer.shadowMap.enabled = quality !== 'low'
    sun.castShadow = quality !== 'low'
    const size = quality === 'high' ? 2048 : 1024
    if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null }
    materials.forEach((m) => { m.needsUpdate = true })
    shadowsDue = 2
    resize()
  }

  let last = performance.now(), slow = 0, count = 0, raf = 0
  function step(time: number) {
    raf = 0
    if (gone) return
    const real = Math.min(1, (time - last) / 1000), dt = Math.min(.1, real)
    last = time
    if (!still) uniforms.uTime.value += dt
    // On a struggling device, draw fewer pixels; if that is not enough, stop
    // the constant motion and draw only when the visitor moves the view.
    if (!still && view.intro >= 1) {
      slow += real; count++
      if (slow > 1.5 && count > 3) {
        const frame = slow / count
        slow = 0; count = 0
        if (frame > .042) {
          if (ratio > .7) { ratio = Math.max(.7, ratio * (frame > .1 ? .5 : .8)); resize() }
          else if (frame > .1) options.onSlow?.()
        }
      }
    }
    if (skyMix < 1) { skyMix = Math.min(1, skyMix + dt * .9); paintSky(still ? 1 : .09); shadowsDue = Math.max(shadowsDue, 1) }
    draw()
    if (!still || skyMix < 1 || Math.abs(view.yaw - view.yawTo) + Math.abs(view.pitch - view.pitchTo) + Math.abs(view.zoom - view.zoomTo) > .001) schedule()
  }
  function schedule() { if (!raf && !gone && !document.hidden) { raf = requestAnimationFrame(step) } }
  function wake() { last = performance.now(); schedule() }

  function draw() {
    const t = uniforms.uTime.value
    if (view.intro < 1) view.intro = clamp((performance.now() - view.introAt) / 3600, 0, 1)
    const k = still ? 1 : .09
    view.yaw += (view.yawTo - view.yaw) * k; view.pitch += (view.pitchTo - view.pitch) * k; view.zoom += (view.zoomTo - view.zoom) * k
    const e = 1 - ease(view.intro)
    const idle = still ? 0 : Math.min(1, Math.max(0, (performance.now() - view.touched) / 4000 - 1))
    const yaw = view.baseYaw + view.yaw + e * .5 + Math.sin(t * .11) * .05 * idle
    const pitch = clamp(view.basePitch + view.pitch + e * .16 + Math.sin(t * .08) * .012 * idle, .02, 1.3)
    const d = view.base * view.zoom * (1 + e * .55)
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d).add(view.look)
    camera.position.y = Math.max(camera.position.y, .9)
    camera.lookAt(view.look)
    dome.position.copy(camera.position)
    for (const m of moving) {
      const s = m.mesh
      if (m.kind === 'bob') { s.position.y = m.y + Math.sin(t * .9) * .12 * (1 + now.sea * 6); s.rotation.z = Math.sin(t * .7) * (.02 + now.sea * .16); s.rotation.x = Math.cos(t * .55) * (.015 + now.sea * .09) }
      else if (m.kind === 'orbit') { s.rotation.y = t * .16; s.position.y = m.y + Math.sin(t * .5) * .4 }
      else if (m.kind === 'drift') s.position.x = m.x + Math.sin(t * .05) * 5
      else if (m.kind === 'swim') { s.position.x = m.x + Math.sin(t * .16) * 1.6; s.position.y = m.y + Math.sin(t * .4) * .35; s.rotation.z = Math.sin(t * .4 + 1) * .04; s.rotation.y = Math.sin(t * .16 + 1.5) * .12 }
      else if (m.kind === 'hover') { s.position.y = m.y + Math.sin(t * 1.6) * .22; s.position.x = m.x + Math.sin(t * .5) * .3 }
      else if (m.kind === 'peck') s.rotation.z = Math.max(0, Math.sin(t * 2.6)) ** 6 * .5 * (Math.sin(t * .4) > 0 ? 1 : .1)
      else if (m.kind === 'whale') s.position.y = m.y + Math.sin(t * .35) * .8 - .3
    }
    if (shadowsDue > 0 && renderer.shadowMap.enabled) { renderer.shadowMap.needsUpdate = true; shadowsDue-- }
    renderer.render(scene, camera)
  }

  /* touch, mouse, wheel */
  const pointers = new Map<number, { x: number; y: number }>()
  let travel = 0, spread = 0
  function turn(yaw: number, pitch: number, zoom = 0) {
    const l = limits()
    view.yawTo = clamp(view.yawTo + yaw, -l.yaw, l.yaw)
    view.pitchTo = clamp(view.pitchTo + pitch, -l.down, l.up)
    view.zoomTo = clamp(view.zoomTo * (1 + zoom), .5, 1.3)
    view.touched = performance.now()
    wake()
  }
  const point = new Vector3()
  function lanternAt(x: number, y: number): number {
    if (!lanternGlow) return -1
    const box = canvas.getBoundingClientRect()
    let best = -1, near = 34
    LANTERNS.forEach((at, i) => {
      point.set(...at).project(camera)
      const d = Math.hypot((point.x + 1) / 2 * box.width - x, (1 - point.y) / 2 * box.height - y)
      if (d < near) { near = d; best = i }
    })
    return best
  }
  const local = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
  const down = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, local(e)); if (pointers.size === 1) travel = 0
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; spread = Math.hypot(a.x - b.x, a.y - b.y) }
  }
  const move = (e: PointerEvent) => {
    const p = local(e), was = pointers.get(e.pointerId)
    if (!was) {
      const i = lanternAt(p.x, p.y)
      if (i !== hover) { hover = i; canvas.style.cursor = i >= 0 ? 'pointer' : ''; paintLanterns(); options.onHover(i, p.x, p.y); wake() }
      return
    }
    pointers.set(e.pointerId, p)
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], s = Math.hypot(a.x - b.x, a.y - b.y)
      if (spread) turn(0, 0, (spread - s) * .004)
      spread = s; travel = 99
      return
    }
    travel += Math.abs(p.x - was.x) + Math.abs(p.y - was.y)
    if (travel > 5) turn(-(p.x - was.x) * .004, (p.y - was.y) * .003)
  }
  const up = (e: PointerEvent) => {
    if (pointers.delete(e.pointerId) && travel <= 5 && e.type === 'pointerup') {
      const p = local(e), i = lanternAt(p.x, p.y)
      if (i >= 0) options.onLantern(i)
    }
  }
  const wheel = (e: WheelEvent) => { e.preventDefault(); turn(0, 0, clamp(e.deltaY * .0009, -.12, .12)) }
  const lost = (e: Event) => { e.preventDefault(); options.onLost() }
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
      const pieces = await load(next.id)
      if (gone || mine !== ticket) return
      const first = !place
      place = next
      hover = -1
      build(next, pieces)
      frame(next)
      skyMix = 0
      paintSky(1); skyMix = 1
      setAir(weatherOn ? 1 : 0)
      if (first) resize()
      last = performance.now(); count = 0; slow = 0
      draw(); schedule()
    },
    warm(next) { load(next.id).catch(() => { /* it will be tried again when opened */ }) },
    setLight(next) { light = next; skyMix = 0; shadowsDue = 2; wake() },
    setWeather(on) { weatherOn = on; setAir(on ? 1 : 0); uniforms.uWind.value = on ? 1 : .25; wake() },
    setQuality(next) { quality = next; applyQuality(); setAir(weatherOn ? 1 : 0); wake() },
    setStill(on) { still = on; if (on) view.intro = 1; wake() },
    setLit(indexes) { lit = new Set(indexes); paintLanterns(); wake() },
    recentre() { Object.assign(view, { yawTo: 0, pitchTo: 0, zoomTo: 1 }); wake() },
    turn,
    setInsets(left, bottom) { if (inset.left === left && inset.bottom === bottom) return; inset = { left, bottom }; resize() },
    dispose() {
      gone = true
      cancelAnimationFrame(raf)
      watch.disconnect()
      document.removeEventListener('visibilitychange', wake)
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel); canvas.removeEventListener('webglcontextlost', lost)
      files.forEach((job) => job.then((pieces) => pieces.forEach((p) => p.geometry.dispose())).catch(() => {}))
      files.clear()
      materials.forEach((m) => m.dispose())
      dome.geometry.dispose(); (dome.material as Material).dispose(); airGeometry.dispose(); airMaterial.dispose(); haloMaterial.dispose()
      renderer.dispose()
    },
  }
}
