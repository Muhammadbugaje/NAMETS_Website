import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../lib/config'

/**
 * A portrait that assembles itself: Three.js scatters the photo as a cloud of
 * gold and green points, pulls every point home, then hands over to the real
 * image. If WebGL, the network or motion settings say no, the photo is simply
 * shown.
 */
export default function PortraitReveal({ src, name }: { src: string; name: string }) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const [shown, setShown] = useState(() => !src || prefersReducedMotion())
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host || shown) return
    let stop = false
    let cleanup = () => {}
    const finish = () => { if (!stop) setShown(true) }
    // Whatever happens, the photo is never held back for long.
    const guard = window.setTimeout(finish, 6000)

    const run = async () => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = src
      const [THREE] = await Promise.all([import('../lib/three'), img.decode()])
      if (stop) return
      const box = host.getBoundingClientRect()
      const cols = box.width < 260 ? 84 : 120
      const rows = Math.round(cols * (box.height / Math.max(1, box.width)))
      const c = document.createElement('canvas')
      c.width = cols; c.height = rows
      const ctx = c.getContext('2d', { willReadFrequently: true })
      if (!ctx) return finish()
      // Same crop as the CSS: cover, aligned to the top.
      const k = Math.max(cols / img.naturalWidth, rows / img.naturalHeight)
      ctx.drawImage(img, (cols - img.naturalWidth * k) / 2, 0, img.naturalWidth * k, img.naturalHeight * k)
      const px = ctx.getImageData(0, 0, cols, rows).data

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setSize(box.width, box.height, false)
      host.appendChild(renderer.domElement)
      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(40, cols / rows, 0.1, 100)
      camera.position.z = 1 / (2 * Math.tan((40 * Math.PI) / 360))

      const n = cols * rows
      const home = new Float32Array(n * 3)
      const from = new Float32Array(n * 3)
      const tint = new Float32Array(n * 3)
      const wait = new Float32Array(n)
      const col = new THREE.Color()
      for (let i = 0; i < n; i++) {
        const x = i % cols
        const y = Math.floor(i / cols)
        home[i * 3] = ((x + 0.5) / cols - 0.5) * (cols / rows)
        home[i * 3 + 1] = 0.5 - (y + 0.5) / rows
        const a = Math.random() * Math.PI * 2
        const r = 0.5 + Math.random() * 1.1
        from[i * 3] = Math.cos(a) * r
        from[i * 3 + 1] = Math.sin(a) * r
        from[i * 3 + 2] = (Math.random() - 0.5) * 1.6
        col.setRGB(px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255, THREE.SRGBColorSpace)
        tint.set([col.r, col.g, col.b], i * 3)
        wait[i] = (y / rows) * 0.45 + Math.random() * 0.2
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(home, 3))
      geo.setAttribute('aFrom', new THREE.BufferAttribute(from, 3))
      geo.setAttribute('aTint', new THREE.BufferAttribute(tint, 3))
      geo.setAttribute('aWait', new THREE.BufferAttribute(wait, 1))
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uT: { value: 0 },
          uSize: { value: (box.height / rows) * renderer.getPixelRatio() * 1.5 },
        },
        vertexShader: `
          attribute vec3 aFrom; attribute vec3 aTint; attribute float aWait;
          uniform float uT; uniform float uSize; varying vec3 vTint; varying float vK;
          void main(){
            float k = clamp((uT - aWait) / .62, 0., 1.);
            k = 1. - pow(1. - k, 3.);
            float swirl = (1. - k) * 2.4;
            mat2 r = mat2(cos(swirl), -sin(swirl), sin(swirl), cos(swirl));
            vec3 p = mix(aFrom, position, k);
            p.xy = r * p.xy;
            vTint = mix(vec3(.86, .62, .22), aTint, smoothstep(.55, 1., k));
            vK = k;
            vec4 mv = modelViewMatrix * vec4(p, 1.);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = uSize * mix(.55, 1., k) * (projectionMatrix[1][1] * .5 / -mv.z);
          }`,
        fragmentShader: `
          varying vec3 vTint; varying float vK;
          void main(){
            float d = length(gl_PointCoord - .5);
            float dot = 1. - smoothstep(.36, .5, d);
            gl_FragColor = vec4(vTint, mix(dot * .85, 1., smoothstep(.9, 1., vK)));
            #include <colorspace_fragment>
          }`,
      })
      scene.add(new THREE.Points(geo, mat))
      let raf = 0
      const t0 = performance.now()
      const frame = () => {
        const t = (performance.now() - t0) / 1900
        mat.uniforms.uT.value = Math.min(1.3, t * 1.3)
        renderer.render(scene, camera)
        if (t < 1) raf = requestAnimationFrame(frame)
        else finish()
      }
      frame()
      cleanup = () => {
        cancelAnimationFrame(raf)
        geo.dispose(); mat.dispose(); renderer.dispose()
        renderer.forceContextLoss()
        renderer.domElement.remove()
      }
    }

    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      io.disconnect()
      run().catch(finish)
    }, { threshold: 0.25 })
    io.observe(host)
    return () => {
      stop = true
      io.disconnect()
      window.clearTimeout(guard)
      // Let the photo fade in over the finished points before removing them.
      window.setTimeout(cleanup, 650)
    }
  }, [src, shown])

  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div ref={hostRef} className={`portrait${shown ? ' is-shown' : ''}`}>
      {src && !failed
        ? <img src={src} alt={name} onError={() => { setFailed(true); setShown(true) }} />
        : <span className="portrait-initials" aria-hidden="true">{initials}</span>}
    </div>
  )
}
