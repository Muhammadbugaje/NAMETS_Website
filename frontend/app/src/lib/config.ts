export interface AppConfig {
  supabaseUrl: string
  supabaseAnonKey: string
}

declare global {
  interface Window {
    NAMETS_CONFIG?: AppConfig
  }
}

export const config: AppConfig = window.NAMETS_CONFIG ?? {
  supabaseUrl: '',
  supabaseAnonKey: '',
}

export const supabaseConfigured = Boolean(
  config.supabaseUrl && config.supabaseAnonKey,
)
