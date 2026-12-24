import { useEffect, useState } from 'react'
import { getVersion, type Version } from '@/repositories/remote/stems'
import { dataBackend } from '@/repositories'
import PartPlayer from './PartPlayer'

export default function SharedParts({ pieceId, storageKey }: { pieceId: string; storageKey: string }) {
  if (dataBackend === 'local') return <PartPlayer storageKey={storageKey}/>
  return <CloudParts pieceId={pieceId} storageKey={storageKey}/>
}

function CloudParts({ pieceId, storageKey }: { pieceId: string; storageKey: string }) {
  const [version, setVersion] = useState<Version | null>()
  const [local, setLocal] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    setFailed(false)
    setVersion(undefined)
    void getVersion(pieceId).then(data => {
      if (active) setVersion(data)
    }).catch(() => {
      if (active) { setVersion(null); setFailed(true) }
    })
    return () => { active = false }
  }, [pieceId, refresh])
  const shared = version && Object.keys(version.tracks).length > 0
  const cloud = !local && shared
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
      <span role="status">{failed ? '无法读取云端分轨' : version === undefined ? '正在读取云端…' :
        !shared ? '此曲目暂无共享分轨' : cloud ? '合唱团共享音轨' : '本机音轨'}</span>
      <div className="flex gap-1">
        {shared && <button className="rounded-lg border bg-white p-2" onClick={() => setLocal(v => !v)}>{local ? '使用云端' : '使用本机'}</button>}
        <button className="rounded-lg border bg-white p-2" disabled={version === undefined}
          onClick={() => { setRefresh(v => v + 1); setLocal(false) }}>刷新云端</button>
      </div>
    </div>
    {version !== undefined && (cloud
      ? <PartPlayer key={version.revision} storageKey={storageKey} shared={{ pieceId, tracks: version.tracks }}/>
      : <PartPlayer key="local" storageKey={storageKey}/>)}
  </div>
}
