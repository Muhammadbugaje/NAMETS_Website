/**
 * What the place throws at the camera: water that hits the glass and runs down
 * it, dust that settles on it, air that trembles over a fire.
 *
 * Drawn in the last pass of film.ts, so it costs nothing where nothing happens.
 */
export interface Levels { wet: number; dust: number; heat: number; deep: number }
interface Habit extends Partial<Levels> { /** A splash about every so many seconds, this strong. */ every?: number; power?: number }

/** What is in the air of each place, all the time it is open. */
const HABITS: Record<string, Habit> = {
  'nuh-flood': { wet: .36, every: 7.5, power: 1 }, 'yunus-ship': { wet: .32, every: 9, power: .9 }, 'ilyas-rain': { wet: .36 }, 'musa-sea': { wet: .22, every: 13, power: .6 }, 'yunus-depths': { deep: 1 },
  'adam-garden': { every: 17, power: .45 }, 'ismail-zamzam': { every: 15, power: .55 }, 'ayyub-spring': { every: 15, power: .5 }, 'musa-nile': { every: 13, power: .6 }, 'musa-madyan': { every: 19, power: .4 },
  'musa-springs': { every: 13, power: .6 }, 'sulayman-wind': { every: 18, power: .4 }, 'sulayman-palace': { every: 15, power: .5 }, 'yunus-gourd': { every: 14, power: .55 }, 'yahya-river': { every: 15, power: .5 },
  'isa-palm': { every: 17, power: .45 }, 'isa-table': { every: 15, power: .5 },
  'hud-iram': { dust: .85 }, 'muhammad-elephants': { dust: .22 }, 'lut-town': { dust: .2, heat: .2 }, 'lut-plain': { dust: .22 }, 'salih-hijr': { dust: .2 }, 'nuh-yard': { dust: .2 }, 'ibrahim-house': { dust: .18 },
  'yusuf-well': { dust: .2 }, 'muhammad-badr': { dust: .25 }, 'musa-court': { dust: .1 }, 'muhammad-arafat': { dust: .15 }, 'harun-camp': { dust: .12 },
  'ibrahim-fire': { heat: .9 }, 'musa-tur': { heat: .4 }, 'dawud-forge': { heat: .55 },
}

export function makeLens(onSplash: (power: number) => void) {
  const now: Levels = { wet: 0, dust: 0, heat: 0, deep: 0 }, held: Levels = { ...now }, KEYS = ['wet', 'dust', 'heat', 'deep'] as const
  let habit: Habit = {}, next = 6
  const uniforms = { wet: { value: 0 }, dust: { value: 0 }, heat: { value: 0 }, deep: { value: 0 }, hit: { value: 9 }, force: { value: 0 }, from: { value: 0 } }
  function splash(power: number) { uniforms.hit.value = 0; uniforms.force.value = power; uniforms.from.value = Math.random() * 1.4 - .2; held.wet = Math.max(held.wet, Math.min(1, power * 1.15)); onSplash(power) }
  return {
    uniforms, splash,
    enter(id: string) { habit = HABITS[id] ?? {}; next = 5; uniforms.hit.value = 9; for (const k of KEYS) { held[k] = 0; now[k] = 0; uniforms[k].value = 0 } },
    /** Something happened close by: this much of it lands on the glass, and clears by itself. */
    touch(l: Partial<Levels>) { for (const k of KEYS) held[k] = Math.max(held[k], l[k] ?? 0) },
    step(dt: number, weather: number, burn: number) {
      uniforms.hit.value += dt
      if (habit.every && weather > .5 && (next -= dt) < 0) { next = habit.every * (.75 + Math.random() * .5); splash((habit.power ?? .5) * (.8 + Math.random() * .3)) }
      for (const k of KEYS) {
        held[k] = Math.max(0, held[k] - dt * (k === 'wet' ? .13 : .2))
        const want = Math.max(held[k], (habit[k] ?? 0) * (k === 'deep' ? 1 : weather) * (k === 'heat' ? burn : 1))
        now[k] += (want - now[k]) * (1 - Math.exp(-dt * (want > now[k] ? 5 : 1.1))); uniforms[k].value = now[k] < .004 ? 0 : now[k]
      }
    },
  }
}
export type Lens = ReturnType<typeof makeLens>

/** `bendBy` moves where the picture is read from; `settle` lays what is on the glass over it. */
export const LENS_GLSL = /* glsl */`
  uniform float wet, dust, heat, deep, hit, force, from; uniform mediump sampler3D noise;
  float sheen = 0., film_ = 0.;
  float nz(vec2 p, float z){ vec3 q = vec3(p, z) - .5, f = fract(q); return texture(noise, (floor(q) + f * f * (3. - 2. * f) + .5) * .03125).r; }
  vec3 rnd(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
  // One drop: how far it bends the picture, and the glint on its shoulder.
  void bead(vec2 d, float on, inout vec2 o){ float l = dot(d, d); if (l > 1. || on <= 0.) return; float m = smoothstep(1., .7, l) * on; o += -d * (.35 + .65 * l) * m; sheen += m * (smoothstep(.34, .0, length(d - vec2(-.34, .42))) * .9 - smoothstep(.55, 1., l) * .09 + smoothstep(.5, .1, length(d - vec2(.25, -.5))) * .14); }
  vec2 bendBy(vec2 v, float wide, float t){
    vec2 p = vec2(v.x * wide, v.y), o = vec2(0.);
    if (heat > .01) { float h = heat * smoothstep(1., .1, v.y); o += (vec2(nz(vec2(p.x * 22., p.y * 9. - t * 7.), t * 2.), nz(vec2(p.x * 20. + 9., p.y * 10. - t * 8.), t * 2. + 4.)) - .5) * .016 * h; }
    if (deep > .01) o += vec2(sin(p.y * 9. + t * 1.1) + sin(p.y * 21. - t * 1.7) * .4, cos(p.x * 8. + t * .9)) * .0034 * deep;
    if (wet > .01) {
      vec2 w = vec2(0.);
      // Small drops that sit where they fell, and dry one by one.
      for (int k = 0; k < 2; k++) {
        float size = k == 0 ? 9. : 19.; vec2 g = p * size + float(k) * 7.3, c = floor(g); vec3 r = rnd(c + float(k) * 31.); float age = fract(t * .09 + r.z * 9.), big = (k == 0 ? .34 : .4) * (.16 + .84 * r.y * r.y) * smoothstep(0., .04, age) * (1. - age * .45);
        bead((fract(g) - .5 - (r.xy - .5) * .5) / vec2(big, big * (1. + r.z * .4)), smoothstep(0., .08, wet * (k == 0 ? .5 : .72) - fract(r.x * 7. + floor(t * .09 + r.z * 9.) * .37)), w);
      }
      // Heavy ones that stop, gather, and run, leaving a wet line of smaller ones behind them.
      for (int k = 0; k < 2; k++) {
        float cols = k == 0 ? 7. : 12., x = p.x * cols, c = floor(x); vec3 r = rnd(vec2(c, float(k) * 17. + 3.)); float life = t * (.10 + r.x * .13) + r.y * 5., n = floor(life), a = fract(life); vec3 r2 = rnd(vec2(c + n * 13., float(k)));
        float y = 1.12 - 1.35 * (a * a * .55 + .45 * (a + .055 * sin(a * 25. + r2.x * 6.))), on = smoothstep(0., .1, wet * 1.15 - r2.z), sx = (r2.y - .5) * .5 + sin(v.y * 17. + r2.x * 20.) * .09 * sin(v.y * 7.);
        vec2 d = vec2(fract(x) - .5 - sx, (p.y - y) * cols); float big = .15 + .13 * r.z; bead(d / vec2(big, big * (d.y > 0. ? 1.7 : 1.05)), on, w);
        float above = step(0., d.y) * smoothstep(3.6, .2, d.y) * on; vec2 tail = vec2(d.x, fract(p.y * cols * 3.4) - .5); bead(vec2(d.x / .1, tail.y / .33), above * step(.3, rnd(vec2(floor(p.y * cols * 3.4), c)).x), w);
      }
      o += w * .055;
      // A wave has just struck the glass: a sheet of water slides off it in tongues.
      float s = hit / (1.1 + force * .9);
      if (s < 1. && force > .02) {
        float reach = 1.55 * min(1., hit * 7.) * (.45 + force * .6), spread = length(vec2(p.x - from * wide, v.y + .1) * vec2(.72, 1.)), edge = nz(vec2(p.x * 9., v.y * 7.), hit * 3.) * .5;
        float there = smoothstep(reach, reach - .25, spread + edge * .5), drain = smoothstep(0., .25, s * 1.35 - (1. - v.y) * .55 - nz(vec2(p.x * 13., 3.), 1.) * .5); film_ = there * (1. - drain) * (1. - smoothstep(.75, 1., s));
        vec2 f = vec2(nz(vec2(p.x * 15., v.y * 3.4 + hit * 5.), 2.), nz(vec2(p.x * 12. + 5., v.y * 4. + hit * 6.), 7.)) - .5; o += f * .14 * film_;
        sheen += film_ * (smoothstep(.60, .78, nz(vec2(p.x * 24., v.y * 5. + hit * 9.), hit * 2.)) * .5 + (1. - smoothstep(0., .3, hit)) * .55 * edge * 2.) * force;
      }
    }
    return o * vec2(1. / wide, 1.);
  }
  vec3 settle(vec3 c, vec2 v, float wide, float t){
    vec2 p = vec2(v.x * wide, v.y); float light = dot(c, vec3(.33));
    if (wet > .01) { c += sheen * (.16 + light * .75) * vec3(.9, .97, 1.); c = mix(c, c * vec3(.86, .97, 1.02), film_ * .6); }
    if (dust > .01) {
      float specks = 0.; for (int k = 0; k < 2; k++) { float size = k == 0 ? 7. : 15.; vec2 g = p * size + 3.7 * float(k); vec3 r = rnd(floor(g) + 11.); float big = .1 + .3 * r.z * r.z; specks += smoothstep(big, big * .55, length(fract(g) - .5 - (r.xy - .5) * .55)) * step(r.x, .25 + dust * .6) * (.25 + .5 * r.y); }
      float gust = smoothstep(.42, .8, nz(vec2(p.x * 3. - t * 1.9, v.y * 4. + t * .3), t * .5) * .62 + nz(vec2(p.x * 9. - t * 4.5, v.y * 11.), t) * .38), rim = smoothstep(.12, .62, length(v - .5));
      c = mix(c, vec3(.78, .58, .36) * (.25 + light * .9), clamp(specks * .2 + gust * (.18 + rim * .5) + rim * .18, 0., .8) * dust);
    }
    if (heat > .01) {
      float ash = 0., fire = 0.; for (int k = 0; k < 2; k++) { float size = k == 0 ? 5. : 9.; vec2 g = vec2(p.x + sin(t * .9 + v.y * 5. + float(k)) * .05, v.y - t * (.13 + .09 * float(k))) * size; vec3 r = rnd(floor(g) + 41. * float(k)); float big = .05 + .12 * r.z * r.z, m = smoothstep(big, big * .3, length((fract(g) - .5 - (r.xy - .5) * .6) * vec2(1., 1.4))) * step(r.x, .42 * heat + .05); fire += m * (.5 + .5 * sin(t * 9. + r.y * 40.)) * step(.35, r.y); ash += m * step(r.y, .35); }
      c = mix(c, vec3(.05), ash * .5 * heat) + vec3(2.6, .85, .18) * fire * .55 * heat; c += vec3(.5, .15, .03) * smoothstep(.35, .8, length(v - vec2(.5, .62))) * heat * (.5 + .12 * sin(t * 7.) * sin(t * 3.1));
    }
    if (deep > .01) c *= mix(vec3(1.), vec3(.62, .92, 1.02), smoothstep(.2, .75, length(v - .5)) * deep);
    return c; }`
