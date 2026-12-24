import { useEffect, useMemo, useState } from 'react'
import { Save, Trash2 } from 'lucide-react'
import type { Difficulty, Piece, VoicePart } from '@/types'
import { cn } from '@/lib/utils'

const voiceOptions: { key: VoicePart; label: string }[] = [
  { key: 'soprano', label: '女高' },
  { key: 'alto', label: '女低' },
  { key: 'tenor', label: '男高' },
  { key: 'bass', label: '男低' },
  { key: 'other', label: '其他' },
]

function toggleVoice(list: VoicePart[], v: VoicePart) {
  if (list.includes(v)) return list.filter((x) => x !== v)
  return [...list, v]
}

export default function EditPieceForm({
  pieces,
  selectedId,
  onSelect,
  media,
  onSave,
  onDelete,
}: {
  pieces: Piece[]
  selectedId: string
  onSelect: (id: string) => void
  media: Record<string, { pdfUrl: string; demoUrl: string }>
  onSave: (input: {
    pieceId: string
    patch: {
      title: string
      composer?: string
      difficulty: Difficulty
      voiceParts: VoicePart[]
    }
    replacePdf?: File
    replaceDemo?: File
  }) => Promise<void>
  onDelete: (pieceId: string) => Promise<void>
}) {
  const selected = useMemo(() => pieces.find((p) => p.id === selectedId), [pieces, selectedId])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const [editTitle, setEditTitle] = useState('')
  const [editComposer, setEditComposer] = useState('')
  const [editDifficulty, setEditDifficulty] = useState<Difficulty>('easy')
  const [editVoiceParts, setEditVoiceParts] = useState<VoicePart[]>([])
  const [replacePdf, setReplacePdf] = useState<File | null>(null)
  const [replaceDemo, setReplaceDemo] = useState<File | null>(null)

  useEffect(() => {
    if (!selected) return
    setEditTitle(selected.title)
    setEditComposer(selected.composer || '')
    setEditDifficulty(selected.difficulty)
    setEditVoiceParts(selected.voiceParts)
    setReplacePdf(null)
    setReplaceDemo(null)
  }, [selected])

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium text-zinc-900">编辑曲目</div>
      {message ? <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-700">{message}</div> : null}

      <div className="mt-3">
        <div className="mb-1 text-[11px] text-zinc-600">选择曲目</div>
        <select
          value={selectedId}
          onChange={(e) => onSelect(e.target.value)}
          className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
        >
          <option value="">请选择</option>
          {pieces.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      {selected ? (
        <div className="mt-3 grid grid-cols-1 gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[11px] text-zinc-600">曲目名</div>
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <div className="mb-1 text-[11px] text-zinc-600">作曲/编配</div>
              <input
                value={editComposer}
                onChange={(e) => setEditComposer(e.target.value)}
                className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[11px] text-zinc-600">难度</div>
              <select
                value={editDifficulty}
                onChange={(e) => setEditDifficulty(e.target.value as Difficulty)}
                className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
              >
                <option value="easy">简单</option>
                <option value="medium">中等</option>
                <option value="hard">困难</option>
              </select>
            </div>
            <div>
              <div className="mb-1 text-[11px] text-zinc-600">声部</div>
              <div className="flex flex-wrap gap-2">
                {voiceOptions.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => setEditVoiceParts((prev) => toggleVoice(prev, v.key))}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs transition-colors',
                      editVoiceParts.includes(v.key) ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                    )}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[11px] text-zinc-600">替换 PDF（可选）</div>
              <input type="file" accept="application/pdf" onChange={(e) => setReplacePdf(e.target.files?.[0] || null)} />
            </div>
            <div>
              <div className="mb-1 text-[11px] text-zinc-600">替换范唱（可选）</div>
              <input type="file" accept="audio/*" onChange={(e) => setReplaceDemo(e.target.files?.[0] || null)} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                setMessage('')
                if (!editTitle.trim()) {
                  setMessage('曲目名不能为空')
                  return
                }
                if (editVoiceParts.length === 0) {
                  setMessage('请至少选择一个声部')
                  return
                }
                setBusy(true)
                try {
                  await onSave({
                    pieceId: selected.id,
                    patch: {
                      title: editTitle.trim(),
                      composer: editComposer.trim() || undefined,
                      difficulty: editDifficulty,
                      voiceParts: editVoiceParts,
                    },
                    replacePdf: replacePdf || undefined,
                    replaceDemo: replaceDemo || undefined,
                  })
                  setMessage('保存成功')
                } finally {
                  setBusy(false)
                }
              }}
              className={cn(
                'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                busy ? 'bg-zinc-100 text-zinc-400' : 'bg-blue-600 text-white hover:bg-blue-500'
              )}
              disabled={busy}
            >
              <Save className="h-4 w-4" />
              保存
            </button>
            <button
              type="button"
              onClick={async () => {
                setMessage('')
                setBusy(true)
                try {
                  await onDelete(selected.id)
                  onSelect('')
                  setMessage('已删除')
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : '删除失败，请刷新后重试。')
                } finally {
                  setBusy(false)
                }
              }}
              className={cn(
                'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                busy ? 'bg-zinc-100 text-zinc-400' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              )}
              disabled={busy}
            >
              <Trash2 className="h-4 w-4" />
              删除
            </button>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
            <div className="text-[11px] text-zinc-600">当前资源预览</div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <a
                href={media[selected.id]?.pdfUrl || ''}
                target="_blank"
                rel="noreferrer"
                className="rounded-md bg-white px-3 py-2 text-xs text-zinc-700 hover:bg-zinc-100"
              >
                打开 PDF
              </a>
              <audio controls className="w-full" src={media[selected.id]?.demoUrl || ''} />
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-600">选择一个曲目后可编辑。</div>
      )}
    </div>
  )
}

