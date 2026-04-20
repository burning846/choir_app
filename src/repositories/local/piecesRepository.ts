import type { Piece } from '@/types'
import {
  createPiece,
  createPieceFromFiles,
  deletePieceFiles,
  ensureSeedPieces,
  loadPieces,
  replacePieceFiles,
  resolvePieceMedia,
  savePieces,
} from '@/services/piecesService'
import type { PieceRepository } from '@/repositories/types'

function findPiece(pieces: Piece[], pieceId: string) {
  return pieces.find((piece) => piece.id === pieceId) ?? null
}

export const localPieceRepository: PieceRepository = {
  list: async () => {
    const loaded = loadPieces()
    const pieces = ensureSeedPieces(loaded)
    if (pieces !== loaded) savePieces(pieces)
    return pieces
  },
  create: async (input) => {
    const piece = createPiece(input)
    savePieces([piece, ...loadPieces()])
    return piece
  },
  createFromFiles: async (input) => {
    const piece = await createPieceFromFiles(input)
    savePieces([piece, ...loadPieces()])
    return piece
  },
  update: async (pieceId, patch) => {
    const pieces = loadPieces()
    const index = pieces.findIndex((piece) => piece.id === pieceId)
    if (index < 0) return null

    const nextPieces = [...pieces]
    nextPieces[index] = { ...nextPieces[index], ...patch }
    savePieces(nextPieces)
    return nextPieces[index]
  },
  replaceFiles: async ({ pieceId, pdfFile, demoFile }) => {
    const pieces = loadPieces()
    const piece = findPiece(pieces, pieceId)
    if (!piece) return null

    const patch = await replacePieceFiles(piece, { pdfFile, demoFile })
    const nextPiece = { ...piece, ...patch }
    savePieces(pieces.map((item) => (item.id === pieceId ? nextPiece : item)))
    return nextPiece
  },
  remove: async (pieceId) => {
    const pieces = loadPieces()
    const piece = findPiece(pieces, pieceId)
    await deletePieceFiles(piece ?? undefined)
    savePieces(pieces.filter((item) => item.id !== pieceId))
  },
  resolveMedia: resolvePieceMedia,
}
