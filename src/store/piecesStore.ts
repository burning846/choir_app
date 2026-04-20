import { create } from 'zustand'
import type { PieceMedia } from '@/repositories/types'
import type { Piece, VoicePart, Difficulty, FileSource } from '@/types'
import { safeRevokeObjectUrl } from '@/storage/blobStore'
import { getPieceRepository } from '@/repositories'
import { useRecordingsStore } from '@/store/recordingsStore'

type PiecesState = {
  pieces: Piece[]
  mediaByPieceId: Record<string, PieceMedia>
  initialized: boolean
  init: () => Promise<void>
  seedIfEmpty: () => Promise<void>
  addPiece: (input: {
    title: string
    composer?: string
    difficulty: Difficulty
    voiceParts: VoicePart[]
    pdf: FileSource
    demo: FileSource
  }) => Promise<string>
  addPieceFromFiles: (input: {
    title: string
    composer?: string
    difficulty: Difficulty
    voiceParts: VoicePart[]
    pdfFile: File
    demoFile: File
  }) => Promise<string>
  updatePiece: (pieceId: string, patch: Partial<Omit<Piece, 'id' | 'createdAt'>>) => Promise<void>
  replacePieceFiles: (input: {
    pieceId: string
    pdfFile?: File
    demoFile?: File
  }) => Promise<void>
  removePiece: (pieceId: string) => Promise<void>
}

const pieceRepository = getPieceRepository()

export const usePiecesStore = create<PiecesState>()((set, get) => ({
  pieces: [],
  mediaByPieceId: {},
  initialized: false,
  init: async () => {
    const pieces = await pieceRepository.list()
    const nextMedia: Record<string, PieceMedia> = {}
    for (const piece of pieces) {
      const media = await pieceRepository.resolveMedia(piece)
      nextMedia[piece.id] = media
    }

    const prev = get().mediaByPieceId
    for (const [id, media] of Object.entries(prev)) {
      const next = nextMedia[id]
      if (!next || next.pdfUrl !== media.pdfUrl) safeRevokeObjectUrl(media.pdfUrl)
      if (!next || next.demoUrl !== media.demoUrl) safeRevokeObjectUrl(media.demoUrl)
    }

    set({ pieces, mediaByPieceId: nextMedia, initialized: true })
  },
  seedIfEmpty: async () => {
    await get().init()
  },
  addPiece: async (input) => {
    const piece = await pieceRepository.create(input)
    const nextPieces = [piece, ...get().pieces]

    const media = await pieceRepository.resolveMedia(piece)
    set({
      pieces: nextPieces,
      mediaByPieceId: { ...get().mediaByPieceId, [piece.id]: media },
    })
    return piece.id
  },
  addPieceFromFiles: async (input) => {
    const piece = await pieceRepository.createFromFiles(input)
    const nextPieces = [piece, ...get().pieces]

    const media = await pieceRepository.resolveMedia(piece)
    set({
      pieces: nextPieces,
      mediaByPieceId: { ...get().mediaByPieceId, [piece.id]: media },
    })
    return piece.id
  },
  updatePiece: async (pieceId, patch) => {
    const nextPiece = await pieceRepository.update(pieceId, patch)
    if (!nextPiece) return

    const nextPieces = get().pieces.map((piece) => (piece.id === pieceId ? nextPiece : piece))
    const media = await pieceRepository.resolveMedia(nextPiece)
    const prevMedia = get().mediaByPieceId[pieceId]
    safeRevokeObjectUrl(prevMedia?.pdfUrl)
    safeRevokeObjectUrl(prevMedia?.demoUrl)

    set({
      pieces: nextPieces,
      mediaByPieceId: { ...get().mediaByPieceId, [pieceId]: media },
    })
  },
  replacePieceFiles: async ({ pieceId, pdfFile, demoFile }) => {
    const nextPiece = await pieceRepository.replaceFiles({ pieceId, pdfFile, demoFile })
    if (!nextPiece) return

    const nextPieces = get().pieces.map((piece) => (piece.id === pieceId ? nextPiece : piece))
    const media = await pieceRepository.resolveMedia(nextPiece)
    const prevMedia = get().mediaByPieceId[pieceId]
    safeRevokeObjectUrl(prevMedia?.pdfUrl)
    safeRevokeObjectUrl(prevMedia?.demoUrl)

    set({
      pieces: nextPieces,
      mediaByPieceId: { ...get().mediaByPieceId, [pieceId]: media },
    })
  },
  removePiece: async (pieceId) => {
    await pieceRepository.remove(pieceId)
    await useRecordingsStore.getState().init()
    await useRecordingsStore.getState().removeRecordingsByPieceId(pieceId)

    const prevMedia = get().mediaByPieceId[pieceId]
    safeRevokeObjectUrl(prevMedia?.pdfUrl)
    safeRevokeObjectUrl(prevMedia?.demoUrl)

    const nextPieces = get().pieces.filter((item) => item.id !== pieceId)
    const restMedia = { ...get().mediaByPieceId }
    delete restMedia[pieceId]

    set({
      pieces: nextPieces,
      mediaByPieceId: restMedia,
    })
  },
}))
