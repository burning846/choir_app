import { describe, expect, it } from 'vitest'
import {
  mapPieceRow,
  mapRecordingRow,
  toPieceInsertRow,
  toPiecePatchPayload,
  toRecordingInsertRow,
} from '@/repositories/remote/dtos'
import { RemoteRepositoryError } from '@/repositories/remote/shared'

describe('remote dtos', () => {
  it('maps piece rows into domain pieces', () => {
    expect(
      mapPieceRow({
        id: 'piece_1',
        title: 'Ave Maria',
        composer: null,
        difficulty: 'medium',
        voice_parts: ['soprano', 'alto'],
        pdf_path: 'piece_1/score-1.pdf',
        demo_path: 'piece_1/demo-1.mp3',
        created_at: '2026-04-06T10:00:00.000Z',
      }),
    ).toEqual({
      id: 'piece_1',
      title: 'Ave Maria',
      composer: undefined,
      difficulty: 'medium',
      voiceParts: ['soprano', 'alto'],
      pdf: { kind: 'storage', bucket: 'piece-pdfs', path: 'piece_1/score-1.pdf' },
      demo: { kind: 'storage', bucket: 'piece-demos', path: 'piece_1/demo-1.mp3' },
      createdAt: Date.parse('2026-04-06T10:00:00.000Z'),
    })
  })

  it('maps recording rows into domain recordings', () => {
    expect(
      mapRecordingRow({
        id: 'rec_1',
        piece_id: 'piece_1',
        piece_title_snapshot: 'Ave Maria',
        duration_sec: 12,
        mime_type: 'audio/webm',
        audio_path: 'piece_1/recording-1.webm',
        created_at: 1712397600000,
      }),
    ).toEqual({
      id: 'rec_1',
      pieceId: 'piece_1',
      pieceTitleSnapshot: 'Ave Maria',
      durationSec: 12,
      mimeType: 'audio/webm',
      audio: { kind: 'storage', bucket: 'recordings', path: 'piece_1/recording-1.webm' },
      createdAt: 1712397600000,
    })
  })

  it('builds piece insert rows from storage paths', () => {
    expect(
      toPieceInsertRow({
        pieceId: 'piece_1',
        title: 'Ave Maria',
        composer: 'Bruckner',
        difficulty: 'hard',
        voiceParts: ['soprano', 'alto'],
        pdfPath: 'piece_1/score.pdf',
        demoPath: 'piece_1/demo.mp3',
      }),
    ).toEqual({
      id: 'piece_1',
      title: 'Ave Maria',
      composer: 'Bruckner',
      difficulty: 'hard',
      voice_parts: ['soprano', 'alto'],
      pdf_path: 'piece_1/score.pdf',
      demo_path: 'piece_1/demo.mp3',
    })
  })

  it('builds patch payloads with snake_case keys', () => {
    expect(
      toPiecePatchPayload({
        composer: undefined,
        voiceParts: ['tenor'],
        difficulty: 'easy',
      }),
    ).toEqual({
      composer: null,
      voice_parts: ['tenor'],
      difficulty: 'easy',
    })
  })

  it('builds recording insert rows from storage paths', () => {
    expect(
      toRecordingInsertRow({
        recordingId: 'rec_1',
        pieceId: 'piece_1',
        pieceTitleSnapshot: 'Ave Maria',
        durationSec: 18,
        mimeType: 'audio/webm',
        audioPath: 'piece_1/recording-1.webm',
      }),
    ).toEqual({
      id: 'rec_1',
      piece_id: 'piece_1',
      piece_title_snapshot: 'Ave Maria',
      duration_sec: 18,
      mime_type: 'audio/webm',
      audio_path: 'piece_1/recording-1.webm',
    })
  })

  it('rejects file patching through metadata update payloads', () => {
    expect(() =>
      toPiecePatchPayload({
        pdf: { kind: 'remote', url: 'https://cdn.example.com/a.pdf' },
      }),
    ).toThrow(RemoteRepositoryError)
  })
})
