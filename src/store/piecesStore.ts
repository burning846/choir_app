import { mediaCache, createRevision } from './sync'
import { dataBackend } from '@/repositories'
import { create } from 'zustand'
import type { PieceMedia } from '@/repositories/types'
import type { Piece, VoicePart, Difficulty, FileSource } from '@/types'
import { safeRevokeObjectUrl } from '@/storage/blobStore'
import { getPieceRepository } from '@/repositories'
import { useRecordingsStore } from '@/store/recordingsStore'

type PiecesState = {
  pieces: Piece[]
  mediaByPieceId: Record<string, PieceMedia>
  reset: () => void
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

const revision = createRevision()
const cache = mediaCache(pieceRepository.resolveMedia)

export const usePiecesStore = create<PiecesState>()((set, get) => ({
  pieces: [],
  mediaByPieceId: {},
  initialized: false,
  reset: () => {
    revision.reset()
    cache.clear()
    for (const media of Object.values(get().mediaByPieceId)) {
      for (const url of Object.values(media)) safeRevokeObjectUrl(url)
    }
    set({ initialized: false, pieces: [], mediaByPieceId: {} })
  },
  init: async () => {
    const current = revision.read()
    const rows = await pieceRepository.list()
    const previous = new Map(get().pieces.map(piece => [piece.id, piece]))
    // Keep editor drafts intact when polling returns unchanged rows.
    const pieces = rows.map(row => {
      const existing = previous.get(row.id)
      return existing && JSON.stringify(existing) === JSON.stringify(row) ? existing : row
    })
    if (!current()) return
    let missing = false
    const nextMedia: Record<string, PieceMedia> = {}
    for (const piece of pieces) {
      if (!current()) return
      try {
        nextMedia[piece.id] = await (dataBackend === 'remote' ? cache.read : pieceRepository.resolveMedia)(piece)
      } catch (error) {
        if (dataBackend !== 'remote') throw error
        missing = true
      }
    }

    if (!current()) return
    cache.prune(pieces)
    const prev = get().mediaByPieceId
    for (const [id, media] of Object.entries(prev)) {
      const next = nextMedia[id]
      if (!next || next.pdfUrl !== media.pdfUrl) safeRevokeObjectUrl(media.pdfUrl)
      if (!next || next.demoUrl !== media.demoUrl) safeRevokeObjectUrl(media.demoUrl)
    }

    set({ pieces, mediaByPieceId: nextMedia, initialized: true })
    if (missing) throw new Error("Some media could not be loaded")
  },
  seedIfEmpty: async () => {
    await get().init()
  },
  addPiece: async (input) => {
    const commit = revision.write()
    const piece = await pieceRepository.create(input)
    commit()
    const media = await (dataBackend === 'remote' ? cache.read : pieceRepository.resolveMedia)(piece)
    commit()
    const nextPieces = [piece, ...get().pieces.filter(p => p.id !== piece.id)]
    set({
      pieces: nextPieces,
      mediaByPieceId: { ...get().mediaByPieceId, [piece.id]: media },
    })
    return piece.id
  },
  addPieceFromFiles: async (input) => {
    const commit = revision.write()
    const piece = await pieceRepository.createFromFiles(input)
    commit()
    const media = await (dataBackend === 'remote' ? cache.read : pieceRepository.resolveMedia)(piece)
    commit()
    const nextPieces = [piece, ...get().pieces.filter(p => p.id !== piece.id)]
    set({
      pieces: nextPieces,
      mediaByPieceId: { ...get().mediaByPieceId, [piece.id]: media },
    })
    return piece.id
  },
  updatePiece: async (pieceId, patch) => {
    const commit = revision.write()
    const nextPiece = await pieceRepository.update(pieceId, patch)
    if (!nextPiece) return

    commit()
    const media = await (dataBackend === 'remote' ? cache.read : pieceRepository.resolveMedia)(nextPiece)
    commit()
    const nextPieces = get().pieces.map((piece) => (piece.id === pieceId ? nextPiece : piece))
    const prevMedia = get().mediaByPieceId[pieceId]
    safeRevokeObjectUrl(prevMedia?.pdfUrl)
    safeRevokeObjectUrl(prevMedia?.demoUrl)

    set({
      pieces: nextPieces,
      mediaByPieceId: { ...get().mediaByPieceId, [pieceId]: media },
    })
  },
  replacePieceFiles: async ({ pieceId, pdfFile, demoFile }) => {
    const commit = revision.write()
    const nextPiece = await pieceRepository.replaceFiles({ pieceId, pdfFile, demoFile })
    if (!nextPiece) return

    commit()
    const media = await (dataBackend === 'remote' ? cache.read : pieceRepository.resolveMedia)(nextPiece)
    commit()
    const nextPieces = get().pieces.map((piece) => (piece.id === pieceId ? nextPiece : piece))
    const prevMedia = get().mediaByPieceId[pieceId]
    safeRevokeObjectUrl(prevMedia?.pdfUrl)
    safeRevokeObjectUrl(prevMedia?.demoUrl)

    set({
      pieces: nextPieces,
      mediaByPieceId: { ...get().mediaByPieceId, [pieceId]: media },
    })
  },
  removePiece: async (pieceId) => {
    const commit = revision.write()
    await pieceRepository.remove(pieceId)
    commit()
    if (dataBackend === 'local') {
      await useRecordingsStore.getState().init()
      commit()
      await useRecordingsStore.getState().removeRecordingsByPieceId(pieceId)
    } else {
      await useRecordingsStore.getState().init()
    }
    commit()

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
