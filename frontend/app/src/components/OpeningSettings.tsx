import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { BrandLoader } from './NametsLoader'
import { loaderConfig } from '../lib/config'
import { SCENES, asScene, openingPrefs, saveOpeningPrefs, type OpeningPrefs, type Scene, type When } from '../lib/opening'

const TIMES: [When, string][] = [['always', 'Every visit'], ['daily', 'Once a day'], ['never', 'Never']]

/** Settings card: which opening animation plays on the home page, how fast and how often. */
export default function OpeningSettings() {
  const [prefs, setPrefs] = useState<OpeningPrefs>(openingPrefs)
  const [playing, setPlaying] = useState<Scene | null>(null)
  const [turn, setTurn] = useState(0)
  const site = loaderConfig()
  const scene = prefs.scene ?? asScene(site.style)
  const speed = prefs.speed ?? site.speed
  const change = (next: OpeningPrefs) => { const all = { ...prefs, ...next }; setPrefs(all); saveOpeningPrefs(all) }
  const play = (which = scene) => {
    const four = SCENES.slice(1).map((s) => s.value as Scene)
    setPlaying(which === 'mix' ? four[turn % 4] : which)
    setTurn(turn + 1)
  }
  useEffect(() => {
    if (!playing) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPlaying(null) }
    const t = window.setTimeout(() => setPlaying(null), 9000)
    window.addEventListener('keydown', esc)
    return () => { window.clearTimeout(t); window.removeEventListener('keydown', esc) }
  }, [playing])

  return (
    <div className="glass-card card-reveal" id="opening">
      <div className="card-body">
        <h3 className="card-title">Home page animation</h3>
        <p className="card-desc">The opening you see when the home page loads. Your choice is kept on this device straight away.</p>
        <fieldset className="choice-group">
          <legend>Scene</legend>
          <div className="op-scenes">
            {SCENES.map((s) => (
              <button key={s.value} type="button" className={`op-scene op-${s.value}${scene === s.value ? ' active' : ''}`} aria-pressed={scene === s.value}
                      onClick={() => { change({ scene: s.value }); play(s.value) }}>
                <i aria-hidden="true" /><strong>{s.label}</strong><span>{s.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <label className="op-speed">
          <span>Speed <b>{speed < 85 ? 'Calm' : speed > 130 ? 'Quick' : 'Normal'}</b></span>
          <input type="range" min={50} max={200} step={10} value={speed} onChange={(e) => change({ speed: Number(e.target.value) })} aria-valuetext={`${speed} percent`} />
        </label>
        <fieldset className="choice-group">
          <legend>How often</legend>
          <div className="segmented">
            {TIMES.map(([v, label]) => <button key={v} type="button" className={(prefs.when ?? 'always') === v ? 'active' : ''} aria-pressed={(prefs.when ?? 'always') === v} onClick={() => change({ when: v })}>{label}</button>)}
          </div>
        </fieldset>
        <button type="button" className="btn btn-primary btn-sm mt-md" onClick={() => play()}>Play it now</button>
      </div>
      {playing && createPortal(<BrandLoader key={`${playing}${turn}`} scene={playing} speed={speed} layer label="Playing the home page animation" onSkip={() => setPlaying(null)} />, document.body)}
    </div>
  )
}
