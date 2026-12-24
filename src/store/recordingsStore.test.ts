import { beforeEach, expect, it, vi } from 'vitest'
import { useRecordingsStore as store } from './recordingsStore'
import type { Recording } from '@/types'

const repo = vi.hoisted(() => ({ list: vi.fn(), resolveMedia: vi.fn() }))
vi.mock('@/repositories', () => ({
  dataBackend: 'remote',
  getRecordingRepository: () => repo,
}))

const row: Recording = {
  id: 'one', pieceId: 'p', pieceTitleSnapshot: 'test', createdAt: 1,
  audio: { kind: 'storage', bucket: 'recordings', path: 'private' },
  durationSec: 1, mimeType: 'audio/webm',
}

beforeEach(() => {
  vi.resetAllMocks()
  store.getState().reset()
  repo.resolveMedia.mockResolvedValue({ audioUrl: 'signed' })
})

it('reflects remote additions and deletions without refreshing a playing URL', async () => {
  repo.list.mockResolvedValueOnce([row]).mockResolvedValueOnce([{ ...row }]).mockResolvedValueOnce([])
  await store.getState().init()
  await store.getState().init()
  expect(repo.resolveMedia).toHaveBeenCalledTimes(1)
  expect(store.getState().mediaByRecordingId.one.audioUrl).toBe('signed')
  await store.getState().init()
  expect(store.getState().recordings).toEqual([])
  expect(store.getState().mediaByRecordingId).toEqual({})
})

it('ignores an old account response after switching users', async () => {
  repo.list.mockResolvedValueOnce([row])
  const pending = store.getState().init()
  store.getState().reset()
  await pending
  expect(store.getState().initialized).toBe(false)
  expect(repo.resolveMedia).not.toHaveBeenCalled()
})

it('leaves healthy media available and retries a missing file', async () => {
  repo.list.mockResolvedValue([row, { ...row, id: 'two' }])
  repo.resolveMedia.mockRejectedValueOnce(new Error('missing'))
  await expect(store.getState().init()).rejects.toThrow()
  expect(store.getState().mediaByRecordingId.two.audioUrl).toBe('signed')
  await store.getState().init()
  expect(store.getState().mediaByRecordingId.one.audioUrl).toBe('signed')
  expect(repo.resolveMedia).toHaveBeenCalledTimes(3)
})
