/**
 * How things look: what they are made of, how water behaves, how the air takes
 * the light. Everything is drawn by formula from one small block of noise, so
 * there are no pictures to download.
 */
import { Data3DTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, Color, RGFormat, RepeatWrapping, Vector3, type IUniform, type WebGLProgramParametersWithUniforms } from 'three'

/** A 32 cube of smooth noise, which repeats. */
function makeNoise() {
  const N = 32, data = new Uint8Array(N ** 3 * 2)
  let s = 7
  for (let i = 0; i < data.length; i++) { s = (s * 16807) % 2147483647; data[i] = s & 255 }
  const t = new Data3DTexture(data, N, N, N)
  t.format = RGFormat; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true
  return t
}

export type Uniforms = ReturnType<typeof makeUniforms>
export function makeUniforms() {
  return {
    uTime: { value: 0 }, uWind: { value: 1 }, uSea: { value: .06 }, uNight: { value: 0 }, uBuild: { value: 1 }, uSwell: { value: 0 },
    uNoise: { value: makeNoise() }, uTop: { value: new Color() }, uMid: { value: new Color() }, uLow: { value: new Color() }, uGround: { value: new Color() },
    uSunTint: { value: new Color() }, uSunAt: { value: new Vector3(0, 1, 0) }, uFogTint: { value: new Color() }, uHaze: { value: .5 },
    uMirror: { value: null as unknown }, uMirrorAt: { value: new Matrix4() }, uMirrorOn: { value: 0 }, uStep: { value: 0 },
  }
}

/* ------------------------------------------------------------------ waves
   The same few waves are known to the picture and to the ships that ride them. */
const WAVES: [number, number, number, number][] = [   // direction x, direction z, length in metres, height
  [.94, .34, 33, 1.25], [.62, -.78, 21, .7], [.99, -.1, 12.5, .34], [.3, .95, 7.6, .17],
]
const speed = (len: number) => Math.sqrt(9.8 * 2 * Math.PI / len) * .62
/** How high the swell stands at a point. */
export function swellAt(x: number, z: number, t: number, s: number) {
  let h = 0
  for (const [dx, dz, len, high] of WAVES) h += high * (Math.exp((Math.sin((x * dx + z * dz) * 6.2832 / len + t * speed(len)) - 1) * 1.45) * 2.2 - .8)
  return h * s
}
export const WAVE_GLSL = /* glsl */`
  vec3 swell(vec2 p, float t){ vec3 o = vec3(0.); float a, e;
    ${WAVES.map(([dx, dz, len, high]) => `a = dot(p, vec2(${dx.toFixed(3)}, ${dz.toFixed(3)})) * ${(6.2832 / len).toFixed(5)} + t * ${speed(len).toFixed(5)}; e = exp((sin(a) - 1.) * 1.45) * ${(high * 2.2).toFixed(4)}; o += vec3(e - ${(high * .8).toFixed(4)}, vec2(${dx.toFixed(3)}, ${dz.toFixed(3)}) * e * cos(a) * ${(1.45 * 6.2832 / len).toFixed(5)});`).join('\n    ')}
    return o; }`

const AIR_GLSL = /* glsl */`
  uniform vec3 uTop, uMid, uLow, uGround, uSunTint, uSunAt, uFogTint; uniform float uHaze;
  vec3 skyAt(vec3 d){ float h = max(d.y, 0.); vec3 c = mix(uLow, uMid, smoothstep(0., .24, h)); c = mix(c, uTop, smoothstep(.12, .72, h));
    return mix(c, uGround, smoothstep(.04, -.25, d.y)); }`

const HEAD = /* glsl */`uniform float uTime; uniform float uWind; uniform float uSea; uniform float uNight; uniform float uBuild; uniform float uSwell;
  varying vec3 vSpot; varying vec3 vPlace; varying float vStuff; varying float vSway;`

/** Distance softens everything, and more so toward the sun. */
const FOG = /* glsl */`
  #ifdef USE_FOG
    float far = smoothstep(fogNear, fogFar, vFogDepth);
    vec3 look = normalize(vPlace - cameraPosition);
    vec3 haze = mix(uFogTint, uSunTint, pow(max(dot(look, uSunAt), 0.), 7.) * uHaze);
    // It lies low: hilltops stand clearer than the plain.
    far *= mix(1., .72, smoothstep(2., 26., vPlace.y));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, far);
  #endif`

/** What each kind of stuff does to the light. The numbers are those of kit.py. */
const STUFF_GLSL = /* glsl */`
  uniform mediump sampler3D uNoise;
  float nz(vec3 p){ return texture(uNoise, p * .03125).r; }
  float nz2(vec3 p){ return nz(p) * .62 + nz(p * 2.13 + 7.3) * .38; }
  vec3 bump(vec3 n, float h, float face){ vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), r1 = cross(b, n), r2 = cross(n, a); float det = dot(a, r1) * face;
    return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }
  void surface(vec3 p, float near, inout vec3 c, out float h, out float rough, out float metal, out float thin){
    h = 0.; rough = .86; metal = 0.; thin = 0.; int k = int(vStuff + .5);
    float big = nz2(p * .55), fine = nz2(p * 9.);
    if (k == 1) {                                     // sand, earth and grass
      float green = smoothstep(.0, .12, c.g - c.r * .96), pale = smoothstep(.05, .2, c.r - c.b) * (1. - green);
      float drift = nz2(p * .16), q = nz(p * 1.1);
      float ripple = sin(dot(p.xz, vec2(.5, 1.)) * 7.5 + q * 5. + drift * 9.) * .5 + .5;
      h = (ripple * .016 * pale * smoothstep(.35, .7, drift) + fine * .016 + q * .03 + green * nz(p * vec3(16., 5., 16.)) * .05);
      c *= .8 + drift * .26 + fine * .2 - green * (1. - nz(p * vec3(19., 4., 19.))) * .3; rough = .95;
      c = mix(c, c * vec3(.82, .74, .66), smoothstep(.56, .8, q) * .35);
    } else if (k == 2) {                              // stone
      float crack = abs(nz2(p * 1.1 + 3.) - .5) * 2. + smoothstep(.45, .6, nz(p * .9)) * .3; h = fine * .02 + big * .045 + nz(p * 24.) * .006 - (1. - smoothstep(0., .035, crack)) * .012;
      c *= (.74 + big * .42 + fine * .14) * mix(.84, 1., smoothstep(0., .04, crack)); rough = .84 - fine * .15;
    } else if (k >= 3 && k <= 5) {                    // wood, along the way it runs
      vec3 g = k == 3 ? p * vec3(.55, 9., 9.) : k == 4 ? p * vec3(9., .55, 9.) : p * vec3(9., 9., .55);
      float a = nz2(g), line = sin(a * 26. + big * 5.) * .5 + .5;
      h = a * .014 + line * .005; c *= .66 + a * .5 + line * .12; c = mix(c, c * vec3(1.08, .94, .8), big); rough = .72 - line * .12;
    } else if (k == 6) {                              // leaves
      float a = nz(p * 6.5), b = nz(p * 14.); h = a * .1 + b * .05; c *= .5 + a * .62 + b * .42; c = mix(c, c * vec3(1.25, 1.1, .6), smoothstep(.62, .9, big) * .5); rough = .6; thin = .75;
    } else if (k == 7) { metal = .92; rough = .26 + fine * .2 + big * .1; h = fine * .003; c *= .9 + big * .25; }
    else if (k == 8) {                                // cloth
      float fold = nz(p * vec3(2.6, .8, 2.6)); h = (sin(p.x * 130. + p.z * 130.) * sin(p.y * 150.)) * .0006 * near + fold * .05; c *= .78 + fold * .38; rough = .92; thin = .5;
    } else if (k == 9) {                              // hide
      float a = nz(p * vec3(6., 15., 15.)), wrinkle = abs(nz(p * vec3(8., 15., 8.)) - .5) * 2.; h = a * .004 + smoothstep(0., .2, wrinkle) * .006; c *= .74 + a * .26 + smoothstep(0., .3, wrinkle) * .16; rough = .74; thin = .12;
    } else if (k == 10) { h = fine * .012 + big * .03; c *= .82 + big * .28 + fine * .08; c = mix(c, c * vec3(.86, .8, .72), smoothstep(.55, .85, nz(p * vec3(.9, .35, .9)))); rough = .93; }
    else if (k == 13) { float a = nz(p * vec3(9., 22., 22.)), b = nz(p * vec3(4., 7., 4.)); h = a * .006 + b * .006; c *= .74 + a * .3 + b * .2; rough = .95; thin = .1; }   // wool and hair
    else if (k == 11) {                               // scales, row behind row
      float belly = smoothstep(.57, .61, p.z) * smoothstep(.93, .89, p.z); vec2 q = vec2(p.x, p.y + .5 * mod(floor(p.x), 2.)), e = fract(q) - .5; float d = max(abs(e.x) * 1.05 + abs(e.y) * .75, abs(e.y));
      float plate = abs(fract(p.x * .6) - .5) * 2.; h = mix((1. - smoothstep(.1, .52, d)) * .016, smoothstep(0., .25, plate) * .012, belly);
      c *= mix(mix(1.15, .42, smoothstep(.3, .52, d)) * (.8 + .4 * fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 437.)), .8 + .2 * smoothstep(0., .2, plate), belly); rough = .34; }
    else if (k == 12) { float s = sin((p.x * 2.1 + p.y * .9) * 3.1416); h = s * .012; c *= .72 + s * .2 + nz(p * 9.) * .2; rough = .9; }   // twisted rope
    else { h = fine * .006; c *= .9 + big * .2; rough = .8; }
  }`

/** Two-bone legs, solved in the shader: the foot goes where the step needs it and the knee follows. */
export const legs = (hip: number, upper: number, stride: number, lift: number, side: number) => /* glsl */`{
    float HIP = ${hip.toFixed(4)}, UP = ${upper.toFixed(4)}, LOW = HIP - UP; float fore = step(0., position.x), left = step(0., position.z);
    float ph = fract(uStep * ${(.31 / stride).toFixed(4)} + left * .5 + fore * ${side.toFixed(3)}), swing = smoothstep(0., 1., clamp((ph - .62) / .38, 0., 1.));
    vec2 foot = vec2(mix(1., -1., ph < .62 ? ph / .62 : 1. - swing) * ${stride.toFixed(4)}, sin(clamp((ph - .62) / .38, 0., 1.) * 3.14159) * ${lift.toFixed(4)});
    vec2 way = foot - vec2(0., HIP); float d = min(length(way), HIP * .9995); way = normalize(way);
    float a = (UP * UP - LOW * LOW + d * d) / (2. * d), out_ = sqrt(max(UP * UP - a * a, 0.)) * mix(-1., 1., fore);
    vec2 knee = way * a + vec2(-way.y, way.x) * out_, toe = way * d;
    float y = position.y * 100., down = HIP - y;
    if (down > 0.) { vec2 on = down < UP ? knee * down / UP : mix(knee, toe, (down - UP) / LOW); transformed.x += on.x * .01; transformed.y += (on.y + down) * .01; }
    float nod = sin(uStep * ${(.31 / stride * 12.566).toFixed(3)}) * ${(lift * .1).toFixed(4)}; if (down < 0.) transformed.y += nod * .01;
  }`

export interface Make { /** Its grain follows its own length, given as an attribute. */ spot?: boolean; move?: string; late?: string; flat?: boolean; water?: boolean; thin?: boolean }
/** Turn a three.js standard material into one of ours. */
export function dressShader(uniforms: Uniforms, o: Make) {
  return (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms as unknown as Record<string, IUniform>)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float stuff; ${o.spot ? 'attribute vec3 spot;' : ''} uniform float uStep;\n${HEAD}\n${WAVE_GLSL}`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nfloat sway = vColor.a; vSway = sway; vColor = vec4(pow(vColor.rgb, vec3(2.2)), 1.0); vStuff = stuff;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 w = (modelMatrix * vec4(position, 1.0)).xyz; vSpot = ${o.spot ? 'spot' : 'position * 100.'};\n${o.move ?? ''}
        // The place rises out of the ground, from the middle outwards.
        float g = clamp((uBuild - ${o.late ?? '0.'}) / (1. - ${o.late ?? '0.'}) * 2.3 - length(w.xz) / 62., 0., 1.) - 1.;
        transformed.y += w.y * (g * g * (2.1 * g + 1.1)) * .01;`)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvec4 placed = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nplaced = instanceMatrix * placed;\n#endif\nvPlace = (modelMatrix * placed).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}\n${AIR_GLSL}\n${STUFF_GLSL}\n${o.water ? `uniform sampler2D uMirror; uniform mat4 uMirrorAt; uniform float uMirrorOn;\n${WAVE_GLSL}` : ''}`)
      .replace('#include <fog_fragment>', '')
      .replace('#include <tonemapping_fragment>', `${FOG}\n#include <tonemapping_fragment>`)
    if (o.water) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <normal_fragment_maps>', `
          float away = length(vPlace - cameraPosition), calm = 1. / (1. + away * .03);
          vec3 sw = swell(vPlace.xz, uTime) * uSwell;
          vec2 q = vPlace.xz, r1 = vec2(nz(vec3(q * 1.3 + uTime * .32, uTime * .5)), nz(vec3(q.yx * 1.3 - uTime * .28, uTime * .45 + 9.))) - .5,
            r2 = vec2(nz(vec3(q * 4.1 - uTime * .7, uTime * .9)), nz(vec3(q.yx * 4.1 + uTime * .6, uTime * .8 + 5.))) - .5;
          vec2 chop = vec2(0.); if (uSwell > .3) { vec2 p1 = vec2(.5, .87), p2 = vec2(-.8, .6), p3 = vec2(.98, -.2); chop = p1 * cos(dot(q, p1) * 1.5 + uTime * 3.3 + r1.x * 5.) * .1 + p2 * cos(dot(q, p2) * 2.4 + uTime * 4.2 + r1.y * 5.) * .09 + p3 * cos(dot(q, p3) * 3.9 + uTime * 5.4 + r1.x * 7.) * .08; chop *= calm; }
          vec2 r3 = vec2(nz(vec3(q * 9.3 + uTime * .9, uTime * 1.6)), nz(vec3(q.yx * 9.3 - uTime, uTime * 1.5 + 3.))) - .5;
          vec2 tilt = sw.yz + chop + (r1 * .5 + r2 * .36 * calm + r3 * .22 * calm) * (.34 + uSea * 3.) * calm * 1.5;
          float upright = step(.5, abs(normalize(cross(dFdx(vPlace), dFdy(vPlace))).y));
          vec3 wn = normalize(vec3(-tilt.x, 1., -tilt.y));
          if (upright > .5) normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); else wn = inverseTransformDirection(normal, viewMatrix);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .14;')
        .replace('#include <opaque_fragment>', `
          vec3 eye = normalize(cameraPosition - vPlace); float ndv = max(dot(wn, eye), .02), fres = .025 + .975 * pow(1. - ndv, 5.);
          vec3 back = reflect(-eye, wn); back.y = abs(back.y); float wild = step(.3, uSwell); vec3 seen = skyAt(normalize(back + vec3(0., .5 * wild, 0.))) * (1. - .34 * wild); fres = mix(fres, .025 + .5 * pow(1. - ndv, 4.), wild);
          if (uMirrorOn > .01) { vec4 m = uMirrorAt * vec4(vPlace, 1.); vec2 uv = m.xy / m.w + tilt * vec2(.07, .11); vec4 img = texture2D(uMirror, clamp(uv, .002, .998)); seen = mix(seen, img.rgb, uMirrorOn); }
          vec3 body = reflectedLight.directDiffuse * .55 + reflectedLight.indirectDiffuse;
          // Light comes through the tops of the waves.
          body += diffuseColor.rgb * uSunTint * (.25 + max(sw.x, 0.) * .5) * pow(max(dot(-eye, uSunAt) * .5 + .5, 0.), 3.);
          if (wild > .5) body += uMid * vec3(.05, .13, .17) * (.8 + .9 * smoothstep(-.5, 2., sw.x / max(uSwell, .2)));
          float lace = abs(nz2(vec3(q * 2.9 + tilt * 1.5, uTime * .35)) - .5) * 2., crest = sw.x / max(uSwell, .2);
          // Foam lies in thin torn threads, thicker where a crest breaks.
          float ridge = smoothstep(.9, 2.2, crest + (nz2(vec3(q * .4, uTime * .2)) - .5) * 2.4), fine2 = abs(nz(vec3(q * 5.2 - tilt, uTime * .5)) - .5) * 2.;
          float foam = ridge * max(smoothstep(.1, .0, lace) * .5, smoothstep(.16, .0, fine2) * .4 * ridge) * (1. - smoothstep(30., 80., distance(cameraPosition, vPlace))) * step(.3, uSwell);
          foam = max(foam, smoothstep(.45, .75, min(diffuseColor.r, diffuseColor.b) * 1.5) * nz2(vec3(q * 3. + sin(uTime * .6), uTime * .4)));
          outgoingLight = mix(body, seen, fres * (1. - foam * .8)) + reflectedLight.directSpecular * .7;
          outgoingLight = mix(outgoingLight, mix(uLow, uMid, .5) * .75 + uSunTint * max(dot(wn, uSunAt), 0.) * .6, foam * .85);
          if (int(vStuff + .5) == 14) outgoingLight = diffuseColor.rgb * 2.4;     // a lit window on something that moves
        #include <opaque_fragment>`)
      return
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float high, roughIs, metalIs, thinIs, nearIs = 1. - smoothstep(18., 60., vFogDepth);
        #ifdef FINE
          surface(vSpot, nearIs, diffuseColor.rgb, high, roughIs, metalIs, thinIs);
        #else
          high = 0.; roughIs = .85; metalIs = 0.; thinIs = vStuff > 5.5 && vStuff < 6.5 ? .6 : 0.; if (vStuff > 6.5 && vStuff < 7.5) { metalIs = .6; roughIs = .4; }
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughIs;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalIs;')
      .replace('#include <normal_fragment_maps>', `
        #ifdef FINE
          normal = bump(normal, high * nearIs, faceDirection);
        #endif`)
      .replace('#include <opaque_fragment>', `
        vec3 eye = normalize(cameraPosition - vPlace), wn = inverseTransformDirection(normal, viewMatrix);
        float ndv = clamp(dot(wn, eye), .02, 1.); vec3 f0 = mix(vec3(.04), diffuseColor.rgb, metalIs);
        vec3 fres = f0 + (max(vec3(1. - roughIs), f0) - f0) * pow(1. - ndv, 5.);
        outgoingLight += skyAt(reflect(-eye, wn)) * fres * (1. - roughIs * .55) * mix(.5, 1.25, metalIs);
        // Leaves, cloth and ears let some of the sun through.
        float through = pow(max(dot(-eye, uSunAt), 0.), 3.) * .8 + max(-dot(wn, uSunAt), 0.) * .5;
        outgoingLight += diffuseColor.rgb * vec3(1.1, 1., .7) * uSunTint * through * thinIs * .9;
        if (int(vStuff + .5) == 14) outgoingLight = diffuseColor.rgb * 2.4;     // a lit window on something that moves
        #include <opaque_fragment>`)
  }
}
