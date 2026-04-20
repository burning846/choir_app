export type Difficulty = 'easy' | 'medium' | 'hard'

export type FileSource =
  | {
      kind: 'remote'
      url: string
    }
  | {
      kind: 'storage'
      bucket: string
      path: string
    }
  | {
      kind: 'blob'
      key: string
    }

export type VoicePart = 'soprano' | 'alto' | 'tenor' | 'bass' | 'other'

export type Piece = {
  id: string
  title: string
  composer?: string
  difficulty: Difficulty
  voiceParts: VoicePart[]
  pdf: FileSource
  demo: FileSource
  createdAt: number
}

export type Recording = {
  id: string
  pieceId: string
  pieceTitleSnapshot: string
  durationSec: number
  mimeType: string
  audio: FileSource
  createdAt: number
}
