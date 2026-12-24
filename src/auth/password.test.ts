import { expect, it } from 'vitest'
import { authMessage, passwordProblem } from './password'
import { destination } from './callback'

it('requires matching passwords without silently changing spaces', () => {
  expect(passwordProblem('1234567 ', '1234567 ')).toContain('8')
  expect(passwordProblem('12345678 ', '12345678')).toContain('不一致')
  expect(passwordProblem('12345678 ', '12345678 ')).toBe('')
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
