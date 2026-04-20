import type { Difficulty, FileSource, Piece, Recording, VoicePart } from '@/types'

export type PieceMedia = {
  pdfUrl: string
  demoUrl: string
}

export type RecordingMedia = {
  audioUrl: string
}

export type CreatePieceInput = {
  title: string
  composer?: string
  difficulty: Difficulty
  voiceParts: VoicePart[]
  pdf: FileSource
  demo: FileSource
}

export type CreatePieceFromFilesInput = {
  title: string
  composer?: string
  difficulty: Difficulty
  voiceParts: VoicePart[]
  pdfFile: File
  demoFile: File
}

export type ReplacePieceFilesInput = {
  pieceId: string
  pdfFile?: File
  demoFile?: File
}

export type CreateRecordingFromBlobInput = {
  pieceId: string
  pieceTitleSnapshot: string
  blob: Blob
  mimeType: string
  durationSec: number
}

export type PieceRepository = {
  list: () => Promise<Piece[]>
  create: (input: CreatePieceInput) => Promise<Piece>
  createFromFiles: (input: CreatePieceFromFilesInput) => Promise<Piece>
  update: (pieceId: string, patch: Partial<Omit<Piece, 'id' | 'createdAt'>>) => Promise<Piece | null>
  replaceFiles: (input: ReplacePieceFilesInput) => Promise<Piece | null>
  remove: (pieceId: string) => Promise<void>
  resolveMedia: (piece: Piece) => Promise<PieceMedia>
}

export type RecordingRepository = {
  list: () => Promise<Recording[]>
  createFromBlob: (input: CreateRecordingFromBlobInput) => Promise<Recording>
  remove: (recordingId: string) => Promise<void>
  removeByPieceId: (pieceId: string) => Promise<void>
  resolveMedia: (recording: Recording) => Promise<RecordingMedia>
}
