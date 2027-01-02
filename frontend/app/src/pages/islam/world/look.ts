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
    uMirror: { value: null as unknown }, uMirrorAt: { value: new Matrix4() }, uMirrorOn: { value: 0 }, uStep: { value: 0 }, uTrunk: { value: 0 }, uKneel: { value: 0 }, uGone: { value: 0 }, uClear: { value: 0 }, uFlash: { value: 0 },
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

/** A clear pool: a floor of stars laid in stone, webs of light moving over it, and a few slow fish. */
const POOL_GLSL = /* glsl */`
  vec2 ringsOf(vec2 q){ vec2 t = vec2(0.);
    for (int i = 0; i < 6; i++) { float f = float(i), T = uTime * .34 + f * .377, n = floor(T), a = fract(T); vec2 at = (fract(sin(vec2(n + f * 17., n * 1.7 + f * 31.) * vec2(12.9898, 78.233)) * 43758.5) - .5) * vec2(14., 24.) + vec2(0., 1.), to = q - at; float r = length(to), k = r - a * 5.5; t += to / max(r, .05) * sin(k * 7.) * exp(-k * k * 1.6) * (1. - a) * .2; }
    for (int i = 0; i < 4; i++) { vec2 to = q - vec2(i < 2 ? -4.6 : 4.6, (i & 1) == 0 ? 5.5 : -2.4); float r = length(to); t += to / max(r, .05) * sin(r * 6. - uTime * 8.) * exp(-r * .75) * .16; }
    return t; }
  vec3 poolFloor(vec2 b){
    vec2 c = b * .87, f = fract(c) - .5, g = abs(f); float star = min(max(g.x, g.y), (g.x + g.y) * .7071), cross_ = min(max(.5 - g.x, .5 - g.y), (1. - g.x - g.y) * .7071), id = fract(sin(dot(floor(c), vec2(12.9, 78.2))) * 437.);
    vec3 o = mix(vec3(.02, .16, .24), vec3(.02, .30, .33), id); o = mix(o, vec3(.62, .60, .50), smoothstep(.305, .295, star)); o = mix(o, mix(vec3(.01, .06, .20), vec3(.25, .05, .04), step(.78, id)), smoothstep(.235, .225, star)); o = mix(o, vec3(.75, .48, .12), smoothstep(.10, .09, star));
    o = mix(o, vec3(.62, .60, .50), smoothstep(.17, .16, cross_)); o = mix(o, vec3(.02, .09, .22), smoothstep(.11, .10, cross_)); o = mix(o, vec3(.80, .54, .16), smoothstep(.02, .0, abs(star - .3)) * .8);
    float w1 = abs(nz(vec3(b * 2.1 + uTime * .22, uTime * .55)) - .5), w2 = abs(nz(vec3(b.yx * 2.7 - uTime * .26, uTime * .6 + 7.)) - .5), web = pow(max(1. - (w1 + w2) * 3.2, 0.), 5.);
    float fish = 0., shade = 0.; vec3 tint = vec3(0.);
    for (int i = 0; i < 9; i++) { float f_ = float(i), a = uTime * (.16 + .03 * sin(f_ * 7.)) * (mod(f_, 2.) * 2. - 1.) + f_ * 2.1; vec2 at = vec2(sin(a) * (2.2 + mod(f_, 4.) * 1.1), cos(a * .8 + f_) * (3. + mod(f_, 5.) * 1.5) + 1.), go = normalize(vec2(cos(a) * (2.2 + mod(f_, 4.) * 1.1), -.8 * sin(a * .8 + f_) * (3. + mod(f_, 5.) * 1.5)) * (mod(f_, 2.) * 2. - 1.));
      for (int s = 0; s < 2; s++) { vec2 d = b - at - float(s) * vec2(.28, .2), p = vec2(dot(d, go), dot(d, vec2(-go.y, go.x))); p.y += sin(p.x * 6. + uTime * 7. + f_) * .05 * smoothstep(.2, -.5, p.x); float body = length(p / vec2(.42, .1 + .03 * smoothstep(-.3, .3, p.x))), tail = max(abs(p.x + .5) / .15, abs(p.y) / max(.02, (-.36 - p.x) * .7)), m = max(smoothstep(1., .85, body), smoothstep(1., .85, tail));
        if (s == 0) { tint = mix(tint, mix(vec3(1., .32, .06), vec3(.95, .9, .8), step(.5, fract(f_ * .37 + floor(p.x * 5.) * .31))), m); fish = max(fish, m); } else shade = max(shade, m); } }
    o *= 1. - shade * .45 * (1. - fish); o = mix(o, tint, fish);
    return o * (.45 + web * 2.6 * (uSunTint * .7 + .35)); }`

const AIR_GLSL = /* glsl */`
  uniform vec3 uTop, uMid, uLow, uGround, uSunTint, uSunAt, uFogTint; uniform float uHaze;
  vec3 skyAt(vec3 d){ float h = max(d.y, 0.); vec3 c = mix(uLow, uMid, smoothstep(0., .24, h)); c = mix(c, uTop, smoothstep(.12, .72, h));
    return mix(c, uGround, smoothstep(.04, -.25, d.y)); }`

const HEAD = /* glsl */`uniform float uTime; uniform float uWind; uniform float uSea; uniform float uNight; uniform float uBuild; uniform float uSwell;
  varying vec3 vSpot; varying vec3 vPlace; varying float vStuff; varying float vSway; varying float vAlive;`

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
  #define HUE(r, g, b) pow(vec3(r, g, b), vec3(2.2))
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
      float a = nz(p * vec3(9., 21., 9.)), wrinkle = abs(nz2(p * vec3(11., 19., 11.)) - .5) * 2., fold = abs(nz(p * vec3(2.2, 9., 2.2)) - .5) * 2.; h = a * .004 + smoothstep(0., .22, wrinkle) * .0032 + smoothstep(0., .3, fold) * .005; c *= .72 + a * .22 + smoothstep(0., .35, wrinkle) * .1 + smoothstep(0., .3, fold) * .12 + big * .1; rough = .74; thin = .12;
    } else if (k == 10) { h = fine * .012 + big * .03; c *= .82 + big * .28 + fine * .08; c = mix(c, c * vec3(.86, .8, .72), smoothstep(.55, .85, nz(p * vec3(.9, .35, .9)))); rough = .93; }
    else if (k == 13) { float a = nz(p * vec3(9., 22., 22.)), b = nz(p * vec3(4., 7., 4.)); h = a * .006 + b * .006; c *= .74 + a * .3 + b * .2; rough = .95; thin = .1; }   // wool and hair
    else if (k == 11) {                               // a snake: what it was, and the scales that come over it
      float bellied = smoothstep(.56, .61, p.z) * smoothstep(.94, .89, p.z), back_ = abs(p.z - .25), L = p.x; vec3 top, under, was = c; int kind = int(vSway + .5);
      float turn = clamp((vAlive * 1.5 - .25 - nz2(vec3(L * .22, p.z * 5., float(kind) * 3.))) * 5., 0., 1.);
      float mott = nz2(vec3(L * .7, p.z * 9., float(kind)));
      if (kind == 1) { top = mix(HUE(.46, .29, .15), HUE(.70, .50, .29), mott); under = mix(HUE(.84, .70, .45), HUE(.20, .11, .06), step(L, 17.) * smoothstep(.35, .5, abs(fract(L / 7.5) - .5) * 1.)); }
      else if (kind == 2) { float n = L / 5.2, side = mod(floor(n), 2.) * .05 - .025; float spot_ = length(vec2((fract(n) - .5) * 1.5, (p.z - .25 - side) * 6.4)); top = mix(HUE(.45, .28, .16), HUE(.84, .67, .45), smoothstep(.42, .56, spot_ + (mott - .5) * .3)); top = mix(top, HUE(.56, .38, .23), smoothstep(.10, .05, length(vec2((fract(n + .5) - .5) * .5, back_ - .16)))); under = HUE(.94, .88, .77); }
      else if (kind == 3) { top = HUE(.075, .075, .095) * (.7 + mott * .6); under = HUE(.24, .23, .25); }
      else if (kind == 4) { float n = L / 6., s = length(vec2((fract(n) - .5) * 1.9, back_ * 8.)); top = mix(HUE(.44, .25, .15), HUE(.66, .43, .28), mott); top = mix(top, HUE(.22, .12, .08), smoothstep(.62, .5, s)); top = mix(top, HUE(.93, .86, .72), smoothstep(.42, .32, s)); top = mix(top, HUE(.90, .82, .68), smoothstep(.016, .006, abs(back_ - .165 - .03 * sin(L * 1.047)))); under = HUE(.90, .80, .66); }
      else { float v_ = fract((L + back_ * 24.) / 8.); top = mix(HUE(.11, .13, .06), HUE(.27, .30, .13), mott); top = mix(top, HUE(.90, .74, .34), smoothstep(.15, .11, v_) * (.55 + .45 * mott)); top = mix(top, HUE(.05, .06, .03), smoothstep(.19, .15, v_) * smoothstep(.11, .15, v_)); under = mix(HUE(.93, .78, .42), HUE(.13, .12, .07), step(L, 46.) * smoothstep(.28, .36, abs(fract(L / 9.) - .5))); }
      vec2 q = vec2(L, p.y + .5 * mod(floor(L), 2.)), e = fract(q) - .5; float d = max(abs(e.x) * 1.05 + abs(e.y) * .75, abs(e.y)), plate = abs(fract(L * .6) - .5) * 2., clear = 1. - smoothstep(.22, .75, max(fwidth(L), fwidth(p.y))); d = mix(.3, d, clear);
      vec3 live = mix(top * mix(1.25, .34, smoothstep(.28, .52, d)) * (.82 + .36 * fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 437.)), under * (.72 + .28 * smoothstep(0., .25, plate)), bellied);
      float lift = mix((1. - smoothstep(.05, .52, d)) * .017, smoothstep(0., .25, plate) * .012, bellied);
      // Rope for what the magicians threw, wood for the staff.
      float s = sin((L * 2.1 + p.y * .9) * 3.1416), w_ = nz2(vec3(L * .12, p.y * 1.3, 2.)); bool staff = kind == 5;
      was *= staff ? .6 + w_ * .7 : .72 + s * .2 + nz(vec3(p.xy, 1.) * 3.) * .25;
      // Where it is changing, the edge burns with light for a moment.
      float edge = turn * (1. - turn) * 4. * step(.01, vAlive) * step(vAlive, .99);
      c = mix(was, live, turn) + vec3(1.5, .95, .35) * edge * (staff ? .9 : .12); h = mix(staff ? w_ * .006 : s * .012, lift, turn); rough = mix(.85, mix(.5, kind == 3 ? .22 : .3, clear), turn); }
    else if (k == 15) {                               // the scales of a head, small behind and broad over the brow
      float broad = smoothstep(.1, .5, p.y) * smoothstep(.2, 1., p.z); vec2 q = vec2(p.z * mix(6.5, 2.1, broad), atan(p.x, p.y + .35) * mix(7.5, 2.4, broad)); q.y += .5 * mod(floor(q.x), 2.);
      vec2 e = fract(q) - .5; float clear = 1. - smoothstep(.1, .45, max(fwidth(p.z), fwidth(p.x)) * mix(6.5, 2.1, broad)), d = mix(.3, max(abs(e.x), abs(e.y)), clear); h = (1. - smoothstep(.3, .5, d)) * .01; c *= mix(1.1, .5, smoothstep(.36, .5, d)) * (.86 + .28 * fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 437.)); rough = mix(.5, .3, clear); }
    else if (k == 16) { rough = mix(.35, .06, near); c *= .9 + big * .2; }   // wet: eyes, mouths, teeth
    else if (k == 12) { float s = sin((p.x * 2.1 + p.y * .9) * 3.1416); h = s * .012; c *= .72 + s * .2 + nz(p * 9.) * .2; rough = .9; }   // twisted rope
    else { h = fine * .006; c *= .9 + big * .2; rough = .8; }
  }`

/** Two-bone legs, solved in the shader: the foot goes where the step needs it and the knee follows. */
export const legs = (hip: number, upper: number, stride: number, lift: number, side: number, only = 'true') => /* glsl */`{
    float DROP = uKneel * ${hip.toFixed(4)}, HIP = ${hip.toFixed(4)}, UP = ${upper.toFixed(4)}, LOW = HIP - UP; float fore = step(0., position.x), left = step(0., position.z);
    float ph = fract(uStep * ${(.31 / stride).toFixed(4)} + left * .5 + fore * ${side.toFixed(3)}), swing = smoothstep(0., 1., clamp((ph - .62) / .38, 0., 1.));
    vec2 foot = vec2(mix(1., -1., ph < .62 ? ph / .62 : 1. - swing) * ${stride.toFixed(4)}, sin(clamp((ph - .62) / .38, 0., 1.) * 3.14159) * ${lift.toFixed(4)});
    vec2 way = foot - vec2(0., HIP - DROP); float d = min(length(way), HIP * .9995); way = normalize(way);
    float a = (UP * UP - LOW * LOW + d * d) / (2. * d), out_ = sqrt(max(UP * UP - a * a, 0.)) * mix(-1., 1., fore);
    vec2 knee = way * a + vec2(-way.y, way.x) * out_, toe = way * d;
    float y = position.y * 100., down = HIP - y;
    if (down > 0. && (${only})) { vec2 on = down < UP ? knee * down / UP : mix(knee, toe, (down - UP) / LOW); transformed.x += on.x * .01; transformed.y += (on.y + down - DROP) * .01; } else transformed.y -= DROP * .01;
    float nod = sin(uStep * ${(.31 / stride * 12.566).toFixed(3)}) * ${(lift * .1).toFixed(4)}; if (down < 0.) transformed.y += nod * .01;
  }`

/** An elephant: legs, a trunk that curls from its root to its tip, ears, tail, and men who sway with its step. The parts are named in models.py. */
export const ELEPHANT = /* glsl */`float part = floor(sway * 4. + .5), beat = uStep * 2.7;
  ${legs(1.75, .88, .7, .3, .25, 'part == 1.')}
  if (part == 4.) {
    float s = clamp((2.5 - position.y * 100.) / 2.3, 0., 1.), off = position.x * 100. - 2.66, up_ = uTrunk, th = 0.; vec2 at = vec2(2.66, 2.5);
    #define BEND(k) mix(.34 + .1 * sin(uTime * .9) + (.3 * sin(beat * .5) - .1) * k - 1.25 * k * k + 2.9 * smoothstep(.62, 1., k) * (.75 + .25 * sin(uTime * 1.3 + 1.)), 1.15 + 1.9 * smoothstep(.1, .75, k) + .25 * sin(uTime * 5. + k * 4.) * k - 1.3 * smoothstep(.72, 1., k), up_)
    for (int i = 0; i < 10; i++) { float k = (float(i) + .5) * .1 * s; th = BEND(k); at += vec2(sin(th), -cos(th)) * .23 * s; }
    th = BEND(s);
    transformed.x = (at.x + off * cos(th)) * .01; transformed.y = (at.y + off * sin(th) - uKneel * 1.75) * .01; transformed.z += sin(beat * .5 + 1. - s * 1.6) * s * s * .0042 * (1. - up_ * .6);
    vec3 tn = vec3(normal.x * cos(th) - normal.y * sin(th), normal.x * sin(th) + normal.y * cos(th), normal.z); vNormal = normalize(normalMatrix * tn);
  } else if (part == 2.) {
    // Ears fan slowly, and stand out when it is angry.
    float e = clamp((abs(position.z * 100.) - .56) * 1.1, 0., 1.3), flap = .18 + .3 * sin(uTime * 1.7 + .4) * sin(uTime * .6) + up_ear; transformed.x += e * (flap * .0075); transformed.z -= sign(position.z) * e * e * max(-flap, 0.) * .004;
  } else if (part == 3.) { float h = max(position.y * 100. - 3.1, 0.); transformed.z += sin(beat) * .0005 * h; transformed.x += sin(beat * 2. + 1.) * .0004 * h; transformed = mix(transformed, vec3(0., .022, 0.), uGone); }
  if (position.x < -.0188) { float t = clamp((2.5 - position.y * 100.) * .8, 0., 1.3); transformed.z += sin(uTime * 1.9 + uStep) * .0022 * t * t; }`.replace('up_ear', 'uTrunk * .5')

/** A man on the march: the legs swing from the hip, and the whole line keeps step. */
export const MARCH = /* glsl */`float part = floor(sway * 4. + .5); float gait = uStep * 4.1 + instanceMatrix[3].z * .18 + instanceMatrix[3].x * .11, leg = step(0., position.z) * 3.14159;
  if (part == 1.) { float h = .95 - position.y * 100., a = sin(gait + leg) * .5; transformed.x += sin(a) * h * .01; transformed.y += (1. - cos(a)) * h * .01 + max(0., cos(gait + leg)) * .0009 * h; } else transformed.y += abs(cos(gait)) * .0005;`

export interface Make { /** Its grain follows its own length, given as an attribute. */ spot?: boolean; move?: string; late?: string; flat?: boolean; water?: boolean; /** Water that runs down: falls, and stairs of water. */ fall?: boolean; thin?: boolean }
/** Turn a three.js standard material into one of ours. */
export function dressShader(uniforms: Uniforms, o: Make) {
  return (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms as unknown as Record<string, IUniform>)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float stuff; ${o.spot ? 'attribute vec3 spot;' : ''} uniform float uStep, uTrunk, uKneel, uGone;\n${HEAD}\n${WAVE_GLSL}`)
      .replace('#include <color_vertex>', `#include <color_vertex>\nfloat sway = vColor.a; vSway = sway; vColor = vec4(pow(vColor.rgb, vec3(2.2)), 1.0); vStuff = stuff; vAlive = ${o.spot ? 'uStep' : '0.'};`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 w = (modelMatrix * vec4(position, 1.0)).xyz; vSpot = ${o.spot ? 'spot' : 'position * 100.'};\n${o.move ?? ''}
        // The place rises out of the ground, from the middle outwards.
        float g = clamp((uBuild - ${o.late ?? '0.'}) / (1. - ${o.late ?? '0.'}) * 2.3 - length(w.xz) / 62., 0., 1.) - 1.;
        transformed.y += w.y * (g * g * (2.1 * g + 1.1)) * .01;`)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvec4 placed = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nplaced = instanceMatrix * placed;\n#endif\nvPlace = (modelMatrix * placed).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}\n${AIR_GLSL}\n${STUFF_GLSL}\n${o.water ? `uniform sampler2D uMirror; uniform mat4 uMirrorAt; uniform float uMirrorOn, uClear, uFlash;\n${WAVE_GLSL}\n${POOL_GLSL}` : ''}`)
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
          if (uClear > .01) { tilt *= .34; tilt += ringsOf(q) * calm * smoothstep(40., 14., away); }
          float upright = step(.5, abs(normalize(cross(dFdx(vPlace), dFdy(vPlace))).y));
          vec3 wn = normalize(vec3(-tilt.x, 1., -tilt.y));
          if (upright > .5) normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); else wn = inverseTransformDirection(normal, viewMatrix);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .14;')
        .replace('#include <opaque_fragment>', `
          vec3 eye = normalize(cameraPosition - vPlace); float ndv = max(dot(wn, eye), .02), fres = .025 + .975 * pow(1. - ndv, 5.);
          vec3 back = reflect(-eye, wn); back.y = abs(back.y); float wild = smoothstep(.1, .7, uSwell); vec3 seen = skyAt(normalize(back + vec3(0., .5 * wild, 0.))) * (1. - .34 * wild); fres = mix(fres, .05 + .75 * pow(1. - ndv, 3.), wild);
          if (uMirrorOn > .01) { vec4 m = uMirrorAt * vec4(vPlace, 1.); vec2 uv = m.xy / m.w + tilt * mix(vec2(.07, .11), vec2(.045, .09), wild); vec4 img = texture2D(uMirror, clamp(uv, .002, .998)); seen = mix(seen, img.rgb, uMirrorOn * (1. - .3 * wild)); }
          seen += vec3(.55, .65, .85) * uFlash * (.35 + .65 * pow(max(1. - ndv, 0.), 2.)); fres = mix(fres, .05 + .95 * pow(1. - ndv, 3.2), uClear);
          vec3 body = reflectedLight.directDiffuse * .55 + reflectedLight.indirectDiffuse;
          // Light comes through the tops of the waves.
          body += diffuseColor.rgb * uSunTint * (.25 + max(sw.x, 0.) * .5) * pow(max(dot(-eye, uSunAt) * .5 + .5, 0.), 3.);
          body += wild * uMid * vec3(.05, .13, .17) * (.8 + .9 * smoothstep(-.5, 2., sw.x / max(uSwell, .2)));
          float lace = abs(nz2(vec3(q * 2.9 + tilt * 1.5, uTime * .35)) - .5) * 2., crest = sw.x / max(uSwell, .2);
          // Foam lies in thin torn threads, thicker where a crest breaks.
          float ridge = smoothstep(.9, 2.2, crest + (nz2(vec3(q * .4, uTime * .2)) - .5) * 2.4), fine2 = abs(nz(vec3(q * 5.2 - tilt, uTime * .5)) - .5) * 2.;
          float foam = ridge * max(smoothstep(.1, .0, lace) * .5, smoothstep(.16, .0, fine2) * .4 * ridge) * (1. - smoothstep(30., 80., distance(cameraPosition, vPlace))) * wild;
          foam = max(foam, smoothstep(.45, .75, min(diffuseColor.r, diffuseColor.b) * 1.5) * nz2(vec3(q * 3. + sin(uTime * .6), uTime * .4)));
          if (uClear > .01) {
            // Look down through the surface, bent as water bends it, to the floor below.
            vec3 into = refract(-eye, wn, .752); float deep_ = 1.35 / max(-into.y, .25); vec2 b = vPlace.xz + into.xz * deep_; float court = smoothstep(8.6, 7.9, abs(vPlace.x)) * smoothstep(-10., -8.6, vPlace.z) * smoothstep(15., 12.5, vPlace.z) * uClear;
            if (court > .01) body = mix(body, poolFloor(b) * exp(-deep_ * vec3(.42, .11, .09)) * (uMid * .9 + uSunTint * .5 + .12) + vec3(.0, .035, .045), court); foam *= 1. - court;
          }
          outgoingLight = mix(body, seen, fres * (1. - foam * .8)) + reflectedLight.directSpecular * .7;
          outgoingLight = mix(outgoingLight, mix(uLow, uMid, .5) * .75 + uSunTint * max(dot(wn, uSunAt), 0.) * .6, foam * .85);
          ${o.fall ? `{ vec3 gn = normalize(cross(dFdx(vPlace), dFdy(vPlace))); float lies = smoothstep(.5, .8, abs(gn.y)), u = dot(vPlace.xz, normalize(vec2(-gn.z, gn.x) + 1e-4)); if (lies > .5) u = vPlace.x;
            u += (nz(vec3(vPlace.y * .9 + uTime, u * .6, 3.)) - .5) * .3; float run = lies > .5 ? vPlace.z * 1.1 - uTime * 2.1 : vPlace.y * .8 + uTime * 3.4, thread = nz(vec3(u * 5., run, 1.)) * .4 + nz(vec3(u * 13., run * 1.6, 5.)) * .34 + nz(vec3(u * 31., run * 2.6, 9.)) * .26, white = smoothstep(.40, .74, thread);
            vec3 light = mix(uLow, uMid, .55) * .95 + uSunTint * .45 + .06, clear = mix(vec3(.05, .30, .34), vec3(.16, .52, .54), thread) * (uMid * .8 + .35);
            outgoingLight = mix(mix(clear, seen, mix(.22, .5, lies)), light, white * mix(.86, .42, lies)); outgoingLight += uSunTint * pow(max(dot(back, uSunAt), 0.), 60.) * .8; }` : ''}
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
        // Gold stays warm under a blue sky, as it does to the eye.
        vec3 around = skyAt(reflect(-eye, wn)); around = mix(around, vec3(dot(around, vec3(.35, .45, .2))) * vec3(1.08, 1., .9), metalIs * .8);
        outgoingLight += around * fres * (1. - roughIs * .55) * mix(.5, 1.25, metalIs);
        // Leaves, cloth and ears let some of the sun through.
        float through = pow(max(dot(-eye, uSunAt), 0.), 3.) * .8 + max(-dot(wn, uSunAt), 0.) * .5;
        outgoingLight += diffuseColor.rgb * vec3(1.1, 1., .7) * uSunTint * through * thinIs * .9;
        if (int(vStuff + .5) == 14) outgoingLight = diffuseColor.rgb * 2.4;     // a lit window on something that moves
        #include <opaque_fragment>`)
  }
}
