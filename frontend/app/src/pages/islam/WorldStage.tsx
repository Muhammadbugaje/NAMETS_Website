import {
  useCallback, useEffect, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { Link } from 'react-router-dom'
import { PROPHETS } from './prophetsData'
import { storyMeta } from './storyManifest'
import { loadStory, assetUrl, type ProphetStory, type StoryChapter } from './storyLoader'
import { apiIslam } from '../../lib/islam'
import Icon from './Icon'
import ProphetWorld from './world/ProphetWorld'
import type { WorldHandle } from './world/types'
import { ambience, startAmbience } from './ambience'
import './prophetWorldPolish.css'

interface Props {
  onClose: () => void
  initialSlug?: string | null
}

const ORDERED = [...PROPHETS].sort((a, b) => a.order - b.order)

const CERTIFICATION_UNITS: Record<string,string> = {
  adam:'m02-the-first-human', idris:'m03-idris', nuh:'m04-nuh', hud:'m05-hud', salih:'m06-salih',
  ibrahim:'m07-ibrahim-early-life', lut:'m11-lut', ismail:'m09-hajar-ismail-and-zamzam', ishaq:'m12-ishaq-and-yaqub', yaqub:'m12-ishaq-and-yaqub',
  yusuf:'m13-yusuf-the-dream', ayyub:'m15-ayyub', shuayb:'m16-shuayb', musa:'m19-musa-the-exodus', harun:'m21-harun', 'dhul-kifl':'m22-dhul-kifl', dawud:'m23-dawud', sulayman:'m24-sulayman', ilyas:'m25-ilyas-and-alyasa', alyasa:'m25-ilyas-and-alyasa', yunus:'m26-yunus', zakariyya:'m27-zakariyya-and-yahya', yahya:'m27-zakariyya-and-yahya', isa:'m29-isa', muhammad:'m30-muhammad-overview',
}
const PROGRESS_KEY='namets:prophet-world-completed'

type SourceKind='Quran'|'Hadith'|'Tradition'
function chapterText(c?:StoryChapter):string { return c ? [c.title,c.summary,...c.paragraphs.map(p=>p.en),c.sourceNote??''].join(' ') : '' }
function sourceKinds(c?:StoryChapter):SourceKind[] { const text=chapterText(c); const kinds:SourceKind[]=[]; if(/\[Q(?:\s|\]|\d)|Qur.an|Quran/i.test(text))kinds.push('Quran');if(/\[H(?:\s|\]|\d)/i.test(text))kinds.push('Hadith');if(/\[T(?:\s|\]|\d)|tradition|history|scholarly/i.test(text))kinds.push('Tradition');return kinds.length?kinds:['Tradition'] }
function sourceLabel(c?:StoryChapter):string { return sourceKinds(c).join(' + ') }
function verseChips(c?:StoryChapter):string[] { if(!c)return[];const text=chapterText(c);const chips:string[]=[];for(const m of text.matchAll(/\[[QHT](?:\s+[^\]]+)?\]/g))chips.push(m[0]);for(const ref of c.quranRefs??[])chips.push(`[Q ${ref}]`);for(const ref of c.quranRefs??[]){ if(!chips.some(x=>x.includes(ref)))chips.push(`[Q ${ref}]`) }return [...new Set(chips)].slice(0,8) }

function readCompleted():string[]{try{const value=JSON.parse(localStorage.getItem(PROGRESS_KEY)||'[]');return Array.isArray(value)?value.filter(x=>typeof x==='string'):[]}catch{return[]}}
function readBoolean(key:string,fallback=false):boolean{try{const v=localStorage.getItem(key);return v===null?fallback:v==='1'}catch{return fallback}}

export interface ProphetCredit { type:'model'|'sound'|'font'|'story'|'other'; name:string; source?:string; license?:string; ai_generated?:boolean; notes?:string }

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
  const [timeMode, setTimeMode] = useState<'day'|'dusk'|'night'>('day')
  const [weather, setWeather] = useState(true)
  const [muted, setMuted] = useState(() => ambience.isMuted())
  const [showIntro, setShowIntro] = useState(true)
  const [quality, setQuality] = useState<'low'|'medium'|'high'>(() => { try { const v=localStorage.getItem('namets:prophet-world-quality');if(v==='low'||v==='medium'||v==='high')return v }catch{/* blocked */} return 'medium' })
  const [reducedMotion, setReducedMotion] = useState(() => readBoolean('namets:prophet-world-reduced-motion',typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))
  const [ambientOnly, setAmbientOnly] = useState(() => readBoolean('namets:prophet-world-ambient-only',false))
  const [gardenHunt,setGardenHunt] = useState(false); const [hiddenFound,setHiddenFound]=useState(false)
  const [serverFeatures,setServerFeatures] = useState<Record<string,boolean|string|null>>({})
  const [creditsOpen, setCreditsOpen] = useState(false); const [credits,setCredits]=useState<ProphetCredit[]>([]);const [creditsLoading,setCreditsLoading]=useState(false);const [creditsError,setCreditsError]=useState('')
  const [story, setStory] = useState<ProphetStory | null>(null); const [chapterIdx,setChapterIdx]=useState(0); const [progressError,setProgressError]=useState(''); const [completed,setCompleted]=useState<string[]>(readCompleted); const [savingProgress,setSavingProgress]=useState(false); const [sceneDoneNotice,setSceneDoneNotice]=useState('')
  const [sceneVeil,setSceneVeil]=useState(false)
  // The preview starts as a headline so the diorama is never buried. It can be
  // unfolded, lifted out of the way, or dismissed entirely.
  const [previewCollapsed, setPreviewCollapsed] = useState(true)
  const [previewLift, setPreviewLift] = useState(0)
  const [previewDragging, setPreviewDragging] = useState(false)
  const previewDragRef = useRef<{ startY: number; startLift: number } | null>(null)
  const introTimerRef = useRef<number|null>(null); const handleRef = useRef<WorldHandle | null>(null)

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
    // The global guide dock sits above the WebGL stage and covers the story
    // card on phones; the world is a modal, so park it while we are inside.
    document.body.classList.add('pws-open')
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
      document.body.classList.remove('pws-open')
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  useEffect(() => {
    if (!ready) return
    let seen=false;try{seen=localStorage.getItem('namets:prophet-world-intro-seen')==='1'}catch{/* blocked */}
    const willShow=!seen && !reducedMotion;setShowIntro(willShow);if(!willShow)return;introTimerRef.current=window.setTimeout(()=>{setShowIntro(false);introTimerRef.current=null},8500);return()=>{if(introTimerRef.current!=null){window.clearTimeout(introTimerRef.current);introTimerRef.current=null}}
  }, [ready, reducedMotion])

  useEffect(() => { if (!ready) return; handleRef.current?.setQuality(quality) }, [quality,ready])
  useEffect(() => { if (!ready) return; handleRef.current?.setReducedMotion(reducedMotion);try{localStorage.setItem('namets:prophet-world-reduced-motion',reducedMotion?'1':'0')}catch{/* blocked */} }, [reducedMotion,ready])
  useEffect(() => { try{localStorage.setItem('namets:prophet-world-ambient-only',ambientOnly?'1':'0')}catch{/* blocked */};ambience.setAmbientOnly(ambientOnly) }, [ambientOnly])
  useEffect(()=>{if(ready)handleRef.current?.setGardenHunt(gardenHunt);setHiddenFound(false)},[gardenHunt,ready,prophet?.slug])
  useEffect(()=>{ let live=true;fetch('/api/v1/islam/prophet-world/settings',{credentials:'same-origin'}).then(r=>r.ok?r.json():{}).then((features:Record<string,boolean|string|null>)=>{if(!live)return;setServerFeatures(features);if(features['islam.audio']===false){setMuted(true);ambience.setMuted(true);ambience.stop()}if(features['islam.weather']===false)setWeather(false);if(features['islam.3d_garden_hunt']===true)setGardenHunt(true);if(features['islam.3d_intro']===false){setShowIntro(false);handleRef.current?.skipIntro();if(introTimerRef.current!=null)window.clearTimeout(introTimerRef.current)}const override=features['islam.3d_quality_override'];if(override==='low'||override==='medium'||override==='high')setQuality(override)}).catch(()=>{/* safe defaults when API unavailable */});return()=>{live=false} },[])

  const skipIntro=useCallback(()=>{handleRef.current?.skipIntro();setShowIntro(false);if(introTimerRef.current!=null){window.clearTimeout(introTimerRef.current);introTimerRef.current=null}},[])
  const replayIntro=useCallback(()=>{if(serverFeatures['islam.3d_intro']===false)return;handleRef.current?.replayIntro();setShowIntro(true);if(introTimerRef.current!=null)window.clearTimeout(introTimerRef.current);introTimerRef.current=window.setTimeout(()=>{setShowIntro(false);introTimerRef.current=null},8500)},[serverFeatures])

  /* keep the live engine in sync */
  useEffect(() => {
    const h = handleRef.current
    if (!h || !ready) return
    if (selected) h.setProphet(selected)
    h.setActiveIndex(selectedIdx)
  }, [selected, selectedIdx, ready])

  useEffect(() => {
    if (!ready) return
    handleRef.current?.setTimeOfDay(timeMode === 'night' ? 0.92 : timeMode === 'dusk' ? 0.48 : 0.05)
  }, [timeMode, ready])

  useEffect(() => {
    if (!ready) return
    handleRef.current?.setWeather(weather)
  }, [weather, ready])

  /* A short gold-dust veil covers the collapse/hold/rebuild of the outgoing
     and incoming prophet stations, so the environment change reads as one
     cinematic breath rather than a pop. */
  useEffect(() => {
    if (!ready || !selected || reducedMotion) { setSceneVeil(false); return }
    setSceneVeil(true)
    const timer = window.setTimeout(() => setSceneVeil(false), 2100)
    return () => window.clearTimeout(timer)
  }, [selected, ready, reducedMotion])

  const sceneKind = selected === 'nuh'
    ? 'flood'
    : prophet?.scenes?.[0]?.kind || 'garden'

  /* procedural ambience: garden on arrival, the prophet's own soundscape after */
  useEffect(() => {
    if (!ready) return
    startAmbience(AMBIENCE[sceneKind] || 'wind')
  }, [ready, sceneKind])

  useEffect(() => () => { ambience.stop();ambience.setAmbientOnly(false);if(introTimerRef.current!=null)window.clearTimeout(introTimerRef.current) }, [])

  const toggleSound = () => {
    if (serverFeatures['islam.audio']===false) return
    const next = !muted
    setMuted(next)
    ambience.setMuted(next)
    if (!next) startAmbience(AMBIENCE[sceneKind] || 'wind')
  }

  const onReady = useCallback((h: WorldHandle) => {
    handleRef.current = h
    h.setTimeOfDay(timeMode === 'night' ? 0.92 : timeMode === 'dusk' ? 0.48 : 0.05)
    h.setWeather(weather)
    if (selected) h.setProphet(selected)
    h.setActiveIndex(selected ? ORDERED.findIndex((p) => p.slug === selected) : -1)
    setReady(true)
  }, [timeMode, weather, selected])

  const onProgress = useCallback((pct: number, text: string) => {
    setProgress(pct)
    setLabel(text)
  }, [])

  const pick = useCallback((slug: string) => {
    setSelected(slug); setChapterIdx(0); setProgressError(''); setSceneDoneNotice('')
    setPreviewLift(0)
  }, [])

  const previewMaxLift = useCallback(() => {
    if (typeof window === 'undefined') return 160
    return Math.max(96, Math.min(320, Math.round(window.innerHeight * 0.34)))
  }, [])

  const startPreviewDrag = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    previewDragRef.current = { startY: e.clientY, startLift: previewLift }
    setPreviewDragging(true)
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer capture unavailable */ }
    e.preventDefault()
  }, [previewLift])

  const movePreviewDrag = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = previewDragRef.current
    if (!drag) return
    setPreviewLift(Math.min(previewMaxLift(), Math.max(0, drag.startLift + drag.startY - e.clientY)))
  }, [previewMaxLift])

  const endPreviewDrag = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!previewDragRef.current) return
    previewDragRef.current = null
    setPreviewDragging(false)
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* already released */ }
  }, [])

  const nudgePreview = useCallback((e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Home') { e.preventDefault(); setPreviewLift(0); return }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    setPreviewLift((value) => Math.min(
      previewMaxLift(),
      Math.max(0, value + (e.key === 'ArrowUp' ? 36 : -36)),
    ))
  }, [previewMaxLift])

  const closePreview = useCallback(() => {
    setSelected(null)
    setPreviewLift(0)
    setPreviewCollapsed(true)
  }, [])

  useEffect(() => {
    let live=true;setStory(null);setChapterIdx(0);if(!prophet?.slug)return;loadStory(prophet.slug).then(s=>{if(live)setStory(s)}).catch(()=>{if(live)setStory(null)});return()=>{live=false}
  }, [prophet?.slug])

  const chapters=story?.slug===prophet?.slug ? (story?.chapters ?? []) : []
  const chapter=chapters[Math.min(chapterIdx,Math.max(0,chapters.length-1))]; const fallbackChapter=(meta?.chapters[Math.min(chapterIdx,Math.max(0,(meta?.chapters.length??1)-1))]) 
  const activeChapterTitle=chapter?.title ?? fallbackChapter?.title ?? prophet?.sceneTitle ?? 'Scene'
  const activeChapterSummary=chapter?.summary ?? prophet?.tagline ?? ''; const verses=verseChips(chapter); const source=sourceLabel(chapter); const sourceNote=chapter?.sourceNote ?? chapters[0]?.sourceNote ?? ''
  const chapterCount=chapters.length || meta?.chapters.length || 1; const certificationUnit=prophet ? CERTIFICATION_UNITS[prophet.slug] : undefined
  const certificationLink=certificationUnit ? `/islam/lesson/study-level-5/${certificationUnit}` : `/islam/learn/study-level-5`
  const sceneDone=!!prophet && completed.includes(prophet.slug); const honorific=prophet?.name_en==='Muhammad'?'ﷺ peace be upon him':'peace be upon him'; const arHonorific=prophet?.name_en==='Muhammad'?'صلى الله عليه وسلم':'عليه السلام'

  useEffect(()=>{ if(!ready||!prophet)return;handleRef.current?.chapter(chapterIdx);handleRef.current?.setActiveIndex(prophet.order-1) },[chapterIdx,prophet?.slug,ready,prophet])

  useEffect(()=>{ if(!creditsOpen)return;let live=true;setCreditsLoading(true);setCreditsError('');fetch(assetUrl('credits.json')).then(r=>{if(!r.ok)throw new Error(`Credits ${r.status}`);return r.json() as Promise<ProphetCredit[]>}).then(data=>{if(live)setCredits(Array.isArray(data)?data:[])}).catch(e=>{if(live)setCreditsError(e instanceof Error?e.message:'Credits unavailable')}).finally(()=>{if(live)setCreditsLoading(false)});return()=>{live=false} },[creditsOpen])

  async function markSceneDone(){ if(!prophet)return;const slug=prophet.slug;setSavingProgress(true);setProgressError('');setSceneDoneNotice('');setCompleted(prev=>{const next=prev.includes(slug)?prev:[...prev,slug];try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(next))}catch{/* blocked */}return next});if(!certificationUnit){setSceneDoneNotice('Scene saved on this device. No matching certification module was found.');setSavingProgress(false);return}try{const response=await apiIslam.markUnit('study-level-5',certificationUnit,'completed');if(!response.saved)throw new Error('Matching certification module is not published here yet.');setSceneDoneNotice('Scene + matching Level 5 certification module marked complete.')}catch(e){setProgressError((e instanceof Error?e.message:'Could not reach certification progress.')+' Scene progress remains saved on this device.')}finally{setSavingProgress(false)} }

  return createPortal(
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
    <div className="pws" role="dialog" aria-modal="true" aria-label="The 3D world of the prophets" onClickCapture={showIntro ? (e)=>{e.preventDefault();e.stopPropagation();skipIntro();} : undefined}>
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
        <div className={`pws-scene-veil${sceneVeil ? ' is-on' : ''}`} aria-hidden="true" />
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
            disabled={serverFeatures['islam.audio']===false}
            title={muted ? 'Turn the world sound on' : 'Mute the world sound'}
            aria-pressed={!muted}
          >
            <Icon name="volume" size={16} />
            <span>{muted ? 'Muted' : 'Sound'}</span>
          </button>
          <button
            type="button"
            className={`pws-tool${timeMode !== 'day' ? ' is-on' : ''}`}
            onClick={() => setTimeMode(v => v==='day'?'dusk':v==='dusk'?'night':'day')}
            title="Cycle day, dusk and night"
            aria-pressed={timeMode !== 'day'}
          >
            <Icon name={timeMode === 'night' ? 'moon' : 'sun'} size={16} />
            <span>{timeMode === 'night' ? 'Night' : timeMode === 'dusk' ? 'Dusk' : 'Day'}</span>
          </button>
          <button
            type="button"
            className={`pws-tool${weather ? ' is-on' : ''}`}
            onClick={() => {if(serverFeatures['islam.weather']!==false)setWeather(v=>!v)}}
            disabled={serverFeatures['islam.weather']===false}
            title={weather ? 'Calm the weather' : 'Let the weather move'}
            aria-pressed={weather}
          >
            <Icon name="wave" size={16} />
            <span>{weather ? 'Weather' : 'Calm'}</span>
          </button>
          <label className="pws-select pws-quality" title="Rendering quality"><span>Quality</span><select aria-label="Rendering quality" value={quality} disabled={serverFeatures['islam.3d_quality_override']==='low'||serverFeatures['islam.3d_quality_override']==='medium'||serverFeatures['islam.3d_quality_override']==='high'} onChange={e=>{if(serverFeatures['islam.3d_quality_override'])return;const v=e.target.value;if(v==='low'||v==='medium'||v==='high'){setQuality(v);try{localStorage.setItem('namets:prophet-world-quality',v)}catch{/* blocked */}}}}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <button type="button" className={`pws-tool pws-tool-secondary${reducedMotion?' is-on':''}`} onClick={()=>setReducedMotion(v=>!v)} aria-pressed={reducedMotion} aria-label="Reduced motion" title="Reduced motion"><Icon name="sliders" size={16} /><span>Motion</span></button>
          <button type="button" className={`pws-tool pws-tool-secondary${ambientOnly?' is-on':''}`} onClick={()=>setAmbientOnly(v=>!v)} aria-pressed={ambientOnly} aria-label="Ambient only; no extra sound accents" title="Ambient only; no extra sound accents"><Icon name="wave" size={16} /><span>Ambient</span></button>
          <button type="button" className="pws-tool pws-tool-icon pws-reset" onClick={() => handleRef.current?.resetView()} title="Reset the view" aria-label="Reset the view">
            <Icon name="compass" size={17} />
          </button>
          <button type="button" className="pws-tool pws-tool-icon pws-reset" onClick={replayIntro} disabled={serverFeatures['islam.3d_intro']===false} title="Replay intro" aria-label="Replay intro"><Icon name="play" size={15} /></button>
          <button type="button" className={`pws-tool pws-tool-credits${creditsOpen?' is-on':''}`} onClick={()=>setCreditsOpen(v=>!v)} aria-pressed={creditsOpen} aria-label="Credits and sources" title="Credits and sources"><Icon name="info" size={16} /><span>Credits</span></button>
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
      <div
        className={`pws-preview-wrap${previewCollapsed ? ' is-collapsed' : ' is-expanded'}`}
        style={{ '--pws-lift': `${previewLift}px` } as CSSProperties}
      >
        <AnimatePresence mode="wait">
          {prophet && meta ? (
            <motion.article
              key={prophet.slug}
              className={`pws-preview${previewCollapsed ? ' is-collapsed' : ''}${previewDragging ? ' is-dragging' : ''}`}
              initial={{ opacity: 0, y: 26, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 190, damping: 22 }}
              onWheel={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="pws-preview-grab"
                onPointerDown={startPreviewDrag}
                onPointerMove={movePreviewDrag}
                onPointerUp={endPreviewDrag}
                onPointerCancel={endPreviewDrag}
                onKeyDown={nudgePreview}
                aria-label="Move the preview up or down. Use the arrow keys to adjust, or Home to reset."
                title="Drag up or down"
              >
                <span aria-hidden="true" />
              </button>
              <div className="pws-preview-head">
                <span className="pws-preview-eyebrow">
                  {prophet.order} of 25 · {prophet.relation}
                  {prophet.ululAzm ? ' · Ulul ʿAzm ✦' : ''}
                </span>
                <span className="pws-preview-head-right">
                  <span className="pws-preview-chapters">{chapterCount} chapters · {meta.totalMinutes} min</span>
                  <button
                    type="button"
                    className="pws-preview-close"
                    onClick={closePreview}
                    aria-label="Close prophet preview"
                    title="Close preview"
                  >
                    <Icon name="close" size={14} />
                  </button>
                  <button
                    type="button"
                    className="pws-preview-toggle"
                    onClick={() => setPreviewCollapsed((v) => !v)}
                    aria-expanded={!previewCollapsed}
                    aria-label={previewCollapsed ? 'Show story details' : 'Hide story details'}
                    title={previewCollapsed ? 'Show story details' : 'Hide story details'}
                  >
                    <span>{previewCollapsed ? 'Details' : 'Less'}</span>
                    <Icon name={previewCollapsed ? 'chevron-up' : 'chevron-down'} size={14} />
                  </button>
                </span>
              </div>
              <h2 className="pws-preview-title">
                {prophet.name_en} <span className="pws-honorific">{honorific}</span>
                <span dir="rtl">{prophet.name_ar} <em>{arHonorific}</em></span>
              </h2>
              <p className={`pws-preview-tagline${previewCollapsed ? ' is-clamped' : ''}`}>{prophet.tagline}</p>
              {!previewCollapsed && (
                <div className="pws-preview-scroll">
                  <div className="pws-chapter-nav" aria-label="Story chapters">
                    {Array.from({length:chapterCount},(_,i)=><button type="button" key={i} className={i===chapterIdx?'is-active':''} onClick={()=>setChapterIdx(i)} aria-pressed={i===chapterIdx}><span>{String(i+1).padStart(2,'0')}</span>{chapters[i]?.title ?? meta.chapters[i]?.title ?? `Chapter ${i+1}`}</button>)}
                  </div>
                  <div className="pws-chapter-copy"><strong>{activeChapterTitle}</strong><p>{activeChapterSummary}</p></div>
                  <div className="pws-source-row"><span className="pws-source-label" data-kind={sourceKinds(chapter)[0]}>{source}</span><span className="pws-source-note">[Q] Qur'an · [H] Hadith · [T] Tradition</span></div>
                  <div className="pws-preview-chips pws-verse-chips"><span className="islam-chip gold">{prophet.scenes?.[0]?.caption || prophet.sceneTitle}</span>{verses.length ? verses.map(v=><span className="islam-chip" key={v}>{v}</span>) : <span className="islam-chip">{source}</span>}</div>
                  {sourceNote ? <p className="pws-source-note pws-source-detail">{sourceNote}</p> : null}
                  <div className="pws-preview-actions">
                    <Link to={`/islam/prophets/${prophet.slug}`} className="islam-btn primary"><Icon name="play" size={15} /> Open the full story</Link>
                    <Link to={certificationLink} className="islam-btn ghost"><Icon name="graduation" size={15} /> Take the quiz</Link>
                    <button type="button" className="islam-btn ghost" onClick={()=>{const i=ORDERED.findIndex(p=>p.slug===prophet.slug);pick(ORDERED[(i+1)%ORDERED.length].slug)}}>Next prophet <Icon name="arrow-right" size={14} /></button>
                  </div>
                  {serverFeatures['islam.3d_garden_hunt']===true ? <button type="button" className="pws-garden-hunt" onClick={()=>setHiddenFound(handleRef.current?.revealHidden()??false)}>{hiddenFound?'Hidden detail found ✓':'Garden hunt — reveal hidden detail'}</button> : null}
                  <div className="pws-progress-row"><button type="button" className={sceneDone?'is-done':''} disabled={savingProgress} onClick={markSceneDone}>{savingProgress?'Saving…':sceneDone?'Scene studied ✓':'Mark scene studied'}</button><span>{completed.length}/{ORDERED.length} scenes on this device</span><Link to="/islam/learn/study-level-5">Level 5 certification →</Link></div>
                  {progressError ? <p className="pws-progress-message is-error" role="alert">{progressError}</p> : sceneDoneNotice ? <p className="pws-progress-message" role="status">{sceneDoneNotice}</p> : null}
                </div>
              )}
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
        {creditsOpen && (
          <motion.div className="pws-credits-backdrop" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={()=>setCreditsOpen(false)}>
            <motion.section className="pws-credits" initial={{opacity:0,y:18,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:10}} onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="pws-credits-title">
              <header><div><span>CREDITS & SOURCES</span><h2 id="pws-credits-title">A shared world, openly credited</h2></div><button type="button" onClick={()=>setCreditsOpen(false)} aria-label="Close credits"><Icon name="close" size={18}/></button></header>
              <p>Models, sounds, fonts + generated art; story sources are labelled <strong>[Q] Qur'an · [H] Hadith · [T] Tradition</strong>. Unknown licences are shown honestly for verification.</p>
              {creditsLoading ? <div className="pws-credits-loading" role="status">Loading credits…</div> : creditsError ? <p role="alert">{creditsError}</p> : <ul>{credits.map((c,i)=><li key={`${c.type}-${c.name}-${i}`}><span className="pws-credit-type">{c.type}</span><div><strong>{c.name}</strong><small>{c.source || 'Source not documented in repo'}</small><em>{c.license || 'Licence to verify'}</em>{c.notes ? <p>{c.notes}</p> : null}</div>{c.ai_generated===true ? <b>AI generated</b> : c.ai_generated===false ? <b>Not AI generated</b> : <b>Origin check</b>}</li>)}</ul>}
              <section className="pws-story-source"><h3>Story source hierarchy</h3><p>Qur'an first; authentic hadith; labelled tradition; scholarly/history notes. No story detail is silently promoted to revelation. Original wording, not copied reference-site text.</p><Link to="/islam/sources" onClick={()=>setCreditsOpen(false)}>Open Islam sources →</Link></section>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showIntro && ready && (
          <motion.div
            className="pws-intro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}>
            <motion.span className="pws-intro-eyebrow" initial={{letterSpacing:'0.5em',opacity:0}} animate={{letterSpacing:'.22em',opacity:1}} transition={{duration:1.6,delay:.2}}>QISAS AL-ANBIYA · SEED TO TREE</motion.span>
            <motion.h2 initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:1.2,delay:.5}}>The tree remembers <span dir="rtl">قصص الأنبياء</span></motion.h2>
            <motion.p initial={{opacity:0}} animate={{opacity:1}} transition={{duration:1.2,delay:1.1}}>Twenty-five branches, one root. Touch a prophet and the world bends.</motion.p>
            <motion.span className="pws-intro-seed" aria-hidden="true" /> 
            <button type="button" className="pws-intro-skip" onClick={(e)=>{e.stopPropagation();skipIntro();}}>Skip</button>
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
    </div>
    </MotionConfig>,
    document.body
  )
}
