import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { destination, destinationKey, loginError, readCallback } from '@/auth/callback'
import { useAuth } from '@/auth/useAuth'
import { getSupabaseClient } from '@/repositories/remote/client'
import { resolveRemoteConfig } from '@/repositories/remote/config'

export default function AuthCallback() {
  const { initialized, session } = useAuth()
  const [config] = useState(() => resolveRemoteConfig(import.meta.env))
  const [callback] = useState(() => readCallback(window.location.search, window.location.hash))
  const [next] = useState(() => destination(callback.next ?? localStorage.getItem(destinationKey)))
  const [error, setError] = useState(callback.error)
  const [signedIn, setSignedIn] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (!config || started.current) return
    started.current = true
    // Avoid replaying a one-time code on refresh or when AuthProvider remounts.
    window.history.replaceState(window.history.state, '', window.location.pathname)
    if (!callback.code) return
    if (callback.next) localStorage.setItem(destinationKey, next)
    const supabase = getSupabaseClient(config)
    void supabase.auth.exchangeCodeForSession(callback.code).then(({ data, error }) => {
      if (error || !data.user) {
        setError(loginError(error?.code))
        return
      }
      setSignedIn(data.user.id)
    }).catch(() => setError('登录请求失败，请检查网络并重新申请登录链接。'))
  }, [config, callback, next])

  const ready = initialized && session && !error &&
    (!callback.code || signedIn === session.user.id)
  useEffect(() => {
    if (ready) localStorage.removeItem(destinationKey)
  }, [ready])

  if (!config) return <Navigate to="/login" replace />
  if (ready) return <Navigate to={next} replace />

  const message = error || (initialized && !callback.code
    ? '登录链接不完整。请重新发送，并打开最新邮件中的完整链接。'
    : null)
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-700">
        <p role="status">{message || '正在完成登录…'}</p>
        {message && <Link className="mt-4 inline-block text-blue-700 underline"
          to={'/login?next=' + encodeURIComponent(next)} replace>返回登录页，重新发送链接</Link>}
      </div>
    </div>
  )
}
