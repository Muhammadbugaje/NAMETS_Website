import { createClient } from '@supabase/supabase-js'
import { config, supabaseConfigured } from './config'

// null when the deployment has no Supabase env yet (pages degrade gracefully)
export const supabase = supabaseConfigured
  ? createClient(config.supabaseUrl, config.supabaseAnonKey)
  : null

export async function accessToken(): Promise<string | null> {
  if (supabase) {
    const { data } = await supabase.auth.getSession()
    if (data.session?.access_token) return data.session.access_token
  }
  // NAMETS-native accounts (registered via the Django API) use our own token.
  try { return localStorage.getItem('namets.djangoToken') } catch { return null }
}
