import type { Piece, Recording } from '@/types'
import type {
  CreatePieceInput,
  CreateRecordingFromBlobInput,
  CreatePieceFromFilesInput,
} from '@/repositories/types'
import { RemoteRepositoryError } from '@/repositories/remote/shared'

export const PIECE_PDFS_BUCKET = 'piece-pdfs'
export const PIECE_DEMOS_BUCKET = 'piece-demos'
export const RECORDINGS_BUCKET = 'recordings'

export const pieceRowSelect = 'id, title, composer, difficulty, voice_parts, pdf_path, demo_path, created_at'
export const recordingRowSelect =
  'id, piece_id, piece_title_snapshot, duration_sec, mime_type, audio_path, created_at'

export type PieceRow = {
  id: string
  title: string
  composer?: string | null
  difficulty: Piece['difficulty']
  voice_parts: Piece['voiceParts']
  pdf_path: string
  demo_path: string
  created_at: string | number
}

export type RecordingRow = {
  id: string
  piece_id: string
  piece_title_snapshot: string
  duration_sec: number
  mime_type: string
  audio_path: string
  created_at: string | number
}

export type InsertPieceRowInput = {
  pieceId: string
  title: string
  composer?: string
  difficulty: Piece['difficulty']
  voiceParts: Piece['voiceParts']
  pdfPath: string
  demoPath: string
}

export type InsertRecordingRowInput = {
  recordingId: string
  pieceId: string
  pieceTitleSnapshot: string
  durationSec: number
  mimeType: string
  audioPath: string
}

function toTimestamp(value: string | number) {
  if (typeof value === 'number') return value
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function requireRemoteUrl(
  source: CreatePieceInput['pdf'] | CreatePieceInput['demo'],
  field: 'pdf' | 'demo',
) {
  if (source.kind !== 'remote') {
    throw new RemoteRepositoryError(
      `Remote piece creation requires a remote ${field} URL or createFromFiles()`,
    )
  }
  return source.url
}

export function mapPieceRow(row: PieceRow): Piece {
  return {
    id: row.id,
    title: row.title,
    composer: row.composer || undefined,
    difficulty: row.difficulty,
    voiceParts: row.voice_parts,
    pdf: { kind: 'storage', bucket: PIECE_PDFS_BUCKET, path: row.pdf_path },
    demo: { kind: 'storage', bucket: PIECE_DEMOS_BUCKET, path: row.demo_path },
    createdAt: toTimestamp(row.created_at),
  }
}

export function mapRecordingRow(row: RecordingRow): Recording {
  return {
    id: row.id,
    pieceId: row.piece_id,
    pieceTitleSnapshot: row.piece_title_snapshot,
    durationSec: row.duration_sec,
    mimeType: row.mime_type,
    audio: { kind: 'storage', bucket: RECORDINGS_BUCKET, path: row.audio_path },
    createdAt: toTimestamp(row.created_at),
  }
}

export function toPieceInsertRow(input: InsertPieceRowInput) {
  return {
    id: input.pieceId,
    title: input.title,
    composer: input.composer ?? null,
    difficulty: input.difficulty,
    voice_parts: input.voiceParts,
    pdf_path: input.pdfPath,
    demo_path: input.demoPath,
  }
}

export function toPiecePatchPayload(patch: Partial<Omit<Piece, 'id' | 'createdAt'>>) {
  const payload: Record<string, unknown> = {}
  if ('title' in patch) payload.title = patch.title
  if ('composer' in patch) payload.composer = patch.composer ?? null
  if ('difficulty' in patch) payload.difficulty = patch.difficulty
  if ('voiceParts' in patch) payload.voice_parts = patch.voiceParts

  if (patch.pdf) {
    requireRemoteUrl(patch.pdf, 'pdf')
    throw new RemoteRepositoryError('Use replaceFiles() to update remote piece PDF assets')
  }

  if (patch.demo) {
    requireRemoteUrl(patch.demo, 'demo')
    throw new RemoteRepositoryError('Use replaceFiles() to update remote piece demo assets')
  }

  return payload
}

export function toPieceCreatePayload(input: CreatePieceInput) {
  return {
    title: input.title,
    composer: input.composer ?? null,
    difficulty: input.difficulty,
    voice_parts: input.voiceParts,
    pdf_url: requireRemoteUrl(input.pdf, 'pdf'),
    demo_url: requireRemoteUrl(input.demo, 'demo'),
  }
}

export function toPieceFilesFormData(input: CreatePieceFromFilesInput) {
  const formData = new FormData()
  formData.set('title', input.title)
  if (input.composer) formData.set('composer', input.composer)
  formData.set('difficulty', input.difficulty)
  formData.set('voice_parts', JSON.stringify(input.voiceParts))
  formData.set('pdf', input.pdfFile)
  formData.set('demo', input.demoFile)
  return formData
}

export function toRecordingInsertRow(input: InsertRecordingRowInput) {
  return {
    id: input.recordingId,
    piece_id: input.pieceId,
    piece_title_snapshot: input.pieceTitleSnapshot,
    duration_sec: input.durationSec,
    mime_type: input.mimeType,
    audio_path: input.audioPath,
  }
}

export function toRecordingBlobFormData(input: CreateRecordingFromBlobInput) {
  const formData = new FormData()
  formData.set('piece_id', input.pieceId)
  formData.set('piece_title_snapshot', input.pieceTitleSnapshot)
  formData.set('duration_sec', String(input.durationSec))
  formData.set('mime_type', input.mimeType)
  formData.set('audio', input.blob, `recording.${input.mimeType.split('/')[1] || 'webm'}`)
  return formData
}
