import type { PieceRepository } from '@/repositories/types'
import { getSupabaseClient } from '@/repositories/remote/client'
import { requireRemoteConfig } from '@/repositories/remote/config'
import {
  mapPieceRow,
  PIECE_DEMOS_BUCKET,
  PIECE_PDFS_BUCKET,
  pieceRowSelect,
  recordingRowSelect,
  RECORDINGS_BUCKET,
  toPieceInsertRow,
  toPiecePatchPayload,
  type PieceRow,
  type RecordingRow,
} from '@/repositories/remote/dtos'
import {
  createStorageObjectPath,
  extensionFromFileName,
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

async function uploadFile(
  bucket: string,
  path: string,
  file: File,
) {
  const { supabase } = getRemoteContext()
  requireRemoteData(
    await supabase.storage.from(bucket).upload(path, file, {
      upsert: false,
      contentType: file.type || undefined,
    }),
    `Failed to upload ${bucket} asset`,
  )
}

async function createSignedUrl(bucket: string, path: string, context: string) {
  const { supabase } = getRemoteContext()
  const data = requireRemoteData(
    await supabase.storage.from(bucket).createSignedUrl(path, 60 * 60),
    context,
  )

  if (!data?.signedUrl) {
    throw new RemoteRepositoryError(`${context}: missing signed URL`)
  }

  return data.signedUrl
}

async function removeFiles(bucket: string, paths: string[]) {
  const { supabase } = getRemoteContext()
  const nextPaths = [...new Set(paths.filter(Boolean))]
  if (nextPaths.length === 0) return

  requireRemoteData(
    await supabase.storage.from(bucket).remove(nextPaths),
    `Failed to remove ${bucket} assets`,
  )
}

async function getPieceRow(pieceId: string) {
  const { supabase } = getRemoteContext()
  const rows = requireRemoteData(
    await supabase.from('pieces').select(pieceRowSelect).eq('id', pieceId).limit(1),
    'Failed to load piece',
  ) as PieceRow[]

  return rows[0] ?? null
}

async function getRecordingRowsByPieceId(pieceId: string) {
  const { supabase } = getRemoteContext()
  return requireRemoteData(
    await supabase.from('recordings').select(recordingRowSelect).eq('piece_id', pieceId),
    'Failed to load piece recordings',
  ) as RecordingRow[]
}

export const remotePieceRepository: PieceRepository = {
  list: async () => {
    const { supabase } = getRemoteContext()
    const rows = requireRemoteData(
      await supabase.from('pieces').select(pieceRowSelect).order('created_at', { ascending: false }),
      'Failed to list pieces',
    ) as PieceRow[]

    return rows.map(mapPieceRow)
  },
  create: async (input) => {
    if (input.pdf.kind !== 'remote' || input.demo.kind !== 'remote') {
      throw new RemoteRepositoryError('Supabase piece creation requires createFromFiles() for file uploads')
    }
    throw new RemoteRepositoryError('Supabase piece creation currently supports createFromFiles() only')
  },
  createFromFiles: async (input) => {
    const { supabase } = getRemoteContext()
    const pieceId = crypto.randomUUID()
    const pdfPath = createStorageObjectPath(`pieces/${pieceId}`, 'score', extensionFromFileName(input.pdfFile.name, 'pdf'))
    const demoPath = createStorageObjectPath(`pieces/${pieceId}`, 'demo', extensionFromFileName(input.demoFile.name, 'bin'))

    await uploadFile(PIECE_PDFS_BUCKET, pdfPath, input.pdfFile)
    try {
      await uploadFile(PIECE_DEMOS_BUCKET, demoPath, input.demoFile)
    } catch (error) {
      await removeFiles(PIECE_PDFS_BUCKET, [pdfPath])
      throw error
    }

    // Owner policies look up the committed row by ID. Avoid INSERT ... RETURNING.
    const payload = toPieceInsertRow({
      pieceId,
      title: input.title,
      composer: input.composer,
      difficulty: input.difficulty,
      voiceParts: input.voiceParts,
      pdfPath,
      demoPath,
    })
    const result = await supabase.from('pieces').insert(payload)
    // Transport failures may hide a successful commit. Only clean up a rejected insert.
    if (result.error && result.status >= 400 && result.status < 500) {
      await Promise.all([
        removeFiles(PIECE_PDFS_BUCKET, [pdfPath]),
        removeFiles(PIECE_DEMOS_BUCKET, [demoPath]),
      ])
    }
    requireRemoteData(result, 'Failed to create piece row')
    const rows = requireRemoteData(
      await supabase.from('pieces').select(pieceRowSelect).eq('id', pieceId),
      'Failed to read new piece',
    ) as PieceRow[]
    return mapPieceRow(requireSingleRow(rows, 'Failed to read new piece'))
  },
  update: async (pieceId, patch) => {
    const { supabase } = getRemoteContext()
    const payload = toPiecePatchPayload(patch)
    if (Object.keys(payload).length === 0) {
      const row = await getPieceRow(pieceId)
      return row ? mapPieceRow(row) : null
    }

    const rows = requireRemoteData(
      await supabase.from('pieces').update(payload).eq('id', pieceId).select(pieceRowSelect),
      'Failed to update piece',
    ) as PieceRow[]

    const row = rows[0]
    return row ? mapPieceRow(row) : null
  },
  replaceFiles: async ({ pieceId, pdfFile, demoFile }) => {
    if (!pdfFile && !demoFile) {
      throw new RemoteRepositoryError('replaceFiles requires at least one file')
    }

    const { supabase } = getRemoteContext()
    const current = await getPieceRow(pieceId)
    if (!current) return null

    const nextPdfPath = pdfFile
      ? createStorageObjectPath(`pieces/${pieceId}`, 'score', extensionFromFileName(pdfFile.name, 'pdf'))
      : current.pdf_path
    const nextDemoPath = demoFile
      ? createStorageObjectPath(`pieces/${pieceId}`, 'demo', extensionFromFileName(demoFile.name, 'bin'))
      : current.demo_path

    if (pdfFile) {
      await uploadFile(PIECE_PDFS_BUCKET, nextPdfPath, pdfFile)
    }

    try {
      if (demoFile) {
        await uploadFile(PIECE_DEMOS_BUCKET, nextDemoPath, demoFile)
      }
    } catch (error) {
      if (pdfFile) {
        await removeFiles(PIECE_PDFS_BUCKET, [nextPdfPath])
      }
      throw error
    }

    try {
      const rows = requireRemoteData(
        await supabase
          .from('pieces')
          .update({
            pdf_path: nextPdfPath,
            demo_path: nextDemoPath,
          })
          .eq('id', pieceId)
          .select(pieceRowSelect),
        'Failed to update piece files',
      ) as PieceRow[]

      if (pdfFile) {
        await removeFiles(PIECE_PDFS_BUCKET, [current.pdf_path])
      }
      if (demoFile) {
        await removeFiles(PIECE_DEMOS_BUCKET, [current.demo_path])
      }

      return mapPieceRow(requireSingleRow(rows, 'Failed to update piece files'))
    } catch (error) {
      const cleanupTasks: Promise<void>[] = []
      if (pdfFile) cleanupTasks.push(removeFiles(PIECE_PDFS_BUCKET, [nextPdfPath]))
      if (demoFile) cleanupTasks.push(removeFiles(PIECE_DEMOS_BUCKET, [nextDemoPath]))
      await Promise.all(cleanupTasks)
      throw error
    }
  },
  remove: async (pieceId) => {
    const { supabase } = getRemoteContext()
    const recordings = await getRecordingRowsByPieceId(pieceId)
    const rows = requireRemoteData(
      await supabase.from('pieces').delete().eq('id', pieceId).select(pieceRowSelect),
      'Failed to delete piece',
    ) as PieceRow[]

    const deleted = rows[0]
    if (!deleted) return

    await Promise.all([
      removeFiles(PIECE_PDFS_BUCKET, [deleted.pdf_path]),
      removeFiles(PIECE_DEMOS_BUCKET, [deleted.demo_path]),
      removeFiles(
        RECORDINGS_BUCKET,
        recordings.map((recording) => recording.audio_path),
      ),
    ])
  },
  resolveMedia: async (piece) => {
    if (piece.pdf.kind !== 'storage' || piece.demo.kind !== 'storage') {
      throw new RemoteRepositoryError('Remote pieces must provide storage-backed file references')
    }

    const [pdfUrl, demoUrl] = await Promise.all([
      createSignedUrl(piece.pdf.bucket, piece.pdf.path, 'Failed to sign piece PDF'),
      createSignedUrl(piece.demo.bucket, piece.demo.path, 'Failed to sign piece demo'),
    ])

    return {
      pdfUrl,
      demoUrl,
    }
  },
}
