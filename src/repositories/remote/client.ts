import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { RemoteBackendConfig } from '@/repositories/remote/config'

let cachedClient: SupabaseClient | null = null
let cachedKey = ''

export function backendFetch(origin: string): typeof fetch {
  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString())
    if (url.origin !== origin || (url.protocol !== 'https:' && /^\/(auth|functions)\//.test(url.pathname))) {
      throw new Error('登录服务需要安全连接。')
    }
    return fetch(input, { ...init, redirect: 'error' })
  }
}

export function getSupabaseClient(config: RemoteBackendConfig) {
  const nextKey = `${config.supabaseUrl}::${config.supabaseKey}`
  if (cachedClient && cachedKey === nextKey) {
    return cachedClient
  }

  const isBrowser = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'

  cachedKey = nextKey
  cachedClient = createClient(config.supabaseUrl, config.supabaseKey, {
    global: { fetch: backendFetch(new URL(config.supabaseUrl).origin) },
    auth: {
      autoRefreshToken: isBrowser,
      detectSessionInUrl: false,
      flowType: 'pkce',
      persistSession: isBrowser,
    },
  })
  return cachedClient
}
