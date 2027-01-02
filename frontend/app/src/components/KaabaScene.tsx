import { useEffect, useRef } from 'react'

/**
 * Night-time Masjid al-Haram courtyard with the Kaaba at its heart.
 *
 * Rendered with Three.js on a full-bleed transparent canvas. Everything is
 * procedural (canvas textures, extruded gold trims, light trails, star dome)
 * so the loader has no image payload to wait for. Pointer / touch dragging
 * orbits and tilts the camera; reduced-motion users get a single static frame.
 *
 * The scene degrades silently to the CSS night backdrop underneath when
 * WebGL is unavailable — callers can layer copy on top either way.
 */
export default function KaabaScene({
  speed = 100,
  leaving = false,
  interactive = true,
  quality = 'full',
  sky: hour = 'night',
  className = '',
  onReady,
}: {
  /** Admin loader speed percentage (100 = default pace). */
  speed?: number
  leaving?: boolean
  interactive?: boolean
  quality?: 'full' | 'compact'
  sky?: 'night' | 'dawn'
  className?: string
  /** Fires once: after the first painted frame, or when WebGL is unavailable. */
  onReady?: () => void
}) {
  const readyRef = useRef(onReady)
  readyRef.current = onReady
  const hostRef = useRef<HTMLDivElement | null>(null)
  const leavingRef = useRef(leaving)
  leavingRef.current = leaving

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let disposed = false
    let cleanup = () => {}

    const start = async () => {
      let THREE: any
      try {
        THREE = await import('../lib/three')
      } catch {
        readyRef.current?.()
        return
      }
      if (disposed || !host) return

      // Phones/tablets skip MSAA and the high-performance GPU request: the
      // loader is a brief, full-screen scene and lower fill-rate means less
      // battery drain and a steadier frame rate.
      const compactEarly = quality === 'compact' || (typeof window !== 'undefined' && window.innerWidth < 640)
      let renderer: any
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !compactEarly,
          alpha: true,
          powerPreference: compactEarly ? 'default' : 'high-performance',
          preserveDrawingBuffer: false,
        })
      } catch {
        readyRef.current?.()
        return
      }
      if (disposed) {
        try { renderer.dispose() } catch { /* noop */ }
        return
      }

      const reduced = typeof window !== 'undefined'
        && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const compact = compactEarly
      let ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.4 : 1.5)
      renderer.setPixelRatio(ratio)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.12
      renderer.setClearColor(0x000000, 0)
      const canvas = renderer.domElement
      canvas.className = 'nm-kaaba-canvas'
      canvas.setAttribute('aria-hidden', 'true')
      canvas.style.touchAction = interactive ? 'pan-y' : 'auto'
      host.appendChild(canvas)

      const scene = new THREE.Scene()
      const dawn = hour === 'dawn'
      scene.fog = new THREE.FogExp2(dawn ? 0xc98f78 : 0x050a12, dawn ? 0.012 : 0.018)
      const camera = new THREE.PerspectiveCamera(43, 1, 0.1, 220)
      const lookTarget = new THREE.Vector3(0, 1.45, 0)

      // ---------------------------------------------------------------- utils
      const texLoader = { anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 4) }
      const makeCanvas = (w: number, h: number) => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        return { c, ctx: c.getContext('2d') as CanvasRenderingContext2D }
      }
      const canvasTexture = (c: HTMLCanvasElement) => {
        const t = new THREE.CanvasTexture(c)
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = texLoader.anisotropy
        return t
      }

      // Soft radial dot used for sparks, stars and auras.
      const glowTexture = (() => {
        const { c, ctx } = makeCanvas(128, 128)
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
        g.addColorStop(0, 'rgba(255,255,255,1)')
        g.addColorStop(0.22, 'rgba(255,244,214,.92)')
        g.addColorStop(0.5, 'rgba(255,214,130,.34)')
        g.addColorStop(1, 'rgba(255,200,90,0)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 128, 128)
        return canvasTexture(c)
      })()
      const starTexture = (() => {
        const { c, ctx } = makeCanvas(64, 64)
        const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
        g.addColorStop(0, 'rgba(255,255,255,1)')
        g.addColorStop(0.3, 'rgba(220,232,255,.7)')
        g.addColorStop(1, 'rgba(180,205,255,0)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 64, 64)
        return canvasTexture(c)
      })()

      const disposables: any[] = []
      const track = <T,>(v: T): T => { disposables.push(v); return v }

      // ------------------------------------------------------------ sky + moon
      const skyGeo = track(new THREE.SphereGeometry(120, 32, 20))
      const skyMat = track(new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color(dawn ? 0x27477e : 0x040812) },
          mid: { value: new THREE.Color(dawn ? 0xc98aa0 : 0x0a1a2e) },
          low: { value: new THREE.Color(dawn ? 0xffbf7d : 0x1c2b35) },
        },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 low;
          void main(){
            float h = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0);
            vec3 col = mix(low, mid, smoothstep(0.42, 0.62, h));
            col = mix(col, top, smoothstep(0.6, 0.95, h));
            gl_FragColor = vec4(col, 1.0);
          }`,
      }))
      const sky = new THREE.Mesh(skyGeo, skyMat)
      scene.add(sky)

      const starCount = compact ? 650 : 1300
      const starPos = new Float32Array(starCount * 3)
      for (let i = 0; i < starCount; i++) {
        const r = 70 + Math.random() * 38
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(0.06 + Math.random() * 0.94)
        starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r
        starPos[i * 3 + 1] = Math.cos(phi) * r * 0.92 + 6
        starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r
      }
      const starGeo = track(new THREE.BufferGeometry())
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
      const starMat = track(new THREE.PointsMaterial({
        map: starTexture,
        color: 0xdce8ff,
        size: compact ? 1.15 : 1.05,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }))
      const stars = new THREE.Points(starGeo, starMat)
      scene.add(stars)

      // Crescent moon sprite drawn onto a canvas.
      const moonTexture = (() => {
        const { c, ctx } = makeCanvas(256, 256)
        const glow = ctx.createRadialGradient(128, 128, 10, 128, 128, 128)
        glow.addColorStop(0, 'rgba(255,246,214,.34)')
        glow.addColorStop(0.45, 'rgba(230,220,180,.12)')
        glow.addColorStop(1, 'rgba(230,220,180,0)')
        ctx.fillStyle = glow
        ctx.fillRect(0, 0, 256, 256)
        ctx.fillStyle = '#fff2c8'
        ctx.beginPath()
        ctx.arc(128, 128, 62, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.beginPath()
        ctx.arc(154, 108, 56, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalCompositeOperation = 'source-over'
        return canvasTexture(c)
      })()
      const moonMat = track(new THREE.SpriteMaterial({
        map: dawn ? glowTexture : moonTexture,
        color: dawn ? 0xffc27a : 0xffffff,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.98,
      }))
      const moon = new THREE.Sprite(moonMat)
      moon.scale.setScalar(dawn ? 62 : 11)
      moon.position.set(17, 21, -38)
      scene.add(moon)

      // ------------------------------------------------------------ lighting
      scene.add(new THREE.HemisphereLight(dawn ? 0xffd9c0 : 0x9db8e8, dawn ? 0x8a6a4c : 0x2a1c0e, dawn ? 1.9 : 0.75))
      const moonLight = new THREE.DirectionalLight(dawn ? 0xffc48a : 0xbcd2ff, dawn ? 2.6 : 1.25)
      moonLight.position.set(10, 18, 8)
      scene.add(moonLight)

      const warmLights: any[] = []
      const warmPositions: [number, number, number][] = [
        [5.2, 2.8, 4.8], [-5.2, 2.8, 3.6],
      ]
      for (const [x, y, z] of warmPositions) {
        const pl = new THREE.PointLight(0xffce78, compact ? 44 : 54, 26, 2)
        pl.position.set(x, y, z)
        scene.add(pl)
        warmLights.push(pl)
      }
      const kaabaKey = new THREE.PointLight(0xffd88f, 30, 14, 2)
      kaabaKey.position.set(0, 5.2, 3.8)
      scene.add(kaabaKey)

      // ---------------------------------------------------------- night floor
      const floorTexture = (() => {
        const { c, ctx } = makeCanvas(1024, 1024)
        const cx = 512
        const g = ctx.createRadialGradient(cx, cx, 40, cx, cx, 512)
        g.addColorStop(0, '#c8bba4')
        g.addColorStop(0.32, '#a99a83')
        g.addColorStop(0.7, '#7d7264')
        g.addColorStop(1, '#2e2c2f')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 1024, 1024)
        // Marble tile rings
        for (let r = 60; r < 520; r += 46) {
          ctx.strokeStyle = r % 138 < 46 ? 'rgba(226,196,126,.34)' : 'rgba(30,34,38,.26)'
          ctx.lineWidth = r % 138 < 46 ? 2.2 : 1.2
          ctx.beginPath()
          ctx.arc(cx, cx, r, 0, Math.PI * 2)
          ctx.stroke()
        }
        for (let i = 0; i < 80; i++) {
          const a = (i / 80) * Math.PI * 2
          ctx.strokeStyle = 'rgba(26,30,36,.18)'
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(cx + Math.cos(a) * 80, cx + Math.sin(a) * 80)
          ctx.lineTo(cx + Math.cos(a) * 512, cx + Math.sin(a) * 512)
          ctx.stroke()
        }
        // scattered marble speckle
        for (let i = 0; i < 5000; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.05)'
          ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 1.5, 1.5)
        }
        return canvasTexture(c)
      })()
      const floorGeo = track(new THREE.CircleGeometry(40, 96))
      const floorMat = track(new THREE.MeshLambertMaterial({
        map: floorTexture,
        color: 0xd2c8b6,
        transparent: true,
        opacity: 0.84,
      }))
      const floor = new THREE.Mesh(floorGeo, floorMat)
      floor.rotation.x = -Math.PI / 2
      floor.position.y = -0.015
      scene.add(floor)

      // Polished outer ring to catch golden light.
      const ringFloorGeo = track(new THREE.RingGeometry(6.4, 11.4, 96))
      const ringFloorMat = track(new THREE.MeshLambertMaterial({
        color: 0x8f8474,
        side: THREE.DoubleSide,
      }))
      const ringFloor = new THREE.Mesh(ringFloorGeo, ringFloorMat)
      ringFloor.rotation.x = -Math.PI / 2
      ringFloor.position.y = 0.01
      scene.add(ringFloor)

      // ----------------------------------------------------------- colonnade
      const arcadeTexture = (() => {
        const { c, ctx } = makeCanvas(2048, 384)
        const grad = ctx.createLinearGradient(0, 0, 0, 384)
        grad.addColorStop(0, '#171a1b')
        grad.addColorStop(0.45, '#242019')
        grad.addColorStop(1, '#100e0d')
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, 2048, 384)
        const bays = 16
        const bw = 2048 / bays
        for (let i = 0; i < bays; i++) {
          const x = i * bw
          // warm interior behind arches
          const inner = ctx.createLinearGradient(0, 110, 0, 360)
          inner.addColorStop(0, i % 2 ? '#ffd997' : '#f7c878')
          inner.addColorStop(0.6, '#b97a35')
          inner.addColorStop(1, '#3a2614')
          ctx.fillStyle = inner
          ctx.beginPath()
          ctx.moveTo(x + 18, 360)
          ctx.lineTo(x + 18, 190)
          ctx.quadraticCurveTo(x + 22, 92, x + bw / 2, 78)
          ctx.quadraticCurveTo(x + bw - 22, 92, x + bw - 18, 190)
          ctx.lineTo(x + bw - 18, 360)
          ctx.closePath()
          ctx.fill()
          // hanging lamps inside the arch
          for (let k = 0; k < 3; k++) {
            const lx = x + bw * (0.3 + k * 0.2)
            const ly = 168 + (k % 2) * 24
            const rg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 30)
            rg.addColorStop(0, 'rgba(255,248,214,.98)')
            rg.addColorStop(0.3, 'rgba(255,210,120,.65)')
            rg.addColorStop(1, 'rgba(255,190,90,0)')
            ctx.fillStyle = rg
            ctx.fillRect(lx - 30, ly - 30, 60, 60)
          }
          // dark arch frame + gold trim
          ctx.strokeStyle = '#d8b264'
          ctx.lineWidth = 5
          ctx.beginPath()
          ctx.moveTo(x + 16, 360)
          ctx.lineTo(x + 16, 190)
          ctx.quadraticCurveTo(x + 20, 88, x + bw / 2, 72)
          ctx.quadraticCurveTo(x + bw - 20, 88, x + bw - 16, 190)
          ctx.lineTo(x + bw - 16, 360)
          ctx.stroke()
          ctx.strokeStyle = 'rgba(255,230,170,.35)'
          ctx.lineWidth = 2
          ctx.stroke()
          // column
          const columnGrad = ctx.createLinearGradient(x - 9, 0, x + 9, 0)
          columnGrad.addColorStop(0, '#4f4330')
          columnGrad.addColorStop(0.5, '#e3c786')
          columnGrad.addColorStop(1, '#55452e')
          ctx.fillStyle = columnGrad
          ctx.fillRect(x - 7, 170, 14, 214)
          ctx.fillStyle = '#c9a555'
          ctx.fillRect(x - 11, 162, 22, 14)
          ctx.fillRect(x - 11, 360, 22, 24)
        }
        // cornice
        ctx.fillStyle = '#c8a555'
        ctx.fillRect(0, 0, 2048, 16)
        ctx.fillStyle = '#8c6a2d'
        ctx.fillRect(0, 16, 2048, 10)
        for (let i = 0; i < 1024; i++) {
          ctx.fillStyle = 'rgba(255,240,196,.4)'
          ctx.fillRect(i * 2, 34, 1, 4)
        }
        const t = canvasTexture(c)
        t.wrapS = THREE.RepeatWrapping
        t.repeat.set(2, 1)
        return t
      })()
      const colonnadeGeo = track(new THREE.CylinderGeometry(17.5, 17.5, 5.2, 96, 1, true))
      const colonnadeMat = track(new THREE.MeshBasicMaterial({
        map: arcadeTexture,
        side: THREE.BackSide,
        toneMapped: false,
        fog: true,
      }))
      const colonnade = new THREE.Mesh(colonnadeGeo, colonnadeMat)
      colonnade.position.y = 2.6
      scene.add(colonnade)

      // Gold cornice rings. The arcade stays one storey so the night sky shows.
      const corniceMat = track(new THREE.MeshStandardMaterial({
        color: 0xc8a555, metalness: 0.85, roughness: 0.32, emissive: 0x3a2808, emissiveIntensity: 0.8,
      }))
      for (const y of [5.15, 5.45]) {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(17.4, y === 5.45 ? 0.09 : 0.055, 8, 96)), corniceMat)
        ring.rotation.x = Math.PI / 2
        ring.position.y = y
        scene.add(ring)
      }

      // Arcade lamps strung between arches (glow sprites).
      const lampGroup = new THREE.Group()
      scene.add(lampGroup)
      const lampMat = track(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffcf7f, transparent: true, opacity: 0.85,
        depthWrite: false, blending: THREE.AdditiveBlending,
      }))
      const lampCount = compact ? 18 : 28
      for (let i = 0; i < lampCount; i++) {
        const a = (i / lampCount) * Math.PI * 2
        const lamp = new THREE.Sprite(lampMat)
        lamp.position.set(Math.cos(a) * 15.2, 3.3 + (i % 2) * 0.5, Math.sin(a) * 15.2)
        lamp.scale.set(1.05, 1.05, 1)
        lampGroup.add(lamp)
      }

      // 3D columns + arches in front for depth.
      const colMat = track(new THREE.MeshLambertMaterial({
        color: 0xd9c9a5, emissive: 0x2a1e0e, emissiveIntensity: 0.5,
      }))
      const colGeo = track(new THREE.CylinderGeometry(0.11, 0.14, 3.8, 10))
      const colCount = compact ? 20 : 30
      const colInst = track(new THREE.InstancedMesh(colGeo, colMat, colCount))
      const dummy = new THREE.Object3D()
      for (let i = 0; i < colCount; i++) {
        const a = (i / colCount) * Math.PI * 2 + 0.05
        dummy.position.set(Math.cos(a) * 12.2, 2.05, Math.sin(a) * 12.2)
        dummy.rotation.set(0, -a, 0)
        dummy.updateMatrix()
        colInst.setMatrixAt(i, dummy.matrix)
      }
      scene.add(colInst)

      const goldMat = track(new THREE.MeshStandardMaterial({
        color: 0xe6c478, metalness: 0.95, roughness: 0.22,
        emissive: 0x7a5515, emissiveIntensity: 0.55,
      }))
      const archGeo = track(new THREE.TorusGeometry(0.92, 0.075, 8, 18, Math.PI))
      const archInst = track(new THREE.InstancedMesh(archGeo, goldMat, colCount))
      for (let i = 0; i < colCount; i++) {
        const a = ((i + 0.5) / colCount) * Math.PI * 2 + 0.05
        dummy.position.set(Math.cos(a) * 12.2, 3.95, Math.sin(a) * 12.2)
        dummy.rotation.set(0, -a + Math.PI / 2, 0)
        dummy.scale.set(1.68, 1.1, 1)
        dummy.updateMatrix()
        archInst.setMatrixAt(i, dummy.matrix)
      }
      dummy.scale.set(1, 1, 1)
      scene.add(archInst)

      // --------------------------------------------------- minarets + clock tower
      const towerMat = track(new THREE.MeshLambertMaterial({
        color: 0x6f6858, emissive: 0x1f1a12, emissiveIntensity: 0.5,
      }))
      const towerGold = track(new THREE.MeshStandardMaterial({
        color: 0xd8b465, roughness: 0.35, metalness: 0.8, emissive: 0x4a340e, emissiveIntensity: 0.7,
      }))
      const buildMinaret = (x: number, z: number, h: number, scale = 1) => {
        const g = new THREE.Group()
        const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34 * scale, 0.46 * scale, h, 12)), towerMat)
        shaft.position.y = h / 2
        g.add(shaft)
        for (const frac of [0.62, 0.8]) {
          const balcony = new THREE.Mesh(track(new THREE.CylinderGeometry(0.68 * scale, 0.58 * scale, 0.24, 14)), towerGold)
          balcony.position.y = h * frac
          g.add(balcony)
        }
        const cap = new THREE.Mesh(track(new THREE.ConeGeometry(0.46 * scale, 1.6 * scale, 12)), towerGold)
        cap.position.y = h + 0.8 * scale
        g.add(cap)
        const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.18 * scale, 10, 8)), towerGold)
        finial.position.y = h + 1.75 * scale
        g.add(finial)
        const light = new THREE.Sprite(track(new THREE.SpriteMaterial({
          map: glowTexture, color: 0xaef2c4, transparent: true, opacity: 0.7,
          depthWrite: false, blending: THREE.AdditiveBlending,
        })))
        light.position.y = h * 0.74
        light.scale.set(2.4 * scale, 2.4 * scale, 1)
        g.add(light)
        g.position.set(x, 0, z)
        scene.add(g)
        return g
      }
      buildMinaret(-13, -9, 14, 1)
      buildMinaret(13.5, -8, 15, 1.05)
      buildMinaret(-15, 8, 13, 0.95)
      buildMinaret(16, 9, 13.5, 0.95)

      // Abraj Al Bait clock tower silhouette (night reference).
      const clockGroup = new THREE.Group()
      clockGroup.position.set(-9.5, 0, -24)
      clockGroup.rotation.y = 0.34
      const towerBase = new THREE.Mesh(track(new THREE.BoxGeometry(6.4, 19, 5)), towerMat)
      towerBase.position.y = 9.5
      clockGroup.add(towerBase)
      const towerMid = new THREE.Mesh(track(new THREE.BoxGeometry(4.6, 8, 4)), towerMat)
      towerMid.position.y = 22
      clockGroup.add(towerMid)
      // Clock face
      const clockCanvas = (() => {
        const { c, ctx } = makeCanvas(256, 256)
        const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128)
        g.addColorStop(0, '#9df5b0')
        g.addColorStop(0.72, '#1fa85f')
        g.addColorStop(0.88, '#0d5e36')
        g.addColorStop(1, '#062d1b')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(128, 128, 124, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#f6e7b1'
        ctx.lineWidth = 7
        ctx.beginPath()
        ctx.arc(128, 128, 116, 0, Math.PI * 2)
        ctx.stroke()
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2
          ctx.strokeStyle = 'rgba(255,255,255,.82)'
          ctx.lineWidth = i % 3 === 0 ? 7 : 4
          ctx.beginPath()
          ctx.moveTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88)
          ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106)
          ctx.stroke()
        }
        ctx.strokeStyle = '#fff7d8'
        ctx.lineWidth = 8
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(128, 128)
        ctx.lineTo(128, 56)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(128, 128)
        ctx.lineTo(182, 150)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(128, 128, 10, 0, Math.PI * 2)
        ctx.fillStyle = '#fff7d8'
        ctx.fill()
        return canvasTexture(c)
      })()
      const clockFaceMat = track(new THREE.MeshBasicMaterial({
        map: clockCanvas, toneMapped: false,
      }))
      const face = new THREE.Mesh(track(new THREE.CircleGeometry(2.45, 40)), clockFaceMat)
      face.position.set(0, 21.2, 2.56)
      clockGroup.add(face)
      const spire = new THREE.Mesh(track(new THREE.ConeGeometry(1.4, 4.6, 8)), towerGold)
      spire.position.y = 28.2
      clockGroup.add(spire)
      const crescent = new THREE.Mesh(track(new THREE.TorusGeometry(0.85, 0.16, 8, 20, Math.PI * 1.35)), towerGold)
      crescent.position.y = 31.2
      crescent.rotation.z = -0.5
      clockGroup.add(crescent)
      // warm facade windows
      for (let row = 0; row < 5; row++) {
        for (let col = -2; col <= 2; col++) {
          const win = new THREE.Mesh(
            track(new THREE.PlaneGeometry(0.44, 0.62)),
            track(new THREE.MeshBasicMaterial({ color: 0xffd68a, toneMapped: false })),
          )
          win.position.set(col * 1.05, 4.2 + row * 2.4, 2.52)
          clockGroup.add(win)
        }
      }
      scene.add(clockGroup)

      // Distant city silhouette ring far behind the mosque.
      const cityMat = track(new THREE.MeshBasicMaterial({ color: 0x0c131c }))
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2 + 0.2
        const r = 48 + (i % 4) * 4
        const h = 5 + (i * 7 % 12)
        const b = new THREE.Mesh(track(new THREE.BoxGeometry(5 + (i % 3) * 2, h, 5)), cityMat)
        b.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r)
        scene.add(b)
      }

      // ------------------------------------------------------------- the Kaaba
      const hash = (n: number) => {
        const x = Math.sin(n * 127.1) * 43758.5453
        return x - Math.floor(x)
      }
      const drawCalligraphy = (
        ctx: CanvasRenderingContext2D, text: string, x: number, y: number,
        size: number, color: string, glow = true,
      ) => {
        ctx.save()
        ctx.font = `700 ${size}px "Amiri", "Amiri Quran", "Traditional Arabic", "Geeza Pro", serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (glow) {
          ctx.shadowColor = 'rgba(255,224,150,.75)'
          ctx.shadowBlur = size * 0.22
        }
        ctx.fillStyle = color
        ctx.fillText(text, x, y)
        ctx.restore()
      }
      const makeKiswahTexture = (face: 'front' | 'back' | 'right' | 'left') => {
        const S = 512
        const sharp = compact ? 1.5 : 2
        const { c, ctx } = makeCanvas(S * sharp, S * sharp)
        ctx.scale(sharp, sharp)
        // Black silk cloth with vertical folds
        const base = ctx.createLinearGradient(0, 0, S, 0)
        base.addColorStop(0, '#070808')
        base.addColorStop(0.22, '#111314')
        base.addColorStop(0.5, '#0a0b0c')
        base.addColorStop(0.78, '#131516')
        base.addColorStop(1, '#060707')
        ctx.fillStyle = base
        ctx.fillRect(0, 0, S, S)
        for (let i = 0; i < 90; i++) {
          const x = hash(i * 3.1) * S
          ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.032)' : 'rgba(0,0,0,.26)'
          ctx.lineWidth = 0.6 + hash(i) * 1.8
          ctx.beginPath()
          ctx.moveTo(x, 0)
          const sway = (hash(i * 7.7) - 0.5) * 18
          ctx.bezierCurveTo(x + sway, S * 0.33, x - sway, S * 0.66, x + sway * 0.5, S)
          ctx.stroke()
        }
        // subtle woven speckle
        for (let i = 0; i < 2400; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.1)'
          ctx.fillRect(Math.random() * S, Math.random() * S, 1.4, 1.4)
        }
        // Gold hizam (belte) band around upper third
        const bandY = 132
        const bandH = 46
        const goldBand = ctx.createLinearGradient(0, bandY, 0, bandY + bandH)
        goldBand.addColorStop(0, '#8f6d26')
        goldBand.addColorStop(0.16, '#e7ca7e')
        goldBand.addColorStop(0.42, '#fff0c2')
        goldBand.addColorStop(0.6, '#d3ae56')
        goldBand.addColorStop(0.85, '#a47d2f')
        goldBand.addColorStop(1, '#6e511a')
        ctx.fillStyle = goldBand
        ctx.fillRect(0, bandY, S, bandH)
        ctx.fillStyle = 'rgba(20,14,4,.55)'
        ctx.fillRect(0, bandY, S, 4)
        ctx.fillRect(0, bandY + bandH - 4, S, 4)
        // band embroidery lattice
        ctx.strokeStyle = 'rgba(68,48,12,.6)'
        ctx.lineWidth = 1.2
        for (let x = 0; x < S; x += 14) {
          ctx.beginPath()
          ctx.moveTo(x, bandY + 6)
          ctx.lineTo(x + 7, bandY + bandH / 2)
          ctx.lineTo(x, bandY + bandH - 6)
          ctx.stroke()
        }
        // The testimony of faith, whole on every wall and read from the right.
        drawCalligraphy(ctx, 'لا إله إلا الله', S * 0.74, bandY + bandH / 2 + 1, 36, '#2b1d05', false)
        drawCalligraphy(ctx, 'محمد رسول الله', S * 0.26, bandY + bandH / 2 + 1, 36, '#2b1d05', false)
        // corner vertical gold chains
        for (const cx of [20, S - 20]) {
          ctx.fillStyle = 'rgba(198,164,86,.85)'
          for (let y = 34; y < S - 22; y += 34) {
            if (y > bandY - 12 && y < bandY + bandH + 12) continue // never over the writing
            ctx.beginPath()
            ctx.arc(cx, y, 9, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = 'rgba(20,15,6,.6)'
            ctx.beginPath()
            ctx.arc(cx, y, 4.2, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = 'rgba(198,164,86,.85)'
          }
        }
        // Embroidered medallions under the belt. The door wall keeps them clear of the door.
        {
          const labels = face === 'back' ? ['سبحان الله', 'الحمد لله'] : ['الله', 'محمد']
          // decorative gold medallions
          for (let i = 0; i < 2; i++) {
            const cx = face === 'front' ? 338 + i * 96 : 150 + i * 212
            const cy = face === 'front' ? 246 : 250
            const size = face === 'front' ? 0.72 : 0.86
            ctx.save()
            ctx.strokeStyle = 'rgba(214,182,102,.8)'
            ctx.lineWidth = 3
            ctx.beginPath()
            ctx.arc(cx, cy, 54 * size, 0, Math.PI * 2)
            ctx.stroke()
            ctx.lineWidth = 1.2
            ctx.beginPath()
            ctx.arc(cx, cy, 43 * size, 0, Math.PI * 2)
            ctx.stroke()
            drawCalligraphy(ctx, labels[i], cx, cy + 2, 27 * size, '#e2c279')
            ctx.restore()
          }
        }
        // worn cloth / dust at the bottom
        const foot = ctx.createLinearGradient(0, S - 56, 0, S)
        foot.addColorStop(0, 'rgba(0,0,0,0)')
        foot.addColorStop(1, 'rgba(0,0,0,.55)')
        ctx.fillStyle = foot
        ctx.fillRect(0, S - 56, S, 56)
        return canvasTexture(c)
      }

      const kaabaGroup = new THREE.Group()
      scene.add(kaabaGroup)

      // In the proportions of the real one: about 11 by 13 metres, and 13 high.
      const KX = 3.12
      const KZ = 2.72
      const KH = 3.2
      const FOOT = 0.3
      const marble = track(new THREE.MeshStandardMaterial({ color: 0xe9e2d4, roughness: 0.32, metalness: 0.04 }))

      // The sloping marble foot of the walls, with the gold rings that hold the cloth.
      const foot = new THREE.Mesh(track(new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 1.13, FOOT, 4, 1)), marble)
      foot.rotation.y = Math.PI / 4
      const footHolder = new THREE.Group()
      footHolder.add(foot)
      footHolder.scale.set(KX + 0.1, 1, KZ + 0.1)
      footHolder.position.y = FOOT / 2
      kaabaGroup.add(footHolder)
      const ringGeo = track(new THREE.TorusGeometry(0.035, 0.011, 6, 12))
      for (let i = 0; i < 10; i++) {
        for (const side of [-1, 1]) {
          const a = new THREE.Mesh(ringGeo, goldMat)
          a.position.set((i / 9 - 0.5) * (KX - 0.3), FOOT + 0.01, side * (KZ / 2 + 0.07))
          const b = new THREE.Mesh(ringGeo, goldMat)
          b.position.set(side * (KX / 2 + 0.07), FOOT + 0.01, (i / 9 - 0.5) * (KZ - 0.3))
          b.rotation.y = Math.PI / 2
          kaabaGroup.add(a, b)
        }
      }

      // The cloth hangs in soft folds that deepen toward its hem.
      const cloth = track(new THREE.BoxGeometry(KX, KH, KZ, compact ? 44 : 72, 14, compact ? 40 : 64))
      {
        const p = cloth.getAttribute('position')
        const n = cloth.getAttribute('normal')
        for (let i = 0; i < p.count; i++) {
          if (Math.abs(n.getY(i)) > 0.5) continue
          const sideX = Math.abs(n.getX(i)) > 0.5
          const along = sideX ? p.getZ(i) / KZ : p.getX(i) / KX
          const low = 0.5 - p.getY(i) / KH
          const edge = 1 - Math.pow(Math.min(1, Math.abs(along) * 2), 10)
          const fold = (Math.sin(along * 46 + Math.sin(along * 9) * 2.2 + low * 1.4) * 0.6 + Math.sin(along * 19 + 1.7) * 0.5)
            * (0.003 + 0.021 * low * low) * edge
          if (sideX) p.setX(i, p.getX(i) + n.getX(i) * fold)
          else p.setZ(i, p.getZ(i) + n.getZ(i) * fold)
        }
        cloth.computeVertexNormals()
      }
      const sideMats = (['front', 'back', 'right', 'left'] as const).map((face) => {
        const tex = track(makeKiswahTexture(face))
        // Gold thread stands proud of the silk and shines like metal; the silk does not.
        return track(new THREE.MeshStandardMaterial({
          map: tex, bumpMap: tex, bumpScale: 2.2, metalnessMap: tex, metalness: 0.8, roughness: 0.46,
          emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: dawn ? 0.12 : 0.2,
        }))
      })
      const rimMat = track(new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.7 }))
      // BoxGeometry material order: +x, -x, +y, -y, +z, -z
      const cube = new THREE.Mesh(cloth, [sideMats[2], sideMats[3], marble, rimMat, sideMats[0], sideMats[1]])
      cube.position.y = FOOT + KH / 2
      kaabaGroup.add(cube)
      // The roof is white marble behind a low wall.
      for (const [w, d, x, z] of [[KX, 0.1, 0, KZ / 2 - 0.05], [KX, 0.1, 0, -KZ / 2 + 0.05], [0.1, KZ, KX / 2 - 0.05, 0], [0.1, KZ, -KX / 2 + 0.05, 0]]) {
        const wall = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.16, d)), rimMat)
        wall.position.set(x, FOOT + KH + 0.07, z)
        kaabaGroup.add(wall)
      }

      // The golden rain spout, over the Hijr.
      const mizab = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.06, 0.12)), goldMat)
      mizab.position.set(KX / 2 + 0.18, FOOT + KH + 0.03, 0)
      mizab.rotation.z = -0.16
      kaabaGroup.add(mizab)

      // The low curved wall of the Hijr, on the side of the spout.
      const hijr = new THREE.Mesh(track(new THREE.LatheGeometry(
        [[1.16, 0], [1.16, 0.3], [1.19, 0.34], [1.45, 0.34], [1.48, 0.3], [1.48, 0]].map(([x, y]) => new THREE.Vector2(x, y)),
        40, 0, Math.PI)), marble)
      hijr.position.set(KX / 2 + 0.5, 0, 0)
      kaabaGroup.add(hijr)

      // The door stands above the height of a person, close to the Black Stone.
      const DOOR_X = -0.52
      const DOOR_Y = FOOT + 0.42
      const doorTexture = (() => {
        const { c, ctx } = makeCanvas(256, 416)
        const g = ctx.createLinearGradient(0, 0, 256, 416)
        for (const [at, col] of [[0, '#f9e6a8'], [0.3, '#d1ac55'], [0.55, '#a97f2e'], [0.78, '#e3c273'], [1, '#85621f']] as [number, string][]) g.addColorStop(at, col)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 256, 416)
        ctx.strokeStyle = 'rgba(70,48,10,.8)'
        ctx.lineWidth = 4
        ctx.strokeRect(8, 8, 240, 400)
        ctx.beginPath(); ctx.moveTo(128, 78); ctx.lineTo(128, 408); ctx.stroke()
        drawCalligraphy(ctx, 'بسم الله', 128, 44, 38, '#462f08', false)
        for (const x of [20, 138]) {
          for (let r = 0; r < 4; r++) {
            const y = 86 + r * 80
            ctx.strokeStyle = 'rgba(70,48,10,.7)'; ctx.lineWidth = 3
            ctx.strokeRect(x, y, 98, 68)
            ctx.strokeStyle = 'rgba(255,241,190,.65)'; ctx.lineWidth = 1.5
            ctx.strokeRect(x + 7, y + 7, 84, 54)
            // An eight-pointed star in every panel.
            ctx.save(); ctx.translate(x + 49, y + 34); ctx.strokeStyle = 'rgba(70,48,10,.75)'; ctx.lineWidth = 2
            for (let k = 0; k < 2; k++) { ctx.strokeRect(-14, -14, 28, 28); ctx.rotate(Math.PI / 4) }
            ctx.restore()
          }
        }
        ctx.fillStyle = '#4a3209'
        for (const x of [114, 142]) { ctx.beginPath(); ctx.arc(x, 246, 8, 0, Math.PI * 2); ctx.fill() }
        return canvasTexture(c)
      })()
      const frame3 = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.94, 0.07)), goldMat)
      frame3.position.set(DOOR_X, DOOR_Y + 0.47, KZ / 2 + 0.02)
      const leafTex = track(doorTexture)
      const leaf = new THREE.Mesh(track(new THREE.PlaneGeometry(0.52, 0.84)), track(new THREE.MeshStandardMaterial({
        map: leafTex, bumpMap: leafTex, bumpScale: 1.6, metalness: 0.55, roughness: 0.34, emissive: 0xffffff, emissiveMap: leafTex, emissiveIntensity: 0.16,
      })))
      leaf.position.set(DOOR_X, DOOR_Y + 0.47, KZ / 2 + 0.058)
      kaabaGroup.add(frame3, leaf)

      // The Black Stone, in its silver collar at the corner left of the door.
      const silver = track(new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.25, metalness: 0.9, emissive: 0x39414a, emissiveIntensity: 0.6 }))
      const corner = new THREE.Group()
      corner.position.set(-KX / 2 - 0.005, FOOT + 0.3, KZ / 2 + 0.005)
      corner.rotation.y = -Math.PI / 4
      const collar = new THREE.Mesh(track(new THREE.SphereGeometry(0.13, 20, 14)), silver)
      collar.scale.set(0.9, 1.15, 0.55)
      const stone = new THREE.Mesh(track(new THREE.SphereGeometry(0.075, 16, 12)), track(new THREE.MeshStandardMaterial({ color: 0x0a0809, roughness: 0.22, metalness: 0.25 })))
      stone.scale.set(0.9, 1.1, 0.6)
      stone.position.z = 0.045
      corner.add(collar, stone)
      kaabaGroup.add(corner)

      // The Station of Ibrahim: a small case of gold and glass before the door.
      const maqam = new THREE.Group()
      maqam.position.set(DOOR_X + 0.25, 0, KZ / 2 + 1.55)
      const maqamBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.2, 0.16, 8)), marble)
      maqamBase.position.y = 0.08
      const maqamGlass = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.12, 0.36, 8)), track(new THREE.MeshStandardMaterial({
        color: 0xffe9b8, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.5, emissive: 0xffc860, emissiveIntensity: 0.5,
      })))
      maqamGlass.position.y = 0.34
      const maqamDome = new THREE.Mesh(track(new THREE.SphereGeometry(0.145, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), goldMat)
      maqamDome.position.y = 0.52
      const maqamTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.02, 0.12, 6)), goldMat)
      maqamTip.position.y = 0.71
      maqam.add(maqamBase, maqamGlass, maqamDome, maqamTip)
      for (let k = 0; k < 8; k++) {
        const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 4)), goldMat)
        bar.position.set(Math.cos((k / 8) * Math.PI * 2) * 0.125, 0.34, Math.sin((k / 8) * Math.PI * 2) * 0.125)
        maqam.add(bar)
      }
      kaabaGroup.add(maqam)

      // Polished marble gives the building back: the same model upside down, seen through the floor.
      const mirrored = kaabaGroup.clone()
      mirrored.scale.y = -1
      mirrored.position.y = -0.03
      scene.add(mirrored)
      const under = new THREE.Mesh(floorGeo, track(new THREE.MeshBasicMaterial({ color: dawn ? 0x9a7f6a : 0x3b352c })))
      under.rotation.x = -Math.PI / 2
      under.position.y = -4.2
      scene.add(under)
      // And it stands in its own shade.
      const shade = new THREE.Mesh(track(new THREE.PlaneGeometry(KX * 2, KZ * 2)), track(new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false, opacity: 0.72,
        map: (() => {
          const { c, ctx } = makeCanvas(128, 128)
          ctx.filter = 'blur(9px)'
          ctx.fillStyle = '#05070a'
          ctx.fillRect(30, 30, 68, 68)
          return canvasTexture(c)
        })(),
      })))
      shade.rotation.x = -Math.PI / 2
      shade.position.y = 0.004
      shade.renderOrder = 1
      scene.add(shade)

      // Golden aura behind + beneath the Kaaba.
      const auraMat = track(new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xffc76b,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }))
      const aura = new THREE.Sprite(auraMat)
      aura.position.set(0, 1.9, -0.4)
      aura.scale.set(11.5, 9.5, 1)
      scene.add(aura)

      const haloMat = track(new THREE.MeshBasicMaterial({
        color: 0xffd78a, transparent: true, opacity: 0.32, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending,
        map: (() => {
          const { c, ctx } = makeCanvas(256, 256)
          const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128)
          g.addColorStop(0, 'rgba(0,0,0,0)')
          g.addColorStop(0.66, 'rgba(0,0,0,0)')
          g.addColorStop(0.8, 'rgba(255,222,150,.85)')
          g.addColorStop(0.9, 'rgba(255,205,110,.25)')
          g.addColorStop(1, 'rgba(255,200,100,0)')
          ctx.fillStyle = g
          ctx.fillRect(0, 0, 256, 256)
          return canvasTexture(c)
        })(),
      }))
      const halo = new THREE.Mesh(track(new THREE.PlaneGeometry(9.5, 9.5)), haloMat)
      halo.rotation.x = -Math.PI / 2
      halo.position.y = 0.035
      scene.add(halo)

      // ------------------------------------------------------- golden tawaf trails
      const trailGroup = new THREE.Group()
      scene.add(trailGroup)
      const trailConfigs = [
        { rx: 5.15, rz: 4.5, y: 0.075, w: 0.052, op: 0.82, tilt: 0.2, phase: 0 },
        { rx: 6.15, rz: 5.3, y: 0.085, w: 0.038, op: 0.6, tilt: -0.35, phase: 1.4 },
        { rx: 7.05, rz: 6.1, y: 0.06, w: 0.03, op: 0.44, tilt: 0.55, phase: 2.6 },
      ]
      const trails: { mesh: any; mat: any; path: any[]; sparks: any; sparkGeo: any; phase: number; speedMul: number }[] = []
      const sparkCountPerTrail = compact ? 20 : 34
      for (let ti = 0; ti < trailConfigs.length; ti++) {
        const cfg = trailConfigs[ti]
        const pts: any[] = []
        const n = 96
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2
          const wobble = 1 + Math.sin(a * 3 + cfg.phase) * 0.055 + Math.cos(a * 5 - cfg.phase) * 0.025
          const x = Math.cos(a) * cfg.rx * wobble
          const z = Math.sin(a) * cfg.rz * wobble
          const y = cfg.y + Math.sin(a * 2 + cfg.phase) * 0.035
          pts.push(new THREE.Vector3(x, y, z))
        }
        const curve = track(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5))
        const tubeGeo = track(new THREE.TubeGeometry(curve, 220, cfg.w, 6, true))
        const mat = track(new THREE.MeshBasicMaterial({
          color: ti === 0 ? 0xffe2a1 : 0xffc45f,
          transparent: true,
          opacity: cfg.op,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }))
        const mesh = new THREE.Mesh(tubeGeo, mat)
        trailGroup.add(mesh)

        // A slightly thicker soft under-glow tube.
        const glowMat = track(new THREE.MeshBasicMaterial({
          color: 0xffb347, transparent: true, opacity: cfg.op * 0.28,
          blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
        }))
        const glowTube = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 120, cfg.w * 3.4, 5, true)), glowMat)
        trailGroup.add(glowTube)

        // Moving sparks along the loop.
        const sparkGeo = track(new THREE.BufferGeometry())
        const pos = new Float32Array(sparkCountPerTrail * 3)
        sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
        const sparkMat = track(new THREE.PointsMaterial({
          map: glowTexture,
          color: 0xfff3d2,
          size: compact ? 0.42 : 0.34,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          sizeAttenuation: true,
          toneMapped: false,
        }))
        const sparks = new THREE.Points(sparkGeo, sparkMat)
        trailGroup.add(sparks)
        const path = curve.getPoints(360)
        trails.push({ mesh, mat, path, sparks, sparkGeo, phase: ti * 0.33, speedMul: 0.045 + ti * 0.014 })
      }

      // Orbiting worshipper / lamp glints around the Mataf.
      const crowdCount = compact ? 180 : 340
      const crowdGeo = track(new THREE.BufferGeometry())
      const crowdPos = new Float32Array(crowdCount * 3)
      const crowdCol = new Float32Array(crowdCount * 3)
      const crowdAngles = new Float32Array(crowdCount)
      const crowdRadii = new Float32Array(crowdCount)
      const crowdSpeeds = new Float32Array(crowdCount)
      const crowdVerts = new Float32Array(crowdCount)
      for (let i = 0; i < crowdCount; i++) {
        crowdAngles[i] = Math.random() * Math.PI * 2
        crowdRadii[i] = 3.4 + Math.pow(Math.random(), 0.72) * 5.1
        crowdSpeeds[i] = (0.05 + Math.random() * 0.07) * (i % 19 === 0 ? -1 : 1) / (crowdRadii[i] / 4.5)
        crowdVerts[i] = 0.04 + Math.random() * 0.5
        const warm = Math.random()
        crowdCol[i * 3] = 1
        crowdCol[i * 3 + 1] = 0.86 + warm * 0.1
        crowdCol[i * 3 + 2] = 0.62 + warm * 0.3
      }
      crowdGeo.setAttribute('position', new THREE.BufferAttribute(crowdPos, 3))
      crowdGeo.setAttribute('color', new THREE.BufferAttribute(crowdCol, 3))
      const crowdMat = track(new THREE.PointsMaterial({
        map: glowTexture,
        vertexColors: true,
        size: compact ? 0.16 : 0.125,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        toneMapped: false,
      }))
      const crowd = new THREE.Points(crowdGeo, crowdMat)
      scene.add(crowd)

      // Floating golden dust motes in the air.
      const dustCount = compact ? 70 : 130
      const dustGeo = track(new THREE.BufferGeometry())
      const dustPos = new Float32Array(dustCount * 3)
      const dustSeed = new Float32Array(dustCount * 4)
      for (let i = 0; i < dustCount; i++) {
        const a = Math.random() * Math.PI * 2
        const r = 2 + Math.random() * 9
        dustSeed[i * 4] = a
        dustSeed[i * 4 + 1] = r
        dustSeed[i * 4 + 2] = 0.4 + Math.random() * 5.5
        dustSeed[i * 4 + 3] = 0.15 + Math.random() * 0.35
      }
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
      const dustMat = track(new THREE.PointsMaterial({
        map: glowTexture,
        color: 0xffdd9a,
        size: compact ? 0.18 : 0.15,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }))
      const dust = new THREE.Points(dustGeo, dustMat)
      scene.add(dust)

      // Hanging lanterns in the foreground.
      const lanternTexture = (() => {
        const { c, ctx } = makeCanvas(128, 192)
        const g = ctx.createRadialGradient(64, 96, 2, 64, 96, 64)
        g.addColorStop(0, 'rgba(255,250,220,1)')
        g.addColorStop(0.25, 'rgba(255,214,120,.9)')
        g.addColorStop(0.55, 'rgba(255,170,60,.35)')
        g.addColorStop(1, 'rgba(255,150,40,0)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 128, 192)
        ctx.fillStyle = '#2b1d0a'
        ctx.beginPath()
        ctx.moveTo(48, 38)
        ctx.lineTo(80, 38)
        ctx.lineTo(88, 64)
        ctx.lineTo(88, 128)
        ctx.lineTo(64, 164)
        ctx.lineTo(40, 128)
        ctx.lineTo(40, 64)
        ctx.closePath()
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fill()
        ctx.globalCompositeOperation = 'source-over'
        ctx.strokeStyle = '#e9c476'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(48, 38)
        ctx.lineTo(80, 38)
        ctx.lineTo(88, 64)
        ctx.lineTo(88, 128)
        ctx.lineTo(64, 164)
        ctx.lineTo(40, 128)
        ctx.lineTo(40, 64)
        ctx.closePath()
        ctx.stroke()
        ctx.fillStyle = '#e9c476'
        ctx.fillRect(42, 20, 44, 8)
        ctx.beginPath()
        ctx.moveTo(52, 28)
        ctx.quadraticCurveTo(64, 8, 76, 28)
        ctx.closePath()
        ctx.fill()
        return canvasTexture(c)
      })()
      const lanternMat = track(new THREE.SpriteMaterial({
        map: lanternTexture, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0.95, toneMapped: false,
      }))
      const lanternDefs: [number, number, number, number][] = [
        [-7.4, 4.5, 6.2, 1.5], [7.6, 4.7, 5.8, 1.6], [-8.2, 6.0, -3.8, 1.35], [8.0, 5.8, -4.6, 1.45],
        [-5.9, 5.4, -7.8, 1.25], [6.4, 5.1, -7.2, 1.3],
      ]
      for (const [x, y, z, s] of lanternDefs) {
        const sp = new THREE.Sprite(lanternMat)
        sp.position.set(x, y, z)
        sp.scale.set(s, s * 1.5, 1)
        scene.add(sp)
        const rod = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.012, 0.012, 9, 4)),
          track(new THREE.MeshBasicMaterial({ color: 0x4a3b1e })),
        )
        rod.position.set(x, y + 4.5, z)
        scene.add(rod)
      }

      // -------------------------------------------------------------- interaction
      const state = {
        yawOffset: 0,
        pitch: 0.12,
        targetYawOffset: 0,
        targetPitch: 0.12,
        dragging: false,
        lastX: 0,
        lastY: 0,
        lastInteract: 0,
        pointerId: -1,
      }
      const onPointerDown = (e: PointerEvent) => {
        if (!interactive) return
        if (e.button !== undefined && e.button !== 0) return
        state.dragging = true
        state.pointerId = e.pointerId
        state.lastX = e.clientX
        state.lastY = e.clientY
        state.lastInteract = performance.now()
        try { canvas.setPointerCapture(e.pointerId) } catch { /* noop */ }
      }
      const onPointerMove = (e: PointerEvent) => {
        if (!interactive || !state.dragging || e.pointerId !== state.pointerId) return
        const dx = e.clientX - state.lastX
        const dy = e.clientY - state.lastY
        state.lastX = e.clientX
        state.lastY = e.clientY
        state.targetYawOffset += dx * 0.0072
        state.targetPitch = Math.max(-0.14, Math.min(0.62, state.targetPitch + dy * 0.0038))
        state.lastInteract = performance.now()
      }
      const onPointerUp = (e: PointerEvent) => {
        if (e.pointerId !== state.pointerId) return
        state.dragging = false
        state.pointerId = -1
        state.lastInteract = performance.now()
        try { canvas.releasePointerCapture(e.pointerId) } catch { /* noop */ }
      }
      if (interactive) {
        canvas.addEventListener('pointerdown', onPointerDown)
        canvas.addEventListener('pointermove', onPointerMove)
        canvas.addEventListener('pointerup', onPointerUp)
        canvas.addEventListener('pointercancel', onPointerUp)
      }

      // ----------------------------------------------------------------- sizing
      let width = 1
      let height = 1
      const resize = () => {
        const rect = host.getBoundingClientRect()
        width = Math.max(1, rect.width)
        height = Math.max(1, rect.height)
        renderer.setSize(width, height, false)
        camera.aspect = width / height
        // Portrait phones get a wider lens instead of a longer walk back.
        const portrait = camera.aspect < 0.8
        camera.fov = portrait ? 60 : 50
        // On wide screens the name sits under the Kaaba, so the picture moves up to make room.
        if (portrait) camera.clearViewOffset()
        else camera.setViewOffset(width, height, 0, height * 0.13, width, height)
        if (dawn) moon.position.set(portrait ? -6 : -20, 6, -60)
        else moon.position.set(portrait ? -10 : 2, portrait ? 24 : 18, portrait ? -50 : -54)
        camera.updateProjectionMatrix()
      }
      resize()
      let ro: ResizeObserver | null = null
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(resize)
        ro.observe(host)
      } else {
        window.addEventListener('resize', resize)
      }

      // ------------------------------------------------------------- render loop
      const clock = new THREE.Clock()
      let raf = 0
      let elapsed = 0
      let ready = false
      let leaveAmount = 0
      let slow = 0
      let drawn = -25 // the first frames are always slow: they say nothing about the device
      const speedFactor = Math.max(50, Math.min(200, speed || 100)) / 100

      const updateScene = (dt: number, t: number) => {
        // The Kaaba stands still. It is the visitor who comes near, and goes around it.
        const rise = 1 - Math.pow(1 - Math.min(1, t / 2.6), 3)
        // halo + aura pulse
        auraMat.opacity = (0.16 + 0.4 * rise) + Math.sin(t * 1.6) * 0.08
        aura.scale.setScalar(11 + Math.sin(t * 0.9) * 0.4)
        haloMat.opacity = 0.26 + Math.sin(t * 1.25) * 0.06
        // stars rotate slowly and twinkle as a field
        stars.rotation.y = t * 0.004
        starMat.opacity = (0.8 + Math.sin(t * 1.7) * 0.12) * (dawn ? 0.22 : 1)
        // trails pulse and drift
        for (const tr of trails) {
          tr.mesh.rotation.y = t * 0.018 + tr.phase
          tr.mesh.material.opacity = 0.55 + Math.sin(t * 1.35 + tr.phase * 2) * 0.2
          const posAttr = tr.sparkGeo.getAttribute('position')
          const arr = posAttr.array as Float32Array
          for (let i = 0; i < sparkCountPerTrail; i++) {
            const u = ((i / sparkCountPerTrail) + t * tr.speedMul + tr.phase * 0.13) % 1
            const p = tr.path[Math.floor(u * 360)]
            const local = Math.cos(tr.mesh.rotation.y) * p.x - Math.sin(tr.mesh.rotation.y) * p.z
            const localZ = Math.sin(tr.mesh.rotation.y) * p.x + Math.cos(tr.mesh.rotation.y) * p.z
            arr[i * 3] = local
            arr[i * 3 + 1] = p.y + 0.03
            arr[i * 3 + 2] = localZ
          }
          posAttr.needsUpdate = true
        }
        // orbiting worshippers / glints
        const cpos = crowdGeo.getAttribute('position')
        const carr = cpos.array as Float32Array
        for (let i = 0; i < crowdCount; i++) {
          const a = crowdAngles[i] + t * crowdSpeeds[i]
          const r = crowdRadii[i] + Math.sin(t * 0.4 + i) * 0.06
          carr[i * 3] = Math.cos(a) * r
          carr[i * 3 + 1] = crowdVerts[i] + Math.sin(t * 1.1 + i * 0.7) * 0.03
          carr[i * 3 + 2] = Math.sin(a) * r
        }
        cpos.needsUpdate = true
        // dust motes floating upward
        const dpos = dustGeo.getAttribute('position')
        const darr = dpos.array as Float32Array
        for (let i = 0; i < dustCount; i++) {
          const a = dustSeed[i * 4] + t * 0.1 * dustSeed[i * 4 + 3]
          const r = dustSeed[i * 4 + 1]
          const y = 0.4 + ((dustSeed[i * 4 + 2] + t * 0.16) % 5.6)
          darr[i * 3] = Math.cos(a) * r
          darr[i * 3 + 1] = y
          darr[i * 3 + 2] = Math.sin(a) * r
        }
        dpos.needsUpdate = true
        // warm lights breathing
        for (let i = 0; i < warmLights.length; i++) {
          const base = 48 + (i % 2) * 6
          warmLights[i].intensity = base + Math.sin(t * 1.8 + i * 1.7) * 5
        }
        kaabaKey.intensity = 28 + Math.sin(t * 1.3) * 4
        // camera sway + damped drag orbit
        const sway = Math.sin(t * 0.16) * 0.2
        const activeDrag = state.dragging || (performance.now() - state.lastInteract < 2600)
        state.yawOffset += (state.targetYawOffset - state.yawOffset) * Math.min(1, dt * 6.5)
        state.pitch += (state.targetPitch - state.pitch) * Math.min(1, dt * 5.2)
        // drift the base sway into the drag offset so there is no jump after release
        const yaw = -0.62 + 1.0 * (1 - rise) + t * 0.035 + (activeDrag ? 0 : sway) + state.yawOffset
        // On exit the camera glides toward the door as the page opens behind it.
        if (leavingRef.current) leaveAmount = Math.min(1, leaveAmount + dt * 1.5)
        const dist = cameraDistance() * (1.14 - 0.24 * rise) * (1 - 0.5 * leaveAmount * leaveAmount)
        camera.position.set(
          Math.sin(yaw) * dist * Math.cos(state.pitch),
          1.5 + 1.6 * (1 - rise) + dist * Math.sin(state.pitch),
          Math.cos(yaw) * dist * Math.cos(state.pitch),
        )
        camera.lookAt(lookTarget)
        sky.rotation.y = t * 0.003
      }

      const cameraDistance = () => {
        // Stay inside the ring of columns (radius 12.2) at every shape.
        return width / height < 0.8 ? 11.4 : 10.4
      }

      const frame = () => {
        if (disposed || document.hidden) { raf = 0; return }
        const dt = Math.min(0.25, clock.getDelta())
        if (!reduced) {
          elapsed += dt * speedFactor
          updateScene(dt, elapsed)
        }
        renderer.render(scene, camera)
        // A slow graphics chip gets a smaller picture rather than a slide show.
        slow = ready ? slow + Math.min(dt, 0.12) : 0
        if (ready && ++drawn === 20) {
          slow /= 20
          if (slow > 0.03 && ratio > 0.7) { ratio = Math.max(0.7, ratio * (slow > 0.07 ? 0.5 : 0.72)); renderer.setPixelRatio(ratio); renderer.setSize(width, height, false) }
          drawn = 0; slow = 0
        }
        if (!ready) {
          ready = true
          host.dataset.ready = 'true'
          readyRef.current?.()
        }
        if (!reduced) raf = requestAnimationFrame(frame)
      }

      if (reduced) {
        updateScene(0, 2.2)
        renderer.render(scene, camera)
        host.dataset.ready = 'true'
        readyRef.current?.()
      } else {
        // Prepare the materials off to the side, so the page stays alive meanwhile.
        updateScene(0, 0)
        const begin = () => { if (!disposed) { clock.getDelta(); raf = requestAnimationFrame(frame) } }
        renderer.compileAsync(scene, camera).then(begin, begin)
      }
      // Pause the loop entirely while the tab is hidden; resume on return.
      const onVisibility = () => {
        if (document.hidden) {
          cancelAnimationFrame(raf)
          raf = 0
        } else if (!reduced && !disposed) {
          clock.getDelta()
          cancelAnimationFrame(raf)
          raf = requestAnimationFrame(frame)
        }
      }
      document.addEventListener('visibilitychange', onVisibility)

      cleanup = () => {
        cancelAnimationFrame(raf)
        document.removeEventListener('visibilitychange', onVisibility)
        if (ro) ro.disconnect()
        else window.removeEventListener('resize', resize)
        if (interactive) {
          canvas.removeEventListener('pointerdown', onPointerDown)
          canvas.removeEventListener('pointermove', onPointerMove)
          canvas.removeEventListener('pointerup', onPointerUp)
          canvas.removeEventListener('pointercancel', onPointerUp)
        }
        for (const d of disposables) {
          try { d.dispose?.() } catch { /* noop */ }
        }
        try { renderer.dispose() } catch { /* noop */ }
        try { canvas.remove() } catch { /* noop */ }
      }
    }

    void start()
    return () => {
      disposed = true
      cleanup()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speed, interactive, quality, hour])

  return (
    <div
      ref={hostRef}
      className={`nm-kaaba-scene${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    />
  )
}
