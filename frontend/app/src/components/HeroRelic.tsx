import { useEffect, useRef } from 'react'

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'

/**
 * Decorative rotating Islamic-star geometry (three.js, lazy-loaded).
 * Inspired by EE Hub's fx/course-fx scenes; renders nothing if WebGL or the
 * CDN is unavailable, and stays still for reduced-motion users.
 */
export default function HeroRelic() {
  const mountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    let disposed = false
    let raf = 0
    let renderer: any = null
    let ro: ResizeObserver | null = null

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      || document.documentElement.getAttribute('data-motion') === 'off'

    ;(async () => {
      let THREE: any
      try {
        THREE = await import(/* @vite-ignore */ THREE_URL)
      } catch {
        return
      }
      if (disposed || !mountRef.current) return

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
      camera.position.set(0, 0, 7)

      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
      renderer!.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      mount.appendChild(renderer!.domElement)
      renderer!.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;'

      const group = new THREE.Group()
      const outer = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(2.1, 0)),
        new THREE.LineBasicMaterial({ color: 0xc8a951, transparent: true, opacity: 0.55 }),
      )
      const inner = new THREE.LineSegments(
        new THREE.WireframeGeometry(new THREE.OctahedronGeometry(1.25, 0)),
        new THREE.LineBasicMaterial({ color: 0x3fa36b, transparent: true, opacity: 0.8 }),
      )
      group.add(outer, inner)

      // orbiting star points
      const pts = new Float32Array(240 * 3)
      for (let i = 0; i < 240; i++) {
        const r = 2.9 + Math.random() * 0.9
        const t = Math.random() * Math.PI * 2
        const p = Math.acos(2 * Math.random() - 1)
        pts[i * 3] = r * Math.sin(p) * Math.cos(t)
        pts[i * 3 + 1] = r * Math.sin(p) * Math.sin(t) * 0.55
        pts[i * 3 + 2] = r * Math.cos(p)
      }
      const pGeo = new THREE.BufferGeometry()
      pGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3))
      const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
        color: 0xe6d07c, size: 0.045, transparent: true, opacity: 0.75,
      }))
      group.add(points)
      scene.add(group)

      const resize = () => {
        const w = mount.clientWidth || 1
        const h = mount.clientHeight || 1
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer!.setSize(w, h, false)
      }
      resize()
      ro = new ResizeObserver(resize)
      ro.observe(mount)

      const onMouse = (e: MouseEvent) => {
        const nx = e.clientX / window.innerWidth - 0.5
        const ny = e.clientY / window.innerHeight - 0.5
        group.rotation.y += (nx * 0.5 - group.rotation.y) * 0.04
        group.rotation.x += (ny * 0.35 - group.rotation.x) * 0.04
      }
      if (!reduced) window.addEventListener('mousemove', onMouse)

      const tick = () => {
        if (disposed) return
        if (!reduced) {
          outer.rotation.y += 0.0035
          outer.rotation.x += 0.0016
          inner.rotation.y -= 0.005
          inner.rotation.z += 0.002
          points.rotation.y += 0.0012
        }
        renderer!.render(scene, camera)
        raf = requestAnimationFrame(tick)
      }
      tick()

      return () => {
        window.removeEventListener('mousemove', onMouse)
      }
    })()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro?.disconnect()
      const el = renderer?.domElement
      if (el && el.parentNode === mount) mount.removeChild(el)
      renderer?.dispose?.()
    }
  }, [])

  return <div className="hero-relic" ref={mountRef} aria-hidden="true" />
}
