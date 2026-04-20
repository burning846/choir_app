import { cn } from '@/lib/utils'
import type { VoicePart } from '@/types'

const options: { key: VoicePart | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'soprano', label: '女高' },
  { key: 'alto', label: '女低' },
  { key: 'tenor', label: '男高' },
  { key: 'bass', label: '男低' },
  { key: 'other', label: '其他' },
]

export default function PieceFilters({ value, onChange }: { value: VoicePart | 'all'; onChange: (v: VoicePart | 'all') => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          onClick={() => onChange(o.key)}
          className={cn(
            'rounded-full px-3 py-1.5 text-xs transition-colors',
            value === o.key ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

