import { useState } from 'react'
import { Link } from 'react-router-dom'
import { passwordProblem } from '@/auth/password'
import { useAuth } from '@/auth/useAuth'

export default function Password() {
  const { userEmail, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <section className="rounded-2xl border bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">设置或修改密码</h1>
        <p className="mt-2 break-all text-sm text-zinc-600">{userEmail}</p>
        {saved ? <div className="mt-5 space-y-4">
          <p role="status">密码已保存。下次可用邮箱和密码登录，也可以继续使用邮件链接。</p>
          <Link className="inline-block text-blue-700" to="/">返回曲目</Link>
        </div> : <form className="mt-5 space-y-4 text-sm" onSubmit={async event => {
          event.preventDefault()
          if (busy) return
          const problem = passwordProblem(password, confirmation)
          setError(problem)
          if (problem) return
          setBusy(true)
          try {
            await updatePassword(password)
            setPassword('')
            setConfirmation('')
            setSaved(true)
          } catch (e) {
            setError(e instanceof Error ? e.message : '密码未能保存，请重试。')
          } finally {
            setBusy(false)
          }
        }}>
          <input hidden readOnly autoComplete="username" value={userEmail} />
          <label className="block">新密码
            <input className="mt-1 w-full rounded-lg border p-3" type="password" name="password"
              required autoComplete="new-password" placeholder="至少 8 个字符" value={password}
              onChange={e => setPassword(e.target.value)} />
          </label>
          <label className="block">确认新密码
            <input className="mt-1 w-full rounded-lg border p-3" type="password" name="confirmation"
              required autoComplete="new-password" value={confirmation}
              onChange={e => setConfirmation(e.target.value)} />
          </label>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <button disabled={busy} className="w-full rounded-lg bg-blue-600 p-3 font-medium text-white disabled:opacity-50">
            {busy ? '正在保存…' : '保存密码'}
          </button>
          <p className="text-xs text-zinc-500">修改密码后仍可通过邮件链接登录。</p>
        </form>}
      </section>
    </main>
  )
}
