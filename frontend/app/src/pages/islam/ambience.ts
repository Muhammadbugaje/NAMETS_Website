/**
 * Procedural ambience for the Prophets experience.
 *
 * No audio files, no network: every soundscape is synthesised with the Web
 * Audio API, so it loads instantly and loops forever. Each environment has a
 * small layer stack (wind, water, rain, fire, night, cave, courtyard) and a
 * gentle crossfade when the story moves to a new place.
 *
 * Browsers require a gesture before audio can start, so the first call is
 * always from a click/tap.
 */

export type AmbienceKind =
  | 'garden' | 'rain' | 'sea' | 'deepsea' | 'fire' | 'desert' | 'wind'
  | 'night' | 'cave' | 'water' | 'courtyard' | 'dawn'

const STORE_KEY = 'namets:ambience'

interface Layer {
  gain: GainNode
  stop: () => void
}

function readPrefs(): { volume: number; muted: boolean } {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}')
    return {
      volume: typeof raw.volume === 'number' ? Math.min(1, Math.max(0, raw.volume)) : 0.34,
      muted: !!raw.muted,
    }
  } catch { return { volume: 0.34, muted: false } }
}

class AmbienceEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private layers: Layer[] = []
  private current: AmbienceKind | null = null
  private volume = readPrefs().volume
  private muted = readPrefs().muted
  private ducked = false
  private ambientOnly = false

  get kind(): AmbienceKind | null { return this.current }

  private ensure(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return this.ctx
    }
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctor()
    const master = ctx.createGain()
    master.gain.value = this.muted ? 0 : this.volume
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -22
    comp.knee.value = 18
    comp.ratio.value = 5
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 128
    analyser.smoothingTimeConstant = 0.82
    master.connect(comp)
    comp.connect(analyser)
    analyser.connect(ctx.destination)
    this.ctx = ctx
    this.master = master
    this.analyser = analyser
    return ctx
  }

  private noise(kind: 'white' | 'pink' | 'brown' = 'white'): AudioBuffer {
    const ctx = this.ensure()
    const length = Math.floor(ctx.sampleRate * 3)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      if (kind === 'white') data[i] = white * 0.5
      else if (kind === 'brown') {
        b0 = (b0 + 0.02 * white) / 1.02
        data[i] = b0 * 3.2
      } else {
        b0 = 0.99886 * b0 + white * 0.0555179
        b1 = 0.99332 * b1 + white * 0.0750759
        b2 = 0.969 * b2 + white * 0.153852
        b3 = 0.8665 * b3 + white * 0.3104856
        b4 = 0.55 * b4 + white * 0.5329522
        b5 = -0.7616 * b5 - white * 0.016898
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06
        b6 = white * 0.115926
      }
    }
    return buffer
  }

  private loopNoise(kind: 'white' | 'pink' | 'brown', gainValue: number, filter?: (node: AudioBufferSourceNode, ctx: AudioContext) => AudioNode): Layer {
    const ctx = this.ensure()
    const src = ctx.createBufferSource()
    src.buffer = this.noise(kind)
    src.loop = true
    const gain = ctx.createGain()
    gain.gain.value = 0
    const tail = filter ? filter(src, ctx) : src
    tail.connect(gain)
    gain.connect(this.master!)
    src.start()
    return {
      gain,
      stop: () => {
        try { src.stop() } catch { /* already stopped */ }
        src.disconnect()
        gain.disconnect()
      },
    }
  }

  private osc(freq: number, gainValue: number, type: OscillatorType = 'sine'): { osc: OscillatorNode; gain: GainNode; stop: () => void } {
    const ctx = this.ensure()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.value = gainValue
    osc.connect(gain)
    gain.connect(this.master!)
    osc.start()
    return {
      osc, gain,
      stop: () => { try { osc.stop() } catch { /* already stopped */ } osc.disconnect(); gain.disconnect() },
    }
  }

  private reverb(): ConvolverNode {
    const ctx = this.ensure()
    const len = Math.floor(ctx.sampleRate * 2.4)
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.7)
    }
    const conv = ctx.createConvolver()
    conv.buffer = buffer
    return conv
  }

  private burst(at: number, freq: number, q: number, dur: number, level: number, type: BiquadFilterType = 'bandpass', bufferKind: 'white' | 'pink' = 'white'): void {
    const ctx = this.ensure()
    const src = ctx.createBufferSource()
    src.buffer = this.noise(bufferKind)
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    src.connect(filter); filter.connect(gain); gain.connect(this.master!)
    src.start(at, Math.random() * 2, dur + 0.05)
    src.stop(at + dur + 0.06)
  }

  private chirp(at: number, base: number, level = 0.05): void {
    const ctx = this.ensure()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(base, at)
    osc.frequency.exponentialRampToValueAtTime(base * 1.55, at + 0.06)
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, at + 0.13)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level, at + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18)
    osc.connect(gain); gain.connect(this.master!)
    osc.start(at); osc.stop(at + 0.2)
  }

  private schedule(fn: () => void, minMs: number, maxMs: number): () => void {
    let timer = 0
    const run = () => {
      fn()
      timer = window.setTimeout(run, minMs + Math.random() * (maxMs - minMs))
    }
    timer = window.setTimeout(run, 400 + Math.random() * 1200)
    return () => window.clearTimeout(timer)
  }

  private fade(layer: Layer, to: number, seconds: number, then?: () => void): void {
    const ctx = this.ensure()
    const now = ctx.currentTime
    layer.gain.gain.cancelScheduledValues(now)
    layer.gain.gain.setValueAtTime(Math.max(0.0001, layer.gain.gain.value), now)
    layer.gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, to), now + seconds)
    if (then) window.setTimeout(then, seconds * 1000 + 30)
  }

  private build(kind: AmbienceKind): Layer[] {
    const ctx = this.ensure()
    const layers: Layer[] = []
    const add = (l: Layer, level: number, seconds = 2.8) => {
      layers.push(l)
      this.fade(l, level, seconds)
    }
    const wind = (level: number, freq = 520) => {
      const l = this.loopNoise('pink', level, (src, c) => {
        const bp = c.createBiquadFilter()
        bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.55
        const lfo = c.createOscillator(); const lg = c.createGain()
        lfo.frequency.value = 0.055 + Math.random() * 0.04
        lg.gain.value = freq * 0.45
        lfo.connect(lg); lg.connect(bp.frequency); lfo.start()
        src.connect(bp)
        return bp
      })
      return l
    }

    switch (kind) {
      case 'rain': {
        add(this.loopNoise('white', 0.12, (src, c) => {
          const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900
          src.connect(hp); return hp
        }), 0.12)
        add(this.loopNoise('brown', 0.15, (src, c) => {
          const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260
          src.connect(lp); return lp
        }), 0.14)
        add(this.loopNoise('white', 0.04, (src, c) => {
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.7
          src.connect(bp); return bp
        }), 0.035)
        const drop = this.schedule(() => this.burst(ctx.currentTime + 0.02, 2400 + Math.random() * 1800, 4, 0.08, 0.035), 80, 420)
        layers.push({ gain: ctx.createGain(), stop: drop })
        break
      }
      case 'sea': {
        add(this.loopNoise('pink', 0.16, (src, c) => {
          const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620
          const lfo = c.createOscillator(); const lg = c.createGain()
          lfo.frequency.value = 0.085; lg.gain.value = 280
          lfo.connect(lg); lg.connect(lp.frequency); lfo.start()
          src.connect(lp); return lp
        }), 0.17, 3.2)
        add(this.loopNoise('brown', 0.12, (src, c) => {
          const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190
          src.connect(lp); return lp
        }), 0.12)
        const wave = this.schedule(() => this.burst(ctx.currentTime + 0.05, 900, 0.8, 1.1, 0.055, 'lowpass'), 2400, 5200)
        layers.push({ gain: ctx.createGain(), stop: wave })
        break
      }
      case 'deepsea': {
        add(this.loopNoise('brown', 0.2, (src, c) => {
          const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180
          src.connect(lp); return lp
        }), 0.18)
        const drone = this.osc(52, 0.025, 'sine')
        layers.push({ gain: drone.gain, stop: drone.stop })
        add(this.loopNoise('pink', 0.05, (src, c) => {
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.2
          src.connect(bp); return bp
        }), 0.045)
        const bubbles = this.schedule(() => this.chirp(ctx.currentTime + 0.02, 500 + Math.random() * 500, 0.02), 900, 3200)
        layers.push({ gain: ctx.createGain(), stop: bubbles })
        break
      }
      case 'fire': {
        add(this.loopNoise('brown', 0.2, (src, c) => {
          const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 460
          src.connect(lp); return lp
        }), 0.17)
        add(this.loopNoise('white', 0.055, (src, c) => {
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.8
          src.connect(bp); return bp
        }), 0.05)
        const crackle = this.schedule(() => this.burst(ctx.currentTime + 0.01, 700 + Math.random() * 2400, 2.5, 0.05 + Math.random() * 0.08, 0.06), 70, 500)
        layers.push({ gain: ctx.createGain(), stop: crackle })
        break
      }
      case 'desert': {
        add(wind(0.13, 380), 0.13)
        add(this.loopNoise('white', 0.025, (src, c) => {
          const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600
          src.connect(hp); return hp
        }), 0.02)
        const whistle = this.schedule(() => this.burst(ctx.currentTime + 0.03, 1100 + Math.random() * 500, 7, 0.9, 0.018), 4200, 9000)
        layers.push({ gain: ctx.createGain(), stop: whistle })
        break
      }
      case 'night': {
        add(wind(0.075, 460), 0.07)
        const crickets = this.schedule(() => {
          const at = ctx.currentTime + 0.02
          for (let i = 0; i < 3; i++) {
            const o = ctx.createOscillator(); const g = ctx.createGain()
            o.type = 'sine'; o.frequency.value = 3900 + Math.random() * 700
            g.gain.setValueAtTime(0.0001, at + i * 0.06)
            g.gain.exponentialRampToValueAtTime(0.012, at + i * 0.06 + 0.012)
            g.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.06 + 0.05)
            o.connect(g); g.connect(this.master!)
            o.start(at + i * 0.06); o.stop(at + i * 0.06 + 0.07)
          }
        }, 700, 2100)
        layers.push({ gain: ctx.createGain(), stop: crickets })
        break
      }
      case 'cave': {
        const conv = this.reverb()
        const convGain = ctx.createGain(); convGain.gain.value = 0.35
        conv.connect(convGain); convGain.connect(this.master!)
        const drone = this.osc(58, 0.03, 'sine')
        layers.push({ gain: drone.gain, stop: drone.stop })
        const drip = this.schedule(() => {
          const at = ctx.currentTime + 0.02
          const o = ctx.createOscillator(); const g = ctx.createGain()
          o.type = 'sine'; o.frequency.setValueAtTime(1400, at)
          o.frequency.exponentialRampToValueAtTime(500, at + 0.12)
          g.gain.setValueAtTime(0.0001, at)
          g.gain.exponentialRampToValueAtTime(0.04, at + 0.01)
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.4)
          o.connect(g); g.connect(conv); g.connect(this.master!)
          o.start(at); o.stop(at + 0.45)
        }, 2200, 6000)
        layers.push({ gain: ctx.createGain(), stop: drip })
        break
      }
      case 'water': {
        add(this.loopNoise('pink', 0.12, (src, c) => {
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.5
          src.connect(bp); return bp
        }), 0.12)
        add(this.loopNoise('brown', 0.06, (src, c) => {
          const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240
          src.connect(lp); return lp
        }), 0.05)
        const drops = this.schedule(() => this.chirp(ctx.currentTime + 0.02, 900 + Math.random() * 900, 0.02), 500, 1900)
        layers.push({ gain: ctx.createGain(), stop: drops })
        break
      }
      case 'courtyard': {
        add(wind(0.045, 700), 0.04)
        add(this.loopNoise('pink', 0.03, (src, c) => {
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 0.8
          src.connect(bp); return bp
        }), 0.025)
        const birds = this.schedule(() => this.chirp(ctx.currentTime + 0.02, 1800 + Math.random() * 1300, 0.018), 2400, 6500)
        layers.push({ gain: ctx.createGain(), stop: birds })
        break
      }
      case 'dawn':
      case 'garden': {
        add(wind(0.06, 620), 0.055)
        add(this.loopNoise('pink', 0.035, (src, c) => {
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1250; bp.Q.value = 0.6
          src.connect(bp); return bp
        }), 0.03)
        const birds = this.schedule(() => {
          const at = ctx.currentTime + 0.02
          this.chirp(at, 1700 + Math.random() * 1500, 0.02)
          if (Math.random() > 0.45) this.chirp(at + 0.16, 2100 + Math.random() * 1200, 0.014)
        }, 1300, 4200)
        layers.push({ gain: ctx.createGain(), stop: birds })
        break
      }
      case 'wind':
      default: {
        add(wind(0.12, 470), 0.11)
        add(this.loopNoise('white', 0.018, (src, c) => {
          const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000
          src.connect(hp); return hp
        }), 0.015)
        break
      }
    }
    return layers
  }

  start(kind: AmbienceKind): void {
    if (this.current === kind && this.layers.length) return
    const ctx = this.ensure()
    const old = this.layers
    old.forEach((l) => this.fade(l, 0.0001, 1.6, l.stop))
    this.layers = []
    this.current = kind
    const layers = this.build(kind)
    this.layers = layers
    // Keep the master at the user's volume; layers carry their own balance.
    this.master!.gain.cancelScheduledValues(ctx.currentTime)
    this.master!.gain.setTargetAtTime(this.muted || this.ducked ? 0.0001 : this.volume, ctx.currentTime, 0.25)
  }

  stop(): void {
    const old = this.layers
    this.layers = []
    this.current = null
    old.forEach((l) => this.fade(l, 0.0001, 1.1, l.stop))
  }

  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v))
    this.persist()
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.muted || this.ducked ? 0.0001 : this.volume, this.ctx.currentTime, 0.2)
    }
  }

  setAmbientOnly(enabled:boolean): void { this.ambientOnly=enabled }
  isAmbientOnly(): boolean { return this.ambientOnly }

  /** A short synthesised thunder accent, scheduled by distance. Never loops Qur'an. */
  playThunder(delayMs=500): void {
    if(this.muted || this.ambientOnly || this.ducked)return
    const ctx=this.ensure();if(!this.master)return;const start=ctx.currentTime+Math.max(0,delayMs)/1000;const duration=.9
    const src=ctx.createBufferSource();src.buffer=this.noise('brown');src.playbackRate.value=.55
    const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=520;filter.Q.value=.4
    const gain=ctx.createGain();gain.gain.setValueAtTime(.0001,start);gain.gain.linearRampToValueAtTime(.55,start+.035);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);src.connect(filter);filter.connect(gain);gain.connect(this.master);src.start(start,0,duration);src.stop(start+duration);src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect()}
  }

  /** One sound from something in a story: made here out of noise and a few tones, like all the rest. */
  playSound(name: 'hiss' | 'strike' | 'knock' | 'rumble' | 'trumpet' | 'splash' | 'wave' | 'stamp', power = 1): void {
    if (this.muted || this.ambientOnly || this.ducked) return
    const ctx = this.ensure(); if (!this.master) return
    const t = ctx.currentTime + .01, out = ctx.createGain(); out.gain.value = Math.min(1.4, power) * .5; out.connect(this.master)
    let end = t
    /** Noise through a filter that moves from one pitch to another. */
    const rush = (kind: 'white' | 'brown', type: BiquadFilterType, f0: number, f1: number, q: number, rise: number, hold: number, fall: number, loud: number, at = 0) => {
      const src = ctx.createBufferSource(), fil = ctx.createBiquadFilter(), g = ctx.createGain(), a = t + at, z = a + rise + hold + fall
      src.buffer = this.noise(kind); src.loop = true; fil.type = type; fil.Q.value = q; fil.frequency.setValueAtTime(f0, a); fil.frequency.exponentialRampToValueAtTime(f1, z)
      g.gain.setValueAtTime(.0001, a); g.gain.linearRampToValueAtTime(loud, a + rise); g.gain.setValueAtTime(loud, a + rise + hold); g.gain.exponentialRampToValueAtTime(.0001, z)
      src.connect(fil); fil.connect(g); g.connect(out); src.start(a); src.stop(z + .02); end = Math.max(end, z)
    }
    const tone = (type: OscillatorType, steps: [number, number][], loud: number, dur: number, through?: number, shiver = 0) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; steps.forEach(([at, f], i) => (i ? o.frequency.exponentialRampToValueAtTime(f, t + at) : o.frequency.setValueAtTime(f, t)))
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(loud, t + Math.min(.05, dur * .2)); g.gain.setValueAtTime(loud, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur)
      if (shiver) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = 31; d.gain.value = shiver; l.connect(d); d.connect(o.frequency); l.start(t); l.stop(t + dur) }
      if (through) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = through; f.Q.value = 1.4; o.connect(f); f.connect(g) } else o.connect(g)
      g.connect(out); o.start(t); o.stop(t + dur + .02); end = Math.max(end, t + dur)
    }
    if (name === 'hiss') rush('white', 'bandpass', 5200, 3600, .8, .12, .5, .7, .55)
    else if (name === 'strike') { rush('white', 'bandpass', 3000, 700, 1, .01, .02, .2, .8); tone('sine', [[0, 130], [.2, 46]], .9, .26) }
    else if (name === 'knock') for (const [f, v] of [[210, .7], [470, .35], [760, .18]]) tone('sine', [[0, f], [.14, f * .9]], v, .16)
    else if (name === 'rumble') rush('brown', 'lowpass', 90, 240, .7, .9, 1, 1.6, 1.2)
    else if (name === 'trumpet') { const k = .92 + Math.random() * .16; for (const [d, v, f] of [[1, .3, 900], [1.012, .24, 1700], [2.01, .12, 2600]]) tone('sawtooth', [[0, 260 * k * d], [.18, 560 * k * d], [.7, 640 * k * d], [1.25, 380 * k * d]], v, 1.3, f, 34); rush('white', 'bandpass', 1500, 2400, 1.2, .05, .6, .5, .2) }
    else if (name === 'splash') { rush('white', 'lowpass', 5200, 500, .5, .015, .08, 1.3, .7); rush('white', 'bandpass', 2600, 1300, 3, .3, .2, 1, .14, .25) }
    else if (name === 'wave') { rush('brown', 'lowpass', 180, 900, .5, 1.1, .3, 1.8, 1.1); rush('white', 'lowpass', 900, 3000, .5, 1.1, .2, 1.6, .28) }
    else if (name === 'stamp') tone('sine', [[0, 74], [.22, 34]], 1, .28)
    setTimeout(() => out.disconnect(), (end - ctx.currentTime + .3) * 1000)
  }

  setMuted(m: boolean): void {
    this.muted = m
    this.persist()
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(m || this.ducked ? 0.0001 : this.volume, this.ctx.currentTime, 0.2)
    }
  }

  duck(on: boolean): void {
    this.ducked = on
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.muted || on ? 0.0001 : this.volume, this.ctx.currentTime, 0.3)
    }
  }

  getVolume(): number { return this.volume }
  isMuted(): boolean { return this.muted }

  levels(): Uint8Array {
    if (!this.analyser) return new Uint8Array(0)
    const arr = new Uint8Array(this.analyser.frequencyBinCount)
    this.analyser.getByteFrequencyData(arr)
    return arr
  }

  private persist(): void {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ volume: this.volume, muted: this.muted })) } catch { /* ignore */ }
  }
}

export const ambience = new AmbienceEngine()

export function startAmbience(kind: AmbienceKind | string | undefined): void {
  const allowed: AmbienceKind[] = ['garden', 'rain', 'sea', 'deepsea', 'fire', 'desert', 'wind', 'night', 'cave', 'water', 'courtyard', 'dawn']
  const k = (allowed.includes(kind as AmbienceKind) ? kind : 'wind') as AmbienceKind
  ambience.start(k)
}
