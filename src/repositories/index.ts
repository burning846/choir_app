import { localPieceRepository } from '@/repositories/local/piecesRepository'
import { localRecordingRepository } from '@/repositories/local/recordingsRepository'
import { remotePieceRepository } from '@/repositories/remote/piecesRepository'
import { remoteRecordingRepository } from '@/repositories/remote/recordingsRepository'
import type { PieceRepository, RecordingRepository } from '@/repositories/types'

export type DataBackend = 'local' | 'remote'

export function resolveDataBackend(raw?: string): DataBackend {
  return raw === 'remote' ? 'remote' : 'local'
}

export const dataBackend = resolveDataBackend(import.meta.env.VITE_DATA_BACKEND)

export function getPieceRepository(): PieceRepository {
  return dataBackend === 'remote' ? remotePieceRepository : localPieceRepository
}

export function getRecordingRepository(): RecordingRepository {
  return dataBackend === 'remote' ? remoteRecordingRepository : localRecordingRepository
}
