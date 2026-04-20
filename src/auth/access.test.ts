import { describe, expect, it } from 'vitest'
import { hasRequiredRole, normalizeAppRole, normalizeEmail } from '@/auth/access'

describe('auth access helpers', () => {
  it('normalizes emails for permission matching', () => {
    expect(normalizeEmail(' Choir@Example.com ')).toBe('choir@example.com')
    expect(normalizeEmail('')).toBe('')
    expect(normalizeEmail(undefined)).toBe('')
  })

  it('accepts only supported app roles', () => {
    expect(normalizeAppRole('member')).toBe('member')
    expect(normalizeAppRole('admin')).toBe('admin')
    expect(normalizeAppRole('owner')).toBeNull()
  })

  it('compares roles by privilege level', () => {
    expect(hasRequiredRole('member', 'member')).toBe(true)
    expect(hasRequiredRole('member', 'admin')).toBe(false)
    expect(hasRequiredRole('admin', 'member')).toBe(true)
  })
})
