import { useEffect, useMemo, useRef, useState } from 'react'
import { Mic, Square, Save, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDuration } from '@/utils/format'

type Status = 'idle' | 'recording' | 'recorded'

export default function RecorderPanel({
  onSave,
}: {
  onSave: (input: { blob: Blob; mimeType: string; durationSec: number }) => Promise<void>
}) {
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string>('')
  const [elapsedSec, setElapsedSec] = useState(0)
  const [durationSec, setDurationSec] = useState(0)
  const [saving, setSaving] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const [previewUrl, setPreviewUrl] = useState<string>('')
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null)

  const canRecord = useMemo(() => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia, [])

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl)
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [previewUrl])

  useEffect(() => {
    if (status !== 'recording') return
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [status])

  async function start() {
    setError('')
    setElapsedSec(0)
    setDurationSec(0)
    setPreviewBlob(null)
    if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl)
    setPreviewUrl('')

    if (!canRecord) {
      setError('当前浏览器不支持录音')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []

      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
      const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m))

      const mr = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      mediaRecorderRef.current = mr
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
      }
      mr.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' })
        const url = URL.createObjectURL(blob)
        setPreviewBlob(blob)
        setPreviewUrl(url)
        setStatus('recorded')

        const audio = new Audio(url)
        audio.preload = 'metadata'
        audio.onloadedmetadata = () => {
          if (Number.isFinite(audio.duration)) setDurationSec(audio.duration)
        }
      }
      mr.start(250)
      setStatus('recording')
    } catch {
      setError('无法获取麦克风权限，请检查浏览器设置')
      setStatus('idle')
    }
  }

  function stop() {
    const mr = mediaRecorderRef.current
    if (!mr) return
    if (mr.state === 'inactive') return
    mr.stop()
    setStatus('recorded')
  }

  function reset() {
    setError('')
    setElapsedSec(0)
    setDurationSec(0)
    setPreviewBlob(null)
    if (previewUrl.startsWith('blob:')) URL.revokeObjectURL(previewUrl)
    setPreviewUrl('')
    setStatus('idle')
  }

  async function save() {
    if (!previewBlob) return
    setSaving(true)
    try {
      await onSave({ blob: previewBlob, mimeType: previewBlob.type || 'audio/webm', durationSec: durationSec || elapsedSec })
      reset()
    } catch {
      setError("保存结果未确认，录音仍在本页。请先同步核对，再决定是否重试。")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-zinc-900">录唱</div>
          <div className="text-[11px] text-zinc-500">
            {status === 'recording' ? `录音中：${formatDuration(elapsedSec)}` : status === 'recorded' ? `已录制：${formatDuration(durationSec || elapsedSec)}` : '点击开始录音'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status !== 'recording' ? (
            <button
              type="button"
              onClick={start}
              className={cn(
                'inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors',
                canRecord ? 'bg-rose-600 text-white hover:bg-rose-500' : 'bg-zinc-100 text-zinc-400'
              )}
              disabled={!canRecord}
            >
              <Mic className="h-4 w-4" />
              开始
            </button>
          ) : (
            <button
              type="button"
              onClick={stop}
              className="inline-flex items-center gap-2 rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <Square className="h-4 w-4" />
              停止
            </button>
          )}
          {status === 'recorded' ? (
            <>
              <button
                type="button"
                onClick={save}
                className={cn(
                  'inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors',
                  saving ? 'bg-zinc-100 text-zinc-400' : 'bg-blue-600 text-white hover:bg-blue-500'
                )}
                disabled={saving}
              >
                <Save className="h-4 w-4" />
                保存
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-md bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-200"
              >
                <Trash2 className="h-4 w-4" />
                丢弃
              </button>
            </>
          ) : null}
        </div>
      </div>

      {error ? <div className="mt-2 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div> : null}

      {previewUrl ? (
        <div className="mt-3">
          <audio src={previewUrl} controls className="w-full" />
        </div>
      ) : null}
    </div>
  )
}

