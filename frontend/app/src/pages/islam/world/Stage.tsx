import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { apiIslam } from '../../../lib/islam'
import { cardMoved } from '../../../components/TuckAway'
import { ambience, startAmbience } from '../ambience'
import Icon from '../Icon'
import { PROPHETS } from '../prophetsData'
import { assetUrl } from '../storyLoader'
import type { Light, Quality, World } from './engine'
import { PLACES, TREE, VERSION, type Place } from './places'
import { worldSupport } from './support'
import './stage.css'

export type WorldFeatures = Record<string, boolean | string | null>

const ORDER = [...PROPHETS].sort((a, b) => a.order - b.order)
/** The Level 5 lesson that goes with each prophet. */
const LESSONS: Record<string, string> = {
  adam: 'm02-the-first-human', idris: 'm03-idris', nuh: 'm04-nuh', hud: 'm05-hud', salih: 'm06-salih',
  ibrahim: 'm07-ibrahim-early-life', lut: 'm11-lut', ismail: 'm09-hajar-ismail-and-zamzam', ishaq: 'm12-ishaq-and-yaqub', yaqub: 'm12-ishaq-and-yaqub',
  yusuf: 'm13-yusuf-the-dream', ayyub: 'm15-ayyub', shuayb: 'm16-shuayb', musa: 'm19-musa-the-exodus', harun: 'm21-harun', 'dhul-kifl': 'm22-dhul-kifl',
  dawud: 'm23-dawud', sulayman: 'm24-sulayman', ilyas: 'm25-ilyas-and-alyasa', alyasa: 'm25-ilyas-and-alyasa', yunus: 'm26-yunus',
  zakariyya: 'm27-zakariyya-and-yahya', yahya: 'm27-zakariyya-and-yahya', isa: 'm29-isa', muhammad: 'm30-muhammad-overview',
}
const STEPS = ORDER.flatMap((p) => PLACES[p.slug].map((place, i) => ({ slug: p.slug, i, place })))

const KEY = 'namets:prophet-world-'
function recall(name: string): string | null { try { return localStorage.getItem(KEY + name) } catch { return null } }
function remember(name: string, value: string) { try { localStorage.setItem(KEY + name, value) } catch { /* private window */ } }
function recallDone(): string[] {
  try { const v = JSON.parse(recall('completed') || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] }
}

interface Credit { type: string; name: string; source?: string; license?: string; notes?: string }

export default function Stage({ onClose, initialSlug }: { onClose: () => void; initialSlug?: string | null }) {
  const [spot, setSpot] = useState<{ slug: string; i: number } | null>(initialSlug && PLACES[initialSlug] ? { slug: initialSlug, i: 0 } : null)
  const [flat, setFlat] = useState<boolean | null>(null)
  const [covered, setCovered] = useState(true)
  const [failed, setFailed] = useState(false)
  const [features, setFeatures] = useState<WorldFeatures>({})
  const [open, setOpen] = useState(false)
  const [folded, setFolded] = useState(false)
  const [light, setLight] = useState<Light>('own')
  const [weather, setWeather] = useState(true)
  const [quality, setQuality] = useState<Quality>(() => { const q = recall('quality'); return q === 'low' || q === 'high' ? q : 'medium' })
  const [turning, setTurning] = useState(() => recall('turning') !== '0')
  const [tip, setTip] = useState(() => !recall('tip'))
  useEffect(() => { if (!tip || covered) return; const t = setTimeout(() => { setTip(false); remember('tip', '1') }, 9000); return () => clearTimeout(t) }, [tip, covered])
  const [still, setStill] = useState(() => { const s = recall('reduced-motion'); return s === null ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : s === '1' })
  const [muted, setMuted] = useState(() => ambience.isMuted())
  const [done, setDone] = useState(recallDone)
  const [storied, setStoried] = useState(false)
  const [notice, setNotice] = useState('')
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)
  const [credits, setCredits] = useState<Credit[] | null>(null)

  const canvas = useRef<HTMLCanvasElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const rail = useRef<HTMLElement>(null)
  const world = useRef<World | null>(null)

  const prophet = spot ? ORDER.find((p) => p.slug === spot.slug)! : null
  const places = spot ? PLACES[spot.slug] : null
  const place: Place = spot && places ? places[spot.i] : TREE
  const step = spot ? STEPS.findIndex((s) => s.slug === spot.slug && s.i === spot.i) : -1
  const visit = useCallback((slug: string, i = 0) => { setNotice(''); setHover(null); setSpot({ slug, i }) }, [])
  const goStep = useCallback((n: number) => { const s = STEPS[(n + STEPS.length) % STEPS.length]; visit(s.slug, s.i) }, [visit])
  const honorific = prophet?.slug === 'muhammad' ? 'peace and blessings be upon him' : 'peace be upon him'

  /* start */
  useEffect(() => {
    let live = true
    worldSupport().then(async (s) => {
      if (!live) return
      setFeatures(s.features)
      if (s.features['islam.weather'] === false) setWeather(false)
      if (s.features['islam.audio'] === false) ambience.stop()
      const forced = s.features['islam.3d_quality_override']
      if (forced === 'low' || forced === 'medium' || forced === 'high') setQuality(forced)
      if (s.flat) { setFlat(true); return }
      try {
        const { createWorld } = await import('./engine')
        if (!live || !canvas.current) return
        world.current = createWorld(canvas.current, {
          names: ORDER.map((p) => ({ en: p.name_en, ar: p.name_ar })),
          onThunder: () => ambience.playThunder(0),
          onSound: (name, power) => ambience.playSound(name, power),
          onLantern: (i) => visit(ORDER[i].slug),
          onHover: (i, x, y) => setHover(i < 0 ? null : { i, x, y }),
          onLost: () => setFlat(true),
          onSlow: () => setStill(true),
        })
        // Lets a test or a poster jump to one moment of a story.
        Object.assign(canvas.current, { world: world.current })
        setFlat(false)
      } catch { if (live) setFlat(true) }
    })
    return () => { live = false; world.current?.dispose(); world.current = null; ambience.stop() }
  }, [visit])

  /* the settings reach the engine before the first place is drawn */
  useEffect(() => { world.current?.setQuality(quality); remember('quality', quality) }, [quality, flat])
  useEffect(() => { world.current?.setStill(still) }, [still, flat])
  useEffect(() => { world.current?.setTurning(turning); remember('turning', turning ? '1' : '0') }, [turning, flat])
  useEffect(() => { world.current?.setLight(light) }, [light, flat])
  useEffect(() => { world.current?.setWeather(weather) }, [weather, flat])
  useEffect(() => { world.current?.setLit(done.map((s) => ORDER.findIndex((p) => p.slug === s)).filter((i) => i >= 0)) }, [done, flat])

  /* the old place sinks into the dust and the new one rises out of it */
  useEffect(() => {
    if (flat === null) return
    if (features['islam.audio'] !== false) startAmbience(place.sound)
    if (flat) { setCovered(false); return }
    let live = true
    setFailed(false)
    // Leave a click on the tree a moment to fly toward it.
    const wait = new Promise((r) => setTimeout(r, still || covered ? 0 : 420))
    world.current?.warm(place)
    wait.then(() => (live ? world.current?.go(place) : undefined))
      .then(() => { if (live) { setCovered(false); setStoried(!!world.current?.storied()) } })
      .catch(() => { if (live) setFailed(true) })
    const next = STEPS[(step + 1) % STEPS.length].place
    const ahead = setTimeout(() => world.current?.warm(next), 1800)
    return () => { live = false; clearTimeout(ahead) }
    // Stillness changes how the next move looks; it is not a reason to move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flat, place, step, features])

  /* keep the subject clear of the panels */
  useLayoutEffect(() => {
    const measure = () => {
      const wide = window.innerWidth >= 900
      const p = panel.current?.getBoundingClientRect(), r = rail.current?.getBoundingClientRect()
      const gone = !!panel.current?.dataset.tucked
      world.current?.setInsets(wide && p && !gone ? p.right : 0, wide || gone ? (r?.height ?? 0) : window.innerHeight - (p?.top ?? window.innerHeight))
    }
    measure()
    const watch = new ResizeObserver(measure)
    if (panel.current) watch.observe(panel.current)
    if (root.current) watch.observe(root.current)
    window.addEventListener('namets:tuck', measure)
    return () => { watch.disconnect(); window.removeEventListener('namets:tuck', measure) }
  }, [flat, place, folded, covered])

  useEffect(() => {
    rail.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: still ? 'auto' : 'smooth' })
  }, [spot, still])

  /* it covers the page, so it holds the scroll, the keys and the focus */
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.classList.add('pw-open')
    root.current?.focus()
    return () => { document.body.style.overflow = overflow; document.body.classList.remove('pw-open'); before?.focus?.() }
  }, [])
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('select')) return
    if (e.key === 'Escape') { e.stopPropagation(); if (open) setOpen(false); else if (spot) setSpot(null); else onClose() }
    else if (e.key === 'ArrowRight') goStep(step + 1)
    else if (e.key === 'ArrowLeft') goStep(step < 0 ? STEPS.length - 1 : step - 1)
    else if (e.key === 'Tab') {
      const all = [...(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], select') ?? [])].filter((x) => x.offsetParent)
      const first = all[0], last = all[all.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { e.preventDefault(); last?.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
    }
  }
  const onCanvasKey = (e: React.KeyboardEvent) => {
    const by: Record<string, [number, number, number]> = { ArrowLeft: [-.12, 0, 0], ArrowRight: [.12, 0, 0], ArrowUp: [0, .08, 0], ArrowDown: [0, -.08, 0], '+': [0, 0, -.1], '=': [0, 0, -.1], '-': [0, 0, .1] }
    const t = by[e.key], walk = ({ w: [1, 0], s: [-1, 0], a: [0, -1], d: [0, 1] } as Record<string, [number, number]>)[e.key.toLowerCase()]
    if (walk) { e.preventDefault(); e.stopPropagation(); world.current?.walk(walk[0] * 1.2, walk[1] * 1.2); return }
    if (t) { e.preventDefault(); e.stopPropagation(); world.current?.turn(...t) }
  }

  async function explored() {
    if (!prophet) return
    const next = done.includes(prophet.slug) ? done : [...done, prophet.slug]
    setDone(next); remember('completed', JSON.stringify(next))
    try {
      const r = await apiIslam.markUnit('study-level-5', LESSONS[prophet.slug], 'completed')
      setNotice(r.saved ? 'Saved, and the matching Level 5 lesson is marked as read.' : 'Saved on this device.')
    } catch { setNotice('Saved on this device. Sign in to add it to your study record.') }
  }

  const seen = useMemo(() => new Set(done), [done])
  const audioOff = features['islam.audio'] === false
  const forced = typeof features['islam.3d_quality_override'] === 'string' && ['low', 'medium', 'high'].includes(features['islam.3d_quality_override'] as string)

  return createPortal(
    <div ref={root} className={`pw${folded ? ' is-folded' : ''}`} role="dialog" aria-modal="true" aria-label="The world of the prophets" tabIndex={-1} onKeyDown={onKey}>
      {flat
        ? <img className="pw-still" src={assetUrl(`world/posters/${place.id}.webp?v=${VERSION}`)} alt="" />
        : <canvas ref={canvas} className="pw-canvas" tabIndex={0} onKeyDown={onCanvasKey}
                  aria-label={`${place.title}, in 3D. Use the arrow keys to look around, W A S D to walk, plus and minus to move closer or away.`} />}
      <div className={`pw-cover${covered ? ' is-on' : ''}`} aria-hidden="true" />
      {covered && !failed && <p className="pw-wait" role="status">{place.id === 'tree' ? 'Growing the tree' : place.title}</p>}
      {failed && (
        <div className="pw-wait" role="alert">
          <p>This place did not load. Check your connection and try again.</p>
          <button type="button" className="pw-btn" onClick={() => { setFailed(false); setSpot((s) => (s ? { ...s } : null)); world.current?.go(place).then(() => setCovered(false)).catch(() => setFailed(true)) }}>Try again</button>
        </div>
      )}
      {hover && !spot && <span className="pw-name" style={{ left: hover.x, top: hover.y }}>{ORDER[hover.i].name_en}</span>}

      <header className="pw-top">
        {spot
          ? <button type="button" className="pw-btn is-glass" onClick={() => setSpot(null)}><Icon name="tree" size={17} /> The tree</button>
          : <span />}
        <div>
          <button type="button" className="pw-btn is-glass is-round" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="pw-settings" aria-label="Settings"><Icon name="sliders" size={18} /></button>
          <button type="button" className="pw-btn is-glass is-round" onClick={onClose} aria-label="Leave the 3D world"><Icon name="close" size={18} /></button>
        </div>
      </header>

      {open && (
        <section id="pw-settings" className="pw-settings" aria-label="Settings">
          <label>Light
            <select value={light} onChange={(e) => setLight(e.target.value as Light)} disabled={!!flat}>
              <option value="own">As in the story</option><option value="day">Day</option><option value="dusk">Dusk</option><option value="night">Night</option>
            </select>
          </label>
          <label>Detail
            <select value={quality} onChange={(e) => setQuality(e.target.value as Quality)} disabled={!!flat || forced}>
              <option value="low">Low, for older phones</option><option value="medium">Medium</option><option value="high">High</option>
            </select>
          </label>
          <Switch on={!muted && !audioOff} disabled={audioOff} onChange={(on) => { setMuted(!on); ambience.setMuted(!on); if (on) startAmbience(place.sound) }}>Sound</Switch>
          <Switch on={weather} disabled={features['islam.weather'] === false || !!flat} onChange={setWeather}>Wind and weather</Switch>
          <Switch on={turning} disabled={!!flat || still} onChange={setTurning}>Turn by itself</Switch>
          <Switch on={!still} disabled={!!flat} onChange={(on) => { setStill(!on); remember('reduced-motion', on ? '0' : '1') }}>Movement</Switch>
          {!flat && <button type="button" className="pw-btn" onClick={() => world.current?.recentre()}><Icon name="compass" size={16} /> Reset the view</button>}
          <details onToggle={(e) => { if (e.currentTarget.open && !credits) fetch(assetUrl('credits.json')).then((r) => r.json()).then(setCredits).catch(() => setCredits([])) }}>
            <summary>Credits</summary>
            <ul>{credits === null ? <li>Loading</li> : credits.length ? credits.map((c) => <li key={c.name}><b>{c.name}</b>{[c.source, c.license, c.notes].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</li>) : <li>The credits did not load.</li>}</ul>
          </details>
        </section>
      )}

      {!flat && !covered && <Stick onWalk={(f, s) => { world.current?.walk(f, s); if (tip) { setTip(false); remember('tip', '1') } }} />}
      {tip && !flat && !covered && (
        <p className="pw-tip" role="status">Drag to look all the way round. Pinch to come closer. Tap twice to go somewhere, or use the round control to walk.
          <button type="button" onClick={() => { setTip(false); remember('tip', '1') }}>Got it</button>
        </p>
      )}

      <section ref={panel} className="pw-panel" aria-live="polite">
        <button type="button" className="pw-fold" onClick={() => { setFolded((v) => !v); setTimeout(cardMoved, 20) }} aria-expanded={!folded} aria-label={folded ? 'Show the text' : 'Hide the text'}>
          <Icon name={folded ? 'chevron-up' : 'chevron-down'} size={18} />
        </button>
        {prophet && places ? (
          <>
            <p className="pw-who"><span lang="ar" dir="rtl">{prophet.name_ar}</span> {prophet.name_en}, {honorific}</p>
            <h2>{place.title}</h2>
            {!folded && <>
              <p>{place.note}</p>
              <p className="pw-ref">{place.ref}</p>
              <div className="pw-acts">
                <Link className="pw-btn is-main" to={`/islam/prophets/${prophet.slug}?chapter=${encodeURIComponent(place.chapter)}`}><Icon name="book-open" size={16} /> Read this chapter</Link>
                {storied && !flat && !still && <button type="button" className="pw-btn" onClick={() => world.current?.replay()}><Icon name="play" size={16} /> Watch again</button>}
                {seen.has(prophet.slug)
                  ? <span className="pw-done"><Icon name="check" size={16} /> Explored</span>
                  : spot!.i === places.length - 1 && <button type="button" className="pw-btn" onClick={explored}>Mark as explored</button>}
              </div>
              {notice && <p className="pw-notice" role="status">{notice}</p>}
            </>}
            <nav className="pw-pager" aria-label="Places">
              <button type="button" className="pw-btn is-round" onClick={() => goStep(step - 1)} aria-label="Previous place"><Icon name="arrow-left" size={17} /></button>
              <span>{places.length > 1 ? `Place ${spot!.i + 1} of ${places.length}` : `Prophet ${prophet.order} of 25`}</span>
              <button type="button" className="pw-btn is-round" onClick={() => goStep(step + 1)} aria-label="Next place"><Icon name="arrow-right" size={17} /></button>
            </nav>
          </>
        ) : (
          <>
            <h2>The tree of the prophets</h2>
            {!folded && <>
              <p>Each leaf carries the name of a prophet in the Qur’an, from Adam on the lowest bough to Muhammad ﷺ at the top. Around the tree lie the lands of their stories. Open a leaf and the land becomes that prophet’s world.</p>
              <p className="pw-ref">No person, prophet or angel is drawn. Where a prophet stood there is only a ray of light.</p>
              <div className="pw-acts">
                <button type="button" className="pw-btn is-main" onClick={() => { const n = ORDER.find((p) => !seen.has(p.slug)) ?? ORDER[0]; visit(n.slug) }}>
                  {done.length ? `Continue with ${(ORDER.find((p) => !seen.has(p.slug)) ?? ORDER[0]).name_en}` : 'Start with Adam'}
                </button>
                {done.length > 0 && <span className="pw-done">{done.length} of 25 explored</span>}
              </div>
            </>}
          </>
        )}
      </section>

      <nav ref={rail} className="pw-rail" aria-label="The twenty-five prophets">
        {ORDER.map((p) => (
          <button key={p.slug} type="button" aria-current={spot?.slug === p.slug} className={seen.has(p.slug) ? 'is-seen' : undefined}
                  onClick={() => visit(p.slug)} onPointerEnter={() => world.current?.warm(PLACES[p.slug][0])}>
            <i aria-hidden="true" />{p.name_en}
          </button>
        ))}
      </nav>
    </div>,
    document.body,
  )
}

function Switch({ on, disabled, onChange, children }: { on: boolean; disabled?: boolean; onChange: (on: boolean) => void; children: string }) {
  return (
    <button type="button" className="pw-switch" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}>
      {children}<i aria-hidden="true" />
    </button>
  )
}

/** A small thumb control: push it and walk that way, for as long as it is held. */
function Stick({ onWalk }: { onWalk: (forward: number, side: number) => void }) {
  const base = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const push = useRef(at), walk = useRef(onWalk)
  push.current = at
  walk.current = onWalk
  const held = !!at
  useEffect(() => {
    if (!held) return
    let raf = 0, last = performance.now()
    const go = (t: number) => {
      const dt = Math.min(.06, (t - last) / 1000), p = push.current
      last = t
      if (p) walk.current(-p.y * dt * 9, p.x * dt * 9)
      raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go)
    return () => cancelAnimationFrame(raf)
  }, [held])
  const read = (e: React.PointerEvent) => {
    const b = base.current!.getBoundingClientRect(), r = b.width / 2
    const x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r, d = Math.max(1, Math.hypot(x, y))
    setAt({ x: x / d, y: y / d })
  }
  return (
    <div ref={base} className={`pw-stick${held ? ' is-held' : ''}`} aria-hidden="true"
         onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); read(e) }} onPointerMove={(e) => { if (held) read(e) }}
         onPointerUp={() => setAt(null)} onPointerCancel={() => setAt(null)}>
      <i style={{ translate: at ? `${at.x * 26}px ${at.y * 26}px` : undefined }} />
    </div>
  )
}
