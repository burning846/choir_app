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
    const userId = await getRequiredUserId()
    const rows = requireRemoteData(
      await supabase.from('recordings').select(recordingRowSelect).eq('owner_user_id', userId).order('created_at', { ascending: false }),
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

    // Owner policies look up the committed row by ID. Avoid INSERT ... RETURNING.
    const payload = toRecordingInsertRow({
      recordingId,
      pieceId: input.pieceId,
      pieceTitleSnapshot: input.pieceTitleSnapshot,
      durationSec: input.durationSec,
      mimeType: input.mimeType,
      audioPath,
    })
    const result = await supabase.from('recordings').insert(payload)
    // Transport failures may hide a successful commit. Only clean up a rejected insert.
    if (result.error && result.status >= 400 && result.status < 500) {
      await removeFiles([audioPath])
    }
    requireRemoteData(result, 'Failed to create recording row')
    const rows = requireRemoteData(
      await supabase.from('recordings').select(recordingRowSelect).eq('id', recordingId),
      'Failed to read new recording',
    ) as RecordingRow[]
    return mapRecordingRow(requireSingleRow(rows, 'Failed to read new recording'))
  },
  remove: async (recordingId) => {
    const { supabase } = getRemoteContext()
    const owner = await getRequiredUserId()
    const row = requireRemoteData(
      await supabase.from('recordings').select('audio_path').eq('id', recordingId)
        .eq('owner_user_id', owner).maybeSingle(),
      'Failed to load recording before removal',
    )
    if (!row) return
    // Storage DELETE checks ownership through the still-existing recording row.
    await removeFiles([row.audio_path])
    requireRemoteData(
      await supabase.from('recordings').delete().eq('id', recordingId)
        .eq('owner_user_id', owner).eq('audio_path', row.audio_path),
      'Failed to delete recording',
    )
  },
  removeByPieceId: async (pieceId) => {
    const { supabase } = getRemoteContext()
    const rows = requireRemoteData(
      await supabase.from('recordings').select('id').eq('piece_id', pieceId)
        .eq('owner_user_id', await getRequiredUserId()),
      'Failed to list recordings for removal',
    )
    for (const row of rows) await remoteRecordingRepository.remove(row.id)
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
