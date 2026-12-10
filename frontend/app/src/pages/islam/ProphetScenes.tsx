import { useEffect, useRef, useState } from 'react'
import type { SceneKind } from './prophetsData'
import { assetUrl } from './storyLoader'

/**
 * Living scene backdrops for prophet stories. Renders a Three.js canvas
 * (procedural landscape per scene kind: garden, flood, dunes, fire,
 * sea…) when WebGL is available; otherwise falls back to the local
 * photography library. Every image is served from our own /art/photos
 * bundle: no third-party requests, no faces, landscape and light only.
 */
const SCENE_IMAGES: Record<string, string> = {
  garden: 'art/photos/garden.jpg',
  stars: 'art/photos/stars.jpg',
  flood: 'art/photos/flood.jpg',
  dunes: 'art/photos/dunes.jpg',
  mountain: 'art/photos/mountain.jpg',
  fire: 'art/photos/fire.jpg',
  night: 'art/photos/night.jpg',
  spring: 'art/photos/spring.jpg',
  well: 'art/photos/well.jpg',
  healing: 'art/photos/healing.jpg',
  scales: 'art/photos/scales.jpg',
  sea: 'art/photos/sea.jpg',
  mount: 'art/photos/mount.jpg',
  birds: 'art/photos/birds.jpg',
  palace: 'art/photos/palace.jpg',
  sunrise: 'art/photos/sunrise.jpg',
  palms: 'art/photos/palms.jpg',
  deepsea: 'art/photos/deepsea.jpg',
  lamp: 'art/photos/lamp.jpg',
  purity: 'art/photos/purity.jpg',
  claybirds: 'art/photos/claybirds.jpg',
  hira: 'art/photos/hira.jpg',
  generic: 'art/photos/garden.jpg',
}

const SKY: Record<string, [string, string, string]> = {
  garden: ['#7ec8a9', '#cfe8d8', '#f7ead0'],
  stars: ['#0b1026', '#1c2450', '#3a4a8a'],
  flood: ['#4a7fa5', '#9dc3dd', '#e8f3f8'],
  dunes: ['#e8c88a', '#f5dfae', '#fdf3d8'],
  mountain: ['#8aa3b8', '#c9d8e4', '#f2ead8'],
  fire: ['#3a1c12', '#8a3b1e', '#e8a34d'],
  night: ['#0d1530', '#232a55', '#4a5a9a'],
  spring: ['#7db8c9', '#c4e5ee', '#f2ecd8'],
  well: ['#2a3550', '#4a5a7a', '#8a9ab8'],
  healing: ['#8fc7b0', '#d4ecdf', '#f7ead0'],
  scales: ['#d8b978', '#f0dcb0', '#fdf3d8'],
  sea: ['#1d6f8a', '#6fb8cc', '#e8f6f8'],
  mount: ['#6a7f9a', '#a9bccd', '#eef0e8'],
  birds: ['#9fc7e8', '#d4eaf8', '#fdf6e0'],
  palace: ['#7a6a5a', '#c9b8a0', '#f5ead2'],
  sunrise: ['#f0a35e', '#f8c98a', '#fcecd0'],
  palms: ['#7ec8a9', '#d8ecca', '#f7ead0'],
  deepsea: ['#0a2a4a', '#14507a', '#2a7fa8'],
  lamp: ['#3a2a48', '#6a4a7a', '#c8a951'],
  purity: ['#a8d8b8', '#e0f2e2', '#fdf8e8'],
  claybirds: ['#8ab8e8', '#d4e8fa', '#fdf6e0'],
  hira: ['#2a2118', '#5a4632', '#c8a951'],
  generic: ['#7ec8a9', '#cfe8d8', '#f7ead0'],
}

export function sceneImage(kind: SceneKind): string {
  return assetUrl(SCENE_IMAGES[kind] ?? SCENE_IMAGES.generic)
}

/** CSS fallback scene (also used behind the canvas). */
export function SceneFallback({ kind, caption }: { kind: SceneKind; caption?: string }) {
  const [top, mid, low] = SKY[kind] ?? SKY.generic
  return (
    <div className="scene-fallback" style={{ background: `linear-gradient(180deg, ${top} 0%, ${mid} 55%, ${low} 100%)` }} aria-hidden="true">
      <img src={sceneImage(kind)} alt="" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
      <div className="scene-fallback-shade" />
      {caption && <p className="scene-caption">{caption}</p>}
    </div>
  )
}

interface SceneProps {
  kind: SceneKind
  caption?: string
  active?: boolean
}

/** Three.js living scene. Terrain + sky + particles vary by kind. */
export default function ProphetScene({ kind, caption, active = true }: SceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [webgl, setWebgl] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined
    ;(async () => {
      try {
        const THREE = await import('three')
        if (cancelled || !mountRef.current) return
        const el = mountRef.current
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        renderer.setSize(el.clientWidth || 800, el.clientHeight || 420)
        el.appendChild(renderer.domElement)
        setWebgl(true)

        const scene = new THREE.Scene()
        const [top, mid] = SKY[kind] ?? SKY.generic
        scene.background = new THREE.Color(top)
        renderer.setClearColor(new THREE.Color(top))
        scene.fog = new THREE.Fog(new THREE.Color(mid), 18, 46)
        const camera = new THREE.PerspectiveCamera(52, (el.clientWidth || 800) / (el.clientHeight || 420), 0.1, 100)
        camera.position.set(0, 3.2, 11)
        camera.lookAt(0, 1.2, 0)

        scene.add(new THREE.AmbientLight(0xffffff, 0.75))
        const sun = new THREE.DirectionalLight(0xffe9b8, 1.5)
        sun.position.set(6, 10, 6)
        scene.add(sun)

        // Terrain: displaced plane — dunes/mountains/valley by kind.
        const rough = ['dunes', 'mountain', 'mount', 'hira', 'night', 'stars'].includes(kind) ? 1.5
          : ['flood', 'sea', 'deepsea', 'well'].includes(kind) ? 0.25 : 0.7
        const geo = new THREE.PlaneGeometry(34, 22, 72, 44)
        const pos = geo.attributes.position as any
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i)
          const y = pos.getY(i)
          const ridge = Math.sin(x * 0.45) * Math.cos(y * 0.4) * 1.1
            + Math.sin(x * 0.13 + y * 0.21) * 1.6
          const dip = kind === 'well' || kind === 'deepsea' ? -1.2 : 0
          pos.setZ(i, ridge * rough + dip + (Math.random() - 0.5) * 0.12)
        }
        geo.computeVertexNormals()
        const terrainColor = kind === 'dunes' || kind === 'scales' ? 0xe3c284
          : kind === 'mountain' || kind === 'mount' || kind === 'hira' ? 0x8a7a68
          : ['flood', 'sea', 'deepsea'].includes(kind) ? 0x2a6f8a
          : kind === 'garden' || kind === 'purity' || kind === 'palms' ? 0x4d9a6a
          : kind === 'fire' ? 0x6a3a24 : 0x7a9a72
        const terrain = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({ color: terrainColor, flatShading: true, roughness: 0.95 }),
        )
        terrain.rotation.x = -Math.PI / 2.6
        terrain.position.y = -1.4
        scene.add(terrain)

        // Trees (garden/palms/healing/generic): cone + trunk groups.
        const treeCount = ['garden', 'palms', 'healing', 'generic', 'spring'].includes(kind) ? 16 : 4
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 1 })
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7d4f, roughness: 0.9, flatShading: true })
        for (let i = 0; i < treeCount; i++) {
          const g = new THREE.Group()
          const h = 1.1 + Math.random() * 1.3
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, h, 6), trunkMat)
          trunk.position.y = h / 2
          const crown = new THREE.Mesh(new THREE.ConeGeometry(0.65 + Math.random() * 0.5, 1.6, 7), leafMat)
          crown.position.y = h + 0.8
          g.add(trunk, crown)
          g.position.set(-13 + Math.random() * 26, -0.9 + Math.random() * 0.5, -4 - Math.random() * 7)
          scene.add(g)
        }

        // Kaaba-like cube for Ibrahim/Ismail scenes.
        if (kind === 'mountain' || kind === 'spring') {
          const cube = new THREE.Mesh(
            new THREE.BoxGeometry(1.7, 1.7, 1.7),
            new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.85 }),
          )
          cube.position.set(0, 0.4, -3.4)
          const band = new THREE.Mesh(
            new THREE.BoxGeometry(1.76, 0.34, 1.76),
            new THREE.MeshStandardMaterial({ color: 0xc8a951, metalness: 0.6, roughness: 0.35 }),
          )
          band.position.set(0, 0.95, -3.4)
          scene.add(cube, band)
        }

        // Ark for flood/Nuh.
        if (kind === 'flood') {
          const ark = new THREE.Group()
          const hull = new THREE.Mesh(
            new THREE.BoxGeometry(4.6, 1.1, 1.7),
            new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 }),
          )
          const roof = new THREE.Mesh(
            new THREE.ConeGeometry(1.55, 1.1, 4),
            new THREE.MeshStandardMaterial({ color: 0x9a6a40, roughness: 0.9, flatShading: true }),
          )
          roof.rotation.y = Math.PI / 4
          roof.scale.set(1.5, 1, 0.62)
          roof.position.y = 1.05
          ark.add(hull, roof)
          ark.position.set(0, 0.9, -2.4)
          scene.add(ark)
        }

        // Particles: rain (flood), embers (fire), stars/dust (night/stars), petals (garden).
        const particleCount = 420
        const pGeo = new THREE.BufferGeometry()
        const pArr = new Float32Array(particleCount * 3)
        for (let i = 0; i < particleCount; i++) {
          pArr[i * 3] = (Math.random() - 0.5) * 26
          pArr[i * 3 + 1] = Math.random() * 9
          pArr[i * 3 + 2] = -8 + Math.random() * 10
        }
        pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3))
        const pColor = kind === 'fire' ? 0xffb35e : kind === 'flood' ? 0xbfe0f5
          : ['stars', 'night', 'hira'].includes(kind) ? 0xfff2c8 : 0xfdeecf
        const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
          color: pColor, size: kind === 'flood' ? 0.07 : 0.11, transparent: true, opacity: 0.85,
        }))
        scene.add(points)

        const clock = new THREE.Clock()
        let raf = 0
        let disposed = false
        const ro = new ResizeObserver(() => {
          if (!el.clientWidth || !el.clientHeight) return
          renderer.setSize(el.clientWidth, el.clientHeight)
          camera.aspect = el.clientWidth / el.clientHeight
          camera.updateProjectionMatrix()
        })
        ro.observe(el)

        const tick = () => {
          if (disposed) return
          raf = requestAnimationFrame(tick)
          const t = clock.getElapsedTime()
          camera.position.x = Math.sin(t * 0.07) * 2.4
          camera.position.y = 3.2 + Math.sin(t * 0.11) * 0.35
          camera.lookAt(0, 1.1, 0)
          const arr = (pGeo.attributes.position as any).array as Float32Array
          const fall = kind === 'flood' ? 0.14 : kind === 'fire' ? -0.06 : 0.012
          for (let i = 1; i < arr.length; i += 3) {
            arr[i] -= fall
            if (arr[i] < -1) arr[i] = 9
          }
          ;(pGeo.attributes.position as any).needsUpdate = true
          points.rotation.y = t * 0.02
          renderer.render(scene, camera)
        }
        tick()

        cleanup = () => {
          disposed = true
          cancelAnimationFrame(raf)
          ro.disconnect()
          renderer.dispose()
          geo.dispose()
          pGeo.dispose()
          el.removeChild(renderer.domElement)
        }
      } catch {
        if (!cancelled) setWebgl(false)
      }
    })()
    return () => { cancelled = true; cleanup?.() }
  }, [kind])

  return (
    <div className="scene-wrap" aria-hidden="true">
      <SceneFallback kind={kind} />
      {active && <div ref={mountRef} className="scene-canvas" style={{ display: webgl ? 'block' : 'none' }} />}
      {caption && webgl && <p className="scene-caption">{caption}</p>}
    </div>
  )
}
