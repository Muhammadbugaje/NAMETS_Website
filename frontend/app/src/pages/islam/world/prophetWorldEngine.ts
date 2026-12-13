/**
 * Prophet World Engine — the cinematic Three.js stage for Qisas al-Anbiya.
 *
 * A single vast world composes thirteen Blender-authored GLBs (landscape,
 * tree, ark, palace, cave, bonfire, well, whale, hoopoe, animals, clouds,
 * sun, moon). Clicking a prophet bends the world — ground ripple shader,
 * palette cross-fade, water level, weather and props — while the Tree of the
 * Prophets stays planted at the centre. No faces: light, land and objects only.
 */

import * as THREE from 'three'
import gsap from 'gsap'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildProphetScene, animateProphetScene, buildBaseScene } from './prophetScenes'
import { ambience } from '../ambience'

let _draco: DRACOLoader | null = null
function getDraco() {
  if (_draco) return _draco
  _draco = new DRACOLoader()
  // Self-hosted decoder (no CDN/CSP dependency).
  const base = import.meta.env.DEV ? '/' : import.meta.env.BASE_URL
  _draco.setDecoderPath(`${base}draco/`)
  return _draco
}

/* ================================================================ types */

export type PropKind = 'ark' | 'palace' | 'cave' | 'bonfire' | 'well' | 'whale' | 'hoopoe' | 'columns'
type Weather = 'rain' | 'fireflies' | 'embers' | 'dust' | 'bubbles' | 'snow' | 'none'
type RGB = [number, number, number]

interface Preset {
  skyTop: RGB
  skyBottom: RGB
  fog: RGB
  fogDensity: number
  sun: RGB
  sunI: number
  amb: RGB
  ambI: number
  ground: RGB
  water: RGB
  weather: Weather
  weatherCount: number
  night: number
}

/* ================================================================ presets */

/** Reference tree presentation: larger than the authored diorama, resting on
 * the ground, while keeping every label/node mesh intact. */
const TREE_TARGET_SCALE = 4.8
// v2 tree + landscape are extracted from the same authored diorama with their
// original node transforms, so the tree simply sits at the scene origin and
// keeps the exact relationship it had in Blender (no manual grounding).
const TREE_GROUND = 0
/** Scale up the authored diorama + props around the enlarged tree. */
const WORLD_SCALE = 6
const CAMERA_TARGET_Y = 4.4
const CAMERA_RADIUS = 24
const CAMERA_PROPHET_RADIUS = 20

const PRESETS = {
  garden:   { skyTop: [0.46,0.72,0.94], skyBottom: [0.68,0.82,0.90], fog: [0.68,0.80,0.84], fogDensity: 0.006, sun: [1.0,0.94,0.82], sunI: 2.6, amb: [0.55,0.70,0.72], ambI: 1.05, ground: [0.42,0.62,0.34], water: [0.24,0.52,0.56], weather: 'fireflies', weatherCount: 90, night: 0.05 },
  stars:    { skyTop: [0.030,0.040,0.110], skyBottom: [0.090,0.110,0.190], fog: [0.050,0.060,0.120], fogDensity: 0.005, sun: [0.55,0.65,1.0], sunI: 0.35, amb: [0.22,0.28,0.48], ambI: 0.55, ground: [0.16,0.20,0.24], water: [0.10,0.16,0.26], weather: 'fireflies', weatherCount: 140, night: 0.94 },
  flood:    { skyTop: [0.30,0.38,0.46], skyBottom: [0.52,0.58,0.62], fog: [0.42,0.48,0.53], fogDensity: 0.016, sun: [0.75,0.80,0.86], sunI: 0.8, amb: [0.45,0.52,0.58], ambI: 0.9, ground: [0.30,0.36,0.36], water: [0.24,0.34,0.40], weather: 'rain', weatherCount: 1200, night: 0.18 },
  dunes:    { skyTop: [0.72,0.78,0.90], skyBottom: [0.94,0.84,0.66], fog: [0.90,0.80,0.62], fogDensity: 0.009, sun: [1.0,0.88,0.66], sunI: 2.9, amb: [0.70,0.62,0.50], ambI: 1.0, ground: [0.78,0.66,0.44], water: [0.42,0.40,0.32], weather: 'dust', weatherCount: 190, night: 0.04 },
  mountain: { skyTop: [0.42,0.56,0.76], skyBottom: [0.76,0.80,0.84], fog: [0.66,0.72,0.78], fogDensity: 0.007, sun: [1.0,0.96,0.88], sunI: 2.4, amb: [0.55,0.62,0.72], ambI: 1.0, ground: [0.44,0.48,0.42], water: [0.30,0.44,0.50], weather: 'none', weatherCount: 0, night: 0.08 },
  fire:     { skyTop: [0.42,0.16,0.10], skyBottom: [0.82,0.36,0.12], fog: [0.50,0.22,0.10], fogDensity: 0.014, sun: [1.0,0.52,0.22], sunI: 1.3, amb: [0.50,0.22,0.10], ambI: 0.8, ground: [0.40,0.24,0.16], water: [0.20,0.10,0.06], weather: 'embers', weatherCount: 210, night: 0.28 },
  spring:   { skyTop: [0.48,0.74,0.92], skyBottom: [0.82,0.92,0.86], fog: [0.72,0.86,0.82], fogDensity: 0.006, sun: [1.0,0.98,0.86], sunI: 2.6, amb: [0.55,0.74,0.70], ambI: 1.05, ground: [0.40,0.64,0.36], water: [0.30,0.62,0.66], weather: 'none', weatherCount: 0, night: 0.04 },
  well:     { skyTop: [0.46,0.66,0.90], skyBottom: [0.80,0.86,0.80], fog: [0.70,0.78,0.74], fogDensity: 0.007, sun: [1.0,0.94,0.80], sunI: 2.5, amb: [0.55,0.68,0.64], ambI: 1.0, ground: [0.40,0.62,0.36], water: [0.28,0.54,0.62], weather: 'none', weatherCount: 0, night: 0.05 },
  healing:  { skyTop: [0.46,0.70,0.84], skyBottom: [0.78,0.88,0.80], fog: [0.68,0.82,0.76], fogDensity: 0.006, sun: [0.96,1.0,0.90], sunI: 2.4, amb: [0.55,0.74,0.68], ambI: 1.0, ground: [0.40,0.64,0.40], water: [0.28,0.58,0.62], weather: 'none', weatherCount: 0, night: 0.05 },
  sea:      { skyTop: [0.36,0.52,0.70], skyBottom: [0.58,0.68,0.74], fog: [0.46,0.58,0.66], fogDensity: 0.010, sun: [0.92,0.96,1.0], sunI: 1.8, amb: [0.45,0.56,0.64], ambI: 0.95, ground: [0.28,0.38,0.40], water: [0.12,0.28,0.38], weather: 'bubbles', weatherCount: 140, night: 0.16 },
  palace:   { skyTop: [0.56,0.68,0.88], skyBottom: [0.94,0.84,0.66], fog: [0.86,0.78,0.62], fogDensity: 0.008, sun: [1.0,0.90,0.70], sunI: 2.8, amb: [0.66,0.60,0.52], ambI: 1.0, ground: [0.72,0.64,0.46], water: [0.22,0.44,0.48], weather: 'dust', weatherCount: 110, night: 0.05 },
  sunrise:  { skyTop: [0.44,0.40,0.62], skyBottom: [0.98,0.60,0.30], fog: [0.90,0.58,0.36], fogDensity: 0.010, sun: [1.0,0.66,0.34], sunI: 2.2, amb: [0.72,0.50,0.38], ambI: 0.9, ground: [0.66,0.54,0.38], water: [0.32,0.30,0.28], weather: 'none', weatherCount: 0, night: 0.2 },
  purity:   { skyTop: [0.52,0.74,0.90], skyBottom: [0.88,0.94,0.94], fog: [0.80,0.90,0.90], fogDensity: 0.006, sun: [1.0,0.98,0.94], sunI: 2.7, amb: [0.60,0.74,0.76], ambI: 1.1, ground: [0.44,0.64,0.54], water: [0.34,0.62,0.66], weather: 'none', weatherCount: 0, night: 0.03 },
  claybirds:{ skyTop: [0.60,0.64,0.78], skyBottom: [0.94,0.82,0.62], fog: [0.88,0.76,0.58], fogDensity: 0.009, sun: [1.0,0.86,0.62], sunI: 2.7, amb: [0.70,0.60,0.48], ambI: 1.0, ground: [0.74,0.62,0.44], water: [0.38,0.36,0.30], weather: 'dust', weatherCount: 130, night: 0.04 },
  hira:     { skyTop: [0.020,0.030,0.070], skyBottom: [0.060,0.080,0.140], fog: [0.040,0.050,0.090], fogDensity: 0.010, sun: [0.50,0.60,1.0], sunI: 0.30, amb: [0.16,0.20,0.34], ambI: 0.6, ground: [0.14,0.14,0.16], water: [0.08,0.10,0.16], weather: 'none', weatherCount: 0, night: 0.95 },
  deepsea:  { skyTop: [0.020,0.060,0.120], skyBottom: [0.040,0.100,0.160], fog: [0.030,0.080,0.130], fogDensity: 0.024, sun: [0.30,0.55,0.90], sunI: 0.5, amb: [0.12,0.24,0.36], ambI: 0.8, ground: [0.10,0.16,0.18], water: [0.05,0.16,0.24], weather: 'bubbles', weatherCount: 260, night: 0.55 },
  night:    { skyTop: [0.025,0.045,0.090], skyBottom: [0.070,0.100,0.170], fog: [0.045,0.060,0.110], fogDensity: 0.006, sun: [0.55,0.65,1.0], sunI: 0.30, amb: [0.20,0.26,0.44], ambI: 0.6, ground: [0.16,0.20,0.22], water: [0.10,0.16,0.24], weather: 'fireflies', weatherCount: 150, night: 0.92 },
} satisfies Record<string, Preset>

type PresetName = keyof typeof PRESETS

interface SceneSpec {
  preset: PresetName
  props: PropKind[]
  water: number // 0 = dry, 1 = flood
}

/** Landmarks every prophet's world keeps: the well and the old columns. */
const BASE_PROPS: PropKind[] = []

const PROPHET_SPECS: Record<string, SceneSpec> = {
  adam: { preset: 'garden', props: [], water: 0 },
  idris: { preset: 'stars', props: [], water: 0 },
  nuh: { preset: 'flood', props: [], water: 1 },
  hud: { preset: 'dunes', props: [], water: 0 },
  salih: { preset: 'mountain', props: [], water: 0 },
  ibrahim: { preset: 'fire', props: [], water: 0 },
  lut: { preset: 'fire', props: [], water: 0 },
  ismail: { preset: 'dunes', props: [], water: 0 },
  ishaq: { preset: 'garden', props: [], water: 0 },
  yaqub: { preset: 'night', props: [], water: 0 },
  yusuf: { preset: 'well', props: [], water: 0 },
  ayyub: { preset: 'healing', props: [], water: 0 },
  shuayb: { preset: 'dunes', props: [], water: 0 },
  dawud: { preset: 'mountain', props: [], water: 0 },
  sulayman: { preset: 'palace', props: [], water: 0 },
  ilyas: { preset: 'mountain', props: [], water: 0 },
  alyasa: { preset: 'spring', props: [], water: 0 },
  yunus: { preset: 'deepsea', props: [], water: 1 },
  zakariyya: { preset: 'purity', props: [], water: 0 },
  yahya: { preset: 'garden', props: [], water: 0 },
  isa: { preset: 'spring', props: [], water: 0 },
  muhammad: { preset: 'hira', props: [], water: 0 },
  harun: { preset: 'mountain', props: [], water: 0 },
  'dhul-kifl': { preset: 'mountain', props: [], water: 0 },
  musa: { preset: 'mountain', props: [], water: 0 },
}

/** Story scene kinds → environment preset (for readers and previews). */
const SCENE_ALIASES: Record<string, { preset: PresetName; water?: number }> = {
  garden: { preset: 'garden' }, stars: { preset: 'stars' }, flood: { preset: 'flood', water: 1 },
  dunes: { preset: 'dunes' }, mountain: { preset: 'mountain' }, fire: { preset: 'fire' },
  night: { preset: 'night' }, spring: { preset: 'spring' }, well: { preset: 'well' },
  healing: { preset: 'healing' }, scales: { preset: 'dunes' }, sea: { preset: 'sea', water: 1 },
  mount: { preset: 'mountain' }, birds: { preset: 'spring' }, palace: { preset: 'palace' },
  sunrise: { preset: 'sunrise' }, purity: { preset: 'purity' }, claybirds: { preset: 'claybirds' },
  hira: { preset: 'hira' }, deepsea: { preset: 'deepsea', water: 1 }, palms: { preset: 'garden' },
  lamp: { preset: 'hira' }, generic: { preset: 'garden' },
}

/** Prop library: GLB file + target size (longest dimension, world units). */
const PROP_ASSETS: Record<Exclude<PropKind, 'columns'>, { file: AssetKey; size: number }> = {
  ark: { file: 'ark', size: 15 },
  palace: { file: 'palace', size: 30 },
  cave: { file: 'cave', size: 13 },
  bonfire: { file: 'bonfire', size: 3.4 },
  well: { file: 'well', size: 2.6 },
  whale: { file: 'whale', size: 13 },
  hoopoe: { file: 'hoopoe', size: 1.6 },
}

type AssetKey =
  | 'landscape' | 'clouds' | 'sun' | 'moon' | 'animals' | 'palace' | 'hoopoe'
  | 'cave' | 'bonfire' | 'whale' | 'well' | 'tree' | 'ark'

const ASSET_LABELS: Record<AssetKey, string> = {
  landscape: 'Raising the land',
  clouds: 'Gathering the clouds',
  sun: 'Lighting the sun',
  moon: 'Hanging the moon',
  animals: 'Waking the animals',
  palace: 'Raising the palace',
  hoopoe: 'Calling the hoopoe',
  cave: 'Opening the cave',
  bonfire: 'Kindling the fire',
  whale: 'Releasing the whale',
  well: 'Digging the well',
  tree: 'Growing the tree',
  ark: 'Building the ark',
}

const ASSET_ORDER: AssetKey[] = [
  'landscape', 'tree', 'clouds', 'sun', 'moon', 'animals', 'ark',
  'palace', 'cave', 'bonfire', 'well', 'whale', 'hoopoe',
]

/* ================================================================ helpers */

function easeOutCubic(t: number) { return 1 - Math.pow(1 - t, 3) }
function easeOutBack(t: number) { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) }
function smooth(t: number) { return t * t * (3 - 2 * t) }
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function srgb(r: number, g: number, b: number) {
  return new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace)
}
function mixColor(a: THREE.Color, b: THREE.Color, t: number, out: THREE.Color) {
  out.copy(a).lerp(b, t)
  return out
}

function disposeClonedMaterials(root: THREE.Object3D) {
  const seen = new Set<THREE.Material>()
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    mats.forEach((m) => { if (m?.userData.__cloned && !seen.has(m)) { seen.add(m); m.dispose() } })
  })
}

function disposeCachedScene(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(); const materials = new Set<THREE.Material>(); const textures = new Set<THREE.Texture>()
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    if (mesh.geometry) geometries.add(mesh.geometry)
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    mats.forEach((m) => { if (m) materials.add(m) })
  })
  materials.forEach((m) => { const standard=m as THREE.MeshStandardMaterial & { alphaMap?: THREE.Texture; displacementMap?: THREE.Texture; aoMap?: THREE.Texture }; for(const key of ['map','emissiveMap','normalMap','roughnessMap','metalnessMap','bumpMap','alphaMap','displacementMap','aoMap'] as const){ const value=(standard as unknown as Record<string,unknown>)[key];if(value instanceof THREE.Texture)textures.add(value) } }); geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose());textures.forEach((t)=>t.dispose())
}

/** Clone every unique material so this engine can mutate without touching the cache. */
function cloneUniqueMaterials(root: THREE.Object3D) {
  const seen = new Map<THREE.Material, THREE.Material>()
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const apply = (m: THREE.Material) => {
      let c = seen.get(m)
      if (!c) {
        c = m.clone()
        c.userData.__cloned = true
        seen.set(m, c)
      }
      return c
    }
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(apply)
    else if (mesh.material) mesh.material = apply(mesh.material)
  })
}

/** Bake meshes into world space and merge them per material. */
function bakeMerge(root: THREE.Object3D, keep?: (mesh: THREE.Mesh) => boolean): THREE.Group {
  root.updateMatrixWorld(true)
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>()
  const loose: THREE.Mesh[] = []
  const doomed: THREE.Object3D[] = []

  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    if (keep && keep(mesh)) return
    if (Array.isArray(mesh.material)) { loose.push(mesh); return }
    const g = mesh.geometry.clone()
    g.applyMatrix4(mesh.matrixWorld)
    const arr = buckets.get(mesh.material) ?? []
    arr.push(g)
    buckets.set(mesh.material, arr)
    doomed.push(mesh)
  })

  const group = new THREE.Group()
  buckets.forEach((geos, material) => {
    let merged: THREE.BufferGeometry | null = null
    try {
      // mergeGeometries needs identical attribute sets and index presence; the
      // Blender exports are not always consistent (some leaves carry UVs, some
      // do not), so normalise before merging to keep one draw call per material.
      const normalized = geos.map((g) => (g.index ? g.toNonIndexed() : g))
      const common = new Set(
        Object.keys(normalized[0].attributes).filter((name) =>
          normalized.every((g) => !!g.attributes[name])
        )
      )
      normalized.forEach((g) => {
        Object.keys(g.attributes).forEach((name) => {
          if (!common.has(name)) g.deleteAttribute(name)
        })
      })
      merged = normalized.length === 1 ? normalized[0] : mergeGeometries(normalized, false)
    } catch {
      merged = null
    }
    if (!merged) {
      // attribute mismatch (e.g. some parts carry UVs, some do not) — keep them
      geos.forEach((g) => {
        const mesh = new THREE.Mesh(g, material)
        mesh.castShadow = true
        mesh.receiveShadow = true
        mesh.userData.merged = true
        group.add(mesh)
      })
      return
    }
    const mesh = new THREE.Mesh(merged, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.merged = true
    group.add(mesh)
  })
  // meshes with multi-materials are rare; keep them as clones
  loose.forEach((m) => {
    const c = m.clone()
    c.userData.merged = false
    group.add(c)
  })
  doomed.forEach((m) => m.parent?.remove(m))
  return group
}

function fitToSize(obj: THREE.Object3D, target: number) {
  const box = new THREE.Box3().setFromObject(obj)
  const size = new THREE.Vector3()
  box.getSize(size)
  const maxDim = Math.max(size.x, size.y, size.z) || 1
  const s = target / maxDim
  obj.scale.multiplyScalar(s)
  return s
}

/* ================================================================ engine */

export interface WorldOptionsPublic {
  scene: string
  prophetSlug?: string
  activeIndex?: number
  onReady?: (handle: WorldHandleLike) => void
  onProgress?: (percent: number, label: string) => void
  onNodePick?: (index: number) => void
}

interface WorldHandleLike {
  setScene(scene: string): void
  setProphet(slug: string | undefined): void
  setActiveIndex(index: number): void
  setTimeOfDay(t: number): void
  setWeather(enabled: boolean): void
  resetView(): void
  /** Guided shot for one story chapter; a user can orbit at any time. */
  chapter(n: number): void
  setQuality(tier: 'low' | 'medium' | 'high'): void
  setReducedMotion(enabled: boolean): void
  setGardenHunt(enabled: boolean): void
  revealHidden(): boolean
  replayIntro(): void
  skipIntro(): void
  dispose(): void
}

/* Module-level GLB cache: reopening the stage is instant. */
const glbCache = new Map<AssetKey, Promise<GLTF>>()

function assetBase() {
  return import.meta.env.DEV ? '/' : import.meta.env.BASE_URL
}
function fileFor(key: AssetKey) {
  // v2: high-detail authored dioramas re-exported from the Blender sources
  // without flattening, so the 25 named prophet groups survive for picking.
  if (key === 'ark') return 'prophets-v2/nuh'
  if (key === 'tree') return 'prophets-v2/tree'
  if (key === 'landscape') return 'prophets-v2/landscape'
  if (key === 'palace') return 'prophets-v2/palace'
  return key
}
function loadGLB(key: AssetKey): Promise<GLTF> {
  let p = glbCache.get(key)
  if (!p) {
    p = new Promise<GLTF>((resolve, reject) => {
      const loader = new GLTFLoader()
      loader.setDRACOLoader(getDraco())
      loader.load(`${assetBase()}art/${fileFor(key)}.glb`, resolve, undefined, reject)
    })
    glbCache.set(key, p)
  }
  return p
}

export function createProphetWorld(canvas: HTMLCanvasElement, options: WorldOptionsPublic): WorldHandleLike {
  const isMobile = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 760px)').matches

  /* ---------------------------------------------------------- renderer */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
  type QualityTier = 'low' | 'medium' | 'high'
  const reducedMotionQuery = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  let reducedMotion = !!reducedMotionQuery
  const memory = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4 : 4
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 4 : 4
  let quality: QualityTier = isMobile ? (memory <= 2 || cores <= 4 ? 'low' : 'medium') : (memory >= 8 && cores >= 8 ? 'high' : 'medium')
  try { const override = localStorage.getItem('namets:prophet-world-quality'); if (override === 'low' || override === 'medium' || override === 'high') quality = override } catch { /* private storage */ }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : isMobile ? 1.5 : quality === 'high' ? 1.75 : 1.5))
  renderer.setSize(canvas.clientWidth || 800, canvas.clientHeight || 600, false)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = quality === 'high' && !isMobile
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(52, (canvas.clientWidth || 800) / (canvas.clientHeight || 600), 0.5, 1200)
  const introSeedMaterial = new THREE.MeshStandardMaterial({ color: 0x8a6a32, emissive: 0xd9a83f, emissiveIntensity: .45, roughness: .75 })
  const introSeed = new THREE.Mesh(new THREE.SphereGeometry(.32,16,12), introSeedMaterial); introSeed.name='intro-seed'; introSeed.position.set(0,.32,0); introSeed.scale.setScalar(.001); introSeed.visible=true; scene.add(introSeed)

  /* ---------------------------------------------------------- sky */
  const skyUniforms = {
    topColor: { value: srgb(0.52, 0.76, 0.94) },
    bottomColor: { value: srgb(0.79, 0.88, 0.82) },
  }
  const skyGeo = new THREE.SphereGeometry(420, 24, 16)
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorld;
      void main() {
        float h = clamp(normalize(vWorld).y * 0.9 + 0.18, 0.0, 1.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.85)), 1.0);
      #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  })
  scene.add(new THREE.Mesh(skyGeo, skyMat))
  scene.fog = new THREE.FogExp2(srgb(0.70, 0.82, 0.78), 0.006)

  /* stars */
  const starCount = 1600
  const starPos = new Float32Array(starCount * 3)
  for (let i = 0; i < starCount; i++) {
    const a = Math.random() * Math.PI * 2
    const y = Math.pow(Math.random(), 0.6)
    const r = 300
    const rad = Math.sqrt(1 - y * y)
    starPos[i*3] = Math.cos(a) * rad * r
    starPos[i*3+1] = y * r * 0.9 + 8
    starPos[i*3+2] = Math.sin(a) * rad * r
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  const starMat = new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.15, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true })
  const stars = new THREE.Points(starGeo, starMat)
  scene.add(stars)

  /* ---------------------------------------------------------- lights */
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a3226, 0.75)
  scene.add(hemi)
  const ambient = new THREE.AmbientLight(0xffffff, 0.55)
  scene.add(ambient)
  const sunLight = new THREE.DirectionalLight(0xfff2dc, 2.6)
  sunLight.position.set(48, 70, 32)
  sunLight.castShadow = renderer.shadowMap.enabled
  sunLight.shadow.mapSize.set(renderer.shadowMap.enabled ? 2048 : 1024, renderer.shadowMap.enabled ? 2048 : 1024)
  sunLight.shadow.camera.near = 1
  sunLight.shadow.camera.far = 220
  sunLight.shadow.camera.left = -80
  sunLight.shadow.camera.right = 80
  sunLight.shadow.camera.top = 80
  sunLight.shadow.camera.bottom = -80
  sunLight.shadow.bias = -0.0008
  sunLight.shadow.normalBias = 0.02
  scene.add(sunLight)
  const moonLight = new THREE.DirectionalLight(0x9db8ff, 0.0)
  moonLight.position.set(-52, 46, -30)
  scene.add(moonLight)

  /* soft halos so the sun and moon read as light, not geometry */
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 128
  const glowCtx = glowCanvas.getContext('2d')
  if (glowCtx) {
    const grad = glowCtx.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.22, 'rgba(255,255,255,.6)')
    grad.addColorStop(0.55, 'rgba(255,255,255,.16)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    glowCtx.fillStyle = grad
    glowCtx.fillRect(0, 0, 128, 128)
  }
  const glowTex = new THREE.CanvasTexture(glowCanvas)
  glowTex.colorSpace = THREE.SRGBColorSpace
  function makeGlow(color: number, size: number, opacity: number) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }))
    sprite.scale.set(size, size, 1)
    return sprite
  }

  /* ---------------------------------------------------------- world groups */
  const worldGroup = new THREE.Group(); worldGroup.name='worldGroup'
  scene.add(worldGroup)

  /* Vast horizon: the authored diorama sits inset, but the shared world is no
     longer a contained round dish. Full-screen land, distant relief and
     horizon detail extend well past the diorama; separate spaced stations
     (Ka'bah, mosque, river, sheep, palace, ark, well, trees) fill the space. */
  const vastGroup = new THREE.Group(); vastGroup.name='vastGroup'; worldGroup.add(vastGroup)
  vastGroup.add(buildBaseScene())
  const vastGroundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true, flatShading: true })
  const vastGroundGeo = new THREE.PlaneGeometry(720, 720, quality === 'low' ? 48 : 72, quality === 'low' ? 48 : 72)
  const vastGroundPos = vastGroundGeo.attributes.position as THREE.BufferAttribute
  const vastColors = new Float32Array(vastGroundPos.count * 3)
  const grassA = new THREE.Color(0x526f3c); const grassB = new THREE.Color(0x8a9360); const sand = new THREE.Color(0xb4a273); const soil = new THREE.Color(0x685a3e); const tmpTerrain = new THREE.Color()
  for (let i=0;i<vastGroundPos.count;i++) {
    const x=vastGroundPos.getX(i); const z=vastGroundPos.getY(i)
    const radial=Math.hypot(x,z); const noise=Math.sin(x*.045)*.5+Math.cos(z*.041)*.5+Math.sin((x+z)*.018)*.35
    const t=clamp01((noise+.4)*.35 + Math.max(0,radial-80)/400*.25); tmpTerrain.copy(grassA).lerp(grassB,t*.65); if((i%17)===0)tmpTerrain.lerp(soil,.12); if(radial>300)tmpTerrain.lerp(sand,.3); tmpTerrain.toArray(vastColors,i*3)
  }
  vastGroundGeo.setAttribute('color',new THREE.BufferAttribute(vastColors,3))
  const vastGround = new THREE.Mesh(vastGroundGeo, vastGroundMat)
  vastGround.rotation.x = -Math.PI / 2
  vastGround.position.y = -0.12
  vastGround.receiveShadow = true
  vastGroup.add(vastGround)

  const horizonStone = new THREE.MeshStandardMaterial({ color: srgb(0.45, 0.43, 0.36), roughness: 0.98 })
  const horizonDune = new THREE.MeshStandardMaterial({ color: srgb(0.66, 0.54, 0.36), roughness: 1 })
  const horizonRock = new THREE.MeshStandardMaterial({ color: srgb(0.30, 0.34, 0.28), roughness: 0.96 })
  const horizonGold = new THREE.MeshStandardMaterial({ color: srgb(0.72, 0.62, 0.42), roughness: 0.82 })
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + (i % 3) * 0.11
    const r = 48 + (i % 7) * 15 + Math.random() * 12
    const kind = i % 9
    const h = 5 + (i % 5) * 2.8 + Math.random() * 4
    let mesh: THREE.Mesh
    let baseY = h * 0.24 - 0.1
    if (kind === 0 || kind === 1 || kind === 2) {
      // Distant square pyramids, like the authored pyramids but on the horizon.
      mesh = new THREE.Mesh(new THREE.ConeGeometry(5.5 + Math.random() * 4, h + 4, 4, 1), horizonGold)
      mesh.rotation.y = Math.PI / 4
    } else if (kind === 3 || kind === 4 || kind === 5) {
      // Rocky mountain spurs.
      mesh = new THREE.Mesh(new THREE.ConeGeometry(7 + Math.random() * 6, h + 5, 7, 1), horizonRock)
      mesh.scale.z = 1.4 + Math.random() * 1.8
    } else {
      // Low dunes: squashed spheres sunk most of the way into the ground so
      // they read as rolling sand, never as floating discs on the skyline.
      const sy = 2.6 + Math.random() * 2.8
      mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 7), horizonDune)
      mesh.scale.set(8 + Math.random() * 12, sy, 5 + Math.random() * 8)
      baseY = sy * 0.14
    }
    mesh.position.set(Math.cos(a) * r, baseY, Math.sin(a) * r)
    mesh.rotation.y += a
    mesh.receiveShadow = true
    vastGroup.add(mesh)
  }

  // A second faint stone ring marks vast travel space without adding costly
  // hidden scenery; distant clouds/sun/moon complete the horizon.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(42, 0.12, 4, 96), horizonStone)
  ring.rotation.x = Math.PI / 2
  ring.position.y = -0.04
  vastGroup.add(ring)

  const landGroup = new THREE.Group(); landGroup.name='landGroup'; worldGroup.add(landGroup); landGroup.scale.setScalar(TREE_TARGET_SCALE); landGroup.position.set(0, 0, 0)
  const cloudGroup = new THREE.Group(); cloudGroup.name='cloudGroup'; worldGroup.add(cloudGroup)
  const animalGroup = new THREE.Group(); animalGroup.name='animalGroup'; worldGroup.add(animalGroup); animalGroup.scale.setScalar(WORLD_SCALE)
  const propGroup = new THREE.Group(); propGroup.name='propGroup'; worldGroup.add(propGroup); propGroup.scale.setScalar(WORLD_SCALE)
  const prophetSceneGroup = new THREE.Group(); worldGroup.add(prophetSceneGroup); prophetSceneGroup.name = 'prophetSceneGroup'
  const treeGroup = new THREE.Group(); treeGroup.name='treeGroup'; worldGroup.add(treeGroup)
  treeGroup.position.set(0, TREE_GROUND, 0)
  const sunGroup = new THREE.Group(); scene.add(sunGroup)
  const moonGroup = new THREE.Group(); scene.add(moonGroup)
  const weatherGroup = new THREE.Group(); scene.add(weatherGroup)

  /* ---------------------------------------------------------- state */
  let currentSpec: SceneSpec = PROPHET_SPECS[options.prophetSlug ?? ''] ?? { preset: 'garden', props: [], water: 0 }
  if (!options.prophetSlug && options.scene && SCENE_ALIASES[options.scene]) {
    const a = SCENE_ALIASES[options.scene]
    currentSpec = { preset: a.preset, props: [], water: a.water ?? 0 }
  }
  let fromPreset: Preset = PRESETS[currentSpec.preset]
  let toPreset: Preset = PRESETS[currentSpec.preset]
  let transitionT = 1
  let transitionDur = 1.7
  let bend = 0
  let waterLevel = 4.6 * currentSpec.water
  let waterTarget = waterLevel
  let activeProps: PropKind[] = []
  let pendingProps: PropKind[] = [...new Set([...BASE_PROPS, ...currentSpec.props])]
  let introT = 0
  let introStarted = false
  let elapsed = 0
  let activeIndex = typeof options.activeIndex === 'number' ? options.activeIndex : -1
  let weatherOn = true
  let userNight = 0
  let nightShown = 0
  let disposed = false

  /* bend/time uniforms shared by the landscape materials */
  const bendU = { value: 0 }
  const timeU = { value: 0 }

  /* ---------------------------------------------------------- tree data */
  const nodeGroups: THREE.Object3D[] = []
  const nodeBase: THREE.Vector3[] = []
  const nodeMaterials: THREE.MeshStandardMaterial[][] = []
  const nodeMeshes: THREE.Object3D[] = []
  let treeRootMinY = -0.003
  let treeGrounded = false

  /* ---------------------------------------------------------- weather */
  let weatherKind: Weather = 'none'
  let weatherPoints: THREE.Points | null = null
  let weatherPos: Float32Array | null = null
  let weatherVel: Float32Array | null = null
  let requestedWeatherCount = 0

  /* ---------------------------------------------------------- model store */
  interface ModelSet {
    props: Partial<Record<PropKind, THREE.Object3D>>
  }
  const models: ModelSet = { props: {} }

  /* Authored animals keep their own names now, so they can breathe and graze
     instead of sitting frozen inside the merged landscape. */
  interface LandAnimal {
    obj: THREE.Object3D
    basePos: THREE.Vector3
    baseRot: number
    phase: number
    kind: 'sheep' | 'camel' | 'ram'
  }
  const landAnimals: LandAnimal[] = []
  interface Bird {
    group: THREE.Group
    wingL: THREE.Mesh
    wingR: THREE.Mesh
    radius: number
    height: number
    speed: number
    phase: number
    center: THREE.Vector3
  }
  const birds: Bird[] = []

  /* ---------------------------------------------------------- prep helpers */
  function addMerged(gltfScene: THREE.Object3D, parent: THREE.Group, target?: number) {
    cloneUniqueMaterials(gltfScene)
    const merged = bakeMerge(gltfScene)
    if (target) fitToSize(merged, target)
    merged.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = true
      m.receiveShadow = true
      if (m.material instanceof THREE.MeshStandardMaterial) {
        m.material.envMapIntensity = 0.7
      }
    })
    parent.add(merged)
    return merged
  }

  function prepareTree(gltfScene: THREE.Object3D) {
    cloneUniqueMaterials(gltfScene)
    const root = gltfScene
    root.updateMatrixWorld(true)

    // collect prophet node groups anywhere in the hierarchy
    root.traverse((o) => {
      const m = /^(\d{2})_.+_Group$/.exec(o.name || '')
      if (m) {
        const idx = parseInt(m[1], 10) - 1
        nodeGroups[idx] = o
        nodeBase[idx] = o.position.clone()
      }
    })

    // Keep the authored reference hierarchy intact so every label/name/ordinal
    // mesh stays exactly where the Blender file placed it. (Merging was an
    // optimisation for the old synthetic tree and would duplicate/lose detail.)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      const mat = mesh.material
      const tune = (mm: THREE.Material) => {
        const mstd = mm as THREE.MeshStandardMaterial
        if ('envMapIntensity' in mstd) mstd.envMapIntensity = 0.85
        if ('roughness' in mstd && typeof mstd.roughness === 'number') mstd.roughness = Math.min(1, mstd.roughness * 1.02)
      }
      if (Array.isArray(mat)) mat.forEach(tune); else if (mat) tune(mat)
    })

    treeGroup.add(root)

    // Measure the authored local floor once so we can ground the tree at any
    // scale (including during the growth intro). Reset treeGroup to avoid
    // measuring the intro scale we start at.
    const savedPos = treeGroup.position.clone()
    const savedScale = treeGroup.scale.clone()
    const savedRot = treeGroup.rotation.clone()
    treeGroup.position.set(0, 0, 0); treeGroup.scale.setScalar(1); treeGroup.rotation.set(0, 0, 0)
    treeGroup.updateMatrixWorld(true)
    const measuredBox = new THREE.Box3().setFromObject(root)
    if (Number.isFinite(measuredBox.min.y)) treeRootMinY = measuredBox.min.y
    treeGroup.position.copy(savedPos); treeGroup.scale.copy(savedScale); treeGroup.rotation.copy(savedRot)
    treeGroup.updateMatrixWorld(true)

    nodeGroups.forEach((g, i) => {
      if (!g) return
      const mats: THREE.MeshStandardMaterial[] = []
      g.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        nodeMeshes.push(mesh)
        mesh.userData.prophetIndex = i
        // clone per node so highlighting one prophet never lights the others
        const src = mesh.material
        const apply = (m: THREE.Material) => {
          if (!(m instanceof THREE.MeshStandardMaterial)) return m
          const own = m.clone()
          own.emissive = new THREE.Color(0x000000)
          own.emissiveIntensity = 0
          mats.push(own)
          return own
        }
        if (Array.isArray(src)) mesh.material = src.map(apply)
        else if (src) mesh.material = apply(src)
      })
      nodeMaterials[i] = mats
      ;(g as any).userData.prophetIndex = i
    })
    treeGroup.scale.setScalar(0.001)
    // Face the camera/front like the reference composition.
    treeGroup.rotation.y = 0
  }

  /* ---------------------------------------------------------- ambient birds */
  /* A small resident flock: distant silhouettes that wheel above the island
     and flap. They are landscape life, never figures or faces. */
  function buildAmbientBirds() {
    if (birds.length || disposed) return
    const aviary = new THREE.Group(); aviary.name = 'ambient-birds'
    worldGroup.add(aviary)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2f302b, roughness: 0.95 })
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x393a33, roughness: 0.95, side: THREE.DoubleSide })
    for (let i = 0; i < 7; i += 1) {
      const group = new THREE.Group()
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bodyMat)
      body.scale.set(0.8, 0.65, 1.8)
      group.add(body)
      const wingGeo = new THREE.PlaneGeometry(0.9, 0.26)
      wingGeo.rotateX(-Math.PI / 2)
      const wingL = new THREE.Mesh(wingGeo, wingMat)
      wingL.position.x = -0.48
      const wingR = new THREE.Mesh(wingGeo.clone(), wingMat)
      wingR.position.x = 0.48
      group.add(wingL, wingR)
      group.scale.setScalar(0.85 + Math.random() * 0.5)
      aviary.add(group)
      birds.push({
        group, wingL, wingR,
        radius: 10 + Math.random() * 11,
        height: 11 + Math.random() * 7,
        speed: 0.07 + Math.random() * 0.07,
        phase: Math.random() * Math.PI * 2,
        center: new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10),
      })
    }
  }

  /* ---------------------------------------------------------- procedural clouds */
  function makeCloudTexture() {
    const w = 256, h = 128
    const cvs = document.createElement('canvas')
    cvs.width = w; cvs.height = h
    const ctx = cvs.getContext('2d')
    if (ctx) {
      ctx.clearRect(0, 0, w, h)
      ctx.filter = 'blur(6px)'
      ctx.fillStyle = 'rgba(255,255,255,1)'
      for (let i = 0; i < 24; i++) {
        const cx = 30 + Math.random() * (w - 60)
        const cy = 30 + Math.random() * (h - 60)
        const r = 10 + Math.random() * 26
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.fill()
      }
      // soften outer edges
      ctx.globalCompositeOperation = 'destination-in'
      const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2)
      grad.addColorStop(0, 'rgba(255,255,255,1)')
      grad.addColorStop(0.85, 'rgba(255,255,255,.95)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = grad
      ctx.filter = 'none'
      ctx.fillRect(0, 0, w, h)
    }
    const tex = new THREE.CanvasTexture(cvs)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }

  function buildProceduralClouds() {
    cloudGroup.clear()
    const tex = makeCloudTexture()
    const total = 14
    for (let i = 0; i < total; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex, transparent: true, opacity: 0.45 + Math.random() * 0.35,
        depthWrite: false, color: 0xffffff,
      })
      const sprite = new THREE.Sprite(mat)
      const a = (i / total) * Math.PI * 2 + Math.random() * 0.5
      const r = 110 + Math.random() * 70
      sprite.position.set(Math.cos(a) * r, 52 + Math.random() * 34, Math.sin(a) * r)
      const scale = 30 + Math.random() * 34
      sprite.scale.set(scale, scale * 0.55, 1)
      cloudGroup.add(sprite)
    }
    cloudGroup.position.y = -8
  }

  function prepareClouds(gltfScene: THREE.Object3D) {
    const root = gltfScene
    cloneUniqueMaterials(root)
    root.updateMatrixWorld(true)
    const tops: THREE.Object3D[] = []
    root.children.forEach((c) => tops.push(c))
    tops.forEach((top) => {
      const merged = bakeMerge(top)
      merged.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = false } })
      const holder = new THREE.Group()
      holder.userData.drift = Math.random() * Math.PI * 2
      holder.userData.speed = 0.35 + Math.random() * 0.5
      holder.add(merged)
      cloudGroup.add(holder)
    })
    // the Blender bank sits high for a wide sky; bring it into the tree's
    // horizon band and let the whole bank drift instead of each cloud
    // teleporting into a small ring above the tree
    cloudGroup.position.y = -14
  }

  /* ---------------------------------------------------------- procedural props */
  function buildColumns(): THREE.Group {
    const g = new THREE.Group()
    const stone = new THREE.MeshStandardMaterial({ color: srgb(0.66, 0.62, 0.54), roughness: 0.9 })
    const gold = new THREE.MeshStandardMaterial({ color: srgb(0.82, 0.66, 0.30), roughness: 0.35, metalness: 0.6 })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 6, 10), stone)
      col.position.set(Math.cos(a) * 4.2, 3, Math.sin(a) * 4.2)
      col.castShadow = true; col.receiveShadow = true
      g.add(col)
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.3, 10), gold)
      cap.position.set(Math.cos(a) * 4.2, 6.15, Math.sin(a) * 4.2)
      g.add(cap)
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.26, 8, 48), stone)
    ring.rotation.x = Math.PI / 2
    ring.position.y = 6.4
    g.add(ring)
    return g
  }

  /* ---------------------------------------------------------- load */
  let loadedCount = 0
  const progress = (key: AssetKey) => {
    loadedCount++
    const pct = Math.round((loadedCount / ASSET_ORDER.length) * 100)
    options.onProgress?.(Math.min(100, pct), ASSET_LABELS[key])
  }

  const landPromise = loadGLB('landscape').then((gltf) => {
    // Keep the authored hierarchy (rather than bake-merging it) so the
    // grazing sheep, camels and distant pyramids stay individually alive and
    // can receive idle animation. ~140 extra draw calls is a fair trade for a
    // scene that no longer looks like a static postcard.
    const root = gltf.scene
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      if (mesh.material instanceof THREE.MeshStandardMaterial) mesh.material.envMapIntensity = 0.75
    })
    landGroup.add(root)
    landGroup.position.y = 0
    const animals: [string, LandAnimal['kind']][] = [
      ['Grazing sheep 1', 'sheep'], ['Grazing sheep 2', 'sheep'],
      ['Desert camel', 'camel'], ['She-camel of Salih', 'camel'], ['Ram of Ibrahim', 'ram'],
    ]
    animals.forEach(([name, kind], i) => {
      const obj = root.getObjectByName(name)
      if (!obj) return
      landAnimals.push({ obj, basePos: obj.position.clone(), baseRot: obj.rotation.y, phase: i * 1.73, kind })
    })
    buildAmbientBirds()
    const seenMats = new Set<THREE.Material>()
    // inject liquid ripple into every landscape material
    landGroup.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      mats.forEach((mat) => {
        const m = mat as THREE.MeshStandardMaterial
        if (!m || !('onBeforeCompile' in m) || seenMats.has(m)) return
        seenMats.add(m)
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uBend = bendU
          shader.uniforms.uTime = timeU
          shader.vertexShader = 'uniform float uBend;\nuniform float uTime;\n' + shader.vertexShader
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             float d = length(transformed.xz);
             float ripple = sin(d * 0.28 - uTime * 3.4) * 0.9 + sin(transformed.x * 0.19 + uTime * 2.2) * 0.5;
             transformed.y += ripple * uBend;`
          )
        }
        m.customProgramCacheKey = () => 'prophet-ground-bend'
        m.needsUpdate = true
      })
    })
    progress('landscape')
  }).catch(() => { progress('landscape') })

  const treePromise = loadGLB('tree').then((gltf) => {
    prepareTree(gltf.scene)
    progress('tree')
  }).catch(() => {
    // fallback: a simple tree so the stage never dies
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4a3320 }))
    trunk.position.y = 5
    treeGroup.add(trunk)
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1), new THREE.MeshStandardMaterial({ color: 0x3f7a44 }))
    crown.position.y = 11
    treeGroup.add(crown)
    progress('tree')
  })

  // Clouds: a clean procedural billboard bank; reference files contain no cloud
  // meshes. Slowly drifting high above the tree.
  const cloudsPromise = Promise.resolve().then(() => {
    buildProceduralClouds()
    progress('clouds')
  })

  const sunPromise = loadGLB('sun').then((gltf) => {
    const m = addMerged(gltf.scene, sunGroup, 20)
    m.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = false
      // The sun sits ~190 world units out; exponential fog would swallow it
      // and leave an ashen ring. Sky bodies stay crisp above the haze.
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      mats.forEach((mat) => { const mm = mat as THREE.MeshStandardMaterial; if (mm) mm.fog = false })
    })
    const glow = makeGlow(0xffd9a0, 58, 0.7)
    ;(glow.material as THREE.SpriteMaterial).fog = false
    sunGroup.add(glow)
    sunGroup.position.set(-105, 43, -150)
    progress('sun')
  }).catch(() => progress('sun'))

  const moonPromise = loadGLB('moon').then((gltf) => {
    const m = addMerged(gltf.scene, moonGroup, 14)
    m.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      mats.forEach((mat) => { const mm = mat as THREE.MeshStandardMaterial; if (mm) mm.fog = false })
    })
    const glow = makeGlow(0xaec8ff, 34, 0.5)
    ;(glow.material as THREE.SpriteMaterial).fog = false
    moonGroup.add(glow)
    moonGroup.position.set(95, 48, -140)
    progress('moon')
  }).catch(() => progress('moon'))

  // Animals/landmarks are authored into the reference landscape scene.
  const animalsPromise = Promise.resolve().then(() => { progress('animals') })

  const arkPromise = loadGLB('ark').then((gltf) => {
    // Full reference Nuh scene: ark + covenant arch + rising floodwaters.
    cloneUniqueMaterials(gltf.scene)
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = true
      m.receiveShadow = true
      const n = (m.name || '').toLowerCase()
      if (n.includes('floodwater')) {
        const mat = m.material as THREE.MeshStandardMaterial
        if (mat) { mat.transparent = true; mat.opacity = 0.88; mat.depthWrite = false; mat.userData.__flood = true }
      }
    })
    models.props.ark = gltf.scene
    progress('ark')
  }).catch(() => progress('ark'))

  const palacePromise = loadGLB('palace').then((gltf) => {
    // Full reference Sulayman scene: palace, glass courtyard, hoopoe, dunes.
    cloneUniqueMaterials(gltf.scene)
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = true
      m.receiveShadow = true
    })
    models.props.palace = gltf.scene
    progress('palace')
  }).catch(() => progress('palace'))

  // Small authored props remain available as fallbacks (not mounted when the
  // reference base landscape already contains the equivalent landmark).
  const cavePromise = Promise.resolve().then(() => { progress('cave') })
  const bonfirePromise = Promise.resolve().then(() => { progress('bonfire') })
  const wellPromise = Promise.resolve().then(() => { progress('well') })
  const whalePromise = Promise.resolve().then(() => { progress('whale') })
  const hoopoePromise = Promise.resolve().then(() => { progress('hoopoe') })

  models.props.columns = buildColumns()

  /* ---------------------------------------------------------- flood water */
  const waterGeo = new THREE.PlaneGeometry(340, 340, 40, 40)
  const waterMat = new THREE.MeshStandardMaterial({
    color: srgb(0.24, 0.34, 0.40), roughness: 0.18, metalness: 0.25,
    transparent: true, opacity: 0.82,
  })
  const water = new THREE.Mesh(waterGeo, waterMat); water.name = 'shared-flood-water'
  water.rotation.x = -Math.PI / 2
  water.position.y = -6
  water.receiveShadow = true
  worldGroup.add(water)
  const waterBase = Float32Array.from((waterGeo.attributes.position as THREE.BufferAttribute).array as Float32Array)

  /* ---------------------------------------------------------- props */
  const propPlacements: Record<PropKind, { pos: [number, number, number]; rot: number; scene?: boolean }> = {
    // Reference scenes are authored as complete compositions at origin.
    ark: { pos: [0, 0, 0], rot: 0, scene: true },
    palace: { pos: [0, 0, 0], rot: 0, scene: true },
    cave: { pos: [-42, 0, -22], rot: 0.85 },
    bonfire: { pos: [13.5, 0.6, 8.5], rot: 0 },
    well: { pos: [9.8, 0.6, 4.6], rot: -0.4 },
    whale: { pos: [-6, 2.1, -34], rot: 0 },
    hoopoe: { pos: [33, 16, -28], rot: 0 },
    columns: { pos: [-15, 0.2, -7], rot: 0.3 },
  }

  function mountProps(_kinds: PropKind[]) {
    // clear — all per-prophet scenery is built in prophetSceneGroup; no shared
    // clutter is placed around the tree. The reference diorama sits inset in
    // its own space on the vast ground.
    while (propGroup.children.length) propGroup.remove(propGroup.children[0])
    activeProps = []
  }

  /* ---------------------------------------------------------- sky/light apply */
  const tmpColor = new THREE.Color()
  const nightTop = srgb(0.012, 0.018, 0.038)
  const nightBottom = srgb(0.050, 0.070, 0.120)

  function applyEnvironment(p: Preset, nightMix: number) {
    const nt = smooth(clamp01(nightMix))
    mixColor(srgb(p.skyTop[0], p.skyTop[1], p.skyTop[2]), nightTop, nt, tmpColor)
    skyUniforms.topColor.value.copy(tmpColor)
    mixColor(srgb(p.skyBottom[0], p.skyBottom[1], p.skyBottom[2]), nightBottom, nt, tmpColor)
    skyUniforms.bottomColor.value.copy(tmpColor)

    const fogCol = mixColor(srgb(p.fog[0], p.fog[1], p.fog[2]), nightBottom, nt, new THREE.Color())
    ;(scene.fog as THREE.FogExp2).color.copy(fogCol)
    ;(scene.fog as THREE.FogExp2).density = p.fogDensity + nt * 0.006

    sunLight.color.copy(srgb(p.sun[0], p.sun[1], p.sun[2]))
    sunLight.intensity = p.sunI * (1 - nt * 0.82)
    moonLight.intensity = 0.55 * nt
    moonLight.color.set(0x9db8ff)
    hemi.color.copy(srgb(0.72, 0.82, 0.95))
    hemi.groundColor.copy(srgb(p.ground[0], p.ground[1], p.ground[2]))
    hemi.intensity = 0.55 * (1 - nt * 0.4) + 0.28 * nt
    ambient.color.copy(srgb(p.amb[0], p.amb[1], p.amb[2]))
    ambient.intensity = p.ambI * (1 - nt * 0.55) + 0.4 * nt

    starMat.opacity = Math.pow(nt, 1.4)
    sunGroup.visible = nt < 0.72
    moonGroup.visible = nt > 0.38

    waterMat.color.copy(srgb(p.water[0], p.water[1], p.water[2]))
  }

  /* ---------------------------------------------------------- weather build */
  function disposeWeather() {
    if (weatherPoints) {
      weatherGroup.remove(weatherPoints)
      weatherPoints.geometry.dispose()
      const mat = weatherPoints.material as THREE.PointsMaterial
      mat.map?.dispose()
      mat.dispose()
      weatherPoints = null
    }
    weatherPos = null
    weatherVel = null
  }

  /* A soft sprite keeps fireflies/petals/bubbles round instead of the raw
     square points that PointsMaterial draws when it has no map. Rain gets a
     vertical streak. Created once per weather rebuild and disposed with it. */
  function weatherSprite(kind: Weather) {
    const cvs = document.createElement('canvas')
    cvs.width = 64; cvs.height = 64
    const ctx = cvs.getContext('2d')
    if (!ctx) return null
    if (kind === 'rain') {
      const grad = ctx.createLinearGradient(0, 0, 0, 64)
      grad.addColorStop(0, 'rgba(255,255,255,0)')
      grad.addColorStop(0.35, 'rgba(255,255,255,.85)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = grad
      ctx.fillRect(26, 0, 12, 64)
    } else {
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
      grad.addColorStop(0, 'rgba(255,255,255,1)')
      grad.addColorStop(0.35, 'rgba(255,255,255,.85)')
      grad.addColorStop(0.72, 'rgba(255,255,255,.22)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = grad
      ctx.beginPath(); ctx.arc(32, 32, 32, 0, Math.PI * 2); ctx.fill()
    }
    const tex = new THREE.CanvasTexture(cvs)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }

  function buildWeather(kind: Weather, count: number) {
    if (kind === weatherKind && weatherPoints) return
    weatherKind = kind; requestedWeatherCount=count
    disposeWeather()
    if (kind === 'none' || count <= 0) return
    const scaledCount=quality==='low'?0:quality==='medium'?Math.ceil(count*.5):count
    if(scaledCount===0)return
    const pos = new Float32Array(scaledCount * 3)
    const vel = new Float32Array(scaledCount * 3)
    for (let i = 0; i < scaledCount; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.random() * 70
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      if (kind === 'rain') {
        pos[i*3] = x; pos[i*3+1] = 12 + Math.random() * 38; pos[i*3+2] = z
        vel[i*3] = 0.6; vel[i*3+1] = -26 - Math.random() * 14; vel[i*3+2] = 0.3
      } else if (kind === 'fireflies') {
        pos[i*3] = x * 0.5; pos[i*3+1] = 1 + Math.random() * 8; pos[i*3+2] = z * 0.5
        vel[i*3] = (Math.random() - 0.5) * 1.2; vel[i*3+1] = (Math.random() - 0.3) * 0.5; vel[i*3+2] = (Math.random() - 0.5) * 1.2
      } else if (kind === 'embers') {
        pos[i*3] = 13.5 + (Math.random() - 0.5) * 5; pos[i*3+1] = 0.5 + Math.random() * 2; pos[i*3+2] = 8.5 + (Math.random() - 0.5) * 5
        vel[i*3] = (Math.random() - 0.5) * 1.4; vel[i*3+1] = 1.6 + Math.random() * 2.4; vel[i*3+2] = (Math.random() - 0.5) * 1.4
      } else if (kind === 'dust') {
        pos[i*3] = x; pos[i*3+1] = 0.3 + Math.random() * 10; pos[i*3+2] = z
        vel[i*3] = 2.2 + Math.random() * 2; vel[i*3+1] = (Math.random() - 0.5) * 0.3; vel[i*3+2] = 0.8
      } else if (kind === 'bubbles') {
        pos[i*3] = x * 0.6; pos[i*3+1] = Math.random() * 9; pos[i*3+2] = z * 0.6
        vel[i*3] = (Math.random() - 0.5) * 0.4; vel[i*3+1] = 1.1 + Math.random() * 1.8; vel[i*3+2] = (Math.random() - 0.5) * 0.4
      } else {
        pos[i*3] = x; pos[i*3+1] = 10 + Math.random() * 30; pos[i*3+2] = z
        vel[i*3] = 0; vel[i*3+1] = -2.4 - Math.random() * 2; vel[i*3+2] = 0
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const colors: Record<string, number> = {
      rain: 0xa8c2d8, fireflies: 0xffe6a0, embers: 0xffa24d, dust: 0xe4d2a8, bubbles: 0xaee7ff, snow: 0xffffff,
    }
    const sizes: Record<string, number> = { rain: 0.6, fireflies: 0.34, embers: 0.38, dust: 0.34, bubbles: 0.4, snow: 0.46 }
    const mat = new THREE.PointsMaterial({
      color: colors[kind] ?? 0xffffff,
      size: sizes[kind] ?? 0.3,
      map: weatherSprite(kind),
      alphaTest: 0.02,
      transparent: true,
      opacity: kind === 'rain' ? 0.55 : kind === 'fireflies' ? 0.72 : 0.85,
      depthWrite: false,
      blending: kind === 'fireflies' || kind === 'embers' || kind === 'bubbles' ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: true,
    })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    weatherGroup.add(pts)
    weatherPoints = pts
    weatherPos = pos
    weatherVel = vel
    pts.visible = weatherOn
  }

  function applyQuality(tier:QualityTier){ quality=tier;try{localStorage.setItem('namets:prophet-world-quality',tier)}catch{/* blocked */}; const pixelCap=quality==='low'?1:isMobile?1.5:quality==='high'?1.75:1.5;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,pixelCap));renderer.shadowMap.enabled=quality==='high'&&!isMobile;sunLight.castShadow=renderer.shadowMap.enabled;sunLight.shadow.mapSize.set(renderer.shadowMap.enabled?2048:1024,renderer.shadowMap.enabled?2048:1024);renderer.shadowMap.needsUpdate=true; const kind=weatherKind;const count=requestedWeatherCount;disposeWeather();weatherKind='none';if(kind!=='none')buildWeather(kind,count);renderer.render(scene,camera); }

  /* ---------------------------------------------------------- per prophet scenes */
  const prophetSceneCache = new Map<string, THREE.Group>()
  let activeProphetSceneSlug = ''
  let requestedProphetSceneSlug = ''
  let sceneSwitchTimer: number | null = null
  let sceneSwitchSerial = 0
  let sceneTransitionSeconds = 1.5
  let gardenHunt = false
  let lastLightning = false

  const PROPHET_FOCUS_NAMES: Record<string, string> = {
    adam: 'adam-scene', idris: 'idris-scene', nuh: 'nuh-scene', hud: 'hud-scene', salih: 'salih-scene',
    ibrahim: 'ibrahim-fire-scene', lut: 'lut-scene', ismail: 'ismail-scene', ishaq: 'ishaq-scene', yaqub: 'yaqub-scene',
    yusuf: 'yusuf-scene', ayyub: 'ayyub-scene', shuayb: 'shuayb-scene', musa: 'musa-parted-sea-scene',
    harun: 'harun-scene', 'dhul-kifl': 'dhul-kifl-scene', dawud: 'dawud-scene', sulayman: 'sulayman-scene',
    ilyas: 'ilyas-scene', alyasa: 'alyasa-scene', yunus: 'yunus-scene', zakariyya: 'zakariyya-scene',
    yahya: 'yahya-scene', isa: 'isa-scene', muhammad: 'muhammad-hira-scene',
  }

  function focusProphetScene(slug: string | undefined) {
    if (!slug) { target.set(0, CAMERA_TARGET_Y, 0); return }
    const focusName = PROPHET_FOCUS_NAMES[slug] || `${slug}-scene`
    let station = prophetSceneGroup.getObjectByName(focusName)
    if (!station) station = prophetSceneCache.get(slug)?.getObjectByName(focusName)
    if (!station && slug === 'ibrahim') station = prophetSceneGroup.getObjectByName('ibrahim-fire-scene') ?? prophetSceneCache.get(slug)?.getObjectByName('ibrahim-fire-scene')
    if (!station && slug === 'musa') station = prophetSceneGroup.getObjectByName('musa-parted-sea-scene') ?? prophetSceneCache.get(slug)?.getObjectByName('musa-parted-sea-scene')
    if (!station && slug === 'sulayman') station = prophetSceneGroup.getObjectByName('sulayman-scene') ?? prophetSceneCache.get(slug)?.getObjectByName('sulayman-scene')
    if (!station && slug === 'muhammad') station = prophetSceneGroup.getObjectByName('muhammad-hira-scene') ?? prophetSceneCache.get(slug)?.getObjectByName('muhammad-hira-scene')
    const pos = new THREE.Vector3()
    if (station) {
      // Stations are laid out in final coordinates inside the per-prophet root;
      // read authored local positions because mountProphetScene starts its
      // scale-in at .001. Reading rendered world positions here would shrink
      // every station back toward the tree.
      pos.copy(station.position); pos.y = Math.max(2.4, pos.y + 3.2);
    } else pos.set(0, CAMERA_TARGET_Y, 0)
    target.copy(pos); target.y = Math.max(3.2, Math.min(5.4, pos.y))
    const a = Math.atan2(pos.x, pos.z || 0.0001)
    thetaTarget = a
    phiTarget = Math.max(0.85, Math.min(1.32, phiTarget || 1.18))
    radiusTarget = slug === 'nuh' ? 38 : slug === 'ibrahim' || slug === 'musa' || slug === 'muhammad' || slug === 'sulayman' ? 30 : 24
  }

  function removeProphetSceneInstance(instance: THREE.Object3D) {
    instance.parent?.remove(instance); disposeClonedMaterials(instance)
  }

  function prepareProphetScene(key: string): THREE.Group | null {
    let scene = prophetSceneCache.get(key)
    if (!scene) {
      const built = buildProphetScene(key)
      if (!built) return null
      scene = built; prophetSceneCache.set(key, scene)
    }
    return scene
  }

  function addProphetSceneInstance(key: string) {
    const scene = prepareProphetScene(key); if (!scene) return
    const instance = scene.clone(true); cloneUniqueMaterials(instance)
    instance.name = `${key}-active-scene`
    instance.scale.setScalar(0.001); instance.position.y=0; instance.rotation.y=0
    instance.userData.appearAt = elapsed; instance.userData.targetScale = 1; instance.userData.leaving=false
    if(gardenHunt){ const hidden=new THREE.Mesh(new THREE.SphereGeometry(.13,9,7),new THREE.MeshStandardMaterial({color:0xe4cf95,emissive:0xe4cf95,emissiveIntensity:.5,roughness:.5}));hidden.name='prophet-hidden-detail';hidden.userData.sceneTag='prophet-hidden-detail';hidden.position.set(12,.45,12);hidden.castShadow=false;instance.add(hidden);hidden.visible=false }
    prophetSceneGroup.add(instance);if(key==='sulayman')void mountAuthoredSulaymanPalace()
  }

  function mountProphetScene(slug: string | undefined) {
    const key = slug || ''
    if (key === requestedProphetSceneSlug) return
    requestedProphetSceneSlug = key; activeProphetSceneSlug = key
    sceneSwitchSerial++
    const serial=sceneSwitchSerial
    if (sceneSwitchTimer!=null) { window.clearTimeout(sceneSwitchTimer); sceneSwitchTimer=null }
    sceneTransitionSeconds=reducedMotion?.3:1.5

    const existing=prophetSceneGroup.children.slice()
    // Fully build incoming cached geometry + cloned materials; only disposable
    // scene instances change, never the central tree or shared asset cache.
    if (key) prepareProphetScene(key)
    if (!existing.length || reducedMotion) {
      existing.forEach(removeProphetSceneInstance)
      if (key) addProphetSceneInstance(key)
      return
    }

    // Collapse (1.2s) + hold (.3s) + rebuild (1.5s); reduced motion uses a
    // short rebuild + environment cross-fade in setTarget.
    existing.forEach((scene)=>{ scene.userData.leaving=true;scene.userData.exitAt=elapsed;scene.userData.exitScale=scene.scale.x;scene.userData.exitY=scene.position.y })
    const rebuild=()=>{
      if(disposed || serial!==sceneSwitchSerial)return
      prophetSceneGroup.children.slice().forEach(removeProphetSceneInstance)
      if(key) addProphetSceneInstance(key)
      sceneSwitchTimer=null
    }
    sceneSwitchTimer=window.setTimeout(rebuild,1200+300)
  }

  /* ---------------------------------------------------------- authored prop extraction */
  async function mountAuthoredSulaymanPalace() {
    try {
      const gltf=await loadGLB('palace'); const source=gltf.scene.getObjectByName('Palace_of_Sulayman_Group'); if(!source)return
      const sceneRoot=prophetSceneGroup.children.find(o=>o.name==='sulayman-scene' && !o.userData.leaving) ?? prophetSceneGroup.getObjectByName('sulayman-scene');if(!sceneRoot||activeProphetSceneSlug!=='sulayman')return
      if(sceneRoot.getObjectByName('sulayman-palace')?.userData.authored)return
      const generated=sceneRoot.getObjectByName('sulayman-palace');if(generated){generated.visible=false;generated.name='sulayman-palace-fallback'}
      const cloned=source.clone(true);cloneUniqueMaterials(cloned);cloned.visible=true;const holder=new THREE.Group();holder.name='sulayman-palace';holder.userData.sceneTag='sulayman-palace';holder.userData.authored=true;holder.add(cloned);cloned.updateMatrixWorld(true);fitToSize(holder,22);const box=new THREE.Box3().setFromObject(holder);const center=box.getCenter(new THREE.Vector3());const placement=new THREE.Vector3(0,0,-4);holder.position.set(placement.x-center.x,placement.y-box.min.y,placement.z-center.z);holder.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});sceneRoot.add(holder)
      const generatedGlass=sceneRoot.getObjectByName('sulayman-glass-courtyard');if(generatedGlass)generatedGlass.visible=false
      // Keep generated scene names/tags + procedural fallback if extraction fails.
    }catch{/* keep tested procedural palace */}
  }

  /* ---------------------------------------------------------- intro */
  const INTRO_STORAGE_KEY='namets:prophet-world-intro-seen'
  function markIntroSeen(){ try{localStorage.setItem(INTRO_STORAGE_KEY,'1')}catch{/* blocked storage */} }
  function restoreNodeReveal(){ nodeGroups.forEach((g,i)=>{if(!g)return;g.scale.setScalar(1);g.position.copy(nodeBase[i]??g.position);const mats=nodeMaterials[i]||[];mats.forEach(m=>{m.emissiveIntensity=0})}) }
  function finishIntro(){ introStarted=true;introT=100;treeGroup.scale.setScalar(TREE_TARGET_SCALE);treeGroup.rotation.z=0;introSeed.visible=false;restoreNodeReveal();treeGrounded=false;markIntroSeen(); }
  function startIntro(){ introStarted=true;introT=0;treeGroup.scale.setScalar(.001);treeGroup.position.set(0,TREE_GROUND,0);treeGroup.rotation.y=-.25;treeGroup.rotation.z=0;introSeed.visible=true;introSeed.scale.setScalar(.001);introSeed.position.set(0,.32,0);restoreNodeReveal();nodeGroups.forEach(g=>g?.scale.setScalar(.001));treeGrounded=false; }

  /* ---------------------------------------------------------- scene target */
  function setTarget(spec: SceneSpec, opts?: { immediate?: boolean }) {
    const p = PRESETS[spec.preset]
    fromPreset = toPreset
    toPreset = p
    transitionT = opts?.immediate ? 1 : 0
    transitionDur = reducedMotion?.35 : 1.7
    bend = 1
    waterTarget = 4.6 * spec.water
    pendingProps = [...new Set([...BASE_PROPS, ...spec.props])]
    buildWeather(p.weather, p.weatherCount)
    if (opts?.immediate) {
      mountProps(pendingProps)
      activeProps = [...pendingProps]
      waterLevel = waterTarget
      applyEnvironment(p, Math.max(p.night, userNight))
    }
  }

  function applySlug(slug: string | undefined) {
    if (!slug || !PROPHET_SPECS[slug]) {
      setTarget({ preset: 'garden', props: [], water: 0 })
      mountProphetScene(undefined)
      return
    }
    setTarget(PROPHET_SPECS[slug])
    if (slug === 'nuh' || slug === 'musa') waterTarget = 0
    mountProphetScene(slug)
  }

  /* ---------------------------------------------------------- camera */
  const target = new THREE.Vector3(0, CAMERA_TARGET_Y, 0)
  let radius = CAMERA_RADIUS
  let radiusTarget = CAMERA_RADIUS
  let theta = 0.6
  let phi = 1.42
  let thetaTarget = theta
  let phiTarget = phi
  let autoRotate = true
  let idleT = 0
  let chapterTween: gsap.core.Tween | null = null
  let dragging = false
  let moved = 0
  let lastX = 0
  let lastY = 0
  let pinchDist = 0
  const pointers = new Map<number, { x: number; y: number }>()

  const onPointerDown = (e: PointerEvent) => {
    chapterTween?.kill(); chapterTween=null
    canvas.setPointerCapture?.(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    dragging = true
    moved = 0
    lastX = e.clientX
    lastY = e.clientY
    autoRotate = false
    idleT = 0
    canvas.style.cursor = 'grabbing'
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y)
    }
  }
  const onPointerMove = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (!dragging) return
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinchDist > 0) radiusTarget = Math.max(10, Math.min(120, radiusTarget - (d - pinchDist) * 0.10))
      pinchDist = d
      return
    }
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    moved += Math.abs(dx) + Math.abs(dy)
    // Match three.js OrbitControls directions, smoothed toward targets.
    thetaTarget -= dx * 0.005
    phiTarget = Math.max(0.35, Math.min(1.42, phiTarget - dy * 0.0035))
    lastX = e.clientX
    lastY = e.clientY
  }
  const onPointerUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId)
    canvas.releasePointerCapture?.(e.pointerId)
    if (pointers.size === 0) {
      dragging = false
      canvas.style.cursor = ''
      // click (not drag) → pick a tree node
      if (moved < 8) pickNode(e.clientX, e.clientY)
    }
  }
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    radiusTarget = Math.max(10, Math.min(120, radiusTarget + e.deltaY * 0.018))
  }

  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  function pickNode(clientX: number, clientY: number) {
    if (!nodeMeshes.length) return
    const rect = canvas.getBoundingClientRect()
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hits = raycaster.intersectObjects(nodeMeshes, false)
    if (!hits.length) return
    let o: THREE.Object3D | null = hits[0].object
    while (o && typeof o.userData.prophetIndex !== 'number') o = o.parent
    if (o && typeof o.userData.prophetIndex === 'number') options.onNodePick?.(o.userData.prophetIndex)
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('wheel', onWheel, { passive: false })

  /* ---------------------------------------------------------- resize */
  const onResize = () => {
    const w = canvas.clientWidth || 800
    const h = canvas.clientHeight || 600
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  window.addEventListener('resize', onResize)
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null
  ro?.observe(canvas)
  onResize()

  /* ---------------------------------------------------------- animate */
  const clock = new THREE.Clock()
  let raf = 0
  let started = false

  function startLoop() {
    if (started || disposed) return
    started = true
    frame()
  }

  function frame() {
    if (disposed) return
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, clock.getDelta())
    elapsed += dt
    idleT += dt
    if (idleT > 5 && !reducedMotion) autoRotate = true

    if (introStarted) introT += dt
    timeU.value = elapsed

    // bend decay
    bend = Math.max(0, bend - dt / 1.5)
    bendU.value = smooth(bend) * 0.55

    // transition
    if (transitionT < 1) {
      transitionT = Math.min(1, transitionT + dt / transitionDur)
      const t = smooth(transitionT)
      const nightTarget = Math.max(lerp(fromPreset.night, toPreset.night, t), userNight)
      nightShown += (nightTarget - nightShown) * Math.min(1, dt * 2.6)
      const nMix = nightShown
      const blended: Preset = {
        ...toPreset,
        skyTop: [lerp(fromPreset.skyTop[0], toPreset.skyTop[0], t), lerp(fromPreset.skyTop[1], toPreset.skyTop[1], t), lerp(fromPreset.skyTop[2], toPreset.skyTop[2], t)],
        skyBottom: [lerp(fromPreset.skyBottom[0], toPreset.skyBottom[0], t), lerp(fromPreset.skyBottom[1], toPreset.skyBottom[1], t), lerp(fromPreset.skyBottom[2], toPreset.skyBottom[2], t)],
        fog: [lerp(fromPreset.fog[0], toPreset.fog[0], t), lerp(fromPreset.fog[1], toPreset.fog[1], t), lerp(fromPreset.fog[2], toPreset.fog[2], t)],
        fogDensity: lerp(fromPreset.fogDensity, toPreset.fogDensity, t),
        sun: [lerp(fromPreset.sun[0], toPreset.sun[0], t), lerp(fromPreset.sun[1], toPreset.sun[1], t), lerp(fromPreset.sun[2], toPreset.sun[2], t)],
        sunI: lerp(fromPreset.sunI, toPreset.sunI, t),
        amb: [lerp(fromPreset.amb[0], toPreset.amb[0], t), lerp(fromPreset.amb[1], toPreset.amb[1], t), lerp(fromPreset.amb[2], toPreset.amb[2], t)],
        ambI: lerp(fromPreset.ambI, toPreset.ambI, t),
        ground: [lerp(fromPreset.ground[0], toPreset.ground[0], t), lerp(fromPreset.ground[1], toPreset.ground[1], t), lerp(fromPreset.ground[2], toPreset.ground[2], t)],
        water: [lerp(fromPreset.water[0], toPreset.water[0], t), lerp(fromPreset.water[1], toPreset.water[1], t), lerp(fromPreset.water[2], toPreset.water[2], t)],
        weather: toPreset.weather,
        weatherCount: toPreset.weatherCount,
        night: nMix,
      }
      applyEnvironment(blended, nMix)
      if (transitionT >= 0.42 && pendingProps.join() !== activeProps.join()) {
        mountProps(pendingProps)
      }
    } else {
      const nightTarget = Math.max(toPreset.night, userNight)
      nightShown += (nightTarget - nightShown) * Math.min(1, dt * 2.6)
      applyEnvironment(toPreset, nightShown)
    }

    // water level ease + ripple
    waterLevel = lerp(waterLevel, waterTarget, dt * 1.1)
    water.position.y = waterLevel + Math.sin(elapsed * 0.9) * 0.06 - 0.02
    // The reference Nuh scene carries its own authored floodwater.
    const hasRefFlood = activeProphetSceneSlug === 'nuh'
    const hasOwnOcean = activeProphetSceneSlug === 'nuh' || activeProphetSceneSlug === 'musa' || activeProphetSceneSlug === 'yunus'
    water.visible = waterLevel > 0.15 && !hasRefFlood && !hasOwnOcean
    const wpos = water.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < wpos.count; i++) {
      const x = waterBase[i*3]
      const y = waterBase[i*3+1]
      wpos.setZ(i, Math.sin(x * 0.11 + elapsed * 1.2) * 0.22 + Math.cos(y * 0.16 + elapsed * 0.8) * 0.16)
    }
    wpos.needsUpdate = true
    water.geometry.computeVertexNormals()

    // tree growth + node reveal — optional seed-to-tree intro; tree itself
    // remains permanently at origin and is never destroyed/rebuilt per scene.
    if (introStarted) {
      const trunkQ=reducedMotion ? clamp01(introT/.45) : clamp01((introT-.75)/6)
      const grow = easeOutCubic(trunkQ); const motionElapsed=reducedMotion?0:elapsed
      const scaleNow = 0.001 + grow * (TREE_TARGET_SCALE - 0.001)
      treeGroup.scale.setScalar(scaleNow)
      treeGroup.rotation.y = -0.25 + (reducedMotion ? 0 : Math.sin(elapsed * 0.24) * 0.035)
      if (introSeed.visible) { const seedQ=clamp01(introT/.75); introSeed.scale.setScalar(.001+Math.sin(seedQ*Math.PI/2)*.55); introSeed.position.y=.3; introSeed.visible=introT < (reducedMotion?.45:1.15) }
      if (grow >= 1 && !treeGrounded) {
        // The authored diorama already places the tree on its garden bed, so
        // never shift it during/after the intro. (Box3 grounding used to sink
        // the re-exported tree by its own authored root height.)
        treeGroup.updateMatrixWorld(true); treeGrounded=true
      }
      treeGroup.rotation.z = reducedMotion ? 0 : Math.sin(elapsed * 0.42) * 0.008
      nodeGroups.forEach((g, i) => {
        if (!g) return
        const t0 = reducedMotion ? .4 + i * .015 : 3.4 + i * .085
        const rv = easeOutBack(clamp01((introT - t0) / (reducedMotion?.15:.55))); const base = nodeBase[i] ?? g.position; g.scale.setScalar(Math.max(0.001, rv)); const idle=!reducedMotion && introT>t0+1
        g.position.set(base.x + (idle ? Math.sin(motionElapsed * .9 + i * 1.7) * .03 : 0), base.y + (idle ? Math.sin(motionElapsed * 1.2 + i * .9) * .045 : 0), base.z + (idle ? Math.cos(motionElapsed * .8 + i * 1.3) * .03 : 0))
        const mats = nodeMaterials[i] || []; const isActive=i===activeIndex; const pulse=isActive?(reducedMotion?1.2:1.2+Math.sin(motionElapsed*3.4)*.35):0; mats.forEach((m)=>{m.emissive.setHex(isActive?0xffc45a:0x000000);m.emissiveIntensity=pulse})
      })
    }
    // shared vast world: river flow + separate landmarks
    const baseRiver = scene.getObjectByName('base-river-water') as THREE.Mesh | null
    if (baseRiver) {
      const rm = baseRiver.material as THREE.MeshStandardMaterial
      if (rm.map) { rm.map.offset.y -= dt * .22; rm.map.offset.x = Math.sin(elapsed * .3) * .015; }
      rm.opacity = .78 + Math.sin(elapsed * 1.3) * .08
      baseRiver.position.y = .04 + Math.sin(elapsed * 1.4) * .012
    }

    // Authored animals: grazing bob, tail-sway and a slow drift, so the
    // diorama feels inhabited without deforming the mesh.
    landAnimals.forEach((a, i) => {
      const t = elapsed
      if (a.kind === 'sheep' || a.kind === 'ram') {
        a.obj.position.x = a.basePos.x + Math.sin(t * 0.16 + a.phase) * 0.05
        a.obj.position.z = a.basePos.z + Math.cos(t * 0.13 + a.phase) * 0.05
        a.obj.position.y = a.basePos.y + Math.max(0, Math.sin(t * 0.7 + a.phase)) * 0.008
        a.obj.rotation.y = a.baseRot + Math.sin(t * 0.11 + a.phase) * 0.16
      } else {
        a.obj.position.x = a.basePos.x + Math.sin(t * 0.08 + a.phase) * 0.12
        a.obj.position.z = a.basePos.z + Math.cos(t * 0.06 + a.phase) * 0.12
        a.obj.position.y = a.basePos.y + Math.max(0, Math.sin(t * 0.5 + a.phase)) * 0.01
        a.obj.rotation.y = a.baseRot + Math.sin(t * 0.07 + a.phase) * 0.12
      }
      if (reducedMotion) {
        a.obj.position.copy(a.basePos); a.obj.rotation.y = a.baseRot
      }
      void i
    })

    // Resident birds wheel above the garden; wings flap in opposite phase.
    birds.forEach((b) => {
      const a = elapsed * b.speed + b.phase
      b.group.position.set(
        b.center.x + Math.cos(a) * b.radius,
        b.height + Math.sin(a * 1.7) * 0.7,
        b.center.z + Math.sin(a) * b.radius,
      )
      b.group.rotation.y = -a + Math.PI / 2
      b.group.rotation.z = Math.sin(a * 1.4) * 0.08
      const flap = reducedMotion ? 0.12 : Math.sin(elapsed * 7.5 + b.phase) * 0.55
      b.wingL.rotation.z = flap
      b.wingR.rotation.z = -flap
    })

    // per-prophet authored + procedural scenes; shared collapse + rebuild
    prophetSceneGroup.children.forEach((scene) => {
      if(scene.userData.leaving){
        const started=(scene.userData.exitAt as number)??elapsed; const t=clamp01((elapsed-started)/(reducedMotion?.2:1.2)); const q=easeOutCubic(t); const startScale=Number(scene.userData.exitScale??1); const startY=Number(scene.userData.exitY??0); scene.scale.setScalar(Math.max(.001,startScale*(1-q)));scene.position.y=startY - q*.35;scene.visible=t<.98;return
      }
      const started = (scene.userData.appearAt as number) ?? elapsed
      const t = clamp01((elapsed - started) / (reducedMotion?.25:1.5))
      const s = reducedMotion ? smooth(t) : easeOutBack(t); scene.visible=true
      scene.scale.setScalar(Math.max(0.001, s))
      scene.rotation.y = reducedMotion ? 0 : Math.sin(elapsed * 0.045) * 0.012
      if (t >= 1) animateProphetScene(scene, activeProphetSceneSlug, elapsed, dt, reducedMotion)
    })
    if(activeProphetSceneSlug==='nuh'){const lightning=prophetSceneGroup.getObjectByName('nuh-lightning');const on=!!lightning?.visible;if(on&&!lastLightning&&weatherOn){const distance=lightning!.getWorldPosition(new THREE.Vector3()).length();ambience.playThunder(Math.min(1500,Math.max(120,distance/343*1000)))}lastLightning=on}else lastLightning=false
    if(activeProphetSceneSlug==='zakariyya'){const phase=(elapsed%12)/12;ambience.duck(phase>.42&&phase<.68)}else ambience.duck(false)

    // props appear + special motion
    propGroup.children.forEach((obj) => {
      const appearAt = (obj.userData.appearAt as number) ?? 0
      const t = clamp01((transitionT - appearAt) / 0.55)
      const s = easeOutBack(t)
      const baseScale = obj.userData.baseScale as THREE.Vector3 | undefined
      if (baseScale) obj.scale.copy(baseScale).multiplyScalar(Math.max(0.001, s))
      else obj.scale.setScalar(Math.max(0.001, s))
      if (obj.userData.propKind === 'whale') {
        const a = elapsed * 0.14
        obj.position.set(Math.cos(a) * 40, 1.5 + waterLevel * 0.35 + Math.sin(elapsed * 0.7) * 0.4, Math.sin(a) * 40 - 4)
        obj.rotation.y = -a + Math.PI / 2
        obj.rotation.z = Math.sin(elapsed * 0.6) * 0.05
      } else if (obj.userData.propKind === 'hoopoe') {
        const a = elapsed * 0.55 + 1.2
        obj.position.set(33 + Math.cos(a) * 9, 15 + Math.sin(elapsed * 1.4) * 0.9, -28 + Math.sin(a) * 9)
        obj.rotation.y = -a + Math.PI / 2
        obj.rotation.z = Math.sin(elapsed * 6.5) * 0.22
      } else if (obj.userData.propKind === 'ark') {
        obj.position.y = Math.max(0.3, waterLevel) + 0.55 + Math.sin(elapsed * 0.7) * 0.14
        obj.rotation.z = Math.sin(elapsed * 0.55) * 0.012
      } else if (obj.userData.propKind === 'bonfire') {
        obj.rotation.y = Math.sin(elapsed * 0.15) * 0.03
      }
    })

    // bonfire flame flicker (material names from Blender)
    propGroup.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const mat = mesh.material as THREE.MeshStandardMaterial
      if (!mat || !mat.name) return
      if (mat.name.includes('flame')) {
        const s = 0.9 + Math.sin(elapsed * 9 + mesh.id) * 0.09
        mesh.scale.set(s, 1 + Math.sin(elapsed * 11 + mesh.id) * 0.12, s)
      }
    })

    // clouds drift as one vast bank, each cloud breathing slightly
    cloudGroup.rotation.y = elapsed * 0.0032
    cloudGroup.position.x = Math.sin(elapsed * 0.01) * 5
    cloudGroup.position.z = Math.cos(elapsed * 0.008) * 5
    cloudGroup.children.forEach((c, i) => {
      const baseY = typeof c.userData.baseY === 'number' ? c.userData.baseY : (c.userData.baseY = c.position.y)
      c.position.y = baseY + Math.sin(elapsed * 0.22 + i * 1.3) * 1.3
      c.rotation.y = Math.sin(elapsed * 0.025 + i) * 0.08
    })

    // animals settle
    animalGroup.position.y = Math.sin(elapsed * 0.6) * 0.015

    // sun / moon float
    sunGroup.position.y = 43 + Math.sin(elapsed * 0.08) * 1.6
    moonGroup.position.y = 48 + Math.sin(elapsed * 0.1 + 2) * 1.6
    stars.rotation.y = elapsed * 0.004

    // weather
    if (weatherPoints && weatherPos && weatherVel && weatherOn) {
      const pos = weatherPos
      const vel = weatherVel
      const n = pos.length / 3
      const kind = weatherKind
      for (let i = 0; i < n; i++) {
        let x = pos[i*3] + vel[i*3] * dt
        let y = pos[i*3+1] + vel[i*3+1] * dt
        let z = pos[i*3+2] + vel[i*3+2] * dt
        if (kind === 'rain') {
          if (y < 0.2) { y = 34 + Math.random() * 18; const a = Math.random() * Math.PI * 2; const r = Math.random() * 70; x = Math.cos(a) * r; z = Math.sin(a) * r }
        } else if (kind === 'fireflies') {
          if (y < 0.6 || y > 10) vel[i*3+1] *= -1
          if (x > 40 || x < -40) vel[i*3] *= -1
          if (z > 40 || z < -40) vel[i*3+2] *= -1
        } else if (kind === 'embers') {
          if (y > 14) { y = 0.8; x = 13.5 + (Math.random() - 0.5) * 4; z = 8.5 + (Math.random() - 0.5) * 4 }
        } else if (kind === 'dust') {
          if (x > 70) { x = -70; z = (Math.random() - 0.5) * 120 }
          if (y > 12) y = 0.4
        } else if (kind === 'bubbles') {
          if (y > 12) { y = 0.3; const a = Math.random() * Math.PI * 2; const r = Math.random() * 40; x = Math.cos(a) * r; z = Math.sin(a) * r }
        } else if (kind === 'snow') {
          if (y < 0.2) { y = 30; x = (Math.random() - 0.5) * 80; z = (Math.random() - 0.5) * 80 }
        }
        pos[i*3] = x; pos[i*3+1] = y; pos[i*3+2] = z
      }
      const attr = weatherPoints.geometry.attributes.position as THREE.BufferAttribute
      attr.needsUpdate = true
      weatherPoints.visible = true
    } else if (weatherPoints) {
      weatherPoints.visible = false
    }

    // camera — smooth orbit + zoom; inverted-correct drag targets.
    if (autoRotate && !dragging && !reducedMotion) thetaTarget += dt * 0.025
    theta = lerp(theta, thetaTarget, Math.min(1, dt * 12))
    phi = lerp(phi, phiTarget, Math.min(1, dt * 12))
    radius = lerp(radius, radiusTarget, Math.min(1, dt * 3.2))
    const sx = Math.sin(phi) * Math.sin(theta)
    const sy = Math.cos(phi)
    const sz = Math.sin(phi) * Math.cos(theta)
    camera.position.set(target.x + sx * radius, target.y + sy * radius, target.z + sz * radius)
    camera.lookAt(target)

    renderer.render(scene, camera)
  }

  /* ---------------------------------------------------------- start */
  // Load the core world first so the reference tree/landscape appears fast.
  const coreAssets = Promise.all([
    landPromise, treePromise, cloudsPromise, sunPromise, moonPromise, animalsPromise,
  ])
  // Prophet-specific authored scenes (Nuh/Sulayman) load in background.
  const sceneAssets = Promise.all([
    arkPromise, palacePromise, cavePromise, bonfirePromise, wellPromise, whalePromise, hoopoePromise,
  ])

  coreAssets.then(() => {
    if (disposed) return
    options.onProgress?.(100, 'Entering the world')
    buildWeather(toPreset.weather, toPreset.weatherCount)
    applyEnvironment(toPreset, Math.max(toPreset.night, userNight))
    let introSeen=false;try{introSeen=localStorage.getItem(INTRO_STORAGE_KEY)==='1'}catch{/* blocked */}
    if(reducedMotion || introSeen)finishIntro();else startIntro(); options.onReady?.(handle); startLoop()
    // Mount once the relevant scene is ready (may already be ready).
    void sceneAssets.then(() => {
      if (disposed) return
      mountProps(pendingProps)
      activeProps = [...pendingProps]
    })
  }).catch(() => {
    if (disposed) return
    let introSeen=false;try{introSeen=localStorage.getItem(INTRO_STORAGE_KEY)==='1'}catch{/* blocked */}
    if(reducedMotion || introSeen)finishIntro();else startIntro(); options.onReady?.(handle);startLoop()
  })

  // render the sky immediately behind the loading veil
  startLoop()

  /* ---------------------------------------------------------- handle */
  const handle: WorldHandleLike = {
    setScene(name: string) {
      const alias = SCENE_ALIASES[name]
      if (!alias) return
      setTarget({ preset: alias.preset, props: BASE_PROPS, water: alias.water ?? 0 })
      mountProphetScene(undefined)
      radiusTarget = CAMERA_RADIUS
    },
    setProphet(slug: string | undefined) {
      applySlug(slug)
      radiusTarget = slug ? CAMERA_PROPHET_RADIUS : CAMERA_RADIUS
      focusProphetScene(slug)
      idleT = 0
    },
    setActiveIndex(index: number) {
      activeIndex = Math.max(-1, Math.min(24, index))
    },
    setTimeOfDay(t: number) {
      userNight = clamp01(t)
    },
    setWeather(enabled: boolean) {
      weatherOn = enabled
      if (weatherPoints) weatherPoints.visible = enabled
    },
    chapter(n: number) {
      const chapterIndex=Math.max(0,Math.floor(Number.isFinite(n)?n:0)); 
      const active=prophetSceneGroup.children.find((o)=>!o.userData.leaving); if(!active){focusProphetScene(requestedProphetSceneSlug);return}; active.userData.chapter=chapterIndex
      const focusName=PROPHET_FOCUS_NAMES[requestedProphetSceneSlug] || `${requestedProphetSceneSlug}-scene`; const named=active.getObjectByName(focusName); const pool=active.children.filter((o)=>o.name.endsWith('-scene') || o.userData.sceneTag || (o as THREE.Mesh).isMesh); const choices=pool.length?pool:active.children; const station=chapterIndex===0?(named??choices[0]):(choices[chapterIndex % Math.max(1,choices.length)]??named); if(!station){focusProphetScene(requestedProphetSceneSlug);return}
      const local=station.position.clone();const pos=local.add(active.position); const destY=Math.max(3.2,Math.min(5.4,pos.y+2.4)); const destX=pos.x;const destZ=pos.z; const angle=Math.atan2(destX,destZ || .0001); const state={x:target.x,y:target.y,z:target.z,theta:thetaTarget,phi:phiTarget,radius:radiusTarget};chapterTween?.kill(); 
      chapterTween=gsap.to(state,{x:destX,y:destY,z:destZ,theta:angle + (chapterIndex%3-1)*.12,phi:chapterIndex===0?1.18:1.08 + (chapterIndex%3)*.07,radius:chapterIndex===0?(requestedProphetSceneSlug==='nuh'?38:requestedProphetSceneSlug==='musa'||requestedProphetSceneSlug==='ibrahim'||requestedProphetSceneSlug==='muhammad'||requestedProphetSceneSlug==='sulayman'?30:24):26 + (chapterIndex%4)*2,duration:reducedMotion?.1:1.4,ease:'power3.inOut',onUpdate(){target.set(state.x,state.y,state.z);thetaTarget=state.theta;phiTarget=state.phi;radiusTarget=state.radius},onComplete(){chapterTween=null}})
      idleT=0
    },
    resetView() {
      chapterTween?.kill();chapterTween=null
      target.set(0, CAMERA_TARGET_Y, 0)
      theta = 0.6
      thetaTarget = 0.6
      phi = 1.42
      phiTarget = 1.42
      radiusTarget = CAMERA_RADIUS
      autoRotate = !reducedMotion
    },
    setQuality(tier){ applyQuality(tier) },
    setReducedMotion(enabled){ reducedMotion=enabled;autoRotate=!enabled;if(enabled){chapterTween?.kill();chapterTween=null;if(introStarted)finishIntro();} sceneTransitionSeconds=enabled?.3:1.5; },
    setGardenHunt(enabled){ gardenHunt=enabled;const active=prophetSceneGroup.children.find(o=>!o.userData.leaving);if(active&&enabled&&!active.getObjectByName('prophet-hidden-detail')){const hidden=new THREE.Mesh(new THREE.SphereGeometry(.13,9,7),new THREE.MeshStandardMaterial({color:0xe4cf95,emissive:0xe4cf95,emissiveIntensity:.5,roughness:.5}));hidden.name='prophet-hidden-detail';hidden.position.set(12,.45,12);hidden.visible=false;active.add(hidden)}prophetSceneGroup.traverse(o=>{if(o.name==='prophet-hidden-detail')o.visible=false}) },
    revealHidden(){ const hidden=prophetSceneGroup.getObjectByName('prophet-hidden-detail');if(!hidden)return false;hidden.visible=true;return true },
    replayIntro(){ startIntro(); },
    skipIntro(){ finishIntro(); },
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('wheel', onWheel)
      ro?.disconnect()
      starGeo.dispose()
      starMat.dispose()
      waterGeo.dispose()
      waterMat.dispose()
      disposeWeather(); if(sceneSwitchTimer!=null)window.clearTimeout(sceneSwitchTimer);sceneSwitchTimer=null;sceneSwitchSerial++;chapterTween?.kill();chapterTween=null
      // Dispose generated scenery, mounted clones, rendered tree + landscape;
      // per-prophet templates are separately disposed. Source GLBs are not
      // destroyed in the reopening module cache, but no scene resources leak.
      disposeCachedScene(scene); prophetSceneCache.forEach(disposeCachedScene); prophetSceneCache.clear()
      starGeo.dispose();starMat.dispose();waterGeo.dispose();waterMat.dispose();skyGeo.dispose();skyMat.dispose();glowTex.dispose();introSeed.geometry.dispose();introSeedMaterial.dispose();renderer.dispose(); renderer.renderLists.dispose()
    },
  }

  /* Debug handle for QA — lets us inspect and steer the live scene from Playwright. */
  function dbgBounds(o: THREE.Object3D | undefined) {
    if (!o) return null
    o.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(o)
    const size = new THREE.Vector3(); const center = new THREE.Vector3()
    box.getSize(size); box.getCenter(center)
    return {
      min: box.min.toArray().map((n) => +n.toFixed(3)),
      max: box.max.toArray().map((n) => +n.toFixed(3)),
      size: size.toArray().map((n) => +n.toFixed(3)),
      center: center.toArray().map((n) => +n.toFixed(3)),
    }
  }

  ;(window as unknown as Record<string, unknown>).__pws = {
    ...handle,
    scene,
    camera,
    renderer,
    sunLight,
    hemi,
    ambient,
    getState: () => ({
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      cam: camera.position.toArray().map((n) => +n.toFixed(2)),
      target: target.toArray(),
      fog: (scene.fog as THREE.FogExp2).density,
      skyTop: skyUniforms.topColor.value.getHexString(),
      skyBottom: skyUniforms.bottomColor.value.getHexString(),
      sun: sunLight.intensity,
      exposure: renderer.toneMappingExposure,
      treeScale: treeGroup.scale.x,
      nodes: nodeGroups.filter(Boolean).length,
      props: propGroup.children.length,
      children: scene.children.map((c) => `${c.type}:${c.name || '?'}:${c.children.length}`),
    }),
    setExposure: (v: number) => { renderer.toneMappingExposure = v },
    setSun: (v: number) => { sunLight.intensity = v },
    setCam: (x: number, y: number, z: number) => { camera.position.set(x, y, z); camera.lookAt(target) },
    hide: (name: string) => { const o = scene.getObjectByName(name); if (o) o.visible = false; return !!o },
    treeBounds: () => dbgBounds(treeGroup),
    treeDebug: () => ({
      treeRootMinY,
      treeGroupPosY: treeGroup.position.y,
      treeGroupScaleX: treeGroup.scale.x,
      treeGround: TREE_GROUND,
      treeTargetScale: TREE_TARGET_SCALE,
      introStarted,
      introT,
    }),
    treeLocalBounds: () => {
      const clone = treeGroup.clone(true)
      clone.scale.setScalar(1); clone.position.set(0,0,0); clone.rotation.set(0,0,0)
      clone.updateMatrixWorld(true)
      return dbgBounds(clone)
    },
    landscapeBounds: () => dbgBounds(landGroup),
    treePos: () => treeGroup.position.toArray(),
    list: () => {
      const out: string[] = []
      scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh
          out.push(`${o.name || m.geometry.type}|${m.material instanceof THREE.Material ? m.material.type : 'multi'}|${m.position.toArray().map((n) => n.toFixed(1)).join(',')}`)
        }
      })
      return out
    },
  }

  return handle
}
