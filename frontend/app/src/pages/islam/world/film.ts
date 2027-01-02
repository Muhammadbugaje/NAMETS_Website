/**
 * The camera's film: the picture is drawn in full light range, then bright
 * things glow, sunlight falls in shafts past whatever stands before it, and the
 * whole is graded once (ACES) on its way to the screen.
 */
import { HalfFloatType, LinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget, type Camera, type Color, type PerspectiveCamera, type Texture, type WebGLRenderer } from 'three'
import { LENS_GLSL, type Lens } from './lens'

const VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) => new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending })

export function makeFilm(renderer: WebGLRenderer, lens: Lens['uniforms'], noise: { value: Texture }) {
  const target = (depth: boolean, samples: number) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: depth, samples })
  const main = target(true, 4), steps = [0, 1, 2, 3].map(() => target(false, 0)), ups = [0, 1, 2].map(() => target(false, 0)), rays = target(false, 0)
  const texel = () => ({ value: new Vector2() })
  // The sky leaves its alpha empty, so what is sky and what is not is known here.
  const pick = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec4 s = vec4(0.); for (int i = 0; i < 4; i++) { vec4 c = min(texture2D(t, v + (vec2(float(i & 1), float(i >> 1)) * 2. - 1.) * px), vec4(12.)); s += c * .25; }
    float l = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(s.rgb * smoothstep(.85, 2.2, l), (1. - clamp(s.a, 0., 1.)) * min(l, 2.)); }`, { t: { value: null }, px: texel() })
  const down = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, v).rgb * 4.; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v - vec2(px.x, -px.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }`, { t: { value: null }, px: texel() })
  const up = pass(`varying vec2 v; uniform sampler2D t, u; uniform vec2 px; void main(){ vec3 c = vec3(0.); c += texture2D(t, v + vec2(-px.x * 2., 0.)).rgb + texture2D(t, v + vec2(px.x * 2., 0.)).rgb + texture2D(t, v + vec2(0., px.y * 2.)).rgb + texture2D(t, v - vec2(0., px.y * 2.)).rgb;
    c += (texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v - vec2(px.x, -px.y)).rgb) * 2.; gl_FragColor = vec4(c / 12. + texture2D(u, v).rgb, 1.); }`, { t: { value: null }, u: { value: null }, px: texel() })
  const shafts = pass(`varying vec2 v; uniform sampler2D t; uniform vec2 sun; void main(){ vec2 d = (sun - v) / 26.; float s = 0., w = 1., n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec2 p = v + d * n;
    for (int i = 0; i < 24; i++) { vec2 e = step(vec2(0.), p) * step(p, vec2(1.)); s += texture2D(t, p).a * w * e.x * e.y * smoothstep(.55, 0., distance(p, sun)); w *= .955; p += d; } gl_FragColor = vec4(vec3(s / 15.), 1.); }`, { t: { value: null }, sun: { value: new Vector2() } })
  const last = pass(`varying vec2 v; uniform sampler2D t, glow, ray; uniform vec3 tint; uniform float power, time, shade, shake; uniform vec2 px;
    ${LENS_GLSL}
    void main(){ vec2 q = v - .5; float wide = px.y / px.x; vec2 a = clamp(v + bendBy(v, wide, time), .001, .999); vec3 c = texture2D(t, a).rgb;
      // A quick move of the camera smears the edges of the frame.
      if (shake > .002) { vec3 s = c; for (int i = 1; i < 5; i++) s += texture2D(t, a - q * shake * float(i) * .25).rgb; c = s / 5.; }
      c += texture2D(glow, a).rgb * .16; c += texture2D(ray, v).rgb * tint * power; c = settle(c, v, wide, time);
      c *= 1. - dot(q, q) * shade;
      float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.1); c = mix(c * vec3(.965, 1., 1.05), c * vec3(1.045, 1., .95), smoothstep(.04, .8, l));
      gl_FragColor = vec4(max(c, 0.), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 10., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014;
    }`, { t: { value: null }, glow: { value: null }, ray: { value: null }, tint: { value: null }, power: { value: 0 }, time: { value: 0 }, shade: { value: .55 }, shake: { value: 0 }, px: texel(), ...lens, noise })
  last.toneMapped = true
  const plane = new PlaneGeometry(2, 2), quad = new Mesh(plane, pick), stage = new Scene(), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), at = new Vector3()
  quad.frustumCulled = false; stage.add(quad)
  const run = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, flat) }
  let w = 0, h = 0
  return {
    main,
    size(width: number, height: number) {
      if (w === width && h === height) return
      w = width; h = height; main.setSize(w, h)
      const s = (k: number): [number, number] => [Math.max(2, w >> k), Math.max(2, h >> k)]
      steps.forEach((t, i) => t.setSize(...s(i + 2))); ups.forEach((t, i) => t.setSize(...s(i + 2))); rays.setSize(...s(2))
    },
    draw(scene: Scene, camera: PerspectiveCamera, sunAt: Vector3, tint: Color, shaftPower: number, time: number, shake: number) {
      const auto = renderer.shadowMap.needsUpdate
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera as Camera)
      renderer.shadowMap.needsUpdate = false; void auto
      pick.uniforms.t.value = main.texture; (pick.uniforms.px.value as Vector2).set(1 / w, 1 / h); run(pick, steps[0])
      for (let i = 1; i < 4; i++) { const from = steps[i - 1]; down.uniforms.t.value = from.texture; (down.uniforms.px.value as Vector2).set(1 / from.width, 1 / from.height); run(down, steps[i]) }
      for (let i = 2; i >= 0; i--) { const from = i === 2 ? steps[3] : ups[i + 1]; up.uniforms.t.value = from.texture; up.uniforms.u.value = steps[i].texture; (up.uniforms.px.value as Vector2).set(.5 / from.width, .5 / from.height); run(up, ups[i]) }
      at.copy(camera.position).addScaledVector(sunAt, 100).project(camera)
      const ahead = at.z < 1 ? Math.max(0, 1 - Math.max(Math.abs(at.x), Math.abs(at.y)) / 2.2) : 0, power = shaftPower * ahead
      if (power > .01) { shafts.uniforms.t.value = steps[0].texture; (shafts.uniforms.sun.value as Vector2).set(at.x * .5 + .5, at.y * .5 + .5); run(shafts, rays) }
      const u = last.uniforms
      u.t.value = main.texture; u.glow.value = ups[0].texture; u.ray.value = rays.texture; u.tint.value = tint; u.power.value = power > .01 ? power : 0; u.time.value = time % 600; (u.px.value as Vector2).set(1 / w, 1 / h); u.shake.value = shake
      run(last, null)
    },
    dispose() { [main, rays, ...steps, ...ups].forEach((t) => t.dispose()); [pick, down, up, shafts, last].forEach((m) => m.dispose()); plane.dispose() },
  }
}
export type Film = ReturnType<typeof makeFilm>
