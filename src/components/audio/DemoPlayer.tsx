import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, Repeat, Repeat1, X } from 'lucide-react'
import { formatDuration } from '@/utils/format'
import { inside, minLoop, segment, speeds } from './loop'

const button = 'flex min-h-9 items-center justify-center gap-1 rounded-lg px-2 text-xs disabled:opacity-40 '
const active = 'bg-blue-600 text-white'
const neutral = 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
const stamp = (t: number) => formatDuration(t) + '.' + Math.floor(t * 10) % 10

export default function DemoPlayer({ url }: { url: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [mode, setMode] = useState<'off' | 'all' | 'ab'>('off')
  const [a, setA] = useState<number | null>(null)
  const [b, setB] = useState<number | null>(null)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [error, setError] = useState('')
  const range = useMemo(() => segment(a, b, duration), [a, b, duration])
  const loop = mode === 'ab' ? range : null
  const resume = useRef({ time: 0, playing: false })
  const ready = !!url && duration > 0

  function play(el: HTMLAudioElement) {
    setError('')
    void el.play().catch(reason => {
      if (reason.name !== 'AbortError') setError('无法播放范唱，请检查网络或重新同步。')
    })
  }

  useEffect(() => {
    const el = audio.current!
    el.defaultPlaybackRate = speed
    el.playbackRate = speed
    el.preservesPitch = true
  }, [speed, url])

  // A refreshed signed URL still represents the same file. Practice keys us by source.
  useEffect(() => {
    const el = audio.current!
    setError('')
    setDuration(0)
    if (!url) return
    el.src = url
    return () => {
      resume.current = { time: el.currentTime, playing: !el.paused }
      el.pause()
      el.removeAttribute('src')
      el.load()
    }
  }, [url])

  useEffect(() => {
    if (!loop || !playing) return
    const el = audio.current!
    let frame = 0
    function tick() {
      if (!el.paused && !el.seeking && el.currentTime >= loop!.end) {
        el.currentTime = loop!.start
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [loop, playing])

  function markEnd() {
    const el = audio.current!
    const next = segment(a, el.currentTime, duration)
    if (!next) {
      setError('请将进度移到 A 点至少 0.5 秒之后，再设置 B 点。')
      return
    }
    setError('')
    setB(next.end)
    setMode('ab')
    el.currentTime = next.start
    setCurrent(next.start)
  }

  return <section aria-label="范唱练习" className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 text-zinc-900 shadow-sm">
    <div className="flex flex-wrap items-center gap-3">
      <button aria-label={playing ? '暂停范唱' : '播放范唱'} disabled={!url}
        className="grid h-11 w-11 place-items-center rounded-full bg-zinc-900 text-white disabled:opacity-40"
        onClick={() => {
          const el = audio.current!
          if (!el.paused) return el.pause()
          if (loop && !inside(el.currentTime, loop)) el.currentTime = loop.start
          play(el)
        }}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <div className="mr-auto">
        <h2 className="text-sm font-semibold">范唱练习</h2>
        <div className="text-xs tabular-nums text-zinc-500">{url ? formatDuration(current) + ' / ' + formatDuration(duration) : '未配置范唱音频'}</div>
      </div>
      <button disabled={!ready} aria-pressed={mode === 'all'} className={button + (mode === 'all' ? active : neutral)}
        onClick={() => setMode(mode === 'all' ? 'off' : 'all')}><Repeat size={14}/>整曲循环</button>
    </div>
    <div className="relative flex h-7 items-center">
      <input className="w-full cursor-pointer accent-blue-600" type="range" min={0} max={duration || 1} step={0.01}
        value={Math.min(current, duration)} aria-label="范唱进度" aria-valuetext={stamp(current)} disabled={!ready}
        onChange={e => {
          const time = e.target.valueAsNumber
          if (loop && !inside(time, loop)) setMode('off')
          audio.current!.currentTime = time
          setCurrent(time)
          setError('')
        }} />
      {ready && a !== null && <div aria-hidden className="pointer-events-none absolute inset-x-2 bottom-0 h-1">
        <div className="absolute h-1 rounded bg-blue-500" style={{ left: a / duration * 100 + '%', width: range ? (range.end - range.start) / duration * 100 + '%' : 3 }}/>
      </div>}
    </div>
    <div className="flex flex-wrap gap-1.5 tabular-nums">
      <button className={button + neutral + ' flex-1 whitespace-nowrap'} disabled={!ready} aria-label="设置 A 点"
        onClick={() => {
          const t = audio.current!.currentTime
          if (duration - t < minLoop) return setError('A 点距离结尾至少要有 0.5 秒。')
          setA(t); setB(null); setMode('off'); setError('')
        }}>A {a === null ? '起点' : stamp(a)}</button>
      <button className={button + neutral + ' flex-1 whitespace-nowrap'} disabled={!ready || a === null} aria-label="设置 B 点"
        onClick={markEnd}>B {b === null ? '终点' : stamp(b)}</button>
      <button className={button + (loop ? active : neutral)} aria-label="AB 循环" aria-pressed={!!loop} disabled={!range}
        onClick={() => {
          if (loop) return setMode('off')
          setMode('ab')
          audio.current!.currentTime = range!.start
        }}><Repeat1 size={15}/>AB</button>
      <button className={button + neutral} aria-label="清除循环点" title="清除循环点" disabled={a === null}
        onClick={() => { setA(null); setB(null); setError(''); if (loop) setMode('off') }}><X size={16}/></button>
    </div>
    <p role="status" className={error ? 'text-xs text-rose-700' : 'text-xs text-zinc-500'}>
      {error || (loop ? '已开启 AB 循环，拖出区间可退出。' : range ? '点击 AB 可从起点重新循环。' :
        a === null ? '在进度条上选择起点，点击 A。' : '选择终点后点击 B，开启片段循环。')}
    </p>
    <div className="flex items-center justify-between border-t pt-3">
      <label htmlFor="demo-speed" className="text-xs font-medium">播放速度</label>
      <select id="demo-speed" className="rounded-lg border bg-white px-3 py-2 text-sm" value={speed}
        onChange={e => setSpeed(Number(e.target.value))}>
        {speeds.map(rate => <option key={rate} value={rate}>{rate === 1 ? '1× 原速' : rate + '×'}</option>)}
      </select>
    </div>
    <audio ref={audio} preload="metadata" loop={mode === 'all'}
      onLoadedMetadata={e => {
        const el = e.currentTarget
        el.playbackRate = speed
        if (resume.current.time > 0) el.currentTime = resume.current.time
        if (resume.current.playing) play(el)
        resume.current = { time: 0, playing: false }
      }}
      onDurationChange={e => {
        const n = e.currentTarget.duration
        if (Number.isFinite(n)) setDuration(n)
      }}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onTimeUpdate={e => {
        const el = e.currentTarget
        if (loop && !el.paused && !el.seeking && el.currentTime >= loop.end) el.currentTime = loop.start
        setCurrent(el.currentTime)
      }}
      onEnded={e => {
        if (loop) { e.currentTarget.currentTime = loop.start; play(e.currentTarget) }
        else setPlaying(false)
      }}
      onError={() => { if (url) setError('范唱加载失败，请检查网络或重新同步。') }}/>
  </section>
}
