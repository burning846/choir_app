import {
  createRecordingFromBlob,
  deleteRecordingFile,
  deleteRecordingFiles,
  loadRecordings,
  resolveRecordingMedia,
  saveRecordings,
} from '@/services/recordingsService'
import type { RecordingRepository } from '@/repositories/types'

export const localRecordingRepository: RecordingRepository = {
  list: async () => loadRecordings(),
  createFromBlob: async (input) => {
    const recording = await createRecordingFromBlob(input)
    saveRecordings([recording, ...loadRecordings()])
    return recording
  },
  remove: async (recordingId) => {
    const recordings = loadRecordings()
    const target = recordings.find((recording) => recording.id === recordingId)
    await deleteRecordingFile(target)
    saveRecordings(recordings.filter((recording) => recording.id !== recordingId))
  },
  removeByPieceId: async (pieceId) => {
    const recordings = loadRecordings()
    const targets = recordings.filter((recording) => recording.pieceId === pieceId)
    await deleteRecordingFiles(targets)
    saveRecordings(recordings.filter((recording) => recording.pieceId !== pieceId))
  },
  resolveMedia: resolveRecordingMedia,
}
