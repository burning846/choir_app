import { describe, expect, it } from 'vitest'
import { RemoteConfigurationError } from '@/repositories/remote/shared'
import { requireRemoteConfig, resolveRemoteConfig } from '@/repositories/remote/config'

describe('remote config', () => {
  it('returns null when Supabase config is missing', () => {
    expect(resolveRemoteConfig({})).toBeNull()
  })

  it('normalizes configured values', () => {
    expect(
      resolveRemoteConfig({
        VITE_SUPABASE_URL: ' https://example.supabase.co ',
        VITE_SUPABASE_PUBLISHABLE_KEY: ' publishable-key ',
      }),
    ).toEqual({
      supabaseUrl: 'https://example.supabase.co',
      supabaseKey: 'publishable-key',
    })
  })

  it('falls back to legacy anon key when publishable key is absent', () => {
    expect(
      resolveRemoteConfig({
        VITE_SUPABASE_URL: 'https://example.supabase.co',
        VITE_SUPABASE_ANON_KEY: ' legacy-anon-key ',
      }),
    ).toEqual({
      supabaseUrl: 'https://example.supabase.co',
      supabaseKey: 'legacy-anon-key',
    })
  })

  it('throws when remote backend is selected without complete Supabase config', () => {
    expect(() =>
      resolveRemoteConfig({
        VITE_SUPABASE_URL: 'https://example.supabase.co',
      }),
    ).toThrow(RemoteConfigurationError)

    expect(() => requireRemoteConfig({})).toThrow(RemoteConfigurationError)
  })
})

it('requires HTTPS outside local development', () => {
  const config = (url: string) => resolveRemoteConfig({VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: 'public'})
  expect(() => config('http://example.com')).toThrow(RemoteConfigurationError)
  expect(config('http://127.0.0.1:54321')).toBeTruthy()
})
