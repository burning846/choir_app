import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2, Music2 } from 'lucide-react'
import { useRecordingsStore } from '@/store/recordingsStore'
import { usePiecesStore } from '@/store/piecesStore'
import { formatDateTime, formatDuration } from '@/utils/format'

export default function Recordings() {
  const [pieceFilter, setPieceFilter] = useState<string>('all')
  const recordings = useRecordingsStore((s) => s.recordings)
  const mediaByRecordingId = useRecordingsStore((s) => s.mediaByRecordingId)
  const recordingsInitialized = useRecordingsStore((s) => s.initialized)
  const removeRecording = useRecordingsStore((s) => s.removeRecording)
  const pieces = usePiecesStore((s) => s.pieces)
  const piecesInitialized = usePiecesStore((s) => s.initialized)

  useEffect(() => {
    void usePiecesStore.getState().init()
    void useRecordingsStore.getState().init()
  }, [])

  const filtered = useMemo(() => {
    if (pieceFilter === 'all') return recordings
    return recordings.filter((r) => r.pieceId === pieceFilter)
  }, [pieceFilter, recordings])

  if (!piecesInitialized || !recordingsInitialized) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">正在加载录音数据...</div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-sm font-semibold text-zinc-900">我的录音</div>
          <div className="mt-1 text-[11px] text-zinc-500">仅显示当前登录用户的录音，媒体文件保存在 Supabase</div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={pieceFilter}
            onChange={(e) => setPieceFilter(e.target.value)}
            className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
          >
            <option value="all">全部曲目</option>
            {pieces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">暂无录音。去曲目页开始练习并录唱。</div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((r) => {
            const audioUrl = mediaByRecordingId[r.id]?.audioUrl || ''
            return (
              <div key={r.id} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
                      <Music2 className="h-4 w-4" />
                      <span className="truncate">{r.pieceTitleSnapshot}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500">
                      {formatDateTime(r.createdAt)} · {formatDuration(r.durationSec)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/practice/${r.pieceId}`}
                      className="rounded-md bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-200"
                    >
                      去练习页
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeRecording(r.id)
                      }}
                      className="inline-flex items-center gap-2 rounded-md bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                      删除
                    </button>
                  </div>
                </div>
                {audioUrl ? <audio className="mt-3 w-full" controls src={audioUrl} /> : null}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
