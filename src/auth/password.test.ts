import { expect, it } from 'vitest'
import { authMessage, passwordProblem, recentLogin } from './password'
import { destination } from './callback'

it('requires matching passwords without silently changing spaces', () => {
  expect(passwordProblem('1234567 ', '1234567 ')).toContain('15')
  expect(passwordProblem('a long passphrase ', 'a long passphrase')).toContain('不一致')
  expect(passwordProblem('a long passphrase ', 'a long passphrase ')).toBe('')
})
it('handles throttling and reauthentication', () => {
  expect(authMessage({status: 429}, 'login')).toContain('频繁')
  expect(authMessage({code: 'reauthentication_needed'}, 'update')).toContain('重新登录')
  expect(authMessage({code: 'invalid_credentials'}, 'login')).toContain('邮箱或密码')
})
it('allows the protected password page after email verification', () => {
  expect(destination('/password')).toBe('/password')
  expect(destination('/password//other')).toBe('/')
})

it('counts code points and limits UTF-8 bytes without truncating', () => {
  expect(passwordProblem('😀'.repeat(14), '😀'.repeat(14))).toContain('15')
  expect(passwordProblem('a'.repeat(15), 'a'.repeat(15))).toContain('重复')
  const p = '音乐'.repeat(12)
  expect(passwordProblem(p, p)).toBe('')
  expect(passwordProblem(p + 'x', p + 'x')).toContain('72')
})
it('requires a recent login, not just an access token refresh', () => {
  for (const method of ['password', 'otp', 'magiclink']) {
    expect(recentLogin([{method, timestamp: 1}], 600000)).toBe(true)
    expect(recentLogin([{method, timestamp: 1}], 601000)).toBe(false)
  }
  expect(recentLogin(['password'])).toBe(false)
  expect(recentLogin(undefined)).toBe(false)
  expect(recentLogin([{method: 'token_refresh', timestamp: 1}], 2000)).toBe(false)
})
