import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { Difficulty, VoicePart } from '@/types'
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

export default function AddPieceForm({
  onCreate,
}: {
  onCreate: (input: {
    title: string
    composer?: string
    difficulty: Difficulty
    voiceParts: VoicePart[]
    pdfFile: File
    demoFile: File
  }) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [composer, setComposer] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [voiceParts, setVoiceParts] = useState<VoicePart[]>(['soprano', 'alto', 'tenor', 'bass'])
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [demoFile, setDemoFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium text-zinc-900">新增曲目</div>
      {message ? <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-700">{message}</div> : null}
      <div className="mt-3 grid grid-cols-1 gap-3">
        <div>
          <div className="mb-1 text-[11px] text-zinc-600">曲目名</div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            placeholder="例如：Ave Verum Corpus"
          />
        </div>
        <div>
          <div className="mb-1 text-[11px] text-zinc-600">作曲/编配（可选）</div>
          <input
            value={composer}
            onChange={(e) => setComposer(e.target.value)}
            className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            placeholder="例如：Mozart"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-[11px] text-zinc-600">难度</div>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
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
                  onClick={() => setVoiceParts((prev) => toggleVoice(prev, v.key))}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs transition-colors',
                    voiceParts.includes(v.key) ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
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
            <div className="mb-1 text-[11px] text-zinc-600">PDF 乐谱</div>
            <input type="file" accept="application/pdf" onChange={(e) => setPdfFile(e.target.files?.[0] || null)} />
          </div>
          <div>
            <div className="mb-1 text-[11px] text-zinc-600">范唱音频</div>
            <input type="file" accept="audio/*" onChange={(e) => setDemoFile(e.target.files?.[0] || null)} />
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            setMessage('')
            if (!title.trim()) {
              setMessage('请填写曲目名')
              return
            }
            if (!pdfFile || !demoFile) {
              setMessage('请同时选择 PDF 乐谱与范唱音频')
              return
            }
            if (voiceParts.length === 0) {
              setMessage('请至少选择一个声部')
              return
            }
            setBusy(true)
            try {
              await onCreate({
                title: title.trim(),
                composer: composer.trim() || undefined,
                difficulty,
                voiceParts,
                pdfFile,
                demoFile,
              })
              setTitle('')
              setComposer('')
              setDifficulty('easy')
              setVoiceParts(['soprano', 'alto', 'tenor', 'bass'])
              setPdfFile(null)
              setDemoFile(null)
              setMessage('新增成功')
            } finally {
              setBusy(false)
            }
          }}
          className={cn(
            'inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
            busy ? 'bg-zinc-100 text-zinc-400' : 'bg-zinc-900 text-white hover:bg-zinc-800'
          )}
          disabled={busy}
        >
          <Plus className="h-4 w-4" />
          新增曲目
        </button>
      </div>
    </div>
  )
}

