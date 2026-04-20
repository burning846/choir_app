import type { FileSource, Recording } from '@/types'
import type { RecordingMedia } from '@/repositories/types'
import { deleteBlob, getBlob, putBlob } from '@/storage/blobStore'
import { loadPersistedState, savePersistedState } from '@/services/localState'

const RECORDINGS_STORAGE_KEY = 'choir_recordings_v1'

type PersistedRecordingsState = {
  recordings: Recording[]
}

function uid(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`
}

async function resolveUrl(source: FileSource) {
  if (source.kind === 'remote') return source.url
  if (source.kind === 'storage') return ''
  const blob = await getBlob(source.key)
  if (!blob) return ''
  return URL.createObjectURL(blob)
}

export function loadRecordings() {
  return loadPersistedState<PersistedRecordingsState>(RECORDINGS_STORAGE_KEY, { recordings: [] }).recordings
}

export function saveRecordings(recordings: Recording[]) {
  savePersistedState<PersistedRecordingsState>(RECORDINGS_STORAGE_KEY, { recordings })
}

export async function resolveRecordingMedia(recording: Recording): Promise<RecordingMedia> {
  const audioUrl = await resolveUrl(recording.audio)
  return { audioUrl }
}

export async function createRecordingFromBlob(input: {
  pieceId: string
  pieceTitleSnapshot: string
  blob: Blob
  mimeType: string
  durationSec: number
}) {
  const id = uid('rec')
  const key = uid('audio')
  await putBlob(key, input.blob)

  return {
    id,
    pieceId: input.pieceId,
    pieceTitleSnapshot: input.pieceTitleSnapshot,
    durationSec: input.durationSec,
    mimeType: input.mimeType,
    audio: { kind: 'blob', key },
    createdAt: Date.now(),
  } satisfies Recording
}

export async function deleteRecordingFile(recording?: Recording) {
  if (!recording) return
  if (recording.audio.kind === 'blob') await deleteBlob(recording.audio.key)
}

export async function deleteRecordingFiles(recordings: Recording[]) {
  for (const recording of recordings) {
    await deleteRecordingFile(recording)
  }
}
