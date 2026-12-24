import { RemoteConfigurationError } from '@/repositories/remote/shared'

export type RemoteBackendEnv = {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_PUBLISHABLE_KEY?: string
  VITE_SUPABASE_ANON_KEY?: string
}

export type RemoteBackendConfig = {
  supabaseUrl: string
  supabaseKey: string
}

export function resolveRemoteConfig(env: RemoteBackendEnv): RemoteBackendConfig | null {
  const supabaseUrl = env.VITE_SUPABASE_URL?.trim()
  const supabaseKey =
    env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || env.VITE_SUPABASE_ANON_KEY?.trim()

  if (!supabaseUrl && !supabaseKey) return null
  if (!supabaseUrl || !supabaseKey) {
    throw new RemoteConfigurationError(
      'VITE_DATA_BACKEND=remote requires VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY',
    )
  }

  const url = new URL(supabaseUrl)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
    throw new RemoteConfigurationError('Remote authentication requires HTTPS')
  }

  return {
    supabaseUrl,
    supabaseKey,
  }
}

export function requireRemoteConfig(env: RemoteBackendEnv): RemoteBackendConfig {
  const config = resolveRemoteConfig(env)
  if (!config) {
    throw new RemoteConfigurationError(
      'VITE_DATA_BACKEND=remote requires VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY',
    )
  }
  return config
}
