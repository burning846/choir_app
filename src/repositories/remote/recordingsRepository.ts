import type { RecordingRepository } from '@/repositories/types'
import { getSupabaseClient } from '@/repositories/remote/client'
import { requireRemoteConfig } from '@/repositories/remote/config'
import {
  mapRecordingRow,
  recordingRowSelect,
  RECORDINGS_BUCKET,
  toRecordingInsertRow,
  type RecordingRow,
} from '@/repositories/remote/dtos'
import {
  createStorageObjectPath,
  extensionFromMimeType,
  requireRemoteData,
  requireSingleRow,
  RemoteRepositoryError,
} from '@/repositories/remote/shared'

function getRemoteContext() {
  const config = requireRemoteConfig(import.meta.env)
  return {
    config,
    supabase: getSupabaseClient(config),
  }
}

async function removeFiles(paths: string[]) {
  const { supabase } = getRemoteContext()
  const nextPaths = [...new Set(paths.filter(Boolean))]
  if (nextPaths.length === 0) return

  requireRemoteData(
    await supabase.storage.from(RECORDINGS_BUCKET).remove(nextPaths),
    'Failed to remove recording audio',
  )
}

async function getRequiredUserId() {
  const { supabase } = getRemoteContext()
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    throw new RemoteRepositoryError(`Failed to read current user: ${error.message}`)
  }
  if (!data.user) {
    throw new RemoteRepositoryError('A logged-in user is required to manage recordings')
  }
  return data.user.id
}

async function createSignedUrl(path: string) {
  const { supabase } = getRemoteContext()
  const data = requireRemoteData(
    await supabase.storage.from(RECORDINGS_BUCKET).createSignedUrl(path, 60 * 60),
    'Failed to sign recording audio',
  )

  if (!data?.signedUrl) {
    throw new RemoteRepositoryError('Failed to sign recording audio: missing signed URL')
  }

  return data.signedUrl
}

export const remoteRecordingRepository: RecordingRepository = {
  list: async () => {
    const { supabase } = getRemoteContext()
    const rows = requireRemoteData(
      await supabase.from('recordings').select(recordingRowSelect).order('created_at', { ascending: false }),
      'Failed to list recordings',
    ) as RecordingRow[]

    return rows.map(mapRecordingRow)
  },
  createFromBlob: async (input) => {
    const { supabase } = getRemoteContext()
    const recordingId = crypto.randomUUID()
    const userId = await getRequiredUserId()
    const audioPath = createStorageObjectPath(
      `${userId}/${input.pieceId}`,
      'recording',
      extensionFromMimeType(input.mimeType, 'webm'),
    )

    requireRemoteData(
      await supabase.storage.from(RECORDINGS_BUCKET).upload(audioPath, input.blob, {
        upsert: false,
        contentType: input.mimeType,
      }),
      'Failed to upload recording audio',
    )

    try {
      const rows = requireRemoteData(
        await supabase
          .from('recordings')
          .insert(
            toRecordingInsertRow({
              recordingId,
              pieceId: input.pieceId,
              pieceTitleSnapshot: input.pieceTitleSnapshot,
              durationSec: input.durationSec,
              mimeType: input.mimeType,
              audioPath,
            }),
          )
          .select(recordingRowSelect),
        'Failed to create recording row',
      ) as RecordingRow[]

      return mapRecordingRow(requireSingleRow(rows, 'Failed to create recording row'))
    } catch (error) {
      await removeFiles([audioPath])
      throw error
    }
  },
  remove: async (recordingId) => {
    const { supabase } = getRemoteContext()
    const rows = requireRemoteData(
      await supabase.from('recordings').delete().eq('id', recordingId).select(recordingRowSelect),
      'Failed to delete recording',
    ) as RecordingRow[]

    const deleted = rows[0]
    if (!deleted) return
    await removeFiles([deleted.audio_path])
  },
  removeByPieceId: async (pieceId) => {
    const { supabase } = getRemoteContext()
    const rows = requireRemoteData(
      await supabase.from('recordings').select(recordingRowSelect).eq('piece_id', pieceId),
      'Failed to load recordings before deletion',
    ) as RecordingRow[]

    if (rows.length === 0) return

    requireRemoteData(
      await supabase.from('recordings').delete().eq('piece_id', pieceId),
      'Failed to delete recordings by piece',
    )
    await removeFiles(rows.map((row) => row.audio_path))
  },
  resolveMedia: async (recording) => {
    if (recording.audio.kind !== 'storage') {
      throw new RemoteRepositoryError('Remote recordings must provide storage-backed audio references')
    }
    return {
      audioUrl: await createSignedUrl(recording.audio.path),
    }
  },
}
