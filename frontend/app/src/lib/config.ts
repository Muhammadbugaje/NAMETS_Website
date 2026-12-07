export interface AppConfig {
  supabaseUrl: string
  supabaseAnonKey: string
  /** Canonical public HTTPS origin of the deployed site (no trailing slash).
   *  Auth emails (signup confirmation, password reset, OAuth) must link here —
   *  never localhost — even when the user happens to be browsing on a dev host. */
  publicOrigin?: string
}

declare global {
  interface Window {
    NAMETS_CONFIG?: AppConfig
  }
}

export const config: AppConfig = window.NAMETS_CONFIG ?? {
  supabaseUrl: '',
  supabaseAnonKey: '',
  publicOrigin: '',
}

export const supabaseConfigured = Boolean(
  config.supabaseUrl && config.supabaseAnonKey,
)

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
