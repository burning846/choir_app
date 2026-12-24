import { afterEach, expect, it, vi } from 'vitest'
import { createRevision, mediaCache } from './sync'

afterEach(() => { vi.useRealTimers() })

it('discards old reads after a newer read or a completed write', () => {
  const revision = createRevision()
  const old = revision.read()
  const commit = revision.write()
  const current = revision.read()
  expect(old()).toBe(false)
  expect(current()).toBe(true)
  commit()
  expect(current()).toBe(false)
})

it('does not let work from a previous login repopulate the stores', () => {
  const revision = createRevision()
  const commit = revision.write()
  const valid = revision.read()
  revision.reset()
  expect(valid()).toBe(false)
  expect(commit).toThrow()
  expect(revision.read()()).toBe(true)
})

it('keeps signed media stable, refreshes before expiry and evicts removed rows', async () => {
  vi.useFakeTimers()
  let count = 0
  const cache = mediaCache(async (path: string) => path + ++count)
  expect(await cache.read('a')).toBe('a1')
  vi.advanceTimersByTime(30_000)
  expect(await cache.read('a')).toBe('a1')
  vi.advanceTimersByTime(50 * 60_000)
  expect(await cache.read('a')).toBe('a2')
  cache.prune([])
  expect(await cache.read('a')).toBe('a3')
})

it('never caches a pending URL across sign-out', async () => {
  const resolve = vi.fn(async (path: string) => path)
  const cache = mediaCache(resolve)
  const pending = cache.read('private')
  cache.clear()
  await pending
  await cache.read('private')
  expect(resolve).toHaveBeenCalledTimes(2)
})
