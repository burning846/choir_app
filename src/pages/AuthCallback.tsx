import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { getSupabaseClient } from '@/repositories/remote/client'
import { resolveRemoteConfig } from '@/repositories/remote/config'

export default function AuthCallback() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [message, setMessage] = useState('正在完成登录...')

  const [config] = useState(() => resolveRemoteConfig(import.meta.env))
  const started = useRef(false)

  useEffect(() => {
    if (!config) {
      setMessage('当前环境未配置 Supabase 登录。')
      return
    }

    const code = searchParams.get('code')
    const nextPath = searchParams.get('next') || '/'
    const authError = searchParams.get('error_description') || searchParams.get('error')

    if (authError) {
      setMessage(authError)
      return
    }

    if (!code) {
      setMessage('登录回调缺少授权参数。')
      return
    }

    if (started.current) return
    started.current = true
    const supabase = getSupabaseClient(config)

    void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (error) {
        setMessage(error.message)
        return
      }
      navigate(nextPath, { replace: true })
    })
  }, [config, navigate, searchParams])

  if (!config) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-700">{message}</div>
    </div>
  )
}
