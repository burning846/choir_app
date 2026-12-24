import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/auth/useAuth'
import { dataBackend } from '@/repositories'
import { usePiecesStore } from '@/store/piecesStore'
import { useRecordingsStore } from '@/store/recordingsStore'

export default function CloudSync() {
  const { isAuthorized, user, refreshPermission } = useAuth()
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef(() => {})
  const remote = dataBackend === 'remote'

  useEffect(() => {
    if (!user || !isAuthorized) return
    let active = true
    let pending = false
    async function sync() {
      if (pending || !active) return
      if (remote && !navigator.onLine) {
        setStatus('已离线，联网后自动重试')
        return
      }
      pending = true
      setBusy(true)
      try {
        if (remote && !(await refreshPermission())) return
        if (!active) return
        const results = await Promise.allSettled([
          usePiecesStore.getState().init(),
          useRecordingsStore.getState().init(),
        ])
        if (!active) return
        const failed = ['曲目', '录音'].filter((_, index) => results[index].status === 'rejected')
        setStatus(failed.length ? failed.join('、') + '未完全加载，请重试'
          : remote ? '上次同步 ' + new Date().toLocaleTimeString() : '')
      } catch {
        if (active) setStatus('权限校验失败，请重试')
      } finally {
        pending = false
        if (active) setBusy(false)
      }
    }
    request.current = sync
    const wake = () => { if (!document.hidden) void sync() }
    void sync()
    if (!remote) return () => { active = false }
    const timer = window.setInterval(wake, 30_000)
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    window.addEventListener('offline', wake)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      window.removeEventListener('offline', wake)
    }
  }, [user, isAuthorized, refreshPermission, remote])

  if (!isAuthorized || (!remote && !status)) return null
  return <div className="mx-auto flex max-w-6xl items-center justify-end gap-3 px-4 pt-2 text-xs text-zinc-600">
    <span role="status">{busy ? '正在更新…' : status}</span>
    <button disabled={busy} className="rounded-lg border bg-white px-3 py-2 disabled:opacity-50"
      onClick={() => request.current()}>{remote ? '立即同步' : '重试'}</button>
  </div>
}
