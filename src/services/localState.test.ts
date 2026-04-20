import { afterEach, describe, expect, it } from 'vitest'
import { loadPersistedState, savePersistedState } from '@/services/localState'

function createStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    removeItem: (key: string) => {
      map.delete(key)
    },
  }
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window')
})

describe('localState', () => {
  it('returns fallback when window is unavailable', () => {
    expect(loadPersistedState('missing', { value: 1 })).toEqual({ value: 1 })
  })

  it('reads legacy zustand persist envelopes', () => {
    const storage = createStorage()
    storage.setItem('legacy', JSON.stringify({ state: { value: 42 }, version: 0 }))
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: storage },
      configurable: true,
    })

    expect(loadPersistedState('legacy', { value: 0 })).toEqual({ value: 42 })
  })

  it('writes data using the envelope shape', () => {
    const storage = createStorage()
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: storage },
      configurable: true,
    })

    savePersistedState('next', { value: 7 })

    expect(storage.getItem('next')).toBe(JSON.stringify({ state: { value: 7 }, version: 0 }))
    expect(loadPersistedState('next', { value: 0 })).toEqual({ value: 7 })
  })
})
