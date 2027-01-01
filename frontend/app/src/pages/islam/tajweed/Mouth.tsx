import { useEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import { prefersReducedMotion } from '../../../lib/config'

/**
 * A side view of the mouth and throat. The tongue and lips move to the place
 * where a letter is made. Drawn as a plain cross-section, like the diagrams in
 * tajweed books: no face.
 */
type P = [number, number]
// the tongue: root, back, back of the top, middle, front, tip
const REST: P[] = [[296, 284], [284, 222], [250, 184], [198, 172], [146, 178], [106, 190]]
const TONGUE: Record<string, P[]> = {
  open: [[296, 288], [284, 236], [248, 212], [196, 206], [146, 206], [110, 208]],
  'throat-deep': REST, 'throat-mid': [[306, 284], [300, 230], [256, 190], [200, 178], [148, 184], [110, 194]],
  'throat-near': [[300, 284], [298, 206], [264, 170], [204, 176], [150, 186], [112, 196]],
  'tongue-back': [[298, 282], [294, 200], [268, 142], [208, 172], [150, 190], [112, 198]],
  'tongue-back-2': [[296, 282], [284, 198], [240, 124], [194, 160], [148, 186], [112, 196]],
  'tongue-mid': [[294, 284], [276, 212], [234, 150], [188, 112], [146, 150], [112, 184]],
  'side-back': [[296, 282], [286, 200], [246, 144], [198, 128], [148, 134], [108, 158]],
  'side-front': [[294, 284], [280, 222], [244, 188], [196, 176], [146, 160], [108, 146]],
  'tip-gum': [[294, 284], [280, 222], [244, 186], [196, 172], [150, 160], [112, 143]],
  'tip-gum-top': [[294, 284], [280, 220], [244, 184], [198, 172], [152, 156], [120, 136]],
  'tip-root': [[294, 284], [280, 218], [242, 180], [194, 164], [144, 154], [100, 152]],
  'tip-close': [[294, 284], [280, 218], [242, 178], [194, 162], [144, 158], [100, 172]],
  'tip-edge': [[294, 284], [280, 220], [242, 184], [194, 174], [142, 176], [80, 184]],
}
const SPOT: Record<string, P> = {
  open: [170, 156], 'throat-deep': [318, 292], 'throat-mid': [318, 246], 'throat-near': [316, 200], 'tongue-back': [282, 148], 'tongue-back-2': [244, 118],
  'tongue-mid': [190, 104], 'side-back': [214, 136], 'side-front': [134, 128], 'tip-gum': [113, 138], 'tip-gum-top': [122, 130], 'tip-root': [100, 148],
  'tip-close': [93, 168], 'tip-edge': [82, 184], 'lip-teeth': [74, 184], lips: [54, 182], nose: [170, 66],
}
const LIP: Record<string, number> = { lips: -26, 'lip-teeth': -17, open: 10 }

function shape(n: number[]): string {
  const p: P[] = []
  for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]])
  let d = `M${p[0][0]} ${p[0][1]}`
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c
    d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`
  }
  const tip = p[p.length - 1]
  return `${d}C${tip[0] - 8} ${tip[1] + 10} ${tip[0] + 6} ${tip[1] + 20} ${tip[0] + 24} ${tip[1] + 22}C170 240 200 262 236 292Z`
}

/** Push numbered pins apart so none cover each other. */
function spread(zones: string[]): P[] {
  const at = zones.map((z) => [...SPOT[z]] as P)
  for (let k = 0; k < 60; k++) for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) {
    const dx = at[i][0] - at[j][0] || .1, dy = at[i][1] - at[j][1] || .1, d = Math.hypot(dx, dy)
    if (d < 42) { const s = (42 - d) / 2 / d; at[i][0] += dx * s; at[i][1] += dy * s; at[j][0] -= dx * s; at[j][1] -= dy * s }
  }
  return at.map(([x, y]) => [Math.max(20, Math.min(372, x)), Math.max(20, Math.min(312, y))])
}

export default function Mouth({ zone, pins, chosen, answer, onPick, label }: {
  zone?: string; pins?: string[]; chosen?: number | null; answer?: number | null; onPick?: (i: number) => void; label?: string
}) {
  const tongue = useRef<SVGPathElement>(null), lip = useRef<SVGGElement>(null), air = useRef<SVGPathElement>(null), glow = useRef<SVGCircleElement>(null)
  const now = useRef<number[]>(REST.flat())
  const show = zone ?? (answer != null && pins ? pins[answer] : undefined)
  const places = useMemo(() => pins ? spread(pins) : [], [pins])

  useEffect(() => {
    const to = (show && TONGUE[show] || REST).flat(), calm = prefersReducedMotion()
    const o: Record<string, number> = {}, end: Record<string, number> = {}
    now.current.forEach((v, i) => { o[i] = v; end[i] = to[i] })
    const paint = () => { now.current = to.map((_, i) => o[i]); tongue.current?.setAttribute('d', shape(now.current)) }
    const tl = gsap.timeline()
    tl.to(o, { ...end, duration: calm ? 0 : .9, ease: 'power3.inOut', onUpdate: paint, onComplete: paint }, calm ? 0 : .25)
    tl.to(lip.current, { y: show ? LIP[show] || 0 : 0, duration: calm ? 0 : .7, ease: 'power3.inOut' }, calm ? 0 : .25)
    if (show && glow.current) {
      const [x, y] = SPOT[show]
      gsap.set(glow.current, { attr: { cx: x, cy: y }, opacity: 0 })
      tl.fromTo(glow.current, { attr: { r: 4 }, opacity: 0 }, { attr: { r: show === 'open' ? 40 : 17 }, opacity: 1, duration: calm ? 0 : .5, ease: 'back.out(2)' })
      if (!calm) tl.to(glow.current, { attr: { r: show === 'open' ? 46 : 21 }, opacity: .65, duration: .8, yoyo: true, repeat: -1, ease: 'sine.inOut' })
    }
    const flow = air.current && !calm ? gsap.fromTo(air.current, { strokeDashoffset: 0 }, { strokeDashoffset: -36, duration: 1.1, repeat: -1, ease: 'none' }) : null
    return () => { tl.kill(); flow?.kill() }
  }, [show])

  return (
    <svg className="tj-mouth" viewBox="0 0 400 330" role={pins ? 'group' : 'img'} aria-label={label || 'Side view of the mouth and throat'}>
      <path className="tj-m-flesh" d="M36 150C30 118 44 96 62 86C78 44 150 20 232 30C316 40 352 96 352 168L352 330L278 330C268 310 244 300 200 296C140 290 96 272 82 244C64 246 44 238 46 214L44 190L60 184L46 176Z" />
      <path className="tj-m-space" d="M66 112C110 74 210 62 276 92C318 112 336 150 336 200L336 330L304 330L300 230C300 190 290 150 268 128C240 102 190 98 150 112C122 122 100 136 92 150L70 168L70 204L92 206L104 224C150 262 210 276 250 290L304 330L304 200C306 160 296 122 262 104C210 84 120 90 74 124Z" fillRule="evenodd" />
      <path className="tj-m-space" d="M74 166L96 148C120 124 160 106 206 106C250 106 282 132 292 172L304 200L304 330L268 330C262 300 200 290 150 262C118 246 100 230 92 208L70 202Z" />
      <path className="tj-m-wall" d="M66 110C110 74 210 62 276 92C318 112 336 150 336 200L336 330" />
      <path className="tj-m-wall" d="M92 150C112 126 158 106 206 106C250 106 280 130 292 164C296 178 290 184 286 176" />
      <path className="tj-m-air" ref={air} d={show === 'nose' ? 'M320 330L320 200C318 140 280 92 210 82C150 74 104 88 70 112' : 'M320 330L320 210C312 160 270 150 210 146C150 142 110 164 40 184'} />
      <path className="tj-m-tongue" ref={tongue} d={shape(REST.flat())} />
      <path className="tj-m-tooth" d="M82 148L96 146L94 172C93 180 86 180 85 172Z" />
      <path className="tj-m-lip" d="M46 150C52 140 74 142 78 152C80 166 70 178 58 176C46 174 42 160 46 150Z" />
      <g ref={lip}>
        <path className="tj-m-tooth" d="M86 214L97 216L95 196C94 190 89 190 88 196Z" />
        <path className="tj-m-lip" d="M46 222C52 234 76 234 80 222C82 208 72 198 60 198C46 200 42 212 46 222Z" />
      </g>
      {show && <circle ref={glow} className="tj-m-glow" r="17" />}
      {pins?.map((z, i) => {
        const [x, y] = places[i], [sx, sy] = SPOT[z]
        const state = answer == null ? (chosen === i ? ' is-on' : '') : i === answer ? ' is-right' : chosen === i ? ' is-wrong' : ' is-dim'
        return (
          <g key={z} className={`tj-pin${state}`} onClick={() => answer == null && onPick?.(i)}>
            <line x1={x} y1={y} x2={sx} y2={sy} /><circle cx={sx} cy={sy} r="3.5" className="tj-pin-dot" />
            <circle cx={x} cy={y} r="15" /><text x={x} y={y + 5}>{i + 1}</text>
          </g>
        )
      })}
    </svg>
  )
}
