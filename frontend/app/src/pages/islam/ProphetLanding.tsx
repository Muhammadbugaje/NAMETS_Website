import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence, useScroll, useTransform, Spring } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Link, useLocation } from 'react-router-dom'
import { PROPHETS } from './prophetsData'
import { STORY_MANIFEST, storyMeta } from './storyManifest'
import { assetUrl, latestProgress, type ContinueEntry } from './storyLoader'
import Icon from './Icon'
import WorldStage from './WorldStage'
import { startAmbience } from './ambience'

gsap.registerPlugin(ScrollTrigger)

/* ============================================================ capability gate */
export interface CapCheck { ok: boolean; reason?: string; features?: Record<string,boolean|string|null> }

export async function check3DCapability(): Promise<CapCheck> {
  let features:Record<string,boolean|string|null>={}
  try {
    const response=await fetch('/api/v1/islam/prophet-world/settings',{credentials:'same-origin'})
    if(response.ok){features=await response.json();if(features['islam.3d']===false)return{ok:false,reason:'The 3D world is disabled in administration; use the 2D stories.',features}}
  } catch { /* local/static shells retain safe defaults; other checks still apply */ }
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) return { ok: false, reason: 'WebGL is not available in this browser.', features }
  } catch {
    return { ok: false, reason: 'WebGL is not available in this browser.', features }
  }
  if (typeof navigator !== 'undefined') {
    const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number; saveData?: boolean }
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory < 2) return { ok: false, reason: 'This device reports very little RAM.', features }
    if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency < 2) return { ok: false, reason: 'Too few CPU cores for the 3D world.', features }
    if (nav.saveData) return { ok: false, reason: 'Data saving is on; the 3D world may be heavy.', features }
  }
  if (typeof navigator !== 'undefined' && 'connection' in navigator) {
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection
    if (conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') {
      return { ok: false, reason: 'Network looks slow (2G). The 3D world needs a decent connection.', features }
    }
  }
  return { ok: true, features }
}

/* --------------------------------------------------------------- landing */
export function ProphetsIndex() {
  const [selected, setSelected] = useState<string | null>(null)
  const [cap, setCap] = useState<CapCheck | null>(null)
  const [continueEntry, setContinueEntry] = useState<ContinueEntry | null>(null)
  const [stageOpen, setStageOpen] = useState(false)
  const [stageSlug, setStageSlug] = useState<string | null>(null)
  const [stageError, setStageError] = useState<string | null>(null)
  const heroRef = useRef<HTMLDivElement>(null)

  const location = useLocation()

  useEffect(() => {
    let live = true
    check3DCapability().then((c) => { if (live) setCap(c) })
    return () => { live = false }
  }, [])

  useEffect(() => {
    setContinueEntry(latestProgress())
  }, [])

  const openStage = useCallback(async (slug?: string | null) => {
    const c = cap ?? await check3DCapability()
    setCap(c)
    if (!c.ok) {
      setStageError(c.reason || 'The 3D world is not available on this device.')
      return
    }
    setStageError(null)
    // The click is our audio gesture; administration can disable all sound.
    if (c.features?.['islam.audio'] !== false) startAmbience('garden')
    setStageSlug(slug ?? selected)
    setStageOpen(true)
  }, [cap, selected])

  const selectedMeta = useMemo(() => (selected ? storyMeta(selected) : undefined), [selected])

  /* GSAP: cinematic tree "grow" animation when the tree section enters view */
  useEffect(() => {
    const ctx = gsap.context(() => {
      const lines = document.querySelectorAll<SVGLineElement>('.pth-tree-branch')
      const nodes = document.querySelectorAll<SVGCircleElement>('.pth-tree-node-mark')
      gsap.set(lines, { strokeDasharray: 900, strokeDashoffset: 900, opacity: 0 })
      gsap.set(nodes, { scale: 0, opacity: 0 })

      const tl = gsap.timeline({ scrollTrigger: { trigger: '#tree', start: 'top 70%', end: 'bottom 30%', scrub: 1 } })
      tl.to(lines, { strokeDashoffset: 0, opacity: 1, stagger: 0.06, ease: 'power2.out' }, 0)
      tl.to(nodes, { scale: 1, opacity: 1, stagger: 0.08, ease: 'back.out(1.7)' }, 0.15)
    })
    return () => ctx.revert()
  }, [])

  /* hero title split-letter reveal (movie-style) */
  useEffect(() => {
    if (!heroRef.current) return
    const ctx = gsap.context(() => {
      if (!heroRef.current) return
      const title = heroRef.current.querySelector<HTMLElement>('.pth-hero-title')
      const ar = heroRef.current.querySelector<HTMLElement>('.pth-hero-ar')
      const sub = heroRef.current.querySelector<HTMLElement>('.pth-hero-sub')
      const actions = heroRef.current.querySelector<HTMLElement>('.pth-hero-actions')
      if (!title) return
      const chars = title.textContent?.split('') ?? []
      title.innerHTML = chars.map((c, i) => `<span style="display:inline-block">${c === ' ' ? '&nbsp;' : c}</span>`).join('')
      const spans = title.querySelectorAll('span')
      gsap.set(spans, { y: 40, opacity: 0 })
      gsap.to(spans, { y: 0, opacity: 1, stagger: 0.035, duration: 0.5, ease: 'power3.out' })
      gsap.fromTo(ar || sub || actions, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, delay: 0.5, ease: 'power3.out' })
    })
    return () => ctx.revert()
  }, [])

  const node = (slug: string | null) => {
    if (!slug) return null
    const p = PROPHETS.find((x) => x.slug === slug)
    const meta = storyMeta(slug)
    if (!p || !meta) return null
    return { p, meta }
  }

  /* Scroll-linked parallax for hero background */
  const { scrollY } = useScroll()
  const heroBg = useTransform(scrollY, [0, 400], [1, 0.6])

  return (
    <div className="pth" data-theme={document.documentElement.dataset.theme || 'light'}>
      {/* ============================================================ HERO */}
      <header ref={heroRef} className="pth-hero"
              style={{ backgroundImage: `linear-gradient(180deg, rgba(6,12,9,.82), rgba(6,12,9,.35)), url(${assetUrl('art/photos/purity.jpg')})` }}>
        <div className="pth-hero-veil" />
        <div className="pth-hero-inner" style={{ filter: `opacity(${heroBg})` }}>
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="pth-hero-eyebrow-wrap">
            <span className="islam-eyebrow pth-hero-eyebrow">QISAS AL-ANBIYA · 25 PROPHETS</span>
          </motion.div>
          <h1 className="pth-hero-title">The Twenty-Five</h1>
          <p className="pth-hero-ar" dir="rtl">قصص الأنبياء</p>
          <span className="pth-hero-by">by NAMETS · Islam Center</span>
          <motion.p className="pth-hero-sub"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.2, ease: 'easeOut' }}>
            Every prophet named in the Qur&apos;an has a full, chaptered story —
            from the garden of Adam to the throne of Sulayman. Read or listen
            scene by scene, with the narrator following your place in the text,
            and the world shifting to match each place.
          </motion.p>
          <motion.div className="pth-hero-actions"
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.8, delay: 0.35, ease: 'easeOut' }}>
            <Link to={`/islam/prophets/${PROPHETS[0].slug}`} className="islam-btn primary">
              <Icon name="play" size={15} /> Read all 25 stories
            </Link>
            <button type="button" className="islam-btn ghost" onClick={() => openStage(null)}>
              <Icon name="tree" size={15} /> Step into the 3D world
            </button>
          </motion.div>
          <div className="pth-hero-meta">
            <span>{PROPHETS.length} prophets</span>
            <span>·</span>
            <span>{PROPHETS.reduce((n, p) => n + (storyMeta(p.slug)?.totalMinutes ?? 0), 0)} min of story</span>
            <span>·</span>
            <span>Qur&apos;an [Q] · tradition [T] · hadith [H]</span>
          </div>
        </div>
        <motion.div className="pth-hero-scroll"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, rotate: [0, 0, 360] }}
                    style={{ transformOrigin: 'center' }}
                    transition={{ repeat: Infinity, duration: 4, ease: 'linear', delay: 1 }}
                    aria-hidden="true" />
      </header>

      {/* ============================================================ CONTINUE */}
      {continueEntry && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="pth-continue">
          <div className="pth-continue-inner pth-glass">
            <div>
              <span className="pth-continue-label">Resume where you stopped</span>
              <div className="pth-continue-title">
                {continueEntry.slug.replace(/-/g, ' ')} — {storyMeta(continueEntry.slug)?.chapters[continueEntry.chapter]?.title || 'Story'}
              </div>
              <div className="pth-continue-note">Chapter {continueEntry.chapter + 1} · {Math.round(continueEntry.percent)}% heard</div>
            </div>
            <div className="pth-continue-actions">
              <Link to={`/islam/prophets/${continueEntry.slug}`} className="islam-btn primary">
                <Icon name="play" size={15} /> Continue
              </Link>
              <button type="button" className="islam-btn ghost" onClick={() => setContinueEntry(null)}>Dismiss</button>
            </div>
          </div>
        </motion.section>
      )}

      {/* ============================================================ TREE */}
      <section className="pth-section" id="tree">
        <div className="pth-section-head">
          <motion.h2 className="pth-section-title"
                     initial={{ opacity: 0, y: 12 }}
                     animate={{ opacity: 1, y: 0 }}
                     transition={{ duration: 0.5 }}>
            The Tree of the Prophets
          </motion.h2>
          <motion.p className="pth-section-sub"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.1 }}>
            A lineage of twenty-five: tap a node to see the prophet, then open
            the story. Branches grow as you scroll.
          </motion.p>
        </div>
        <div className="pth-tree-wrap">
          {/* left: list */}
          <div className="pth-tree-panel pth-glass">
            <div className="pth-tree-list">
              {PROPHETS.map((p) => {
                const meta = storyMeta(p.slug)
                if (!meta) return null
                const active = selected === p.slug
                return (
                  <motion.button
                    key={p.slug}
                    type="button"
                    whileHover={{ scale: 1.015 }}
                    whileTap={{ scale: 0.98 }}
                    animate={{ opacity: active ? 1 : 0.85, scale: active ? 1.02 : 1 }}
                    className={`pth-tree-node${active ? ' is-active' : ''}${p.ululAzm ? ' is-gold' : ''}`}
                    onClick={() => setSelected(p.slug)}>
                    <span className="num">{p.order}</span>
                    <span>
                      <span className="name">{p.name_en} <span className="pth-tree-ar" dir="rtl">({p.name_ar})</span></span>
                      <span className="meta">{meta.chapters.length} chapters · {meta.totalMinutes} min</span>
                    </span>
                    {p.ululAzm ? <span className="pth-tree-star">✦</span> : <span />}
                  </motion.button>
                )
              })}
              {/* animated SVG tree overlay grows behind the list */}
              <svg className="pth-tree-svg" viewBox="0 0 320 700" preserveAspectRatio="none" style={{ pointerEvents: 'none' }}>
                <defs>
                  <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L6,3 z" fill="#d8c28a" />
                  </marker>
                </defs>
                {Array.from({ length: 24 }, (_, i) => (
                  <line
                    key={i}
                    className="pth-tree-branch"
                    x1={160}
                    y1={i * 28 + 10}
                    x2={160 + (i % 2 === 0 ? -20 : 20)}
                    y2={i * 28 + 38}
                    stroke="#d8c28a"
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="round"
                  />
                ))}
              </svg>
            </div>
          </div>
          {/* right: detail */}
          {selectedMeta && node(selected) && (
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ type: 'spring', stiffness: 200, damping: 20 }}
              className="pth-tree-detail pth-glass"
              key={selected}>
              <div className="pth-tree-detail-inner">
                <span className="islam-eyebrow">{PROPHETS.find((x) => x.slug === selected)!.order} of 25 &middot; {PROPHETS.find((x) => x.slug === selected)!.relation}{PROPHETS.find((x) => x.slug === selected)!.ululAzm ? ' &middot; Ulul ʿAzm ✦' : ''}</span>
                <h3>{PROPHETS.find((x) => x.slug === selected)!.name_en} <span className="pth-tree-ar" dir="rtl">{PROPHETS.find((x) => x.slug === selected)!.name_ar}</span></h3>
                <p>{PROPHETS.find((x) => x.slug === selected)!.tagline}</p>
                <p className="pth-tree-detail-bio">{PROPHETS.find((x) => x.slug === selected)!.bio}</p>
                <div className="tags">
                  {PROPHETS.find((x) => x.slug === selected)!.quranRefs.map((r) => <span key={r} className="islam-chip gold">{`Q ${r}`}</span>)}
                </div>
                <div className="actions">
                  <Link to={`/islam/prophets/${selected}`} className="islam-btn primary">
                    <Icon name="play" size={15} /> Open story · {selectedMeta.totalMinutes} min
                  </Link>
                  <button type="button" className="islam-btn ghost" onClick={() => openStage(selected)}>
                    <Icon name="tree" size={15} /> Enter this world
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </section>

      {/* ============================================================ CARDS */}
      <section className="pth-section" id="stories">
        <div className="pth-section-head">
          <motion.h2 className="pth-section-title"
                     initial={{ opacity: 0, y: 12 }}
                     animate={{ opacity: 1, y: 0 }}
                     transition={{ duration: 0.5 }}>
            All twenty-five
          </motion.h2>
          <motion.p className="pth-section-sub"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.1 }}>
            Every prophet, every chapter. Covers come from the local archive
            photos — landscapes and light only, no faces.
          </motion.p>
        </div>
        <div className="pth-grid">
          {PROPHETS.map((p) => {
            const meta = storyMeta(p.slug)
            if (!meta) return null
            return (
              <motion.article
                key={p.slug}
                whileHover={{ y: -6 }}
                whileTap={{ scale: 0.98 }}
                className="pth-card pth-glass"
                whileInView={{ y: [20, 0], opacity: [0, 1] }}
                viewport={{ once: true, amount: 0.15 }}>
                <div className="pth-card-media">
                  <img src={assetUrl(meta.cover)} alt={`${p.name_en} — ${meta.chapters[0]?.title || 'story'}`} loading="lazy" />
                  <div className="pth-card-order">{p.order}</div>
                </div>
                <div className="pth-card-body">
                  <h3 className="pth-card-title">{p.name_en} <span dir="rtl" className="pth-tree-ar">{p.name_ar}</span></h3>
                  <div className="pth-card-tags">
                    {p.ululAzm ? <span className="islam-chip gold">Ulul ʿAzm ✦</span> : <span className="islam-chip">Qur&apos;an-named</span>}
                    {meta.chapters.slice(0, 3).map((c) => <span key={c.title} className="islam-chip">{c.title}</span>)}
                  </div>
                  <p className="pth-card-sub">{p.tagline}</p>
                  <div className="pth-card-foot">
                    <span>{meta.totalMinutes} min &middot; {meta.chapters.length} chapters</span>
                    <Link to={`/islam/prophets/${p.slug}`} className="pth-card-cta">Open <Icon name="arrow-right" size={13} /></Link>
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      </section>

      {/* ============================================================ 3D */}
      <section className="pth-section" id="3d">
        <div className="pth-section-head">
          <motion.h2 className="pth-section-title"
                     initial={{ opacity: 0, y: 12 }}
                     animate={{ opacity: 1, y: 0 }}
                     transition={{ duration: 0.5 }}>
            Enter the world
          </motion.h2>
          <motion.p className="pth-section-sub"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.1 }}>
            A living landscape of mountains, rivers, palms, pyramids and animals —
            with the Tree of the Prophets at its centre. Choose a prophet and the
            whole world bends to their story.
          </motion.p>
        </div>
        <motion.div
          className="pth-3d-card pth-glass pth-3d-cta"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6 }}>
          <div className="pth-3d-cta-copy">
            <span className="islam-eyebrow">OPT-IN · 3D WORLD</span>
            <h3 className="pth-3d-title">Step inside the tree</h3>
            <p className="pth-3d-sub">
              Sahaba-era landscapes, an ark on a rising flood, Sulayman&apos;s court
              with the hoopoe overhead, the cave of Hira, the well, the fire — all
              built as separate Blender models and composed live. Drag to orbit,
              scroll to zoom, tap a node to change the world.
            </p>
            {cap && (
              <ul className="pth-cap-checks">
                <li className={cap.ok ? 'ok' : 'bad'}>{cap.ok ? '✓' : '✕'} WebGL {cap.ok ? 'available' : cap.reason}</li>
                <li className={cap.ok ? 'ok' : 'bad'}>{cap.ok ? '✓' : '✕'} {cap.ok ? 'Device memory / cores sufficient' : cap.reason}</li>
                <li className={cap.ok ? 'ok' : 'bad'}>{cap.ok ? '✓' : '✕'} Network {cap.ok ? 'good enough' : cap.reason}</li>
              </ul>
            )}
            {stageError && <p className="pth-3d-error" role="alert">{stageError}</p>}
            <div className="pth-3d-actions">
              <button type="button" className="islam-btn primary" onClick={() => openStage(null)} disabled={!!cap && !cap.ok}>
                <Icon name="tree" size={15} /> Enter the 3D world
              </button>
              <span className="pth-3d-note">No faces. Landscapes, light, objects and calligraphy only.</span>
            </div>
          </div>
          <div className="pth-3d-visual" aria-hidden="true">
            <div className="pth-3d-orb" />
            <div className="pth-3d-orb-outline" />
            <span className="pth-3d-visual-label">25 PROPHETS · ONE ROOT</span>
          </div>
        </motion.div>
      </section>

      {stageOpen && (
        <WorldStage
          initialSlug={stageSlug}
          onClose={() => setStageOpen(false)}
        />
      )}
    </div>
  )
}
