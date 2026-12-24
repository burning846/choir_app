import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'

type RecordingOption = {
  id: string
  label: string
  audioUrl: string
}

export default function MixPanel({
  demoUrl,
  recordings,
}: {
  demoUrl: string
  recordings: RecordingOption[]
}) {
  const [selectedId, setSelectedId] = useState<string>(recordings[0]?.id || '')
  const [demoVol, setDemoVol] = useState(0.7)
  const [recVol, setRecVol] = useState(0.9)
  const [isPlaying, setIsPlaying] = useState(false)
  const demoRef = useRef<HTMLAudioElement | null>(null)
  const recRef = useRef<HTMLAudioElement | null>(null)

  const selected = useMemo(() => recordings.find((r) => r.id === selectedId), [recordings, selectedId])
  const canPlay = !!demoUrl && !!selected?.audioUrl

  useEffect(() => {
    if (!recordings.some((r) => r.id === selectedId)) setSelectedId(recordings[0]?.id || '')
  }, [recordings, selectedId])

  useEffect(() => {
    const el = demoRef.current
    if (!el) return
    el.volume = demoVol
  }, [demoVol])

  useEffect(() => {
    const el = recRef.current
    if (!el) return
    el.volume = recVol
  }, [recVol])

  async function play() {
    if (!canPlay) return
    const demo = demoRef.current
    const rec = recRef.current
    if (!demo || !rec) return
    demo.currentTime = 0
    rec.currentTime = 0
    demo.volume = demoVol
    rec.volume = recVol
    await Promise.all([demo.play(), rec.play()])
    setIsPlaying(true)
  }

  function stop() {
    const demo = demoRef.current
    const rec = recRef.current
    demo?.pause()
    rec?.pause()
    if (demo) demo.currentTime = 0
    if (rec) rec.currentTime = 0
    setIsPlaying(false)
  }

  useEffect(() => {
    const demo = demoRef.current
    const rec = recRef.current
    if (!demo || !rec) return
    const onEnded = () => setIsPlaying(false)
    demo.addEventListener('ended', onEnded)
    rec.addEventListener('ended', onEnded)
    return () => {
      demo.removeEventListener('ended', onEnded)
      rec.removeEventListener('ended', onEnded)
    }
  }, [])

  useEffect(() => {
    stop()
  }, [selectedId, demoUrl])

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-zinc-900">混音对比</div>
          <div className="text-[11px] text-zinc-500">同时播放范唱 + 录音，调整音量比例</div>
        </div>
        <button
          type="button"
          onClick={isPlaying ? stop : play}
          className={cn(
            'inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors',
            canPlay ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'bg-zinc-100 text-zinc-400'
          )}
          aria-label={isPlaying ? '停止混音播放' : '开始混音播放'}
          disabled={!canPlay}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3">
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px] text-zinc-600">
            <span className="inline-flex items-center gap-1">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              选择录音
            </span>
            <span>{recordings.length} 条</span>
          </div>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
          >
            {recordings.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-[11px] text-zinc-600">范唱音量：{Math.round(demoVol * 100)}%</div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={demoVol}
              onChange={(e) => setDemoVol(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div>
            <div className="mb-1 text-[11px] text-zinc-600">录音音量：{Math.round(recVol * 100)}%</div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={recVol}
              onChange={(e) => setRecVol(Number(e.target.value))}
              className="w-full"
            />
          </div>
        </div>
      </div>

      <audio ref={demoRef} src={demoUrl || undefined} preload="metadata" />
      <audio ref={recRef} src={selected?.audioUrl || undefined} preload="metadata" />
    </div>
  )
}

