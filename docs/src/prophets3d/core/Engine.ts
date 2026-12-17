// src/prophets3d/core/Engine.ts
// ---------------------------------------------------------------
// Three.js engine: renderer, resize, quality tier, animation loop,
// dispose, and the main mount point used by React Three Fiber.
// ---------------------------------------------------------------

import { Scene, PerspectiveCamera, WebGLRenderer, Color, sRGBEncoding, ShadowMapType } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls'
import { detectGpu } from 'detect-gpu'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass'
import { GlitchPass } from 'three/examples/jsm/postprocessing/GlitchPass'
import { ToneMapping, ACESFilmicToneMapping } from 'three'

export type QualityTier = 'low' | 'medium' | 'high'

export interface EngineOptions {
  domId?: string
  antialias?: boolean
  quality?: QualityTier
  reducedMotion?: boolean
}

export class Engine {
  public readonly scene: Scene
  public readonly camera: PerspectiveCamera
  public readonly renderer: WebGLRenderer
  public readonly composer: EffectComposer | null
  public readonly controls: OrbitControls | null
  public readonly tier: QualityTier
  public readonly reducedMotion: boolean
  public readonly onResize: (width: number, height: number) => void
  public readonly dispose: () => void

  private readonly dom: HTMLCanvasElement

  constructor(options: EngineOptions = {}) {
    this.reducedMotion = options.reducedMotion ?? false
    this.tier = this.tierFromGpu() // low | medium | high

    // --- Canvas ---
    this.dom = document.createElement('canvas')
    if (options.domId) this.dom.id = options.domId
    this.dom.style.width = '100%'
    this.dom.style.height = '100%'
    this.dom.style.display = 'block'

    // --- Scene ---
    this.scene = new Scene()
    this.scene.background = new Color(0x0f1115)
    this.scene.fog = new Fog(0x0f1115, 20, 100)

    // --- Camera ---
    this.camera = new PerspectiveCamera(45, 2, 0.1, 2000)
    this.camera.position.set(0, 8, 12)
    this.camera.lookAt(0, 0, 0)

    // --- Renderer ---
    this.renderer = new WebGLRenderer({
      canvas: this.dom,
      antialias: options.antialias ?? true,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(window.devicePixelRatio)
    this.renderer.setSize(window.innerWidth, window.innerHeight)
    this.renderer.setAnimationLoop(() => this.render())
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = ShadowMapType.PCFSoft
    this.renderer.outputColorSpace = sRGBEncoding
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.2

    // --- Post-processing (medium+ only) ---
    if (this.tier !== 'low') {
      this.composer = new EffectComposer(this.renderer)
      this.composer.setSize(window.innerWidth, window.innerHeight)
      // Render pass
      this.composer.addPass(new RenderPass(this.scene, this.camera))
      // SMAA anti-alias
      this.composer.addPass(new SMAAPass(window.innerWidth, window.innerHeight, false))
      // Optional: glitch for debug (remove in prod)
      // this.composer.addPass(new GlitchPass({ strength: 0.01, seed: 0 }))
    } else {
      this.composer = null
    }

    // --- Orbit controls (always available, damping) ---
    this.controls = new OrbitControls(this.camera, this.dom)
    this.controls.target.set(0, 0, 0)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.maxPolarAngle = Math.PI / 2.1
    this.controls.minPolarAngle = 0.1
    this.controls.autoRotate = false

    // --- Resize ---
    this.onResize = this.onResize.bind(this)
    window.addEventListener('resize', this.onResize)
    this.onResize(window.innerWidth, window.innerHeight)
  }

  private tierFromGpu(): QualityTier {
    // If detect-gpu is unavailable, default to 'medium'
    let tier: QualityTier = 'medium'
    try {
      const gpu = detectGpu({ requireWebGL2: false })
      // Very rough heuristic based on GPU tier
      if (gpu?.tier === 'high') tier = 'high'
      else if (gpu?.tier === 'low') tier = 'low'
    } catch {
      // ignore
    }
    return tier
  }

  private onResize = (_: Event) => {
    const w = window.innerWidth
    const h = window.innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
    if (this.composer) this.composer.setSize(w, h)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  }

  public render = () => {
    this.controls?.update()
    if (this.composer) {
      this.composer.render()
    } else {
      this.renderer.render(this.scene, this.camera)
    }
  }
}

// ============================================================
// EXPORT
// ============================================================

export { Engine, EngineOptions, QualityTier }
