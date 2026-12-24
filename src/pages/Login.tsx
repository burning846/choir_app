import { destination } from '@/auth/callback'
import { useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Mail, Shield } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { cn } from '@/lib/utils'

export default function Login() {
  const auth = useAuth()
  const location = useLocation()
  const nextPath = useMemo(() => {
    const query = new URLSearchParams(location.search)
    return destination(query.get('next'))
  }, [location.search])

  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  if (auth.initialized && auth.isAuthorized) {
    return <Navigate to={nextPath} replace />
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-6xl items-center px-4 py-10">
      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-3xl bg-zinc-900 p-8 text-white shadow-xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-white/70">
            <Shield className="h-3.5 w-3.5" />
            Access Control
          </div>
          <div className="mt-6 max-w-xl text-3xl font-semibold leading-tight">登录后才能访问曲目练习、录音和管理功能。</div>
          <div className="mt-4 max-w-xl text-sm leading-6 text-white/70">
            当前版本使用 Supabase 邮件登录。只有已在系统中创建且已授予权限的账号，才能进入受保护模块。
          </div>
        </div>

        <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="text-sm font-semibold text-zinc-900">邮箱登录</div>
          <div className="mt-1 text-[11px] text-zinc-500">输入已授权邮箱，系统会发送一次性登录链接。</div>

          {message ? <div className="mt-4 rounded-xl bg-zinc-50 px-3 py-3 text-sm text-zinc-700">{message}</div> : null}

          <div className="mt-5 space-y-4">
            <label className="block">
              <div className="mb-1 text-[11px] text-zinc-600">邮箱</div>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-md border border-zinc-200 bg-white py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
                />
              </div>
            </label>

            <button
              type="button"
              disabled={busy || !email.trim()}
              onClick={async () => {
                setBusy(true)
                setMessage('')
                try {
                  await auth.signInWithMagicLink(email, nextPath)
                  setMessage('登录链接已发送。请用当前浏览器打开最新邮件中的链接，每个链接仅可使用一次。')
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : '发送登录链接失败')
                } finally {
                  setBusy(false)
                }
              }}
              className={cn(
                'w-full rounded-md px-3 py-2 text-sm font-medium transition-colors',
                busy || !email.trim()
                  ? 'bg-zinc-100 text-zinc-400'
                  : 'bg-blue-600 text-white hover:bg-blue-500',
              )}
            >
              发送登录链接
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
