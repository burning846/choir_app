import { describe, expect, it } from 'vitest'
import { destination, loginError, readCallback } from './callback'

describe('email login', () => {
  it('handles PKCE and preserves old return paths', () => {
    expect(readCallback('?code=abc&next=%2Fadmin', '')).toEqual({ code: 'abc', next: '/admin', error: null })
    expect(readCallback('', '#code=abc').code).toBe('abc')
  })
  it('honors errors in either location before exchanging a code', () => {
    for (const [search, hash] of [['?error_code=otp_expired', ''], ['?code=abc', '#error=access_denied&error_code=otp_expired']]) {
      expect(readCallback(search, hash)).toMatchObject({code: null, error: expect.stringContaining('已使用')})
    }
  })
  it('does not accept arbitrary tokens or reflect raw errors', () => {
    expect(readCallback('', '#access_token=x').code).toBeNull()
    expect(readCallback('?error_description=private', '').error).not.toContain('private')
    expect(loginError('pkce_code_verifier_not_found')).toContain('同一浏览器')
  })
  it('limits destinations to protected routes', () => {
    for (const value of ['//example.com', '/auth/callback', '/login', null]) expect(destination(value)).toBe('/')
    expect(destination('/practice/123-abc')).toBe('/practice/123-abc')
  })
})
