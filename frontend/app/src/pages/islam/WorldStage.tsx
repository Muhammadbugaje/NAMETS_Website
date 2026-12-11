import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { PROPHETS } from './prophetsData'
import { storyMeta } from './storyManifest'
import Icon from './Icon'
import ProphetWorld from './world/ProphetWorld'
import type { WorldHandle } from './world/types'
import { ambience, startAmbience } from './ambience'

interface Props {
  onClose: () => void
  initialSlug?: string | null
}

const ORDERED = [...PROPHETS].sort((a, b) => a.order - b.order)

/** Scene kind → procedural ambience layer. */
const AMBIENCE: Record<string, string> = {
  garden: 'garden', stars: 'night', flood: 'rain', dunes: 'desert',
  mountain: 'wind', fire: 'fire', night: 'night', spring: 'water',
  well: 'water', healing: 'garden', scales: 'desert', sea: 'sea',
  mount: 'wind', birds: 'garden', palace: 'courtyard', sunrise: 'dawn',
  purity: 'garden', claybirds: 'desert', hira: 'cave', deepsea: 'deepsea',
  palms: 'garden', lamp: 'cave', generic: 'wind',
}

/**
 * Full-screen cinematic stage: the Blender-composed world, the Tree of the
 * Prophets, a prophet rail and a floating preview card. Selection morphs the
 * whole environment while the tree stays planted.
 */
export default function WorldStage({ onClose, initialSlug }: Props) {
  const [selected, setSelected] = useState<string | null>(initialSlug ?? null)
  const [ready, setReady] = useState(false)
  const [progress, setProgress] = useState(0)
  const [label, setLabel] = useState('Planting the world')
  const [night, setNight] = useState(false)
  const [weather, setWeather] = useState(true)
  const [muted, setMuted] = useState(() => ambience.isMuted())
  const [showIntro, setShowIntro] = useState(true)
  const handleRef = useRef<WorldHandle | null>(null)

  const selectedIdx = useMemo(
    () => (selected ? ORDERED.findIndex((p) => p.slug === selected) : -1),
    [selected]
  )
  const prophet = selectedIdx >= 0 ? ORDERED[selectedIdx] : null
  const meta = selected ? storyMeta(selected) : undefined

  /* lock background scroll + escape closes */
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setSelected((s) => {
        const i = s ? ORDERED.findIndex((p) => p.slug === s) : -1
        return ORDERED[(i + 1) % ORDERED.length].slug
      })
      if (e.key === 'ArrowLeft') setSelected((s) => {
        const i = s ? ORDERED.findIndex((p) => p.slug === s) : 0
        return ORDERED[(i - 1 + ORDERED.length) % ORDERED.length].slug
      })
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  useEffect(() => {
    if (!ready) return
    const t = window.setTimeout(() => setShowIntro(false), 6500)
    return () => window.clearTimeout(t)
  }, [ready])

  /* keep the live engine in sync */
  useEffect(() => {
    const h = handleRef.current
    if (!h || !ready) return
    if (selected) h.setProphet(selected)
    h.setActiveIndex(selectedIdx)
  }, [selected, selectedIdx, ready])

  useEffect(() => {
    if (!ready) return
    handleRef.current?.setTimeOfDay(night ? 0.88 : 0.05)
  }, [night, ready])

  useEffect(() => {
    if (!ready) return
    handleRef.current?.setWeather(weather)
  }, [weather, ready])

  const sceneKind = selected === 'nuh'
    ? 'flood'
    : prophet?.scenes?.[0]?.kind || 'garden'

  /* procedural ambience: garden on arrival, the prophet's own soundscape after */
  useEffect(() => {
    if (!ready) return
    startAmbience(AMBIENCE[sceneKind] || 'wind')
  }, [ready, sceneKind])

  useEffect(() => () => { ambience.stop() }, [])

  const toggleSound = () => {
    const next = !muted
    setMuted(next)
    ambience.setMuted(next)
    if (!next) startAmbience(AMBIENCE[sceneKind] || 'wind')
  }

  const onReady = useCallback((h: WorldHandle) => {
    handleRef.current = h
    h.setTimeOfDay(night ? 0.88 : 0.05)
    h.setWeather(weather)
    if (selected) h.setProphet(selected)
    h.setActiveIndex(selected ? ORDERED.findIndex((p) => p.slug === selected) : -1)
    setReady(true)
  }, [night, weather, selected])

  const onProgress = useCallback((pct: number, text: string) => {
    setProgress(pct)
    setLabel(text)
  }, [])

  const pick = useCallback((slug: string) => setSelected(slug), [])

  return createPortal(
    <div className="pws" role="dialog" aria-modal="true" aria-label="The 3D world of the prophets">
      <div className="pws-stage">
        <ProphetWorld
          scene={prophet?.scenes?.[0]?.kind || 'garden'}
          prophetSlug={selected ?? undefined}
          activeIndex={selectedIdx}
          onReady={onReady}
          onProgress={onProgress}
          onNodePick={(i) => {
            const p = ORDERED[i]
            if (p) pick(p.slug)
          }}
          className="pws-canvas"
        />
        <div className="pws-vignette" aria-hidden="true" />
        <div className="pws-grain" aria-hidden="true" />
      </div>

      {/* ---------------------------------------------------------- top bar */}
      <header className="pws-bar">
        <div className="pws-brand">
          <span className="pws-brand-mark"><Icon name="tree" size={18} /></span>
          <span>
            <strong>Tree of the Prophets</strong>
            <em>25 prophets · one living world</em>
          </span>
        </div>
        <div className="pws-tools">
          <button
            type="button"
            className={`pws-tool${muted ? '' : ' is-on'}`}
            onClick={toggleSound}
            title={muted ? 'Turn the world sound on' : 'Mute the world sound'}
            aria-pressed={!muted}
          >
            <Icon name="volume" size={16} />
            <span>{muted ? 'Muted' : 'Sound'}</span>
          </button>
          <button
            type="button"
            className={`pws-tool${night ? ' is-on' : ''}`}
            onClick={() => setNight((v) => !v)}
            title={night ? 'Bring the sun back' : 'Turn the world to night'}
            aria-pressed={night}
          >
            <Icon name={night ? 'moon' : 'sun'} size={16} />
            <span>{night ? 'Night' : 'Day'}</span>
          </button>
          <button
            type="button"
            className={`pws-tool${weather ? ' is-on' : ''}`}
            onClick={() => setWeather((v) => !v)}
            title={weather ? 'Calm the weather' : 'Let the weather move'}
            aria-pressed={weather}
          >
            <Icon name="wave" size={16} />
            <span>{weather ? 'Weather' : 'Calm'}</span>
          </button>
          <button type="button" className="pws-tool pws-tool-icon pws-reset" onClick={() => handleRef.current?.resetView()} title="Reset the view" aria-label="Reset the view">
            <Icon name="compass" size={17} />
          </button>
          <button type="button" className="pws-close" onClick={onClose} title="Leave the world" aria-label="Close the 3D world">
            <Icon name="close" size={18} />
          </button>
        </div>
      </header>

      {/* ---------------------------------------------------------- prophet rail */}
      <aside className="pws-rail" aria-label="The twenty-five prophets">
        <div className="pws-rail-head">
          <span>QISAS AL-ANBIYA</span>
          <em>Choose a prophet</em>
        </div>
        <div className="pws-rail-list">
          {ORDERED.map((p) => {
            const active = selected === p.slug
            return (
              <button
                key={p.slug}
                type="button"
                className={`pws-node${active ? ' is-active' : ''}${p.ululAzm ? ' is-gold' : ''}`}
                onClick={() => pick(p.slug)}
              >
                <span className="pws-node-num">{String(p.order).padStart(2, '0')}</span>
                <span className="pws-node-name">
                  {p.name_en}
                  <em dir="rtl">{p.name_ar}</em>
                </span>
                {p.ululAzm ? <span className="pws-node-star">✦</span> : null}
              </button>
            )
          })}
        </div>
      </aside>

      {/* mobile prophet strip */}
      <nav className="pws-chips" aria-label="Prophets">
        {ORDERED.map((p) => (
          <button
            key={p.slug}
            type="button"
            className={`pws-chip${selected === p.slug ? ' is-active' : ''}`}
            onClick={() => pick(p.slug)}
          >
            {p.name_en}
          </button>
        ))}
      </nav>

      {/* ---------------------------------------------------------- preview card */}
      <div className="pws-preview-wrap">
        <AnimatePresence mode="wait">
          {prophet && meta ? (
            <motion.article
              key={prophet.slug}
              className="pws-preview"
              initial={{ opacity: 0, y: 26, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 190, damping: 22 }}
            >
              <div className="pws-preview-head">
                <span className="pws-preview-eyebrow">
                  {prophet.order} of 25 · {prophet.relation}
                  {prophet.ululAzm ? ' · Ulul ʿAzm ✦' : ''}
                </span>
                <span className="pws-preview-chapters">
                  {meta.chapters.length} chapters · {meta.totalMinutes} min
                </span>
              </div>
              <h2 className="pws-preview-title">
                {prophet.name_en}
                <span dir="rtl">{prophet.name_ar}</span>
              </h2>
              <p className="pws-preview-tagline">{prophet.tagline}</p>
              <div className="pws-preview-chips">
                <span className="islam-chip gold">{meta.chapters[0]?.title}</span>
                <span className="islam-chip">{prophet.scenes?.[0]?.caption || prophet.sceneTitle}</span>
              </div>
              <div className="pws-preview-actions">
                <Link to={`/islam/prophets/${prophet.slug}`} className="islam-btn primary">
                  <Icon name="play" size={15} /> Open the full story
                </Link>
                <button
                  type="button"
                  className="islam-btn ghost"
                  onClick={() => {
                    const i = ORDERED.findIndex((p) => p.slug === prophet.slug)
                    pick(ORDERED[(i + 1) % ORDERED.length].slug)
                  }}>
                  Next prophet <Icon name="arrow-right" size={14} />
                </button>
              </div>
            </motion.article>
          ) : (
            <motion.div
              key="hint"
              className="pws-preview pws-preview-hint"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
            >
              <span className="pws-preview-eyebrow">THE WORLD IS YOURS</span>
              <p>Choose a prophet from the tree or the rail — the land, sky, water and weather will bend to their story.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ---------------------------------------------------------- hints */}
      <div className="pws-hint" aria-hidden="true">
        <span><Icon name="compass" size={13} /> drag to orbit</span>
        <span>scroll to zoom</span>
        <span>click a node</span>
      </div>

      <AnimatePresence>
        {showIntro && ready && (
          <motion.div
            className="pws-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}>
            <motion.span
              className="pws-intro-eyebrow"
              initial={{ letterSpacing: '0.5em', opacity: 0 }}
              animate={{ letterSpacing: '0.22em', opacity: 1 }}
              transition={{ duration: 1.6, delay: 0.2 }}>
              QISAS AL-ANBIYA
            </motion.span>
            <motion.h2
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.2, delay: 0.5 }}>
              The tree remembers
            </motion.h2>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.2, delay: 1.1 }}>
              Twenty-five branches, one root. Touch a prophet and the world bends.
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!ready && (
          <motion.div className="pws-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="pws-loading-card">
              <span className="pws-loading-mark"><Icon name="tree" size={28} /></span>
              <h2>Planting the world</h2>
              <p>{label}</p>
              <div className="pws-loading-bar"><i style={{ width: `${Math.max(4, progress)}%` }} /></div>
              <div className="pws-loading-meta">
                <span>{progress}%</span>
                <em>Blender-built models · cached after the first visit</em>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  )
}
