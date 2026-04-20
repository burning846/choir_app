import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { RemoteBackendConfig } from '@/repositories/remote/config'

let cachedClient: SupabaseClient | null = null
let cachedKey = ''

export function getSupabaseClient(config: RemoteBackendConfig) {
  const nextKey = `${config.supabaseUrl}::${config.supabaseKey}`
  if (cachedClient && cachedKey === nextKey) {
    return cachedClient
  }

  const isBrowser = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'

  cachedKey = nextKey
  cachedClient = createClient(config.supabaseUrl, config.supabaseKey, {
    auth: {
      autoRefreshToken: isBrowser,
      detectSessionInUrl: false,
      flowType: 'pkce',
      persistSession: isBrowser,
    },
  })
  return cachedClient
}
