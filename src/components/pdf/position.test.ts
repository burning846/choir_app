import { afterEach, expect, it, vi } from 'vitest'
import { readPosition, savePosition } from './position'

afterEach(() => { vi.unstubAllGlobals() })

it('keeps separate positions for different scores and accounts', () => {
  const data = new Map()
  vi.stubGlobal('localStorage', { getItem: data.get.bind(data), setItem: data.set.bind(data) })
  const pos = { page: 4, zoom: 175, x: 0.2, y: 0.65 }
  expect(savePosition('alice:one', pos)).toBe(true)
  expect(readPosition('alice:one')).toEqual(pos)
  expect(readPosition('bob:one').page).toBe(1)
  expect(readPosition('alice:two').zoom).toBe(100)
})

it('bounds restored values and handles corrupt or unavailable storage', () => {
  const getItem = vi.fn().mockReturnValueOnce('{"page":-1,"zoom":900,"x":2,"y":-3}')
    .mockReturnValueOnce('{').mockReturnValueOnce('{"page":3}')
  vi.stubGlobal('localStorage', { getItem })
  expect(readPosition('k')).toEqual({ page: 1, zoom: 300, x: 1, y: 0 })
  expect(readPosition('k').page).toBe(1)
  expect(readPosition('k').zoom).toBe(100)
  expect(savePosition('k', readPosition('k'))).toBe(false)
})
