import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import PieceCard from '@/components/pieces/PieceCard'
import PieceFilters from '@/components/pieces/PieceFilters'
import { usePiecesStore } from '@/store/piecesStore'
import type { VoicePart } from '@/types'

export default function Home() {
  const [query, setQuery] = useState('')
  const [voice, setVoice] = useState<VoicePart | 'all'>('all')
  const pieces = usePiecesStore((s) => s.pieces)
  const initialized = usePiecesStore((s) => s.initialized)

  useEffect(() => {
    void usePiecesStore.getState().init()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return pieces
      .filter((p) => {
        if (voice !== 'all' && !p.voiceParts.includes(voice)) return false
        if (!q) return true
        const hay = `${p.title} ${p.composer || ''}`.toLowerCase()
        return hay.includes(q)
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [pieces, query, voice])

  if (!initialized) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">正在加载曲目库...</div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-sm font-semibold text-zinc-900">曲目库</div>
          <div className="mt-1 text-[11px] text-zinc-500">选择曲目进入练习：PDF 乐谱、范唱、录唱、混音对比</div>
        </div>
        <div className="w-full sm:w-[360px]">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索曲目/作曲..."
              className="w-full rounded-md border border-zinc-200 bg-white py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      <div className="mb-4">
        <PieceFilters value={voice} onChange={setVoice} />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">没有匹配的曲目。</div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <PieceCard key={p.id} piece={p} />
          ))}
        </div>
      )}
    </div>
  )
}
