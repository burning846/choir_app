import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import type { Piece } from '@/types'
import { cn } from '@/lib/utils'

const difficultyLabel: Record<Piece['difficulty'], string> = {
  easy: '简单',
  medium: '中等',
  hard: '困难',
}

const difficultyTone: Record<Piece['difficulty'], string> = {
  easy: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  hard: 'bg-rose-50 text-rose-700 ring-rose-200',
}

function voiceLabel(v: string) {
  if (v === 'soprano') return '女高'
  if (v === 'alto') return '女低'
  if (v === 'tenor') return '男高'
  if (v === 'bass') return '男低'
  return '其他'
}

export default function PieceCard({ piece }: { piece: Piece }) {
  return (
    <div className="group rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-zinc-900">{piece.title}</div>
          <div className="mt-1 truncate text-xs text-zinc-500">{piece.composer ? `作曲/编配：${piece.composer}` : '未填写作曲/编配'}</div>
        </div>
        <div className={cn('shrink-0 rounded-full px-2 py-1 text-[11px] font-medium ring-1', difficultyTone[piece.difficulty])}>
          {difficultyLabel[piece.difficulty]}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {piece.voiceParts.map((v) => (
          <span key={v} className="rounded-md bg-zinc-100 px-2 py-1 text-[11px] text-zinc-700">
            {voiceLabel(v)}
          </span>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div className="text-xs text-zinc-500">练习：PDF + 范唱 + 录唱 + 混音</div>
        <Link
          to={`/practice/${piece.id}`}
          className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
        >
          开始
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  )
}

