import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { Shield } from 'lucide-react'
import { destination } from '@/auth/callback'
import { useAuth } from '@/auth/useAuth'
import { cn } from '@/lib/utils'

export default function Login() {
  const auth = useAuth()
  const [query] = useSearchParams()
  const next = destination(query.get('next'))
  const [mode, setMode] = useState<'password' | 'link' | 'reset'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  if (auth.initialized && auth.user) return <Navigate to={next} replace />

  function switchTo(value: typeof mode) {
    setMode(value)
    setPassword('')
    setSent(false)
    setError('')
  }

  const byPassword = mode === 'password'
  const reset = mode === 'reset'
  return (
    <main className="mx-auto grid min-h-[calc(100dvh-64px)] max-w-5xl items-center gap-6 px-4 py-8 lg:grid-cols-2">
      <section className="rounded-3xl bg-zinc-900 p-6 text-white shadow-xl lg:p-10">
        <Shield className="mb-5 h-7 w-7 text-blue-300" />
        <h1 className="text-2xl font-semibold">登录合唱练习</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-300">使用团内已授权的邮箱，查看曲目、练习声部和同步录音。</p>
      </section>
      <section className="rounded-3xl border bg-white p-6 text-sm shadow-sm">
        <div className="mb-5 flex rounded-xl bg-zinc-100 p-1">
          {(['password', 'link'] as const).map(value => {
            const selected = byPassword === (value === 'password')
            return <button key={value} type="button" disabled={busy} aria-pressed={selected}
              className={cn('flex-1 rounded-lg py-2 font-medium', selected ? 'bg-white text-blue-700 shadow-sm' : 'text-zinc-600')}
              onClick={() => switchTo(value)}>
              {value === 'password' ? '密码登录' : '邮件链接登录'}
            </button>
          })}
        </div>
        <form method="post" className="space-y-4" onSubmit={async event => {
          event.preventDefault()
          if (busy) return
          setBusy(true)
          setSent(false)
          setError('')
          try {
            if (byPassword) {
              await auth.signInWithPassword(email, password)
            } else {
              await auth.signInWithMagicLink(email, reset ? '/password' : next)
              setSent(true)
            }
          } catch (e) {
            setError(e instanceof Error ? e.message : '请求失败，请重试。')
          } finally {
            setBusy(false)
          }
        }}>
          {reset && <p>先通过邮件验证身份，登录后即可设置新密码。</p>}
          <label className="block">邮箱
            <input type="email" name="email" autoComplete="username" required placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border p-3" value={email} disabled={busy}
              onChange={e => { setEmail(e.target.value); setSent(false); setError('') }} />
          </label>
          {byPassword && <label className="block">密码
            <input type="password" name="password" autoComplete="current-password" required
              className="mt-1 w-full rounded-lg border p-3" value={password} disabled={busy}
              onChange={e => { setPassword(e.target.value); setError('') }} />
          </label>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          {sent && <p role="status" className="rounded-lg bg-blue-50 p-3 leading-6 text-blue-900">
            登录链接已发送。请用当前浏览器打开最新邮件中的链接，每个链接仅可使用一次。
          </p>}
          <button disabled={busy || !auth.authAvailable || !auth.initialized}
            className="w-full rounded-lg bg-blue-600 p-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            {busy ? '请稍候…' : byPassword ? '登录' : '发送登录链接'}
          </button>
          {byPassword && <button type="button" className="text-blue-700" disabled={busy}
            onClick={() => switchTo('reset')}>还没有密码或忘记密码？</button>}
          {!auth.authAvailable && <p role="alert">当前环境未配置登录服务。</p>}
        </form>
      </section>
    </main>
  )
}
