import type { Difficulty, FileSource, Piece, VoicePart } from '@/types'
import type { PieceMedia } from '@/repositories/types'
import { deleteBlob, getBlob, putBlob } from '@/storage/blobStore'
import { loadPersistedState, savePersistedState } from '@/services/localState'

const PIECES_STORAGE_KEY = 'choir_pieces_v1'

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

type PersistedPiecesState = {
  pieces: Piece[]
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

export function loadPieces() {
  return loadPersistedState<PersistedPiecesState>(PIECES_STORAGE_KEY, { pieces: [] }).pieces
}

export function savePieces(pieces: Piece[]) {
  savePersistedState<PersistedPiecesState>(PIECES_STORAGE_KEY, { pieces })
}

export function createSeedPieces(now = Date.now()) {
  return [
    {
      id: uid('piece'),
      title: '练习示例：合唱片段',
      composer: 'Demo',
      difficulty: 'easy',
      voiceParts: ['soprano', 'alto', 'tenor', 'bass'],
      pdf: {
        kind: 'remote',
        url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
      },
      demo: {
        kind: 'remote',
        url: 'https://cdn.jsdelivr.net/gh/anars/blank-audio@master/10-seconds-of-silence.mp3',
      },
      createdAt: now,
    },
  ] satisfies Piece[]
}

export function ensureSeedPieces(pieces: Piece[]) {
  if (pieces.length > 0) return pieces
  return createSeedPieces()
}

export function createPiece(input: CreatePieceInput): Piece {
  return {
    id: uid('piece'),
    title: input.title,
    composer: input.composer,
    difficulty: input.difficulty,
    voiceParts: input.voiceParts,
    pdf: input.pdf,
    demo: input.demo,
    createdAt: Date.now(),
  }
}

export async function createPieceFromFiles(input: CreatePieceFromFilesInput) {
  const pdfKey = uid('pdf')
  const demoKey = uid('demo')
  await putBlob(pdfKey, input.pdfFile)
  await putBlob(demoKey, input.demoFile)

  return createPiece({
    title: input.title,
    composer: input.composer,
    difficulty: input.difficulty,
    voiceParts: input.voiceParts,
    pdf: { kind: 'blob', key: pdfKey },
    demo: { kind: 'blob', key: demoKey },
  })
}

export async function resolvePieceMedia(piece: Piece): Promise<PieceMedia> {
  const pdfUrl = await resolveUrl(piece.pdf)
  const demoUrl = await resolveUrl(piece.demo)
  return { pdfUrl, demoUrl }
}

export async function replacePieceFiles(
  piece: Piece,
  input: {
    pdfFile?: File
    demoFile?: File
  },
) {
  const patch: Partial<Pick<Piece, 'pdf' | 'demo'>> = {}

  if (input.pdfFile) {
    if (piece.pdf.kind === 'blob') await deleteBlob(piece.pdf.key)
    const nextKey = uid('pdf')
    await putBlob(nextKey, input.pdfFile)
    patch.pdf = { kind: 'blob', key: nextKey }
  }

  if (input.demoFile) {
    if (piece.demo.kind === 'blob') await deleteBlob(piece.demo.key)
    const nextKey = uid('demo')
    await putBlob(nextKey, input.demoFile)
    patch.demo = { kind: 'blob', key: nextKey }
  }

  return patch
}

export async function deletePieceFiles(piece?: Piece) {
  if (!piece) return
  if (piece.pdf.kind === 'blob') await deleteBlob(piece.pdf.key)
  if (piece.demo.kind === 'blob') await deleteBlob(piece.demo.key)
}
