import { describe, expect, it } from 'vitest'
import { resolveDataBackend } from '@/repositories'

describe('resolveDataBackend', () => {
  it('defaults to local', () => {
    expect(resolveDataBackend()).toBe('local')
    expect(resolveDataBackend('')).toBe('local')
    expect(resolveDataBackend('unexpected')).toBe('local')
  })

  it('accepts remote explicitly', () => {
    expect(resolveDataBackend('remote')).toBe('remote')
  })
})
