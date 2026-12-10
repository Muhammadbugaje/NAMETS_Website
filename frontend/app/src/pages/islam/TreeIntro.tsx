import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PROPHETS, Prophet } from './prophetsData'
import Icon from './Icon'

/**
 * The Living Tree intro (inspired by MyIslam's 3D prophet stories, rebuilt
 * richer): a Three.js tree grows from Adam at the roots to Muhammad ﷺ at
 * the crown; gold fruits are the five Ulul ʿAzm messengers. Tap to skip
 * the growth, scroll to explore, click a fruit to open that story.
 */
const FRUIT_POS: [number, number][] = PROPHETS.map((_, i) => {
  const t = i / (PROPHETS.length - 1)
  const angle = i * 2.399963 // golden angle spread
  const radius = 0.55 + (1 - t) * 0.55
  return [Math.cos(angle) * radius, 0.7 + t * 8.4]
})

export default function TreeIntro({ onSelect }: { onSelect: (p: Prophet) => void }) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const mainRef = useRef<HTMLElement | null>(null)
  const [grown, setGrown] = useState(false)
  const [webgl, setWebgl] = useState<boolean | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const grownRef = useRef(false)
  const fruitsRef = useRef<{ mesh: any; idx: number }[]>([])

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
        renderer.setSize(el.clientWidth || 900, el.clientHeight || 640)
        el.appendChild(renderer.domElement)
        setWebgl(true)

        const scene = new THREE.Scene()
        scene.background = new THREE.Color('#dcefe0')
        renderer.setClearColor(new THREE.Color('#dcefe0'))
        scene.fog = new THREE.Fog(new THREE.Color('#dcefe0'), 16, 42)
        const camera = new THREE.PerspectiveCamera(50, (el.clientWidth || 900) / (el.clientHeight || 640), 0.1, 120)
        camera.position.set(0, 3.4, 13.5)

        scene.add(new THREE.AmbientLight(0xffffff, 0.85))
        const sun = new THREE.DirectionalLight(0xffeec2, 1.6)
        sun.position.set(7, 12, 7)
        scene.add(sun)
        const fill = new THREE.PointLight(0xc8a951, 1.2, 40)
        fill.position.set(-6, 4, 6)
        scene.add(fill)

        // ground mound
        const ground = new THREE.Mesh(
          new THREE.CylinderGeometry(6.4, 7.6, 0.9, 36),
          new THREE.MeshStandardMaterial({ color: 0x4d8a5f, roughness: 1, flatShading: true }),
        )
        ground.position.y = -0.45
        scene.add(ground)

        // living tree: trunk curve + branches (recursive, seeded)
        const tree = new THREE.Group()
        const barkMat = new THREE.MeshStandardMaterial({ color: 0x6a4a2e, roughness: 0.95 })
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x2d7d4f, roughness: 0.9, flatShading: true })
        const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3f9a63, roughness: 0.9, flatShading: true })
        let seed = 42
        const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }

        function branch(from: any, dir: any, len: number, rad: number, depth: number) {
          if (depth > 6 || len < 0.35) return
          const end = from.clone().add(dir.clone().multiplyScalar(len))
          const geo = new THREE.CylinderGeometry(rad * 0.62, rad, len, 7)
          const mesh = new THREE.Mesh(geo, barkMat)
          mesh.position.copy(from.clone().add(end).multiplyScalar(0.5))
          mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
          tree.add(mesh)
          if (depth < 2) {
            const crown = new THREE.Mesh(new THREE.SphereGeometry(0.55 + rnd() * 0.5, 7, 6), depth % 2 ? leafMat : leafMat2)
            crown.position.copy(end)
            crown.scale.y = 0.75
            tree.add(crown)
          }
          const kids = depth < 2 ? 3 : 2
          for (let i = 0; i < kids; i++) {
            const nd = dir.clone()
            nd.x += (rnd() - 0.5) * 1.15
            nd.z += (rnd() - 0.5) * 1.15
            nd.y = Math.abs(nd.y) * (0.55 + rnd() * 0.5) + 0.18
            nd.normalize()
            branch(end, nd, len * (0.62 + rnd() * 0.18), rad * 0.66, depth + 1)
          }
        }
        branch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, 1, 0.02).normalize(), 3.1, 0.34, 0)
        // crown foliage clusters
        for (let i = 0; i < 26; i++) {
          const a = rnd() * Math.PI * 2
          const r = 1 + rnd() * 3.1
          const crown = new THREE.Mesh(new THREE.SphereGeometry(0.5 + rnd() * 0.8, 7, 6), i % 2 ? leafMat : leafMat2)
          crown.position.set(Math.cos(a) * r, 4.6 + rnd() * 4.6, Math.sin(a) * r - 0.6)
          crown.scale.y = 0.72
          tree.add(crown)
        }
        scene.add(tree)

        // gold fruits (the 25 + hero glow for Ulul Azm)
        const fruitGeo = new THREE.SphereGeometry(0.21, 12, 10)
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xc8a951, metalness: 0.85, roughness: 0.28, emissive: 0x6a5010 })
        const plainMat = new THREE.MeshStandardMaterial({ color: 0x7ec8a9, metalness: 0.25, roughness: 0.5, emissive: 0x1d4a32 })
        fruitsRef.current = []
        PROPHETS.forEach((p, i) => {
          const [fx, fy] = FRUIT_POS[i]
          const m = new THREE.Mesh(fruitGeo, p.ululAzm ? goldMat : plainMat)
          m.position.set(fx * 2.4, fy, -0.4 - (i % 5) * 0.35)
          m.scale.setScalar(p.ululAzm ? 1.35 : 1)
          m.userData.idx = i
          scene.add(m)
          fruitsRef.current.push({ mesh: m, idx: i })
        })

        // drifting light particles (fireflies/petals)
        const pCount = 260
        const pGeo = new THREE.BufferGeometry()
        const pArr = new Float32Array(pCount * 3)
        for (let i = 0; i < pCount; i++) {
          pArr[i * 3] = (Math.random() - 0.5) * 20
          pArr[i * 3 + 1] = Math.random() * 10
          pArr[i * 3 + 2] = -6 + Math.random() * 9
        }
        pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3))
        const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffe9a8, size: 0.09, transparent: true, opacity: 0.9 }))
        scene.add(points)

        const clock = new THREE.Clock()
        let raf = 0
        let disposed = false
        const start = performance.now()
        const raycaster = new THREE.Raycaster()
        const pointer = new THREE.Vector2(-10, -10)

        const onMove = (e: PointerEvent) => {
          const r = el.getBoundingClientRect()
          pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1
          pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1
        }
        const onClick = () => {
          if (!grownRef.current) { setGrown(true); return }
          raycaster.setFromCamera(pointer, camera)
          const hits = raycaster.intersectObjects(fruitsRef.current.map((f) => f.mesh))
          if (hits.length) {
            const idx = hits[0].object.userData.idx as number
            onSelect(PROPHETS[idx])
          }
        }
        el.addEventListener('pointermove', onMove)
        el.addEventListener('click', onClick)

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
          const growT = grownRef.current ? 1 : Math.min(1, (performance.now() - start) / 5200)
          const eased = 1 - Math.pow(1 - growT, 3)
          tree.scale.setScalar(Math.max(0.08, eased))
          tree.position.y = -0.4 * (1 - eased)
          fruitsRef.current.forEach((f, i) => {
            const appear = Math.max(0, Math.min(1, growT * 1.25 - (i / PROPHETS.length) * 0.35))
            f.mesh.scale.setScalar((PROPHETS[i].ululAzm ? 1.35 : 1) * (0.15 + 0.85 * appear) * (1 + Math.sin(t * 2 + i) * 0.07))
            f.mesh.visible = appear > 0.03
          })
          points.rotation.y = t * 0.03
          camera.position.x = Math.sin(t * 0.08) * 1.7
          camera.position.y = 3.4 + Math.sin(t * 0.06) * 0.5 + growT * 1.6
          camera.lookAt(0, 2.2 + growT * 2.6, 0)
          raycaster.setFromCamera(pointer, camera)
          const hits = raycaster.intersectObjects(fruitsRef.current.map((f) => f.mesh).filter((m) => m.visible))
          const idx = hits.length ? (hits[0].object.userData.idx as number) : null
          setHovered((prev) => (prev === idx ? prev : idx))
          el.style.cursor = idx != null && grownRef.current ? 'pointer' : !grownRef.current ? 'pointer' : 'default'
          renderer.render(scene, camera)
        }
        tick()

        cleanup = () => {
          disposed = true
          cancelAnimationFrame(raf)
          ro.disconnect()
          el.removeEventListener('pointermove', onMove)
          el.removeEventListener('click', onClick)
          renderer.dispose()
          if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement)
        }
      } catch {
        if (!cancelled) setWebgl(false)
      }
    })()
    return () => { cancelled = true; cleanup?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { grownRef.current = grown }, [grown])

  const hoveredProphet = hovered != null ? PROPHETS[hovered] : null

  return (
    <section className="tree-intro" ref={mainRef} aria-label="The living tree of the prophets">
      <header className="tree-intro-head">
        <span className="islam-eyebrow">قصص الأنبياء · Stories of the Prophets</span>
        <h2>One living tree, twenty-five prophets</h2>
        <p>
          From Ādam (AS) at the roots to Muḥammad ﷺ at the crown, each fruit on this tree is a
          prophet named in the Qur&apos;an. The five messengers of firm resolve — Nūḥ, Ibrāhīm,
          Mūsā, ʿĪsā and Muḥammad ﷺ — shine in gold. Watch it grow, then step into a story.
        </p>
        <div className="tree-intro-actions">
          <button type="button" className="islam-btn primary" onClick={() => setGrown(true)}>
            <Icon name="tree" size={16} /> {grown ? 'The tree is grown — click a fruit' : 'Step into the tree'}
          </button>
          <button type="button" className="islam-btn ghost" onClick={() => setGrown(false)}>↺ Replay growth</button>
          <span className="tree-intro-hint">Sound on 🔊 · drag your eyes over the fruits</span>
        </div>
      </header>

      <div className="tree-stage" onClick={() => { if (!grown) setGrown(true) }}>
        <div ref={mountRef} className="tree-canvas" />
        {webgl === false && (
          <div className="tree-fallback" aria-hidden="true">
            <span className="tree-fallback-tree">🌳</span>
            <p>Your device can&apos;t render 3D here — pick any prophet below.</p>
          </div>
        )}
        {!grown && <span className="tree-skip-hint">Tap anywhere to skip the growing tree</span>}
        {hoveredProphet && (
          <div className="tree-hover-card namets-glass">
            <strong>{hoveredProphet.order}. {hoveredProphet.name_en} <span dir="rtl">{hoveredProphet.name_ar}</span></strong>
            <span>{hoveredProphet.tagline}</span>
            <em>Click to step into his story →</em>
          </div>
        )}
      </div>

      <div className="tree-fruit-list" aria-label="All prophets">
        {PROPHETS.map((p) => (
          <button key={p.slug} type="button"
                  className={`tree-fruit-chip${p.ululAzm ? ' is-gold' : ''}`}
                  onMouseEnter={() => setHovered(p.order - 1)}
                  onFocus={() => setHovered(p.order - 1)}
                  onClick={() => onSelect(p)}>
            <span className="tree-fruit-dot" style={{ background: p.color }} aria-hidden="true" />
            <span>{p.order}. {p.name_en}</span>
            <span className="tree-fruit-ar" dir="rtl">{p.name_ar}</span>
            {p.ululAzm && <span className="tree-fruit-gold" title="Messenger of firm resolve (Ulul ʿAzm)">✦</span>}
          </button>
        ))}
      </div>
      <p className="tree-legend">✦ gold = Ulul ʿAzm, the five messengers of firm resolve (Q 46:35).</p>
    </section>
  )
}
