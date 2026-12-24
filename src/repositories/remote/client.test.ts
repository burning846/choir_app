import { afterEach, expect, it, vi } from 'vitest'
import { backendFetch } from './client'

afterEach(() => vi.unstubAllGlobals())

it('blocks insecure authentication and cross-origin requests before sending', () => {
  const send = vi.fn()
  vi.stubGlobal('fetch', send)
  const local = backendFetch('http://localhost:54321')
  for (const path of ['/auth/v1/token', '/auth/v1/user', '/functions/v1/password-range']) {
    expect(() => local('http://localhost:54321' + path)).toThrow()
  }
  expect(() => backendFetch('https://example.test')('https://example.test.other/auth/v1/token')).toThrow()
  expect(send).not.toHaveBeenCalled()
})

it('never follows redirects with a credential-bearing request', () => {
  const send = vi.fn()
  vi.stubGlobal('fetch', send)
  const url = 'https://example.test/auth/v1/token'
  backendFetch('https://example.test')(url, {method:'POST', redirect:'follow'})
  expect(send).toHaveBeenCalledWith(url, {method:'POST', redirect:'error'})
})
