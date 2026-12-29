export interface LoaderConfig {
  enabled: boolean
  style: 'cube' | 'sweep'
  speed: number
}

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
  return {
    enabled: raw.enabled !== false,
    style,
    speed,
  }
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
