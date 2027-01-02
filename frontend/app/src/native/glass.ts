/**
 * Liquid glass. Real glass bends what is behind it near its edge, and a plain blur
 * does not. This draws a map of how far each point of the glass bends the light, and
 * the browser moves the page behind it by that much. Where a phone cannot do that,
 * the blur in app.css is what is seen.
 */
const NS = 'http://www.w3.org/2000/svg'

/** Distance from a point to the edge of a rounded box, and which way the edge faces. */
function edge(x: number, y: number, w: number, h: number, r: number): [number, number, number] {
  const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r)
  const ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy)
  const inside = r - out - Math.min(Math.max(qx, qy), 0)
  const nx = out > 0 ? ox / out : qx > qy ? 1 : 0, ny = out > 0 ? oy / out : qx > qy ? 0 : 1
  return [inside, nx * Math.sign(x - w / 2), ny * Math.sign(y - h / 2)]
}

function map(w: number, h: number, r: number, rim: number): string {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')!, d = ctx.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [inside, nx, ny] = edge(x + .5, y + .5, w, h, r), i = (y * w + x) * 4
      // The rim is a quarter of a circle, so the bend grows quickly at the very edge.
      const t = Math.max(0, Math.min(1, 1 - inside / rim)), bend = 1 - Math.sqrt(1 - t * t)
      d.data[i] = 128 - nx * bend * 127; d.data[i + 1] = 128 - ny * bend * 127; d.data[i + 2] = 128; d.data[i + 3] = 255
    }
  }
  ctx.putImageData(d, 0, 0)
  return c.toDataURL()
}

const canBend = () => {
  const n = navigator as { deviceMemory?: number; userAgentData?: unknown }
  return CSS.supports('backdrop-filter', 'url(#a)') && /Chrome\/(\d+)/.test(navigator.userAgent) && (n.deviceMemory ?? 4) > 2
}

const KEEP = 'namets.glass'
/** Bending light is work. A phone that cannot do it at full speed gets the plain blur from then on. */
function watchSpeed(giveUp: () => void): () => void {
  const gaps: number[] = []
  let last = 0, raf = 0
  const step = (t: number) => {
    if (last && t - last < 200) gaps.push(t - last)
    last = t; raf = 0
    if (gaps.length < 90) return
    window.removeEventListener('scroll', scroll)
    if (gaps.sort((a, b) => a - b)[60] > 26) { try { localStorage.setItem(KEEP, 'plain') } catch { /* private */ } giveUp() }
  }
  const scroll = () => { if (!raf) raf = requestAnimationFrame(step) }
  window.addEventListener('scroll', scroll, { passive: true })
  return () => { window.removeEventListener('scroll', scroll); cancelAnimationFrame(raf) }
}

let made = 0
/** Turns an element into glass and keeps it so when its size changes. Returns a way to stop. */
export function glass(el: HTMLElement, { rim = 18, bend = 46, blur = 3 } = {}): () => void {
  let plain = false
  try { plain = localStorage.getItem(KEEP) === 'plain' } catch { /* private */ }
  if (plain || !canBend()) return () => {}
  const id = `app-glass-${++made}`, svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'absolute'
  document.body.appendChild(svg)
  let was = ''
  const draw = () => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight)
    if (!w || !h || was === `${w}x${h}`) return
    was = `${w}x${h}`
    const r = Math.min(h / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0)
    const href = map(w, h, r, rim)
    // Red bends a little less than blue, as it does in glass.
    const part = (k: number, row: string, n: string) => `<feDisplacementMap in="SourceGraphic" in2="m" scale="${k}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${row}" result="${n}"/>`
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feImage href="${href}" x="0" y="0" width="${w}" height="${h}" result="m" preserveAspectRatio="none"/>
      ${part(bend, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0', 'r')}${part(bend * 1.08, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0', 'g')}${part(bend * 1.16, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0', 'b')}
      <feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/></filter>`
    el.style.setProperty('backdrop-filter', `blur(${blur}px) url(#${id}) saturate(1.5)`, 'important')
  }
  const see = new ResizeObserver(draw)
  see.observe(el); draw()
  el.classList.add('bends')
  const stop = () => { see.disconnect(); still(); svg.remove(); el.style.removeProperty('backdrop-filter'); el.classList.remove('bends') }
  const still = watchSpeed(() => stop())
  return stop
}
