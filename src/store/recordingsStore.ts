import { mediaCache, createRevision } from './sync'
import { dataBackend } from '@/repositories'
import { create } from 'zustand'
import type { RecordingMedia } from '@/repositories/types'
import type { Recording } from '@/types'
import { safeRevokeObjectUrl } from '@/storage/blobStore'
import { getRecordingRepository } from '@/repositories'

type RecordingsState = {
  recordings: Recording[]
  mediaByRecordingId: Record<string, RecordingMedia>
  reset: () => void
  initialized: boolean
  init: () => Promise<void>
  addRecordingFromBlob: (input: {
    pieceId: string
    pieceTitleSnapshot: string
    blob: Blob
    mimeType: string
    durationSec: number
  }) => Promise<string>
  removeRecording: (recordingId: string) => Promise<void>
  removeRecordingsByPieceId: (pieceId: string) => Promise<void>
}

const recordingRepository = getRecordingRepository()

const revision = createRevision()
const cache = mediaCache(recordingRepository.resolveMedia)

export const useRecordingsStore = create<RecordingsState>()((set, get) => ({
  recordings: [],
  mediaByRecordingId: {},
  initialized: false,
  reset: () => {
    revision.reset()
    cache.clear()
    for (const media of Object.values(get().mediaByRecordingId)) {
      for (const url of Object.values(media)) safeRevokeObjectUrl(url)
    }
    set({ initialized: false, recordings: [], mediaByRecordingId: {} })
  },
  init: async () => {
    const current = revision.read()
    const recordings = await recordingRepository.list()
    if (!current()) return
    let missing = false
    const nextMedia: Record<string, RecordingMedia> = {}
    for (const recording of recordings) {
      if (!current()) return
      try {
        nextMedia[recording.id] = await (dataBackend === 'remote' ? cache.read : recordingRepository.resolveMedia)(recording)
      } catch (error) {
        if (dataBackend !== 'remote') throw error
        missing = true
      }
    }

    if (!current()) return
    cache.prune(recordings)
    const prev = get().mediaByRecordingId
    for (const [id, media] of Object.entries(prev)) {
      const next = nextMedia[id]
      if (!next || next.audioUrl !== media.audioUrl) safeRevokeObjectUrl(media.audioUrl)
    }

    set({ recordings, mediaByRecordingId: nextMedia, initialized: true })
    if (missing) throw new Error("Some media could not be loaded")
  },
  addRecordingFromBlob: async (input) => {
    const commit = revision.write()
    const recording = await recordingRepository.createFromBlob(input)
    commit()
    const media = await (dataBackend === 'remote' ? cache.read : recordingRepository.resolveMedia)(recording)
    commit()
    const nextRecordings = [recording, ...get().recordings.filter(r => r.id !== recording.id)]
    set({
      recordings: nextRecordings,
      mediaByRecordingId: { ...get().mediaByRecordingId, [recording.id]: media },
    })
    return recording.id
  },
  removeRecording: async (recordingId) => {
    const commit = revision.write()
    await recordingRepository.remove(recordingId)
    commit()
    const prevMedia = get().mediaByRecordingId[recordingId]
    safeRevokeObjectUrl(prevMedia?.audioUrl)

    const nextRecordings = get().recordings.filter((item) => item.id !== recordingId)
    const restMedia = { ...get().mediaByRecordingId }
    delete restMedia[recordingId]

    set({
      recordings: nextRecordings,
      mediaByRecordingId: restMedia,
    })
  },
  removeRecordingsByPieceId: async (pieceId) => {
    const commit = revision.write()
    const targets = get().recordings.filter((recording) => recording.pieceId === pieceId)
    if (targets.length === 0) return

    await recordingRepository.removeByPieceId(pieceId)
    commit()

    const nextRecordings = get().recordings.filter((recording) => recording.pieceId !== pieceId)
    const restMedia = { ...get().mediaByRecordingId }
    for (const recording of targets) {
      const prevMedia = restMedia[recording.id]
      safeRevokeObjectUrl(prevMedia?.audioUrl)
      delete restMedia[recording.id]
    }

    set({
      recordings: nextRecordings,
      mediaByRecordingId: restMedia,
    })
  },
}))
