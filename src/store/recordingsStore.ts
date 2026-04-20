import { create } from 'zustand'
import type { RecordingMedia } from '@/repositories/types'
import type { Recording } from '@/types'
import { safeRevokeObjectUrl } from '@/storage/blobStore'
import { getRecordingRepository } from '@/repositories'

type RecordingsState = {
  recordings: Recording[]
  mediaByRecordingId: Record<string, RecordingMedia>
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

export const useRecordingsStore = create<RecordingsState>()((set, get) => ({
  recordings: [],
  mediaByRecordingId: {},
  initialized: false,
  init: async () => {
    const recordings = await recordingRepository.list()
    const nextMedia: Record<string, RecordingMedia> = {}
    for (const recording of recordings) {
      const media = await recordingRepository.resolveMedia(recording)
      nextMedia[recording.id] = media
    }

    const prev = get().mediaByRecordingId
    for (const [id, media] of Object.entries(prev)) {
      const next = nextMedia[id]
      if (!next || next.audioUrl !== media.audioUrl) safeRevokeObjectUrl(media.audioUrl)
    }

    set({ recordings, mediaByRecordingId: nextMedia, initialized: true })
  },
  addRecordingFromBlob: async (input) => {
    const recording = await recordingRepository.createFromBlob(input)
    const nextRecordings = [recording, ...get().recordings]

    const media = await recordingRepository.resolveMedia(recording)
    set({
      recordings: nextRecordings,
      mediaByRecordingId: { ...get().mediaByRecordingId, [recording.id]: media },
    })
    return recording.id
  },
  removeRecording: async (recordingId) => {
    await recordingRepository.remove(recordingId)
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
    const targets = get().recordings.filter((recording) => recording.pieceId === pieceId)
    if (targets.length === 0) return

    await recordingRepository.removeByPieceId(pieceId)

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
