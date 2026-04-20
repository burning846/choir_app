import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, Repeat } from 'lucide-react'
import { formatDuration } from '@/utils/format'
import { cn } from '@/lib/utils'

export default function DemoPlayer({ url }: { url: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [loop, setLoop] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)

  const disabled = useMemo(() => !url, [url])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    const onTime = () => setCurrent(el.currentTime || 0)
    const onPlay = () => setIsPlaying(true)
    const onPause = () => setIsPlaying(false)
    const onLoaded = () => setDuration(Number.isFinite(el.duration) ? el.duration : 0)
    const onEnded = () => setIsPlaying(false)

    el.addEventListener('timeupdate', onTime)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('loadedmetadata', onLoaded)
    el.addEventListener('ended', onEnded)
    return () => {
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('loadedmetadata', onLoaded)
      el.removeEventListener('ended', onEnded)
    }
  }, [])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.loop = loop
  }, [loop])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.pause()
    el.currentTime = 0
    setCurrent(0)
    setDuration(0)
    setIsPlaying(false)
  }, [url])

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-zinc-900">范唱</div>
          <div className="text-[11px] text-zinc-500">{disabled ? '未配置范唱音频' : `${formatDuration(current)} / ${formatDuration(duration)}`}</div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLoop((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition-colors',
              loop ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            )}
            disabled={disabled}
          >
            <Repeat className="h-3.5 w-3.5" />
            循环
          </button>
          <button
            type="button"
            onClick={async () => {
              const el = audioRef.current
              if (!el) return
              if (disabled) return
              if (el.paused) await el.play()
              else el.pause()
            }}
            className={cn(
              'inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors',
              disabled ? 'bg-zinc-100 text-zinc-400' : 'bg-zinc-900 text-white hover:bg-zinc-800'
            )}
            aria-label={isPlaying ? '暂停范唱' : '播放范唱'}
            disabled={disabled}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <audio ref={audioRef} src={url} preload="metadata" />
    </div>
  )
}

