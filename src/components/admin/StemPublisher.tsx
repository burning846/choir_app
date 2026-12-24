import { useEffect, useState } from 'react'
import { names, parts, type Part } from '@/components/audio/satb'
import { canPublish, getVersion, publish, validateStem, type Changes, type Version } from '@/repositories/remote/stems'
import type { Piece } from '@/types'

const button = 'rounded-lg border bg-white px-3 py-2 text-xs disabled:opacity-50'

export default function StemPublisher({ pieces }: { pieces: Piece[] }) {
  const [id, select] = useState('')
  const [busy, setBusy] = useState(false)
  const piece = pieces.find(p => p.id === id)
  return <section className="mt-5 space-y-3 rounded-xl border bg-white p-4 shadow-sm">
    <h2 className="text-sm font-semibold">发布 SATB 分声部范唱</h2>
    <p className="text-xs leading-5 text-zinc-600">选择已创建的曲目。发布后，能访问此曲目的团员可直接播放。各轨请对齐起点，每轨上限 50 MB。</p>
    <select aria-label="选择分声部曲目" className="w-full rounded-lg border bg-white p-2 text-sm" disabled={busy} value={piece?.id ?? ''}
      onChange={e => select(e.target.value)}>
      <option value="">选择分声部曲目</option>
      {pieces.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
    </select>
    {piece && <Editor key={id} id={id} busy={busy} setBusy={setBusy}/>}
  </section>
}

function Editor({ id, busy, setBusy }: { id: string; busy: boolean; setBusy: (value: boolean) => void }) {
  const [version, setVersion] = useState<Version | null>(null)
  const [changes, setChanges] = useState<Changes>({})
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let live = true
    setReady(false)
    setStatus('正在检查权限…')
    void Promise.all([getVersion(id), canPublish(id)]).then(([data, allowed]) => {
      if (!live) return
      setVersion(data)
      setReady(allowed)
      setStatus(allowed ? '' : '仅有此曲目管理权限的管理员可发布。')
    }).catch(() => { if (live) setStatus('读取失败，请检查网络后刷新。') })
    return () => { live = false }
  }, [id, refresh])

  function stage(part: Part, file?: File | null) {
    try {
      if (file) validateStem(file)
      setChanges(old => ({ ...old, [part]: file }))
      setStatus('')
    } catch (error) { setStatus((error as Error).message) }
  }

  const pending = parts.filter(p => changes[p] !== undefined)
  async function save() {
    if (!pending.length || busy || !ready) return
    if (pending.some(p => changes[p] === null) && !confirm('发布后，标记为下架的声部将无法再从云端加载。继续发布？')) return
    setBusy(true)
    setStatus('正在上传，请留在当前页面…')
    try {
      const result = await publish(id, version, changes)
      setVersion(result.version)
      setChanges({})
      setStatus(result.cleanupPending ? '已发布。部分旧文件未清理，请检查存储桶。' : '已发布。团员打开分声部练习或刷新云端即可使用。')
    } catch (error) {
      setStatus((error as Error).message || '发布失败，请刷新核对。')
    } finally { setBusy(false) }
  }

  return <div className="space-y-3">
    {ready && <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {parts.map(part => {
        const old = version?.tracks[part]
        const file = changes[part]
        return <div key={part} className="min-w-0 space-y-2 rounded-xl bg-zinc-50 p-3">
          <div className="text-sm font-medium">{part} · {names[part]}</div>
          <p className="truncate text-xs text-zinc-600" title={file?.name}>
            {file ? '待发布 · ' + file.name : file === null ? '待下架' : old ? '已发布' : '尚未发布'}
          </p>
          <div className="flex flex-wrap gap-1">
            <label className={button + ' cursor-pointer focus-within:ring-2'}>{old ? '替换' : '选文件'}
              <input type="file" aria-label={'上传' + names[part]} className="sr-only" accept="audio/*"
                onChange={e => {
                  const f = e.target.files?.[0]
                  if (f) stage(part, f)
                  e.target.value = ''
                }}/>
            </label>
            {file !== undefined ? <button className={button} onClick={() => stage(part)}>撤销</button>
              : old && <button className={button} aria-label={'下架' + names[part]} onClick={() => stage(part, null)}>下架</button>}
          </div>
        </div>
      })}
    </fieldset>}
    <div className="flex flex-wrap items-center gap-2">
      <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-40"
        disabled={busy || !ready || !pending.length} onClick={save}>{busy ? '发布中…' : '发布变更（' + pending.length + '）'}</button>
      <button className={button} disabled={busy} onClick={() => {
        if (pending.length && !confirm('刷新会丢弃未发布的选择，继续？')) return
        setChanges({}); setRefresh(n => n + 1)
      }}>刷新列表</button>
      <span role="status" className="text-xs text-zinc-600">{status}</span>
    </div>
  </div>
}
