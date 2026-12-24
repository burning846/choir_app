import { useAuth } from '@/auth/useAuth'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, FileAudio, FileText } from 'lucide-react'
import PdfFrame from '@/components/pdf/PdfFrame'
import SharedParts from '@/components/audio/SharedParts'
import DemoPlayer from '@/components/audio/DemoPlayer'
import RecorderPanel from '@/components/audio/RecorderPanel'
import MixPanel from '@/components/audio/MixPanel'
import { usePiecesStore } from '@/store/piecesStore'
import { useRecordingsStore } from '@/store/recordingsStore'
import { formatDateTime, formatDuration } from '@/utils/format'

export default function Practice() {
  const [partsMode, setPartsMode] = useState(false)
  const { user } = useAuth()
  const { pieceId } = useParams()
  const pieces = usePiecesStore((s) => s.pieces)
  const mediaByPieceId = usePiecesStore((s) => s.mediaByPieceId)
  const piecesInitialized = usePiecesStore((s) => s.initialized)
  const recordings = useRecordingsStore((s) => s.recordings)
  const mediaByRecordingId = useRecordingsStore((s) => s.mediaByRecordingId)
  const recordingsInitialized = useRecordingsStore((s) => s.initialized)
  const addRecordingFromBlob = useRecordingsStore((s) => s.addRecordingFromBlob)

  const piece = useMemo(() => pieces.find((p) => p.id === pieceId), [pieceId, pieces])
  const pieceMedia = piece ? mediaByPieceId[piece.id] : undefined

  const partsKey = JSON.stringify(['choir:satb:v1', user?.id, pieceId])
  const file = piece?.pdf
  const source = file?.kind === 'storage' ? file.path : file?.kind === 'blob' ? file.key : 'external'
  const memoryKey = JSON.stringify(['choir:score:v1', user?.id, pieceId, source])

  const pieceRecordings = useMemo(() => {
    if (!piece) return []
    return recordings
      .filter((r) => r.pieceId === piece.id)
      .map((r) => {
        const audioUrl = mediaByRecordingId[r.id]?.audioUrl || ''
        return {
          id: r.id,
          label: `${formatDateTime(r.createdAt)} · ${formatDuration(r.durationSec)}`,
          audioUrl,
        }
      })
      .filter((x) => !!x.audioUrl)
  }, [mediaByRecordingId, piece, recordings])

  if (!piecesInitialized || !recordingsInitialized) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">正在加载练习数据...</div>
      </div>
    )
  }

  if (!piece) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-700">
          曲目不存在或已被删除。
          <div className="mt-4">
            <Link to="/" className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white">
              <ArrowLeft className="h-4 w-4" />
              返回曲目列表
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <FileText className="h-4 w-4" />
            <span className="truncate">{piece.title}</span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1">
              <FileAudio className="h-3.5 w-3.5" />
              范唱 + 录音 + 混音
            </span>
            <span>·</span>
            <span>录音 {pieceRecordings.length} 条</span>
          </div>
        </div>
        <Link to="/" className="inline-flex items-center gap-2 rounded-md bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-200">
          <ArrowLeft className="h-4 w-4" />
          曲目
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <div className="h-[70vh]">
            <PdfFrame key={memoryKey} memoryKey={memoryKey} url={pieceMedia?.pdfUrl || ''} title={piece.title} />
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="space-y-2">
            <div role="group" aria-label="范唱模式" className="flex gap-1 rounded-xl bg-zinc-200/70 p-1">
              {['整曲范唱', '分声部 SATB'].map((label, index) => (
                <button key={label} aria-pressed={partsMode === Boolean(index)}
                  className={'min-h-10 flex-1 rounded-lg text-sm font-medium ' +
                    (partsMode === Boolean(index) ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600')}
                  onClick={() => setPartsMode(Boolean(index))}>{label}</button>
              ))}
            </div>
            {partsMode ? <SharedParts pieceId={piece.id} key={partsKey} storageKey={partsKey} /> :
              <DemoPlayer key={JSON.stringify([pieceId, piece.demo])} url={pieceMedia?.demoUrl || ''} />}
          </div>
          <RecorderPanel
            onSave={async ({ blob, mimeType, durationSec }) => {
              await addRecordingFromBlob({
                pieceId: piece.id,
                pieceTitleSnapshot: piece.title,
                blob,
                mimeType,
                durationSec,
              })
            }}
          />
          <MixPanel demoUrl={pieceMedia?.demoUrl || ''} recordings={pieceRecordings} />
        </div>
      </div>
    </div>
  )
}
