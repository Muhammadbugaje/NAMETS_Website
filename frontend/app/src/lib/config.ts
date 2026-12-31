export interface LoaderConfig {
  enabled: boolean
  style: 'cube' | 'sweep'
  speed: number
  /** Adapt the animation timing to measured network latency. */
  adaptive: boolean
  /** Latency (ms) at or below which the connection is treated as fast. */
  fastMs: number
  /** Latency (ms) at or above which the connection is treated as slow. */
  slowMs: number
  /** Base loader hold (seconds at 100% speed) on a fast network. */
  fastSeconds: number
  /** Base loader hold (seconds at 100% speed) on a slow network. */
  slowSeconds: number
}

/** Session flag: homepage boot animation runs once per browser tab. */
export const BOOT_PLAYED_KEY = 'namets:bootPlayed'

export interface AppConfig {
  supabaseUrl: string
  supabaseAnonKey: string
  /** Canonical public HTTPS origin of the deployed site (no trailing slash).
   *  Auth emails (signup confirmation, password reset, OAuth) must link here —
   *  never localhost — even when the user happens to be browsing on a dev host. */
  publicOrigin?: string
  /** Homepage boot animation, configured by superadmins in Site Settings. */
  loader?: Partial<LoaderConfig>
}

declare global {
  interface Window {
    NAMETS_CONFIG?: AppConfig
  }
}

// Ensure publicOrigin always has a value - fallback to current origin
const fallbackOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://namets-web.muhammad-iliyasu2348.workers.dev'

export const config: AppConfig = window.NAMETS_CONFIG ?? {
  supabaseUrl: '',
  supabaseAnonKey: '',
  publicOrigin: fallbackOrigin,
}

export const supabaseConfigured = Boolean(
  config.supabaseUrl && config.supabaseAnonKey,
)

/** Effective homepage loader settings with safe defaults. */
export function loaderConfig(): LoaderConfig {
  const raw = config.loader || {}
  const style = raw.style === 'sweep' ? 'sweep' : 'cube'
  const speedNum = Number(raw.speed)
  const speed = Number.isFinite(speedNum) ? Math.max(50, Math.min(200, speedNum)) : 100
  const num = (value: unknown, fallback: number, min: number, max: number) => {
    const n = Number(value)
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
  }
  const fastMs = Math.round(num(raw.fastMs, 150, 20, 5000))
  const slowMs = Math.round(num(raw.slowMs, 600, fastMs + 40, 10000))
  return {
    enabled: raw.enabled !== false,
    style,
    speed,
    adaptive: raw.adaptive !== false,
    fastMs,
    slowMs: Math.max(slowMs, fastMs + 40),
    fastSeconds: num(raw.fastSeconds, 2.2, 0.9, 6),
    slowSeconds: num(raw.slowSeconds, 3.8, 0.9, 6),
  }
}

/** Baseline hold in seconds at 100% speed (preserves the original formula). */
export const LOADER_BASE_SECONDS = 2.98

export interface LoaderTiming {
  /** Interpolated base hold (seconds at 100% speed). */
  seconds: number
  /** Ratio against the baseline 2.98 s hold (used for animation duration). */
  timeFactor: number
  /** Value for the CSS --nm-speed custom property. */
  cssSpeed: number
  /** Hold before the iris opens (ms), already speed- and network-scaled. */
  holdMs: number
  /** Iris exit duration (ms). */
  exitMs: number
}

/** Smoothly blend loader timing from fast/slow network thresholds.
 *  Returns the exact legacy formulas when adaptive is off or no latency is
 *  known yet. Between the thresholds we use a smoothstep so changing RTT
 *  never makes the duration jump. */
export function loaderTiming(
  cfg: LoaderConfig,
  latencyMs?: number | null,
): LoaderTiming {
  const speedScale = 100 / cfg.speed
  let seconds: number = LOADER_BASE_SECONDS
  const hasLatency = latencyMs != null && Number.isFinite(Number(latencyMs))
  if (cfg.adaptive && hasLatency) {
    const lo = cfg.fastMs
    const hi = Math.max(lo + 40, cfg.slowMs)
    const t = Math.max(0, Math.min(1, (Number(latencyMs) - lo) / (hi - lo)))
    const smooth = t * t * (3 - 2 * t)
    seconds = cfg.fastSeconds + (cfg.slowSeconds - cfg.fastSeconds) * smooth
  }
  const timeFactor = cfg.adaptive && hasLatency ? seconds / LOADER_BASE_SECONDS : 1
  const holdMs = Math.max(900, Math.min(6000, Math.round(seconds * 1000 * speedScale)))
  const exitMs = Math.max(460, Math.round(940 * speedScale * timeFactor))
  return {
    seconds,
    timeFactor,
    cssSpeed: speedScale * timeFactor,
    holdMs,
    exitMs,
  }
}

/** Quick latency hint from the Network Information API, when available. */
export function networkLatencyHint(): number | null {
  if (typeof navigator === 'undefined') return null
  const conn = (navigator as unknown as {
    connection?: { rtt?: number; effectiveType?: string; downlink?: number }
  }).connection
  if (conn) {
    const rtt = Number(conn.rtt)
    if (Number.isFinite(rtt) && rtt > 0) return Math.max(10, Math.min(5000, rtt))
    const dl = Number(conn.downlink)
    if (Number.isFinite(dl) && dl > 0) {
      // Rough RTT estimate when only downlink (Mbps) is exposed.
      if (dl < 0.5) return 900
      if (dl < 1.5) return 450
      return 90
    }
  }
  return null
}

/** Measure real round-trip latency with one tiny same-origin request.
 *  Resolves null on failure or timeout; never throws. */
export function probeNetworkLatency(timeoutMs = 900): Promise<number | null> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return Promise.resolve(null)
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  let timedOut = false
  const timer = window.setTimeout(() => {
    timedOut = true
    try { controller?.abort() } catch { /* ignore */ }
  }, timeoutMs)
  const url = `/static/images/logo/namets-mark.svg?nm_ping=${Date.now()}`
  const started = performance.now()
  // Prefer a real same-origin RTT measurement: the Network Information API is
  // only a coarse hint and is missing/inaccurate on several browsers.
  return fetch(url, {
    method: 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
    signal: controller?.signal,
  }).then((res) => {
    window.clearTimeout(timer)
    if (!res.ok) return networkLatencyHint()
    const measured = Math.max(10, Math.min(5000, Math.round(performance.now() - started)))
    const hint = networkLatencyHint()
    // If the browser's own estimate is much worse (e.g. 2G), respect it.
    return hint != null ? Math.max(measured, hint) : measured
  }).catch(() => {
    window.clearTimeout(timer)
    // A request that never finished inside the window is itself a strong slow
    // network signal, so feed the upper bound rather than falling back to fast.
    if (timedOut) return Math.max(timeoutMs, 900)
    return networkLatencyHint()
  })
}

/** True when the visitor asked for reduced motion at the OS or app level. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true
  } catch { /* ignore */ }
  const attr = document.documentElement.getAttribute('data-motion')
  return attr === 'off' || attr === 'reduced'
}

/** Public origin to use for emailed links: the configured deployment origin
 *  wins; otherwise fall back to whatever origin served this page. */
export function publicOrigin(): string {
  const configured = (config.publicOrigin || '').replace(/\/+$/, '')
  if (configured) return configured
  return window.location.origin
}

/** Absolute URL of an SPA route on the public origin, e.g. appUrl('/dashboard'). */
export function appUrl(path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${publicOrigin()}/app${clean === '/' ? '' : clean}`
}
