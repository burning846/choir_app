import { beforeEach, expect, it, vi } from 'vitest'
import { getVersion, pathFor, publish, validateStem } from './stems'

const api = vi.hoisted(() => ({
  upload: vi.fn(), remove: vi.fn(), insert: vi.fn(), update: vi.fn(),
  eq: vi.fn(), select: vi.fn(), maybeSingle: vi.fn(),
}))
vi.mock('./config', () => ({ requireRemoteConfig: () => ({}) }))
vi.mock('./client', () => ({
  getSupabaseClient: () => ({ from: () => api, storage: { from: () => api } }),
}))
const score = 'piece-id'
const base = { revision: 'old', tracks: { S: 'old-s', T: 'old-t' } }
const file = new File(['test'], 'voice.wav', { type: 'audio/wav' })

beforeEach(() => {
  vi.resetAllMocks()
  for (const fn of [api.insert, api.update, api.eq, api.select]) fn.mockReturnValue(api)
  api.upload.mockResolvedValue({ error: null })
  api.remove.mockImplementation(async paths => ({ data: paths }))
  api.maybeSingle.mockImplementation(async () => ({
    data: api.update.mock.calls[0]?.[0] ?? api.insert.mock.calls[0]?.[0],
  }))
})

it('publishes a complete selection with one insert and no original file names in paths', async () => {
  const { version } = await publish(score, null, { S: file, B: file })
  expect(api.upload).toHaveBeenCalledTimes(2)
  expect(api.insert).toHaveBeenCalledTimes(1)
  expect(api.upload.mock.calls[0][0]).toBe(pathFor(score, 'S', version.tracks.S!))
  expect(version.tracks.A).toBeUndefined()
  expect(api.remove).not.toHaveBeenCalled()
})

it('keeps unchanged tracks, checks the revision and only retires replaced tracks', async () => {
  const { version, cleanupPending } = await publish(score, base, { S: file, B: file })
  expect(api.eq).toHaveBeenCalledWith('revision', 'old')
  expect(api.eq).toHaveBeenCalledWith('piece_id', score)
  expect(version.tracks.T).toBe('old-t')
  expect(version.tracks.S).not.toBe('old-s')
  expect(api.remove).toHaveBeenCalledWith(['piece-id/S/old-s'])
  expect(cleanupPending).toBe(false)
})

it('does not publish a partial upload', async () => {
  api.upload.mockResolvedValueOnce({}).mockResolvedValueOnce({ error: true })
  await expect(publish(score, base, { S: file, T: file })).rejects.toThrow('上传失败')
  expect(api.update).not.toHaveBeenCalled()
  expect(api.remove).toHaveBeenCalledWith([api.upload.mock.calls[0][0]])
})

it('cleans only staged paths on an optimistic concurrency conflict', async () => {
  api.maybeSingle.mockResolvedValueOnce({ data: null })
  await expect(publish(score, base, { T: file })).rejects.toThrow('刷新')
  expect(api.remove).toHaveBeenCalledWith([api.upload.mock.calls[0][0]])
})

it('distinguishes successful withdrawal from failed storage cleanup', async () => {
  api.remove.mockResolvedValueOnce({ data: [] })
  const result = await publish(score, base, { T: null })
  expect(result.version.tracks).toEqual({ S: 'old-s' })
  expect(result.cleanupPending).toBe(true)
})

it('reads only available parts', async () => {
  api.maybeSingle.mockResolvedValueOnce({ data: { revision: 'old', s: 'old-s', t: 'old-t' } })
  expect(await getVersion(score)).toEqual(base)
})

it('rejects invalid uploads before writing any files', async () => {
  expect(() => validateStem({ size: 52428801, type: 'audio/wav' } as File)).toThrow('50 MB')
  await expect(publish(score, base, { S: file, B: new File([], 'empty.wav') })).rejects.toThrow()
  expect(api.upload).not.toHaveBeenCalled()
})
