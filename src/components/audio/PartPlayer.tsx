import { downloadStem, type Tracks } from '@/repositories/remote/stems'
import { useEffect, useReducer, useRef, useState } from 'react'
import { get, set, del } from 'idb-keyval'
import { Pause, Play, RotateCcw, Upload, X } from 'lucide-react'
import { formatDuration } from '@/utils/format'
import { inside, minLoop, segment, speeds } from './loop'
import { audible, lengthOf, names, PartMixer, parts, type Part } from './satb'

const colors = {
  S: 'bg-rose-100 text-rose-800', A: 'bg-amber-100 text-amber-800',
  T: 'bg-teal-100 text-teal-800', B: 'bg-indigo-100 text-indigo-800',
}
const pill = 'min-h-9 rounded-lg px-2 text-xs font-medium disabled:opacity-40 '
const plain = 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
const on = 'bg-blue-600 text-white'

function volumeFor(key: string) {
  try {
    const value = Number(localStorage.getItem(key) ?? 0.7)
    if (Number.isFinite(value) && value >= 0 && value <= 1) return value
  } catch { /* Private mode can block local storage. */ }
  return 0.7
}

export default function PartPlayer({ storageKey, shared }: {
  storageKey: string
  shared?: { pieceId: string; tracks: Tracks }
}) {
  const piece = shared?.pieceId
  const tracks = shared?.tracks
  const mixer = useRef<PartMixer | null>(null)
  const [, render] = useReducer(n => n + 1, 0)
  const [loaded, setLoaded] = useState(false)
  const [warning, setWarning] = useState('')
  const [a, setA] = useState<number | null>(null)
  const [hint, setHint] = useState('')

  useEffect(() => {
    const engine = new PartMixer(render)
    mixer.current = engine
    let live = true
    setLoaded(false)
    setWarning('')
    void Promise.all(parts.map(async part => {
      const key = storageKey + part
      try {
        if (tracks && !tracks[part]) return
        const file = tracks ? await downloadStem(piece!, part, tracks[part]!) : await get<File>(key)
        if (live && file instanceof File) engine.load(part, file, volumeFor(key))
      } catch {
        if (live) setWarning(tracks ? '部分声部下载失败，其他声部仍可播放。请刷新云端重试。' : '无法读取本机音轨，可重新选择文件。')
      }
    })).then(() => { if (live) setLoaded(true) })
    return () => { live = false; engine.dispose(); mixer.current = null }
  }, [storageKey, piece, tracks])

  const engine = mixer.current
  if (!loaded || !engine) return <p className="p-4 text-sm">{tracks ? '正在载入共享声部…' : '正在载入本机声部…'}</p>
  const { duration, time, loop } = engine
  const ready = duration > 0
  const stamp = (n: number) => {
    const tenths = Math.round(n * 10)
    return formatDuration(tenths / 10) + '.' + tenths % 10
  }
  const solo = [...engine.tracks.values()].some(t => t.solo && lengthOf(t))

  function clearAB() {
    engine.loop = null
    setA(null)
    setHint('')
    render()
  }

  function changeFile(part: Part, file?: File) {
    if (file && (!file.size || (file.type && !file.type.startsWith('audio/') && !/\.(mp3|m4a|wav|ogg|aac|flac|webm)$/i.test(file.name)))) {
      setWarning('请选择非空音频文件。')
      return
    }
    const key = storageKey + part
    engine.pause()
    clearAB()
    setWarning('')
    if (file) engine.load(part, file, volumeFor(key))
    else engine.remove(part)
    void (file ? set(key, file) : del(key)).catch(() => {
      setWarning(file ? '本机存储空间不足或不可用，本次导入只在当前页面有效。' : '未能清除本机存储，重新打开后音轨可能恢复。')
    })
  }

  return <section aria-label="分声部练习" className="space-y-3 rounded-xl border bg-white p-3 shadow-sm">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">分声部范唱</h2>
      <span className="text-xs tabular-nums text-zinc-500">{formatDuration(time)} / {formatDuration(duration)}</span>
    </div>
    <p className="text-xs leading-5 text-zinc-500">{tracks ? '已加载管理员发布的声部。音量设置仅保存在本机。' : '导入起点一致的声部音频。文件仅保存在此浏览器，按账号和曲目区分。'}</p>
    <div className="flex flex-wrap gap-2">
      <button disabled={!ready} onClick={() => engine.together()}
        className={pill + 'inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap bg-zinc-900 text-white'}>
        {engine.linked ? <Pause size={14}/> : <Play size={14}/>}{engine.linked ? '全部暂停' : '同步播放'}
      </button>
      {!engine.linked && engine.playing && <button className={pill + plain} onClick={() => engine.pause()}>全部暂停</button>}
      <button disabled={!ready} aria-label="回到开头" className={pill + plain} onClick={() => { clearAB(); engine.seek(0) }}><RotateCcw size={15}/></button>
      <select className="rounded-lg border bg-white px-2 text-xs" aria-label="分声部速度" value={engine.speed} onChange={e => engine.setSpeed(Number(e.target.value))}>
        {speeds.map(speed => <option key={speed} value={speed}>{speed}×</option>)}
      </select>
    </div>
    <input className="block h-5 w-full accent-blue-600" type="range" aria-label="声部总进度" disabled={!ready} max={duration || 1} step={0.01}
      value={time} onChange={e => {
        if (loop && !inside(e.target.valueAsNumber, loop)) clearAB()
        engine.seek(e.target.valueAsNumber)
      }}/>
    <div className="flex flex-wrap gap-1">
      <button className={pill + plain} disabled={!ready} onClick={() => {
        if (duration - time < minLoop) return setHint('起点离结尾至少 0.5 秒。')
        clearAB(); setA(time); engine.repeat = false
      }}>A {a === null ? '起点' : stamp(a)}</button>
      <button className={pill + (loop ? on : plain)} disabled={a === null} onClick={() => {
        const next = segment(a, time, duration)
        if (!next) return setHint('终点需在起点至少 0.5 秒之后。')
        engine.loop = next
        engine.repeat = false
        setHint('')
        engine.seek(next.start)
      }}>B {loop ? stamp(loop.end) : '终点'}</button>
      {a !== null && <button className={pill + plain} aria-label="清除声部循环点" onClick={clearAB}><X size={14}/></button>}
      <button disabled={!ready} aria-pressed={engine.repeat} className={pill + (engine.repeat ? on : plain)}
        onClick={() => { clearAB(); engine.repeat = !engine.repeat }}>整曲循环</button>
    </div>
    <p className="text-xs text-zinc-500">{hint || (engine.linked ? '同步中 · 操作单轨播放或进度可切换为独立控制' :
      '各轨可独立播放和暂停。循环在同步播放时生效。')}</p>
    {(warning || engine.error) && <p role="alert" className="text-xs text-rose-700">{warning || engine.error}</p>}
    <ul className="divide-y">
      {parts.map(part => {
        const t = engine.tracks.get(part)
        const duration = lengthOf(t)
        const playing = t && !t.el.paused
        const key = storageKey + part
        const silent = t && (!audible(t, solo) || !t.volume)
        return <li key={part} className="space-y-2 py-3">
          <div className="flex items-center gap-2">
            <span className={'grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold ' + colors[part]}>{part}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1 text-xs font-medium">{names[part]}
                {silent && <span className="text-zinc-500">· 无声</span>}
              </div>
              {t && <div title={t.name} className="truncate text-[11px] text-zinc-500">{t.name}</div>}
            </div>
            {tracks ? <span className="text-xs text-zinc-500">{t ? '共享' : tracks[part] ? '下载失败' : '未发布'}</span> : <label className={pill + plain + ' relative inline-flex cursor-pointer items-center gap-1 focus-within:ring-2'}>
              <Upload size={13}/>{t ? '替换' : '导入'}
              <input className="sr-only" type="file" accept="audio/*,.m4a,.wav,.flac,.mp3,.ogg,.webm" aria-label={'导入' + names[part]} onChange={e => {
                const file = e.target.files?.[0]
                if (file) changeFile(part, file)
                e.target.value = ''
              }}/>
            </label>}
            {!tracks && t && <button className={pill + plain} aria-label={'移除' + names[part]} onClick={() => {
              if (window.confirm('移除此曲目在本机保存的' + names[part] + '音轨？')) changeFile(part)
            }}><X size={14}/></button>}
          </div>
          {t?.error && <p role="alert" className="text-xs text-rose-700">{tracks ? '音频无法解码，请联系管理员。' : '音频无法解码，请替换为浏览器支持的文件。'}</p>}
          {t && !t.error && <>
            <div className="flex flex-wrap items-center gap-1.5">
              <button disabled={!duration} className={pill + (playing ? on : plain)}
                aria-label={(playing ? '暂停' : '播放') + names[part]} onClick={() => engine.toggle(part)}>
                {playing ? <Pause size={15}/> : <Play size={15}/>}
              </button>
              <button disabled={!duration} className={pill + (t.mute ? 'bg-rose-100 text-rose-800' : plain)} aria-label={names[part] + '静音'}
                aria-pressed={t.mute} onClick={() => { t.mute = !t.mute; if (t.mute) t.solo = false; engine.mix() }}>静音</button>
              <button disabled={!duration} className={pill + (t.solo ? on : plain)} aria-label={names[part] + '独奏'}
                aria-pressed={t.solo} onClick={() => { t.solo = !t.solo; if (t.solo) t.mute = false; engine.mix() }}>独奏</button>
              <span className="ml-auto text-[11px] tabular-nums text-zinc-500">{duration ? formatDuration(t.el.currentTime) + ' / ' + formatDuration(duration) : '载入中'}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-600">
              进度
              <input className="h-5 min-w-0 flex-1 accent-zinc-600" type="range" aria-label={names[part] + '进度'}
                disabled={!duration} min={0} max={duration || 1} step={0.01} value={t.el.currentTime || 0}
                onChange={e => engine.seekPart(part, e.target.valueAsNumber)} />
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-600">
              音量
              <input className="h-6 min-w-0 flex-1 accent-blue-600" type="range" aria-label={names[part] + '音量'}
                min={0} max={100} value={Math.round(t.volume * 100)} onChange={e => {
                  t.volume = e.target.valueAsNumber / 100
                  engine.mix()
                  try { localStorage.setItem(key, String(t.volume)) } catch { setWarning('无法记住音量设置。') }
                }}/>
              <span className="w-9 text-right tabular-nums">{Math.round(t.volume * 100)}%</span>
            </div>
          </>}
        </li>
      })}
    </ul>
    <button disabled={!ready} className={pill + plain + ' w-full'} onClick={() => {
      engine.tracks.forEach(t => { t.solo = false; t.mute = false })
      engine.mix()
    }}>取消所有静音与独奏</button>
  </section>
}
