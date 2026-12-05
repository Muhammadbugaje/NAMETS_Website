import { createClient } from '@supabase/supabase-js'
import { config, supabaseConfigured } from './config'

// null when the deployment has no Supabase env yet (pages degrade gracefully)
export const supabase = supabaseConfigured
  ? createClient(config.supabaseUrl, config.supabaseAnonKey)
  : null

export async function accessToken(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}
